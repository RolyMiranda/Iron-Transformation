import type { Product } from "@workspace/api-client-react";
import type { FamilyAnimation } from "@workspace/showroom-animations";
import { productPath } from "@/lib/seoPaths";
import { matchesShowroomPinMembership } from "./membership";

type CatalogSource = Product & { sourceId?: number; sourceType?: string; showroomHref?: string };

export function showroomProductPath(product: Product) {
  return (product as CatalogSource).showroomHref || productPath(product);
}

export type ShowroomHotspot = {
  id: string;
  label: string;
  labelI18n?: { en: string; es: string };
  category: string;
  subcategory?: string;
  showroomPinId?: string;
  styleFilter?: "all" | "modern" | "ornamental" | "ranch";
  productIds: number[];
  x: number;
  y: number;
  visible: boolean;
};
export type ShowroomScene = {
  id: string;
  anchor?: string;
  title: string;
  nameI18n?: { en: string; es: string };
  titleI18n?: { en: string; es: string };
  descriptionI18n?: { en: string; es: string };
  primaryCategory?: string;
  mobileFocus?: { x: number; y: number };
  imageUrl: string;
  hotspots: ShowroomHotspot[];
};
export type ShowroomDoorSlot = { x: number; y: number; width: number; height: number };
export const DEFAULT_DOOR_SLOT: ShowroomDoorSlot = { x: 0.362, y: 0.35, width: 0.09, height: 0.252 };
export type ShowroomVisualSettings = {
  timeOfDay: number;
  finish: "black" | "graphite" | "bronze" | "white" | "wood";
  magnifier: boolean;
  metalShine: boolean;
  parallax: boolean;
};
export type PilotStep = {
  id: "frame" | "pickets" | "rings" | "hardware";
  title: string;
  description: string;
  cameraViewId: "front" | "side" | "hinge";
};
export type PilotConfig = {
  schemaVersion: 1;
  revision: number;
  productId: number;
  generator: "spear-ring-gate-v1";
  widthRatio: number;
  heightRatio: number;
  picketCount: number;
  explodeDistance: number;
  maxOpenDegrees: number;
  partLabels?: Record<PilotStep["id"], string>;
  partOffsets?: Record<PilotStep["id"], number>;
  steps: PilotStep[];
};
export type ProductTechnicalDetails = {
  productId: number;
  material: { en: string; es: string };
  finish: { en: string; es: string };
  profile: { en: string; es: string };
  dimensions: {
    width: number | null;
    height: number | null;
    depth: number | null;
    unit: "in" | "mm";
    status: "pending" | "reference" | "confirmed";
  };
  thickness: number | null;
  thicknessUnit: "in" | "mm";
  patternReference?: { width: number | null; height: number | null; unit: "in" | "mm" };
};
export type ProductPresentation = {
  productId: number;
  subcategory?: string;
  nameI18n?: { en: string; es: string };
  descriptionI18n?: { en: string; es: string };
  style?: "modern" | "ornamental" | "ranch";
  format?: "simple" | "double-leaf" | "panel" | "luminaire" | "staircase";
  source?: "supplied" | "reference" | "concept";
  imageUrls?: string[];
};
export type ShowroomProduct = Product & {
  detailImageUrls?: string[];
  imageViews?: Array<{ imageUrl: string; type: "product" | "installed" | "details" | "assembly" | "pattern" | "unknown" }>;
  showroomSubcategory?: string;
  showroomPinId?: string;
  showroomFormat?: ProductPresentation["format"];
  showroomSource?: ProductPresentation["source"];
};
export type ShowroomData = {
  title: string;
  description: string;
  defaultLocale?: "en" | "es";
  doorSlot?: ShowroomDoorSlot;
  defaultDoorProductId?: number | null;
  scenes: ShowroomScene[];
  interactivePilot?: PilotConfig;
  familyAnimations?: FamilyAnimation[];
  productTechnicalDetails?: ProductTechnicalDetails[];
  productPresentations?: ProductPresentation[];
};

export type SelectionItem = {
  productId: number;
  quantity: number;
  finish: string;
  width: string;
  height: string;
  revision?: number;
  animationId?: string;
  generator?: string;
};

const STORAGE_KEY = "it-showroom-selection-v1";
const FAVORITES_KEY = "it-showroom-favorites-v1";

export function loadFavorites(): number[] {
  try {
    const raw = JSON.parse(localStorage.getItem(FAVORITES_KEY) ?? "[]");
    return Array.isArray(raw) ? raw.filter((id) => Number.isSafeInteger(id)) : [];
  } catch {
    return [];
  }
}

export function saveFavorites(ids: number[]) {
  try {
    localStorage.setItem(FAVORITES_KEY, JSON.stringify([...new Set(ids)]));
  } catch {
    /* storage unavailable */
  }
}

export function normalizeCategory(value: string) {
  return value.trim().toLowerCase().replace(/[^a-z0-9]+/g, " ");
}

export function productMatchesHotspot(product: Product & {
  showroomSubcategory?: string;
  showroomPinId?: string;
  showroomPinIds?: string[];
}, hotspot: ShowroomHotspot) {
  const explicitlyAssigned = hotspot.productIds.includes(product.id)
    || Boolean(hotspot.showroomPinId && product.showroomPinIds?.includes(hotspot.showroomPinId));
  if (explicitlyAssigned) return true;
  if (product.showroomPinIds?.length && hotspot.showroomPinId
    && !product.showroomPinIds.includes(hotspot.showroomPinId)) return false;
  if (product.showroomPinId && product.showroomPinId !== hotspot.showroomPinId) return false;
  if (!matchesShowroomPinMembership(product.id, hotspot.productIds, product.showroomSubcategory, hotspot.subcategory)) return false;
  const a = normalizeCategory(hotspot.category);
  const b = normalizeCategory(product.category);
  const category = (value: string) => value === "iron doors" || value === "entry doors" ? "doors" : value;
  if ((hotspot.productIds.length === 0 || hotspot.subcategory?.trim()) && (!a || !b || category(a) !== category(b))) return false;
  if (hotspot.subcategory?.trim()) return true;
  return hotspot.productIds.length > 0 || (!!a && !!b && category(a) === category(b));
}

export function finishOptions(product: Product): string[] {
  const fromSpecs = product.technicalSpecs?.finishes?.filter(Boolean) ?? [];
  if (fromSpecs.length > 0) return fromSpecs;
  return product.finish ? [product.finish] : [];
}

export function loadSelection(): SelectionItem[] {
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "[]");
    if (!Array.isArray(raw)) return [];
    return raw
      .filter((i) => i && typeof i.productId === "number")
      .map((i) => ({
        productId: i.productId,
        quantity: Math.max(1, Math.min(99, Math.floor(Number(i.quantity)) || 1)),
        finish: String(i.finish ?? ""),
        width: String(i.width ?? ""),
        height: String(i.height ?? ""),
        revision: Number.isInteger(i.revision) && i.revision > 0 ? i.revision : undefined,
        animationId: typeof i.animationId === "string" && /^[a-zA-Z0-9_-]{1,80}$/.test(i.animationId) ? i.animationId : undefined,
        generator: ["door-panel-v1", "railing-run-v1", "fence-panel-v1", "wall-light-v1"].includes(i.generator) ? i.generator : undefined,
      }));
  } catch {
    return [];
  }
}

export function saveSelection(items: SelectionItem[]) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  } catch {
    /* storage unavailable */
  }
}

export function buildQuoteNotes(items: SelectionItem[], products: Map<number, Product>, extra: string) {
  const lines = items.map((item, index) => {
    const p = products.get(item.productId);
    const source = p as CatalogSource | undefined;
    const parts = [
      `${index + 1}. ${p?.name ?? "Product"} (${source?.sourceType || "product"} ID ${source?.sourceId ?? item.productId})`,
      ...(p ? [`Catalog: ${showroomProductPath(p)}`] : []),
      `Qty: ${item.quantity}`,
      ...(p?.imageUrls?.[0] ? [`Model image: ${p.imageUrls[0]}`] : []),
      ...(item.revision ? [`Visual concept revision: ${item.revision} (not fabrication approved)`] : []),
      ...(item.animationId && item.generator ? [`Animation: ${item.animationId} / ${item.generator}`] : []),
      `Finish: ${item.finish || "not specified"}`,
      `Width (in): ${item.width || "not specified"}`,
      `Height (in): ${item.height || "not specified"}`,
    ];
    return parts.join(" | ");
  });
  return [
    ...(lines.length ? ["Virtual showroom selection:", ...lines] : []),
    extra.trim() ? `Customer notes: ${extra.trim()}` : "",
  ].filter(Boolean).join("\n");
}
