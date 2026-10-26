import { Router, type IRouter } from "express";
import { eq, sql } from "drizzle-orm";
import { db, systemSettingsTable } from "@workspace/db";
import { z } from "zod";
import { randomUUID } from "node:crypto";
import { adminAuth, fullAdminAuth } from "../middleware/adminAuth";
import { showroomCatalog } from "../lib/showroomCatalog";

const router: IRouter = Router();
const SETTING_KEY = "virtual_showroom_state";

const HotspotSchema = z.object({
  id: z.string().min(1).max(80),
  label: z.string().min(1).max(120),
  category: z.string().min(1).max(80),
  productIds: z.array(z.number().int().refine((id) => id !== 0)).max(100).default([]),
  x: z.number().min(0).max(100),
  y: z.number().min(0).max(100),
  visible: z.boolean().default(true),
});
const SceneSchema = z.object({
  id: z.string().min(1).max(80),
  title: z.string().min(1).max(120),
  imageUrl: z.string().min(1).max(2048).refine((value) =>
    (value.startsWith("/") && !value.startsWith("//")) || /^https?:\/\//i.test(value),
  "Use a public image URL or a site image path"),
  hotspots: z.array(HotspotSchema).max(100).default([]),
});
const ConfigSchema = z.object({
  title: z.string().min(1).max(160),
  description: z.string().max(1000).default(""),
  scenes: z.array(SceneSchema).min(1).max(30),
}).superRefine((config, context) => {
  if (new Set(config.scenes.map((scene) => scene.id)).size !== config.scenes.length) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ["scenes"], message: "Scene IDs must be unique" });
  }
  for (const [index, scene] of config.scenes.entries()) {
    if (new Set(scene.hotspots.map((point) => point.id)).size !== scene.hotspots.length) {
      context.addIssue({ code: z.ZodIssueCode.custom, path: ["scenes", index, "hotspots"], message: "Point IDs must be unique within each scene" });
    }
  }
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
    imageUrl: "/images/showroom-stair-railings.png",
    hotspots: [
      { id: "railings", label: "Railings", category: "Railings", productIds: [], x: 8, y: 43, visible: true },
      { id: "doors", label: "Doors", category: "Doors", productIds: [], x: 34, y: 48, visible: true },
      { id: "gates", label: "Gates", category: "Gates", productIds: [], x: 59, y: 44, visible: true },
      { id: "lighting", label: "Lighting", category: "Lighting", productIds: [], x: 86, y: 48, visible: true },
    ],
  }],
};
const DEFAULT_STATE: State = {
  enabled: true,
  draft: DEFAULT_CONFIG,
  published: DEFAULT_CONFIG,
  versions: [],
};

type StoreDb = Pick<typeof db, "select" | "insert">;
async function readState(client: StoreDb = db): Promise<State> {
  const [row] = await client.select({ value: systemSettingsTable.value })
    .from(systemSettingsTable).where(eq(systemSettingsTable.key, SETTING_KEY)).limit(1);
  if (!row?.value) return structuredClone(DEFAULT_STATE);
  return StateSchema.parse(JSON.parse(row.value));
}

async function writeState(state: State, client: StoreDb = db): Promise<void> {
  await client.insert(systemSettingsTable).values({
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

async function mutateState(change: (state: State) => void | Promise<void>): Promise<State> {
  return db.transaction(async (transaction) => {
    await transaction.execute(sql`SELECT pg_advisory_xact_lock(hashtext(${SETTING_KEY}))`);
    const state = await readState(transaction);
    await change(state);
    await writeState(state, transaction);
    return state;
  });
}

async function publicationErrors(config: State["draft"]): Promise<string[]> {
  const activeProducts = await showroomCatalog();
  const ids = new Set(activeProducts.map((product) => product.id));
  const categories = new Set(["doors", "iron doors", "gates", "railings", "lighting", ...activeProducts.map((product) => product.category.trim().toLowerCase())]);
  const points = config.scenes.flatMap((scene) => scene.hotspots.filter((point) => point.visible));
  const errors: string[] = [];
  if (!points.length) errors.push("Add at least one visible point before publishing.");
  for (const point of points) {
    if (point.productIds.length) {
      if (point.productIds.some((id) => !ids.has(id))) errors.push(`${point.label}: one or more linked products are not active.`);
    } else if (!categories.has(point.category.trim().toLowerCase())) {
      errors.push(`${point.label}: the linked category has no active products.`);
    }
  }
  return errors;
}

router.get("/showroom/products", async (_req, res): Promise<void> => {
  res.setHeader("Cache-Control", "no-store");
  res.json(await showroomCatalog());
});

router.get("/showroom", async (_req, res): Promise<void> => {
  res.setHeader("Cache-Control", "no-store");
  const state = await readState();
  if (!state.enabled || !state.published) {
    res.status(404).json({ error: "Showroom is not available" });
    return;
  }
  res.json(state.published);
});

router.get("/admin/showroom", adminAuth, async (_req, res) => {
  res.setHeader("Cache-Control", "private, no-store");
  res.json(await readState());
});

router.put("/admin/showroom", adminAuth, async (req, res): Promise<void> => {
  const parsed = ConfigSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid showroom draft", details: parsed.error.flatten() });
    return;
  }
  const state = await mutateState((current) => { current.draft = parsed.data; });
  res.json(state);
});

router.post("/admin/showroom/publish", fullAdminAuth, async (_req, res) => {
  let errors: string[] = [];
  const state = await mutateState(async (current) => {
    const config = ConfigSchema.parse(current.draft);
    errors = await publicationErrors(config);
    if (errors.length) return;
    if (!current.versions.length && current.published) {
      current.versions.push({ id: randomUUID(), publishedAt: new Date().toISOString(), config: current.published });
    }
    current.published = structuredClone(config);
    current.enabled = true;
    current.versions = [{ id: randomUUID(), publishedAt: new Date().toISOString(), config }, ...current.versions].slice(0, 30);
  });
  if (errors.length) { res.status(422).json({ error: errors.join(" "), details: errors }); return; }
  res.json(state);
});

router.post("/admin/showroom/restore", fullAdminAuth, async (req, res): Promise<void> => {
  const parsed = z.object({ versionId: z.string().uuid() }).safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid version" });
    return;
  }
  const existing = await readState();
  const version = existing.versions.find((item) => item.id === parsed.data.versionId);
  if (!version) {
    res.status(404).json({ error: "Showroom version not found" });
    return;
  }
  const state = await mutateState((current) => {
    current.draft = structuredClone(version.config);
    current.published = structuredClone(version.config);
    current.enabled = true;
    current.versions = [{ id: randomUUID(), publishedAt: new Date().toISOString(), config: version.config }, ...current.versions].slice(0, 30);
  });
  res.json(state);
});

router.patch("/admin/showroom/status", fullAdminAuth, async (req, res): Promise<void> => {
  const parsed = z.object({ enabled: z.boolean() }).safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid showroom status" });
    return;
  }
  const state = await mutateState((current) => { current.enabled = parsed.data.enabled && Boolean(current.published); });
  res.json(state);
});

export default router;
