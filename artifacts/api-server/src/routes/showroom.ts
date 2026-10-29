import { Router, type IRouter } from "express";
import { eq, sql } from "drizzle-orm";
import { db, systemSettingsTable } from "@workspace/db";
import { z } from "zod";
import { randomUUID } from "node:crypto";
import { adminAuth, fullAdminAuth } from "../middleware/adminAuth";
import { showroomCatalog } from "../lib/showroomCatalog";
import { inferShowroomPinSubcategory } from "../lib/showroomPinSubcategory";
import { SHOWROOM_V5_SCENES } from "../lib/showroomV5Scenes";
import { FamilyAnimationSchema, animationPublicationErrors, reviseFamilyAnimations } from "@workspace/showroom-animations";

const router: IRouter = Router();
const SETTING_KEY = "virtual_showroom_state";

const HotspotSchema = z.object({
  id: z.string().min(1).max(80),
  label: z.string().min(1).max(120),
  labelI18n: z.object({ en: z.string().max(120), es: z.string().max(120) }).optional(),
  category: z.string().min(1).max(80),
  subcategory: z.string().trim().min(1).max(80).optional(),
  styleFilter: z.enum(["all", "modern", "ornamental", "ranch"]).default("all"),
  productIds: z.array(z.number().int().refine((id) => id !== 0)).max(100).default([]),
  x: z.number().min(0).max(100),
  y: z.number().min(0).max(100),
  visible: z.boolean().default(true),
});
const SceneSchema = z.object({
  id: z.string().min(1).max(80),
  title: z.string().min(1).max(120),
  nameI18n: z.object({ en: z.string().max(120), es: z.string().max(120) }).optional(),
  titleI18n: z.object({ en: z.string().min(1).max(120), es: z.string().max(120) }).optional(),
  descriptionI18n: z.object({ en: z.string().max(500), es: z.string().max(500) }).optional(),
  anchor: z.string().max(80).regex(/^[a-z0-9-]*$/).optional(),
  primaryCategory: z.string().min(1).max(80).optional(),
  mobileFocus: z.object({ x: z.number().min(0).max(100), y: z.number().min(0).max(100) }).default({ x: 50, y: 50 }),
  imageUrl: z.string().min(1).max(2048).refine((value) =>
    (value.startsWith("/") && !value.startsWith("//")) || /^https?:\/\//i.test(value),
  "Use a public image URL or a site image path"),
  hotspots: z.array(HotspotSchema).max(100).default([]),
});
const ProductPresentationSchema = z.object({
  productId: z.number().int().refine((id) => id !== 0),
  subcategory: z.string().trim().min(1).max(80).optional(),
  nameI18n: z.object({ en: z.string().max(160), es: z.string().max(160) }).optional(),
  descriptionI18n: z.object({ en: z.string().max(1000), es: z.string().max(1000) }).optional(),
  style: z.enum(["modern", "ornamental", "ranch"]).optional(),
  format: z.enum(["simple", "double-leaf", "panel", "luminaire", "staircase"]).optional(),
  source: z.enum(["supplied", "reference", "concept"]).optional(),
  imageUrls: z.array(z.string().max(2048).refine((value) =>
    (value.startsWith("/") && !value.startsWith("//")) || /^https?:\/\//i.test(value),
  "Use a public image URL or a site image path")).max(20).optional(),
}).strict();
const PilotStepSchema = z.object({
  id: z.enum(["frame", "pickets", "rings", "hardware"]),
  title: z.string().trim().min(1).max(80),
  description: z.string().trim().max(240),
  cameraViewId: z.enum(["front", "side", "hinge"]),
});
const PilotSchema = z.object({
  schemaVersion: z.literal(1),
  revision: z.number().int().min(1),
  productId: z.number().int().negative(),
  generator: z.literal("spear-ring-gate-v1"),
  widthRatio: z.number().min(2.4).max(4.2),
  heightRatio: z.number().min(1.4).max(2.6),
  picketCount: z.number().int().min(4).max(12),
  explodeDistance: z.number().min(0.2).max(2),
  maxOpenDegrees: z.number().min(0).max(110),
  partLabels: z.object({
    frame: z.string().trim().min(1).max(60),
    pickets: z.string().trim().min(1).max(60),
    rings: z.string().trim().min(1).max(60),
    hardware: z.string().trim().min(1).max(60),
  }).optional(),
  partOffsets: z.object({
    frame: z.number().min(0).max(2),
    pickets: z.number().min(0).max(2),
    rings: z.number().min(0).max(2),
    hardware: z.number().min(0).max(2),
  }).optional(),
  steps: z.array(PilotStepSchema).min(1).max(4),
}).superRefine((pilot, context) => {
  if (new Set(pilot.steps.map((step) => step.id)).size !== pilot.steps.length) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ["steps"], message: "Steps must be unique" });
  }
});
const LocalizedTechnicalTextSchema = z.object({
  en: z.string().trim().max(200).default(""),
  es: z.string().trim().max(200).default(""),
}).default({ en: "", es: "" });
const OptionalPositiveMeasureSchema = z.number().positive().max(100_000).nullable().default(null);
const ProductTechnicalDetailsSchema = z.object({
  productId: z.number().int().refine((id) => id !== 0),
  material: LocalizedTechnicalTextSchema,
  finish: LocalizedTechnicalTextSchema,
  profile: LocalizedTechnicalTextSchema,
  dimensions: z.object({
    width: OptionalPositiveMeasureSchema,
    height: OptionalPositiveMeasureSchema,
    depth: OptionalPositiveMeasureSchema,
    unit: z.enum(["in", "mm"]).default("in"),
    status: z.enum(["pending", "reference", "confirmed"]).default("pending"),
  }).default({ width: null, height: null, depth: null, unit: "in", status: "pending" }),
  thickness: OptionalPositiveMeasureSchema,
  thicknessUnit: z.enum(["in", "mm"]).default("mm"),
  patternReference: z.object({
    width: OptionalPositiveMeasureSchema,
    height: OptionalPositiveMeasureSchema,
    unit: z.enum(["in", "mm"]).default("in"),
  }).optional(),
}).strict();
const DoorSlotSchema = z.object({
  x: z.number().min(0).max(1),
  y: z.number().min(0).max(1),
  width: z.number().gt(0).max(1),
  height: z.number().gt(0).max(1),
}).superRefine((slot, context) => {
  if (slot.x + slot.width > 1) context.addIssue({ code: z.ZodIssueCode.custom, path: ["width"], message: "The door preview must remain inside the room image." });
  if (slot.y + slot.height > 1) context.addIssue({ code: z.ZodIssueCode.custom, path: ["height"], message: "The door preview must remain inside the room image." });
});
const DEFAULT_DOOR_SLOT = { x: 0.362, y: 0.35, width: 0.09, height: 0.252 };
const ConfigSchema = z.object({
  title: z.string().min(1).max(160),
  description: z.string().max(1000).default(""),
  defaultLocale: z.enum(["en", "es"]).default("en"),
  doorSlot: DoorSlotSchema.default(DEFAULT_DOOR_SLOT),
  defaultDoorProductId: z.number().int().refine((id) => id !== 0).nullable().default(null),
  scenes: z.array(SceneSchema).min(1).max(30),
  interactivePilot: PilotSchema.optional(),
  familyAnimations: z.array(FamilyAnimationSchema).max(80).optional(),
  productTechnicalDetails: z.array(ProductTechnicalDetailsSchema).max(400).optional(),
  productPresentations: z.array(ProductPresentationSchema).max(1000).default([]),
}).superRefine((config, context) => {
  const animationIds = (config.familyAnimations ?? []).map((animation) => animation.id);
  const bindings = (config.familyAnimations ?? []).flatMap((animation) => animation.productId === null ? [] : [animation.productId]);
  if (new Set(animationIds).size !== animationIds.length || new Set(bindings).size !== bindings.length) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ["familyAnimations"], message: "Use unique animation IDs and one animation per catalog design." });
  }
  if (new Set(config.scenes.map((scene) => scene.id)).size !== config.scenes.length) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ["scenes"], message: "Scene IDs must be unique" });
  }
  const presentationProductIds = config.productPresentations.map((presentation) => presentation.productId);
  if (new Set(presentationProductIds).size !== presentationProductIds.length) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ["productPresentations"], message: "A catalog product can only have one showroom presentation." });
  }
  const technicalProductIds = (config.productTechnicalDetails ?? []).map((details) => details.productId);
  if (new Set(technicalProductIds).size !== technicalProductIds.length) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ["productTechnicalDetails"], message: "Technical details must be unique per product." });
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
  description: "Explore our custom gates, doors, railings, fencing, stairs, and lighting.",
  defaultLocale: "en",
  scenes: SHOWROOM_V5_SCENES.map((scene) => ({
    ...scene,
    mobileFocus: { x: 50, y: 50 },
    hotspots: scene.hotspots.map((hotspot) => ({ ...hotspot, styleFilter: "all" as const })),
  })),
  doorSlot: DEFAULT_DOOR_SLOT,
  defaultDoorProductId: null,
  productPresentations: [],
  interactivePilot: {
    schemaVersion: 1, revision: 1, productId: -12, generator: "spear-ring-gate-v1",
    widthRatio: 3.2, heightRatio: 2, picketCount: 7, explodeDistance: 0.9, maxOpenDegrees: 85,
    partLabels: { frame: "Frame", pickets: "Pickets", rings: "Ornament", hardware: "Hinges" },
    partOffsets: { frame: 0.3, pickets: 0.8, rings: 1.2, hardware: 1.6 },
    steps: [
      { id: "frame", title: "Frame", description: "Visual outline of the swing-gate frame.", cameraViewId: "front" },
      { id: "pickets", title: "Pickets", description: "Illustrative picket layout; dimensions require review.", cameraViewId: "front" },
      { id: "rings", title: "Ornament", description: "Ring motif shown as a visual representation.", cameraViewId: "side" },
      { id: "hardware", title: "Hinges", description: "Conceptual pivot; confirm actual hinge placement before fabrication.", cameraViewId: "hinge" },
    ],
  },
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
  const presentations = new Map((config.productPresentations ?? []).map((item) => [item.productId, item]));
  const normalized = (value: string) => value.trim().toLowerCase();
  const matchesCategory = (product: typeof activeProducts[number], category: string) => {
    const productCategory = normalized(product.category);
    const targetCategory = normalized(category);
    return productCategory === targetCategory
      || (targetCategory === "doors" && ["iron doors", "entry doors"].includes(productCategory));
  };
  const matchesSubcategory = (product: typeof activeProducts[number], subcategory?: string) =>
    !subcategory || normalized(presentations.get(product.id)?.subcategory ?? "") === normalized(subcategory);
  const categories = new Set(["doors", "iron doors", "gates", "railings", "lighting", "fencing", ...activeProducts.map((product) => product.category.trim().toLowerCase())]);
  const points = config.scenes.flatMap((scene) => scene.hotspots
    .filter((point) => point.visible)
    .map((point) => ({ scene, point })));
  const errors: string[] = [];
  if (config.defaultDoorProductId !== null && !activeProducts.some((product) =>
    product.id === config.defaultDoorProductId && product.category.trim().toLowerCase().includes("door"))) {
    errors.push("The default showroom door must be an active product from the Doors catalog.");
  }
  if (!points.length) errors.push("Add at least one visible point before publishing.");
  if (config.interactivePilot && !activeProducts.some((product) =>
    product.id === config.interactivePilot?.productId && product.sourceType === "gate" && product.slug === "spear-ring-arched-driveway-gate")) {
    errors.push("The spear-and-ring pilot must reference the compatible active spear-and-ring gate.");
  }
  errors.push(...animationPublicationErrors(config.familyAnimations ?? [], activeProducts));
  for (const presentation of config.productPresentations ?? []) {
    if (!ids.has(presentation.productId)) errors.push(`Showroom presentation ${presentation.productId}: the catalog product is not active.`);
  }
  for (const { scene, point } of points) {
    const subcategory = inferShowroomPinSubcategory(scene, point);
    if (point.productIds.length) {
      if (point.productIds.some((id) => !ids.has(id))) errors.push(`${point.label}: one or more linked products are not active.`);
    } else if (!categories.has(point.category.trim().toLowerCase())) {
      errors.push(`${point.label}: the linked category has no active products.`);
    }
    if (subcategory) {
      const categoryProducts = activeProducts.filter((product) => matchesCategory(product, point.category));
      const matchingProducts = activeProducts.filter((product) =>
        (!point.productIds.length || point.productIds.includes(product.id))
        && matchesCategory(product, point.category)
        && matchesSubcategory(product, subcategory),
      );
      if (categoryProducts.length > 0 && !matchingProducts.length) {
        errors.push(`${point.label}: no active products are assigned to the ${subcategory} subcategory in ${point.category}.`);
      }
    }
    if (point.styleFilter && point.styleFilter !== "all") {
      const linkedProducts = point.productIds.length
        ? activeProducts.filter((product) =>
            point.productIds.includes(product.id)
            && (!subcategory || (matchesCategory(product, point.category) && matchesSubcategory(product, subcategory))),
          )
        : activeProducts.filter((product) => {
            return matchesCategory(product, point.category) && matchesSubcategory(product, subcategory);
          });
      const hasMatchingStyle = linkedProducts.some((product) =>
        (presentations.get(product.id)?.style || product.style || "").trim().toLowerCase() === point.styleFilter,
      );
      if (!hasMatchingStyle) errors.push(`${point.label}: no active linked product is assigned the ${point.styleFilter} style.`);
    }
  }
  for (const scene of config.scenes) {
    if (scene.primaryCategory && !categories.has(scene.primaryCategory.trim().toLowerCase())) {
      errors.push(`${scene.title}: the primary collection has no active catalog products.`);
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
  res.json({
    ...state.published,
    scenes: state.published.scenes.map((scene) => ({
      ...scene,
      hotspots: scene.hotspots.map((point) => ({
        ...point,
        subcategory: inferShowroomPinSubcategory(scene, point) || undefined,
      })),
    })),
  });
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
    if (config.interactivePilot) {
      const revisions = [
        current.published?.interactivePilot?.revision ?? 0,
        ...current.versions.map((version) => version.config.interactivePilot?.revision ?? 0),
      ];
      config.interactivePilot.revision = Math.max(...revisions) + 1;
    }
    if (config.familyAnimations) {
      config.familyAnimations = reviseFamilyAnimations(config.familyAnimations, [
        current.published?.familyAnimations ?? [],
        ...current.versions.map((version) => version.config.familyAnimations ?? []),
      ]);
    }
    current.draft = structuredClone(config);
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
