import { adminApiUrl } from "@/lib/admin-api";
import type { FamilyAnimation } from "@workspace/showroom-animations";

export type LocalizedText = { en: string; es: string };
export type Hotspot = { id: string; label: string; labelI18n?: LocalizedText; category: string; productIds: number[]; x: number; y: number; visible: boolean };
export type Scene = { id: string; title: string; titleI18n?: LocalizedText; descriptionI18n?: LocalizedText; anchor?: string; imageUrl: string; hotspots: Hotspot[] };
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
export type Config = { title: string; description: string; scenes: Scene[]; interactivePilot?: PilotConfig; familyAnimations?: FamilyAnimation[]; productTechnicalDetails?: ProductTechnicalDetails[] };
export type Version = { id: string; publishedAt: string; config: Config };
export type State = { enabled: boolean; draft: Config; published: Config | null; versions: Version[] };
export type Product = { id: number; name: string; category: string; slug?: string; sourceType?: string; isActive: boolean };

export const emptyScene = (): Scene => ({ id: crypto.randomUUID(), title: "Nueva escena", titleI18n: { en: "New scene", es: "Nueva escena" }, descriptionI18n: { en: "", es: "" }, anchor: "", imageUrl: "", hotspots: [] });
export const emptyHotspot = (): Hotspot => ({ id: crypto.randomUUID(), label: "Explore", labelI18n: { en: "Explore", es: "Explorar" }, category: "Gates", productIds: [], x: 50, y: 50, visible: true });

export class SessionExpiredError extends Error {}

export async function adminRequest<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(adminApiUrl(path), {
    ...init,
    credentials: "include",
    cache: "no-store",
    headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
  });
  if (response.status === 401) throw new SessionExpiredError("SESSION_EXPIRED");
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error((payload as { error?: string }).error ?? "No se pudo completar la operación.");
  return payload as T;
}

/** Same upload flow as store-management.tsx (request-url -> PUT -> confirm). */
export async function uploadImage(file: File): Promise<string> {
  if (!file.type.startsWith("image/")) throw new Error(`"${file.name}" no es una imagen válida.`);
  if (file.size > 12 * 1024 * 1024) throw new Error(`"${file.name}" supera el límite de 12 MB.`);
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

export type Check = { ok: boolean; title: string; detail: string };

export function validateConfig(config: Config, products: Product[]): Check[] {
  const active = new Set(products.filter((p) => p.isActive).map((p) => p.id));
  const scenes = config.scenes;
  const hotspots = scenes.flatMap((s) => s.hotspots);
  const missingImages = scenes.filter((s) => !s.imageUrl.trim());
  const badProducts = hotspots.filter((h) => h.productIds.some((id) => !active.has(id)));
  const emptyTargets = hotspots.filter((h) => h.productIds.length === 0 && !h.category.trim());
  const outside = hotspots.filter((h) => h.x < 0 || h.x > 100 || h.y < 0 || h.y > 100);
  return [
    { ok: scenes.length > 0, title: "Escena inicial", detail: scenes.length > 0 ? `Hay ${scenes.length} escena(s).` : "Agrega al menos una escena." },
    { ok: missingImages.length === 0, title: "Imágenes", detail: missingImages.length ? `Sin imagen: ${missingImages.map((s) => s.title).join(", ")}` : "Todas las escenas tienen imagen." },
    { ok: emptyTargets.length === 0, title: "Destinos de puntos", detail: emptyTargets.length ? `${emptyTargets.length} punto(s) sin categoría ni productos.` : "Todos los puntos tienen destino." },
    { ok: badProducts.length === 0, title: "Productos vinculados", detail: badProducts.length ? `${badProducts.length} punto(s) apuntan a productos inactivos o inexistentes.` : "Los productos vinculados están activos." },
    { ok: outside.length === 0, title: "Posiciones", detail: outside.length ? `${outside.length} punto(s) fuera de la imagen.` : "Todas las posiciones son válidas." },
  ];
}
