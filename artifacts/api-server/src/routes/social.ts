import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, socialSettingsTable } from "@workspace/db";
import { adminAuth } from "../middleware/adminAuth";

const router: IRouter = Router();

const DEFAULTS = {
  id: null,
  siteUrl: null,
  facebookEnabled: false,
  instagramEnabled: false,
  youtubeEnabled: false,
  facebookUrl: null,
  instagramUrl: null,
  youtubeUrl: null,
  autoIncludeUrl: true,
  defaultHashtags: "#IronTransformation #TampaBay #CustomIronwork",
  defaultCaption: "",
  defaultCta: "See the full project",
  updatedAt: null,
};

function publicSettings(settings: typeof DEFAULTS | typeof socialSettingsTable.$inferSelect) {
  return {
    ...settings,
    // Connection state comes from the connector, never from user-editable
    // settings. These remain false until the account is authorized.
    facebookConnected: false,
    instagramConnected: false,
  };
}

function cleanUrl(value: unknown): string | null {
  if (typeof value !== "string" || !value.trim()) return null;
  try {
    const url = new URL(value.trim());
    return url.protocol === "http:" || url.protocol === "https:" ? url.toString() : null;
  } catch {
    return null;
  }
}

router.get("/social/public", async (_req, res): Promise<void> => {
  const [settings] = await db.select().from(socialSettingsTable);

  res.json({
    facebookUrl: settings?.facebookEnabled ? settings.facebookUrl ?? null : null,
    instagramUrl: settings?.instagramEnabled ? settings.instagramUrl ?? null : null,
    youtubeUrl: settings?.youtubeEnabled ? settings.youtubeUrl ?? null : null,
    autoIncludeUrl: settings?.autoIncludeUrl ?? DEFAULTS.autoIncludeUrl,
    defaultHashtags: settings?.defaultHashtags ?? DEFAULTS.defaultHashtags,
    defaultCaption: settings?.defaultCaption ?? DEFAULTS.defaultCaption,
    defaultCta: settings?.defaultCta ?? DEFAULTS.defaultCta,
  });
});

router.get("/social/settings", adminAuth, async (_req, res): Promise<void> => {
  const [settings] = await db.select().from(socialSettingsTable);
  res.json(publicSettings(settings ?? DEFAULTS));
});

router.patch("/social/settings", adminAuth, async (req, res): Promise<void> => {
  const body = req.body as Record<string, unknown>;
  const facebookUrl = cleanUrl(body.facebookUrl);
  const instagramUrl = cleanUrl(body.instagramUrl);
  const youtubeUrl = cleanUrl(body.youtubeUrl);
  if ((body.facebookUrl && !facebookUrl) || (body.instagramUrl && !instagramUrl) || (body.youtubeUrl && !youtubeUrl)) {
    res.status(400).json({ error: "Social URLs must be valid HTTP or HTTPS links" });
    return;
  }
  const values = {
    siteUrl: typeof body.siteUrl === "string" ? body.siteUrl.trim() || null : null,
    facebookEnabled: body.facebookEnabled === true,
    instagramEnabled: body.instagramEnabled === true,
    youtubeEnabled: body.youtubeEnabled === true,
    facebookUrl,
    instagramUrl,
    youtubeUrl,
    autoIncludeUrl: body.autoIncludeUrl !== false,
    defaultHashtags:
      typeof body.defaultHashtags === "string" ? body.defaultHashtags.trim() || null : null,
    defaultCaption:
      typeof body.defaultCaption === "string" ? body.defaultCaption.trim() || null : null,
    defaultCta:
      typeof body.defaultCta === "string" && body.defaultCta.trim()
        ? body.defaultCta.trim()
        : DEFAULTS.defaultCta,
  };

  const [existing] = await db.select().from(socialSettingsTable);
  const [saved] = existing
    ? await db
        .update(socialSettingsTable)
        .set(values)
        .where(eq(socialSettingsTable.id, existing.id))
        .returning()
    : await db.insert(socialSettingsTable).values(values).returning();

  res.json(publicSettings(saved));
});

/**
 * Explicit placeholder for the future connector OAuth handoff. Keeping this
 * route server-side means the UI will never need to handle access tokens.
 */
router.post("/social/connect/:network", adminAuth, async (req, res): Promise<void> => {
  const network = Array.isArray(req.params.network) ? req.params.network[0] : req.params.network;
  if (network !== "facebook" && network !== "instagram") {
    res.status(400).json({ error: "Unsupported social network" });
    return;
  }
  res.status(503).json({
    error: `${network} connection is not configured for this workspace yet`,
    code: "SOCIAL_CONNECTOR_NOT_CONFIGURED",
  });
});

export default router;