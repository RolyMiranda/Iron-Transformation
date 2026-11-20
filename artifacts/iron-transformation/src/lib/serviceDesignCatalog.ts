import type { ListShowroomProducts200Item } from "@workspace/api-client-react";
import type { ShowroomData, ShowroomProduct } from "../pages/showroom/model";
import { productMatchesHotspot, withShowroomFamilyPins } from "../pages/showroom/membership";
import { englishImageAlt } from "./englishImageAlt";

export type ServiceDesignCategory = "gates" | "fencing" | "railings" | "stairs" | "iron-doors";

const CATEGORIES: Record<ServiceDesignCategory, string> = {
  gates: "Gates",
  fencing: "Fencing",
  railings: "Railings",
  stairs: "Railings",
  "iron-doors": "Doors",
};

type CatalogSource = ListShowroomProducts200Item & {
  nameEn?: string | null;
  nameEs?: string | null;
  descriptionEn?: string | null;
  descriptionEs?: string | null;
  showroomSubcategory?: string;
  showroomPinId?: string;
  showroomPinIds?: string[];
};

/**
 * Service pages show the entire active product family, independent of which
 * products have been assigned to showroom pins. Entrance doors and stair
 * designs retain their narrower, intentional pin-based classification.
 * The API has already sorted the feed by upload date, newest first.
 */
export function serviceDesignCatalog(
  products: ListShowroomProducts200Item[],
  showroom: ShowroomData | undefined,
  service: ServiceDesignCategory,
  spanish = false,
): Array<ShowroomProduct & { showroomPinIds?: string[] }> {
  const presentations = new Map(showroom?.productPresentations?.map((item) => [item.productId, item]) ?? []);
  const category = CATEGORIES[service];
  const destination = withShowroomFamilyPins(
    { category, productIds: [] as number[] },
    showroom?.scenes ?? [],
  );
  const membership = showroom?.scenes.length ? destination : { category, productIds: [] as number[] };
  // Stairs has its own showroom room, while Railings is the broader family.
  // Derive its membership from the room's current pins, not product names.
  const stairPins = showroom?.scenes.flatMap((scene) => scene.hotspots
    .filter((pin) => pin.visible && pin.category.toLowerCase() === "railings"
      && (scene.id === "stairs" || scene.anchor === "stairs" || pin.subcategory === "Exterior Stairs"))
    .map((pin) => ({ ...pin, showroomPinId: `${scene.id}:${pin.id}` }))) ?? [];
  const seen = new Set<number>();

  return products.flatMap((raw) => {
    if (raw.isActive === false || seen.has(raw.id)) return [];
    seen.add(raw.id);
    const source = raw as CatalogSource;
    const presentation = presentations.get(raw.id);
    const product: ShowroomProduct & { showroomPinIds?: string[] } = {
      ...raw,
      name: (spanish ? presentation?.nameI18n?.es || source.nameEs : presentation?.nameI18n?.en || source.nameEn)?.trim() || raw.name,
      description: (spanish ? presentation?.descriptionI18n?.es || source.descriptionEs : presentation?.descriptionI18n?.en || source.descriptionEn)?.trim() || raw.description,
      imageAltEn: englishImageAlt({ ...source, descriptionEn: presentation?.descriptionI18n?.en || source.descriptionEn }),
      imageUrls: presentation?.imageUrls?.length ? presentation.imageUrls : raw.imageUrls,
      style: presentation?.style ?? raw.style,
      showroomSubcategory: source.showroomSubcategory || presentation?.subcategory,
      showroomPinId: source.showroomPinId,
      showroomPinIds: source.showroomPinIds,
      showroomManualPinIds: presentation?.pinIds,
    };
    const belongs = service === "stairs"
      ? stairPins.some((pin) => productMatchesHotspot(product, pin))
        || (source.sourceType === "stair-railing" && product.showroomManualPinIds === undefined)
      : service === "iron-doors"
        ? productMatchesHotspot(product, membership)
        : raw.category.trim().toLocaleLowerCase() === category.toLocaleLowerCase();
    return belongs ? [product] : [];
  });
}

export function searchServiceDesigns(products: ShowroomProduct[], search: string, style: string) {
  const normalize = (value: string) => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase();
  const query = normalize(search.trim());
  return products.filter((product) => (
    (!style || normalize(product.style || "") === normalize(style))
    && (!query || normalize([product.name, product.description, product.material, product.style].filter(Boolean).join(" ")).includes(query))
  ));
}
