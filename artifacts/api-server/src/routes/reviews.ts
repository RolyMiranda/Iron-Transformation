import { Router, type IRouter, type Request, type Response } from "express";
import { and, eq, inArray, or } from "drizzle-orm";
import { db, ordersTable, reviewRequestsTable, reviewSettingsTable, smsMessagesTable } from "@workspace/db";
import { randomBytes } from "crypto";
import rateLimit from "express-rate-limit";
import { adminAuth } from "../middleware/adminAuth";
import { captchaErrorStatus, verifyLocalCaptcha } from "../lib/localCaptcha";
import {
  DEFAULT_INITIAL_REVIEW_SMS,
  DEFAULT_REMINDER_REVIEW_SMS,
  getReviewUrl,
  renderSmsTemplate,
  sendSms,
  isTwilioEnabled,
  normalizePhone,
  getPublicSiteUrl,
  getTwilioAuthToken,
  setSmsPreference,
  validateTwilioSignature,
} from "../lib/twilioSms";
import {
  MANUAL_REVIEW_INITIAL_DELAY_HOURS,
  MANUAL_REVIEW_MAX_REMINDERS,
  MANUAL_REVIEW_REMINDER_INTERVAL_HOURS,
} from "../lib/reviewAutomation";

const router: IRouter = Router();
const publicReviewLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many review submissions. Please try again shortly." },
});

function addHours(date: Date, hours: number) {
  return new Date(date.getTime() + hours * 60 * 60 * 1000);
}

function addDays(date: Date, days: number) {
  return addHours(date, days * 24);
}

// ── Admin: queue an individual completed installation ─────────────────────

router.post("/review-requests/manual", adminAuth, async (req, res): Promise<void> => {
  const customerName = typeof req.body?.customerName === "string" ? req.body.customerName.trim() : "";
  const customerPhone = typeof req.body?.customerPhone === "string" ? req.body.customerPhone.trim() : "";
  const customerEmail = typeof req.body?.customerEmail === "string" ? req.body.customerEmail.trim() : null;
  const completedAtValue = typeof req.body?.completedAt === "string" ? new Date(req.body.completedAt) : new Date();
  const consentConfirmed = req.body?.consentConfirmed === true;
  if (!customerName || customerName.length > 120 || !customerPhone) {
    res.status(400).json({ error: "Customer name and phone number are required." });
    return;
  }
  if (!consentConfirmed) {
    res.status(400).json({ error: "Explicit SMS consent is required before scheduling this campaign." });
    return;
  }
  if (Number.isNaN(completedAtValue.getTime())) {
    res.status(400).json({ error: "A valid installation completion date is required." });
    return;
  }
  const normalizedPhone = normalizePhone(customerPhone);
  if (!/^\+1\d{10}$/.test(normalizedPhone)) {
    res.status(400).json({ error: "A valid US phone number is required." });
    return;
  }

  const [existing] = await db
    .select()
    .from(reviewRequestsTable)
    .where(eq(reviewRequestsTable.customerPhone, normalizedPhone))
    .limit(1);
  if (existing && existing.campaignSource === "manual" && ["pending", "sent", "opened", "reminder_sent"].includes(existing.status)) {
    res.status(409).json({ error: "This phone number already has an active review campaign." });
    return;
  }

  const [settings] = await db.select().from(reviewSettingsTable);
  const now = new Date();
  const sendAfterAt = addHours(completedAtValue, MANUAL_REVIEW_INITIAL_DELAY_HOURS);
  const tokenLifetimeDays = Math.max(1, settings?.tokenLifetimeDays ?? 30);
  const [request] = await db
    .insert(reviewRequestsTable)
    .values({
      token: randomBytes(32).toString("hex"),
      orderId: null,
      customerName,
      customerEmail: customerEmail || null,
      customerPhone: normalizedPhone,
      orderType: "project",
      campaignSource: "manual",
      projectType: "completed installation",
      completedAt: completedAtValue,
      sendAfterAt,
      tokenExpiresAt: addDays(sendAfterAt, tokenLifetimeDays),
    })
    .returning();

  await setSmsPreference(normalizedPhone, {
    consentStatus: "subscribed",
    consentSource: "admin-manual-review-campaign",
    consentVersion: "2026-08-19",
    optedOutSource: null,
    allowResubscribe: true,
  });

  res.status(201).json({
    ...request,
    reviewUrl: getReviewUrl(request.token),
    scheduledFor: sendAfterAt,
    reminderIntervalHours: MANUAL_REVIEW_REMINDER_INTERVAL_HOURS,
    maxReminders: MANUAL_REVIEW_MAX_REMINDERS,
  });
});

// ── Admin: send a review request ──────────────────────────────────────────

router.post("/review-requests", adminAuth, async (req, res): Promise<void> => {
  const { orderId, customerName, customerEmail } = req.body;
  if (!orderId || !customerName || !customerEmail) {
    res.status(400).json({ error: "Missing required fields" });
    return;
  }
  const [order] = await db.select().from(ordersTable).where(eq(ordersTable.id, Number(orderId))).limit(1);
  if (!order) { res.status(404).json({ error: "Order not found" }); return; }
  const existing = await db.select().from(reviewRequestsTable)
    .where(eq(reviewRequestsTable.orderId, order.id)).limit(1);
  if (existing[0]) {
    res.json({ ...existing[0], reviewUrl: getReviewUrl(existing[0].token), alreadyExists: true });
    return;
  }
  const [request] = await db
    .insert(reviewRequestsTable)
    .values({
      token: randomBytes(32).toString("hex"),
      orderId: order.id,
      customerName: order.customerName,
      customerEmail: order.customerEmail,
      customerPhone: order.customerPhone,
      orderType: order.orderType === "shop" ? "shop" : "project",
      projectType: order.items[0]?.name || (order.orderType === "shop" ? "product" : "custom project"),
      sendAfterAt: new Date(),
      tokenExpiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
    })
    .returning();
  const reviewUrl = getReviewUrl(request.token);
  let sms: Awaited<ReturnType<typeof sendSms>> | null = null;

  const [settings] = await db.select().from(reviewSettingsTable);
  if (order.customerPhone && await isTwilioEnabled() && settings?.googleReviewUrl?.trim()) {
    const body = renderSmsTemplate(
      settings?.initialSmsTemplate || DEFAULT_INITIAL_REVIEW_SMS,
      { name: order.customerName.split(/\s+/)[0], link: reviewUrl, projectType: request.projectType ?? "project" },
    );
    sms = await sendSms(order.customerPhone, body, {
      category: "review",
      eventType: "review_initial",
      dedupeKey: `review:${request.id}:initial`,
      metadata: { reviewRequestId: request.id, orderId: request.orderId },
    });
    if (sms.ok) {
      await db.update(reviewRequestsTable).set({
        status: "sent",
        smsSentAt: new Date(),
        smsMessageSid: sms.messageSid,
        initialSmsMessageSid: sms.messageSid,
        initialSmsDeliveryStatus: "queued",
        smsDeliveryStatus: "queued",
        smsLastAttemptAt: new Date(),
        smsAttemptCount: 1,
        smsError: null,
      }).where(eq(reviewRequestsTable.id, request.id));
    } else {
      await db.update(reviewRequestsTable).set({ smsError: sms.error }).where(eq(reviewRequestsTable.id, request.id));
    }
  }

  res.status(201).json({
    ...request,
    status: sms?.ok ? "sent" : request.status,
    reviewUrl,
    sms,
  });
});

// ── Admin: list all review requests ──────────────────────────────────────

router.get("/review-requests", adminAuth, async (_req, res): Promise<void> => {
  const requests = await db
    .select()
    .from(reviewRequestsTable)
    .orderBy(reviewRequestsTable.createdAt);
  // Derive `optOut` from status as a convenience boolean.
  const payload = requests.map(r => ({
    ...r,
    optOut: r.status === "opted_out",
    reviewUrl: getReviewUrl(r.token),
  }));
  res.json(payload);
});

// ── Admin: send or resend a review SMS ─────────────────────────────────────

router.post("/review-requests/:id/send-sms", adminAuth, async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = parseInt(raw, 10);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }

  const [request] = await db.select().from(reviewRequestsTable).where(eq(reviewRequestsTable.id, id));
  if (!request) { res.status(404).json({ error: "Not found" }); return; }
  if (request.status === "opted_out") { res.status(409).json({ error: "This contact opted out" }); return; }
  if (!request.customerPhone) { res.status(400).json({ error: "This review request has no phone number" }); return; }
  if (!await isTwilioEnabled()) { res.status(409).json({ error: "Twilio SMS is disabled. Configure and enable it in System Connections first." }); return; }

  const [settings] = await db.select().from(reviewSettingsTable);
  if (!settings?.googleReviewUrl?.trim()) {
    res.status(409).json({ error: "Configure the direct Google review URL before sending review SMS." });
    return;
  }

  const mode = req.body?.mode === "reminder" ? "reminder" : "initial";
  if (mode === "initial" && request.smsSentAt) {
    res.status(409).json({ error: "The initial review SMS has already been sent." });
    return;
  }
  const maxReminders = request.campaignSource === "manual" ? MANUAL_REVIEW_MAX_REMINDERS : 1;
  if (mode === "reminder" && (request.reminderCount ?? 0) >= maxReminders) {
    res.status(409).json({ error: `The maximum of ${maxReminders} reminder${maxReminders === 1 ? "" : "s"} has already been sent.` });
    return;
  }
  if (mode === "reminder" && request.googleClickedAt) {
    res.status(409).json({ error: "The customer already clicked the Google review link." });
    return;
  }
  const template = mode === "reminder"
    ? settings?.reminderSmsTemplate || DEFAULT_REMINDER_REVIEW_SMS
    : settings?.initialSmsTemplate || DEFAULT_INITIAL_REVIEW_SMS;
  const body = renderSmsTemplate(template, {
    name: request.customerName.split(/\s+/)[0],
    link: getReviewUrl(request.token),
    projectType: request.projectType ?? "project",
  });
  const reminderNumber = (request.reminderCount ?? 0) + 1;
  const sms = await sendSms(request.customerPhone, body, {
    category: "review",
    eventType: mode === "reminder" ? "review_reminder" : "review_initial",
    dedupeKey: mode === "reminder"
      ? `review:${request.id}:reminder:${request.campaignSource === "manual" ? reminderNumber : "legacy"}`
      : `review:${request.id}:initial`,
    metadata: { reviewRequestId: request.id, orderId: request.orderId },
  });

  if (sms.ok) {
    const status = mode === "reminder" ? "reminder_sent" : "sent";
    const [updated] = await db.update(reviewRequestsTable).set({
      status,
      smsSentAt: new Date(),
      smsMessageSid: sms.messageSid,
      smsDeliveryStatus: "queued",
      ...(mode === "reminder"
        ? {
            reminderSmsMessageSid: sms.messageSid,
            reminderSmsDeliveryStatus: "queued",
            reminderCount: reminderNumber,
          }
        : {
            initialSmsMessageSid: sms.messageSid,
            initialSmsDeliveryStatus: "queued",
          }),
      ...(mode === "reminder" ? { reminderSentAt: new Date() } : {}),
      smsLastAttemptAt: new Date(),
      smsAttemptCount: (request.smsAttemptCount ?? 0) + 1,
      smsError: null,
    }).where(eq(reviewRequestsTable.id, id)).returning();
    res.json({ ...updated, reviewUrl: getReviewUrl(request.token), sms });
    return;
  }

  await db.update(reviewRequestsTable).set({ smsError: sms.error }).where(eq(reviewRequestsTable.id, id));
  res.status(502).json({ error: sms.error, reviewUrl: getReviewUrl(request.token), sms });
});

// ── Admin: one-off Twilio delivery test ────────────────────────────────────

router.post("/sms/test", adminAuth, async (req, res): Promise<void> => {
  const to = typeof req.body?.to === "string" ? req.body.to : "";
  const body = typeof req.body?.body === "string" && req.body.body.trim()
    ? req.body.body
    : "Prueba de SMS de Iron Transformation. Twilio está conectado correctamente.";
  if (!to) { res.status(400).json({ error: "to is required" }); return; }
  if (!await isTwilioEnabled()) { res.status(409).json({ error: "Twilio SMS is disabled. Enable it in System Connections first." }); return; }
  const sms = await sendSms(to, body);
  if (!sms.ok) { res.status(502).json({ error: sms.error, sms }); return; }
  res.json({ ok: true, sms });
});

// Allowed manual status transitions managed by admin
const ALLOWED_STATUSES = new Set([
  "pending",
  "sent",
  "opened",
  "reminder_sent",
  "review_received",
  "opted_out",
  "submitted",
]);

// ── Admin: update review request status ───────────────────────────────────

router.patch("/review-requests/:id", adminAuth, async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = parseInt(raw, 10);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }
  // `optOut` field is a UI convenience; the source of truth is `status`.
  const { status, isPublished } = req.body as { status?: string; optOut?: boolean; isPublished?: boolean };
  if (!status) { res.status(400).json({ error: "status is required" }); return; }
  if (!ALLOWED_STATUSES.has(status)) {
    res.status(400).json({ error: `Invalid status. Allowed: ${[...ALLOWED_STATUSES].join(", ")}` });
    return;
  }

  const [updated] = await db
    .update(reviewRequestsTable)
    .set({
      status,
      ...(status === "opted_out" ? { optOutAt: new Date() } : {}),
      ...(status !== "opted_out" ? { optOutAt: null } : {}),
      ...(typeof isPublished === "boolean" ? { isPublished } : {}),
    })
    .where(eq(reviewRequestsTable.id, id))
    .returning();
  if (!updated) { res.status(404).json({ error: "Not found" }); return; }
  if (status === "opted_out" && updated.customerPhone) {
    await setSmsPreference(updated.customerPhone, {
      consentStatus: "unsubscribed",
      consentSource: "admin-review-request",
      consentVersion: "2026-08-19",
      optedOutSource: "admin-review-request",
    });
  }
  res.json({ ...updated, optOut: updated.status === "opted_out" });
});

// ── Admin: review stats ───────────────────────────────────────────────────

router.get("/review-requests/stats", adminAuth, async (_req, res): Promise<void> => {
  const requests = await db.select().from(reviewRequestsTable);

  const SENT_STATUSES = ["sent", "opened", "reminder_sent", "google_clicked", "review_received"];
  const OPENED_STATUSES = ["opened", "reminder_sent", "google_clicked", "review_received"];
  const RECEIVED_STATUSES = ["review_received", "submitted"];

  const total = requests.length;
  const sent = requests.filter(r => SENT_STATUSES.includes(r.status)).length;
  const received = requests.filter(r => RECEIVED_STATUSES.includes(r.status)).length;
  const opened = requests.filter(r => OPENED_STATUSES.includes(r.status)).length;
  const optedOut = requests.filter(r => r.status === "opted_out").length;
  const googleClicked = requests.filter(r => r.googleClickedAt).length;
  const siteReviewClicked = requests.filter(r => r.siteReviewClickedAt).length;
  const delivered = requests.filter(r => ["delivered", "read"].includes(r.smsDeliveryStatus ?? "")).length;
  const avgDaysValues = requests
    .filter(r => r.googleClickedAt && r.createdAt)
    .map(r => (new Date(r.googleClickedAt!).getTime() - new Date(r.createdAt).getTime()) / 86400000);
  const avgDays = avgDaysValues.length
    ? avgDaysValues.reduce((sum, value) => sum + value, 0) / avgDaysValues.length
    : null;

  // Group by month — last 6 months
  const now = new Date();
  const byMonth = Array.from({ length: 6 }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth() - (5 - i), 1);
    const label = d.toLocaleDateString("en-US", { month: "short" });
    const year = d.getFullYear();
    const month = d.getMonth();
    const slice = requests.filter(r => {
      const rd = new Date(r.createdAt);
      return rd.getFullYear() === year && rd.getMonth() === month;
    });
    return {
      label,
      requested: slice.length,
      received: slice.filter(r => RECEIVED_STATUSES.includes(r.status)).length,
    };
  });

  const byType = ["project", "shop"].map((orderType) => {
    const slice = requests.filter(r => r.orderType === orderType);
    return {
      orderType,
      total: slice.length,
      sent: slice.filter(r => SENT_STATUSES.includes(r.status)).length,
      googleClicked: slice.filter(r => r.googleClickedAt).length,
      siteReviews: slice.filter(r => RECEIVED_STATUSES.includes(r.status)).length,
    };
  });
  res.json({ total, sent, received, opened, optedOut, delivered, googleClicked, siteReviewClicked, avgDays, byMonth, byType });
});

// ── Public: customer review submission (token-gated, not admin) ───────────

router.get("/review-requests/token/:token", async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.token) ? req.params.token[0] : req.params.token;
  const [request] = await db
    .select({
      id: reviewRequestsTable.id,
      customerName: reviewRequestsTable.customerName,
      orderType: reviewRequestsTable.orderType,
      projectType: reviewRequestsTable.projectType,
      status: reviewRequestsTable.status,
      rating: reviewRequestsTable.rating,
      reviewText: reviewRequestsTable.reviewText,
      tokenExpiresAt: reviewRequestsTable.tokenExpiresAt,
    })
    .from(reviewRequestsTable)
    .where(eq(reviewRequestsTable.token, raw));
  if (!request) {
    res.status(404).json({ error: "Review request not found" });
    return;
  }
  if (request.tokenExpiresAt && request.tokenExpiresAt <= new Date()) {
    res.status(410).json({ error: "Review request expired" });
    return;
  }
  res.json(request);
});

/** Track that the customer opened the review link (best-effort). */
router.post("/review-requests/token/:token/open", async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.token) ? req.params.token[0] : req.params.token;
  const [request] = await db
    .select({ id: reviewRequestsTable.id, status: reviewRequestsTable.status, tokenExpiresAt: reviewRequestsTable.tokenExpiresAt })
    .from(reviewRequestsTable)
    .where(eq(reviewRequestsTable.token, raw));
  if (!request) { res.status(404).json({ error: "Not found" }); return; }
  if (request.tokenExpiresAt && request.tokenExpiresAt <= new Date()) { res.status(410).json({ error: "Expired" }); return; }
  // Only advance from sent → opened; do not regress a later status.
  if (request.status === "pending" || request.status === "sent") {
    await db
      .update(reviewRequestsTable)
      .set({ status: "opened", openedAt: new Date() })
      .where(eq(reviewRequestsTable.id, request.id));
  }
  res.sendStatus(204);
});

router.post("/review-requests/token/:token/google-click", async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.token) ? req.params.token[0] : req.params.token;
  const [request] = await db.select({ id: reviewRequestsTable.id, status: reviewRequestsTable.status, tokenExpiresAt: reviewRequestsTable.tokenExpiresAt })
    .from(reviewRequestsTable).where(eq(reviewRequestsTable.token, raw)).limit(1);
  if (!request) { res.status(404).json({ error: "Not found" }); return; }
  if (request.tokenExpiresAt && request.tokenExpiresAt <= new Date()) { res.status(410).json({ error: "Expired" }); return; }
  const activeStatuses = ["pending", "sent", "opened", "reminder_sent"];
  await db.update(reviewRequestsTable).set({
    googleClickedAt: new Date(),
    ...(activeStatuses.includes(request.status) ? { status: "google_clicked" } : {}),
  }).where(eq(reviewRequestsTable.id, request.id));
  res.sendStatus(204);
});

router.post("/review-requests/token/:token/site-review-click", async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.token) ? req.params.token[0] : req.params.token;
  const [request] = await db.select({ id: reviewRequestsTable.id })
    .from(reviewRequestsTable).where(eq(reviewRequestsTable.token, raw)).limit(1);
  if (!request) { res.status(404).json({ error: "Not found" }); return; }
  await db.update(reviewRequestsTable).set({ siteReviewClickedAt: new Date() }).where(eq(reviewRequestsTable.id, request.id));
  res.sendStatus(204);
});

/**
 * POST /api/review-requests/token/:token/submit
 * Token-gated review submission — only the customer who received the link can
 * call this. Validates the token, ensures the request is not already submitted
 * or opted-out, and records the review.
 */
router.post("/review-requests/token/:token/submit", publicReviewLimiter, async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.token) ? req.params.token[0] : req.params.token;
  const [request] = await db
    .select()
    .from(reviewRequestsTable)
    .where(eq(reviewRequestsTable.token, raw));
  if (!request) { res.status(404).json({ error: "Review request not found" }); return; }
  if (request.status === "submitted") {
    res.status(409).json({ error: "Review already submitted" });
    return;
  }
  if (request.status === "opted_out") {
    res.status(403).json({ error: "This review request has been opted out" });
    return;
  }
  const { rating, reviewText, captchaToken, captchaAnswer } = req.body as {
    rating?: unknown;
    reviewText?: unknown;
    captchaToken?: unknown;
    captchaAnswer?: unknown;
  };
  const captcha = verifyLocalCaptcha(captchaToken, captchaAnswer);
  if (!captcha.ok) {
    res.status(captchaErrorStatus(captcha.code)).json({
      error: captcha.code === "CAPTCHA_NOT_CONFIGURED"
        ? "Spam protection is not configured yet."
        : "Please complete the security check and try again.",
      code: captcha.code,
    });
    return;
  }
  const ratingNum = Number(rating);
  if (!rating || isNaN(ratingNum) || ratingNum < 1 || ratingNum > 5) {
    res.status(400).json({ error: "rating must be an integer between 1 and 5" });
    return;
  }
  if (!reviewText || typeof reviewText !== "string" || reviewText.trim().length === 0) {
    res.status(400).json({ error: "reviewText is required" });
    return;
  }
  const [updated] = await db
    .update(reviewRequestsTable)
    .set({ status: "submitted", rating: ratingNum, reviewText: reviewText.trim() })
    .where(eq(reviewRequestsTable.id, request.id))
    .returning();
  res.json(updated);
});

// Twilio webhook: process STOP/UNSTOP replies without exposing customer data.
async function requireTwilioWebhookSignature(req: Request, res: Response): Promise<boolean> {
  const authToken = await getTwilioAuthToken();
  const signature = typeof req.headers["x-twilio-signature"] === "string"
    ? req.headers["x-twilio-signature"]
    : undefined;
  const valid = validateTwilioSignature(
    `${getPublicSiteUrl()}${req.originalUrl.split("?")[0]}`,
    req.body as Record<string, unknown>,
    signature,
    authToken,
  );
  if (!valid) {
    res.status(403).send("Invalid Twilio signature");
    return false;
  }
  return true;
}

router.post("/twilio/incoming", async (req, res): Promise<void> => {
  if (!await requireTwilioWebhookSignature(req, res)) return;
  const from = typeof req.body?.From === "string" ? req.body.From.trim() : "";
  const body = typeof req.body?.Body === "string" ? req.body.Body.trim().toUpperCase() : "";
  if (from && ["STOP", "STOPALL", "UNSUBSCRIBE", "CANCEL", "END", "QUIT"].includes(body)) {
    const normalizedFrom = normalizePhone(from);
    await setSmsPreference(normalizedFrom, {
      consentStatus: "unsubscribed",
      optedOutSource: "twilio-incoming",
    });
    const activeRequests = await db
      .select({ id: reviewRequestsTable.id, customerPhone: reviewRequestsTable.customerPhone })
      .from(reviewRequestsTable)
      .where(inArray(reviewRequestsTable.status, ["pending", "sent", "opened", "reminder_sent"]));
    const matchingIds = activeRequests
      .filter((request) => request.customerPhone && normalizePhone(request.customerPhone) === normalizedFrom)
      .map((request) => request.id);
    if (matchingIds.length > 0) {
      await db.update(reviewRequestsTable).set({
        status: "opted_out",
        optOutAt: new Date(),
      }).where(inArray(reviewRequestsTable.id, matchingIds));
    }
  }
  res.type("text/xml").send("<Response></Response>");
});

// Twilio status callback: MessageSid, MessageStatus and ErrorMessage.
router.post("/twilio/status", async (req, res): Promise<void> => {
  if (!await requireTwilioWebhookSignature(req, res)) return;
  const sid = typeof req.body?.MessageSid === "string" ? req.body.MessageSid : "";
  const status = typeof req.body?.MessageStatus === "string" ? req.body.MessageStatus : null;
  const error = typeof req.body?.ErrorMessage === "string" ? req.body.ErrorMessage : null;
  if (sid) {
    const statusRank: Record<string, number> = {
      queued: 1,
      sending: 1,
      sent: 2,
      accepted: 2,
      scheduled: 2,
      delivered: 3,
      read: 4,
      failed: 5,
      undelivered: 5,
    };
    const [messageLog] = await db
      .select()
      .from(smsMessagesTable)
      .where(eq(smsMessagesTable.messageSid, sid))
      .limit(1);
    if (messageLog) {
      const currentRank = statusRank[messageLog.status] ?? 0;
      const nextRank = statusRank[status ?? ""] ?? currentRank;
      const isTerminalFailure = ["failed", "undelivered"].includes(messageLog.status);
      const isTerminalSuccess = ["delivered", "read"].includes(messageLog.status);
      if (!isTerminalFailure && !isTerminalSuccess && nextRank >= currentRank) {
        await db.update(smsMessagesTable).set({
          status: status ?? messageLog.status,
          ...(status === "delivered" ? { deliveredAt: new Date() } : {}),
          ...(error ? { error } : {}),
          updatedAt: new Date(),
        }).where(eq(smsMessagesTable.id, messageLog.id));
      }
    }
    const [request] = await db
      .select({
        id: reviewRequestsTable.id,
        smsMessageSid: reviewRequestsTable.smsMessageSid,
        initialSmsMessageSid: reviewRequestsTable.initialSmsMessageSid,
        reminderSmsMessageSid: reviewRequestsTable.reminderSmsMessageSid,
      })
      .from(reviewRequestsTable)
      .where(or(
        eq(reviewRequestsTable.smsMessageSid, sid),
        eq(reviewRequestsTable.initialSmsMessageSid, sid),
        eq(reviewRequestsTable.reminderSmsMessageSid, sid),
      ))
      .limit(1);
    if (request) {
      const isInitial = request.initialSmsMessageSid === sid
        || (!request.reminderSmsMessageSid && request.smsMessageSid === sid);
      const isReminder = request.reminderSmsMessageSid === sid;
      await db.update(reviewRequestsTable).set({
        ...(isInitial ? {
          initialSmsDeliveryStatus: status,
          ...(status === "delivered" ? { initialSmsDeliveredAt: new Date() } : {}),
        } : {}),
        ...(isReminder ? {
          reminderSmsDeliveryStatus: status,
          ...(status === "delivered" ? { reminderSmsDeliveredAt: new Date() } : {}),
        } : {}),
        ...(request.smsMessageSid === sid ? {
          smsDeliveryStatus: status,
          ...(status === "delivered" ? { smsDeliveredAt: new Date() } : {}),
        } : {}),
        ...(error ? { smsError: error } : {}),
      }).where(eq(reviewRequestsTable.id, request.id));
    }
  }
  res.sendStatus(204);
});

// ── Public: review settings (needed by the customer review page) ──────────

router.get("/review-settings", async (_req, res): Promise<void> => {
  const [settings] = await db.select().from(reviewSettingsTable);
  res.json(settings ?? {
    googleReviewUrl: null,
    initialSmsTemplate: DEFAULT_INITIAL_REVIEW_SMS,
    reminderSmsTemplate: DEFAULT_REMINDER_REVIEW_SMS,
    guidePhrases: {},
    moduleEnabled: true,
    facebookUrl: null,
    yelpUrl: null,
    platformOrder: ["google", "facebook", "yelp"],
    projectDelayHours: 2,
    shopDelayDays: 3,
    reminderDelayDays: 6,
    tokenLifetimeDays: 30,
  });
});

// Public testimonials shown on the marketing site. Only approved submitted reviews are exposed.
router.get("/testimonials", async (_req, res): Promise<void> => {
  const reviews = await db
    .select()
    .from(reviewRequestsTable)
    .where(eq(reviewRequestsTable.isPublished, true))
    .orderBy(reviewRequestsTable.createdAt);
  res.json(reviews.filter((review) => review.status === "submitted" && review.rating && review.reviewText));
});

// ── Admin: update review settings ─────────────────────────────────────────

router.patch("/review-settings", adminAuth, async (req, res): Promise<void> => {
  const body = req.body as Record<string, unknown>;
  const allowedKeys = new Set([
    "googleReviewUrl", "initialSmsTemplate", "reminderSmsTemplate", "guidePhrases",
    "moduleEnabled", "platformOrder", "facebookUrl", "yelpUrl",
    "projectDelayHours", "shopDelayDays", "reminderDelayDays", "tokenLifetimeDays",
  ]);
  const cleanBody: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(body)) {
    if (allowedKeys.has(key)) cleanBody[key] = value;
  }
  for (const key of ["projectDelayHours", "shopDelayDays", "reminderDelayDays", "tokenLifetimeDays"]) {
    if (key in cleanBody) {
      const value = Number(cleanBody[key]);
      if (!Number.isInteger(value) || value < 0 || value > 365) {
        res.status(400).json({ error: `${key} must be a valid whole number` });
        return;
      }
      cleanBody[key] = value;
    }
  }
  const [existing] = await db.select().from(reviewSettingsTable);
  if (existing) {
    const [updated] = await db
      .update(reviewSettingsTable)
      .set(cleanBody)
      .where(eq(reviewSettingsTable.id, existing.id))
      .returning();
    res.json(updated);
  } else {
    const [created] = await db.insert(reviewSettingsTable).values(cleanBody).returning();
    res.json(created);
  }
});

export default router;
