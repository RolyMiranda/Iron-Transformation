import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, systemSettingsTable } from "@workspace/db";
import { masterAdminAuth } from "../middleware/adminAuth";
import { z } from "zod";

const router: IRouter = Router();

const MAINTENANCE_ENABLED_KEY = "maintenance_enabled";
const MAINTENANCE_MESSAGE_KEY = "maintenance_message";
const DEFAULT_MAINTENANCE_MESSAGE =
  "We are making a few improvements to the site. We will be back shortly. Thank you for your patience.";

async function getSetting(key: string): Promise<string | null> {
  const [row] = await db
    .select({ value: systemSettingsTable.value })
    .from(systemSettingsTable)
    .where(eq(systemSettingsTable.key, key));
  return row?.value ?? null;
}

async function saveSetting(key: string, value: string, label: string): Promise<void> {
  const [existing] = await db
    .select({ id: systemSettingsTable.id })
    .from(systemSettingsTable)
    .where(eq(systemSettingsTable.key, key));

  if (existing) {
    await db
      .update(systemSettingsTable)
      .set({ value, updatedAt: new Date() })
      .where(eq(systemSettingsTable.key, key));
    return;
  }

  await db.insert(systemSettingsTable).values({
    key,
    value,
    label,
    category: "maintenance",
    isSecret: false,
  });
}

async function getMaintenanceSettings() {
  const [enabled, message] = await Promise.all([
    getSetting(MAINTENANCE_ENABLED_KEY),
    getSetting(MAINTENANCE_MESSAGE_KEY),
  ]);

  return {
    enabled: enabled === "true",
    message: message?.trim() || DEFAULT_MAINTENANCE_MESSAGE,
  };
}

// Public on purpose: the web app needs to know whether to show the maintenance
// screen before rendering public pages. It does not expose any secret settings.
router.get("/maintenance/status", async (_req, res): Promise<void> => {
  try {
    res.json(await getMaintenanceSettings());
  } catch {
    // A database read failure must not hide the public site. The admin can see
    // the error in server logs and retry from the maintenance page.
    res.status(503).json({ error: "Maintenance status is temporarily unavailable." });
  }
});

router.get("/maintenance/settings", masterAdminAuth, async (_req, res): Promise<void> => {
  res.json(await getMaintenanceSettings());
});

router.patch("/maintenance/settings", masterAdminAuth, async (req, res): Promise<void> => {
  const parsed = z.object({
    enabled: z.boolean(),
    message: z.string().trim().min(1).max(1000),
  }).safeParse(req.body);

  if (!parsed.success) {
    res.status(400).json({ error: "Provide a clear maintenance message and a valid enabled value." });
    return;
  }

  await saveSetting(
    MAINTENANCE_ENABLED_KEY,
    String(parsed.data.enabled),
    "Enable public maintenance mode",
  );
  await saveSetting(
    MAINTENANCE_MESSAGE_KEY,
    parsed.data.message,
    "Public maintenance message",
  );

  res.json(await getMaintenanceSettings());
});

export default router;