import { adminApiUrl } from "@/lib/admin-api";
import type { FamilyAnimation } from "@workspace/showroom-animations";

export type LocalizedText = { en: string; es: string };
export type DoorSlot = { x: number; y: number; width: number; height: number };
export type Hotspot = { id: string; label: string; labelI18n?: LocalizedText; category: string; subcategory?: string; styleFilter?: "all" | "modern" | "ornamental" | "ranch"; productIds: number[]; x: number; y: number; visible: boolean };
export type Scene = { id: string; title: string; nameI18n?: LocalizedText; titleI18n?: LocalizedText; descriptionI18n?: LocalizedText; anchor?: string; primaryCategory?: string; mobileFocus?: { x: number; y: number }; imageUrl: string; hotspots: Hotspot[] };
export type PilotStep = { id: "frame" | "pickets" | "rings" | "hardware"; title: string; description: string; cameraViewId: "front" | "side" | "hinge" };
export type PilotConfig = { schemaVersion: 1; revision: number; productId: number; generator: "spear-ring-gate-v1"; widthRatio: number; heightRatio: number; picketCount: number; explodeDistance: number; maxOpenDegrees: number; partLabels?: Record<PilotStep["id"], string>; partOffsets?: Record<PilotStep["id"], number>; steps: PilotStep[] };
export type ProductTechnicalDetails = {
  productId: number;
  material: LocalizedText;
  finish: LocalizedText;
  profile: LocalizedText;
  dimensions: { width: number | null; height: number | null; depth: number | null; unit: "in" | "mm"; status: "pending" | "reference" | "confirmed" };
  thickness: number | null;
  thicknessUnit: "in" | "mm";
  patternReference?: { width: number | null; height: number | null; unit: "in" | "mm" };
};
export type ProductImageViewType = "product" | "installed" | "details" | "assembly" | "pattern" | "unknown";
export type ProductImageView = { imageUrl: string; type: ProductImageViewType };
export type ProductPresentation = {
  productId: number;
  pinIds?: string[];
  subcategory?: string;
  nameI18n?: LocalizedText;
  descriptionI18n?: LocalizedText;
  style?: "modern" | "ornamental" | "ranch";
  format?: "simple" | "double-leaf" | "panel" | "luminaire" | "staircase";
  source?: "supplied" | "reference" | "concept";
  imageUrls?: string[];
  imageViews?: ProductImageView[];
};
export type ShowroomPinAssignmentTarget = {
  id: string;
  sceneId: string;
  hotspotId: string;
  roomName: string;
  pinLabel: string;
  category: string;
  subcategory: string;
  eligibleProductIds: number[];
  assignedProductIds: number[];
  visible: boolean;
};
export type ShowroomImageAssignment = {
  productId: number;
  targetId: string;
  confidence: number;
  style?: "modern" | "ornamental" | "ranch";
  format?: "simple" | "double-leaf" | "panel" | "luminaire" | "staircase";
  imageViews?: ProductImageView[];
};
export type Config = { title: string; description: string; defaultLocale: "en" | "es"; scenes: Scene[]; doorSlot: DoorSlot; defaultDoorProductId: number | null; interactivePilot?: PilotConfig; familyAnimations?: FamilyAnimation[]; productTechnicalDetails?: ProductTechnicalDetails[]; productPresentations: ProductPresentation[] };
export type Version = { id: string; publishedAt: string; config: Config };
export type State = { enabled: boolean; draft: Config; published: Config | null; versions: Version[] };
export type ShowroomImageAutoPublishResponse = {
  state: State;
  publishedProductIds: number[];
  skippedProducts: Array<{ productId: number; reason: string }>;
};
export type Product = { id: number; name: string; category: string; slug?: string; sourceType?: string; isActive: boolean; description?: string; descriptionEn?: string; descriptionEs?: string; style?: string; imageUrls?: string[]; detailImageUrls?: string[]; showroomPinId?: string; showroomPinIds?: string[] };

export const DEFAULT_DOOR_SLOT: DoorSlot = { x: 0.362, y: 0.35, width: 0.09, height: 0.252 };
export const emptyScene = (): Scene => ({ id: crypto.randomUUID(), title: "Nueva escena", nameI18n: { en: "New room", es: "Nueva sala" }, titleI18n: { en: "New scene", es: "Nueva escena" }, descriptionI18n: { en: "", es: "" }, anchor: "", primaryCategory: "Gates", mobileFocus: { x: 50, y: 50 }, imageUrl: "", hotspots: [] });
export const emptyHotspot = (): Hotspot => ({ id: crypto.randomUUID(), label: "Explore", labelI18n: { en: "Explore", es: "Explorar" }, category: "Gates", styleFilter: "all", productIds: [], x: 50, y: 50, visible: true });

export function inferShowroomPinSubcategory(scene: Scene | undefined, hotspot: Hotspot | undefined) {
  if (!scene || !hotspot) return "";
  const explicit = hotspot.subcategory?.trim();
  if (explicit) return explicit;
  if (scene.id === "lobby" || scene.anchor === "main-showroom") return "";

  const label = hotspot.labelI18n?.en || hotspot.label;
  const inferred = label
    .replace(/^explore\s+/i, "")
    .replace(/^\d+\s*[·.–—-]\s*/u, "")
    .trim();
  const normalizeLabel = (value: string) => value.trim().toLowerCase().replace(/[^a-z0-9]+/g, " ");
  if (!inferred || /^explore$/i.test(inferred) || normalizeLabel(inferred) === normalizeLabel(hotspot.category)) {
    return "";
  }
  return inferred;
}

export class SessionExpiredError extends Error {}

export async function adminRequest<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(adminApiUrl(path), {
    ...init,
    credentials: "include",
    cache: "no-store",
    headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
  });
  if (response.status === 401) throw new SessionExpiredError("SESSION_EXPIRED");
  if (response.status === 429) {
    const retryAfter = Number(response.headers.get("Retry-After"));
    const wait = Number.isFinite(retryAfter) && retryAfter > 0
      ? ` Espera aproximadamente ${Math.ceil(retryAfter / 60)} minuto(s).`
      : "";
    throw new Error(`El servidor pausó temporalmente las solicitudes por su límite de frecuencia.${wait} No cierres ni recargues esta pestaña; los trabajos aún no guardados siguen aquí para volver a intentarlo.`);
  }
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error((payload as { error?: string }).error ?? "No se pudo completar la operación.");
  return payload as T;
}

/** Same upload flow as store-management.tsx (request-url -> PUT -> confirm). */
export async function uploadImage(file: File): Promise<string> {
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) throw new Error(`"${file.name}" debe ser JPG, PNG o WebP.`);
  if (file.size > 8 * 1024 * 1024) throw new Error(`"${file.name}" supera el límite de 8 MB.`);
  const uploadResponse = await adminRequest<{ uploadURL: string; objectPath: string; uploadToken: string }>(
    "/admin/storage/uploads/request-url",
    { method: "POST", body: JSON.stringify({ name: file.name, size: file.size, contentType: file.type }) },
  );
  const putResponse = await fetch(uploadResponse.uploadURL, { method: "PUT", headers: { "Content-Type": file.type }, body: file });
  if (!putResponse.ok) throw new Error(`No se pudo subir "${file.name}".`);
  await adminRequest("/admin/storage/uploads/confirm", {
    method: "POST",
    body: JSON.stringify({ uploadToken: uploadResponse.uploadToken, objectPath: uploadResponse.objectPath }),
  });
  return uploadResponse.objectPath.startsWith("/api/") ? uploadResponse.objectPath : adminApiUrl(`/storage${uploadResponse.objectPath}`);
}

export type Check = { ok: boolean; title: string; detail: string; blocksPublish?: boolean };

export function validateConfig(config: Config, products: Product[]): Check[] {
  const activeProducts = products.filter((p) => p.isActive);
  const active = new Set(activeProducts.map((p) => p.id));
  const scenes = config.scenes;
  const hotspots = scenes.flatMap((s) => s.hotspots);
  const missingImages = scenes.filter((s) => !s.imageUrl.trim());
  const badProducts = hotspots.filter((h) => h.productIds.some((id) => !active.has(id)));
  const badPresentations = config.productPresentations.filter((presentation) => !active.has(presentation.productId));
  const emptyTargets = hotspots.filter((h) => h.productIds.length === 0 && !h.category.trim());
  const outside = hotspots.filter((h) => h.x < 0 || h.x > 100 || h.y < 0 || h.y > 100);
  const doorSlot = config.doorSlot ?? DEFAULT_DOOR_SLOT;
  const invalidDoorSlot = ![doorSlot.x, doorSlot.y, doorSlot.width, doorSlot.height].every(Number.isFinite)
    || doorSlot.x < 0 || doorSlot.y < 0 || doorSlot.width <= 0 || doorSlot.height <= 0
    || doorSlot.x + doorSlot.width > 1 || doorSlot.y + doorSlot.height > 1;
  const invalidDefaultDoor = config.defaultDoorProductId !== null
    && !activeProducts.some((product) => product.id === config.defaultDoorProductId && product.category.toLowerCase().includes("door"));
  const normalizedCategory = (value: string) => value.trim().toLowerCase();
  const availableCategories = new Set(["doors", "iron doors", "entry doors", "gates", "railings", "lighting", "fencing", ...activeProducts.map((product) => normalizedCategory(product.category))]);
  const invalidPrimaryCollections = scenes.filter((item) => item.primaryCategory && !availableCategories.has(normalizedCategory(item.primaryCategory)));
  const presentations = new Map(config.productPresentations.map((presentation) => [presentation.productId, presentation]));
  const matchesCategory = (product: Product, target: string) => {
    const category = normalizedCategory(product.category);
    const expected = normalizedCategory(target);
    return category === expected || (expected === "doors" && ["iron doors", "entry doors"].includes(category));
  };
  const matchesSubcategory = (product: Product, target?: string, hotspot?: Hotspot) =>
    !target
    || Boolean(hotspot?.productIds.includes(product.id))
    || normalizedCategory(presentations.get(product.id)?.subcategory ?? "") === normalizedCategory(target);
  const invalidSubcategoryPins = scenes.flatMap((scene) => scene.hotspots.filter((hotspot) => {
    if (!hotspot.visible) return false;
    const subcategory = inferShowroomPinSubcategory(scene, hotspot);
    if (!subcategory) return false;
    const categoryProducts = activeProducts.filter((product) => matchesCategory(product, hotspot.category));
    if (!categoryProducts.length) return false;
    return !activeProducts.some((product) =>
      (!hotspot.productIds.length || hotspot.productIds.includes(product.id))
      && matchesCategory(product, hotspot.category)
      && matchesSubcategory(product, subcategory, hotspot),
    );
  }));
  const invalidStylePins = scenes.flatMap((scene) => scene.hotspots.filter((hotspot) => {
    if (!hotspot.visible || !hotspot.styleFilter || hotspot.styleFilter === "all") return false;
    const subcategory = inferShowroomPinSubcategory(scene, hotspot);
    const candidates = hotspot.productIds.length
      ? activeProducts.filter((product) =>
          hotspot.productIds.includes(product.id)
          && (!subcategory || (matchesCategory(product, hotspot.category) && matchesSubcategory(product, subcategory, hotspot))),
        )
      : activeProducts.filter((product) => matchesCategory(product, hotspot.category) && matchesSubcategory(product, subcategory, hotspot));
    return !candidates.some((product) => (presentations.get(product.id)?.style || product.style || "").trim().toLowerCase() === hotspot.styleFilter);
  }));
  return [
    { ok: scenes.length > 0, title: "Escena inicial", detail: scenes.length > 0 ? `Hay ${scenes.length} escena(s).` : "Agrega al menos una escena." },
    { ok: missingImages.length === 0, title: "Imágenes", detail: missingImages.length ? `Sin imagen: ${missingImages.map((s) => s.title).join(", ")}` : "Todas las escenas tienen imagen." },
    { ok: emptyTargets.length === 0, title: "Destinos de puntos", detail: emptyTargets.length ? `${emptyTargets.length} punto(s) sin categoría ni productos.` : "Todos los puntos tienen destino." },
    { ok: badProducts.length === 0, title: "Productos vinculados", detail: badProducts.length ? `${badProducts.length} punto(s) apuntan a productos inactivos o inexistentes.` : "Los productos vinculados están activos." },
    { ok: invalidSubcategoryPins.length === 0, blocksPublish: false, title: "Subcategorías de pines", detail: invalidSubcategoryPins.length ? `${invalidSubcategoryPins.length} pin(es) no tienen productos activos todavía; se publicarán vacíos hasta que les asignes productos.` : "Los pines con subcategoría tienen productos activos asignados." },
    { ok: badPresentations.length === 0, title: "Presentaciones de catálogo", detail: badPresentations.length ? `${badPresentations.length} presentación(es) apuntan a productos inactivos o inexistentes.` : "Solo hay presentaciones de productos activos del catálogo." },
    { ok: invalidPrimaryCollections.length === 0, title: "Colecciones principales", detail: invalidPrimaryCollections.length ? `${invalidPrimaryCollections.length} sala(s) usan una colección sin productos activos.` : "Las salas apuntan a colecciones del catálogo." },
    { ok: invalidStylePins.length === 0, blocksPublish: false, title: "Filtros de estilo", detail: invalidStylePins.length ? `${invalidStylePins.length} pin(es) no tienen diseños activos de ese estilo; esos resultados aparecerán vacíos hasta asignarlos.` : "Los filtros de estilo tienen productos disponibles." },
    { ok: outside.length === 0, title: "Posiciones", detail: outside.length ? `${outside.length} punto(s) fuera de la imagen.` : "Todas las posiciones son válidas." },
    { ok: !invalidDoorSlot, title: "Vista previa de puerta", detail: invalidDoorSlot ? "El área de la puerta debe quedar dentro de la imagen." : "La abertura de vista previa está dentro de la escena." },
    { ok: !invalidDefaultDoor, title: "Producto inicial de puertas", detail: invalidDefaultDoor ? "El producto inicial debe estar activo y pertenecer al catálogo de puertas." : "La vista inicial usa un producto activo de puertas o no tiene uno seleccionado." },
  ];
}
