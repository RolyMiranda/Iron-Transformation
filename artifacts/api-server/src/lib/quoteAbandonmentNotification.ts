import { aggregateQuoteFunnel, type QuoteFunnelEvent } from "./analyticsFunnel.ts";
import type { AdminNotificationInput } from "./adminNotifications";

export function buildQuoteAbandonmentNotifications(
  events: readonly QuoteFunnelEvent[],
  now = Date.now(),
): AdminNotificationInput[] {
  const consentedEvents = events.filter((event) => event.metadata?.consentVerified === true);
  const metrics = aggregateQuoteFunnel(consentedEvents, {
    now,
    // The default report limit is for display. Notifications must cover every
    // eligible flow returned by this scan so older records cannot starve newer ones.
    recordLimit: consentedEvents.length,
  });

  return metrics.abandonment.records.map((flow) => ({
    type: "quote_abandoned",
    title: "Intento de cotización sin actividad",
    body: `Un intento de cotización con consentimiento lleva ${metrics.abandonment.idleThresholdMinutes} minutos o más sin actividad. Revisa el embudo anónimo.`,
    severity: "warning",
    href: "/admin/analytics",
    metadata: { anonymousId: flow.anonymousId },
    dedupeKey: `quote_abandoned:${flow.anonymousId}`,
  }));
}