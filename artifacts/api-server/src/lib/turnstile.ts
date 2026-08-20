import type { Request } from "express";

type TurnstileResponse = {
  success?: boolean;
  "error-codes"?: string[];
};

export type TurnstileVerification =
  | { ok: true; skipped: boolean }
  | { ok: false; code: "CAPTCHA_REQUIRED" | "CAPTCHA_INVALID" | "CAPTCHA_UNAVAILABLE" | "CAPTCHA_NOT_CONFIGURED" };

const VERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify";

function isProduction() {
  return process.env.NODE_ENV === "production";
}

export async function verifyTurnstile(
  token: unknown,
  _request?: Pick<Request, "ip">,
): Promise<TurnstileVerification> {
  const secret = process.env.TURNSTILE_SECRET_KEY?.trim();

  // Local development remains usable before the site is configured, while
  // production fails closed instead of silently bypassing bot protection.
  if (!secret) {
    return isProduction()
      ? { ok: false, code: "CAPTCHA_NOT_CONFIGURED" }
      : { ok: true, skipped: true };
  }

  if (typeof token !== "string" || token.trim().length < 10) {
    return { ok: false, code: "CAPTCHA_REQUIRED" };
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 4_000);

  try {
    const response = await fetch(VERIFY_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        secret,
        response: token.trim(),
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      return { ok: false, code: "CAPTCHA_UNAVAILABLE" };
    }

    const payload = (await response.json()) as TurnstileResponse;
    return payload.success
      ? { ok: true, skipped: false }
      : { ok: false, code: "CAPTCHA_INVALID" };
  } catch {
    return { ok: false, code: "CAPTCHA_UNAVAILABLE" };
  } finally {
    clearTimeout(timeout);
  }
}

export function captchaErrorStatus(
  code: "CAPTCHA_REQUIRED" | "CAPTCHA_INVALID" | "CAPTCHA_UNAVAILABLE" | "CAPTCHA_NOT_CONFIGURED",
) {
  return code === "CAPTCHA_UNAVAILABLE" || code === "CAPTCHA_NOT_CONFIGURED" ? 503 : 400;
}