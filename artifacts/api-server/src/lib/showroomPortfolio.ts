import { inferShowroomPinSubcategory } from "./showroomPinSubcategory.ts";

/**
 * Negative IDs keep portfolio work cards distinct from the positive IDs used
 * by the shared product catalog and the existing negative-ID specialty catalogs.
 */
export function showroomPortfolioProductId(portfolioProjectId: number): number {
  return -(2_000_000_000 + portfolioProjectId);
}

/** Publication must validate the same portfolio-backed products visitors see. */
export function withShowroomPortfolioProducts<T>(
  catalog: T[],
  projects: PortfolioShowroomProject[],
  scenes: PortfolioShowroomScene[],
) {
  return [
    ...catalog,
    ...projects.map((project) => portfolioProjectToShowroomProduct(project, scenes))
      .filter((product): product is NonNullable<typeof product> => product !== null),
  ];
}

export function showroomProductReferenceErrors(
  config: {
    productPresentations?: { productId: number }[];
    scenes: { hotspots: { visible: boolean; label: string; productIds: number[] }[] }[];
  },
  products: { id: number }[],
): string[] {
  const ids = new Set(products.map((product) => product.id));
  return [
    ...(config.productPresentations ?? []).filter((entry) => !ids.has(entry.productId))
      .map((entry) => `La presentación ${entry.productId} apunta a un trabajo eliminado o producto inactivo.`),
    ...config.scenes.flatMap((scene) => scene.hotspots
      .filter((pin) => pin.visible && pin.productIds.some((id) => !ids.has(id)))
      .map((pin) => `${pin.label}: hay vínculos a trabajos eliminados o productos inactivos.`)),
  ];
}

type PortfolioShowroomProject = {
  id: number;
  title: string;
  titleEn: string | null;
  titleEs: string | null;
  slug: string | null;
  type: string;
  style: string;
  material: string;
  description: string | null;
  descriptionEn: string | null;
  descriptionEs: string | null;
  galleryImages: string[];
  showroomImageViews: Array<{
    imageUrl: string;
    type: "product" | "installed" | "details" | "assembly" | "pattern" | "unknown";
  }>;
  showroomSceneId: string | null;
  showroomHotspotId: string | null;
  showroomPinIds?: string[] | null;
};
type PortfolioShowroomScene = {
  id: string;
  anchor?: string;
  hotspots: Array<{
    id: string;
    label: string;
    labelI18n?: { en?: string; es?: string };
    category: string;
    subcategory?: string;
  }>;
};

export function portfolioProjectToShowroomProduct(
  project: PortfolioShowroomProject,
  scenes: PortfolioShowroomScene[],
) {
  const primaryPinId = project.showroomSceneId && project.showroomHotspotId
    ? `${project.showroomSceneId}:${project.showroomHotspotId}`
    : null;
  const requestedPinIds = [...new Set(
    project.showroomPinIds?.filter((pinId) => typeof pinId === "string" && pinId.trim()) ?? [],
  )];
  const targetPinIds = requestedPinIds.length ? requestedPinIds : primaryPinId ? [primaryPinId] : [];
  const pinTargets = targetPinIds.flatMap((pinId) => {
    for (const scene of scenes) {
      const pin = scene.hotspots.find((entry) => `${scene.id}:${entry.id}` === pinId);
      if (pin) return [{ scene, pin, pinId }];
    }
    return [];
  });
  const primaryTarget = pinTargets.find((target) => target.pinId === primaryPinId) ?? pinTargets[0];
  const galleryImages = project.galleryImages.filter(Boolean);
  if (!primaryTarget || !galleryImages.length) return null;

  const imageViews = project.showroomImageViews ?? [];
  const primaryImage = imageViews.find((entry) =>
    (entry.type === "product" || entry.type === "installed") && galleryImages.includes(entry.imageUrl),
  )?.imageUrl;
  const imageUrls = primaryImage
    ? [primaryImage, ...galleryImages.filter((url) => url !== primaryImage)]
    : galleryImages;
  const detailImageUrls = imageViews
    .filter((entry) => ["details", "assembly", "pattern"].includes(entry.type) && galleryImages.includes(entry.imageUrl))
    .map((entry) => entry.imageUrl);
  const nameEn = project.titleEn?.trim() || project.title;

  return {
    id: showroomPortfolioProductId(project.id),
    sourceId: project.id,
    sourceType: "portfolio",
    name: nameEn,
    nameEn,
    nameEs: project.titleEs?.trim() || nameEn,
    slug: project.slug,
    category: primaryTarget.pin.category,
    style: project.style,
    material: project.material,
    finish: "",
    description: project.descriptionEn?.trim() || project.description || "",
    descriptionEn: project.descriptionEn?.trim() || project.description || "",
    descriptionEs: project.descriptionEs?.trim() || project.description || "",
    imageUrls,
    detailImageUrls: detailImageUrls.length ? detailImageUrls : imageUrls.slice(1),
    imageViews,
    isCustom: true,
    isActive: true,
    isFeatured: false,
    isShopItem: false,
    isUpcoming: false,
    pickupOnly: false,
    identifierExists: false,
    condition: "new",
    availability: "in_stock",
    showroomHref: `/portfolio/${project.slug ?? project.id}`,
    showroomSubcategory: inferShowroomPinSubcategory(primaryTarget.scene, primaryTarget.pin) || undefined,
    showroomSceneId: primaryTarget.scene.id,
    showroomHotspotId: primaryTarget.pin.id,
    showroomPinId: primaryTarget.pinId,
    showroomPinIds: pinTargets.map((target) => target.pinId),
  };
}
