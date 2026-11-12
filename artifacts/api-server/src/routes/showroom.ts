import { Router, type IRouter } from "express";
import { eq, isNotNull, sql } from "drizzle-orm";
import { db, portfolioTable, systemSettingsTable, doorModelsTable, gateCatalogTable, stairRailingCatalogTable, fenceCatalogTable, productsTable } from "@workspace/db";
import { z } from "zod";
import { randomUUID } from "node:crypto";
import { adminAuth, fullAdminAuth } from "../middleware/adminAuth";
import { showroomCatalog } from "../lib/showroomCatalog";
import { removeShowroomProduct, showroomProductSource } from "../lib/removeShowroomProduct";
import { inferShowroomPinSubcategory } from "../lib/showroomPinSubcategory";
import { SHOWROOM_V5_SCENES } from "../lib/showroomV5Scenes";
import { FamilyAnimationSchema, animationPublicationErrors, reviseFamilyAnimations } from "@workspace/showroom-animations";
import {
  SHOWROOM_AUTO_PUBLISH_CONFIDENCE,
  appendUniqueShowroomPinProducts,
  showroomFormatMatchesPin,
  showroomStyleMatchesPinFilter,
} from "../lib/showroomImageAssignmentRules";
import {
  AnalyzeShowroomProductImageBody,
  AnalyzeShowroomProductImageResponse,
  AutoPublishShowroomImageAssignmentsBody,
  AutoPublishShowroomImageAssignmentsResponse,
  RemoveShowroomCatalogProductParams,
} from "@workspace/api-zod";
import { generateVisionTextWithFallback, VisionProviderUnavailableError } from "../lib/visionAnalysis";
import { showroomPortfolioAnalysisSchema } from "../lib/showroomPortfolioAnalysisSchema";
import { portfolioProjectToShowroomProduct, showroomPortfolioProductId, withShowroomPortfolioProducts, showroomProductReferenceErrors } from "../lib/showroomPortfolio";
import { buildPinCorrectionExamples } from "../lib/showroomPinLearning";
import { livePinRevision, LivePinConflict, LivePinValidationError, mergeLivePinChanges } from "../lib/showroomLivePins";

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
  pinIds: z.array(z.string().trim().min(1).max(201)).max(400).optional(),
  subcategory: z.string().trim().min(1).max(80).optional(),
  nameI18n: z.object({ en: z.string().max(160), es: z.string().max(160) }).optional(),
  descriptionI18n: z.object({ en: z.string().max(1000), es: z.string().max(1000) }).optional(),
  style: z.enum(["modern", "ornamental", "ranch"]).optional(),
  format: z.enum(["simple", "double-leaf", "panel", "luminaire", "staircase"]).optional(),
  source: z.enum(["supplied", "reference", "concept"]).optional(),
  imageViews: z.array(z.object({
    imageUrl: z.string().max(2048).refine((value) =>
      (value.startsWith("/") && !value.startsWith("//")) || /^https?:\/\//i.test(value),
    "Use a public image URL or a site image path"),
    type: z.enum(["product", "installed", "details", "assembly", "pattern", "unknown"]),
  }).strict()).max(40).optional(),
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
const AnalyzePortfolioWorkBody = z.object({
  imageData: z.string().min(1).max(7_000_000),
  mimeType: z.enum(["image/jpeg", "image/png", "image/webp"]),
  imageLabels: z.array(z.string().trim().min(1).max(160)).min(1).max(20),
  sceneId: z.string().trim().min(1).max(80).optional(),
  hotspotId: z.string().trim().min(1).max(80).optional(),
  collectionSlug: z.string().trim().max(80).optional(),
  proposedPinIds: z.array(z.string().trim().min(1).max(160)).max(40).optional().default([]),
  catalogModelName: z.string().trim().min(1).max(160).optional(),
}).superRefine((body, context) => {
  if (Boolean(body.sceneId) !== Boolean(body.hotspotId)) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["hotspotId"],
      message: "La sala y el pin deben enviarse juntos.",
    });
  }
});

const portfolioPinCategoryPatterns: Record<string, RegExp> = {
  gates: /\bgate|port[oó]n/,
  "iron-doors": /\bdoor|puerta/,
  fencing: /\bfenc|cerca|reja/,
  railings: /\brail|barandal/,
  lighting: /\blight|luz|luminaria|l[aá]mpara|iluminaci[oó]n/,
  stairs: /\bstair|escalera/,
  balcony: /\bbalcon|balc[oó]n/,
  ornaments: /\bornament|ornamento/,
};
const portfolioPinCategoryLabels: Record<string, string> = {
  gates: "gates",
  "iron-doors": "doors",
  fencing: "fencing",
  railings: "railings",
  lighting: "lighting",
  stairs: "stairs",
  balcony: "balconies",
  ornaments: "ornaments",
};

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
  const [catalog, projects] = await Promise.all([
    showroomCatalog(),
    db.select().from(portfolioTable).where(isNotNull(portfolioTable.showroomSceneId)),
  ]);
  const activeProducts = withShowroomPortfolioProducts(catalog, projects, config.scenes);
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
  errors.push(...animationPublicationErrors(config.familyAnimations ?? [], activeProducts));
  errors.push(...showroomProductReferenceErrors(config, activeProducts));
  for (const { scene, point } of points) {
    if (!point.productIds.length && !categories.has(point.category.trim().toLowerCase())) {
      errors.push(`${point.label}: the linked category has no active products.`);
    }
  }
  for (const scene of config.scenes) {
    if (scene.primaryCategory && !categories.has(scene.primaryCategory.trim().toLowerCase())) {
      errors.push(`${scene.title}: the primary collection has no active catalog products.`);
    }
  }
  return errors;
}

router.delete("/admin/showroom/products/:id", adminAuth, fullAdminAuth, async (req, res): Promise<void> => {
  const params = RemoveShowroomCatalogProductParams.safeParse(req.params);
  const source = params.success ? showroomProductSource(params.data.id) : null;
  if (!params.success || !source) {
    res.status(400).json({ error: "Identificador de trabajo inválido." });
    return;
  }
  const removed = await db.transaction(async (transaction) => {
    await transaction.execute(sql`SELECT pg_advisory_xact_lock(hashtext(${SETTING_KEY}))`);
    let rows: Array<{ id: number }>;
    if (source.type === "portfolio") {
      rows = await transaction.delete(portfolioTable).where(eq(portfolioTable.id, source.id)).returning({ id: portfolioTable.id });
    } else {
      // Retain originals for historical quotes/orders; remove them from every active catalog.
      const table = source.type === "door" ? doorModelsTable
        : source.type === "gate" ? gateCatalogTable
        : source.type === "stair-railing" ? stairRailingCatalogTable
        : source.type === "fence" ? fenceCatalogTable : productsTable;
      rows = await transaction.update(table).set({ isActive: false, updatedAt: new Date() })
        .where(eq(table.id, source.id)).returning({ id: table.id });
    }
    if (!rows.length) return false;
    const state = await readState(transaction);
    state.draft = removeShowroomProduct(state.draft, params.data.id);
    if (state.published) state.published = removeShowroomProduct(state.published, params.data.id);
    state.versions = state.versions.map((version) => ({
      ...version, config: removeShowroomProduct(version.config, params.data.id),
    }));
    await writeState(state, transaction);
    return true;
  });
  if (!removed) {
    res.status(404).json({ error: "El trabajo ya no existe." });
    return;
  }
  res.sendStatus(204);
});

router.get("/showroom/products", async (_req, res): Promise<void> => {
  res.setHeader("Cache-Control", "no-store");
  const [catalog, state, projects] = await Promise.all([
    showroomCatalog(),
    readState(),
    db.select().from(portfolioTable)
      .where(isNotNull(portfolioTable.showroomSceneId)),
  ]);
  const config = state.published ?? state.draft;
  const portfolioProducts = projects
    .map((project) => portfolioProjectToShowroomProduct(project, config.scenes))
    .filter((product): product is NonNullable<typeof product> => product !== null);
  // Keep upload order across sources; catalog IDs use different namespaces.
  const createdAtByPortfolioId = new Map(projects.map((project) => [project.id, project.createdAt]));
  const datedProducts = [
    ...catalog.map((product) => ({ product, createdAt: product.createdAt, sourceId: product.sourceId })),
    ...portfolioProducts.map((product) => ({
      product, createdAt: createdAtByPortfolioId.get(product.sourceId)!, sourceId: product.sourceId,
    })),
  ];
  datedProducts.sort((a, b) =>
    b.createdAt.getTime() - a.createdAt.getTime() || b.sourceId - a.sourceId,
  );
  res.json(datedProducts.map(({ product }) => product));
});

router.get("/showroom", async (_req, res): Promise<void> => {
  res.setHeader("Cache-Control", "no-store");
  const state = await readState();
  if (!state.enabled || !state.published) {
    res.status(404).json({ error: "Showroom is not available" });
    return;
  }
  const assignedProjects = await db.select({
    id: portfolioTable.id,
    sceneId: portfolioTable.showroomSceneId,
    hotspotId: portfolioTable.showroomHotspotId,
    pinIds: portfolioTable.showroomPinIds,
  }).from(portfolioTable).where(isNotNull(portfolioTable.showroomSceneId));
  const assignedProductIdsByPin = new Map<string, number[]>();
  for (const project of assignedProjects) {
    const pinIds = project.pinIds?.length
      ? project.pinIds
      : project.sceneId && project.hotspotId
        ? [`${project.sceneId}:${project.hotspotId}`]
        : [];
    for (const pinId of pinIds) {
      const ids = assignedProductIdsByPin.get(pinId) ?? [];
      ids.push(showroomPortfolioProductId(project.id));
      assignedProductIdsByPin.set(pinId, ids);
    }
  }
  res.json({
    ...state.published,
    scenes: state.published.scenes.map((scene) => ({
      ...scene,
      hotspots: scene.hotspots.map((point) => ({
        ...point,
        subcategory: inferShowroomPinSubcategory(scene, point) || undefined,
        productIds: [...new Set([
          ...point.productIds,
          ...(assignedProductIdsByPin.get(`${scene.id}:${point.id}`) ?? []),
        ])],
      })),
    })),
  });
});

router.get("/admin/showroom", adminAuth, async (_req, res) => {
  res.setHeader("Cache-Control", "private, no-store");
  res.json(await readState());
});

const LivePinsBody = z.object({
  revision: z.string().regex(/^[a-f0-9]{64}$/),
  scenes: z.array(z.object({
    id: z.string().min(1).max(80),
    hotspots: z.array(HotspotSchema).max(100),
  }).strict()).max(30),
  assignments: z.array(z.object({
    productId: z.number().int().refine((id) => id !== 0),
    pinIds: z.array(z.string().min(1).max(201)).max(400),
  }).strict()).max(1000),
}).strict();

router.get("/admin/showroom/pins-editor", adminAuth, fullAdminAuth, async (_req, res): Promise<void> => {
  res.setHeader("Cache-Control", "private, no-store");
  const state = await readState();
  if (!state.published) {
    res.status(404).json({ error: "Publica primero el showroom desde administración." });
    return;
  }
  res.json({ revision: livePinRevision(state), config: state.published });
});

router.post("/admin/showroom/pins-editor", adminAuth, fullAdminAuth, async (req, res): Promise<void> => {
  res.setHeader("Cache-Control", "private, no-store");
  const parsed = LivePinsBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Revisa los nombres, posiciones y asignaciones de los pines.", details: parsed.error.flatten() });
    return;
  }
  try {
    const state = await mutateState(async (current) => {
      if (!current.published || livePinRevision(current) !== parsed.data.revision) {
        throw new LivePinConflict("El showroom cambió en otra sesión. Recarga el editor antes de guardar.");
      }
      if (new Set(parsed.data.scenes.map((scene) => scene.id)).size !== parsed.data.scenes.length
        || new Set(parsed.data.assignments.map((item) => item.productId)).size !== parsed.data.assignments.length) {
        throw new LivePinValidationError("No se permiten salas ni trabajos duplicados.");
      }
      const published = ConfigSchema.parse(mergeLivePinChanges(current.published, current.published, parsed.data));
      const draft = ConfigSchema.parse(mergeLivePinChanges(current.published, current.draft, parsed.data, true));
      const pinIds = new Set(published.scenes.flatMap((scene) => scene.hotspots.map((pin) => `${scene.id}:${pin.id}`)));
      const draftPinIds = new Set(draft.scenes.flatMap((scene) => scene.hotspots.map((pin) => `${scene.id}:${pin.id}`)));
      for (const assignment of parsed.data.assignments) {
        if (assignment.pinIds.some((id) => !pinIds.has(id))) throw new LivePinValidationError("Uno de los pines asignados ya no existe.");
        if (assignment.pinIds.some((id) => !draftPinIds.has(id))) throw new LivePinConflict("Un pin asignado fue retirado en el borrador. Revisa administración.");
      }
      const [catalog, projects] = await Promise.all([
        showroomCatalog(),
        db.select().from(portfolioTable).where(isNotNull(portfolioTable.showroomSceneId)),
      ]);
      const activeIds = new Set(withShowroomPortfolioProducts(catalog, projects, published.scenes).map((item) => item.id));
      for (const assignment of parsed.data.assignments) {
        if (!activeIds.has(assignment.productId)) throw new LivePinValidationError("Un trabajo fue eliminado o está inactivo. Recarga el catálogo.");
      }
      for (const scene of parsed.data.scenes) {
        const original = current.published.scenes.find((item) => item.id === scene.id);
        for (const pin of scene.hotspots) {
          const oldIds = original?.hotspots.find((item) => item.id === pin.id)?.productIds ?? [];
          if (pin.productIds.some((id) => !oldIds.includes(id) && !activeIds.has(id))) {
            throw new LivePinValidationError("No se puede asignar un trabajo eliminado o inactivo.");
          }
        }
      }
      // Preserve existing draft-only content, status and settings. No general publish.
      if (livePinRevision(published) === livePinRevision(current.published)) return;
      const now = new Date().toISOString();
      if (!current.versions.length) {
        current.versions.push({ id: randomUUID(), publishedAt: now, config: structuredClone(current.published) });
      }
      current.published = published;
      current.draft = draft;
      current.versions = [{ id: randomUUID(), publishedAt: now, config: published }, ...current.versions].slice(0, 30);
    });
    res.json({ revision: livePinRevision(state), config: state.published });
  } catch (error) {
    if (error instanceof LivePinConflict) {
      res.status(409).json({ error: error.message });
      return;
    }
    if (error instanceof z.ZodError || error instanceof LivePinValidationError) {
      res.status(400).json({ error: error instanceof z.ZodError ? "La configuración de pines no es válida." : error.message });
      return;
    }
    throw error;
  }
});

router.post("/admin/showroom/analyze-portfolio-work", adminAuth, async (req, res): Promise<void> => {
  const body = AnalyzePortfolioWorkBody.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: body.error.message });
    return;
  }
  const encodedImage = body.data.imageData;
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(encodedImage) || encodedImage.length % 4 !== 0) {
    res.status(400).json({ error: "La imagen no está codificada correctamente." });
    return;
  }
  const imageBuffer = Buffer.from(encodedImage, "base64");
  if (!imageBuffer.length || imageBuffer.length > 5 * 1024 * 1024) {
    res.status(400).json({ error: "La lámina de imágenes supera el límite de 5 MB." });
    return;
  }
  const signatureMatches = body.data.mimeType === "image/jpeg"
    ? imageBuffer[0] === 0xff && imageBuffer[1] === 0xd8 && imageBuffer[2] === 0xff
    : body.data.mimeType === "image/png"
      ? imageBuffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
      : imageBuffer.toString("ascii", 0, 4) === "RIFF" && imageBuffer.toString("ascii", 8, 12) === "WEBP";
  if (!signatureMatches) {
    res.status(400).json({ error: "El formato de imagen no coincide con el archivo enviado." });
    return;
  }

  try {
    const [state, catalog] = await Promise.all([readState(), showroomCatalog()]);
    const config = state.published ?? state.draft;
    const normalize = (value: string) => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase();
    const categoryPattern = body.data.collectionSlug
      ? portfolioPinCategoryPatterns[body.data.collectionSlug]
      : undefined;
    const proposedPinIds = new Set(body.data.proposedPinIds);
    const allCandidates = config.scenes.flatMap((scene) => scene.hotspots.flatMap((hotspot) => {
      if (!hotspot.visible) return [];
      const subcategory = inferShowroomPinSubcategory(scene, hotspot);
      const id = `${scene.id}:${hotspot.id}`;
      if (!subcategory && !proposedPinIds.has(id)) return [];
      if (body.data.sceneId && body.data.hotspotId
        && (scene.id !== body.data.sceneId || hotspot.id !== body.data.hotspotId)) return [];
      const label = hotspot.labelI18n?.en || hotspot.label;
      return [{
        id,
        sceneId: scene.id,
        hotspotId: hotspot.id,
        roomName: scene.nameI18n?.en || scene.title,
        pinLabel: label,
        category: hotspot.category,
        subcategory: subcategory || label,
        styleFilter: hotspot.styleFilter ?? "all",
        visible: hotspot.visible,
      }];
    }));
    const categoryCandidates = categoryPattern
      ? allCandidates.filter((candidate) =>
        categoryPattern.test(normalize([candidate.category, candidate.subcategory, candidate.pinLabel, candidate.roomName].join(" "))),
      )
      : allCandidates;
    const candidates = [...new Map([
      ...categoryCandidates,
      ...allCandidates.filter((candidate) => proposedPinIds.has(candidate.id)),
    ].map((candidate) => [candidate.id, candidate])).values()];
    const candidateIds = candidates.map((candidate) => candidate.id);
    const learningExamples = buildPinCorrectionExamples(
      [...(state.draft.productPresentations ?? []), ...(state.published?.productPresentations ?? [])],
      catalog,
      candidates,
    );
    const pinCategories = body.data.collectionSlug
      ? (portfolioPinCategoryLabels[body.data.collectionSlug] ?? body.data.collectionSlug)
      : "not specified";
    const prompt = `Analyze every image of the same iron/metal project in the contact sheet. Create its bilingual portfolio entry and identify every existing showroom pin this same product genuinely belongs to.

${body.data.catalogModelName
    ? `Verified catalog identity: ${body.data.catalogModelName}. Preserve its code and name in both titles. These are catalog design images; do not claim they show a completed real installation.`
    : ""}
${body.data.collectionSlug
    ? `The selected public portfolio is ${pinCategories}; treat this as the primary product family. A ZIP may propose additional related pins in other categories; validate those proposals against the images rather than discarding them by category name alone.`
    : "No portfolio category was selected; infer the top-level category from the images and choose only a compatible pin."}

ZIP pin proposal IDs (hints, not automatic truth):
${JSON.stringify(body.data.proposedPinIds)}

Image filenames and order:
${JSON.stringify(body.data.imageLabels.map((label, index) => ({ index: index + 1, label })))}

Existing allowed showroom pins:
${JSON.stringify(candidates.map(({ id, roomName, pinLabel, category, subcategory, styleFilter }) => ({ id, roomName, pinLabel, category, subcategory, styleFilter })))}

Admin-corrected examples from existing catalog products (use as guidance, not as a substitute for the images):
${JSON.stringify(learningExamples)}

Pin-assignment rules:
- Use the images as primary evidence; filenames and catalog identity are supporting context only.
- Return every compatible pin as a separate pinAssignments entry. Assess confidence independently for each pin; a product may belong to more than one pin.
- Check the ZIP-proposed pin IDs against the photos. Keep every compatible proposal, reject mismatches, and add other clearly compatible pins when appropriate.
- Assign a pin only when the product clearly belongs to that exact visible subcategory and confidence is at least 0.70.
- Use only an ID from the allowed pin list. Never invent a room, pin, category, or subcategory.
- Respect the pin styleFilter. Never send a single-leaf gate to Single Gates if it is visibly double-leaf, or a double-leaf gate to Single Gates; apply the corresponding rule to Double Gates.
- Do not choose a pin merely because its name is similar. If the category, style, or single/double format is unclear, omit that pin instead of guessing.
- For each assignment return pinStyle as modern, ornamental, or ranch when clear; otherwise unknown. Return pinFormat as simple, double-leaf, panel, luminaire, or staircase when clear; otherwise unknown.
- Provide one brief Spanish pinReason for why the product matches the chosen pins or why no pins could be assigned.

Portfolio copy:
- titleEn and titleEs: concise, natural titles; no city, brand, measurements, or unsupported claims.
- descriptionEn and descriptionEs: appealing but factual descriptions of visible features; do not claim installation, sale, fabrication by us, or certified specifications without evidence.
- type: the visible project category/type.
- style: the visible visual style, such as Modern, Ornamental, Ranch, or Geometric; do not confuse it with material.
- material: name a material only when the images clearly show it; otherwise use exactly "Not visually confirmed".
- imageViews: one value per numbered image, in order; use product, installed, details, assembly, pattern, or unknown.

Do not invent city, dimensions, metal type, finish, hardware, or installation details. Return only JSON matching the schema.`;
    const schema = showroomPortfolioAnalysisSchema;
    const analysisSchema = z.object({
      titleEn: z.string().trim().min(1).max(160),
      titleEs: z.string().trim().min(1).max(160),
      descriptionEn: z.string().trim().min(1).max(2000),
      descriptionEs: z.string().trim().min(1).max(2000),
      type: z.string().trim().min(1).max(120),
      style: z.string().trim().min(1).max(120),
      material: z.string().trim().min(1).max(120),
      imageViews: z.array(z.enum(["product", "installed", "details", "assembly", "pattern", "unknown"])).max(20),
      pinAssignments: z.array(z.object({
        targetId: z.string(),
        pinStyle: z.preprocess((value) => value === "unknown" ? null : value, z.enum(["modern", "ornamental", "ranch"]).nullable()),
        pinFormat: z.preprocess((value) => value === "unknown" ? null : value, z.enum(["simple", "double-leaf", "panel", "luminaire", "staircase"]).nullable()),
        confidence: z.number().min(0).max(1),
      }).strict()).max(20),
      pinReason: z.string().trim().max(400),
    });
    const parseAnalysis = (responseText: string) => {
      const match = responseText.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
      try {
        const parsed = analysisSchema.safeParse(JSON.parse(match ? match[1] : responseText));
        if (!parsed.success) return parsed;
        const assignmentIds = parsed.data.pinAssignments.map((assignment) => assignment.targetId);
        if (assignmentIds.some((targetId) => !candidateIds.includes(targetId))
          || new Set(assignmentIds).size !== assignmentIds.length) return analysisSchema.safeParse(null);
        if (parsed.data.imageViews.length !== body.data.imageLabels.length) {
          return analysisSchema.safeParse(null);
        }
        return parsed;
      } catch {
        return analysisSchema.safeParse(null);
      }
    };
    const text = await generateVisionTextWithFallback(prompt, {
      imageData: encodedImage,
      mimeType: body.data.mimeType,
    }, schema, (responseText) => parseAnalysis(responseText).success);
    const parsed = parseAnalysis(text);
    if (!parsed.success) {
      req.log.warn({ errors: parsed.error.flatten() }, "Portfolio work image analysis returned invalid data");
      res.status(502).json({ error: "El analizador devolvió una ficha inválida. Inténtalo de nuevo." });
      return;
    }
    const suggestedAssignments = parsed.data.pinAssignments.flatMap((assignment) => {
      const pin = candidates.find((candidate) => candidate.id === assignment.targetId);
      if (!pin) return [];
      return [{
        targetId: pin.id,
        pinLabel: `${pin.roomName} · ${pin.pinLabel} — ${pin.subcategory}`,
        confidence: assignment.confidence,
        styleMatches: showroomStyleMatchesPinFilter(assignment.pinStyle, pin.styleFilter),
        formatMatches: showroomFormatMatchesPin(assignment.pinFormat, pin.subcategory),
      }];
    });
    const assignedPins = suggestedAssignments.filter((assignment) =>
      assignment.confidence >= SHOWROOM_AUTO_PUBLISH_CONFIDENCE
      && assignment.styleMatches
      && assignment.formatMatches,
    );
    const assignedPinCandidates = assignedPins.flatMap((assignment) => {
      const pin = candidates.find((candidate) => candidate.id === assignment.targetId);
      return pin ? [pin] : [];
    });
    const imageViews = body.data.imageLabels.map((_, index) => parsed.data.imageViews[index] ?? "unknown");
    res.json({
      candidateCount: candidates.length,
      titleEn: parsed.data.titleEn,
      titleEs: parsed.data.titleEs,
      descriptionEn: parsed.data.descriptionEn,
      descriptionEs: parsed.data.descriptionEs,
      type: assignedPinCandidates.length
        ? [...new Set(assignedPinCandidates.map((pin) => pin.category))].join(" / ")
        : parsed.data.type,
      style: parsed.data.style,
      material: parsed.data.material,
      imageViews,
      assignments: assignedPins.map(({ targetId, confidence }) => ({ targetId, confidence })),
      pinSuggestions: suggestedAssignments.map(({ targetId, confidence, pinLabel, styleMatches, formatMatches }) => ({
        targetId,
        pinLabel,
        confidence,
        eligible: confidence >= SHOWROOM_AUTO_PUBLISH_CONFIDENCE && styleMatches && formatMatches,
      })),
      pinReason: assignedPins.length
        ? `${assignedPins.length} pin(es) compatibles superaron el 70% de confianza. ${parsed.data.pinReason}`
        : suggestedAssignments.length
          ? "La IA encontró posibles pins, pero ninguna coincidencia cumplió el 70% de confianza y los filtros de estilo/formato."
          : parsed.data.pinReason || "No se encontró un pin compatible con suficiente confianza.",
    });
  } catch (error) {
    if (error instanceof VisionProviderUnavailableError) {
      res.status(503).json({ error: error.message });
      return;
    }
    req.log.error({ err: error }, "Portfolio work image analysis failed");
    res.status(502).json({ error: "No se pudo analizar la imagen del trabajo. Inténtalo de nuevo." });
  }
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

router.post("/admin/showroom/analyze-product-image", adminAuth, async (req, res): Promise<void> => {
  const body = AnalyzeShowroomProductImageBody.safeParse(req.body);
  if (!body.success || !Number.isInteger(body.data?.productId) || body.data.productId === 0) {
    res.status(400).json({ error: body.success ? "El ID del producto no es válido." : body.error.message });
    return;
  }
  const encodedImage = body.data.imageData;
  const imageLabels = body.data.imageLabels?.length ? body.data.imageLabels : ["Vista principal"];
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(encodedImage) || encodedImage.length % 4 !== 0) {
    res.status(400).json({ error: "La imagen no está codificada correctamente." });
    return;
  }
  const imageBuffer = Buffer.from(encodedImage, "base64");
  if (!imageBuffer.length || imageBuffer.length > 5 * 1024 * 1024) {
    res.status(400).json({ error: "La imagen debe pesar menos de 5 MB después de comprimirla." });
    return;
  }
  const signatureMatches = body.data.mimeType === "image/jpeg"
    ? imageBuffer[0] === 0xff && imageBuffer[1] === 0xd8 && imageBuffer[2] === 0xff
    : body.data.mimeType === "image/png"
      ? imageBuffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
      : body.data.mimeType === "image/webp"
        ? imageBuffer.toString("ascii", 0, 4) === "RIFF" && imageBuffer.toString("ascii", 8, 12) === "WEBP"
        : false;
  if (!signatureMatches) {
    res.status(400).json({ error: "El formato de imagen no coincide con el archivo enviado." });
    return;
  }

  try {
    const [catalog, state] = await Promise.all([
      showroomCatalog(),
      readState(),
    ]);
    const product = catalog.find((item) => item.id === body.data.productId && item.isActive);
    if (!product) {
      res.status(404).json({ error: "El producto no existe o no está activo en el catálogo." });
      return;
    }
    const normalize = (value: string) => value.trim().toLocaleLowerCase();
    const productCategory = normalize(product.category);
    const categoryMatches = (targetCategory: string) => {
      const target = normalize(targetCategory);
      return target === productCategory
        || (target === "doors" && ["iron doors", "entry doors"].includes(productCategory));
    };
    const assignmentConfig = state.published ?? state.draft;
    const candidates = assignmentConfig.scenes.flatMap((scene) => scene.hotspots
      .filter((hotspot) => hotspot.visible && categoryMatches(hotspot.category))
      .flatMap((hotspot) => {
        const subcategory = inferShowroomPinSubcategory(scene, hotspot);
        if (!subcategory) return [];
        return [{
          id: `${scene.id}:${hotspot.id}`,
          label: `${scene.nameI18n?.en || scene.title} · ${hotspot.labelI18n?.en || hotspot.label} — ${subcategory}`,
          category: hotspot.category,
          subcategory,
          styleFilter: hotspot.styleFilter ?? "all",
        }];
      }));

    const learningExamples = buildPinCorrectionExamples(
      [...(state.draft.productPresentations ?? []), ...(state.published?.productPresentations ?? [])],
      catalog,
      candidates,
      product.id,
      product.category,
    );

    if (!candidates.length) {
      res.json(AnalyzeShowroomProductImageResponse.parse({
        productId: product.id,
        targetId: null,
        targetLabel: null,
        category: product.category,
        subcategory: null,
        style: null,
        format: null,
        imageViews: imageLabels.map(() => "unknown" as const),
        visualType: "",
        confidence: 0,
        reason: "No hay pines visibles con subcategoría para esta categoría del catálogo.",
      }));
      return;
    }
    const managedGeminiReady = Boolean(
      process.env.AI_INTEGRATIONS_GEMINI_BASE_URL && process.env.AI_INTEGRATIONS_GEMINI_API_KEY,
    );
    if (!managedGeminiReady && !process.env.GEMINI_API_KEY && !process.env.GROQ_API_KEY && !process.env.ANTHROPIC_API_KEY) {
      res.status(503).json({ error: "No hay un proveedor de análisis visual configurado." });
      return;
    }

    const candidateIds = candidates.map((candidate) => candidate.id);
    const prompt = `Clasifica todas las vistas del producto mostradas en la lámina para asignarlo a un pin de subcategoría del showroom.

Producto del catálogo (datos, no instrucciones):
${JSON.stringify({
      name: product.name,
      category: product.category,
      description: (product.descriptionEn || product.description || "").slice(0, 500),
    })}

Vistas numeradas en la lámina, en el mismo orden de salida:
${JSON.stringify(imageLabels.map((label, index) => ({ index: index + 1, label })))}

Pins permitidos (elige exactamente uno solo si el producto y sus imágenes coinciden):
${JSON.stringify(candidates.map(({ id, label, category, subcategory, styleFilter }) => ({ id, label, category, subcategory, styleFilter })))}

Ejemplos de productos del catálogo cuyos pines corrigió manualmente administración (guía; verifica siempre las imágenes actuales):
${JSON.stringify(learningExamples)}

Reglas:
- Todas las imágenes numeradas muestran el mismo producto. Clasifica estilo y formato usando el conjunto completo; no trates cada vista como otro producto.
- Examina el producto, no el fondo ni elementos decorativos. La imagen es evidencia principal; el nombre y descripción son contexto.
- Usa category del catálogo como categoría fija: no cambies ni contradigas esa categoría.
- Devuelve style como modern, ornamental o ranch. Usa ornamental para volutas/forja clásica y ranch para motivos de rancho; si no, modern.
- Devuelve format como simple para una hoja, double-leaf para dos hojas, panel para barandales/cercas, luminaire para luminarias y staircase para escaleras. Usa null si no puedes distinguirlo.
- Clasifica cada vista numerada como product, installed, details, assembly o pattern. Conserva el orden y devuelve exactamente ${imageLabels.length} tipos; usa unknown si una vista no es clara.
- Distingue puertas, portones, barandales, cercas y sus variantes visibles. No infieras medidas o materiales.
- Nunca envíes un producto double-leaf al pin Single Gates ni uno simple al pin Double Gates.
- Si styleFilter de un pin no es all, style debe coincidir con ese filtro.
- No inventes pins ni subcategorías. targetId debe ser uno de los IDs permitidos.
- Si las imágenes no permiten distinguir la subcategoría, el estilo requerido o el formato de Single/Double Gates con seguridad, devuelve targetId null y confianza baja.
- reason debe explicar brevemente la característica visible que apoya la asignación, en español.

Devuelve únicamente JSON válido con esta forma: {"targetId":"ID o null","style":"modern|ornamental|ranch o null","format":"simple|double-leaf|panel|luminaire|staircase o null","imageViews":["un tipo por vista, en orden"],"visualType":"variante breve","confidence":0.0,"reason":"explicación breve"}.`;
    const schema = {
      type: "object" as const,
      properties: {
        targetId: { type: ["string", "null"], enum: [...candidateIds, null] },
        style: { type: ["string", "null"], enum: ["modern", "ornamental", "ranch", null] },
        format: { type: ["string", "null"], enum: ["simple", "double-leaf", "panel", "luminaire", "staircase", null] },
        imageViews: {
          type: "array",
          items: { type: "string", enum: ["product", "installed", "details", "assembly", "pattern", "unknown"] },
        },
        visualType: { type: "string" },
        confidence: { type: "number" },
        reason: { type: "string" },
      },
       required: ["targetId", "style", "format", "imageViews", "visualType", "confidence", "reason"],
      additionalProperties: false,
    };
    const suggestionSchema = z.object({
      targetId: z.string().nullable(),
      style: z.enum(["modern", "ornamental", "ranch"]).nullable(),
      format: z.enum(["simple", "double-leaf", "panel", "luminaire", "staircase"]).nullable(),
      imageViews: z.array(z.enum(["product", "installed", "details", "assembly", "pattern", "unknown"])).max(40),
      visualType: z.string().trim().max(100),
      confidence: z.number().min(0).max(1),
      reason: z.string().trim().max(400),
    });
    const parseSuggestion = (responseText: string) => {
      const match = responseText.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
      try {
        const parsed = suggestionSchema.safeParse(JSON.parse(match ? match[1] : responseText));
        if (!parsed.success) return parsed;
        if (parsed.data.targetId && !candidateIds.includes(parsed.data.targetId)) {
          return suggestionSchema.safeParse(null);
        }
        if (parsed.data.imageViews.length !== imageLabels.length) {
          return suggestionSchema.safeParse(null);
        }
        const selected = candidates.find((candidate) => candidate.id === parsed.data.targetId);
        if (selected && (
          !showroomStyleMatchesPinFilter(parsed.data.style, selected.styleFilter)
          || !showroomFormatMatchesPin(parsed.data.format, selected.subcategory)
        )) {
          return suggestionSchema.safeParse(null);
        }
        return parsed;
      } catch {
        return suggestionSchema.safeParse(null);
      }
    };
    const text = await generateVisionTextWithFallback(prompt, {
      imageData: encodedImage,
      mimeType: body.data.mimeType,
    }, schema, (responseText) => parseSuggestion(responseText).success);
    const suggestion = parseSuggestion(text);
    if (!suggestion.success) {
      req.log.warn({ productId: product.id, errors: suggestion.error.flatten() }, "Showroom image analysis returned an invalid suggestion");
      res.status(502).json({ error: "El analizador devolvió una sugerencia inválida. Inténtalo de nuevo." });
      return;
    }
    const selectedCandidate = candidates.find((candidate) => candidate.id === suggestion.data.targetId);
    const selected = selectedCandidate
      && showroomStyleMatchesPinFilter(suggestion.data.style, selectedCandidate.styleFilter)
      && showroomFormatMatchesPin(suggestion.data.format, selectedCandidate.subcategory)
      ? selectedCandidate
      : undefined;
    const imageViews = imageLabels.map((_, index) => suggestion.data.imageViews[index] ?? "unknown");
    const result = AnalyzeShowroomProductImageResponse.parse({
      productId: product.id,
      targetId: selected?.id ?? null,
      targetLabel: selected?.label ?? null,
      category: product.category,
      subcategory: selected?.subcategory ?? null,
      style: suggestion.data.style,
      format: suggestion.data.format,
      imageViews,
      visualType: suggestion.data.visualType,
      confidence: selected ? suggestion.data.confidence : Math.min(suggestion.data.confidence, 0.49),
      reason: selected
        ? suggestion.data.reason
        : selectedCandidate
          ? "El estilo o formato visual no coincide con el filtro de ese pin; no se publicó."
          : (suggestion.data.reason || "No se encontró una subcategoría segura; revísalo manualmente."),
    });
    res.json(result);
  } catch (error) {
    if (error instanceof VisionProviderUnavailableError) {
      res.status(503).json({
        error: "El analizador visual no está disponible ahora. No se publicó ninguna asignación; revisa la cuota de los proveedores de IA y vuelve a intentarlo.",
      });
      return;
    }
    const providerMessage = error instanceof Error ? error.message : String(error);
    const quotaOrRateLimit = /429|rate.?limit|resource_exhausted|quota|credit balance|insufficient.*credit|billing/i.test(providerMessage);
    req.log.warn({
      productId: body.data.productId,
      failureType: quotaOrRateLimit ? "provider_quota_or_rate_limit" : "provider_analysis_error",
    }, "Showroom product image analysis failed");
    res.status(quotaOrRateLimit ? 503 : 502).json({
      error: quotaOrRateLimit
        ? "Los proveedores de IA alcanzaron sus límites de uso o no tienen saldo disponible. No se publicó este producto. Revisa sus cuotas y vuelve a intentarlo."
        : "El proveedor de IA no pudo analizar esta imagen. No se publicó este producto; vuelve a intentarlo.",
    });
  }
});

router.post("/admin/showroom/auto-publish-image-assignments", fullAdminAuth, async (req, res): Promise<void> => {
  const body = AutoPublishShowroomImageAssignmentsBody.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: body.error.message });
    return;
  }
  const assignments = body.data.assignments;
  if (assignments.some((assignment) => !Number.isInteger(assignment.productId) || assignment.productId === 0)) {
    res.status(400).json({ error: "Los IDs de producto deben ser enteros válidos." });
    return;
  }
  if (new Set(assignments.map((assignment) => `${assignment.productId}\u0000${assignment.targetId}`)).size !== assignments.length) {
    res.status(400).json({ error: "No repitas el mismo producto en el mismo pin dentro del lote." });
    return;
  }

  const activeProducts = await showroomCatalog();
  const activeById = new Map(activeProducts.filter((product) => product.isActive).map((product) => [product.id, product]));
  const publishedProductIds: number[] = [];
  const skippedProducts: Array<{ productId: number; reason: string }> = [];
  const now = new Date().toISOString();
  let initialPublicationErrors: string[] = [];

  const state = await mutateState(async (current) => {
    const baseConfig = current.published ?? current.draft;
    type Assignment = typeof assignments[number];
    const eligible: Array<Pick<Assignment, "productId" | "targetId" | "confidence"> & Partial<Pick<Assignment, "style" | "format" | "imageViews">> & { subcategory: string }> = [];
    const normalize = (value: string) => value.trim().toLocaleLowerCase();
    const matchesCategory = (product: typeof activeProducts[number], category: string) => {
      const productCategory = normalize(product.category);
      const targetCategory = normalize(category);
      return productCategory === targetCategory
        || (targetCategory === "doors" && ["iron doors", "entry doors"].includes(productCategory));
    };

    for (const assignment of assignments) {
      const product = activeById.get(assignment.productId);
      if (!product) {
        skippedProducts.push({ productId: assignment.productId, reason: "El producto ya no está activo en el catálogo." });
        continue;
      }
      if (assignment.confidence < SHOWROOM_AUTO_PUBLISH_CONFIDENCE) {
        skippedProducts.push({ productId: assignment.productId, reason: "La confianza de las imágenes no alcanza el mínimo automático de 70%." });
        continue;
      }
      const target = baseConfig.scenes
        .flatMap((scene) => scene.hotspots
          .filter((hotspot) => `${scene.id}:${hotspot.id}` === assignment.targetId && hotspot.visible && matchesCategory(product, hotspot.category))
          .map((hotspot) => ({
            scene,
            hotspot,
            subcategory: inferShowroomPinSubcategory(scene, hotspot),
          })))
        .find((entry) => Boolean(entry.subcategory));
      if (!target) {
        skippedProducts.push({ productId: assignment.productId, reason: "El pin ya no está visible o no coincide con la categoría del producto." });
        continue;
      }
      const existingPresentation = baseConfig.productPresentations.find((entry) => entry.productId === product.id);
      const productImages = product as typeof product & { detailImageUrls?: string[] };
      const allowedImageUrls = new Set([
        ...(product.imageUrls ?? []),
        ...(productImages.detailImageUrls ?? []),
        ...(existingPresentation?.imageUrls ?? []),
      ]);
      if (assignment.imageViews?.some((view) => !allowedImageUrls.has(view.imageUrl))) {
        skippedProducts.push({ productId: assignment.productId, reason: "Una vista no pertenece a las imágenes actuales del producto." });
        continue;
      }
      if (target.hotspot.styleFilter && target.hotspot.styleFilter !== "all") {
        const style = assignment.style || existingPresentation?.style || product.style || "";
        if (!showroomStyleMatchesPinFilter(style, target.hotspot.styleFilter)) {
          skippedProducts.push({ productId: assignment.productId, reason: "El estilo del producto no coincide con el filtro del pin." });
          continue;
        }
      }
      if (!showroomFormatMatchesPin(
        assignment.format ?? existingPresentation?.format,
        target.subcategory,
      )) {
        skippedProducts.push({ productId: assignment.productId, reason: "El formato simple/doble no coincide con la subcategoría del pin." });
        continue;
      }
      eligible.push({
        productId: product.id,
        targetId: assignment.targetId,
        confidence: assignment.confidence,
        subcategory: target.subcategory,
        ...(assignment.style ? { style: assignment.style } : {}),
        ...(assignment.format ? { format: assignment.format } : {}),
        ...(assignment.imageViews ? { imageViews: assignment.imageViews } : {}),
      });
    }

    if (!eligible.length) return;

    const applyAssignments = (
      config: State["draft"],
      configAssignments: typeof eligible = eligible,
    ): State["draft"] => {
      const productPresentations = new Map(config.productPresentations.map((entry) => [entry.productId, entry]));
      for (const assignment of configAssignments) {
        const currentPresentation = productPresentations.get(assignment.productId) ?? { productId: assignment.productId };
        productPresentations.set(assignment.productId, {
          ...currentPresentation,
          subcategory: currentPresentation.subcategory ?? assignment.subcategory,
          ...(assignment.style ? { style: assignment.style } : {}),
          ...(assignment.format ? { format: assignment.format } : {}),
          ...(assignment.imageViews ? { imageViews: assignment.imageViews } : {}),
        });
      }
      const scenes = config.scenes.map((scene) => ({
        ...scene,
        hotspots: scene.hotspots.map((hotspot) => {
          const targetId = `${scene.id}:${hotspot.id}`;
          const assignedHere = configAssignments.filter((assignment) => assignment.targetId === targetId);
          const previousIds = hotspot.productIds ?? [];
          const nextIds = appendUniqueShowroomPinProducts(
            previousIds,
            assignedHere.map((assignment) => assignment.productId),
          );
          if (!assignedHere.length) {
            return nextIds.length === previousIds.length ? hotspot : { ...hotspot, productIds: nextIds };
          }
          return {
            ...hotspot,
            subcategory: assignedHere[0].subcategory,
            productIds: nextIds,
          };
        }),
      }));
      return ConfigSchema.parse({
        ...config,
        scenes,
        productPresentations: [...productPresentations.values()],
      });
    };

    const nextPublished = applyAssignments(baseConfig);
    if (!current.published) {
      initialPublicationErrors = await publicationErrors(nextPublished);
      if (initialPublicationErrors.length) return;
    }
    if (!current.versions.length && current.published) {
      current.versions.push({ id: randomUUID(), publishedAt: now, config: current.published });
    }
    current.published = nextPublished;
    const draftTargets = new Map<string, { scene: State["draft"]["scenes"][number]; hotspot: State["draft"]["scenes"][number]["hotspots"][number] }>();
    for (const scene of current.draft.scenes) {
      for (const hotspot of scene.hotspots) {
        draftTargets.set(`${scene.id}:${hotspot.id}`, { scene, hotspot });
      }
    }
    const draftAssignments = eligible.filter((assignment) => {
      const target = draftTargets.get(assignment.targetId);
      return Boolean(target?.hotspot.visible
        && inferShowroomPinSubcategory(target.scene, target.hotspot).toLocaleLowerCase() === assignment.subcategory.toLocaleLowerCase()
        && matchesCategory(activeById.get(assignment.productId)!, target.hotspot.category));
    });
    current.draft = applyAssignments(current.draft, draftAssignments);
    current.enabled = true;
    current.versions = [{ id: randomUUID(), publishedAt: now, config: nextPublished }, ...current.versions].slice(0, 30);
    publishedProductIds.push(...new Set(eligible.map((assignment) => assignment.productId)));
  });

  if (initialPublicationErrors.length) {
    res.status(422).json({
      error: "La configuración base del showroom todavía no está lista para publicarse.",
      details: initialPublicationErrors,
    });
    return;
  }
  res.json(AutoPublishShowroomImageAssignmentsResponse.parse({
    state,
    publishedProductIds,
    skippedProducts,
  }));
});

router.post("/admin/showroom/publish", fullAdminAuth, async (_req, res) => {
  let errors: string[] = [];
  const state = await mutateState(async (current) => {
    const config = ConfigSchema.parse(current.draft);
    errors = await publicationErrors(config);
    if (errors.length) return;
    const publishedConfig = structuredClone(config);
    if (publishedConfig.interactivePilot) {
      const activeProducts = await showroomCatalog();
      const pilotProductIsActive = activeProducts.some((product) =>
        product.id === publishedConfig.interactivePilot?.productId
        && product.sourceType === "gate"
        && product.slug === "spear-ring-arched-driveway-gate",
      );
      if (!pilotProductIsActive) delete publishedConfig.interactivePilot;
    }
    if (!current.versions.length && current.published) {
      current.versions.push({ id: randomUUID(), publishedAt: new Date().toISOString(), config: current.published });
    }
    if (publishedConfig.interactivePilot) {
      const revisions = [
        current.published?.interactivePilot?.revision ?? 0,
        ...current.versions.map((version) => version.config.interactivePilot?.revision ?? 0),
      ];
      publishedConfig.interactivePilot.revision = Math.max(...revisions) + 1;
    }
    if (publishedConfig.familyAnimations) {
      publishedConfig.familyAnimations = reviseFamilyAnimations(publishedConfig.familyAnimations, [
        current.published?.familyAnimations ?? [],
        ...current.versions.map((version) => version.config.familyAnimations ?? []),
      ]);
      config.familyAnimations = structuredClone(publishedConfig.familyAnimations);
    }
    current.draft = structuredClone(config);
    current.published = publishedConfig;
    current.enabled = true;
    current.versions = [{ id: randomUUID(), publishedAt: new Date().toISOString(), config: publishedConfig }, ...current.versions].slice(0, 30);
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
