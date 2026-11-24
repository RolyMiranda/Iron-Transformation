// Account and action IDs supplied in the site's Google Ads installation brief.
export const GOOGLE_ADS_ID = "AW-649651735";
export const GOOGLE_ADS_LEAD_LABEL = "S02CCNKIu7kcEJfM47UC";
export const GOOGLE_ADS_CALL_LABEL = "j-XOCJ-er-McEJfM47UC";
export const GOOGLE_ADS_PHONE_CLICK_LABEL = "DNnhCNjl3L4dEJfM47UC";

export interface LeadConversionData {
  email?: string;
  phone?: string;
  transactionId?: string | number;
}

export function normalizeAdsPhone(raw = ""): string | undefined {
  const digits = raw.replace(/\D/g, "");
  if (digits.length === 10) return `+1${digits}`;
  if (digits.length === 11 && digits.startsWith("1")) return `+${digits}`;
  if (raw.trim().startsWith("+") && digits.length >= 8 && digits.length <= 15) return `+${digits}`;
  return undefined;
}

export async function hashAdsContact(contact: LeadConversionData): Promise<Record<string, string>> {
  const result: Record<string, string> = {};
  const hash = async (value: string) => {
    const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
    return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
  };
  let email = contact.email?.trim().toLowerCase();
  if (email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    const [local, domain] = email.split("@");
    if (domain === "gmail.com" || domain === "googlemail.com") email = `${local.replace(/\./g, "")}@${domain}`;
    result.sha256_email_address = await hash(email);
  }
  const phone = normalizeAdsPhone(contact.phone);
  if (phone) result.sha256_phone_number = await hash(phone);
  return result;
}

const sentLeads = new Set<string>();

// This helper is only called after a successful server submission. Recheck
// consent after hashing too: preferences may change during the async work.
export async function sendAdsLeadConversion(
  gtag: (...args: unknown[]) => void,
  hasConsent: () => boolean,
  destination: string,
  contact: LeadConversionData = {},
) {
  if (!hasConsent()) return;
  let userData: Record<string, string> = {};
  try {
    userData = await hashAdsContact(contact);
  } catch {
    // Missing Web Crypto must not prevent basic consented conversion tracking.
  }
  if (!hasConsent()) return;
  const key = contact.transactionId != null ? `${destination}:${contact.transactionId}` : "";
  if (key && sentLeads.has(key)) return;
  if (key) sentLeads.add(key);
  gtag("set", "user_data", Object.keys(userData).length ? userData : null);
  gtag("event", "conversion", {
    send_to: destination,
    value: 1.0,
    currency: "USD",
    ...(contact.transactionId != null ? { transaction_id: String(contact.transactionId) } : {}),
  });
  // Do not retain one visitor's contact on later page/click events.
  gtag("set", "user_data", null);
}

export function sendAdsPhoneClickConversion(
  gtag: (...args: unknown[]) => void,
  hasConsent: () => boolean,
  conversionId = GOOGLE_ADS_ID,
) {
  if (!hasConsent()) return;
  const validConversionId = conversionId.trim().match(/^AW-\d+$/i)?.[0];
  if (!validConversionId) return;

  gtag("event", "conversion", {
    send_to: `${validConversionId}/${GOOGLE_ADS_PHONE_CLICK_LABEL}`,
    value: 1,
    currency: "USD",
  });
}
