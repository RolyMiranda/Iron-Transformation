export type CookieConsent = "accepted" | "rejected";

// Session replay is a new, material analytics feature, so a prior "accepted"
// choice is not carried forward. A previous rejection remains in effect.
const CONSENT_COOKIE = "it_cookie_consent_v2";
const LEGACY_CONSENT_COOKIE = "it_cookie_consent";
const MAX_AGE_SECONDS = 60 * 60 * 24 * 365;

function readCookie(name: string): string | null {
  if (typeof document === "undefined") return null;
  const prefix = `${name}=`;
  const value = document.cookie
    .split("; ")
    .find((part) => part.startsWith(prefix))
    ?.slice(prefix.length);
  return value ? decodeURIComponent(value) : null;
}

export function getCookieConsent(): CookieConsent | null {
  const value = readCookie(CONSENT_COOKIE);
  if (value === "accepted" || value === "rejected") return value;
  return readCookie(LEGACY_CONSENT_COOKIE) === "rejected" ? "rejected" : null;
}

export function setCookieConsent(consent: CookieConsent): void {
  if (typeof document === "undefined") return;
  const secure = window.location.protocol === "https:" ? "; Secure" : "";
  document.cookie = `${CONSENT_COOKIE}=${encodeURIComponent(consent)}; Path=/; Max-Age=${MAX_AGE_SECONDS}; SameSite=Lax${secure}`;
  window.dispatchEvent(new CustomEvent("it-cookie-consent", { detail: consent }));
}

export function requestCookiePreferences(): void {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent("it-cookie-preferences"));
  }
}

export function hasAnalyticsConsent(): boolean {
  return getCookieConsent() === "accepted";
}