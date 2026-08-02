import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, reviewRequestsTable, reviewSettingsTable } from "@workspace/db";
import { randomBytes } from "crypto";
import { adminAuth } from "../middleware/adminAuth";
import {
  DEFAULT_INITIAL_REVIEW_SMS,
  DEFAULT_REMINDER_REVIEW_SMS,
  getReviewUrl,
  renderSmsTemplate,
  sendSms,
} from "../lib/twilioSms";

const router: IRouter = Router();

// ── Admin: send a review request ──────────────────────────────────────────

router.post("/review-requests", adminAuth, async (req, res): Promise<void> => {
  const { orderId, customerName, customerEmail, customerPhone } = req.body;
  if (!orderId || !customerName || !customerEmail) {
    res.status(400).json({ error: "Missing required fields" });
    return;
  }
  const token = randomBytes(32).toString("hex");
  const [request] = await db
    .insert(reviewRequestsTable)
    .values({ token, orderId: Number(orderId), customerName, customerEmail, customerPhone })
    .returning();
  const reviewUrl = getReviewUrl(request.token);
  let sms: Awaited<ReturnType<typeof sendSms>> | null = null;

  if (customerPhone) {
    const [settings] = await db.select().from(reviewSettingsTable);
    const body = renderSmsTemplate(
      settings?.initialSmsTemplate || DEFAULT_INITIAL_REVIEW_SMS,
      { name: customerName.split(/\s+/)[0], link: reviewUrl },
    );
    sms = await sendSms(customerPhone, body);
    if (sms.ok) {
      await db.update(reviewRequestsTable).set({
        status: "sent",
        smsSentAt: new Date(),
        smsMessageSid: sms.messageSid,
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

  const mode = req.body?.mode === "reminder" ? "reminder" : "initial";
  const [settings] = await db.select().from(reviewSettingsTable);
  const template = mode === "reminder"
    ? settings?.reminderSmsTemplate || DEFAULT_REMINDER_REVIEW_SMS
    : settings?.initialSmsTemplate || DEFAULT_INITIAL_REVIEW_SMS;
  const body = renderSmsTemplate(template, {
    name: request.customerName.split(/\s+/)[0],
    link: getReviewUrl(request.token),
    projectType: "project",
  });
  const sms = await sendSms(request.customerPhone, body);

  if (sms.ok) {
    const status = mode === "reminder" ? "reminder_sent" : "sent";
    const [updated] = await db.update(reviewRequestsTable).set({
      status,
      smsSentAt: new Date(),
      smsMessageSid: sms.messageSid,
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
    .set({ status, ...(typeof isPublished === "boolean" ? { isPublished } : {}) })
    .where(eq(reviewRequestsTable.id, id))
    .returning();
  if (!updated) { res.status(404).json({ error: "Not found" }); return; }
  res.json({ ...updated, optOut: updated.status === "opted_out" });
});

// ── Admin: review stats ───────────────────────────────────────────────────

router.get("/review-requests/stats", adminAuth, async (_req, res): Promise<void> => {
  const requests = await db.select().from(reviewRequestsTable);

  const SENT_STATUSES = ["sent", "opened", "reminder_sent", "review_received"];
  const OPENED_STATUSES = ["opened", "reminder_sent", "review_received"];
  const RECEIVED_STATUSES = ["review_received", "submitted"];

  const total = requests.length;
  const sent = requests.filter(r => SENT_STATUSES.includes(r.status)).length;
  const received = requests.filter(r => RECEIVED_STATUSES.includes(r.status)).length;
  const opened = requests.filter(r => OPENED_STATUSES.includes(r.status)).length;
  const optedOut = requests.filter(r => r.status === "opted_out").length;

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

  res.json({ total, sent, received, opened, optedOut, avgDays: null, byMonth });
});

// ── Public: customer review submission (token-gated, not admin) ───────────

router.get("/review-requests/token/:token", async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.token) ? req.params.token[0] : req.params.token;
  const [request] = await db
    .select()
    .from(reviewRequestsTable)
    .where(eq(reviewRequestsTable.token, raw));
  if (!request) {
    res.status(404).json({ error: "Review request not found" });
    return;
  }
  res.json(request);
});

/** Track that the customer opened the review link (best-effort). */
router.post("/review-requests/token/:token/open", async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.token) ? req.params.token[0] : req.params.token;
  const [request] = await db
    .select({ id: reviewRequestsTable.id, status: reviewRequestsTable.status })
    .from(reviewRequestsTable)
    .where(eq(reviewRequestsTable.token, raw));
  if (!request) { res.status(404).json({ error: "Not found" }); return; }
  // Only advance from sent → opened; do not regress a later status.
  if (request.status === "pending" || request.status === "sent") {
    await db
      .update(reviewRequestsTable)
      .set({ status: "opened" })
      .where(eq(reviewRequestsTable.id, request.id));
  }
  res.sendStatus(204);
});

/**
 * POST /api/review-requests/token/:token/submit
 * Token-gated review submission — only the customer who received the link can
 * call this. Validates the token, ensures the request is not already submitted
 * or opted-out, and records the review.
 */
router.post("/review-requests/token/:token/submit", async (req, res): Promise<void> => {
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
  const { rating, reviewText } = req.body as { rating?: unknown; reviewText?: unknown };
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
  const [existing] = await db.select().from(reviewSettingsTable);
  if (existing) {
    const [updated] = await db
      .update(reviewSettingsTable)
      .set(req.body)
      .where(eq(reviewSettingsTable.id, existing.id))
      .returning();
    res.json(updated);
  } else {
    const [created] = await db.insert(reviewSettingsTable).values(req.body).returning();
    res.json(created);
  }
});

export default router;
