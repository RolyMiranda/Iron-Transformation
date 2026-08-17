import { Router, type IRouter } from "express";
import { desc, eq, ilike } from "drizzle-orm";
import { db, smsMessagesTable, smsPreferencesTable } from "@workspace/db";
import { adminAuth } from "../middleware/adminAuth";
import { normalizePhone, sendSms, setSmsPreference } from "../lib/twilioSms";

const router: IRouter = Router();

router.get("/sms/messages", adminAuth, async (req, res): Promise<void> => {
  const rawLimit = Number(req.query.limit ?? 100);
  const limit = Number.isInteger(rawLimit) ? Math.min(Math.max(rawLimit, 1), 250) : 100;
  const phone = typeof req.query.phone === "string" ? normalizePhone(req.query.phone) : null;
  const messages = await db
    .select()
    .from(smsMessagesTable)
    .where(phone ? ilike(smsMessagesTable.toPhone, phone) : undefined)
    .orderBy(desc(smsMessagesTable.createdAt))
    .limit(limit);
  res.json(messages);
});

router.get("/sms/preferences", adminAuth, async (req, res): Promise<void> => {
  const phone = typeof req.query.phone === "string" ? normalizePhone(req.query.phone) : null;
  const preferences = await db
    .select()
    .from(smsPreferencesTable)
    .where(phone ? eq(smsPreferencesTable.phone, phone) : undefined)
    .orderBy(desc(smsPreferencesTable.updatedAt))
    .limit(phone ? 1 : 250);
  res.json(preferences);
});

router.patch("/sms/preferences", adminAuth, async (req, res): Promise<void> => {
  const phone = typeof req.body?.phone === "string" ? req.body.phone.trim() : "";
  const consentStatus = req.body?.consentStatus;
  if (!phone || !["unknown", "subscribed", "unsubscribed"].includes(consentStatus)) {
    res.status(400).json({ error: "phone and a valid consentStatus are required" });
    return;
  }
  try {
    const preference = await setSmsPreference(phone, {
      consentStatus,
      consentSource: typeof req.body?.consentSource === "string" ? req.body.consentSource : "admin",
      consentVersion: typeof req.body?.consentVersion === "string" ? req.body.consentVersion : "admin",
      language: typeof req.body?.language === "string" ? req.body.language : "en",
      optedOutSource: consentStatus === "unsubscribed" ? "admin" : null,
      allowResubscribe: true,
    });
    res.json(preference);
  } catch {
    res.status(400).json({ error: "The phone number is invalid" });
  }
});

router.post("/sms/messages/:id/retry", adminAuth, async (req, res): Promise<void> => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) {
    res.status(400).json({ error: "Invalid message id" });
    return;
  }
  const [message] = await db.select().from(smsMessagesTable).where(eq(smsMessagesTable.id, id)).limit(1);
  if (!message) {
    res.status(404).json({ error: "SMS message not found" });
    return;
  }
  const result = await sendSms(message.toPhone, message.body, {
    category: message.category,
    eventType: message.eventType ?? undefined,
    dedupeKey: message.dedupeKey ?? `manual-retry:${message.id}:${Date.now()}`,
    metadata: { ...message.metadata, manualRetryOf: message.id },
    bypassConsent: message.category === "admin",
    bypassQuietHours: message.category === "admin",
    forceRetry: true,
  });
  res.status(result.ok ? 200 : 502).json(result);
});

export default router;