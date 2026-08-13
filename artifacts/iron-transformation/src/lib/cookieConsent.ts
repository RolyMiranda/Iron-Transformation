export type CookieConsent = "accepted" | "rejected";

const CONSENT_COOKIE = "it_cookie_consent";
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
  return value === "accepted" || value === "rejected" ? value : null;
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