import { createHmac, timingSafeEqual } from "node:crypto";
import { eq } from "drizzle-orm";
import { db, systemSettingsTable } from "@workspace/db";

const TEXTBEE_BASE_URL = "https://api.textbee.dev/api/v1";

async function readSetting(key: string) {
  const [row] = await db.select({ value: systemSettingsTable.value })
    .from(systemSettingsTable)
    .where(eq(systemSettingsTable.key, key))
    .limit(1);
  return row?.value ?? null;
}

export async function getTextBeeConfig() {
  const [apiKey, deviceId, webhookSecret, enabled] = await Promise.all([
    readSetting("textbee_api_key"),
    readSetting("textbee_device_id"),
    readSetting("textbee_webhook_secret"),
    readSetting("textbee_enabled"),
  ]);
  return {
    apiKey: process.env.TEXTBEE_API_KEY || apiKey || "",
    deviceId: process.env.TEXTBEE_DEVICE_ID || deviceId || "",
    webhookSecret: process.env.TEXTBEE_WEBHOOK_SECRET || webhookSecret || "",
    enabled: (process.env.TEXTBEE_ENABLED ?? enabled ?? "false") === "true",
  };
}

async function textBeeRequest(path: string, init?: RequestInit) {
  const config = await getTextBeeConfig();
  if (!config.apiKey) throw new Error("TextBee API key is not configured.");
  const response = await fetch(`${TEXTBEE_BASE_URL}${path}`, {
    ...init,
    headers: {
      "content-type": "application/json",
      "x-api-key": config.apiKey,
      ...(init?.headers ?? {}),
    },
  });
  const body = await response.json().catch(() => ({})) as { message?: unknown };
  if (!response.ok) {
    const detail = typeof body?.message === "string" ? body.message : "TextBee rejected the request.";
    throw new Error(detail);
  }
  return body;
}

export async function sendTextBeeSms(recipient: string, message: string) {
  const config = await getTextBeeConfig();
  if (!config.enabled) throw new Error("TextBee is not enabled.");
  if (!/^\+[1-9]\d{7,14}$/.test(recipient)) throw new Error("The recipient must use E.164 format.");
  if (!message.trim() || message.length > 1600) throw new Error("The message must contain 1–1600 characters.");
  return textBeeRequest("/gateway/send-sms", {
    method: "POST",
    body: JSON.stringify({
      recipients: [recipient],
      message: message.trim(),
      ...(config.deviceId ? { deviceId: config.deviceId } : {}),
    }),
  });
}

export async function listTextBeeDevices() {
  return textBeeRequest("/gateway/devices");
}

export function verifyTextBeeWebhook(rawBody: Buffer, signature: string | undefined, secret: string) {
  if (!signature || !secret) return false;
  const expected = createHmac("sha256", secret).update(rawBody).digest("hex");
  const received = Buffer.from(signature, "utf8");
  const expectedBuffer = Buffer.from(expected, "utf8");
  return received.length === expectedBuffer.length && timingSafeEqual(received, expectedBuffer);
}