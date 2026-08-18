export type AnalyticsEventName =
  | "page_view"
  | "quote_started"
  | "quote_submitted"
  | "phone_click"
  | "sms_click"
  | "whatsapp_click"
  | "social_facebook_click"
  | "social_instagram_click"
  | "social_youtube_click"
  | "portfolio_view";

import { hasAnalyticsConsent } from "@/lib/cookieConsent";

const BASE = import.meta.env.BASE_URL?.replace(/\/$/, "") || "";

export interface GoogleAdsTrackingConfig {
  conversionId?: string | null;
  phoneConversionLabel?: string | null;
  leadConversionLabel?: string | null;
}

const GOOGLE_ADS_FORM_CONVERSIONS = [
  { label: "caRjCKeP9osZEJfM47UC" },
  { label: "HV12CNLe384aEJfM47UC" },
  { label: "S02CCNKIu7kcEJfM47UC", value: 1.0, currency: "USD" },
  { label: "se1ZCOulr-McEJfM47UC" },
] as const;

let googleAdsTrackingConfig: GoogleAdsTrackingConfig = {};

export function configureGoogleAdsTracking(config: GoogleAdsTrackingConfig) {
  googleAdsTrackingConfig = {
    conversionId: config.conversionId?.trim() || null,
    phoneConversionLabel: config.phoneConversionLabel?.trim() || null,
    leadConversionLabel: config.leadConversionLabel?.trim() || null,
  };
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

function fireGoogleAdsConversion(eventName: AnalyticsEventName) {
  const conversionId = googleAdsTrackingConfig.conversionId?.match(/^AW-\d+$/i)?.[0];
  if (!conversionId) return;

  const analyticsWindow = window as Window & {
    gtag?: (...args: unknown[]) => void;
  };
  if (eventName === "phone_click") {
    const label = googleAdsTrackingConfig.phoneConversionLabel;
    if (!label) return;
    analyticsWindow.gtag?.("event", "conversion", {
      send_to: `${conversionId}/${label}`,
      value: 1,
      currency: "USD",
    });
    return;
  }

  if (eventName !== "quote_submitted") return;

  const configuredLeadLabel = googleAdsTrackingConfig.leadConversionLabel;
  const conversions = [
    ...GOOGLE_ADS_FORM_CONVERSIONS,
    ...(configuredLeadLabel && !GOOGLE_ADS_FORM_CONVERSIONS.some(({ label }) => label === configuredLeadLabel)
      ? [{ label: configuredLeadLabel }]
      : []),
  ];

  for (const conversion of conversions) {
    const payload: Record<string, string | number> = {
      send_to: `${conversionId}/${conversion.label}`,
    };
    if ("value" in conversion && conversion.value !== undefined) {
      payload.value = conversion.value;
      payload.currency = conversion.currency;
    }
    analyticsWindow.gtag?.("event", "conversion", payload);
  }
}

export function trackEvent(
  eventName: AnalyticsEventName,
  metadata?: Record<string, string | number | boolean | null>,
) {
  // Analytics is optional and must never be sent before consent.
  if (!hasAnalyticsConsent()) return;
  const pageSource = metadata?.page_source ?? (window.location.pathname.replace(/^\/+|\/+$/g, "") || null);
  const attribution = getCampaignAttribution();
  fireGoogleAdsConversion(eventName);
  void fetch(`${BASE}/api/analytics/events`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    keepalive: true,
    body: JSON.stringify({
      eventName,
      pagePath: window.location.pathname,
      metadata: { ...metadata, ...attribution, page_source: pageSource },
    }),
  }).catch(() => undefined);
}