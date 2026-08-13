import { Router, type IRouter } from "express";
import { eq, and } from "drizzle-orm";
import { db, ordersTable } from "@workspace/db";
import {
  UpdateOrderStatusParams,
  UpdateOrderStatusBody,
} from "@workspace/api-zod";
import { adminAuth } from "../middleware/adminAuth";
import { ensureReviewRequestForOrder } from "../lib/reviewAutomation";
import { z } from "zod";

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

const serializeOrder = (order: typeof ordersTable.$inferSelect) => ({
  ...order,
  createdAt: order.createdAt.toISOString(),
  shippedAt: order.shippedAt?.toISOString() ?? null,
  deliveredAt: order.deliveredAt?.toISOString() ?? null,
});

// ── Admin-only: order management ──────────────────────────────────────────

router.get("/orders", adminAuth, async (_req, res): Promise<void> => {
  const orders = await db
    .select()
    .from(ordersTable)
    .orderBy(ordersTable.createdAt);
  res.json(orders.map(serializeOrder));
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
    .where(eq(ordersTable.id, params.data.id))
    .returning();
  if (!order) {
    res.status(404).json({ error: "Order not found" });
    return;
  }
  if (order.status === "installed") await ensureReviewRequestForOrder(order);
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
    .where(eq(ordersTable.id, params.data.id));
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
    .where(eq(ordersTable.id, params.data.id))
    .returning();
  if (!order) {
    res.status(404).json({ error: "Order not found" });
    return;
  }
  if (order.shippingStatus === "delivered") await ensureReviewRequestForOrder(order);
  res.json(serializeOrder(order));
});

// Public customer lookup: order number plus the email used at checkout.
// Only shipping-safe fields are returned; payment and internal notes stay private.
router.get("/orders/track", async (req, res): Promise<void> => {
  const orderId = Number(req.query.orderId);
  const email = typeof req.query.email === "string" ? req.query.email.trim().toLowerCase() : "";
  if (!Number.isInteger(orderId) || orderId <= 0 || !email) {
    res.status(400).json({ error: "Order number and email are required" });
    return;
  }
  const [order] = await db
    .select({
      id: ordersTable.id,
      customerName: ordersTable.customerName,
      customerEmail: ordersTable.customerEmail,
      status: ordersTable.status,
      orderType: ordersTable.orderType,
      shippingStatus: ordersTable.shippingStatus,
      shippingCarrier: ordersTable.shippingCarrier,
      shippingTrackingNumber: ordersTable.shippingTrackingNumber,
      shippingTrackingUrl: ordersTable.shippingTrackingUrl,
      shippingPackageType: ordersTable.shippingPackageType,
      shippedAt: ordersTable.shippedAt,
      deliveredAt: ordersTable.deliveredAt,
      createdAt: ordersTable.createdAt,
      items: ordersTable.items,
    })
    .from(ordersTable)
    .where(and(eq(ordersTable.id, orderId), eq(ordersTable.customerEmail, email)));
  if (!order) {
    res.status(404).json({ error: "Order not found" });
    return;
  }
  res.json({
    ...order,
    createdAt: order.createdAt.toISOString(),
    shippedAt: order.shippedAt?.toISOString() ?? null,
    deliveredAt: order.deliveredAt?.toISOString() ?? null,
  });
});

export default router;
