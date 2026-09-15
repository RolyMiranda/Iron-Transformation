import { Router, type IRouter } from "express";
import { and, eq, inArray } from "drizzle-orm";
import { z } from "zod";
import { db, ordersTable, productsTable } from "@workspace/db";
import { createOrderNumber } from "../lib/orderNumber";
import { getShippingRate } from "../lib/shipping";
import { isShopEnabled } from "../lib/shopStatus";
import { notifyAdmin } from "../lib/adminNotifications";
import { expirePickupOrders, getPickupWindow, isPickupOrderExpired } from "../lib/pickupOrders";

const router: IRouter = Router();

const STATE_CODES: Record<string, string> = {
  alabama: "AL", alaska: "AK", arizona: "AZ", arkansas: "AR", california: "CA",
  colorado: "CO", connecticut: "CT", delaware: "DE", florida: "FL", georgia: "GA",
  hawaii: "HI", idaho: "ID", illinois: "IL", indiana: "IN", iowa: "IA",
  kansas: "KS", kentucky: "KY", louisiana: "LA", maine: "ME", maryland: "MD",
  massachusetts: "MA", michigan: "MI", minnesota: "MN", mississippi: "MS",
  missouri: "MO", montana: "MT", nebraska: "NE", nevada: "NV", "new hampshire": "NH",
  "new jersey": "NJ", "new mexico": "NM", "new york": "NY", "north carolina": "NC",
  "north dakota": "ND", ohio: "OH", oklahoma: "OK", oregon: "OR", pennsylvania: "PA",
  "rhode island": "RI", "south carolina": "SC", "south dakota": "SD", tennessee: "TN",
  texas: "TX", utah: "UT", vermont: "VT", virginia: "VA", washington: "WA",
  "west virginia": "WV", wisconsin: "WI", wyoming: "WY",
};

function normalizeState(value: string): string {
  const normalized = value.trim().toLowerCase();
  return normalized.length === 2
    ? normalized.toUpperCase()
    : STATE_CODES[normalized] ?? value.trim().toUpperCase();
}

const CheckoutItem = z.object({
  productId: z.number().int().positive(),
  quantity: z.number().int().min(1).max(99),
});

const CheckoutBody = z.object({
  checkoutReference: z.string().min(16).max(100),
  customerName: z.string().trim().min(2).max(160),
  customerEmail: z.string().trim().email().max(254),
  customerPhone: z.string().trim().min(7).max(40),
  address: z.string().trim().max(240).optional().nullable().default(""),
  city: z.string().trim().max(100).optional().nullable().default(""),
  state: z.string().trim().max(30).optional().nullable().default("").transform((value) => value ? normalizeState(value) : ""),
  zip: z.string().trim().max(12).optional().nullable().default(""),
  notes: z.string().trim().max(2000).optional(),
  items: z.array(CheckoutItem).min(1).max(50),
  shippingRateId: z.string().trim().max(160).optional().nullable(),
});

const money = (value: number) => Math.round(value * 100) / 100;

const pickupExpiryInterval = setInterval(() => {
  void expirePickupOrders().catch((error) => console.error("Unable to expire pickup orders", error));
}, 5 * 60 * 1000);
pickupExpiryInterval.unref?.();

async function resolveCheckout(
  input: z.infer<typeof CheckoutBody>,
) {
  const ids = input.items.map((item) => item.productId);
  const products = await db
    .select()
    .from(productsTable)
    .where(and(
      inArray(productsTable.id, ids),
      eq(productsTable.isActive, true),
      eq(productsTable.isShopItem, true),
      eq(productsTable.isUpcoming, false),
    ));
  const byId = new Map(products.map((product) => [product.id, product]));
  if (products.length !== new Set(ids).size) {
    throw new Error("One or more Shop products are unavailable");
  }
  const pickupOnly = products.every((product) => product.pickupOnly);
  if (products.some((product) => product.pickupOnly !== pickupOnly)) {
    throw new Error("Pickup and shipping items must be purchased separately");
  }
  if (!pickupOnly && (!input.address || !input.city || !input.state || !input.zip)) {
    throw new Error("A delivery address is required for shipped items");
  }

  const items = input.items.map((item) => {
    const product = byId.get(item.productId)!;
    if (product.price == null || product.price < 0) {
      throw new Error(`Product ${product.name} has no valid price`);
    }
    return {
      productId: product.id,
      name: product.name,
      quantity: item.quantity,
      unitPrice: money(product.price),
    };
  });

  const subtotal = money(items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0));
  const tax = pickupOnly ? 0 : money(subtotal * 0.07);
  let shipping = 0;
  let shippingRateId: string | null = null;
  let shippingCarrier: string | null = null;
  let shippingService: string | null = null;
  if (!pickupOnly && input.shippingRateId) {
    const rate = await getShippingRate(input.shippingRateId);
    shippingRateId = input.shippingRateId;
    shipping = money(rate.amount);
    shippingCarrier = rate.carrier;
    shippingService = rate.service;
  }
  const total = money(subtotal + tax + shipping);
  return { items, subtotal, tax, shipping, shippingRateId, total, shippingCarrier, shippingService, pickupOnly };
}

router.get("/payments/config", async (_req, res): Promise<void> => {
  res.json({ publishableKey: null, configured: false, enabled: false, shopEnabled: await isShopEnabled() });
});

router.post("/payments/create-intent", async (req, res): Promise<void> => {
  if (!(await isShopEnabled())) {
    res.status(503).json({ error: "The shop is not available right now." });
    return;
  }
  const parsed = CheckoutBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const input = { ...parsed.data, customerEmail: parsed.data.customerEmail.toLowerCase() };

  let pickupRequest = false;
  try {
    await expirePickupOrders();
    const [existingOrder] = await db
      .select()
      .from(ordersTable)
      .where(eq(ordersTable.checkoutReference, input.checkoutReference))
      .limit(1);
    if (existingOrder?.fulfillmentMethod === "pickup") {
      if (isPickupOrderExpired(existingOrder)) {
        res.status(410).json({ error: "PICKUP_EXPIRED" });
        return;
      }
      res.json({
        orderId: existingOrder.id,
        orderNumber: existingOrder.orderNumber,
        clientSecret: null,
        total: existingOrder.total,
        pickupReadyAt: existingOrder.pickupReadyAt?.toISOString() ?? null,
        pickupExpiresAt: existingOrder.pickupExpiresAt?.toISOString() ?? null,
        pickupOnly: true,
        requiresPayment: false,
        reused: true,
      });
      return;
    }

    const resolved = await resolveCheckout(input);
    pickupRequest = resolved.pickupOnly;
    if (!resolved.pickupOnly) {
      res.status(503).json({ error: "Online card payment is unavailable. Please contact us to arrange your shipped order." });
      return;
    }
    const pickupWindow = resolved.pickupOnly ? getPickupWindow() : { pickupReadyAt: null, pickupExpiresAt: null };

    const [order] = await db.insert(ordersTable).values({
      orderNumber: createOrderNumber(),
      checkoutReference: input.checkoutReference,
      customerName: input.customerName,
      customerEmail: input.customerEmail,
      customerPhone: input.customerPhone,
      address: input.address,
      city: input.city,
      state: input.state,
      zip: input.zip,
      orderNotes: input.notes ?? null,
      total: resolved.total,
      subtotal: resolved.subtotal,
      tax: resolved.tax,
      balanceDue: resolved.total,
      status: resolved.pickupOnly ? "pending-pickup" : "pending-payment",
      paymentStatus: resolved.pickupOnly ? "pay_at_pickup" : "requires_payment",
      stripePaymentIntentId: null,
      orderType: "shop",
      fulfillmentMethod: resolved.pickupOnly ? "pickup" : "shipping",
      items: resolved.items,
      shippingStatus: resolved.pickupOnly ? "not_applicable" : "pending",
      pickupReadyAt: pickupWindow.pickupReadyAt,
      pickupExpiresAt: pickupWindow.pickupExpiresAt,
      shippingRateId: resolved.shippingRateId,
      shippingCarrier: resolved.shippingCarrier,
      shippingNotes: resolved.pickupOnly
        ? "Customer will collect this order at the Iron Transformation workshop."
        : resolved.shippingService
          ? `Selected service: ${resolved.shippingService}`
          : "Shipping rate will be confirmed before fulfillment.",
    }).returning();

    if (resolved.pickupOnly) {
      await notifyAdmin({
        type: "pickup_order_created",
        title: "Nueva solicitud de recogida",
        body: `${order.customerName} solicitó ${resolved.items.map((item) => `${item.quantity}× ${item.name}`).join(", ")}. Pago pendiente en el taller.`,
        severity: "info",
        href: "/admin/orders",
        entityType: "order",
        entityId: order.id,
        metadata: { orderId: order.id, total: order.total, fulfillmentMethod: "pickup" },
        dedupeKey: `order:${order.id}:pickup-created`,
      });
    }
    res.status(201).json({
      orderId: order.id,
      orderNumber: order.orderNumber,
      clientSecret: null,
      total: resolved.total,
      createdAt: order.createdAt.toISOString(),
      pickupReadyAt: order.pickupReadyAt?.toISOString() ?? null,
      pickupExpiresAt: order.pickupExpiresAt?.toISOString() ?? null,
      pickupOnly: resolved.pickupOnly,
      requiresPayment: false,
    });
  } catch (error) {
    console.error("Unable to start checkout", error);
    res.status(400).json({
      error: pickupRequest
        ? "No se pudo registrar la solicitud de recogida. Por favor, inténtalo de nuevo."
        : "Online payment is temporarily unavailable. Please contact us.",
    });
  }
});

export default router;