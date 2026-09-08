import { Router, type IRouter } from "express";
import { and, eq, inArray } from "drizzle-orm";
import type Stripe from "stripe";
import { z } from "zod";
import { db, customersTable, ordersTable, productsTable, systemSettingsTable } from "@workspace/db";
import { createOrderNumber } from "../lib/orderNumber";
import { getUncachableStripeClient } from "../lib/stripeClient";
import { getShippingRate } from "../lib/shipping";
import { isShopEnabled } from "../lib/shopStatus";
import { getTwilioNotificationPhone, isTwilioEnabled, sendSms, setSmsPreference } from "../lib/twilioSms";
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
  smsConsent: z.boolean().optional().default(false),
  address: z.string().trim().max(240).optional().nullable().default(""),
  city: z.string().trim().max(100).optional().nullable().default(""),
  state: z.string().trim().max(30).optional().nullable().default("").transform((value) => value ? normalizeState(value) : ""),
  zip: z.string().trim().max(12).optional().nullable().default(""),
  notes: z.string().trim().max(2000).optional(),
  items: z.array(CheckoutItem).min(1).max(50),
  shippingRateId: z.string().trim().max(160).optional().nullable(),
});

const ConfirmBody = z.object({
  paymentIntentId: z.string().regex(/^pi_[A-Za-z0-9_]+$/),
});

const money = (value: number) => Math.round(value * 100) / 100;

const pickupExpiryInterval = setInterval(() => {
  void expirePickupOrders().catch((error) => console.error("Unable to expire pickup orders", error));
}, 5 * 60 * 1000);
pickupExpiryInterval.unref?.();

async function isStripeCheckoutEnabled(): Promise<boolean> {
  const [setting] = await db
    .select({ value: systemSettingsTable.value })
    .from(systemSettingsTable)
    .where(eq(systemSettingsTable.key, "stripe_enabled"))
    .limit(1);
  return setting?.value === "true";
}

async function isPublicCheckoutEnabled(): Promise<boolean> {
  return (await isShopEnabled()) && (await isStripeCheckoutEnabled());
}

async function createOrUpdateStripeCustomer(
  stripe: Awaited<ReturnType<typeof getUncachableStripeClient>>,
  input: z.infer<typeof CheckoutBody>,
) {
  const existing = await db
    .select()
    .from(customersTable)
    .where(eq(customersTable.email, input.customerEmail.toLowerCase()))
    .limit(1);

  let stripeCustomerId = existing[0]?.stripeCustomerId ?? null;
  if (!stripeCustomerId) {
    const found = await stripe.customers.list({ email: input.customerEmail.toLowerCase(), limit: 1 });
    stripeCustomerId = found.data[0]?.id ?? null;
  }

  const hasAddress = Boolean(input.address && input.city && input.state && input.zip);
  const addressValues = {
    line1: input.address ?? "",
    city: input.city ?? "",
    state: input.state ?? "",
    postal_code: input.zip ?? "",
    country: "US",
  };
  const address = hasAddress ? addressValues : undefined;

  if (stripeCustomerId) {
    await stripe.customers.update(stripeCustomerId, {
      name: input.customerName,
      phone: input.customerPhone,
      ...(address ? { address, shipping: { name: input.customerName, address } } : {}),
    });
  } else {
    const customer = await stripe.customers.create({
      email: input.customerEmail.toLowerCase(),
      name: input.customerName,
      phone: input.customerPhone,
      ...(address ? { address, shipping: { name: input.customerName, address } } : {}),
    });
    stripeCustomerId = customer.id;
  }

  const customerValues = {
    name: input.customerName,
    email: input.customerEmail.toLowerCase(),
    phone: input.customerPhone,
    address: input.address || null,
    city: input.city || null,
    state: input.state || null,
    zip: input.zip || null,
    isLead: false,
    source: "shop-checkout",
    stripeCustomerId,
    updatedAt: new Date(),
  };

  if (existing[0]) {
    await db.update(customersTable).set(customerValues).where(eq(customersTable.id, existing[0].id));
  } else {
    await db.insert(customersTable).values(customerValues);
  }
  return stripeCustomerId;
}

async function resolveCheckout(
  input: z.infer<typeof CheckoutBody>,
) {
  const ids = input.items.map((item) => item.productId);
  const products = await db
    .select()
    .from(productsTable)
    .where(and(inArray(productsTable.id, ids), eq(productsTable.isActive, true), eq(productsTable.isShopItem, true)));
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
  if (!(await isPublicCheckoutEnabled())) {
    res.json({ publishableKey: null, configured: false, enabled: false });
    return;
  }
  try {
    const credentials = await import("../lib/stripeClient").then((module) => module.getStripeCredentialsForServer());
    const configured = Boolean(credentials.secretKey && credentials.publishableKey);
    res.json({
      publishableKey: credentials.publishableKey ?? null,
      configured,
      enabled: configured,
      shopEnabled: await isShopEnabled(),
    });
  } catch {
    res.json({ publishableKey: null, configured: false, enabled: false, shopEnabled: await isShopEnabled() });
  }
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
    if (existingOrder?.stripePaymentIntentId) {
      const stripe = await getUncachableStripeClient();
      const intent = await stripe.paymentIntents.retrieve(existingOrder.stripePaymentIntentId);
      res.json({ orderId: existingOrder.id, orderNumber: existingOrder.orderNumber, clientSecret: intent.client_secret, total: existingOrder.total, reused: true });
      return;
    }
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
    const pickupWindow = resolved.pickupOnly ? getPickupWindow() : { pickupReadyAt: null, pickupExpiresAt: null };
    let stripe: Awaited<ReturnType<typeof getUncachableStripeClient>> | null = null;
    let intent: Stripe.PaymentIntent | null = null;
    if (!resolved.pickupOnly) {
      if (!(await isStripeCheckoutEnabled())) {
        res.status(503).json({ error: "Online payment is not available right now." });
        return;
      }
      stripe = await getUncachableStripeClient();
      const stripeCustomerId = await createOrUpdateStripeCustomer(stripe, input);
      intent = await stripe.paymentIntents.create(
        {
          amount: Math.round(resolved.total * 100),
          currency: "usd",
          customer: stripeCustomerId,
          payment_method_types: ["card"],
          description: `Iron Transformation Shop order for ${input.customerName}`,
          metadata: {
            checkoutReference: input.checkoutReference,
            customerEmail: input.customerEmail,
            orderType: "shop",
          },
          shipping: {
            name: input.customerName,
            address: {
              line1: input.address ?? "",
              city: input.city ?? "",
              state: input.state ?? "",
              postal_code: input.zip ?? "",
              country: "US",
            },
          },
        },
        { idempotencyKey: `iron-checkout-${input.checkoutReference}` },
      );
    }

    const [order] = await db.insert(ordersTable).values({
      orderNumber: createOrderNumber(),
      checkoutReference: input.checkoutReference,
      customerName: input.customerName,
      customerEmail: input.customerEmail,
      customerPhone: input.customerPhone,
      smsConsent: input.smsConsent === true,
      smsConsentAt: input.smsConsent === true ? new Date() : null,
      smsConsentSource: input.smsConsent === true ? "checkout" : null,
      smsConsentVersion: input.smsConsent === true ? "2026-08-17" : null,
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
      stripePaymentIntentId: intent?.id ?? null,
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

    if (stripe && intent) {
      await stripe.paymentIntents.update(intent.id, { metadata: { ...intent.metadata, orderId: String(order.id) } });
    }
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
      clientSecret: intent?.client_secret ?? null,
      total: resolved.total,
      createdAt: order.createdAt.toISOString(),
      pickupReadyAt: order.pickupReadyAt?.toISOString() ?? null,
      pickupExpiresAt: order.pickupExpiresAt?.toISOString() ?? null,
      pickupOnly: resolved.pickupOnly,
      requiresPayment: !resolved.pickupOnly,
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

router.post("/payments/confirm/:orderId", async (req, res): Promise<void> => {
  if (!(await isPublicCheckoutEnabled())) {
    res.status(503).json({ error: "Online payments are not available right now." });
    return;
  }
  const orderId = Number(req.params.orderId);
  const parsed = ConfirmBody.safeParse(req.body);
  if (!Number.isInteger(orderId) || !parsed.success) {
    res.status(400).json({ error: "Invalid payment confirmation" });
    return;
  }

  try {
    const [order] = await db.select().from(ordersTable).where(eq(ordersTable.id, orderId)).limit(1);
    if (!order || order.orderType !== "shop") {
      res.status(404).json({ error: "Order not found" });
      return;
    }
    if (order.stripePaymentIntentId !== parsed.data.paymentIntentId) {
      res.status(400).json({ error: "Payment does not match this order" });
      return;
    }
    const stripe = await getUncachableStripeClient();
    const intent = await stripe.paymentIntents.retrieve(parsed.data.paymentIntentId);
    if (intent.amount !== Math.round(order.total * 100) || intent.currency !== "usd") {
      res.status(400).json({ error: "Payment amount does not match this order" });
      return;
    }
    if (intent.status !== "succeeded") {
      res.status(409).json({ error: `Payment is not complete: ${intent.status}` });
      return;
    }
    const [updated] = await db.update(ordersTable).set({
      status: "paid",
      paymentStatus: "paid",
      balanceDue: 0,
    }).where(eq(ordersTable.id, order.id)).returning();
    await notifyAdmin({
      type: "order_paid",
      title: "Nueva orden pagada",
      body: `${updated.customerName} completó la orden de tienda #${updated.id}.`,
      severity: "success",
      href: "/admin/orders",
      entityType: "order",
      entityId: updated.id,
      metadata: { orderId: updated.id, total: updated.total },
      dedupeKey: `order:${updated.id}:paid-admin-notification`,
    });
    let sms = null;
    if (updated.smsConsent && updated.customerPhone && await isTwilioEnabled()) {
      await setSmsPreference(updated.customerPhone, {
        consentStatus: "subscribed",
        consentSource: "checkout",
        consentVersion: "2026-08-17",
        allowResubscribe: true,
      });
      sms = await sendSms(
        updated.customerPhone,
        `Hi ${updated.customerName.split(/\s+/)[0]}, your Iron Transformation order #${updated.id} is confirmed. Reply STOP to opt out.`,
        {
          category: "transactional",
          eventType: "order_confirmation",
          dedupeKey: `order:${updated.id}:confirmation`,
          metadata: { orderId: updated.id },
        },
      );
    }
    const adminPhone = await getTwilioNotificationPhone();
    if (adminPhone && await isTwilioEnabled()) {
      await sendSms(
        adminPhone,
        `Paid shop order #${updated.id}: ${updated.customerName} — $${updated.total.toFixed(2)}. Review in Admin → Orders.`,
        {
          category: "admin",
          eventType: "paid_order",
          dedupeKey: `order:${updated.id}:admin-notification`,
          bypassConsent: true,
          bypassQuietHours: true,
          metadata: { orderId: updated.id },
        },
      );
    }
    res.json({ ok: true, order: updated, sms });
  } catch (error) {
    console.error("Unable to confirm payment", error);
    res.status(400).json({ error: "We could not confirm the payment. Please contact us." });
  }
});

export default router;