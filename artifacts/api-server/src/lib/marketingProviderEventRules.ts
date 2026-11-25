export type MarketingProviderEventKind =
  | "delivered"
  | "bounced"
  | "complained"
  | "failed"
  | "replied";

const SUPPORTED_EVENTS: Record<string, MarketingProviderEventKind> = {
  "email.delivered": "delivered",
  "email.bounced": "bounced",
  "email.complained": "complained",
  "email.failed": "failed",
  "email.received": "replied",
};

export function getMarketingProviderEventKind(eventType: string): MarketingProviderEventKind | null {
  return SUPPORTED_EVENTS[eventType.trim().toLowerCase()] ?? null;
}

export function normalizeReplyAddress(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const bracketed = value.match(/<\s*([^<>]+)\s*>/);
  const address = (bracketed?.[1] ?? value).trim().toLowerCase();
  if (!/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(address)) return null;
  return address;
}

export function isRecentMarketingSend(
  sentAt: Date | null,
  now: Date,
  maxAgeDays = 90,
): boolean {
  if (!sentAt || !Number.isFinite(sentAt.getTime())) return false;
  const age = now.getTime() - sentAt.getTime();
  return age >= 0 && age <= maxAgeDays * 24 * 60 * 60 * 1000;
}
