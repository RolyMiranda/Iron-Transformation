import { Router, type IRouter } from "express";
import { randomBytes, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { adminAuth } from "../middleware/adminAuth";
import { logger } from "../lib/logger";
import {
  getGoogleBusinessProfileConfig,
  getGoogleBusinessProfileOAuthClient,
  getGoogleBusinessProfileRedirectUri,
  getGoogleBusinessProfileScope,
  getGoogleBusinessProfileStateCookieName,
  getGoogleBusinessProfileStatus,
  getGoogleBusinessProfilePublication,
  listGoogleBusinessProfileLocations,
  publishPortfolioProjectToGoogle,
  saveGoogleBusinessProfileSelection,
  storeGoogleBusinessProfileTokens,
} from "../lib/googleBusinessProfile";
import { db, portfolioTable } from "@workspace/db";
import { eq } from "drizzle-orm";

const router: IRouter = Router();
const selectionBody = z.object({
  accountName: z.string().trim().min(1).max(300),
  locationName: z.string().trim().min(1).max(300),
  autoPublish: z.boolean(),
});

const oauthCookieOptions = {
  signed: true,
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  maxAge: 10 * 60 * 1000,
};

function safeRedirect(path: string, query?: string) {
  const base = process.env.PUBLIC_SITE_URL?.replace(/\/$/, "") || "";
  return `${base}${path}${query ? `?${query}` : ""}`;
}

router.get("/google-business-profile/status", adminAuth, async (_req, res): Promise<void> => {
  res.json(await getGoogleBusinessProfileStatus());
});

router.get("/google-business-profile/oauth/start", adminAuth, async (req, res): Promise<void> => {
  const config = getGoogleBusinessProfileConfig();
  if (!config.configured) {
    res.status(409).json({
      error: "Google Business Profile OAuth is not configured. Add GOOGLE_BUSINESS_PROFILE_CLIENT_ID and GOOGLE_BUSINESS_PROFILE_CLIENT_SECRET in Secrets.",
    });
    return;
  }

  const state = randomBytes(32).toString("hex");
  const redirectUri = getGoogleBusinessProfileRedirectUri(req);
  const client = getGoogleBusinessProfileOAuthClient(redirectUri);
  res.cookie(getGoogleBusinessProfileStateCookieName(), state, oauthCookieOptions);
  res.redirect(client.generateAuthUrl({
    access_type: "offline",
    prompt: "consent",
    scope: [getGoogleBusinessProfileScope()],
    state,
  }));
});

router.get("/google-business-profile/oauth/callback", async (req, res): Promise<void> => {
  const state = typeof req.query.state === "string" ? req.query.state : "";
  const expectedState = req.signedCookies?.[getGoogleBusinessProfileStateCookieName()];
  res.clearCookie(getGoogleBusinessProfileStateCookieName(), oauthCookieOptions);

  if (!state || typeof expectedState !== "string") {
    res.redirect(safeRedirect("/admin/connections", "googleBusinessProfile=state_error"));
    return;
  }
  const stateBuffer = Buffer.from(state);
  const expectedBuffer = Buffer.from(expectedState);
  if (stateBuffer.length !== expectedBuffer.length || !timingSafeEqual(stateBuffer, expectedBuffer)) {
    res.redirect(safeRedirect("/admin/connections", "googleBusinessProfile=state_error"));
    return;
  }

  const code = typeof req.query.code === "string" ? req.query.code : "";
  if (!code) {
    res.redirect(safeRedirect("/admin/connections", "googleBusinessProfile=cancelled"));
    return;
  }

  try {
    const redirectUri = getGoogleBusinessProfileRedirectUri(req);
    const client = getGoogleBusinessProfileOAuthClient(redirectUri);
    const { tokens } = await client.getToken(code);
    if (!tokens.refresh_token) {
      throw new Error("Google did not return a refresh token. Revoke the existing authorization and try again.");
    }
    await storeGoogleBusinessProfileTokens(tokens.refresh_token, tokens.access_token ?? undefined, tokens.expiry_date ?? undefined);
    res.redirect(safeRedirect("/admin/connections", "googleBusinessProfile=connected"));
  } catch (error) {
    logger.error({ err: error }, "Google Business Profile OAuth callback failed");
    res.redirect(safeRedirect("/admin/connections", "googleBusinessProfile=error"));
  }
});

router.get("/google-business-profile/locations", adminAuth, async (_req, res): Promise<void> => {
  try {
    res.json(await listGoogleBusinessProfileLocations());
  } catch (error) {
    res.status(502).json({ error: error instanceof Error ? error.message : "Could not load Google Business Profile locations." });
  }
});

router.post("/google-business-profile/selection", adminAuth, async (req, res): Promise<void> => {
  const parsed = selectionBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const locations = await listGoogleBusinessProfileLocations();
  const selected = locations.find((location) =>
    location.accountName === parsed.data.accountName && location.locationName === parsed.data.locationName,
  );
  if (!selected) {
    res.status(400).json({ error: "Select a Google Business Profile location returned by Google." });
    return;
  }
  await saveGoogleBusinessProfileSelection(parsed.data.accountName, parsed.data.locationName, parsed.data.autoPublish);
  res.json(await getGoogleBusinessProfileStatus());
});

router.post("/google-business-profile/publish/:id", adminAuth, async (req, res): Promise<void> => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: "Invalid portfolio project id." });
    return;
  }
  const [project] = await db.select().from(portfolioTable).where(eq(portfolioTable.id, id)).limit(1);
  if (!project) {
    res.status(404).json({ error: "Portfolio project not found." });
    return;
  }
  if (project.installationStatus !== "completed") {
    res.status(400).json({ error: "Only completed installations can be published to Google Business Profile." });
    return;
  }
  try {
    res.json(await publishPortfolioProjectToGoogle(project));
  } catch (error) {
    res.status(502).json({ error: error instanceof Error ? error.message : "Google Business Profile publication failed." });
  }
});

router.get("/google-business-profile/publication/:id", adminAuth, async (req, res): Promise<void> => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: "Invalid portfolio project id." });
    return;
  }
  res.json(await getGoogleBusinessProfilePublication(id));
});

export default router;