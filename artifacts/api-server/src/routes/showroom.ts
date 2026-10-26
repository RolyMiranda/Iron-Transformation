import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, systemSettingsTable } from "@workspace/db";
import { z } from "zod";
import { randomUUID } from "node:crypto";
import { fullAdminAuth } from "../middleware/adminAuth";

const router: IRouter = Router();
const SETTING_KEY = "virtual_showroom_state";

const HotspotSchema = z.object({
  id: z.string().min(1).max(80),
  label: z.string().min(1).max(120),
  category: z.string().min(1).max(80),
  productIds: z.array(z.number().int().positive()).max(100).default([]),
  x: z.number().min(0).max(100),
  y: z.number().min(0).max(100),
  visible: z.boolean().default(true),
});
const SceneSchema = z.object({
  id: z.string().min(1).max(80),
  title: z.string().min(1).max(120),
  imageUrl: z.string().min(1).max(2048),
  hotspots: z.array(HotspotSchema).max(100).default([]),
});
const ConfigSchema = z.object({
  title: z.string().min(1).max(160),
  description: z.string().max(1000).default(""),
  scenes: z.array(SceneSchema).min(1).max(30),
});
const StateSchema = z.object({
  enabled: z.boolean().default(false),
  draft: ConfigSchema,
  published: ConfigSchema.nullable().default(null),
  versions: z.array(z.object({
    id: z.string(),
    publishedAt: z.string(),
    config: ConfigSchema,
  })).max(30).default([]),
});
type State = z.infer<typeof StateSchema>;

const DEFAULT_CONFIG: State["draft"] = {
  title: "Virtual Showroom",
  description: "Explore our custom gates, doors, railings, and fences.",
  scenes: [{
    id: "entrance",
    title: "Entrance",
    imageUrl: "/images/showroom-entrance.png",
    hotspots: [
      { id: "doors", label: "Entry doors", category: "Iron Doors", productIds: [], x: 35, y: 34, visible: true },
      { id: "gates", label: "Gates", category: "Gates", productIds: [], x: 58, y: 37, visible: true },
      { id: "railings", label: "Window grilles", category: "Railings", productIds: [], x: 15, y: 36, visible: true },
    ],
  }],
};
const DEFAULT_STATE: State = {
  enabled: true,
  draft: DEFAULT_CONFIG,
  published: DEFAULT_CONFIG,
  versions: [],
};

async function readState(): Promise<State> {
  const [row] = await db.select({ value: systemSettingsTable.value })
    .from(systemSettingsTable).where(eq(systemSettingsTable.key, SETTING_KEY)).limit(1);
  if (!row?.value) return DEFAULT_STATE;
  try { return StateSchema.parse(JSON.parse(row.value)); } catch { return DEFAULT_STATE; }
}

async function writeState(state: State): Promise<void> {
  await db.insert(systemSettingsTable).values({
    key: SETTING_KEY,
    value: JSON.stringify(state),
    label: "Virtual showroom configuration and revisions",
    category: "content",
    isSecret: false,
  }).onConflictDoUpdate({
    target: systemSettingsTable.key,
    set: { value: JSON.stringify(state), updatedAt: new Date() },
  });
}

router.get("/showroom", async (_req, res): Promise<void> => {
  const state = await readState();
  if (!state.enabled || !state.published) {
    res.status(404).json({ error: "Showroom is not available" });
    return;
  }
  res.json(state.published);
});

router.get("/admin/showroom", fullAdminAuth, async (_req, res) => {
  res.json(await readState());
});

router.put("/admin/showroom", fullAdminAuth, async (req, res): Promise<void> => {
  const parsed = ConfigSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid showroom draft", details: parsed.error.flatten() });
    return;
  }
  const state = await readState();
  state.draft = parsed.data;
  await writeState(state);
  res.json(state);
});

router.post("/admin/showroom/publish", fullAdminAuth, async (_req, res) => {
  const state = await readState();
  const config = ConfigSchema.parse(state.draft);
  state.published = config;
  state.enabled = true;
  state.versions = [{ id: randomUUID(), publishedAt: new Date().toISOString(), config }, ...state.versions].slice(0, 30);
  await writeState(state);
  res.json(state);
});

router.post("/admin/showroom/restore", fullAdminAuth, async (req, res): Promise<void> => {
  const parsed = z.object({ versionId: z.string().uuid() }).safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid version" });
    return;
  }
  const state = await readState();
  const version = state.versions.find((item) => item.id === parsed.data.versionId);
  if (!version) {
    res.status(404).json({ error: "Showroom version not found" });
    return;
  }
  state.draft = version.config;
  state.published = version.config;
  state.enabled = true;
  state.versions = [{ id: randomUUID(), publishedAt: new Date().toISOString(), config: version.config }, ...state.versions].slice(0, 30);
  await writeState(state);
  res.json(state);
});

router.patch("/admin/showroom/status", fullAdminAuth, async (req, res): Promise<void> => {
  const parsed = z.object({ enabled: z.boolean() }).safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid showroom status" });
    return;
  }
  const state = await readState();
  state.enabled = parsed.data.enabled && Boolean(state.published);
  await writeState(state);
  res.json(state);
});

export default router;
