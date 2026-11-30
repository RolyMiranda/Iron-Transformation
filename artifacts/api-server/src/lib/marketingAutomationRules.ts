const MAX_BATCH_SIZE = 10;

type ScheduleConfig = {
  frequency: "daily" | "every_2_days";
  hour: number;
  minute: number;
  timezone: string;
};

type ReadinessInput = {
  provider: "resend" | "smtp";
  configured: boolean;
  configIssue?: string | null;
  domainStatus?: string;
  domainMessage?: string;
  testAccepted: boolean;
  siteUrl?: string | null;
};

export function getAutomationReadiness(input: ReadinessInput) {
  const missing: string[] = [];
  if (!input.configured) {
    missing.push(input.configIssue || `Configure a verified ${input.provider === "resend" ? "Resend sender address" : "SMTP sender"}.`);
  }
  if (input.provider === "resend" && input.domainStatus && !["verified", "unavailable"].includes(input.domainStatus)) {
    missing.push(input.domainMessage || "The Resend sending domain is not verified.");
  }
  if (!input.testAccepted) {
    missing.push(`Send a ${input.provider === "resend" ? "Resend" : "SMTP"} test email and confirm the provider accepted it; inbox delivery is not verified.`);
  }
  if (!input.siteUrl?.trim()) missing.push("Falta la URL pública del sitio.");
  return { ready: missing.length === 0, missing };
}

function getLocalParts(date: Date, timezone: string) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const values = Object.fromEntries(parts.filter((part) => part.type !== "literal").map((part) => [part.type, Number(part.value)]));
  return {
    year: values.year,
    month: values.month,
    day: values.day,
    hour: values.hour,
    minute: values.minute,
    second: values.second,
  };
}

function localPartsToUtc(parts: { year: number; month: number; day: number; hour: number; minute: number; second?: number }, timezone: string) {
  const desiredUtcMs = Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second ?? 0);
  const initial = new Date(desiredUtcMs);
  const actual = getLocalParts(initial, timezone);
  const actualAsUtcMs = Date.UTC(actual.year, actual.month - 1, actual.day, actual.hour, actual.minute, actual.second);
  return new Date(desiredUtcMs + (desiredUtcMs - actualAsUtcMs));
}

function addCalendarDays(parts: { year: number; month: number; day: number }, days: number) {
  const date = new Date(Date.UTC(parts.year, parts.month - 1, parts.day + days));
  return { year: date.getUTCFullYear(), month: date.getUTCMonth() + 1, day: date.getUTCDate() };
}

export function calculateNextMarketingAutomationRun(after: Date, config: ScheduleConfig) {
  const local = getLocalParts(after, config.timezone);
  const increment = config.frequency === "every_2_days" ? 2 : 1;
  let dateParts = { year: local.year, month: local.month, day: local.day };
  let candidate = localPartsToUtc({ ...dateParts, hour: config.hour, minute: config.minute }, config.timezone);
  if (candidate <= after) {
    dateParts = addCalendarDays(dateParts, increment);
    candidate = localPartsToUtc({ ...dateParts, hour: config.hour, minute: config.minute }, config.timezone);
  }
  return candidate;
}

function shuffle<T>(items: T[]) {
  const result = [...items];
  for (let index = result.length - 1; index > 0; index--) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [result[index], result[swapIndex]] = [result[swapIndex], result[index]];
  }
  return result;
}

export function selectAutomationContacts<T extends { id: number; isActive: boolean; consentStatus: string }>(
  contacts: T[],
  recentContactIds: Set<number>,
  batchSize = MAX_BATCH_SIZE,
) {
  const eligible = contacts.filter((contact) => contact.isActive && contact.consentStatus === "subscribed");
  const freshContacts = eligible.filter((contact) => !recentContactIds.has(contact.id));
  return shuffle(freshContacts.length ? freshContacts : eligible).slice(0, Math.min(MAX_BATCH_SIZE, batchSize));
}