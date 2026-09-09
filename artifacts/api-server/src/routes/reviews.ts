import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, ordersTable, reviewRequestsTable, reviewSettingsTable } from "@workspace/db";
import { randomBytes } from "crypto";
import rateLimit from "express-rate-limit";
import { adminAuth } from "../middleware/adminAuth";
import { captchaErrorStatus, verifyLocalCaptcha } from "../lib/localCaptcha";
import { sendTextBeeSms } from "../lib/textbee";

const router: IRouter = Router();
const publicReviewLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many review submissions. Please try again shortly." },
});

function getReviewUrl(token: string) {
  const siteUrl = process.env.REPLIT_DEV_DOMAIN
    ? `https://${process.env.REPLIT_DEV_DOMAIN}`
    : "https://irontransformation.com";
  return `${siteUrl}/review/${encodeURIComponent(token)}`;
}

function addDays(date: Date, days: number) {
  return new Date(date.getTime() + days * 24 * 60 * 60 * 1000);
}

router.post("/review-requests/manual", adminAuth, async (req, res): Promise<void> => {
  const customerName = typeof req.body?.customerName === "string" ? req.body.customerName.trim() : "";
  const customerPhone = typeof req.body?.customerPhone === "string" ? req.body.customerPhone.trim() : null;
  const customerEmail = typeof req.body?.customerEmail === "string" ? req.body.customerEmail.trim() : null;
  const completedAt = typeof req.body?.completedAt === "string" ? new Date(req.body.completedAt) : new Date();
  if (!customerName || customerName.length > 120 || Number.isNaN(completedAt.getTime())) {
    res.status(400).json({ error: "Customer name and a valid completion date are required." });
    return;
  }
  const [request] = await db.insert(reviewRequestsTable).values({
    token: randomBytes(32).toString("hex"),
    customerName,
    customerEmail: customerEmail || null,
    customerPhone: customerPhone || null,
    orderId: null,
    orderType: "project",
    campaignSource: "manual",
    projectType: "completed installation",
    completedAt,
    sendAfterAt: new Date(),
    tokenExpiresAt: addDays(new Date(), 30),
  }).returning();
  res.status(201).json({ ...request, reviewUrl: getReviewUrl(request.token) });
});

router.post("/review-requests/:id/send-text", adminAuth, async (req, res): Promise<void> => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: "Invalid review request." });
    return;
  }
  const [request] = await db.select().from(reviewRequestsTable).where(eq(reviewRequestsTable.id, id)).limit(1);
  if (!request) {
    res.status(404).json({ error: "Review request not found." });
    return;
  }
  if (!request.customerPhone) {
    res.status(400).json({ error: "This review request has no phone number." });
    return;
  }
  const recipient = request.customerPhone.trim();
  const message = `Hi ${request.customerName}, thank you for choosing Iron Transformation. Please share your experience here: ${getReviewUrl(request.token)}`;
  try {
    const result = await sendTextBeeSms(recipient, message);
    const [updated] = await db.update(reviewRequestsTable)
      .set({ status: "sent", sendAfterAt: new Date() })
      .where(eq(reviewRequestsTable.id, id))
      .returning();
    res.json({ ok: true, request: updated, provider: result });
  } catch (error) {
    res.status(400).json({ ok: false, error: error instanceof Error ? error.message : "TextBee could not send the message." });
  }
});

router.post("/review-requests", adminAuth, async (req, res): Promise<void> => {
  const orderId = Number(req.body?.orderId);
  if (!Number.isInteger(orderId) || orderId <= 0) {
    res.status(400).json({ error: "A valid orderId is required." });
    return;
  }
  const [order] = await db.select().from(ordersTable).where(eq(ordersTable.id, orderId)).limit(1);
  if (!order) {
    res.status(404).json({ error: "Order not found" });
    return;
  }
  const [existing] = await db.select().from(reviewRequestsTable)
    .where(eq(reviewRequestsTable.orderId, order.id)).limit(1);
  if (existing) {
    res.json({ ...existing, reviewUrl: getReviewUrl(existing.token), alreadyExists: true });
    return;
  }
  const [request] = await db.insert(reviewRequestsTable).values({
    token: randomBytes(32).toString("hex"),
    orderId: order.id,
    customerName: order.customerName,
    customerEmail: order.customerEmail,
    customerPhone: order.customerPhone,
    orderType: order.orderType === "shop" ? "shop" : "project",
    projectType: order.items[0]?.name || (order.orderType === "shop" ? "product" : "custom project"),
    sendAfterAt: new Date(),
    tokenExpiresAt: addDays(new Date(), 30),
  }).returning();
  res.status(201).json({ ...request, reviewUrl: getReviewUrl(request.token) });
});

router.get("/review-requests", adminAuth, async (_req, res): Promise<void> => {
  const requests = await db.select().from(reviewRequestsTable).orderBy(reviewRequestsTable.createdAt);
  res.json(requests.map((request) => ({
    ...request,
    optOut: request.status === "opted_out",
    reviewUrl: getReviewUrl(request.token),
  })));
});

const ALLOWED_STATUSES = new Set(["pending", "opened", "google_clicked", "review_received", "opted_out", "submitted", "closed"]);

router.patch("/review-requests/:id", adminAuth, async (req, res): Promise<void> => {
  const id = Number(req.params.id);
  const { status, isPublished } = req.body as { status?: string; isPublished?: boolean };
  if (!Number.isInteger(id) || !status || !ALLOWED_STATUSES.has(status)) {
    res.status(400).json({ error: "A valid review status is required." });
    return;
  }
  const [updated] = await db.update(reviewRequestsTable).set({
    status,
    ...(status === "opted_out" ? { optOutAt: new Date() } : {}),
    ...(status !== "opted_out" ? { optOutAt: null } : {}),
    ...(typeof isPublished === "boolean" ? { isPublished } : {}),
  }).where(eq(reviewRequestsTable.id, id)).returning();
  if (!updated) {
    res.status(404).json({ error: "Not found" });
    return;
  }
  res.json({ ...updated, optOut: updated.status === "opted_out", reviewUrl: getReviewUrl(updated.token) });
});

router.get("/review-requests/stats", adminAuth, async (_req, res): Promise<void> => {
  const requests = await db.select().from(reviewRequestsTable);
  const received = requests.filter((request) => ["review_received", "submitted"].includes(request.status)).length;
  const opened = requests.filter((request) => ["opened", "google_clicked", "review_received", "submitted"].includes(request.status)).length;
  const googleClicked = requests.filter((request) => request.googleClickedAt).length;
  res.json({
    total: requests.length,
    sent: requests.filter((request) => request.status !== "pending").length,
    received,
    opened,
    optedOut: requests.filter((request) => request.status === "opted_out").length,
    delivered: 0,
    googleClicked,
    siteReviewClicked: requests.filter((request) => request.siteReviewClickedAt).length,
    avgDays: null,
    byMonth: [],
    byType: ["project", "shop"].map((orderType) => {
      const slice = requests.filter((request) => request.orderType === orderType);
      return { orderType, total: slice.length, sent: slice.filter((request) => request.status !== "pending").length, googleClicked: slice.filter((request) => request.googleClickedAt).length, siteReviews: slice.filter((request) => ["review_received", "submitted"].includes(request.status)).length };
    }),
  });
});

router.get("/review-requests/token/:token", async (req, res): Promise<void> => {
  const [request] = await db.select({
    id: reviewRequestsTable.id,
    customerName: reviewRequestsTable.customerName,
    orderType: reviewRequestsTable.orderType,
    projectType: reviewRequestsTable.projectType,
    status: reviewRequestsTable.status,
    rating: reviewRequestsTable.rating,
    reviewText: reviewRequestsTable.reviewText,
    tokenExpiresAt: reviewRequestsTable.tokenExpiresAt,
  }).from(reviewRequestsTable).where(eq(reviewRequestsTable.token, String(req.params.token)));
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

router.post("/review-requests/token/:token/open", async (req, res): Promise<void> => {
  const [request] = await db.select({ id: reviewRequestsTable.id, status: reviewRequestsTable.status, tokenExpiresAt: reviewRequestsTable.tokenExpiresAt })
    .from(reviewRequestsTable).where(eq(reviewRequestsTable.token, String(req.params.token)));
  if (!request) { res.status(404).json({ error: "Not found" }); return; }
  if (request.tokenExpiresAt && request.tokenExpiresAt <= new Date()) { res.status(410).json({ error: "Expired" }); return; }
  if (request.status === "pending") {
    await db.update(reviewRequestsTable).set({ status: "opened", openedAt: new Date() }).where(eq(reviewRequestsTable.id, request.id));
  }
  res.sendStatus(204);
});

router.post("/review-requests/token/:token/google-click", async (req, res): Promise<void> => {
  const [request] = await db.select({ id: reviewRequestsTable.id, status: reviewRequestsTable.status, tokenExpiresAt: reviewRequestsTable.tokenExpiresAt })
    .from(reviewRequestsTable).where(eq(reviewRequestsTable.token, String(req.params.token))).limit(1);
  if (!request) { res.status(404).json({ error: "Not found" }); return; }
  if (request.tokenExpiresAt && request.tokenExpiresAt <= new Date()) { res.status(410).json({ error: "Expired" }); return; }
  await db.update(reviewRequestsTable).set({
    googleClickedAt: new Date(),
    ...(["pending", "opened"].includes(request.status) ? { status: "google_clicked" } : {}),
  }).where(eq(reviewRequestsTable.id, request.id));
  res.sendStatus(204);
});

router.post("/review-requests/token/:token/site-review-click", async (req, res): Promise<void> => {
  const [request] = await db.select({ id: reviewRequestsTable.id }).from(reviewRequestsTable)
    .where(eq(reviewRequestsTable.token, String(req.params.token))).limit(1);
  if (!request) { res.status(404).json({ error: "Not found" }); return; }
  await db.update(reviewRequestsTable).set({ siteReviewClickedAt: new Date() }).where(eq(reviewRequestsTable.id, request.id));
  res.sendStatus(204);
});

router.post("/review-requests/token/:token/submit", publicReviewLimiter, async (req, res): Promise<void> => {
  const [request] = await db.select().from(reviewRequestsTable).where(eq(reviewRequestsTable.token, String(req.params.token)));
  if (!request) { res.status(404).json({ error: "Review request not found" }); return; }
  if (request.status === "submitted") { res.status(409).json({ error: "Review already submitted" }); return; }
  if (request.status === "opted_out") { res.status(403).json({ error: "This review request has been opted out" }); return; }
  const { rating, reviewText, captchaToken, captchaAnswer } = req.body as Record<string, unknown>;
  const captcha = verifyLocalCaptcha(captchaToken, captchaAnswer);
  if (!captcha.ok) {
    res.status(captchaErrorStatus(captcha.code)).json({ error: "Please complete the security check and try again.", code: captcha.code });
    return;
  }
  const ratingNum = Number(rating);
  if (!Number.isInteger(ratingNum) || ratingNum < 1 || ratingNum > 5) { res.status(400).json({ error: "rating must be an integer between 1 and 5" }); return; }
  if (typeof reviewText !== "string" || reviewText.trim().length === 0) { res.status(400).json({ error: "reviewText is required" }); return; }
  const [updated] = await db.update(reviewRequestsTable)
    .set({ status: "submitted", rating: ratingNum, reviewText: reviewText.trim() })
    .where(eq(reviewRequestsTable.id, request.id)).returning();
  res.json(updated);
});

router.get("/review-settings", async (_req, res): Promise<void> => {
  const [settings] = await db.select().from(reviewSettingsTable);
  res.json(settings ?? {
    googleReviewUrl: null,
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

router.get("/testimonials", async (_req, res): Promise<void> => {
  const reviews = await db.select().from(reviewRequestsTable).where(eq(reviewRequestsTable.isPublished, true)).orderBy(reviewRequestsTable.createdAt);
  res.json(reviews.filter((review) => review.status === "submitted" && review.rating && review.reviewText));
});

router.patch("/review-settings", adminAuth, async (req, res): Promise<void> => {
  const allowedKeys = new Set(["googleReviewUrl", "guidePhrases", "moduleEnabled", "platformOrder", "facebookUrl", "yelpUrl", "projectDelayHours", "shopDelayDays", "reminderDelayDays", "tokenLifetimeDays"]);
  const cleanBody = Object.fromEntries(Object.entries(req.body as Record<string, unknown>).filter(([key]) => allowedKeys.has(key)));
  const [existing] = await db.select().from(reviewSettingsTable);
  if (existing) {
    const [updated] = await db.update(reviewSettingsTable).set(cleanBody).where(eq(reviewSettingsTable.id, existing.id)).returning();
    res.json(updated);
  } else {
    const [created] = await db.insert(reviewSettingsTable).values(cleanBody).returning();
    res.json(created);
  }
});

export default router;