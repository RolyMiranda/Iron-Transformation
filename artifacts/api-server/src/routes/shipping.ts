import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db, ordersTable, systemSettingsTable } from "@workspace/db";
import { adminAuth } from "../middleware/adminAuth";
import {
  getShippingConfig,
  getShippingRates,
  purchaseShippingLabel,
  type ShippingAddress,
} from "../lib/shipping";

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

const Address = z.object({
  name: z.string().trim().min(2).max(160),
  street1: z.string().trim().min(3).max(240),
  city: z.string().trim().min(2).max(100),
  state: z.string().trim().min(2).max(30).transform(normalizeState),
  zip: z.string().trim().min(5).max(12),
  country: z.literal("US").default("US"),
});

const Lines = z.array(z.object({
  productId: z.number().int().positive(),
  quantity: z.number().int().min(1).max(99),
})).min(1).max(50);

const RateRequest = z.object({
  address: Address,
  lines: Lines,
});

const ConfigBody = z.object({
  mode: z.enum(["manual", "automatic"]),
  provider: z.enum(["manual", "shippo"]),
  apiKey: z.string().trim().max(300).optional(),
  originName: z.string().trim().max(160),
  originAddress: z.string().trim().max(240),
  originCity: z.string().trim().max(100),
  originState: z.string().trim().min(2).max(30).transform(normalizeState),
  originZip: z.string().trim().max(12),
});

async function upsertSetting(key: string, value: string, label: string, isSecret = false) {
  const [existing] = await db
    .select({ id: systemSettingsTable.id })
    .from(systemSettingsTable)
    .where(eq(systemSettingsTable.key, key));
  if (existing) {
    await db.update(systemSettingsTable).set({ value, label, category: "shipping", isSecret }).where(eq(systemSettingsTable.id, existing.id));
  } else {
    await db.insert(systemSettingsTable).values({ key, value, label, category: "shipping", isSecret });
  }
}

router.get("/shipping/status", async (_req, res): Promise<void> => {
  const config = await getShippingConfig();
  res.json({
    mode: config.mode,
    provider: config.provider,
    automaticAvailable: config.mode === "automatic" && config.provider === "shippo" && Boolean(config.apiKey && config.origin),
  });
});

router.post("/shipping/rates", async (req, res): Promise<void> => {
  const parsed = RateRequest.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  try {
    const config = await getShippingConfig();
    if (config.mode !== "automatic" || config.provider !== "shippo") {
      res.json({ rates: [], automaticAvailable: false, message: "Shipping rates will be confirmed by our team." });
      return;
    }
    const rates = await getShippingRates(parsed.data.address as ShippingAddress, parsed.data.lines);
    res.json({ rates, automaticAvailable: true });
  } catch (error) {
    res.status(400).json({ error: error instanceof Error ? error.message : "Unable to calculate shipping rates" });
  }
});

router.get("/shipping/config", adminAuth, async (_req, res): Promise<void> => {
  const config = await getShippingConfig();
  res.json({
    mode: config.mode,
    provider: config.provider,
    origin: config.origin,
    providerConfigured: Boolean(config.apiKey),
    originConfigured: Boolean(config.origin),
  });
});

router.patch("/shipping/config", adminAuth, async (req, res): Promise<void> => {
  const parsed = ConfigBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const entries = [
    ["shipping_mode", parsed.data.mode, "Shipping fulfillment mode"],
    ["shipping_provider", parsed.data.provider, "Shipping provider"],
    ["shipping_origin_name", parsed.data.originName, "Shipping origin name"],
    ["shipping_origin_address", parsed.data.originAddress, "Shipping origin street"],
    ["shipping_origin_city", parsed.data.originCity, "Shipping origin city"],
    ["shipping_origin_state", parsed.data.originState, "Shipping origin state"],
    ["shipping_origin_zip", parsed.data.originZip, "Shipping origin ZIP"],
  ] as const;
  for (const [key, value, label] of entries) await upsertSetting(key, value, label);
  if (parsed.data.apiKey) await upsertSetting("shipping_api_key", parsed.data.apiKey, "Shippo API key", true);
  res.json({ ok: true });
});

router.post("/orders/:id/shipping-label", adminAuth, async (req, res): Promise<void> => {
  const orderId = Number(req.params.id);
  if (!Number.isInteger(orderId)) {
    res.status(400).json({ error: "Invalid order id" });
    return;
  }
  const [order] = await db.select().from(ordersTable).where(eq(ordersTable.id, orderId)).limit(1);
  if (!order || order.orderType !== "shop") {
    res.status(404).json({ error: "Shop order not found" });
    return;
  }
  const rateId = typeof req.body?.rateId === "string" ? req.body.rateId : order.shippingRateId;
  if (!rateId) {
    res.status(400).json({ error: "A shipping rate is required before buying a label" });
    return;
  }
  try {
    const transaction = await purchaseShippingLabel(rateId);
    if (transaction.status !== "SUCCESS" || !transaction.tracking_number) {
      res.status(409).json({ error: `Shipping label is not ready: ${transaction.status ?? "unknown"}`, transaction });
      return;
    }
    const [updated] = await db.update(ordersTable).set({
      shippingStatus: "shipped",
      shippingRateId: rateId,
      shippingCarrier: transaction.carrier ?? order.shippingCarrier,
      shippingService: transaction.servicelevel?.name ?? order.shippingService,
      shippingTrackingNumber: transaction.tracking_number,
      shippingTrackingUrl: transaction.tracking_url_provider ?? null,
      shippingLabelUrl: transaction.label_url ?? null,
      shippedAt: new Date(),
    }).where(eq(ordersTable.id, order.id)).returning();
    res.json({ order: updated, transaction });
  } catch (error) {
    res.status(400).json({ error: error instanceof Error ? error.message : "Unable to buy shipping label" });
  }
});

export default router;