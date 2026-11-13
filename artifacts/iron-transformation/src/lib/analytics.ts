export type AnalyticsEventName =
  | "page_view"
  | "quote_started"
  | "quote_cta_clicked"
  | "quote_form_loaded"
  | "quote_first_response"
  | "quote_submitted"
  | "quote_step_completed"
  | "quote_step_viewed"
  | "quote_activity"
  | "quote_validation_failed"
  | "quote_submit_attempted"
  | "quote_submit_failed"
  | "quote_submission_filtered"
  | "phone_click"
  | "whatsapp_click"
  | "social_facebook_click"
  | "social_instagram_click"
  | "social_youtube_click"
  | "portfolio_view"
  | "product_view"
  | "product_added_to_cart"
  | "checkout_started"
  | "checkout_payment_started"
  | "checkout_completed"
  | "catalog_filter_used"
  | "portfolio_filter_used"
  | "laura_proactive_prompt"
  | "laura_chat_opened";

import { hasAnalyticsConsent } from "@/lib/cookieConsent";
import { GOOGLE_ADS_ID, GOOGLE_ADS_LEAD_LABEL, GOOGLE_ADS_CALL_LABEL, sendAdsLeadConversion, type LeadConversionData } from "./googleAds";
import type { ProductCatalogDownloadId } from "@/lib/productCatalogDownload";

type AnalyticsValue = string | number | boolean;
type AnalyticsMetadata = Record<string, AnalyticsValue | null>;

declare global {
  interface Window {
    umami?: {
      track(name: string, data?: Record<string, AnalyticsValue>): void;
    };
  }
}

const BASE = import.meta.env.BASE_URL?.replace(/\/$/, "") || "";
const PRESENCE_SESSION_KEY = "it-visitor-presence-session";
const PRESENCE_LOCATION_KEY = "it-visitor-presence-location";
const LOCATION_LOOKUP_URL = "https://ipapi.co/json/";
const QUOTE_FUNNEL_EVENTS = new Set<AnalyticsEventName>([
  "quote_cta_clicked",
  "quote_form_loaded",
  "quote_first_response",
  "quote_started",
  "quote_step_completed",
  "quote_submitted",
  "quote_step_viewed",
  "quote_activity",
  "quote_validation_failed",
  "quote_submit_attempted",
  "quote_submit_failed",
  "quote_submission_filtered",
]);

export interface VisitorLocation {
  city?: string;
  region?: string;
  countryCode?: string;
}

let fallbackPresenceSessionId: string | null = null;
let visitorLocationPromise: Promise<VisitorLocation | null> | null = null;

function createPresenceSessionId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  // Keep the fallback UUID-shaped because the API rejects arbitrary
  // identifiers. It is only used in older browsers without randomUUID.
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (character) => {
    const random = Math.floor(Math.random() * 16);
    const value = character === "x" ? random : (random & 0x3) | 0x8;
    return value.toString(16);
  });
}

export function createAnalyticsFlowId(): string {
  return createPresenceSessionId();
}

function getPresenceSessionId(): string {
  if (fallbackPresenceSessionId) return fallbackPresenceSessionId;
  try {
    const saved = window.sessionStorage.getItem(PRESENCE_SESSION_KEY);
    if (saved) {
      fallbackPresenceSessionId = saved;
      return saved;
    }
    const created = createPresenceSessionId();
    window.sessionStorage.setItem(PRESENCE_SESSION_KEY, created);
    fallbackPresenceSessionId = created;
    return created;
  } catch {
    fallbackPresenceSessionId = createPresenceSessionId();
    return fallbackPresenceSessionId;
  }
}

function readCachedVisitorLocation(): VisitorLocation | null | undefined {
  try {
    const saved = window.sessionStorage.getItem(PRESENCE_LOCATION_KEY);
    if (!saved) return undefined;
    if (saved === "unavailable") return null;
    const parsed = JSON.parse(saved) as VisitorLocation;
    return parsed && typeof parsed === "object" ? parsed : null;
  } catch {
    return undefined;
  }
}

async function resolveVisitorLocation(): Promise<VisitorLocation | null> {
  if (!hasAnalyticsConsent()) return null;
  const cached = readCachedVisitorLocation();
  if (cached !== undefined) return cached;
  if (visitorLocationPromise) return visitorLocationPromise;

  visitorLocationPromise = (async () => {
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 2500);
    try {
      const response = await fetch(LOCATION_LOOKUP_URL, {
        signal: controller.signal,
        headers: { Accept: "application/json" },
      });
      if (!response.ok) throw new Error("Location lookup failed");
      const data = await response.json() as {
        city?: unknown;
        region?: unknown;
        country_code?: unknown;
      };
      const location: VisitorLocation = {
        city: typeof data.city === "string" ? data.city.slice(0, 100) : undefined,
        region: typeof data.region === "string" ? data.region.slice(0, 100) : undefined,
        countryCode: typeof data.country_code === "string" ? data.country_code.slice(0, 2).toUpperCase() : undefined,
      };
      if (!location.city && !location.region && !location.countryCode) throw new Error("Location was empty");
      try {
        window.sessionStorage.setItem(PRESENCE_LOCATION_KEY, JSON.stringify(location));
      } catch {
        // Location is an optional enhancement.
      }
      return location;
    } catch {
      try {
        window.sessionStorage.setItem(PRESENCE_LOCATION_KEY, "unavailable");
      } catch {
        // Storage is optional.
      }
      return null;
    } finally {
      window.clearTimeout(timeout);
      visitorLocationPromise = null;
    }
  })();

  return visitorLocationPromise;
}

export async function sendVisitorPresence(pagePath: string): Promise<void> {
  if (typeof window === "undefined" || !hasAnalyticsConsent()) return;
  const normalizedPath = pagePath.split("?")[0].split("#")[0].trim();
  if (!normalizedPath.startsWith("/") || normalizedPath.length > 300) return;

  const location = await resolveVisitorLocation();
  if (!hasAnalyticsConsent()) return;
  void fetch(`${BASE}/api/analytics/presence`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    keepalive: true,
    body: JSON.stringify({
      sessionId: getPresenceSessionId(),
      pagePath: normalizedPath,
      location,
    }),
  }).catch(() => undefined);
}

export interface GoogleAdsTrackingConfig {
  conversionId?: string | null;
  phoneConversionLabel?: string | null;
  leadConversionLabel?: string | null;
}

let googleAdsTrackingConfig: GoogleAdsTrackingConfig = {};
const configuredPhoneConversionTargets = new Set<string>();

export function configureGoogleAdsTracking(config: GoogleAdsTrackingConfig) {
  googleAdsTrackingConfig = {
    conversionId: config.conversionId?.trim() || null,
    phoneConversionLabel: config.phoneConversionLabel?.trim() || null,
    leadConversionLabel: config.leadConversionLabel?.trim() || null,
  };
}

export function configureGoogleAdsPhoneConversion(config: {
  conversionId?: string | null;
  phoneConversionLabel?: string | null;
  phoneNumber?: string | null;
  consented: boolean;
}) {
  if (!config.consented) return;
  const conversionId = config.conversionId?.trim().match(/^AW-\d+$/i)?.[0] || GOOGLE_ADS_ID;
  const label = config.phoneConversionLabel?.trim() || GOOGLE_ADS_CALL_LABEL;
  const phoneNumber = config.phoneNumber?.trim();
  if (!conversionId || !label || !phoneNumber) return;

  const target = `${conversionId}/${label}`;
  const signature = `${target}:${phoneNumber.replace(/\D/g, "")}`;
  if (configuredPhoneConversionTargets.has(signature)) return;

  const analyticsWindow = window as Window & { gtag?: (...args: unknown[]) => void };
  if (!analyticsWindow.gtag) return;
  analyticsWindow.gtag("config", target, { phone_conversion_number: phoneNumber });
  configuredPhoneConversionTargets.add(signature);
}

function getCampaignAttribution(): Record<string, string> {
  const keys = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term", "gclid", "wbraid", "gbraid"];
  const current: Record<string, string> = {};
  const params = new URLSearchParams(window.location.search);
  for (const key of keys) {
    const value = params.get(key)?.trim();
    if (value) current[key] = value.slice(0, 200);
  }

  try {
    const storageKey = "it-campaign-attribution";
    if (Object.keys(current).length > 0) {
      window.sessionStorage.setItem(storageKey, JSON.stringify(current));
      return current;
    }
    const saved = window.sessionStorage.getItem(storageKey);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (parsed && typeof parsed === "object") return parsed as Record<string, string>;
    }
  } catch {
    // Attribution is optional and must never block a conversion event.
  }
  return current;
}

function fireGoogleAdsConversion(eventName: AnalyticsEventName, contact?: LeadConversionData) {
  const conversionId = googleAdsTrackingConfig.conversionId?.match(/^AW-\d+$/i)?.[0] || GOOGLE_ADS_ID;
  if (!conversionId) return;

  const analyticsWindow = window as Window & {
    gtag?: (...args: unknown[]) => void;
  };
  if (eventName === "phone_click") {
    const label = googleAdsTrackingConfig.phoneConversionLabel;
    // Website-call actions measure actual calls through Google's forwarding
    // number, not clicks on a tel: link.
    if (!label || label === GOOGLE_ADS_CALL_LABEL) return;
    analyticsWindow.gtag?.("event", "conversion", {
      send_to: `${conversionId}/${label}`,
      value: 1,
      currency: "USD",
    });
    return;
  }

  if (eventName !== "quote_submitted") return;

  const label = conversionId === GOOGLE_ADS_ID ? GOOGLE_ADS_LEAD_LABEL : googleAdsTrackingConfig.leadConversionLabel;
  if (label && analyticsWindow.gtag) {
    void sendAdsLeadConversion(analyticsWindow.gtag, hasAnalyticsConsent, `${conversionId}/${label}`, contact)
      .catch(() => undefined);
  }
}

function toUmamiMetadata(metadata?: AnalyticsMetadata): Record<string, AnalyticsValue> | undefined {
  const entries = Object.entries(metadata ?? {}).filter(
    ([key, value]) => !["session_id", "quote_flow_id"].includes(key) && value !== null && ["string", "number", "boolean"].includes(typeof value),
  ) as Array<[string, AnalyticsValue]>;
  return entries.length > 0 ? Object.fromEntries(entries) : undefined;
}

export function trackEvent(
  eventName: AnalyticsEventName,
  metadata?: AnalyticsMetadata,
  conversionContact?: LeadConversionData,
) {
  // Analytics is optional and must never be sent before consent.
  if (!hasAnalyticsConsent()) return;
  // Keep one stable flow key for the quote funnel. Callers can provide an
  // explicit flow when a separate quote form needs independent measurement.
  const trackingMetadata = QUOTE_FUNNEL_EVENTS.has(eventName)
    ? { flow: "quote", ...metadata }
    : metadata;
  const pageSource = trackingMetadata?.page_source ?? (window.location.pathname.replace(/^\/+|\/+$/g, "") || null);
  const attribution = getCampaignAttribution();
  if (eventName !== "page_view") {
    try {
      // Replit injects this tracker only for published sites with analytics enabled.
      // The optional call is safe during local development and before injection.
        window.umami?.track(eventName, toUmamiMetadata(trackingMetadata));
    } catch {
      // Analytics must never break a customer interaction.
    }
  }
  // Contacts go only to Google's enhanced-conversion hashing path, never
  // Umami, operational analytics metadata, URLs, or logs.
  fireGoogleAdsConversion(eventName, conversionContact);
  void fetch(`${BASE}/api/analytics/events`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    keepalive: true,
    body: JSON.stringify({
      eventName,
      pagePath: window.location.pathname,
      metadata: {
        ...trackingMetadata,
        ...attribution,
        page_source: pageSource,
        // This is a rotating, session-scoped pseudonymous identifier. It
        // lets the server correlate consented attribution without collecting
        // a phone number or other direct identifier in public analytics.
        session_id: getPresenceSessionId(),
      },
    }),
  }).catch(() => undefined);
}

export function trackCatalogDownload(catalogId: ProductCatalogDownloadId) {
  // Keep catalog-download counts under the same optional-analytics consent
  // gate as the rest of the site's public analytics.
  if (!hasAnalyticsConsent()) return;

  void fetch(`${BASE}/api/analytics/events`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    keepalive: true,
    body: JSON.stringify({
      eventName: "catalog_download",
      pagePath: window.location.pathname,
      metadata: { catalog_id: catalogId },
    }),
  }).catch(() => undefined);
}