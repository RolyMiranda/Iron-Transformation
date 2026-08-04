import { Router, type IRouter } from "express";
import { db, quotesTable, ordersTable, customersTable } from "@workspace/db";
import { eq, count, sum, ne } from "drizzle-orm";
import rateLimit from "express-rate-limit";

const router: IRouter = Router();

// ── Login rate limiter ─────────────────────────────────────────────────────
// Allow 5 failed attempts per IP within a 15-minute window.
// On the 6th attempt the request is rejected with 429 until the window resets.
const loginRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  limit: 5,
  skipSuccessfulRequests: true, // only count failed (non-2xx) attempts
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { error: "Too many failed login attempts. Please try again in 15 minutes." },
});

// ── Auth endpoints ─────────────────────────────────────────────────────────

const COOKIE_NAME = "admin_session";
const COOKIE_VALUE = "ok";
const COOKIE_OPTS = {
  signed: true,
  httpOnly: true,
  maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
  // SameSite=Strict: the web app and API share the same hostname in Replit's
  // path-based routing (web @ "/", api @ "/api"), so all browser→API traffic
  // is same-site.  Strict prevents the cookie from being sent by any
  // cross-site request, giving us CSRF protection without a token.
  sameSite: "strict" as const,
  secure: process.env.NODE_ENV === "production",
};

/**
 * POST /api/admin/login
 * Body: { password: string }
 * Sets a signed session cookie on success.
 */
router.post("/admin/login", loginRateLimiter, (req, res): void => {
  const adminPassword = process.env.ADMIN_PASSWORD;
  if (!adminPassword) {
    res.status(503).json({ error: "Admin password not configured. Set the ADMIN_PASSWORD environment variable." });
    return;
  }
  const { password } = req.body as { password?: string };
  if (!password || password !== adminPassword) {
    res.status(401).json({ error: "Invalid password" });
    return;
  }
  res.cookie(COOKIE_NAME, COOKIE_VALUE, COOKIE_OPTS);
  res.json({ ok: true });
});

/**
 * POST /api/admin/logout
 * Clears the session cookie.
 */
router.post("/admin/logout", (_req, res): void => {
  res.clearCookie(COOKIE_NAME);
  res.json({ ok: true });
});

/**
 * GET /api/admin/me
 * Returns authentication status — used by the frontend to guard admin routes.
 */
router.get("/admin/me", (req, res): void => {
  const token = req.signedCookies?.[COOKIE_NAME];
  if (token !== COOKIE_VALUE) {
    res.status(401).json({ authenticated: false });
    return;
  }
  res.json({ authenticated: true });
});

// ── Stats & pipeline (require auth) ───────────────────────────────────────

import { adminAuth } from "../middleware/adminAuth";

router.get("/admin/stats", adminAuth, async (_req, res): Promise<void> => {
  const [pendingQuotesResult] = await db
    .select({ count: count() })
    .from(quotesTable)
    .where(eq(quotesTable.status, "pending"));

  const [activeProjectsResult] = await db
    .select({ count: count() })
    .from(ordersTable)
    .where(ne(ordersTable.status, "installed"));

  const [totalCustomersResult] = await db
    .select({ count: count() })
    .from(customersTable);

  const [revenueResult] = await db
    .select({ total: sum(ordersTable.total) })
    .from(ordersTable)
    .where(eq(ordersTable.status, "installed"));

  res.json({
    totalRevenue: Number(revenueResult?.total ?? 0),
    pendingQuotes: pendingQuotesResult?.count ?? 0,
    activeProjects: activeProjectsResult?.count ?? 0,
    totalCustomers: totalCustomersResult?.count ?? 0,
  });
});

router.get("/admin/pipeline", adminAuth, async (_req, res): Promise<void> => {
  const orders = await db.select().from(ordersTable);
  const stageMap = new Map<string, { count: number; totalValue: number }>();
  const stages = ["quoted", "deposit-paid", "measurement-scheduled", "in-fabrication", "ready-for-install", "installed"];
  for (const s of stages) stageMap.set(s, { count: 0, totalValue: 0 });
  for (const o of orders) {
    const stage = stageMap.get(o.status);
    if (stage) {
      stage.count++;
      stage.totalValue += o.total;
    }
  }
  const pipeline = stages
    .filter(s => (stageMap.get(s)?.count ?? 0) > 0)
    .map(s => ({ status: s, ...stageMap.get(s)! }));
  res.json(pipeline);
});

export default router;
