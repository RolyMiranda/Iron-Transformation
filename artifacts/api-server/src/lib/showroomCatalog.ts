import { asc, eq } from "drizzle-orm";
import { db, doorModelsTable, gateCatalogTable, stairRailingCatalogTable, productsTable } from "@workspace/db";

/** Negative IDs namespace the three independent catalogs without colliding with shop IDs. */
export async function showroomCatalog() {
  const [doors, gates, railings, products] = await Promise.all([
    db.select().from(doorModelsTable).where(eq(doorModelsTable.isActive, true)).orderBy(asc(doorModelsTable.sortOrder), asc(doorModelsTable.id)),
    db.select().from(gateCatalogTable).where(eq(gateCatalogTable.isActive, true)).orderBy(asc(gateCatalogTable.sortOrder), asc(gateCatalogTable.id)),
    db.select().from(stairRailingCatalogTable).where(eq(stairRailingCatalogTable.isActive, true)).orderBy(asc(stairRailingCatalogTable.sortOrder), asc(stairRailingCatalogTable.id)),
    db.select().from(productsTable).where(eq(productsTable.isActive, true)),
  ]);
  const base = {
    style: "", material: "", finish: "", isCustom: true, isActive: true,
    isFeatured: false, isShopItem: false, isUpcoming: false, pickupOnly: false,
    identifierExists: false, condition: "new", availability: "in_stock",
  };
  return [
    ...doors.map((door) => ({
      ...base, id: -(door.id * 10 + 1), sourceId: door.id, sourceType: "door",
      name: door.name, slug: door.slug, category: "Doors",
      description: door.descriptionEn, descriptionEn: door.descriptionEn, descriptionEs: door.descriptionEs,
      imageUrls: door.imageUrls, price: door.basePrice, isFeatured: door.isFeatured,
      showroomHref: `/iron-doors?door=${encodeURIComponent(door.slug)}#door-configurator`,
    })),
    ...gates.map((gate) => ({
      ...base, id: -(gate.id * 10 + 2), sourceId: gate.id, sourceType: "gate",
      name: gate.nameEn || gate.name, slug: gate.slug, category: "Gates", material: gate.material || "",
      description: gate.descriptionEn, descriptionEn: gate.descriptionEn, descriptionEs: gate.descriptionEs,
      imageUrls: [gate.imageUrl, ...gate.detailImageUrls].filter(Boolean), isFeatured: gate.isFeatured,
      technicalSpecs: { technicalDescription: gate.detailsEn },
      showroomHref: `/gates/catalog/${encodeURIComponent(gate.slug)}`,
    })),
    ...railings.map((railing) => ({
      ...base, id: -(railing.id * 10 + 3), sourceId: railing.id, sourceType: "stair-railing",
      name: railing.nameEn || railing.name, slug: railing.slug, category: "Railings", material: railing.material || "",
      description: railing.descriptionEn, descriptionEn: railing.descriptionEn, descriptionEs: railing.descriptionEs,
      imageUrls: [railing.imageUrl, ...railing.detailImageUrls].filter(Boolean), isFeatured: railing.isFeatured,
      technicalSpecs: { technicalDescription: railing.detailsEn },
      showroomHref: `/railings/catalog/${encodeURIComponent(railing.slug)}`,
    })),
    // Dedicated categories must never fall back to unrelated generic products.
    ...products.filter((product) => !/door|gate|railing/i.test(product.category)).map((product) => ({
      ...product, sourceId: product.id, sourceType: "product",
    })),
  ];
}
