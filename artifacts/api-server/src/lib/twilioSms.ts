import { ReplitConnectors } from "@replit/connectors-sdk";
import { db, smsMessagesTable, smsPreferencesTable, systemSettingsTable } from "@workspace/db";
import { and, eq, gte } from "drizzle-orm";
import { createHmac, timingSafeEqual } from "crypto";
import { notifyAdmin } from "./adminNotifications";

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
  status?: string;
  deduplicated?: boolean;
} | {
  ok: false;
  error: string;
  to: string;
  status?: string;
};

export type SmsSendOptions = {
  category?: "transactional" | "review" | "admin" | "marketing" | string;
  eventType?: string;
  dedupeKey?: string;
  metadata?: Record<string, unknown>;
  bypassEnabled?: boolean;
  bypassConsent?: boolean;
  bypassQuietHours?: boolean;
  forceRetry?: boolean;
};

export type CommunicationsProvider = "google_voice_manual" | "twilio";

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

export async function getConfiguredValue(key: string): Promise<string | undefined> {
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

export async function getTwilioNotificationPhone(): Promise<string | undefined> {
  return (await getConfiguredValue("TWILIO_NOTIFICATION_PHONE")) || process.env.ADMIN_PHONE?.trim() || "+18137972316";
}

export async function getCommunicationsProvider(): Promise<CommunicationsProvider> {
  return (await getConfiguredValue("COMMUNICATIONS_PROVIDER")) === "twilio"
    ? "twilio"
    : "google_voice_manual";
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
  if (await getCommunicationsProvider() !== "twilio") return false;
  const value = await getConfiguredValue("TWILIO_ENABLED");
  return value === "true";
}

export async function getSmsPreference(phoneValue: string) {
  const phone = normalizePhone(phoneValue);
  const [preference] = await db
    .select()
    .from(smsPreferencesTable)
    .where(eq(smsPreferencesTable.phone, phone))
    .limit(1);
  return preference ?? null;
}

export async function setSmsPreference(
  phoneValue: string,
  input: {
    consentStatus: "unknown" | "subscribed" | "unsubscribed";
    consentSource?: string | null;
    consentVersion?: string | null;
    language?: string | null;
    optedOutSource?: string | null;
    allowResubscribe?: boolean;
  },
) {
  const phone = normalizePhone(phoneValue);
  const now = new Date();
  const [existing] = await db
    .select()
    .from(smsPreferencesTable)
    .where(eq(smsPreferencesTable.phone, phone))
    .limit(1);
  if (existing?.consentStatus === "unsubscribed" && input.consentStatus === "subscribed" && input.allowResubscribe !== true) {
    return existing;
  }
  const values = {
    phone,
    consentStatus: input.consentStatus,
    consentedAt: input.consentStatus === "subscribed" ? now : null,
    consentSource: input.consentSource ?? null,
    consentVersion: input.consentVersion ?? null,
    optedOutAt: input.consentStatus === "unsubscribed" ? now : null,
    optedOutSource: input.optedOutSource ?? null,
    language: input.language || "en",
    updatedAt: now,
  };
  const [preference] = await db
    .insert(smsPreferencesTable)
    .values(values)
    .onConflictDoUpdate({
      target: smsPreferencesTable.phone,
      set: values,
    })
    .returning();
  return preference;
}

async function isWithinQuietHours() {
  const enabled = (await getConfiguredValue("SMS_QUIET_HOURS_ENABLED")) !== "false";
  if (!enabled) return false;
  const start = Number(await getConfiguredValue("SMS_QUIET_HOURS_START") ?? 21);
  const end = Number(await getConfiguredValue("SMS_QUIET_HOURS_END") ?? 8);
  const hour = new Date().getHours();
  return start === end
    ? false
    : start > end
      ? hour >= start || hour < end
      : hour >= start && hour < end;
}

async function recentMessagesFor(phone: string) {
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
  return db
    .select({ id: smsMessagesTable.id })
    .from(smsMessagesTable)
    .where(and(
      eq(smsMessagesTable.toPhone, phone),
      gte(smsMessagesTable.createdAt, since),
    ));
}

async function recordBlockedMessage(
  to: string,
  body: string,
  options: SmsSendOptions,
  status: "failed" | "opted_out",
  error: string,
) {
  if (options.dedupeKey) {
    const [existing] = await db
      .select({ id: smsMessagesTable.id })
      .from(smsMessagesTable)
      .where(eq(smsMessagesTable.dedupeKey, options.dedupeKey))
      .limit(1);
    if (existing) return;
  }
  await db.insert(smsMessagesTable).values({
    dedupeKey: options.dedupeKey ?? null,
    toPhone: to,
    category: options.category ?? "transactional",
    eventType: options.eventType ?? null,
    body,
    status,
    error,
    metadata: options.metadata ?? {},
    attemptCount: 0,
  }).onConflictDoNothing({ target: smsMessagesTable.dedupeKey });
}

export async function getTwilioStatus() {
  const communicationsProvider = await getCommunicationsProvider();
  const enabled = await isTwilioEnabled();
  const accountSid = await getConfiguredValue("TWILIO_ACCOUNT_SID");
  const apiKeySid = await getConfiguredValue("TWILIO_API_KEY_SID");
  const apiKeySecret = await getConfiguredValue("TWILIO_API_KEY_SECRET");
  const fromNumber = await getConfiguredValue("TWILIO_FROM_NUMBER");
  const messagingServiceSid = await getConfiguredValue("TWILIO_MESSAGING_SERVICE_SID");
  const authToken = await getTwilioAuthToken();
  const confirmedAt = await getConfiguredValue("TWILIO_CONFIRMED_AT");
  const directApiValue = await getConfiguredValue("TWILIO_DIRECT_API");
  const connectorConfigured = !directApiValue || directApiValue !== "true";
  const credentialsConfigured = connectorConfigured
    ? true
    : Boolean((accountSid && apiKeySid && apiKeySecret) || (accountSid && authToken));
  const senderConfigured = Boolean(fromNumber || messagingServiceSid);
  return {
    communicationsProvider,
    enabled,
    mode: directApiValue === "true" ? "direct" : "replit_connector",
    credentialsConfigured,
    senderConfigured,
    authTokenConfigured: Boolean(authToken),
    confirmed: Boolean(confirmedAt),
    // Sending through the direct Twilio API only needs Account SID plus either
    // API Key SID/Secret or Auth Token, together with a sender. The Auth Token
    // is additionally needed for webhook signature validation, but it must not
    // block a direct API-key send or the connection test.
    configured: credentialsConfigured && senderConfigured,
    accountSidConfigured: Boolean(accountSid),
    apiKeySidConfigured: Boolean(apiKeySid),
    apiKeySecretConfigured: Boolean(apiKeySecret),
    fromNumber: fromNumber ? `${fromNumber.slice(0, 3)}••••${fromNumber.slice(-2)}` : null,
    messagingServiceSid: messagingServiceSid ?? null,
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
  const authToken = await getTwilioAuthToken();
  const useDirectCredentials = (await getConfiguredValue("TWILIO_DIRECT_API")) === "true";
  const hasApiKeyCredentials = Boolean(accountSid && apiKeySid && apiKeySecret);
  const hasAuthTokenCredentials = Boolean(accountSid && authToken);
  const hasDirectCredentials = useDirectCredentials && (hasApiKeyCredentials || hasAuthTokenCredentials);

  if (useDirectCredentials && !hasDirectCredentials) {
    throw new Error("Twilio direct credentials are incomplete. Set Account SID plus either API Key SID/API Key Secret or Auth Token.");
  }

  const response = hasDirectCredentials
    ? await fetch(`https://api.twilio.com${path}`, {
        method: options?.method || "GET",
        headers: {
          ...(options?.body ? { "Content-Type": "application/x-www-form-urlencoded" } : {}),
          Authorization: `Basic ${Buffer.from(`${hasApiKeyCredentials ? apiKeySid : accountSid}:${hasApiKeyCredentials ? apiKeySecret : authToken}`).toString("base64")}`,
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

async function getTwilioAccountAndSender(): Promise<{ accountSid: string; from: string | null; messagingServiceSid: string | null }> {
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

  const messagingServiceSid = await getConfiguredValue("TWILIO_MESSAGING_SERVICE_SID");
  if (messagingServiceSid) return { accountSid, from: null, messagingServiceSid };

  const configuredFrom = await getConfiguredValue("TWILIO_FROM_NUMBER");
  if (configuredFrom) return { accountSid, from: normalizePhone(configuredFrom), messagingServiceSid: null };

  const phoneNumbers = await twilioRequest(`/2010-04-01/Accounts/${accountSid}/IncomingPhoneNumbers.json?PageSize=20`);
  const firstNumber = Array.isArray(phoneNumbers.incoming_phone_numbers)
    ? phoneNumbers.incoming_phone_numbers[0] as Record<string, unknown> | undefined
    : undefined;
  const from = typeof firstNumber?.phone_number === "string" ? firstNumber.phone_number : "";
  if (!from) {
    throw new Error("Twilio has no SMS-capable sender. Add a Twilio phone number or set TWILIO_FROM_NUMBER.");
  }
  return { accountSid, from, messagingServiceSid: null };
}

export async function sendSms(
  toValue: string,
  body: string,
  options: SmsSendOptions = {},
): Promise<SmsSendResult> {
  const to = normalizePhone(toValue);
  if (!/^\+1\d{10}$/.test(to)) {
    return { ok: false, to, error: "A valid US phone number is required" };
  }
  if (!body.trim()) {
    return { ok: false, to, error: "SMS message cannot be empty" };
  }

  if (!(await isTwilioEnabled()) && !options.bypassEnabled) {
    return { ok: false, to, error: "Twilio SMS is disabled" };
  }

  const preference = await getSmsPreference(to);
  if (!options.bypassConsent && preference?.consentStatus !== "subscribed") {
    await recordBlockedMessage(to, body.trim(), options, "opted_out", "SMS consent is not active for this phone number");
    return { ok: false, to, error: "SMS consent is not active for this phone number", status: "opted_out" };
  }

  if (!options.bypassQuietHours && options.category !== "admin" && await isWithinQuietHours()) {
    await recordBlockedMessage(to, body.trim(), options, "failed", "SMS held during configured quiet hours");
    return { ok: false, to, error: "SMS is blocked during configured quiet hours", status: "failed" };
  }

  const recent = await recentMessagesFor(to);
  const maxPerDay = Number(await getConfiguredValue("SMS_MAX_PER_PHONE_PER_DAY") ?? 5);
  if (!options.bypassQuietHours && recent.length >= maxPerDay) {
    await recordBlockedMessage(to, body.trim(), options, "failed", "SMS daily limit reached for this phone number");
    return { ok: false, to, error: "SMS daily limit reached for this phone number", status: "failed" };
  }

  let messageRow: typeof smsMessagesTable.$inferSelect | undefined;
  if (options.dedupeKey) {
    const [existing] = await db
      .select()
      .from(smsMessagesTable)
      .where(eq(smsMessagesTable.dedupeKey, options.dedupeKey))
      .limit(1);
    if (existing && ["sent", "delivered", "read"].includes(existing.status)) {
      return {
        ok: true,
        messageSid: existing.messageSid,
        to,
        from: existing.fromPhone ?? "",
        status: existing.status,
        deduplicated: true,
      };
    }
    if (existing && existing.status === "failed" && !options.forceRetry) {
      const maxAttempts = Number(await getConfiguredValue("SMS_MAX_ATTEMPTS") ?? 3);
      if (existing.attemptCount >= maxAttempts) {
        return { ok: false, to, error: "SMS retry limit reached", status: "failed" };
      }
      const retryAfterMs = Math.min(60 * 60 * 1000, Math.pow(2, Math.max(existing.attemptCount - 1, 0)) * 60 * 1000);
      if (existing.lastAttemptAt && existing.lastAttemptAt > new Date(Date.now() - retryAfterMs)) {
        return { ok: false, to, error: "SMS retry backoff is still active", status: "failed" };
      }
    }
    if (existing && existing.status === "sending" && existing.lastAttemptAt && existing.lastAttemptAt > new Date(Date.now() - 15 * 60 * 1000)) {
      return { ok: false, to, error: "An identical SMS is already being sent", status: "sending" };
    }
    if (existing) {
      const [updated] = await db.update(smsMessagesTable).set({
        status: "sending",
        error: null,
        attemptCount: existing.attemptCount + 1,
        lastAttemptAt: new Date(),
        updatedAt: new Date(),
      }).where(eq(smsMessagesTable.id, existing.id)).returning();
      messageRow = updated;
    }
  }

  if (!messageRow) {
    const [created] = await db.insert(smsMessagesTable).values({
      dedupeKey: options.dedupeKey ?? null,
      toPhone: to,
      category: options.category ?? "transactional",
      eventType: options.eventType ?? null,
      body: body.trim(),
      status: "sending",
      attemptCount: 1,
      lastAttemptAt: new Date(),
      metadata: options.metadata ?? {},
    }).onConflictDoNothing({ target: smsMessagesTable.dedupeKey }).returning();
    messageRow = created;
  }

  try {
    const { accountSid, from, messagingServiceSid } = await getTwilioAccountAndSender();
    const payload = new URLSearchParams({
      To: to,
      Body: body.trim(),
      StatusCallback: `${getPublicSiteUrl()}/api/twilio/status`,
      StatusCallbackMethod: "POST",
    });
    if (messagingServiceSid) payload.set("MessagingServiceSid", messagingServiceSid);
    else if (from) payload.set("From", from);
    else throw new Error("Twilio requires a Messaging Service SID or an SMS-capable From number.");
    const message = await twilioRequest(`/2010-04-01/Accounts/${accountSid}/Messages.json`, {
      method: "POST",
      body: payload,
    });
    const messageSid = typeof message.sid === "string" ? message.sid : null;
    if (messageRow) {
      await db.update(smsMessagesTable).set({
        messageSid,
        fromPhone: from ?? messagingServiceSid,
        status: "sent",
        sentAt: new Date(),
        error: null,
        updatedAt: new Date(),
      }).where(eq(smsMessagesTable.id, messageRow.id));
    }
    if (options.category !== "admin") {
      await notifyAdmin({
        type: "sms_sent",
        title: "SMS enviado",
        body: `SMS enviado al número terminado en ${to.slice(-4)}.`,
        severity: "success",
        metadata: {
          messageSid,
          category: options.category ?? "transactional",
          eventType: options.eventType ?? null,
        },
        dedupeKey: messageRow ? `sms:${messageRow.id}:sent` : null,
      });
    }
    return {
      ok: true,
      messageSid,
      to,
      from: from ?? messagingServiceSid ?? "",
      status: "sent",
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to send SMS";
    if (messageRow) {
      await db.update(smsMessagesTable).set({
        status: "failed",
        error: message,
        failedAt: new Date(),
        updatedAt: new Date(),
      }).where(eq(smsMessagesTable.id, messageRow.id));
    }
    if (options.category !== "admin") {
      await notifyAdmin({
        type: "sms_failed",
        title: "SMS no enviado",
        body: `No se pudo enviar un SMS al número terminado en ${to.slice(-4)}: ${message}.`,
        severity: "error",
        metadata: {
          category: options.category ?? "transactional",
          eventType: options.eventType ?? null,
          error: message,
        },
        dedupeKey: messageRow ? `sms:${messageRow.id}:failed:${message}` : null,
      });
    }
    return { ok: false, to, error: message, status: "failed" };
  }
}