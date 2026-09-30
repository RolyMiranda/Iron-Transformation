import { timingSafeEqual } from "node:crypto";

export function normalizeVapiPhone(value: string): string | null {
  const trimmed = value.trim();
  const digits = trimmed.replace(/\D/g, "");
  if (trimmed.startsWith("+")) {
    return /^[1-9]\d{9,14}$/.test(digits) ? `+${digits}` : null;
  }
  if (/^[2-9]\d{9}$/.test(digits)) return `+1${digits}`;
  if (/^1[2-9]\d{9}$/.test(digits)) return `+${digits}`;
  return null;
}

export function verifyVapiWebhookAuthorization(
  authorizationHeader: string | undefined,
  expectedSecret: string,
): boolean {
  if (!expectedSecret || !authorizationHeader?.startsWith("Bearer ")) return false;
  const provided = Buffer.from(authorizationHeader.slice("Bearer ".length));
  const expected = Buffer.from(expectedSecret);
  return provided.length === expected.length && timingSafeEqual(provided, expected);
}

export function hasValidVoiceCallConsent(
  consent: boolean | null,
  consentAt: Date | null,
): boolean {
  return consent === true && consentAt instanceof Date && !Number.isNaN(consentAt.getTime());
}