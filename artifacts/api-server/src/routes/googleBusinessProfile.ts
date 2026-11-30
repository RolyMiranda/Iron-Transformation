import { randomBytes } from "node:crypto";
import { Router, type IRouter } from "express";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { db, googleBusinessPostsTable, portfolioTable } from "@workspace/db";
import { fullAdminAuth } from "../middleware/adminAuth";
import { logger } from "../lib/logger";
import {
  completeGoogleBusinessProfileOAuth,
  createGoogleBusinessProfileAuthorizationUrl,
  disconnectGoogleBusinessProfile,
  getGoogleBusinessProfileStatus,
  isGoogleBusinessProfileConfigured,
  listGoogleBusinessAccounts,
  listGoogleBusinessLocations,
  listGoogleBusinessReviews,
  listGoogleBusinessPosts,
  moderateGoogleBusinessReview,
  publishPortfolioProjectToGoogleBusinessProfile,
  saveGoogleBusinessProfileSettings,
  saveGoogleBusinessProfileCredentials,
  syncGoogleBusinessProfileReviews,
  syncPendingGoogleBusinessPosts,
  syncPublishedMapProjects,
} from "../lib/googleBusinessProfile";

const router: IRouter = Router();
const OAUTH_STATE_COOKIE = "google_business_profile_oauth_state";
const OAUTH_STATE_MAX_AGE = 10 * 60 * 1000;
const googleBusinessProfileCredentialsSchema = z.object({
  clientId: z.string().trim().max(500).optional(),
  clientSecret: z.string().trim().max(500).optional(),
}).refine((value) => Boolean(value.clientId || value.clientSecret), {
  message: "Escribe al menos una credencial antes de guardar.",
});

function frontendRedirect(query: string): string {
  const base = process.env.GOOGLE_BUSINESS_PROFILE_POST_AUTH_REDIRECT || "/admin/api-configuration";
  return `${base}${query}`;
}

router.get("/google-business-profile/status", fullAdminAuth, async (_req, res): Promise<void> => {
  res.json(await getGoogleBusinessProfileStatus());
});

router.get("/google-business-profile/oauth/start", fullAdminAuth, async (_req, res): Promise<void> => {
  if (!await isGoogleBusinessProfileConfigured()) {
    res.redirect(frontendRedirect("?google_business_profile_error=missing_configuration"));
    return;
  }
  const state = randomBytes(32).toString("base64url");
  res.cookie(OAUTH_STATE_COOKIE, state, {
    signed: true,
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: OAUTH_STATE_MAX_AGE,
    path: "/",
  });
  res.redirect(await createGoogleBusinessProfileAuthorizationUrl(state));
});

router.get("/google-business-profile/oauth/callback", async (req, res): Promise<void> => {
  const expectedState = req.signedCookies?.[OAUTH_STATE_COOKIE];
  const returnedState = typeof req.query.state === "string" ? req.query.state : "";
  res.clearCookie(OAUTH_STATE_COOKIE, { path: "/" });
  if (!expectedState || !returnedState || expectedState !== returnedState) {
    res.redirect(frontendRedirect("?google_business_profile_error=oauth_state"));
    return;
  }
  if (typeof req.query.error === "string") {
    res.redirect(frontendRedirect(`?google_business_profile_error=${encodeURIComponent(req.query.error)}`));
    return;
  }
  try {
    const code = typeof req.query.code === "string" ? req.query.code : "";
    if (!code) throw new Error("Google did not return an authorization code.");
    const result = await completeGoogleBusinessProfileOAuth(code);
    const email = result.email ? `&email=${encodeURIComponent(result.email)}` : "";
    res.redirect(frontendRedirect(`?google_business_profile_connected=1${email}`));
  } catch (error) {
    res.redirect(frontendRedirect(`?google_business_profile_error=${encodeURIComponent(error instanceof Error ? error.message : "oauth_failed")}`));
  }
});

router.post("/google-business-profile/disconnect", fullAdminAuth, async (_req, res): Promise<void> => {
  await disconnectGoogleBusinessProfile();
  res.json({ ok: true });
});

router.patch("/google-business-profile/credentials", fullAdminAuth, async (req, res): Promise<void> => {
  const parsed = googleBusinessProfileCredentialsSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Escribe al menos una credencial antes de guardar." });
    return;
  }
  try {
    await saveGoogleBusinessProfileCredentials(parsed.data);
    res.json(await getGoogleBusinessProfileStatus());
  } catch (error) {
    res.status(400).json({ error: error instanceof Error ? error.message : "No se pudieron guardar las credenciales." });
  }
});

router.get("/google-business-profile/accounts", fullAdminAuth, async (_req, res): Promise<void> => {
  try {
    res.json({ accounts: await listGoogleBusinessAccounts() });
  } catch (error) {
    res.status(502).json({ error: error instanceof Error ? error.message : "No se pudieron consultar las cuentas de Google Business Profile." });
  }
});

router.get("/google-business-profile/locations", fullAdminAuth, async (req, res): Promise<void> => {
  const accountName = typeof req.query.accountName === "string" ? req.query.accountName.trim() : "";
  if (!/^accounts\/[^/]+$/.test(accountName)) {
    res.status(400).json({ error: "Selecciona una cuenta válida de Google Business Profile." });
    return;
  }
  try {
    res.json({ locations: await listGoogleBusinessLocations(accountName) });
  } catch (error) {
    res.status(502).json({ error: error instanceof Error ? error.message : "No se pudieron consultar las ubicaciones de Google Business Profile." });
  }
});

router.get("/google-business-profile/reviews", fullAdminAuth, async (_req, res): Promise<void> => {
  res.json({ reviews: await listGoogleBusinessReviews() });
});

router.post("/google-business-profile/reviews/sync", fullAdminAuth, async (_req, res): Promise<void> => {
  try {
    res.json(await syncGoogleBusinessProfileReviews());
  } catch (error) {
    res.status(502).json({ error: error instanceof Error ? error.message : "No se pudieron sincronizar las reseñas de Google." });
  }
});

router.patch("/google-business-profile/reviews/:id", fullAdminAuth, async (req, res): Promise<void> => {
  const id = Number(req.params.id);
  const moderationStatus = req.body?.moderationStatus;
  if (!Number.isInteger(id) || id <= 0 || !["pending", "approved", "hidden"].includes(moderationStatus)) {
    res.status(400).json({ error: "Estado de moderación no válido." });
    return;
  }
  const review = await moderateGoogleBusinessReview(id, moderationStatus as "pending" | "approved" | "hidden");
  if (!review) {
    res.status(404).json({ error: "Reseña de Google no encontrada." });
    return;
  }
  res.json(review);
});

router.get("/google-business-profile/reviews/public", async (_req, res): Promise<void> => {
  const reviews = await listGoogleBusinessReviews("approved");
  res.json({
    reviews: reviews.map((review) => ({
      id: review.id,
      customerName: review.reviewerName || "Google customer",
      rating: review.starRating,
      reviewText: review.comment,
      source: "google",
      reviewUpdatedAt: review.reviewUpdatedAt,
    })),
  });
});

router.patch("/google-business-profile/settings", fullAdminAuth, async (req, res): Promise<void> => {
  const accountName = req.body?.accountName;
  const locationName = req.body?.locationName;
  const autoPublish = req.body?.autoPublish;
  if (accountName !== undefined && accountName !== null && typeof accountName !== "string") {
    res.status(400).json({ error: "La cuenta de Google Business Profile no es válida." });
    return;
  }
  if (locationName !== undefined && locationName !== null && typeof locationName !== "string") {
    res.status(400).json({ error: "La ubicación de Google Business Profile no es válida." });
    return;
  }
  if (autoPublish !== undefined && typeof autoPublish !== "boolean") {
    res.status(400).json({ error: "El estado de publicación automática no es válido." });
    return;
  }
  try {
    const status = await saveGoogleBusinessProfileSettings({ accountName, locationName, autoPublish });
    if (autoPublish === true) {
      void syncPublishedMapProjects().catch((error) => {
        logger.warn({ err: error }, "Google Business Profile initial synchronization failed");
      });
    }
    res.json(status);
  } catch (error) {
    res.status(400).json({ error: error instanceof Error ? error.message : "No se pudo guardar la configuración de Google Business Profile." });
  }
});

router.get("/google-business-profile/posts", fullAdminAuth, async (req, res): Promise<void> => {
  const rawLimit = typeof req.query.limit === "string" ? Number(req.query.limit) : 50;
  res.json({ posts: await listGoogleBusinessPosts(Number.isFinite(rawLimit) ? rawLimit : 50) });
});

router.get("/google-business-profile/posts/public", async (req, res): Promise<void> => {
  const rawLimit = typeof req.query.limit === "string" ? Number(req.query.limit) : 20;
  const posts = await listGoogleBusinessPosts(Number.isFinite(rawLimit) ? rawLimit : 20);
  res.json({
    posts: posts
      .filter((post) => post.status === "published")
      .map((post) => ({
        id: post.id,
        projectId: post.projectId,
        projectTitle: post.projectTitle,
        publishedAt: post.publishedAt,
        status: post.status,
      })),
  });
});

router.post("/google-business-profile/sync", fullAdminAuth, async (_req, res): Promise<void> => {
  const status = await getGoogleBusinessProfileStatus();
  if (!status.connected) {
    res.status(400).json({ error: "Conecta Google Business Profile antes de sincronizar." });
    return;
  }
  if (!status.accountName || !status.locationName) {
    res.status(400).json({ error: "Google está conectado, pero falta seleccionar y guardar la cuenta y la ubicación de la ficha en Configuración de APIs." });
    return;
  }
  const result = await syncPublishedMapProjects();
  const pendingResult = await syncPendingGoogleBusinessPosts();
  res.json({
    attempted: result.attempted + pendingResult.attempted,
    published: result.published + pendingResult.published,
    failed: result.failed + pendingResult.failed,
  });
});

router.post("/google-business-profile/projects/:projectId/publish", fullAdminAuth, async (req, res): Promise<void> => {
  const projectId = Number(req.params.projectId);
  if (!Number.isInteger(projectId) || projectId <= 0) {
    res.status(400).json({ error: "Project ID is not valid." });
    return;
  }
  const [project] = await db.select().from(portfolioTable).where(eq(portfolioTable.id, projectId));
  if (!project) {
    res.status(404).json({ error: "Portfolio project not found." });
    return;
  }
  if (project.installationStatus !== "completed" || !project.mapPublished) {
    res.status(400).json({ error: "Guarda el trabajo como completado y publicado en el mapa antes de enviarlo a Google Business Profile." });
    return;
  }
  try {
    const profileStatus = await getGoogleBusinessProfileStatus();
    if (!profileStatus.connected) {
      res.status(400).json({ error: "Conecta Google Business Profile antes de publicar este trabajo." });
      return;
    }
    if (!profileStatus.accountName || !profileStatus.locationName) {
      res.status(400).json({ error: "Google está conectado, pero falta seleccionar y guardar la cuenta y la ubicación de la ficha en Configuración de APIs." });
      return;
    }
    const published = await publishPortfolioProjectToGoogleBusinessProfile(project, { force: true });
    if (!published) {
      res.status(400).json({ error: "Selecciona una cuenta y ubicación de Google Business Profile antes de publicar." });
      return;
    }
    res.json({ ok: true });
  } catch (error) {
    res.status(502).json({ error: error instanceof Error ? error.message : "Google Business Profile rejected the post." });
  }
});

router.post("/google-business-profile/posts/:id/retry", fullAdminAuth, async (req, res): Promise<void> => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: "Post ID is not valid." });
    return;
  }
  const [post] = await db.select().from(googleBusinessPostsTable).where(eq(googleBusinessPostsTable.id, id));
  if (!post) {
    res.status(404).json({ error: "Google Business Profile post not found." });
    return;
  }
  const [project] = await db.select().from(portfolioTable).where(eq(portfolioTable.id, post.projectId));
  if (!project) {
    res.status(404).json({ error: "Portfolio project not found." });
    return;
  }
  try {
    await publishPortfolioProjectToGoogleBusinessProfile(project, { force: true });
    res.json({ ok: true });
  } catch (error) {
    res.status(502).json({ error: error instanceof Error ? error.message : "Google Business Profile rejected the post." });
  }
});

export default router;