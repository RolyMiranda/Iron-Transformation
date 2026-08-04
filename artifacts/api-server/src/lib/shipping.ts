import { and, eq, inArray } from "drizzle-orm";
import { db, productsTable, systemSettingsTable, ordersTable } from "@workspace/db";
import { ensureReviewRequestForOrder } from "./reviewAutomation";

export type ShippingAddress = {
  name: string;
  street1: string;
  city: string;
  state: string;
  zip: string;
  country: string;
};

export type ShippingLine = {
  productId: number;
  quantity: number;
};

export type ShippingRate = {
  id: string;
  provider: "shippo";
  carrier: string;
  service: string;
  amount: number;
  currency: string;
  estimatedDays: number | null;
};

type ShippingConfig = {
  mode: "manual" | "automatic";
  provider: "manual" | "shippo";
  apiKey: string | null;
  origin: ShippingAddress | null;
};

const setting = async (key: string) => {
  const [row] = await db
    .select({ value: systemSettingsTable.value })
    .from(systemSettingsTable)
    .where(eq(systemSettingsTable.key, key));
  return row?.value ?? null;
};

export async function getShippingConfig(): Promise<ShippingConfig> {
  const provider = (await setting("shipping_provider")) as ShippingConfig["provider"] ?? "manual";
  const mode = (await setting("shipping_mode")) as ShippingConfig["mode"] ?? "manual";
  const apiKey = (await setting("shipping_api_key")) || process.env.SHIPPO_API_KEY || null;
  const originStreet = await setting("shipping_origin_address");
  const originCity = await setting("shipping_origin_city");
  const originState = await setting("shipping_origin_state");
  const originZip = await setting("shipping_origin_zip");
  const originName = await setting("shipping_origin_name");
  const origin = originStreet && originCity && originState && originZip
    ? {
        name: originName || "Iron Transformation",
        street1: originStreet,
        city: originCity,
        state: originState,
        zip: originZip,
        country: "US",
      }
    : null;
  return { mode, provider, apiKey, origin };
}

async function shippoRequest<T>(apiKey: string, path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`https://api.goshippo.com${path}`, {
    ...init,
    headers: {
      Authorization: `ShippoToken ${apiKey}`,
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message = body && typeof body === "object" && "detail" in body ? body.detail : `Shippo error ${response.status}`;
    throw new Error(String(message));
  }
  return body as T;
}

async function buildShipment(address: ShippingAddress, lines: ShippingLine[]) {
  const ids = [...new Set(lines.map((line) => line.productId))];
  const products = await db
    .select()
    .from(productsTable)
    .where(and(inArray(productsTable.id, ids), eq(productsTable.isShopItem, true), eq(productsTable.isActive, true)));
  const byId = new Map(products.map((product) => [product.id, product]));
  if (products.length !== ids.length) throw new Error("One or more Shop products are unavailable");

  let weightOz = 0;
  let lengthIn = 1;
  let widthIn = 1;
  let heightIn = 1;
  for (const line of lines) {
    const product = byId.get(line.productId)!;
    if (!product.shippingWeightOz || !product.shippingLengthIn || !product.shippingWidthIn || !product.shippingHeightIn) {
      throw new Error(`Shipping dimensions are missing for ${product.name}`);
    }
    weightOz += product.shippingWeightOz * line.quantity;
    lengthIn = Math.max(lengthIn, product.shippingLengthIn);
    widthIn = Math.max(widthIn, product.shippingWidthIn);
    heightIn += product.shippingHeightIn * line.quantity;
  }
  return {
    address_to: address,
    parcels: [{
      length: String(lengthIn),
      width: String(widthIn),
      height: String(heightIn),
      distance_unit: "in",
      weight: String(weightOz),
      mass_unit: "oz",
    }],
  };
}

export async function getShippingRates(address: ShippingAddress, lines: ShippingLine[]): Promise<ShippingRate[]> {
  const config = await getShippingConfig();
  if (config.mode !== "automatic" || config.provider !== "shippo") return [];
  if (!config.apiKey || !config.origin) throw new Error("Shipping provider and origin address are not configured");
  const shipment = await buildShipment(address, lines);
  const result = await shippoRequest<{ rates?: Array<Record<string, unknown>> }>(config.apiKey, "/shipments/", {
    method: "POST",
    body: JSON.stringify({ ...shipment, address_from: config.origin, async: false }),
  });
  return (result.rates ?? []).flatMap((rate) => {
    const amount = Number(rate.amount);
    const id = typeof rate.object_id === "string" ? rate.object_id : "";
    if (!id || !Number.isFinite(amount)) return [];
    const servicelevel = rate.servicelevel && typeof rate.servicelevel === "object"
      ? rate.servicelevel as Record<string, unknown>
      : {};
    return [{
      id,
      provider: "shippo" as const,
      carrier: String(rate.provider ?? "Shippo"),
      service: String(servicelevel.name ?? rate.service ?? "Shipping"),
      amount,
      currency: String(rate.currency ?? "USD"),
      estimatedDays: typeof rate.estimated_days === "number" ? rate.estimated_days : null,
    }];
  });
}

export async function getShippingRate(rateId: string): Promise<ShippingRate> {
  const config = await getShippingConfig();
  if (config.mode !== "automatic" || config.provider !== "shippo" || !config.apiKey) {
    throw new Error("Automatic shipping is not configured");
  }
  const rate = await shippoRequest<Record<string, unknown>>(config.apiKey, `/rates/${encodeURIComponent(rateId)}/`);
  const servicelevel = rate.servicelevel && typeof rate.servicelevel === "object"
    ? rate.servicelevel as Record<string, unknown>
    : {};
  return {
    id: rateId,
    provider: "shippo",
    carrier: String(rate.provider ?? "Shippo"),
    service: String(servicelevel.name ?? rate.service ?? "Shipping"),
    amount: Number(rate.amount),
    currency: String(rate.currency ?? "USD"),
    estimatedDays: typeof rate.estimated_days === "number" ? rate.estimated_days : null,
  };
}

export async function purchaseShippingLabel(rateId: string) {
  const config = await getShippingConfig();
  if (config.provider !== "shippo" || !config.apiKey) throw new Error("Shippo is not configured");
  return shippoRequest<{
    status?: string;
    label_url?: string;
    tracking_number?: string;
    tracking_url_provider?: string;
    carrier?: string;
    servicelevel?: { name?: string };
  }>(config.apiKey, "/transactions/", {
    method: "POST",
    body: JSON.stringify({ rate: rateId, label_file_type: "PDF", async: false }),
  });
}

export async function refreshShippoTracking(order: typeof ordersTable.$inferSelect) {
  const config = await getShippingConfig();
  if (config.provider !== "shippo" || !config.apiKey || !order.shippingCarrier || !order.shippingTrackingNumber) return null;
  const result = await shippoRequest<{ tracking_status?: { status?: string } }>(
    config.apiKey,
    `/tracks/${encodeURIComponent(order.shippingCarrier)}/${encodeURIComponent(order.shippingTrackingNumber)}/`,
  );
  const status = result.tracking_status?.status?.toLowerCase();
  const shippingStatus = status === "delivered"
    ? "delivered"
    : status === "failure" || status === "unknown"
      ? "exception"
      : status === "transit" || status === "in_transit" || status === "pre_transit"
        ? "shipped"
        : null;
  return shippingStatus;
}

export async function startTrackingPoller() {
  const refresh = async () => {
    try {
      const orders = await db.select().from(ordersTable).where(eq(ordersTable.shippingStatus, "shipped"));
      for (const order of orders) {
        const status = await refreshShippoTracking(order);
        if (status && status !== order.shippingStatus) {
          await db.update(ordersTable).set({
            shippingStatus: status,
            deliveredAt: status === "delivered" ? new Date() : order.deliveredAt,
          }).where(eq(ordersTable.id, order.id));
          if (status === "delivered") {
            const [updatedOrder] = await db.select().from(ordersTable).where(eq(ordersTable.id, order.id)).limit(1);
            if (updatedOrder) await ensureReviewRequestForOrder(updatedOrder);
          }
        }
      }
    } catch (error) {
      console.error("Shipping tracking refresh failed", error);
    }
  };
  await refresh();
  setInterval(refresh, 15 * 60 * 1000);
}