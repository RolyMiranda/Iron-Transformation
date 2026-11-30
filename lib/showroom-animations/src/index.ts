import { z } from "zod";

export const families = ["door", "railing", "fence", "lighting"] as const;
export type AnimationFamily = typeof families[number];
export const partIds = ["frame", "infill", "detail", "hardware"] as const;
export type AnimationPart = typeof partIds[number];
export type AnimationComponent = { id: string; partId: AnimationPart; title: string; imageUrl: string; description: string };
type AnimationBase = {
  id: string; schemaVersion: 1; revision: number; enabled: boolean; compatibilityConfirmed: boolean;
  productId: number | null; productSlug: string;
  widthRatio: number; heightRatio: number; depthRatio: number; explodeDistance: number;
  partLabels: Record<AnimationPart, string>;
  partOffsets: Record<AnimationPart, number>;
  components: AnimationComponent[];
  steps: { partId: AnimationPart; title: string; description: string; cameraViewId: "front" | "side" | "detail" }[];
};
export type FamilyAnimation = AnimationBase & (
  | { family: "door"; generator: "door-panel-v1"; parameters: { leafCount: 1 | 2; topShape: "rectangular" | "arched"; infill: "solid" | "glass" | "scroll"; paneCount: number; maxOpenDegrees: number } }
  | { family: "railing"; generator: "railing-run-v1"; parameters: { slopeDegrees: number; balusterCount: number; infill: "vertical" | "horizontal"; railCount: number } }
  | { family: "fence"; generator: "fence-panel-v1"; parameters: { picketCount: number; panelCount: number; infill: "vertical" | "horizontal"; topStyle: "flat" | "spear" } }
  | { family: "lighting"; generator: "wall-light-v1"; parameters: { shape: "rectangular" | "cylindrical"; slatCount: number; beam: "up-down" | "down" } }
);
const partValues = <T extends z.ZodTypeAny>(value: T) => z.object({ frame: value, infill: value, detail: value, hardware: value }).strict();
const base = {
  id: z.string().trim().min(1).max(80).regex(/^[a-zA-Z0-9_-]+$/),
  schemaVersion: z.literal(1),
  revision: z.number().int().min(1),
  enabled: z.boolean(),
  compatibilityConfirmed: z.boolean(),
  productId: z.number().int().refine((id) => id !== 0).nullable(),
  productSlug: z.string().trim().max(160),
  widthRatio: z.number().min(0.5).max(5),
  heightRatio: z.number().min(0.5).max(4),
  depthRatio: z.number().min(0.04).max(1),
  explodeDistance: z.number().min(0.2).max(2),
  partLabels: partValues(z.string().trim().min(1).max(60)),
  partOffsets: partValues(z.number().min(0).max(2)),
  components: z.array(z.object({
    id: z.string().trim().min(1).max(80).regex(/^[a-zA-Z0-9_-]+$/),
    partId: z.enum(partIds),
    title: z.string().trim().min(1).max(80),
    imageUrl: z.string().trim().min(1).max(2048).refine((value) =>
      (value.startsWith("/") && !value.startsWith("//")) || /^https?:\/\//i.test(value),
      "Use a public image URL or a site image path"),
    description: z.string().trim().max(240),
  }).strict()).max(12).refine((items) => new Set(items.map((item) => item.id)).size === items.length, "Component IDs must be unique").default([]),
  steps: z.array(z.object({
    partId: z.enum(partIds),
    title: z.string().trim().min(1).max(80),
    description: z.string().trim().max(240),
    cameraViewId: z.enum(["front", "side", "detail"]),
  }).strict()).min(1).max(4),
};
export const FamilyAnimationSchema: z.ZodType<FamilyAnimation, z.ZodTypeDef, unknown> = z.discriminatedUnion("family", [
  z.object({ ...base, family: z.literal("door"), generator: z.literal("door-panel-v1"),
    parameters: z.object({
      leafCount: z.union([z.literal(1), z.literal(2)]),
      topShape: z.enum(["rectangular", "arched"]),
      infill: z.enum(["solid", "glass", "scroll"]),
      paneCount: z.number().int().min(1).max(8),
      maxOpenDegrees: z.number().min(0).max(110),
    }).strict(),
  }).strict(),
  z.object({ ...base, family: z.literal("railing"), generator: z.literal("railing-run-v1"),
    parameters: z.object({
      slopeDegrees: z.number().min(0).max(45),
      balusterCount: z.number().int().min(2).max(24),
      infill: z.enum(["vertical", "horizontal"]),
      railCount: z.number().int().min(1).max(5),
    }).strict(),
  }).strict(),
  z.object({ ...base, family: z.literal("fence"), generator: z.literal("fence-panel-v1"),
    parameters: z.object({
      picketCount: z.number().int().min(2).max(24),
      panelCount: z.number().int().min(1).max(4),
      infill: z.enum(["vertical", "horizontal"]),
      topStyle: z.enum(["flat", "spear"]),
    }).strict(),
  }).strict(),
  z.object({ ...base, family: z.literal("lighting"), generator: z.literal("wall-light-v1"),
    parameters: z.object({
      shape: z.enum(["rectangular", "cylindrical"]),
      slatCount: z.number().int().min(0).max(8),
      beam: z.enum(["up-down", "down"]),
    }).strict(),
  }).strict(),
]).superRefine((config, context) => {
  if (config.enabled && (!config.productId || !config.productSlug || !config.compatibilityConfirmed)) {
    context.addIssue({ code: z.ZodIssueCode.custom, message: "Enabled animations require a catalog design and visual compatibility confirmation." });
  }
  if (new Set(config.steps.map((step) => step.partId)).size !== config.steps.length) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ["steps"], message: "Assembly steps must use unique parts." });
  }
});
export type CatalogBinding = { id: number; slug?: string | null; category: string; sourceType?: string; isActive?: boolean };
export function productFamily(product: CatalogBinding): AnimationFamily | undefined {
  if (product.sourceType === "door") return "door";
  if (product.sourceType === "stair-railing") return "railing";
  if (product.sourceType === "fence") return "fence";
  // Lighting has no dedicated catalog. Only an explicitly classified real shop item is eligible.
  if (product.sourceType === "product" && /^(lighting|lights|light fixtures)$/i.test(product.category.trim())) return "lighting";
  return undefined;
}
export function animationMatchesProduct(config: FamilyAnimation, product: CatalogBinding) {
  return product.isActive !== false && config.productId === product.id && config.productSlug === product.slug && config.family === productFamily(product);
}
export function animationPublicationErrors(configs: FamilyAnimation[], products: CatalogBinding[]): string[] {
  const errors: string[] = [];
  const ids = new Set<string>(), bindings = new Set<number>();
  for (const config of configs) {
    if (ids.has(config.id)) errors.push(`Duplicate animation ID: ${config.id}`);
    ids.add(config.id);
    if (config.productId !== null) {
      if (bindings.has(config.productId)) errors.push(`Only one family animation may target design ${config.productId}.`);
      bindings.add(config.productId);
    }
    if (config.enabled && !products.some((product) => animationMatchesProduct(config, product))) {
      errors.push(`Animation ${config.id} must reference an active, compatible design with matching ID and slug.`);
    }
  }
  return errors;
}
export function resolveFamilyAnimation(configs: FamilyAnimation[] | undefined, product: CatalogBinding) {
  return configs?.find((config) => config.enabled && config.compatibilityConfirmed && animationMatchesProduct(config, product));
}
export function createFamilyAnimation(family: AnimationFamily, id: string): FamilyAnimation {
  const labels = family === "lighting"
    ? { frame: "Housing", infill: "Diffuser", detail: "Light screen", hardware: "Mount" }
    : family === "railing"
      ? { frame: "Posts", infill: "Balusters", detail: "Handrail", hardware: "Base plates" }
      : family === "fence"
        ? { frame: "Posts", infill: "Pickets", detail: "Rails", hardware: "Mounts" }
        : { frame: "Frame", infill: "Leaf", detail: "Glazing and trim", hardware: "Hinges" };
  const common = {
    id, schemaVersion: 1 as const, revision: 1, enabled: false, compatibilityConfirmed: false,
    productId: null, productSlug: "", widthRatio: family === "door" ? 1.2 : family === "lighting" ? 0.6 : 3.2,
    heightRatio: family === "lighting" ? 1.5 : 2.2, depthRatio: 0.16, explodeDistance: 0.8,
    partLabels: labels, partOffsets: { frame: 0.2, infill: 0.6, detail: 1, hardware: 1.4 }, components: [],
    steps: partIds.map((partId, index) => ({
      partId, title: labels[partId],
      description: "Illustrative assembly component. Engineering details require review.",
      cameraViewId: (index === 3 ? "detail" : "front") as "front" | "detail",
    })),
  };
  if (family === "door") return { ...common, family, generator: "door-panel-v1", parameters: { leafCount: 1, topShape: "rectangular", infill: "glass", paneCount: 3, maxOpenDegrees: 85 } };
  if (family === "railing") return { ...common, family, generator: "railing-run-v1", parameters: { slopeDegrees: 30, balusterCount: 10, infill: "vertical", railCount: 3 } };
  if (family === "fence") return { ...common, family, generator: "fence-panel-v1", parameters: { picketCount: 10, panelCount: 2, infill: "vertical", topStyle: "flat" } };
  return { ...common, family, generator: "wall-light-v1", parameters: { shape: "rectangular", slatCount: 3, beam: "up-down" } };
}

/** Preserve historical revisions even after restoring an older published configuration. */
export function reviseFamilyAnimations(configs: FamilyAnimation[], history: FamilyAnimation[][]): FamilyAnimation[] {
  return configs.map((config) => ({
    ...config,
    revision: Math.max(0, ...history.flat().filter((old) => old.id === config.id).map((old) => old.revision)) + 1,
  }));
}
