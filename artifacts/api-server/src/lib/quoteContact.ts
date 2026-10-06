const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_CHARACTERS_PATTERN = /^\+?[0-9().\-\s]+$/;

/**
 * Quote phone numbers accept common international formatting while requiring a
 * plausible number of digits. This deliberately avoids assuming a US area
 * code because the service can receive international inquiries.
 */
export function isValidQuotePhone(value: string): boolean {
  const phone = value.trim();
  const digits = phone.replace(/\D/g, "");
  return PHONE_CHARACTERS_PATTERN.test(phone) && digits.length >= 7 && digits.length <= 15;
}

export function isValidQuoteEmail(value: string): boolean {
  return value.trim().length <= 254 && EMAIL_PATTERN.test(value.trim());
}

export function normalizeQuoteEmail(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const email = value.trim().toLowerCase();
  return email || null;
}

export type QuoteLocationField = "siteAddress" | "city" | "siteState" | "zipCode";

export function getMissingQuoteLocationFields(
  data: {
    siteAddress?: string | null;
    city?: string | null;
    siteState?: string | null;
    zipCode?: string | null;
    style?: string | null;
    material?: string | null;
    finish?: string | null;
  },
  allowIncompleteLocation = false,
): QuoteLocationField[] {
  if (allowIncompleteLocation) return [];

  const hasLegacyProjectDetails = [data.style, data.material, data.finish]
    .every((value) => typeof value === "string" && value.trim().length > 0);
  if (hasLegacyProjectDetails) return [];

  const missing: QuoteLocationField[] = [];
  if ((data.siteAddress ?? "").trim().length < 3) missing.push("siteAddress");
  if (!(data.city ?? "").trim()) missing.push("city");
  if ((data.siteState ?? "").trim().length < 2) missing.push("siteState");
  if (!/^\d{5}(?:-\d{4})?$/.test((data.zipCode ?? "").trim())) missing.push("zipCode");
  return missing;
}