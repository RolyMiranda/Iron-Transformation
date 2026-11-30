const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_CHARACTERS_PATTERN = /^\+?[0-9().\-\s]+$/;

export function hasUsableQuoteDraftContact(formData: Record<string, unknown>): boolean {
  return (typeof formData.customerPhone === "string" && isValidQuotePhone(formData.customerPhone))
    || (typeof formData.customerEmail === "string" && isValidQuoteEmail(formData.customerEmail));
}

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

export function isValidQuoteContactEmail(value: unknown, required: boolean): boolean {
  const email = normalizeQuoteEmail(value);
  if (!email) return !required;
  return isValidQuoteEmail(email);
}

export type QuoteContactChannel = "phone" | "email";

export function getQuoteContactChannel(input: {
  contactPreference?: unknown;
  customerPhone?: unknown;
  customerEmail?: unknown;
}): QuoteContactChannel {
  const preference = typeof input.contactPreference === "string"
    ? input.contactPreference.trim().toLowerCase()
    : "";
  if (preference === "email") return "email";
  if (preference === "phone" || preference === "call") return "phone";

  const phone = typeof input.customerPhone === "string" ? input.customerPhone : "";
  const email = normalizeQuoteEmail(input.customerEmail);
  return !isValidQuotePhone(phone) && email ? "email" : "phone";
}

export function isValidQuoteContactSelection(input: {
  contactPreference?: unknown;
  customerPhone?: unknown;
  customerEmail?: unknown;
}): boolean {
  const channel = getQuoteContactChannel(input);
  if (channel === "email") return isValidQuoteContactEmail(input.customerEmail, true);
  const phone = typeof input.customerPhone === "string" ? input.customerPhone : "";
  return isValidQuotePhone(phone);
}

export type QuoteLocationField = "city";

export function getMissingQuoteLocationFields(
  data: {
    siteAddress?: string | null;
    city?: string | null;
    siteState?: string | null;
    zipCode?: string | null;
    pageSource?: string | null;
    style?: string | null;
    material?: string | null;
    finish?: string | null;
  },
  allowIncompleteLocation = false,
): QuoteLocationField[] {
  if (allowIncompleteLocation) return [];

  const pageSource = (data.pageSource ?? "").trim().replace(/^\/+|\/+$/g, "");
  const serviceLandingSources = new Set(["gates", "fencing", "railings", "stairs", "iron-doors"]);
  if (serviceLandingSources.has(pageSource) || pageSource.startsWith("regional-landing/")) return [];

  const hasLegacyProjectDetails = !data.pageSource && [data.style, data.material, data.finish]
    .every((value) => typeof value === "string" && value.trim().length > 0);
  if (hasLegacyProjectDetails) return [];

  return (data.city ?? "").trim() ? [] : ["city"];
}