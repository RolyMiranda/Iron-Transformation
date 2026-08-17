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
  const label = eventName === "phone_click"
    ? googleAdsTrackingConfig.phoneConversionLabel
    : eventName === "quote_submitted"
      ? googleAdsTrackingConfig.leadConversionLabel
      : null;
  const conversionId = googleAdsTrackingConfig.conversionId?.match(/^AW-\d+$/i)?.[0];
  if (!label || !conversionId) return;

  const analyticsWindow = window as Window & {
    gtag?: (...args: unknown[]) => void;
  };
  analyticsWindow.gtag?.("event", "conversion", {
    send_to: `${conversionId}/${label}`,
    value: 1,
    currency: "USD",
  });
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