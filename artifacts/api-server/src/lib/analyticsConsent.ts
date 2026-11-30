const ANALYTICS_CONSENT_COOKIE = "it_cookie_consent_v2";

export function hasAcceptedAnalyticsConsent(cookieHeader: string | undefined): boolean {
  if (!cookieHeader) return false;

  let matchedCookie = false;
  let accepted = false;

  for (const part of cookieHeader.split(";")) {
    const separator = part.indexOf("=");
    if (separator < 0 || part.slice(0, separator).trim() !== ANALYTICS_CONSENT_COOKIE) continue;
    if (matchedCookie) return false;
    matchedCookie = true;

    try {
      accepted = decodeURIComponent(part.slice(separator + 1).trim()) === "accepted";
    } catch {
      return false;
    }
  }

  return matchedCookie && accepted;
}