import { ReplitConnectors } from "@replit/connectors-sdk";

type TwilioPayload = Record<string, unknown> & {
  message?: string;
  code?: number;
  more_info?: string;
};

export type SmsSendResult = {
  ok: true;
  messageSid: string | null;
  to: string;
  from: string;
} | {
  ok: false;
  error: string;
  to: string;
};

function normalizePhone(value: string): string {
  const trimmed = value.trim();
  if (trimmed.startsWith("+")) {
    return `+${trimmed.slice(1).replace(/\D/g, "")}`;
  }
  const digits = trimmed.replace(/\D/g, "");
  if (digits.length === 10) return `+1${digits}`;
  if (digits.length === 11 && digits.startsWith("1")) return `+${digits}`;
  return `+${digits}`;
}

function getPublicSiteUrl(): string {
  return (process.env.PUBLIC_SITE_URL || "https://irontransformation.com").replace(/\/+$/, "");
}

export function getReviewUrl(token: string): string {
  return `${getPublicSiteUrl()}/review/${encodeURIComponent(token)}`;
}

export function renderSmsTemplate(
  template: string,
  values: { name?: string; link?: string; projectType?: string },
): string {
  return template
    .replaceAll("{{name}}", values.name || "there")
    .replaceAll("{{link}}", values.link || "")
    .replaceAll("{{projectType}}", values.projectType || "project")
    .trim();
}

export const DEFAULT_INITIAL_REVIEW_SMS =
  "Hi {{name}}, thank you for choosing Iron Transformation! We'd love your feedback: {{link}} Reply STOP to opt out.";

export const DEFAULT_REMINDER_REVIEW_SMS =
  "Hi {{name}}, a quick reminder from Iron Transformation: we'd appreciate your feedback on your {{projectType}}. {{link}} Reply STOP to opt out.";

export const DEFAULT_QUOTE_SMS =
  "Hi {{name}}, Iron Transformation received your quote request. We'll review your project and contact you soon. Reply STOP to opt out.";

async function twilioRequest(
  path: string,
  options?: { method?: string; body?: URLSearchParams },
): Promise<TwilioPayload> {
  const accountSid = process.env.TWILIO_ACCOUNT_SID?.trim();
  const apiKeySid = process.env.TWILIO_API_KEY_SID?.trim();
  const apiKeySecret = process.env.TWILIO_API_KEY_SECRET?.trim();
  const useDirectCredentials = process.env.TWILIO_DIRECT_API === "true";
  const hasDirectCredentials = useDirectCredentials && Boolean(accountSid || apiKeySid || apiKeySecret);

  if (useDirectCredentials && (!accountSid || !apiKeySid || !apiKeySecret)) {
    throw new Error("Twilio direct credentials are incomplete. Set Account SID, API Key SID, and API Key Secret.");
  }

  const response = hasDirectCredentials
    ? await fetch(`https://api.twilio.com${path}`, {
        method: options?.method || "GET",
        headers: {
          ...(options?.body ? { "Content-Type": "application/x-www-form-urlencoded" } : {}),
          Authorization: `Basic ${Buffer.from(`${apiKeySid}:${apiKeySecret}`).toString("base64")}`,
        },
        body: options?.body,
      })
    : await new ReplitConnectors().proxy("twilio", path, {
        method: options?.method || "GET",
        headers: options?.body ? { "Content-Type": "application/x-www-form-urlencoded" } : undefined,
        body: options?.body,
      });
  const raw = await response.text();
  let payload: TwilioPayload = {};
  try {
    payload = raw ? JSON.parse(raw) : {};
  } catch {
    payload = {};
  }

  if (!response.ok) {
    const message = typeof payload.message === "string" ? payload.message : `Twilio request failed (${response.status})`;
    throw new Error(message);
  }
  return payload;
}

async function getTwilioAccountAndSender(): Promise<{ accountSid: string; from: string }> {
  const configuredAccountSid = process.env.TWILIO_DIRECT_API === "true"
    ? process.env.TWILIO_ACCOUNT_SID?.trim()
    : undefined;
  const accountSid = configuredAccountSid || await (async () => {
    const accounts = await twilioRequest("/2010-04-01/Accounts.json?PageSize=1");
    const account = Array.isArray(accounts.accounts)
      ? accounts.accounts[0] as Record<string, unknown> | undefined
      : undefined;
    return typeof account?.sid === "string" ? account.sid : "";
  })();
  if (!accountSid) throw new Error("Twilio account is connected but no account SID was returned");

  const configuredFrom = process.env.TWILIO_FROM_NUMBER?.trim();
  if (configuredFrom) return { accountSid, from: normalizePhone(configuredFrom) };

  const phoneNumbers = await twilioRequest(`/2010-04-01/Accounts/${accountSid}/IncomingPhoneNumbers.json?PageSize=20`);
  const firstNumber = Array.isArray(phoneNumbers.incoming_phone_numbers)
    ? phoneNumbers.incoming_phone_numbers[0] as Record<string, unknown> | undefined
    : undefined;
  const from = typeof firstNumber?.phone_number === "string" ? firstNumber.phone_number : "";
  if (!from) {
    throw new Error("Twilio has no SMS-capable sender. Add a Twilio phone number or set TWILIO_FROM_NUMBER.");
  }
  return { accountSid, from };
}

export async function sendSms(toValue: string, body: string): Promise<SmsSendResult> {
  const to = normalizePhone(toValue);
  if (!/^\+1\d{10}$/.test(to)) {
    return { ok: false, to, error: "A valid US phone number is required" };
  }
  if (!body.trim()) {
    return { ok: false, to, error: "SMS message cannot be empty" };
  }

  try {
    const { accountSid, from } = await getTwilioAccountAndSender();
    const payload = new URLSearchParams({
      To: to,
      From: from,
      Body: body.trim(),
    });
    const message = await twilioRequest(`/2010-04-01/Accounts/${accountSid}/Messages.json`, {
      method: "POST",
      body: payload,
    });
    return {
      ok: true,
      messageSid: typeof message.sid === "string" ? message.sid : null,
      to,
      from,
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to send SMS";
    return { ok: false, to, error: message };
  }
}