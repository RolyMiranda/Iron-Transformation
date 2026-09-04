import { createCipheriv, createDecipheriv, createHash } from "node:crypto";
import { and, desc, eq, gte, lte } from "drizzle-orm";
import {
  callLeadsTable,
  db,
} from "@workspace/db";
import { getPublicSiteUrl, getConfiguredValue, getTwilioAuthToken, normalizePhone, validateTwilioSignature } from "./twilioSms";

type CallMetadata = Record<string, string | number | boolean | null>;

const TERMINAL_STATUSES = new Set(["completed", "busy", "failed", "no-answer", "canceled"]);
const ANSWERED_STATUSES = new Set(["in-progress", "answered", "completed"]);

function encryptionKey(): Buffer {
  return createHash("sha256").update(process.env.SESSION_SECRET || "iron-transformation-call-key").digest();
}

export function encryptPhone(phone: string): string {
  const iv = Buffer.from(createHash("sha256").update(`${phone}:${Date.now()}:${Math.random()}`).digest().subarray(0, 12));
  const cipher = createCipheriv("aes-256-gcm", encryptionKey(), iv);
  const encrypted = Buffer.concat([cipher.update(phone, "utf8"), cipher.final()]);
  return `${iv.toString("base64url")}.${cipher.getAuthTag().toString("base64url")}.${encrypted.toString("base64url")}`;
}

export function decryptPhone(value: string | null | undefined): string | null {
  if (!value) return null;
  try {
    const [ivValue, tagValue, encryptedValue] = value.split(".");
    if (!ivValue || !tagValue || !encryptedValue) return null;
    const decipher = createDecipheriv("aes-256-gcm", encryptionKey(), Buffer.from(ivValue, "base64url"));
    decipher.setAuthTag(Buffer.from(tagValue, "base64url"));
    return Buffer.concat([
      decipher.update(Buffer.from(encryptedValue, "base64url")),
      decipher.final(),
    ]).toString("utf8");
  } catch {
    return null;
  }
}

export function phoneHash(phone: string): string {
  return createHash("sha256")
    .update(`${process.env.SESSION_SECRET || "iron-transformation-call-key"}:${phone}`)
    .digest("hex");
}

export function maskPhone(phone: string | null | undefined): string | null {
  if (!phone) return null;
  const normalized = normalizePhone(phone);
  return normalized.length >= 4 ? `••• ••• ${normalized.slice(-4)}` : "••••";
}

function parseDate(value: unknown): Date | null {
  if (typeof value !== "string" || !value.trim()) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function parseDuration(value: unknown): number | null {
  const seconds = Number(value);
  return Number.isFinite(seconds) && seconds >= 0 ? Math.round(seconds) : null;
}

export function stringValue(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

export type CallTrackingConfig = {
  enabled: boolean;
  siteNumber: string | null;
  googleAdsNumber: string | null;
  forwardTo: string | null;
  qualificationSeconds: number;
  recordCalls: boolean;
  webhookUrls: {
    voice: string;
    status: string;
  };
};

export async function getCallTrackingConfig(): Promise<CallTrackingConfig> {
  const siteNumber = await getConfiguredValue("CALL_TRACKING_SITE_NUMBER");
  const googleAdsNumber = await getConfiguredValue("CALL_TRACKING_GOOGLE_ADS_NUMBER");
  const forwardTo = await getConfiguredValue("CALL_TRACKING_FORWARD_TO");
  const qualificationSeconds = Number(await getConfiguredValue("CALL_TRACKING_QUALIFICATION_SECONDS") ?? 60);
  return {
    enabled: (await getConfiguredValue("CALL_TRACKING_ENABLED")) === "true",
    siteNumber: siteNumber ? normalizePhone(siteNumber) : null,
    googleAdsNumber: googleAdsNumber ? normalizePhone(googleAdsNumber) : null,
    forwardTo: forwardTo ? normalizePhone(forwardTo) : null,
    qualificationSeconds: Number.isFinite(qualificationSeconds) && qualificationSeconds >= 0 ? Math.round(qualificationSeconds) : 60,
    recordCalls: (await getConfiguredValue("CALL_TRACKING_RECORD_CALLS")) === "true",
    webhookUrls: {
      voice: `${getPublicSiteUrl()}/api/call-tracking/voice`,
      status: `${getPublicSiteUrl()}/api/call-tracking/status`,
    },
  };
}

export function sourceForNumber(toPhone: string | null, config: CallTrackingConfig): "google_ads" | "site" | "unknown" {
  if (!toPhone) return "unknown";
  const normalized = normalizePhone(toPhone);
  if (config.googleAdsNumber === normalized) return "google_ads";
  if (config.siteNumber === normalized) return "site";
  return "unknown";
}

type UpsertCallInput = {
  providerCallSid: string;
  parentCallSid?: string | null;
  direction?: string | null;
  callStatus?: string | null;
  fromPhone?: string | null;
  toPhone?: string | null;
  callStartedAt?: Date | null;
  callAnsweredAt?: Date | null;
  callEndedAt?: Date | null;
  durationSeconds?: number | null;
  campaign?: string | null;
  adGroup?: string | null;
  keyword?: string | null;
  gclid?: string | null;
  gbraid?: string | null;
  wbraid?: string | null;
  landingPage?: string | null;
  pagePath?: string | null;
  placement?: string | null;
  sessionId?: string | null;
  source?: "google_ads" | "site" | "unknown";
  metadata?: CallMetadata;
  recordingUrl?: string | null;
};

export async function upsertCallLead(input: UpsertCallInput) {
  const [existing] = await db.select().from(callLeadsTable)
    .where(eq(callLeadsTable.providerCallSid, input.providerCallSid))
    .limit(1);

  const fromPhone = input.fromPhone ? normalizePhone(input.fromPhone) : null;
  const callStatus = input.callStatus || existing?.callStatus || "received";
  const now = new Date();
  const next = {
    parentCallSid: input.parentCallSid ?? existing?.parentCallSid ?? null,
    direction: input.direction || existing?.direction || "inbound",
    callStatus,
    fromPhoneEncrypted: fromPhone ? encryptPhone(fromPhone) : existing?.fromPhoneEncrypted ?? null,
    fromPhoneHash: fromPhone ? phoneHash(fromPhone) : existing?.fromPhoneHash ?? null,
    fromPhoneLast4: fromPhone ? fromPhone.slice(-4) : existing?.fromPhoneLast4 ?? null,
    toPhone: input.toPhone ? normalizePhone(input.toPhone) : existing?.toPhone ?? null,
    source: input.source || existing?.source || "unknown",
    campaign: input.campaign ?? existing?.campaign ?? null,
    adGroup: input.adGroup ?? existing?.adGroup ?? null,
    keyword: input.keyword ?? existing?.keyword ?? null,
    gclid: input.gclid ?? existing?.gclid ?? null,
    gbraid: input.gbraid ?? existing?.gbraid ?? null,
    wbraid: input.wbraid ?? existing?.wbraid ?? null,
    landingPage: input.landingPage ?? existing?.landingPage ?? null,
    pagePath: input.pagePath ?? existing?.pagePath ?? null,
    placement: input.placement ?? existing?.placement ?? null,
    sessionId: input.sessionId ?? existing?.sessionId ?? null,
    callStartedAt: input.callStartedAt ?? existing?.callStartedAt ?? now,
    callAnsweredAt: input.callAnsweredAt ?? (ANSWERED_STATUSES.has(callStatus) ? existing?.callAnsweredAt ?? now : null),
    callEndedAt: input.callEndedAt ?? (TERMINAL_STATUSES.has(callStatus) ? existing?.callEndedAt ?? now : null),
    durationSeconds: input.durationSeconds ?? existing?.durationSeconds ?? null,
    recordingUrl: input.recordingUrl ?? existing?.recordingUrl ?? null,
    metadata: { ...(existing?.metadata ?? {}), ...(input.metadata ?? {}) },
    updatedAt: now,
  };

  if (existing) {
    const [updated] = await db.update(callLeadsTable)
      .set(next)
      .where(eq(callLeadsTable.id, existing.id))
      .returning();
    return updated;
  }

  const [created] = await db.insert(callLeadsTable).values({
    providerCallSid: input.providerCallSid,
    ...next,
  }).returning();
  return created;
}

export function isValidTwilioWebhook(req: { headers: Record<string, unknown>; body: Record<string, unknown> }, url: string, authToken: string | undefined): boolean {
  const signatureValue = req.headers["x-twilio-signature"];
  const signature = Array.isArray(signatureValue) ? signatureValue[0] : signatureValue;
  return validateTwilioSignature(
    url,
    req.body,
    typeof signature === "string" ? signature : undefined,
    authToken,
  );
}

export async function getTwilioWebhookAuth(): Promise<string | undefined> {
  return getTwilioAuthToken();
}

export function renderVoiceResponse(forwardTo: string | null, statusUrl: string, recordCalls: boolean): string {
  const escapedStatusUrl = escapeXml(statusUrl);
  if (!forwardTo) {
    return `<?xml version="1.0" encoding="UTF-8"?><Response><Say language="en-US">Thank you for calling Iron Transformation. Please call back during business hours.</Say><Hangup/></Response>`;
  }
  const escapedForwardTo = escapeXml(forwardTo);
  const recording = recordCalls ? ` record="record-from-answer-dual" recordingStatusCallback="${escapedStatusUrl}"` : "";
  return `<?xml version="1.0" encoding="UTF-8"?><Response><Dial timeout="30" action="${escapedStatusUrl}" method="POST"${recording}><Number>${escapedForwardTo}</Number></Dial></Response>`;
}

export function escapeXml(value: string): string {
  return value.replace(/[<>&'"]/g, (character) => ({
    "<": "&lt;",
    ">": "&gt;",
    "&": "&amp;",
    "'": "&apos;",
    "\"": "&quot;",
  }[character] || character));
}

export async function listCallLeads(filters: {
  source?: string;
  callStatus?: string;
  outcome?: string;
  from?: Date;
  to?: Date;
  limit?: number;
}) {
  const conditions = [];
  if (filters.source) conditions.push(eq(callLeadsTable.source, filters.source));
  if (filters.callStatus) conditions.push(eq(callLeadsTable.callStatus, filters.callStatus));
  if (filters.outcome) conditions.push(eq(callLeadsTable.outcome, filters.outcome));
  if (filters.from) conditions.push(gte(callLeadsTable.createdAt, filters.from));
  if (filters.to) conditions.push(lte(callLeadsTable.createdAt, filters.to));
  const rows = await db.select().from(callLeadsTable)
    .where(conditions.length ? and(...conditions) : undefined)
    .orderBy(desc(callLeadsTable.createdAt))
    .limit(Math.min(Math.max(filters.limit ?? 100, 1), 500));
  return rows.map((row) => {
    const phone = decryptPhone(row.fromPhoneEncrypted);
    return {
      ...row,
      fromPhone: phone,
      phoneMasked: maskPhone(phone) || (row.fromPhoneLast4 ? `••• ••• ${row.fromPhoneLast4}` : null),
      fromPhoneEncrypted: undefined,
      fromPhoneHash: undefined,
    };
  });
}

export async function updateCallLead(id: number, input: {
  outcome?: string;
  qualificationStatus?: string;
  notes?: string | null;
  customerName?: string | null;
  customerId?: number | null;
  quoteId?: number | null;
}) {
  const [updated] = await db.update(callLeadsTable).set({
    ...(input.outcome !== undefined ? { outcome: input.outcome } : {}),
    ...(input.qualificationStatus !== undefined ? { qualificationStatus: input.qualificationStatus } : {}),
    ...(input.notes !== undefined ? { notes: input.notes } : {}),
    ...(input.customerName !== undefined ? { customerName: input.customerName } : {}),
    ...(input.customerId !== undefined ? { customerId: input.customerId } : {}),
    ...(input.quoteId !== undefined ? { quoteId: input.quoteId } : {}),
    updatedAt: new Date(),
  }).where(eq(callLeadsTable.id, id)).returning();
  if (!updated) return null;
  const phone = decryptPhone(updated.fromPhoneEncrypted);
  return {
    ...updated,
    fromPhone: phone,
    phoneMasked: maskPhone(phone) || (updated.fromPhoneLast4 ? `••• ••• ${updated.fromPhoneLast4}` : null),
    fromPhoneEncrypted: undefined,
    fromPhoneHash: undefined,
  };
}

export function qualifyByDuration(durationSeconds: number | null, threshold: number): "qualified" | "unqualified" | "pending" {
  if (durationSeconds === null) return "pending";
  return durationSeconds >= threshold ? "qualified" : "unqualified";
}