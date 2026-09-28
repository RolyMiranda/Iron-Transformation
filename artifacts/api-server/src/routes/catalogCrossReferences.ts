import { and, asc, eq } from "drizzle-orm";
import { Router, type IRouter } from "express";
import {
  db,
  doorOptionsTable,
  fenceCatalogTable,
  gateCatalogTable,
  productsTable,
  stairRailingCatalogTable,
} from "@workspace/db";
import {
  GetCatalogCrossReferencesQueryParams,
  GetCatalogCrossReferencesResponse,
  type CatalogCrossReference,
} from "@workspace/api-zod";
import { publicProductSlug } from "../lib/seoSlug";
import {
  normalizeCatalogName,
  normalizedMaterialKeys,
  sharedMaterialKey,
} from "../lib/catalogCrossReferenceRules";

const router: IRouter = Router();

type ReferenceType = CatalogCrossReference["type"];
type SourceType = "product" | "gate" | "fence" | "stair-railing" | "door-ornaments";
type ReferenceCandidate = {
  id: number;
  type: ReferenceType;
  slug: string;
  title: string;
  titleEn: string | null;
  titleEs: string | null;
  category: string;
  imageUrl: string | null;
  material: string | null;
  href: string;
};

function makeReference(
  candidate: ReferenceCandidate,
  matchAttribute: CatalogCrossReference["matchAttribute"],
  matchValue: string,
): CatalogCrossReference {
  return { ...candidate, matchAttribute, matchValue };
}

function catalogName(
  name: string,
  nameEn: string | null,
  nameEs: string | null,
): Pick<ReferenceCandidate, "title" | "titleEn" | "titleEs"> {
  return { title: name, titleEn: nameEn, titleEs: nameEs };
}

function firstProductImage(imageUrls: string[] | null | undefined): string | null {
  return imageUrls?.find((imageUrl) => imageUrl.trim()) ?? null;
}

function limitByType(references: CatalogCrossReference[]): CatalogCrossReference[] {
  const counts = new Map<ReferenceType, number>();
  return references.filter((reference) => {
    const count = counts.get(reference.type) ?? 0;
    if (count >= 2) return false;
    counts.set(reference.type, count + 1);
    return true;
  }).slice(0, 8);
}

router.get("/catalog-cross-references", async (req, res): Promise<void> => {
  const parsed = GetCatalogCrossReferencesQueryParams.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { sourceType, sourceSlug } = parsed.data;
  if (sourceType !== "door-ornaments" && !sourceSlug?.trim()) {
    res.status(400).json({ error: "sourceSlug is required for this sourceType" });
    return;
  }

  if (sourceType === "door-ornaments") {
    const [options, products] = await Promise.all([
      db.select({ name: doorOptionsTable.name })
        .from(doorOptionsTable)
        .where(and(eq(doorOptionsTable.isActive, true), eq(doorOptionsTable.optionType, "ornament")))
        .orderBy(asc(doorOptionsTable.sortOrder), asc(doorOptionsTable.id)),
      db.select().from(productsTable)
        .where(eq(productsTable.isActive, true))
        .orderBy(asc(productsTable.id)),
    ]);

    const optionNames = new Set(options.map((option) => normalizeCatalogName(option.name)).filter(Boolean));
    const matches = products.flatMap((product) => {
      const normalizedName = normalizeCatalogName(product.name);
      if (!normalizedName || !optionNames.has(normalizedName)) return [];
      const slug = publicProductSlug(product);
      return [makeReference({
        id: product.id,
        type: "product",
        slug,
        title: product.name,
        titleEn: null,
        titleEs: null,
        category: product.category,
        imageUrl: firstProductImage(product.imageUrls),
        material: product.material || null,
        href: `/catalog/${encodeURIComponent(slug)}`,
      }, "option-name", product.name)];
    });

    res.json(GetCatalogCrossReferencesResponse.parse({
      sourceType,
      sourceSlug: null,
      matches: limitByType(matches),
    }));
    return;
  }

  let sourceMaterial: string | null = null;
  let sourceProductCategory: string | null = null;
  let sourceProductId: number | null = null;
  const slug = sourceSlug!.trim();

  if (sourceType === "product") {
    const [source] = await db.select({
      id: productsTable.id,
      material: productsTable.material,
      category: productsTable.category,
    }).from(productsTable)
      .where(and(eq(productsTable.slug, slug), eq(productsTable.isActive, true)))
      .limit(1);
    if (!source) {
      res.status(404).json({ error: "Source product not found" });
      return;
    }
    sourceMaterial = source.material;
    sourceProductCategory = normalizeCatalogName(source.category);
    sourceProductId = source.id;
  } else if (sourceType === "gate") {
    const [source] = await db.select({ material: gateCatalogTable.material }).from(gateCatalogTable)
      .where(and(eq(gateCatalogTable.slug, slug), eq(gateCatalogTable.isActive, true))).limit(1);
    if (!source) {
      res.status(404).json({ error: "Source gate design not found" });
      return;
    }
    sourceMaterial = source.material;
  } else if (sourceType === "fence") {
    const [source] = await db.select({ material: fenceCatalogTable.material }).from(fenceCatalogTable)
      .where(and(eq(fenceCatalogTable.slug, slug), eq(fenceCatalogTable.isActive, true))).limit(1);
    if (!source) {
      res.status(404).json({ error: "Source fence design not found" });
      return;
    }
    sourceMaterial = source.material;
  } else {
    const [source] = await db.select({ material: stairRailingCatalogTable.material }).from(stairRailingCatalogTable)
      .where(and(eq(stairRailingCatalogTable.slug, slug), eq(stairRailingCatalogTable.isActive, true))).limit(1);
    if (!source) {
      res.status(404).json({ error: "Source stair railing design not found" });
      return;
    }
    sourceMaterial = source.material;
  }

  const sourceMaterialKeys = normalizedMaterialKeys(sourceMaterial);
  if (!sourceMaterialKeys.length) {
    res.json(GetCatalogCrossReferencesResponse.parse({ sourceType, sourceSlug: slug, matches: [] }));
    return;
  }

  const [products, gates, fences, stairRailings] = await Promise.all([
    db.select().from(productsTable).where(eq(productsTable.isActive, true)).orderBy(asc(productsTable.id)),
    db.select().from(gateCatalogTable).where(eq(gateCatalogTable.isActive, true)).orderBy(asc(gateCatalogTable.sortOrder), asc(gateCatalogTable.id)),
    db.select().from(fenceCatalogTable).where(eq(fenceCatalogTable.isActive, true)).orderBy(asc(fenceCatalogTable.sortOrder), asc(fenceCatalogTable.id)),
    db.select().from(stairRailingCatalogTable).where(eq(stairRailingCatalogTable.isActive, true)).orderBy(asc(stairRailingCatalogTable.sortOrder), asc(stairRailingCatalogTable.id)),
  ]);

  const matches: CatalogCrossReference[] = [];
  for (const product of products) {
    if (product.id === sourceProductId || normalizeCatalogName(product.category) === sourceProductCategory) continue;
    const match = sharedMaterialKey(sourceMaterial, product.material);
    if (!match) continue;
    const productSlug = publicProductSlug(product);
    matches.push(makeReference({
      id: product.id,
      type: "product",
      slug: productSlug,
      title: product.name,
      titleEn: null,
      titleEs: null,
      category: product.category,
      imageUrl: firstProductImage(product.imageUrls),
      material: product.material || null,
      href: `/catalog/${encodeURIComponent(productSlug)}`,
    }, "material", match));
  }
  for (const gate of gates) {
    if (sourceType === "gate") continue;
    const match = sharedMaterialKey(sourceMaterial, gate.material);
    if (!match) continue;
    matches.push(makeReference({
      id: gate.id,
      type: "gate",
      slug: gate.slug,
      ...catalogName(gate.name, gate.nameEn, gate.nameEs),
      category: "Gates",
      imageUrl: gate.imageUrl,
      material: gate.material,
      href: `/gates/catalog/${encodeURIComponent(gate.slug)}`,
    }, "material", match));
  }
  for (const fence of fences) {
    if (sourceType === "fence") continue;
    const match = sharedMaterialKey(sourceMaterial, fence.material);
    if (!match) continue;
    matches.push(makeReference({
      id: fence.id,
      type: "fence",
      slug: fence.slug,
      ...catalogName(fence.name, fence.nameEn, fence.nameEs),
      category: "Fencing",
      imageUrl: fence.imageUrl,
      material: fence.material,
      href: `/fencing/catalog/${encodeURIComponent(fence.slug)}`,
    }, "material", match));
  }
  for (const railing of stairRailings) {
    if (sourceType === "stair-railing") continue;
    const match = sharedMaterialKey(sourceMaterial, railing.material);
    if (!match) continue;
    matches.push(makeReference({
      id: railing.id,
      type: "stair-railing",
      slug: railing.slug,
      ...catalogName(railing.name, railing.nameEn, railing.nameEs),
      category: "Stair railings",
      imageUrl: railing.imageUrl,
      material: railing.material,
      href: `/railings/catalog/${encodeURIComponent(railing.slug)}`,
    }, "material", match));
  }

  res.json(GetCatalogCrossReferencesResponse.parse({
    sourceType,
    sourceSlug: slug,
    matches: limitByType(matches),
  }));
});

export default router;