import { eq } from "drizzle-orm";
import { db, systemSettingsTable } from "@workspace/db";

const LOCAL_RADIUS_MILES = 40;
const ROUTE_ENDPOINT = "https://router.project-osrm.org/route/v1/driving";
const ZIP_ENDPOINT = "https://api.zippopotam.us/us";
// This is the public workshop address already used by the site's pickup copy.
// Admin settings still take precedence when the business changes locations.
const DEFAULT_WORKSHOP_ORIGIN = {
  name: "Iron Transformation",
  address: "4477 122nd Ave N",
  city: "Clearwater",
  state: "FL",
  zip: "33762",
} as const;

type Coordinates = { latitude: number; longitude: number };
type ServiceAreaOptions = { fulfillmentOption: "installation" | "fabrication_delivery" | "fabrication_pickup" };

export type QuoteServiceArea = {
  serviceZone: "local" | "extended";
  straightLineMiles: number | null;
  travelMiles: number | null;
  travelMinutes: number | null;
  plannedVisits: number;
  travelCharge: number | null;
  routeSource: "osrm" | "zip-radius" | "unavailable";
};

async function setting(key: string): Promise<string | null> {
  const [row] = await db
    .select({ value: systemSettingsTable.value })
    .from(systemSettingsTable)
    .where(eq(systemSettingsTable.key, key))
    .limit(1);
  return row?.value?.trim() || null;
}

function validZip(zip: string) {
  return /^\d{5}(?:-\d{4})?$/.test(zip.trim());
}

async function zipCoordinates(zip: string): Promise<Coordinates | null> {
  if (!validZip(zip)) return null;
  const response = await fetch(`${ZIP_ENDPOINT}/${zip.slice(0, 5)}`, {
    headers: { accept: "application/json", "user-agent": "IronTransformation/1.0" },
    signal: AbortSignal.timeout(4500),
  });
  if (!response.ok) return null;
  const payload = await response.json() as { places?: Array<{ latitude?: string; longitude?: string }> };
  const place = payload.places?.[0];
  const latitude = Number(place?.latitude);
  const longitude = Number(place?.longitude);
  return Number.isFinite(latitude) && Number.isFinite(longitude) ? { latitude, longitude } : null;
}

function distanceMiles(from: Coordinates, to: Coordinates) {
  const earthRadiusMiles = 3958.7613;
  const latitudeDelta = (to.latitude - from.latitude) * Math.PI / 180;
  const longitudeDelta = (to.longitude - from.longitude) * Math.PI / 180;
  const a = Math.sin(latitudeDelta / 2) ** 2
    + Math.cos(from.latitude * Math.PI / 180)
    * Math.cos(to.latitude * Math.PI / 180)
    * Math.sin(longitudeDelta / 2) ** 2;
  return earthRadiusMiles * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

async function route(from: Coordinates, to: Coordinates) {
  const response = await fetch(
    `${ROUTE_ENDPOINT}/${from.longitude},${from.latitude};${to.longitude},${to.latitude}?overview=false`,
    { headers: { accept: "application/json", "user-agent": "IronTransformation/1.0" }, signal: AbortSignal.timeout(5000) },
  );
  if (!response.ok) return null;
  const payload = await response.json() as { code?: string; routes?: Array<{ distance?: number; duration?: number }> };
  const result = payload.routes?.[0];
  if (payload.code !== "Ok" || !result || !Number.isFinite(result.distance) || !Number.isFinite(result.duration)) return null;
  const distance = result.distance;
  const duration = result.duration;
  if (typeof distance !== "number" || typeof duration !== "number") return null;
  return { miles: distance / 1609.344, minutes: Math.max(1, Math.round(duration / 60)) };
}

function parseZipList(value: string | null) {
  return new Set((value ?? "")
    .split(/[\s,;]+/)
    .map((zip) => zip.trim().slice(0, 5))
    .filter((zip) => /^\d{5}$/.test(zip)));
}

export async function evaluateQuoteServiceArea(
  zipCode: string,
  options: ServiceAreaOptions,
): Promise<QuoteServiceArea> {
  const [configuredOriginZip, localZipSetting] = await Promise.all([
    setting("shipping_origin_zip"),
    setting("quote_local_zip_codes"),
  ]);
  const originZip = configuredOriginZip || DEFAULT_WORKSHOP_ORIGIN.zip;
  const customerZip = zipCode.trim().slice(0, 5);
  const explicitLocal = parseZipList(localZipSetting).has(customerZip);
  const [originCoordinates, customerCoordinates] = await Promise.all([
    originZip ? zipCoordinates(originZip) : Promise.resolve(null),
    zipCoordinates(customerZip),
  ]);
  const straightLineMiles = originCoordinates && customerCoordinates
    ? distanceMiles(originCoordinates, customerCoordinates)
    : null;
  const inRadius = straightLineMiles !== null && straightLineMiles <= LOCAL_RADIUS_MILES;
  // When coordinates are available, the 40-mile straight-line radius is
  // authoritative. The editable ZIP list is a safe fallback while the
  // workshop origin is being configured.
  const serviceZone = straightLineMiles !== null
    ? (inRadius ? "local" : "extended")
    : (explicitLocal ? "local" : "extended");
  const routeResult = options.fulfillmentOption === "fabrication_pickup"
    ? null
    : originCoordinates && customerCoordinates
    ? await route(originCoordinates, customerCoordinates).catch(() => null)
    : null;
  const plannedVisits = options.fulfillmentOption === "installation"
    ? 2
    : options.fulfillmentOption === "fabrication_delivery"
      ? 1
      : 0;
  // Travel is not priced with a fixed per-mile rate. For extended projects,
  // the final proposal includes the applicable travel cost.
  const travelCharge = options.fulfillmentOption === "fabrication_pickup"
    ? 0
    : serviceZone === "local"
      ? 0
      : null;

  return {
    serviceZone,
    straightLineMiles: straightLineMiles === null ? null : Math.round(straightLineMiles * 10) / 10,
    travelMiles: routeResult ? Math.round(routeResult.miles * 10) / 10 : null,
    travelMinutes: routeResult?.minutes ?? null,
    plannedVisits,
    travelCharge,
    routeSource: routeResult ? "osrm" : (straightLineMiles !== null ? "zip-radius" : "unavailable"),
  };
}