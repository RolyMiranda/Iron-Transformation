import type { AdminNotificationInput } from "./adminNotifications";

export const QUOTE_DRAFT_IDLE_MS = 30 * 60 * 1000;
export const QUOTE_DRAFT_RETENTION_MS = 30 * 24 * 60 * 60 * 1000;

export function shouldNotifyQuoteDraft(
  updatedAt: Date | string,
  notifiedAt: Date | string | null,
  now = Date.now(),
): boolean {
  return notifiedAt === null && now - new Date(updatedAt).getTime() >= QUOTE_DRAFT_IDLE_MS;
}

export function buildQuoteDraftAbandonmentNotification(draftId: number): AdminNotificationInput {
  return {
    type: "quote_abandoned",
    title: "Borrador de cotización sin enviar",
    body: "Hay un borrador guardado hace más de 30 minutos. Revisa las solicitudes de cotización.",
    severity: "warning",
    href: `/admin/quote-drafts?draftId=${draftId}`,
    metadata: { draftId },
    dedupeKey: `quote_draft_abandoned:${draftId}`,
  };
}
