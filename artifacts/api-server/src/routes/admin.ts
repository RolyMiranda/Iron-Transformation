import { Router, type IRouter } from "express";
import { createHash, randomBytes } from "node:crypto";
import { db, quotesTable, quoteWorkflowsTable, ordersTable, customersTable, adminUsersTable, adminPasswordSetupTokensTable } from "@workspace/db";
import { and, eq, count, ne, desc, isNull, gte, gt, or } from "drizzle-orm";
import rateLimit from "express-rate-limit";
import { z } from "zod";
import { adminAuth, fullAdminAuth, getAdminSession } from "../middleware/adminAuth";
import { hashAdminPassword, verifyAdminPassword } from "../lib/adminPasswords";
import { requestSocketIpKey } from "../lib/requestIp";
import { getQuoteNotificationRetentionCutoff } from "../lib/adminNotificationRetention";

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
  // Do not use X-Forwarded-For as an authentication/rate-limit identity.
  // A caller can spoof that header when it reaches the app directly; using
  // the socket address keeps repeated failures on the same connection locked.
  keyGenerator: requestSocketIpKey,
  validate: { xForwardedForHeader: false },
  message: { error: "Too many failed login attempts. Please try again in 15 minutes." },
});

const loginAccountRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  skipSuccessfulRequests: true,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  keyGenerator: (req) => {
    const email = typeof req.body?.email === "string"
      ? req.body.email.trim().toLowerCase()
      : "master-account";
    return createHash("sha256").update(email || "master-account").digest("hex");
  },
  message: { error: "Too many failed attempts for this account. Please try again in 15 minutes." },
});

const loginGlobalRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 100,
  skipSuccessfulRequests: true,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  keyGenerator: () => "all-admin-login-failures",
  message: { error: "Admin sign-in is temporarily rate limited. Please try again later." },
});

// ── Auth endpoints ─────────────────────────────────────────────────────────

const COOKIE_NAME = "admin_session";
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

const AdminUserBody = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(254).transform((value) => value.toLowerCase()),
  password: z.string().min(12).max(200),
  role: z.enum(["admin", "editor"]).default("admin"),
});

const AdminUserUpdateBody = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  email: z.string().trim().email().max(254).transform((value) => value.toLowerCase()).optional(),
  password: z.string().min(12).max(200).optional(),
  role: z.enum(["admin", "editor"]).optional(),
  isActive: z.boolean().optional(),
}).refine((value) => Object.keys(value).length > 0, {
  message: "At least one administrator field is required.",
});

/**
 * POST /api/admin/login
 * Body: { password: string }
 * Sets a signed session cookie on success.
 */
router.post(
  "/admin/login",
  loginRateLimiter,
  loginAccountRateLimiter,
  loginGlobalRateLimiter,
  (req, res): void => {
  void (async () => {
    const { email, password } = req.body as { email?: string; password?: string };
    const adminPassword = process.env.ADMIN_PASSWORD;
    if (!password) {
      res.status(401).json({ error: "Invalid credentials" });
      return;
    }

    if (adminPassword && password === adminPassword) {
      res.cookie(COOKIE_NAME, "legacy:master", COOKIE_OPTS);
      res.json({ ok: true, account: "master" });
      return;
    }

    if (!email) {
      res.status(401).json({ error: "Enter your admin email and password." });
      return;
    }
    const [admin] = await db.select().from(adminUsersTable)
      .where(eq(adminUsersTable.email, email.trim().toLowerCase()))
      .limit(1);
    if (!admin || !admin.isActive || !(await verifyAdminPassword(password, admin.passwordHash))) {
      res.status(401).json({ error: "Invalid credentials" });
      return;
    }
    await db.update(adminUsersTable).set({ lastLoginAt: new Date() }).where(eq(adminUsersTable.id, admin.id));
    res.cookie(COOKIE_NAME, `admin:${admin.id}`, COOKIE_OPTS);
    res.json({
      ok: true,
      account: {
        id: admin.id,
        name: admin.name,
        email: admin.email,
        role: admin.role === "editor" || admin.role === "installer" ? admin.role : "admin",
      },
    });
  })().catch(() => res.status(500).json({ error: "Unable to sign in right now." }));
  },
);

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
  void getAdminSession(req).then((session) => {
    if (!session) {
      res.status(401).json({ authenticated: false });
      return;
    }
    res.json({ authenticated: true, account: session.account });
  });
});

// ── Admin user management ───────────────────────────────────────────────────
router.get("/admin/users", fullAdminAuth, async (_req, res): Promise<void> => {
  const users = await db.select({
    id: adminUsersTable.id,
    name: adminUsersTable.name,
    email: adminUsersTable.email,
    role: adminUsersTable.role,
    isActive: adminUsersTable.isActive,
    lastLoginAt: adminUsersTable.lastLoginAt,
    createdAt: adminUsersTable.createdAt,
  }).from(adminUsersTable).orderBy(desc(adminUsersTable.createdAt));
  res.json(users.map((user) => ({
    ...user,
    lastLoginAt: user.lastLoginAt?.toISOString() ?? null,
    createdAt: user.createdAt.toISOString(),
  })));
});

router.post("/admin/users", fullAdminAuth, async (req, res): Promise<void> => {
  const parsed = AdminUserBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? "Invalid administrator data" });
    return;
  }
  const existing = await db.select({ id: adminUsersTable.id }).from(adminUsersTable)
    .where(eq(adminUsersTable.email, parsed.data.email)).limit(1);
  if (existing.length) {
    res.status(409).json({ error: "An administrator with that email already exists." });
    return;
  }
  const [created] = await db.insert(adminUsersTable).values({
    name: parsed.data.name,
    email: parsed.data.email,
    passwordHash: await hashAdminPassword(parsed.data.password),
    role: parsed.data.role,
  }).returning({
    id: adminUsersTable.id,
    name: adminUsersTable.name,
    email: adminUsersTable.email,
    role: adminUsersTable.role,
    isActive: adminUsersTable.isActive,
    createdAt: adminUsersTable.createdAt,
  });
  res.status(201).json({ ...created, createdAt: created.createdAt.toISOString() });
});

router.patch("/admin/users/:id", fullAdminAuth, async (req, res): Promise<void> => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: "Invalid administrator update" });
    return;
  }
  const parsed = AdminUserUpdateBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? "Invalid administrator update" });
    return;
  }
  const update = parsed.data;
  if (update.isActive === false) {
    const active = await db.select({ id: adminUsersTable.id }).from(adminUsersTable)
      .where(eq(adminUsersTable.isActive, true));
    if (active.length <= 1) {
      res.status(409).json({ error: "At least one administrator must remain active." });
      return;
    }
  }
  if (update.email !== undefined) {
    const existing = await db.select({ id: adminUsersTable.id }).from(adminUsersTable)
      .where(and(eq(adminUsersTable.email, update.email), ne(adminUsersTable.id, id)))
      .limit(1);
    if (existing.length) {
      res.status(409).json({ error: "An administrator with that email already exists." });
      return;
    }
  }
  const values: Partial<typeof adminUsersTable.$inferInsert> = {
    updatedAt: new Date(),
  };
  if (update.name !== undefined) values.name = update.name;
  if (update.email !== undefined) values.email = update.email;
  if (update.password !== undefined) values.passwordHash = await hashAdminPassword(update.password);
  if (update.role !== undefined) values.role = update.role;
  if (update.isActive !== undefined) values.isActive = update.isActive;
  const [updated] = await db.update(adminUsersTable)
    .set(values)
    .where(eq(adminUsersTable.id, id))
    .returning({
      id: adminUsersTable.id,
      name: adminUsersTable.name,
      email: adminUsersTable.email,
      role: adminUsersTable.role,
      isActive: adminUsersTable.isActive,
      lastLoginAt: adminUsersTable.lastLoginAt,
      createdAt: adminUsersTable.createdAt,
    });
  if (!updated) {
    res.status(404).json({ error: "Administrator not found" });
    return;
  }
  res.json({
    ...updated,
    lastLoginAt: updated.lastLoginAt?.toISOString() ?? null,
    createdAt: updated.createdAt.toISOString(),
  });
});

router.post("/admin/users/invite-installer", fullAdminAuth, async (req, res): Promise<void> => {
  const parsed = z.object({
    name: z.string().trim().min(2).max(120),
    email: z.string().trim().email().max(254).transform((value) => value.toLowerCase()),
  }).safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? "Datos del montador no válidos." });
    return;
  }
  const [existing] = await db.select().from(adminUsersTable).where(eq(adminUsersTable.email, parsed.data.email)).limit(1);
  if (existing && existing.role !== "installer") {
    res.status(409).json({ error: "Ese correo ya pertenece a una cuenta con otro nivel de acceso." });
    return;
  }
  const token = randomBytes(32).toString("base64url");
  const tokenHash = createHash("sha256").update(token).digest("hex");
  const user = existing
    ? existing
    : (await db.insert(adminUsersTable).values({
        name: parsed.data.name,
        email: parsed.data.email,
        passwordHash: await hashAdminPassword(randomBytes(48).toString("base64url")),
        role: "installer",
        isActive: false,
      }).returning())[0]!;
  await db.delete(adminPasswordSetupTokensTable).where(eq(adminPasswordSetupTokensTable.adminUserId, user.id));
  await db.insert(adminPasswordSetupTokensTable).values({
    adminUserId: user.id,
    tokenHash,
    expiresAt: new Date(Date.now() + 48 * 60 * 60 * 1000),
  });
  res.status(201).json({ id: user.id, name: user.name, email: user.email, role: "installer", setupToken: token, expiresInHours: 48 });
});

router.post("/admin/setup-password", async (req, res): Promise<void> => {
  const parsed = z.object({
    token: z.string().min(32).max(128),
    password: z.string().min(6).max(200),
  }).safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "El enlace no es válido o la contraseña debe tener al menos 6 caracteres." });
    return;
  }
  const tokenHash = createHash("sha256").update(parsed.data.token).digest("hex");
  const activated = await db.transaction(async (tx) => {
    const now = new Date();
    const [setup] = await tx.update(adminPasswordSetupTokensTable)
      .set({ usedAt: now })
      .where(and(
        eq(adminPasswordSetupTokensTable.tokenHash, tokenHash),
        isNull(adminPasswordSetupTokensTable.usedAt),
        gt(adminPasswordSetupTokensTable.expiresAt, now),
      ))
      .returning({ adminUserId: adminPasswordSetupTokensTable.adminUserId });
    if (!setup) return false;
    await tx.update(adminUsersTable).set({
      passwordHash: await hashAdminPassword(parsed.data.password),
      isActive: true,
      updatedAt: now,
    }).where(eq(adminUsersTable.id, setup.adminUserId));
    return true;
  });
  if (!activated) {
    res.status(410).json({ error: "El enlace venció o ya fue utilizado. Solicita uno nuevo al administrador." });
    return;
  }
  res.json({ ok: true });
});

// ── Stats & pipeline (require auth) ───────────────────────────────────────

router.get("/admin/stats", adminAuth, async (_req, res): Promise<void> => {
  const [[pendingQuotesResult], [activePendingQuotesResult]] = await Promise.all([
    db
      .select({ count: count() })
      .from(quotesTable)
      .leftJoin(quoteWorkflowsTable, eq(quoteWorkflowsTable.quoteId, quotesTable.id))
      .where(and(
        eq(quotesTable.status, "pending"),
        isNull(quoteWorkflowsTable.autoReviewedAt),
      )),
    db
      .select({ count: count() })
      .from(quotesTable)
      .leftJoin(quoteWorkflowsTable, eq(quoteWorkflowsTable.quoteId, quotesTable.id))
      .where(and(
        eq(quotesTable.status, "pending"),
        isNull(quoteWorkflowsTable.autoReviewedAt),
        gte(quotesTable.createdAt, getQuoteNotificationRetentionCutoff()),
      )),
  ]);

  const [activeProjectsResult] = await db
    .select({ count: count() })
    .from(ordersTable)
    .leftJoin(quotesTable, eq(ordersTable.quoteId, quotesTable.id))
    .where(and(
      eq(ordersTable.orderType, "project"),
      ne(ordersTable.status, "installed"),
      isNull(ordersTable.archivedAt),
      or(isNull(ordersTable.quoteId), eq(quotesTable.status, "accepted")),
    ));

  const [totalCustomersResult] = await db
    .select({ count: count() })
    .from(customersTable);

  const [chatLeadsResult] = await db
    .select({ count: count() })
    .from(quotesTable)
    .leftJoin(quoteWorkflowsTable, eq(quoteWorkflowsTable.quoteId, quotesTable.id))
    .where(and(
      eq(quotesTable.status, "chat-lead"),
      isNull(quoteWorkflowsTable.autoReviewedAt),
    ));

  const [completedProjectsResult] = await db
    .select({ count: count() })
    .from(ordersTable)
    .leftJoin(quotesTable, eq(ordersTable.quoteId, quotesTable.id))
    .where(and(
      eq(ordersTable.orderType, "project"),
      eq(ordersTable.status, "installed"),
      isNull(ordersTable.archivedAt),
      or(isNull(ordersTable.quoteId), eq(quotesTable.status, "accepted")),
    ));

  res.json({
    pendingQuotes: pendingQuotesResult?.count ?? 0,
    activePendingQuotes: activePendingQuotesResult?.count ?? 0,
    activeProjects: activeProjectsResult?.count ?? 0,
    totalCustomers: totalCustomersResult?.count ?? 0,
    chatLeads: chatLeadsResult?.count ?? 0,
    completedProjects: completedProjectsResult?.count ?? 0,
  });
});

router.get("/admin/pipeline", adminAuth, async (_req, res): Promise<void> => {
  const rows = await db.select({ order: ordersTable }).from(ordersTable)
    .leftJoin(quotesTable, eq(ordersTable.quoteId, quotesTable.id))
    .where(and(
      eq(ordersTable.orderType, "project"),
      isNull(ordersTable.archivedAt),
      or(isNull(ordersTable.quoteId), eq(quotesTable.status, "accepted")),
    ));
  const orders = rows.map(({ order }) => order);
  const stageMap = new Map<string, { count: number }>();
  const stages = ["quoted", "deposit-paid", "measurement-scheduled", "in-fabrication", "ready-for-install", "installed"];
  for (const s of stages) stageMap.set(s, { count: 0 });
  for (const o of orders) {
    const stage = stageMap.get(o.status);
    if (stage) {
      stage.count++;
    }
  }
  const pipeline = stages
    .filter(s => (stageMap.get(s)?.count ?? 0) > 0)
    .map(s => ({ status: s, ...stageMap.get(s)! }));
  res.json(pipeline);
});

export default router;
