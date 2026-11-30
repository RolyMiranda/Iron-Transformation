import { Router, type IRouter } from "express";
import { eq, and, or, isNull, ne, sql } from "drizzle-orm";
import { db, ordersTable, quotesTable } from "@workspace/db";
import {
  UpdateOrderStatusParams,
  UpdateOrderStatusBody,
  SetOrderArchivedParams,
  SetOrderArchivedBody,
} from "@workspace/api-zod";
import { adminAuth, fullAdminAuth } from "../middleware/adminAuth";
import { z } from "zod";
import { expirePickupOrders, isPickupOrderExpired } from "../lib/pickupOrders";

const router: IRouter = Router();

const ShippingBody = z.object({
  shippingStatus: z.enum(["not_applicable", "pending", "processing", "packed", "shipped", "delivered", "exception"]),
  shippingCarrier: z.string().trim().max(80).optional().nullable(),
  shippingTrackingNumber: z.string().trim().max(120).optional().nullable(),
  shippingTrackingUrl: z.union([z.string().url().max(500), z.literal("")]).optional().nullable().transform((value) => value || null),
  shippingPackageType: z.string().trim().max(120).optional().nullable(),
  shippingWeightOz: z.number().nonnegative().optional().nullable(),
  shippingLengthIn: z.number().nonnegative().optional().nullable(),
  shippingWidthIn: z.number().nonnegative().optional().nullable(),
  shippingHeightIn: z.number().nonnegative().optional().nullable(),
  shippingNotes: z.string().max(2000).optional().nullable(),
});

const PickupPaymentBody = z.object({
  paymentStatus: z.literal("paid"),
});

const serializeOrder = (order: typeof ordersTable.$inferSelect) => ({
  ...order,
  createdAt: order.createdAt.toISOString(),
  shippedAt: order.shippedAt?.toISOString() ?? null,
  deliveredAt: order.deliveredAt?.toISOString() ?? null,
  pickupReadyAt: order.pickupReadyAt?.toISOString() ?? null,
  pickupExpiresAt: order.pickupExpiresAt?.toISOString() ?? null,
  archivedAt: order.archivedAt?.toISOString() ?? null,
});

// ── Admin-only: order management ──────────────────────────────────────────

router.get("/orders", adminAuth, async (_req, res): Promise<void> => {
  await expirePickupOrders();
  const rows = await db
    .select({ order: ordersTable })
    .from(ordersTable)
    .leftJoin(quotesTable, eq(ordersTable.quoteId, quotesTable.id))
    .where(or(
      ne(ordersTable.orderType, "project"),
      isNull(ordersTable.quoteId),
      eq(quotesTable.status, "accepted"),
    ))
    .orderBy(ordersTable.createdAt);
  res.json(rows.map(({ order }) => serializeOrder(order)));
});

router.patch("/orders/:id/status", adminAuth, async (req, res): Promise<void> => {
  const params = UpdateOrderStatusParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const parsed = UpdateOrderStatusBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const [order] = await db
    .update(ordersTable)
    .set({ status: parsed.data.status })
    .where(and(eq(ordersTable.id, params.data.id), isNull(ordersTable.archivedAt), sqlWholesaleExcluded()))
    .returning();
  if (!order) {
    res.status(404).json({ error: "Order not found" });
    return;
  }
  res.json(serializeOrder(order));
});

// Wholesale fulfillment/payment transitions have their own validated, audited workflow.
function sqlWholesaleExcluded() {
  return sql`${ordersTable.orderType} <> 'wholesale'`;
}

router.patch("/orders/:id/archive", fullAdminAuth, async (req, res): Promise<void> => {
  const params = SetOrderArchivedParams.safeParse(req.params);
  const parsed = SetOrderArchivedBody.safeParse(req.body);
  if (!params.success || !parsed.success) {
    res.status(400).json({ error: "Invalid order archive update" });
    return;
  }
  const [order] = await db
    .update(ordersTable)
    .set({ archivedAt: parsed.data.archived ? new Date() : null })
    .where(eq(ordersTable.id, params.data.id))
    .returning();
  if (!order) {
    res.status(404).json({ error: "Order not found" });
    return;
  }
  res.json(serializeOrder(order));
});

router.patch("/orders/:id/pickup-payment", adminAuth, async (req, res): Promise<void> => {
  const params = UpdateOrderStatusParams.safeParse(req.params);
  const parsed = PickupPaymentBody.safeParse(req.body);
  if (!params.success || !parsed.success) {
    res.status(400).json({ error: "Invalid pickup payment update" });
    return;
  }

  await expirePickupOrders();
  const [existingOrder] = await db
    .select()
    .from(ordersTable)
    .where(and(eq(ordersTable.id, params.data.id), isNull(ordersTable.archivedAt)))
    .limit(1);
  if (!existingOrder) {
    res.status(404).json({ error: "Order not found" });
    return;
  }
  if (existingOrder.orderType !== "shop" || existingOrder.fulfillmentMethod !== "pickup") {
    res.status(400).json({ error: "Only pickup Shop orders can be marked paid at pickup" });
    return;
  }
  if (isPickupOrderExpired(existingOrder)) {
    res.status(409).json({ error: "This pickup order expired after 48 hours and cannot be marked as picked up." });
    return;
  }

  const [order] = await db.update(ordersTable).set({
    status: "picked-up",
    paymentStatus: parsed.data.paymentStatus,
    balanceDue: 0,
  }).where(eq(ordersTable.id, existingOrder.id)).returning();

  res.json(serializeOrder(order));
});

router.patch("/orders/:id/shipping", adminAuth, async (req, res): Promise<void> => {
  const params = UpdateOrderStatusParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const parsed = ShippingBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [existingOrder] = await db
    .select({ orderType: ordersTable.orderType })
    .from(ordersTable)
    .where(and(eq(ordersTable.id, params.data.id), isNull(ordersTable.archivedAt)));
  if (!existingOrder) {
    res.status(404).json({ error: "Order not found" });
    return;
  }
  if (existingOrder.orderType !== "shop") {
    res.status(400).json({ error: "Shipping updates are only available for Shop orders" });
    return;
  }

  const now = new Date();
  const shippedAt = parsed.data.shippingStatus === "shipped"
    ? now
    : parsed.data.shippingStatus === "delivered"
      ? undefined
      : null;
  const deliveredAt = parsed.data.shippingStatus === "delivered" ? now : undefined;

  const [order] = await db
    .update(ordersTable)
    .set({
      ...parsed.data,
      ...(shippedAt !== undefined ? { shippedAt } : {}),
      ...(deliveredAt !== undefined ? { deliveredAt } : {}),
    })
    .where(and(eq(ordersTable.id, params.data.id), isNull(ordersTable.archivedAt)))
    .returning();
  if (!order) {
    res.status(404).json({ error: "Order not found" });
    return;
  }
  res.json(serializeOrder(order));
});

// Public customer lookup: order number plus the email used at checkout.
// Only shipping-safe fields are returned; payment and internal notes stay private.
router.get("/orders/track", async (req, res): Promise<void> => {
  const orderReference = typeof req.query.orderId === "string" ? req.query.orderId.trim() : "";
  const legacyOrderId = Number(orderReference);
  const email = typeof req.query.email === "string" ? req.query.email.trim().toLowerCase() : "";
  if (!orderReference || !email) {
    res.status(400).json({ error: "Order number and email are required" });
    return;
  }
  await expirePickupOrders();
  const [order] = await db
    .select({
      id: ordersTable.id,
      orderNumber: ordersTable.orderNumber,
      customerName: ordersTable.customerName,
      customerEmail: ordersTable.customerEmail,
      status: ordersTable.status,
      orderType: ordersTable.orderType,
       fulfillmentMethod: ordersTable.fulfillmentMethod,
       total: ordersTable.total,
       balanceDue: ordersTable.balanceDue,
       paymentStatus: ordersTable.paymentStatus,
      shippingStatus: ordersTable.shippingStatus,
      shippingCarrier: ordersTable.shippingCarrier,
      shippingTrackingNumber: ordersTable.shippingTrackingNumber,
      shippingTrackingUrl: ordersTable.shippingTrackingUrl,
      shippingPackageType: ordersTable.shippingPackageType,
      shippedAt: ordersTable.shippedAt,
      deliveredAt: ordersTable.deliveredAt,
       pickupReadyAt: ordersTable.pickupReadyAt,
       pickupExpiresAt: ordersTable.pickupExpiresAt,
      createdAt: ordersTable.createdAt,
      items: ordersTable.items,
    })
    .from(ordersTable)
    .where(and(
      or(
        Number.isInteger(legacyOrderId) && legacyOrderId > 0
          ? eq(ordersTable.id, legacyOrderId)
          : eq(ordersTable.orderNumber, orderReference.toUpperCase()),
        eq(ordersTable.orderNumber, orderReference.toUpperCase()),
      ),
      eq(ordersTable.customerEmail, email),
      eq(ordersTable.orderType, "shop"),
      isNull(ordersTable.archivedAt),
    ));
  if (!order) {
    res.status(404).json({ error: "Order not found" });
    return;
  }
  res.json({
    ...order,
    createdAt: order.createdAt.toISOString(),
    shippedAt: order.shippedAt?.toISOString() ?? null,
    deliveredAt: order.deliveredAt?.toISOString() ?? null,
    pickupReadyAt: order.pickupReadyAt?.toISOString() ?? null,
    pickupExpiresAt: order.pickupExpiresAt?.toISOString() ?? null,
  });
});

export default router;
