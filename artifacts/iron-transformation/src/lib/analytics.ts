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

export function trackEvent(
  eventName: AnalyticsEventName,
  metadata?: Record<string, string | number | boolean | null>,
) {
  // Analytics is optional and must never be sent before consent.
  if (!hasAnalyticsConsent()) return;
  const pageSource = metadata?.page_source ?? (window.location.pathname.replace(/^\/+|\/+$/g, "") || null);
  void fetch(`${BASE}/api/analytics/events`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    keepalive: true,
    body: JSON.stringify({
      eventName,
      pagePath: window.location.pathname,
      metadata: { ...metadata, page_source: pageSource },
    }),
  }).catch(() => undefined);
}