import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

type CaptchaPayload = {
  nonce: string;
  a: number;
  b: number;
  expiresAt: number;
};

export type LocalCaptchaResult =
  | { ok: true }
  | {
      ok: false;
      code: "CAPTCHA_REQUIRED" | "CAPTCHA_INVALID" | "CAPTCHA_EXPIRED" | "CAPTCHA_NOT_CONFIGURED";
    };

const usedTokens = new Map<string, number>();

function secret() {
  return process.env.SESSION_SECRET?.trim() || "";
}

function signature(encodedPayload: string) {
  return createHmac("sha256", secret()).update(encodedPayload).digest("base64url");
}

function encode(payload: CaptchaPayload) {
  return Buffer.from(JSON.stringify(payload)).toString("base64url");
}

function decode(token: string): { encoded: string; payload: CaptchaPayload; sig: string } | null {
  const [encoded, sig] = token.split(".");
  if (!encoded || !sig) return null;
  try {
    const payload = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8")) as CaptchaPayload;
    if (
      typeof payload.nonce !== "string" ||
      typeof payload.a !== "number" ||
      typeof payload.b !== "number" ||
      typeof payload.expiresAt !== "number"
    ) return null;
    return { encoded, payload, sig };
  } catch {
    return null;
  }
}

export function createLocalCaptcha() {
  if (!secret()) return null;
  const payload: CaptchaPayload = {
    nonce: randomBytes(18).toString("hex"),
    a: 2 + Math.floor(Math.random() * 8),
    b: 1 + Math.floor(Math.random() * 8),
    expiresAt: Date.now() + 10 * 60 * 1000,
  };
  const encoded = encode(payload);
  return {
    token: `${encoded}.${signature(encoded)}`,
    question: `${payload.a} + ${payload.b} = ?`,
    expiresAt: payload.expiresAt,
  };
}

export function verifyLocalCaptcha(token: unknown, answer: unknown): LocalCaptchaResult {
  if (!secret()) return { ok: false, code: "CAPTCHA_NOT_CONFIGURED" };
  if (typeof token !== "string" || typeof answer !== "string" || !token || !answer.trim()) {
    return { ok: false, code: "CAPTCHA_REQUIRED" };
  }
  const decoded = decode(token);
  if (!decoded) return { ok: false, code: "CAPTCHA_INVALID" };
  const expected = signature(decoded.encoded);
  const provided = Buffer.from(decoded.sig);
  const expectedBuffer = Buffer.from(expected);
  if (provided.length !== expectedBuffer.length || !timingSafeEqual(provided, expectedBuffer)) {
    return { ok: false, code: "CAPTCHA_INVALID" };
  }
  if (decoded.payload.expiresAt < Date.now()) return { ok: false, code: "CAPTCHA_EXPIRED" };
  if (usedTokens.has(decoded.payload.nonce)) return { ok: false, code: "CAPTCHA_INVALID" };

  const numericAnswer = Number(answer.trim());
  if (!Number.isInteger(numericAnswer) || numericAnswer !== decoded.payload.a + decoded.payload.b) {
    return { ok: false, code: "CAPTCHA_INVALID" };
  }

  usedTokens.set(decoded.payload.nonce, decoded.payload.expiresAt);
  for (const [nonce, expiresAt] of usedTokens) {
    if (expiresAt < Date.now()) usedTokens.delete(nonce);
  }
  return { ok: true };
}

export function captchaErrorStatus(
  code: "CAPTCHA_REQUIRED" | "CAPTCHA_INVALID" | "CAPTCHA_EXPIRED" | "CAPTCHA_NOT_CONFIGURED",
) {
  return code === "CAPTCHA_NOT_CONFIGURED" ? 503 : 400;
}