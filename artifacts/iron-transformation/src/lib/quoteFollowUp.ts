export const QUOTE_FOLLOW_UP_STATUSES = [
  "needs_review",
  "contacted",
  "visit_scheduled",
  "visited",
  "awaiting_final_price",
  "price_sent",
  "awaiting_customer",
  "follow_up",
  "closed",
] as const;

export const quoteFollowUpStatusLabels: Record<(typeof QUOTE_FOLLOW_UP_STATUSES)[number], string> = {
  needs_review: "Nueva / por contactar",
  contacted: "Contactado",
  visit_scheduled: "Visita programada",
  visited: "Visita realizada",
  awaiting_final_price: "Precio en preparación",
  price_sent: "Cotización enviada",
  awaiting_customer: "Esperando respuesta",
  follow_up: "Seguimiento pendiente",
  closed: "Seguimiento concluido",
};

export const QUOTE_COMMERCIAL_STAGES = [
  ...QUOTE_FOLLOW_UP_STATUSES,
  "accepted",
  "rejected",
] as const;

export type QuoteCommercialStage = (typeof QUOTE_COMMERCIAL_STAGES)[number];

export const quoteCommercialStageLabels: Record<QuoteCommercialStage, string> = {
  ...quoteFollowUpStatusLabels,
  accepted: "Aceptada",
  rejected: "Rechazada",
};

const quoteFollowUpStatusSet = new Set<string>(QUOTE_FOLLOW_UP_STATUSES);

export function getQuoteCommercialStage(
  status: string,
  followUpStatus: string | null | undefined,
): QuoteCommercialStage {
  if (status === "accepted" || status === "rejected") return status;
  return followUpStatus && quoteFollowUpStatusSet.has(followUpStatus)
    ? followUpStatus as QuoteCommercialStage
    : "needs_review";
}

const DEFAULT_TIME_ZONE = "America/New_York";

function safeTimeZone(timeZone: string): string {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone }).format(new Date(0));
    return timeZone;
  } catch {
    return DEFAULT_TIME_ZONE;
  }
}

function dateParts(value: Date, timeZone: string): Record<string, string> {
  return Object.fromEntries(
    new Intl.DateTimeFormat("en-US", {
      timeZone: safeTimeZone(timeZone),
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    }).formatToParts(value).map(({ type, value: part }) => [type, part]),
  );
}

export function getDateKeyInTimeZone(value: string | Date, timeZone: string): string | null {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  const parts = dateParts(date, timeZone);
  return `${parts.year}-${parts.month}-${parts.day}`;
}

export function formatDateTimeInTimeZone(value: string | Date, timeZone: string): string {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "Fecha no disponible";
  return new Intl.DateTimeFormat("es-US", {
    timeZone: safeTimeZone(timeZone),
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

export function toDateTimeLocalInTimeZone(value: string | null | undefined, timeZone: string): string {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const parts = dateParts(date, timeZone);
  return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}`;
}

function offsetAt(timestamp: number, timeZone: string): number {
  const parts = dateParts(new Date(timestamp), timeZone);
  const representedAsUtc = Date.UTC(
    Number(parts.year),
    Number(parts.month) - 1,
    Number(parts.day),
    Number(parts.hour),
    Number(parts.minute),
  );
  return representedAsUtc - timestamp;
}

export function dateTimeLocalInTimeZoneToIso(value: string, timeZone: string): string | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(value);
  if (!match) return null;
  const [, year, month, day, hour, minute] = match;
  const wallClockUtc = Date.UTC(Number(year), Number(month) - 1, Number(day), Number(hour), Number(minute));
  const zone = safeTimeZone(timeZone);
  let instant = wallClockUtc - offsetAt(wallClockUtc, zone);
  instant = wallClockUtc - offsetAt(instant, zone);
  const result = new Date(instant);
  return toDateTimeLocalInTimeZone(result.toISOString(), zone) === value ? result.toISOString() : null;
}