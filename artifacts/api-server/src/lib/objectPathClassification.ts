import {
  db,
  clientUploadedFiles,
  directWorkers,
  doorModelsTable,
  doorOptionsTable,
  fenceCatalogTable,
  gateCatalogTable,
  heroSlidesTable,
  homeGalleryImagesTable,
  homeReelsTable,
  marketingPostsTable,
  ornamentTechnicalSheetsTable,
  portfolioTable,
  productsTable,
  projectFilesTable,
  quotesTable,
  seoImageAltsTable,
  seoPagesTable,
  seoSettingsTable,
  sitePagesTable,
  stairRailingCatalogTable,
} from "@workspace/db";
import { eq } from "drizzle-orm";
import { normalizeStoredObjectPath } from "./uploadValidation";

interface ObjectPathSets {
  publicPaths: Set<string>;
  privatePaths: Set<string>;
  expiresAt: number;
}

const CACHE_TTL_MS = 15_000;
let cached: ObjectPathSets | undefined;
let pending: Promise<ObjectPathSets> | undefined;

function collectPaths(value: unknown, output: Set<string>): void {
  if (typeof value === "string") {
    const path = normalizeStoredObjectPath(value);
    if (path) output.add(path);
    return;
  }
  if (Array.isArray(value)) {
    for (const item of value) collectPaths(item, output);
    return;
  }
  if (value && typeof value === "object") {
    for (const item of Object.values(value)) collectPaths(item, output);
  }
}

async function loadObjectPathSets(): Promise<ObjectPathSets> {
  const [
    heroRows,
    portfolioRows,
    productRows,
    doorRows,
    doorOptionRows,
    gateRows,
    fenceRows,
    railingRows,
    technicalSheetRows,
    galleryRows,
    reelRows,
    marketingRows,
    seoPageRows,
    seoSettingsRows,
    seoAltRows,
    sitePageRows,
    quoteRows,
    clientFileRows,
    projectFileRows,
    workerRows,
    fencePlanRows,
    railingPlanRows,
  ] = await Promise.all([
    db.select({ imageUrl: heroSlidesTable.imageUrl }).from(heroSlidesTable).where(eq(heroSlidesTable.isActive, true)),
    db.select({
      galleryImages: portfolioTable.galleryImages,
      beforeImages: portfolioTable.beforeImages,
      afterImages: portfolioTable.afterImages,
      mapImageUrl: portfolioTable.mapImageUrl,
    }).from(portfolioTable),
    db.select({ imageUrls: productsTable.imageUrls }).from(productsTable).where(eq(productsTable.isActive, true)),
    db.select({ imageUrls: doorModelsTable.imageUrls }).from(doorModelsTable).where(eq(doorModelsTable.isActive, true)),
    db.select({ imageUrl: doorOptionsTable.imageUrl }).from(doorOptionsTable).where(eq(doorOptionsTable.isActive, true)),
    db.select({
      imageUrl: gateCatalogTable.imageUrl,
      detailImageUrls: gateCatalogTable.detailImageUrls,
      developmentImageUrls: gateCatalogTable.developmentImageUrls,
    }).from(gateCatalogTable).where(eq(gateCatalogTable.isActive, true)),
    db.select({
      imageUrl: fenceCatalogTable.imageUrl,
      detailImageUrls: fenceCatalogTable.detailImageUrls,
    }).from(fenceCatalogTable).where(eq(fenceCatalogTable.isActive, true)),
    db.select({
      imageUrl: stairRailingCatalogTable.imageUrl,
      detailImageUrls: stairRailingCatalogTable.detailImageUrls,
    }).from(stairRailingCatalogTable).where(eq(stairRailingCatalogTable.isActive, true)),
    db.select({ imageUrls: ornamentTechnicalSheetsTable.imageUrls })
      .from(ornamentTechnicalSheetsTable)
      .where(eq(ornamentTechnicalSheetsTable.isActive, true)),
    db.select({ imageUrl: homeGalleryImagesTable.imageUrl })
      .from(homeGalleryImagesTable)
      .where(eq(homeGalleryImagesTable.isActive, true)),
    db.select({ videoUrl: homeReelsTable.videoUrl, posterUrl: homeReelsTable.posterUrl })
      .from(homeReelsTable)
      .where(eq(homeReelsTable.isActive, true)),
    db.select({ imageUrl: marketingPostsTable.imageUrl })
      .from(marketingPostsTable)
      .where(eq(marketingPostsTable.isActive, true)),
    db.select({ ogImage: seoPagesTable.ogImage, schemaMarkup: seoPagesTable.schemaMarkup }).from(seoPagesTable),
    db.select({
      defaultOgImage: seoSettingsTable.defaultOgImage,
      publicLogoUrl: seoSettingsTable.publicLogoUrl,
      faviconUrl: seoSettingsTable.faviconUrl,
    }).from(seoSettingsTable),
    db.select({ imageUrl: seoImageAltsTable.imageUrl }).from(seoImageAltsTable),
    db.select({ content: sitePagesTable.content }).from(sitePagesTable).where(eq(sitePagesTable.isActive, true)),
    db.select({ imageUrls: quotesTable.imageUrls }).from(quotesTable),
    db.select({ objectPath: clientUploadedFiles.objectPath }).from(clientUploadedFiles),
    db.select({ objectPath: projectFilesTable.objectPath }).from(projectFilesTable),
    db.select({ objectPath: directWorkers.idDocumentObjectPath }).from(directWorkers),
    db.select({ objectPath: fenceCatalogTable.constructionPlanObjectPath }).from(fenceCatalogTable),
    db.select({ objectPath: stairRailingCatalogTable.constructionPlanObjectPath }).from(stairRailingCatalogTable),
  ]);

  const publicPaths = new Set<string>();
  const privatePaths = new Set<string>();
  for (const group of [
    heroRows, portfolioRows, productRows, doorRows, doorOptionRows, gateRows,
    fenceRows, railingRows, technicalSheetRows, galleryRows, reelRows,
    marketingRows, seoPageRows, seoSettingsRows, seoAltRows, sitePageRows,
  ]) {
    collectPaths(group, publicPaths);
  }
  for (const group of [
    quoteRows, clientFileRows, projectFileRows, workerRows, fencePlanRows, railingPlanRows,
  ]) {
    collectPaths(group, privatePaths);
  }

  return {
    publicPaths,
    privatePaths,
    expiresAt: Date.now() + CACHE_TTL_MS,
  };
}

async function getObjectPathSets(): Promise<ObjectPathSets> {
  if (cached && cached.expiresAt > Date.now()) return cached;
  if (!pending) {
    pending = loadObjectPathSets().then((sets) => {
      cached = sets;
      return sets;
    }).finally(() => {
      pending = undefined;
    });
  }
  return pending;
}

export async function isPublicObjectPath(objectPath: string): Promise<boolean> {
  if (objectPath.startsWith("/objects/public/site/")) return true;
  if (objectPath.startsWith("/objects/private/")) return false;
  const sets = await getObjectPathSets();
  return sets.publicPaths.has(objectPath) && !sets.privatePaths.has(objectPath);
}

export async function isPrivateObjectPath(objectPath: string): Promise<boolean> {
  if (objectPath.startsWith("/objects/private/")) return true;
  const sets = await getObjectPathSets();
  return sets.privatePaths.has(objectPath);
}