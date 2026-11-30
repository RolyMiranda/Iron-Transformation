export const LEAD_RADAR_DAILY_LIMIT = 10;
export const LEAD_RADAR_RECENT_CONTACT_DAYS = 14;

export const LEAD_RADAR_STATUSES = [
  "pending",
  "approved",
  "dismissed",
  "contacted",
  "replied",
  "do_not_contact",
] as const;

export type LeadRadarStatus = typeof LEAD_RADAR_STATUSES[number];

export const DELIVERABILITY_STATUSES = ["unknown", "deliverable", "bounced"] as const;
export type DeliverabilityStatus = typeof DELIVERABILITY_STATUSES[number];

export type RadarContactForRules = {
  id?: number;
  isActive: boolean;
  source: string;
  consentStatus: string;
  radarStatus: string;
  deliverabilityStatus: string;
  lastContactedAt: Date | string | null;
};

export function getLeadRadarQueueDate(
  now = new Date(),
  timeZone = "America/New_York",
): string {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${values.year}-${values.month}-${values.day}`;
}

export function isRecentlyContacted(
  lastContactedAt: Date | string | null,
  now = new Date(),
  days = LEAD_RADAR_RECENT_CONTACT_DAYS,
): boolean {
  if (!lastContactedAt) return false;
  const contactedAt = new Date(lastContactedAt).getTime();
  if (!Number.isFinite(contactedAt)) return false;
  return now.getTime() - contactedAt < days * 24 * 60 * 60 * 1000;
}

export function isLeadRadarQueueCandidate(contact: RadarContactForRules): boolean {
  return contact.isActive
    && contact.source === "public-b2b-prospect"
    && contact.consentStatus === "unknown"
    && contact.radarStatus === "pending"
    && contact.deliverabilityStatus !== "bounced";
}

export function selectLeadRadarQueueCandidates<T extends RadarContactForRules>(
  contacts: T[],
  alreadyQueuedIds = new Set<number>(),
  limit = LEAD_RADAR_DAILY_LIMIT,
): T[] {
  const queuedIds = new Set(alreadyQueuedIds);
  const selected: T[] = [];
  const max = Math.min(Math.max(0, limit), LEAD_RADAR_DAILY_LIMIT);

  for (const contact of contacts) {
    if (
      contact.id === undefined
      || queuedIds.has(contact.id)
      || !isLeadRadarQueueCandidate(contact)
    ) {
      continue;
    }
    selected.push(contact);
    queuedIds.add(contact.id);
    if (selected.length >= max) break;
  }

  return selected;
}

export function getLeadRadarSendBlockReason(
  contact: RadarContactForRules,
  now = new Date(),
): string | null {
  if (!contact.isActive) return "El contacto está inactivo.";
  if (contact.source !== "public-b2b-prospect") return "El contacto no pertenece a la cola de Lead Radar.";
  if (contact.consentStatus === "unsubscribed") return "El contacto se dio de baja.";
  if (contact.deliverabilityStatus === "bounced") return "El proveedor marcó este correo como rebotado.";
  if (contact.radarStatus === "do_not_contact") return "El contacto está marcado como no contactar.";
  if (contact.radarStatus !== "approved") return "El prospecto debe aprobarse antes de enviar.";
  if (isRecentlyContacted(contact.lastContactedAt, now)) {
    return `Este contacto ya fue contactado en los últimos ${LEAD_RADAR_RECENT_CONTACT_DAYS} días.`;
  }
  return null;
}

export function isLeadRadarStatus(value: string): value is LeadRadarStatus {
  return (LEAD_RADAR_STATUSES as readonly string[]).includes(value);
}

export function isDeliverabilityStatus(value: string): value is DeliverabilityStatus {
  return (DELIVERABILITY_STATUSES as readonly string[]).includes(value);
}