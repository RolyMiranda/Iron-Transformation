const DAILY_QUOTES_LANDING_PREFIX = "iron-admin:daily-quotes-landing:v1";

function localDateKey(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/**
 * Returns true once per local calendar day for each account and browser.
 * Session storage is used only when persistent browser storage is unavailable.
 */
export function shouldOpenQuotesOnDailyLogin(
  accountKey: string,
  date = new Date(),
  storage?: Storage | null,
): boolean {
  if (!accountKey || typeof window === "undefined") return false;

  const key = `${DAILY_QUOTES_LANDING_PREFIX}:${encodeURIComponent(accountKey)}`;
  const day = localDateKey(date);
  try {
    const persistentStorage = storage === undefined ? window.localStorage : storage;
    if (persistentStorage) {
      if (persistentStorage.getItem(key) === day) return false;
      persistentStorage.setItem(key, day);
      return true;
    }
  } catch {
    // Fall through to session storage if local storage is blocked.
  }

  try {
    if (window.sessionStorage.getItem(key) === day) return false;
    window.sessionStorage.setItem(key, day);
    return true;
  } catch {
    return false;
  }
}
