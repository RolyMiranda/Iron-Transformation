import { createHmac, timingSafeEqual } from "node:crypto";

export interface UploadGrant {
  objectPath: string;
  contentType: string;
  size: number;
  purpose: "quote" | "public-site";
  expiresAt: number;
}

function signingKey(): string {
  const key = process.env.SESSION_SECRET;
  if (!key || key.length < 32) {
    throw new Error("SESSION_SECRET must contain at least 32 characters to sign upload grants");
  }
  return key;
}

function signature(payload: string): string {
  return createHmac("sha256", signingKey()).update(payload).digest("base64url");
}

export function createUploadGrant(input: Omit<UploadGrant, "expiresAt">, ttlMs = 15 * 60_000): string {
  const payload = Buffer.from(JSON.stringify({
    ...input,
    expiresAt: Date.now() + ttlMs,
  })).toString("base64url");
  return `${payload}.${signature(payload)}`;
}

export function verifyUploadGrant(
  token: string,
  expectedPurpose: UploadGrant["purpose"],
): UploadGrant | null {
  const [payload, suppliedSignature, extra] = token.split(".");
  if (!payload || !suppliedSignature || extra) return null;

  let expectedSignature: string;
  try {
    expectedSignature = signature(payload);
  } catch {
    return null;
  }
  const supplied = Buffer.from(suppliedSignature);
  const expected = Buffer.from(expectedSignature);
  if (supplied.length !== expected.length || !timingSafeEqual(supplied, expected)) return null;

  try {
    const grant = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as UploadGrant;
    if (
      grant.purpose !== expectedPurpose ||
      !Number.isSafeInteger(grant.size) ||
      !Number.isSafeInteger(grant.expiresAt) ||
      grant.expiresAt <= Date.now() ||
      !/^\/objects\/[A-Za-z0-9._/-]+$/.test(grant.objectPath) ||
      grant.objectPath.includes("..")
    ) {
      return null;
    }
    return grant;
  } catch {
    return null;
  }
}