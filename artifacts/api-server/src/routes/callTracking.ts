import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { callLeadsTable, db, systemSettingsTable } from "@workspace/db";
import { adminAuth } from "../middleware/adminAuth";
import {
  getCallTrackingConfig,
  getTwilioWebhookAuth,
  isValidTwilioWebhook,
  listCallLeads,
  qualifyByDuration,
  renderVoiceResponse,
  sourceForNumber,
  stringValue,
  upsertCallLead,
  updateCallLead,
} from "../lib/callTracking";
import { getPublicSiteUrl } from "../lib/twilioSms";

const router: IRouter = Router();

const configSchema = z.object({
  enabled: z.boolean().optional(),
  siteNumber: z.string().trim().max(40).nullable().optional(),
  googleAdsNumber: z.string().trim().max(40).nullable().optional(),
  forwardTo: z.string().trim().max(40).nullable().optional(),
  qualificationSeconds: z.number().int().min(0).max(3600).optional(),
  recordCalls: z.boolean().optional(),
});

const updateSchema = z.object({
  outcome: z.string().trim().max(80).optional(),
  qualificationStatus: z.string().trim().max(80).optional(),
  notes: z.string().trim().max(4000).nullable().optional(),
  customerName: z.string().trim().max(160).nullable().optional(),
  customerId: z.number().int().positive().nullable().optional(),
  quoteId: z.number().int().positive().nullable().optional(),
});

function webhookUrl(req: { protocol: string; get(name: string): string | undefined }, path: string): string {
  // Twilio signs the public URL. Prefer the configured canonical URL so
  // reverse proxies and Replit's preview host do not invalidate signatures.
  if (process.env.PUBLIC_SITE_URL) return `${getPublicSiteUrl()}${path}`;
  const forwardedProto = req.get("x-forwarded-proto")?.split(",")[0]?.trim() || req.protocol;
  const host = req.get("x-forwarded-host") || req.get("host") || "localhost";
  return `${forwardedProto}://${host}${path}`;
}

function bodyParams(body: Record<string, unknown>) {
  const duration = body.DialCallDuration ?? body.CallDuration;
  const callStatus = stringValue(body.DialCallStatus) || stringValue(body.CallStatus) || "received";
  const callSid = stringValue(body.CallSid);
  return {
    callSid,
    parentCallSid: stringValue(body.ParentCallSid),
    direction: stringValue(body.Direction),
    callStatus,
    fromPhone: stringValue(body.From),
    toPhone: stringValue(body.To),
    callStartedAt: body.StartTime ? new Date(String(body.StartTime)) : null,
    callEndedAt: body.EndTime ? new Date(String(body.EndTime)) : null,
    durationSeconds: duration === undefined ? null : Number(duration),
    recordingUrl: stringValue(body.RecordingUrl),
  };
}

async function saveSettings(values: Record<string, string | null>) {
  for (const [key, value] of Object.entries(values)) {
    const normalizedKey = key.toLowerCase();
    await db.insert(systemSettingsTable).values({
      key: normalizedKey,
      value,
      label: normalizedKey,
      category: "call_tracking",
      isSecret: false,
    }).onConflictDoUpdate({
      target: systemSettingsTable.key,
      set: { value, category: "call_tracking", updatedAt: new Date() },
    });
  }
}

router.get("/call-tracking/config", adminAuth, async (_req, res): Promise<void> => {
  res.json(await getCallTrackingConfig());
});

router.patch("/call-tracking/config", adminAuth, async (req, res): Promise<void> => {
  const parsed = configSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "La configuración de llamadas no es válida." });
    return;
  }
  const values: Record<string, string | null> = {};
  if (parsed.data.enabled !== undefined) values.CALL_TRACKING_ENABLED = String(parsed.data.enabled);
  if (parsed.data.siteNumber !== undefined) values.CALL_TRACKING_SITE_NUMBER = parsed.data.siteNumber;
  if (parsed.data.googleAdsNumber !== undefined) values.CALL_TRACKING_GOOGLE_ADS_NUMBER = parsed.data.googleAdsNumber;
  if (parsed.data.forwardTo !== undefined) values.CALL_TRACKING_FORWARD_TO = parsed.data.forwardTo;
  if (parsed.data.qualificationSeconds !== undefined) values.CALL_TRACKING_QUALIFICATION_SECONDS = String(parsed.data.qualificationSeconds);
  if (parsed.data.recordCalls !== undefined) values.CALL_TRACKING_RECORD_CALLS = String(parsed.data.recordCalls);
  await saveSettings(values);
  res.json(await getCallTrackingConfig());
});

router.get("/call-tracking/records", adminAuth, async (req, res): Promise<void> => {
  const from = typeof req.query.from === "string" ? new Date(req.query.from) : undefined;
  const to = typeof req.query.to === "string" ? new Date(req.query.to) : undefined;
  res.json(await listCallLeads({
    source: typeof req.query.source === "string" ? req.query.source : undefined,
    callStatus: typeof req.query.status === "string" ? req.query.status : undefined,
    outcome: typeof req.query.outcome === "string" ? req.query.outcome : undefined,
    from: from && !Number.isNaN(from.getTime()) ? from : undefined,
    to: to && !Number.isNaN(to.getTime()) ? to : undefined,
    limit: typeof req.query.limit === "string" ? Number(req.query.limit) : 100,
  }));
});

router.get("/call-tracking/summary", adminAuth, async (_req, res): Promise<void> => {
  const records = await listCallLeads({ limit: 500 });
  const qualified = records.filter((record) => record.qualificationStatus === "qualified").length;
  const answered = records.filter((record) => ["in-progress", "answered", "completed"].includes(record.callStatus)).length;
  res.json({
    total: records.length,
    answered,
    qualified,
    pendingReview: records.filter((record) => record.qualificationStatus === "unreviewed").length,
    recent: records.slice(0, 8),
  });
});

router.patch("/call-tracking/records/:id", adminAuth, async (req, res): Promise<void> => {
  const id = Number(req.params.id);
  const parsed = updateSchema.safeParse(req.body);
  if (!Number.isInteger(id) || id <= 0 || !parsed.success) {
    res.status(400).json({ error: "La actualización de la llamada no es válida." });
    return;
  }
  const updated = await updateCallLead(id, parsed.data);
  if (!updated) {
    res.status(404).json({ error: "Llamada no encontrada." });
    return;
  }
  res.json(updated);
});

async function verifyWebhook(req: any, path: string): Promise<boolean> {
  const authToken = await getTwilioWebhookAuth();
  return isValidTwilioWebhook(req, webhookUrl(req, path), authToken);
}

router.post("/call-tracking/voice", async (req, res): Promise<void> => {
  if (!await verifyWebhook(req, "/api/call-tracking/voice")) {
    res.status(403).type("text/plain").send("Invalid Twilio signature");
    return;
  }
  const config = await getCallTrackingConfig();
  if (!config.enabled) {
    res.type("text/xml").send(renderVoiceResponse(null, config.webhookUrls.status, false));
    return;
  }
  const params = bodyParams(req.body || {});
  if (!params.callSid) {
    res.status(400).type("text/plain").send("Missing CallSid");
    return;
  }
  await upsertCallLead({
    providerCallSid: params.callSid,
    parentCallSid: params.parentCallSid,
    direction: params.direction,
    callStatus: params.callStatus,
    fromPhone: params.fromPhone,
    toPhone: params.toPhone,
    callStartedAt: params.callStartedAt && !Number.isNaN(params.callStartedAt.getTime()) ? params.callStartedAt : null,
    source: sourceForNumber(params.toPhone, config),
    metadata: { webhook: "voice" },
  });
  res.type("text/xml").send(renderVoiceResponse(config.forwardTo, config.webhookUrls.status, config.recordCalls));
});

router.post("/call-tracking/status", async (req, res): Promise<void> => {
  if (!await verifyWebhook(req, "/api/call-tracking/status")) {
    res.status(403).type("text/plain").send("Invalid Twilio signature");
    return;
  }
  const config = await getCallTrackingConfig();
  const params = bodyParams(req.body || {});
  if (!params.callSid) {
    res.status(400).type("text/plain").send("Missing CallSid");
    return;
  }
  const duration = params.durationSeconds !== null && Number.isFinite(params.durationSeconds)
    ? Math.max(0, Math.round(params.durationSeconds))
    : null;
  const record = await upsertCallLead({
    providerCallSid: params.callSid,
    parentCallSid: params.parentCallSid,
    direction: params.direction,
    callStatus: params.callStatus,
    fromPhone: params.fromPhone,
    toPhone: params.toPhone,
    callEndedAt: params.callEndedAt && !Number.isNaN(params.callEndedAt.getTime()) ? params.callEndedAt : null,
    durationSeconds: duration,
    recordingUrl: params.recordingUrl,
    source: sourceForNumber(params.toPhone, config),
    metadata: { webhook: params.recordingUrl ? "recording" : "status" },
  });
  if (record && duration !== null && record.qualificationStatus === "unreviewed") {
    await db.update(callLeadsTable).set({
      qualificationStatus: qualifyByDuration(duration, config.qualificationSeconds),
      updatedAt: new Date(),
    }).where(eq(callLeadsTable.id, record.id));
  }
  res.status(204).send();
});

export default router;