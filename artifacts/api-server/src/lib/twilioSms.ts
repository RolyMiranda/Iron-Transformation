import { ReplitConnectors } from "@replit/connectors-sdk";
import { db, systemSettingsTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { createHmac, timingSafeEqual } from "crypto";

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

export function normalizePhone(value: string): string {
  const trimmed = value.trim();
  if (trimmed.startsWith("+")) {
    return `+${trimmed.slice(1).replace(/\D/g, "")}`;
  }
  const digits = trimmed.replace(/\D/g, "");
  if (digits.length === 10) return `+1${digits}`;
  if (digits.length === 11 && digits.startsWith("1")) return `+${digits}`;
  return `+${digits}`;
}

export function getPublicSiteUrl(): string {
  return (process.env.PUBLIC_SITE_URL || "https://irontransformation.com").replace(/\/+$/, "");
}

async function getConfiguredValue(key: string): Promise<string | undefined> {
  const environmentValue = process.env[key]?.trim();
  if (environmentValue) return environmentValue;
  const [setting] = await db
    .select({ value: systemSettingsTable.value })
    .from(systemSettingsTable)
    .where(eq(systemSettingsTable.key, key.toLowerCase()))
    .limit(1);
  return setting?.value?.trim() || undefined;
}

export async function getTwilioAuthToken(): Promise<string | undefined> {
  return getConfiguredValue("TWILIO_AUTH_TOKEN");
}

export function validateTwilioSignature(
  url: string,
  params: Record<string, unknown>,
  signature: string | undefined,
  authToken: string | undefined,
): boolean {
  if (!signature || !authToken) return false;
  const data = url + Object.keys(params).sort().map((key) => `${key}${String(params[key] ?? "")}`).join("");
  const expected = createHmac("sha1", authToken).update(data).digest("base64");
  const providedBuffer = Buffer.from(signature);
  const expectedBuffer = Buffer.from(expected);
  return providedBuffer.length === expectedBuffer.length
    && timingSafeEqual(providedBuffer, expectedBuffer);
}

export async function isTwilioEnabled(): Promise<boolean> {
  const value = await getConfiguredValue("TWILIO_ENABLED");
  return value === "true";
}

export async function getTwilioStatus() {
  const enabled = await isTwilioEnabled();
  const accountSid = await getConfiguredValue("TWILIO_ACCOUNT_SID");
  const apiKeySid = await getConfiguredValue("TWILIO_API_KEY_SID");
  const apiKeySecret = await getConfiguredValue("TWILIO_API_KEY_SECRET");
  const fromNumber = await getConfiguredValue("TWILIO_FROM_NUMBER");
  const authToken = await getTwilioAuthToken();
  const confirmedAt = await getConfiguredValue("TWILIO_CONFIRMED_AT");
  const directApiValue = await getConfiguredValue("TWILIO_DIRECT_API");
  const connectorConfigured = !directApiValue || directApiValue !== "true";
  const credentialsConfigured = connectorConfigured
    ? true
    : Boolean(accountSid && apiKeySid && apiKeySecret);
  return {
    enabled,
    mode: directApiValue === "true" ? "direct" : "replit_connector",
    credentialsConfigured,
    senderConfigured: Boolean(fromNumber),
    authTokenConfigured: Boolean(authToken),
    confirmed: Boolean(confirmedAt),
    // Keep the integration visibly "not ready" until a sender is configured.
    // The connector may be installed while Twilio itself is still unconfigured.
    configured: credentialsConfigured && Boolean(fromNumber) && Boolean(authToken),
    accountSidConfigured: Boolean(accountSid),
    apiKeySidConfigured: Boolean(apiKeySid),
    apiKeySecretConfigured: Boolean(apiKeySecret),
    fromNumber: fromNumber ? `${fromNumber.slice(0, 3)}••••${fromNumber.slice(-2)}` : null,
  };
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
  const accountSid = await getConfiguredValue("TWILIO_ACCOUNT_SID");
  const apiKeySid = await getConfiguredValue("TWILIO_API_KEY_SID");
  const apiKeySecret = await getConfiguredValue("TWILIO_API_KEY_SECRET");
  const useDirectCredentials = (await getConfiguredValue("TWILIO_DIRECT_API")) === "true";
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
  const configuredAccountSid = (await getConfiguredValue("TWILIO_DIRECT_API")) === "true"
    ? await getConfiguredValue("TWILIO_ACCOUNT_SID")
    : undefined;
  const accountSid = configuredAccountSid || await (async () => {
    const accounts = await twilioRequest("/2010-04-01/Accounts.json?PageSize=1");
    const account = Array.isArray(accounts.accounts)
      ? accounts.accounts[0] as Record<string, unknown> | undefined
      : undefined;
    return typeof account?.sid === "string" ? account.sid : "";
  })();
  if (!accountSid) throw new Error("Twilio account is connected but no account SID was returned");

  const configuredFrom = await getConfiguredValue("TWILIO_FROM_NUMBER");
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
      StatusCallback: `${getPublicSiteUrl()}/api/twilio/status`,
      StatusCallbackMethod: "POST",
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