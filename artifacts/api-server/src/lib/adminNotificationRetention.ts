const ADMIN_NOTIFICATION_TIME_ZONE = "America/New_York";

function datePartsInTimeZone(date: Date, timeZone: string) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "numeric",
    day: "numeric",
    hour: "numeric",
    minute: "numeric",
    second: "numeric",
    hourCycle: "h23",
  }).formatToParts(date);

  return {
    year: Number(parts.find((part) => part.type === "year")?.value),
    month: Number(parts.find((part) => part.type === "month")?.value),
    day: Number(parts.find((part) => part.type === "day")?.value),
    hour: Number(parts.find((part) => part.type === "hour")?.value),
    minute: Number(parts.find((part) => part.type === "minute")?.value),
    second: Number(parts.find((part) => part.type === "second")?.value),
  };
}

function zonedMidnightAsDate(year: number, month: number, day: number, timeZone: string) {
  const targetUtc = Date.UTC(year, month - 1, day);
  // Sample early in the local day so a DST transition later that morning does
  // not apply the post-transition offset to midnight.
  const offsetSample = targetUtc + 6 * 60 * 60 * 1000;
  const local = datePartsInTimeZone(new Date(offsetSample), timeZone);
  const localAsUtc = Date.UTC(
    local.year,
    local.month - 1,
    local.day,
    local.hour,
    local.minute,
    local.second,
  );
  const offset = localAsUtc - offsetSample;
  return new Date(targetUtc - offset);
}

/**
 * Keep quote notifications from today and yesterday active. Older quote
 * notifications are expired at the start of yesterday in the admin's timezone.
 */
export function getQuoteNotificationRetentionCutoff(
  now = new Date(),
  timeZone = ADMIN_NOTIFICATION_TIME_ZONE,
) {
  const today = datePartsInTimeZone(now, timeZone);
  const yesterday = new Date(Date.UTC(today.year, today.month - 1, today.day) - 86_400_000);
  return zonedMidnightAsDate(
    yesterday.getUTCFullYear(),
    yesterday.getUTCMonth() + 1,
    yesterday.getUTCDate(),
    timeZone,
  );
}

export function isQuoteAdminNotification(type: string) {
  return type === "quote_created" || type.startsWith("quote_");
}
