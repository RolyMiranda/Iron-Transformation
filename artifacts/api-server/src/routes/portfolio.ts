import { Router, type IRouter } from "express";
import { eq, and, desc, isNotNull, inArray, not, type SQL } from "drizzle-orm";
import {
  db,
  portfolioTable,
  portfolioCollectionsTable,
  portfolioProjectCollectionsTable,
  productsTable,
  systemSettingsTable,
  sitePagesTable,
  sitePageProjectsTable,
} from "@workspace/db";
import {
  ListPortfolioQueryParams,
  GetPortfolioProjectParams,
} from "@workspace/api-zod";
import { z } from "zod";
import { adminAuth } from "../middleware/adminAuth";
import { isLegacyNumericSlug, publicProjectSlug, publicProductSlug, slugify } from "../lib/seoSlug";
import { PAGE_CATALOG } from "./siteContent";
import { publishPortfolioProjectToGoogleBusinessProfile } from "../lib/googleBusinessProfile";
import { logger } from "../lib/logger";
import {
  didPortfolioMapGeocodeTargetChange,
  portfolioMapGeocodeAddress,
} from "../lib/portfolioMapGeocode";

const router: IRouter = Router();
const NumericPortfolioIdParams = z.object({ id: z.coerce.number().int().positive() });
const NumericCollectionIdParams = z.object({ id: z.coerce.number().int().positive() });
const AddressSuggestionsQuery = z.object({
  q: z.string().trim().min(3).max(120),
  mode: z.enum(["address", "postal_code"]).optional().default("address"),
});

type NominatimAddress = {
  house_number?: string;
  road?: string;
  pedestrian?: string;
  neighbourhood?: string;
  suburb?: string;
  city?: string;
  town?: string;
  village?: string;
  county?: string;
  state?: string;
  postcode?: string;
};

type NominatimResult = {
  display_name?: string;
  lat?: string;
  lon?: string;
  address?: NominatimAddress;
};

type AddressSuggestion = {
  displayName: string;
  streetAddress: string | null;
  area: string | null;
  city: string | null;
  state: string | null;
  postalCode: string | null;
  latitude: number | null;
  longitude: number | null;
};

const addressSuggestionCache = new Map<string, { expiresAt: number; data: AddressSuggestion[] }>();

const PortfolioBodyObject = z.object({
  title: z.string().min(1, "Title is required"),
  titleEn: z.string().trim().max(160).optional().nullable(),
  titleEs: z.string().trim().max(160).optional().nullable(),
  type: z.string().min(1, "Type is required"),
  style: z.string().min(1, "Style is required"),
  material: z.string().min(1, "Material is required"),
  city: z.string().trim().max(120),
  description: z.string().optional().nullable(),
  descriptionEn: z.string().trim().max(2000).optional().nullable(),
  descriptionEs: z.string().trim().max(2000).optional().nullable(),
  challenge: z.string().optional().nullable(),
  showroomSceneId: z.string().trim().max(80).optional().nullable(),
  showroomHotspotId: z.string().trim().max(80).optional().nullable(),
  showroomPinIds: z.array(z.string().trim().min(1).max(160)).max(40).optional().default([]),
  showroomImageViews: z.array(z.object({
    imageUrl: z.string().max(2048),
    type: z.enum(["product", "installed", "details", "assembly", "pattern", "unknown"]),
  }).strict()).max(40).optional().default([]),
  galleryImages: z.array(z.string()).optional().default([]),
  beforeImages: z.array(z.string()).optional().default([]),
  afterImages: z.array(z.string()).optional().default([]),
  isAwarded: z.boolean().optional().default(false),
  relatedProductId: z.number().optional().nullable(),
  installationStatus: z.enum(["planned", "in_progress", "completed"]).optional().default("planned"),
  completedAt: z.coerce.date().optional().nullable(),
  mapPublished: z.boolean().optional().default(false),
  mapAddress: z.string().optional().nullable(),
  mapNeighborhood: z.string().optional().nullable(),
  mapPostalCodePartial: z.string().regex(/^\d{3,5}(?:-\d{1,4})?$/, "Use a partial ZIP code, such as 337 or 3370").optional().nullable(),
  mapLatitude: z.number().min(-90).max(90).optional().nullable(),
  mapLongitude: z.number().min(-180).max(180).optional().nullable(),
  mapTitle: z.string().optional().nullable(),
  mapDescription: z.string().optional().nullable(),
  mapImageUrl: z.string().min(1).optional().nullable(),
  googleMapsUrl: z.string().url().optional().nullable(),
  mapSeoTitle: z.string().optional().nullable(),
  mapSeoDescription: z.string().optional().nullable(),
  collectionSlugs: z.array(z.string().min(1)).optional().default([]),
  pageSlugs: z.array(z.string().min(1)).optional().default([]),
});
const PortfolioBody = PortfolioBodyObject.superRefine((project, context) => {
  if (Boolean(project.showroomSceneId) !== Boolean(project.showroomHotspotId)) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["showroomHotspotId"],
      message: "A showroom assignment needs both a scene and a pin.",
    });
  }
  if (project.showroomPinIds.length > 0) {
    if (!project.showroomSceneId || !project.showroomHotspotId) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["showroomPinIds"],
        message: "A multi-pin showroom assignment needs a primary scene and pin.",
      });
    } else if (!project.showroomPinIds.includes(`${project.showroomSceneId}:${project.showroomHotspotId}`)) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["showroomPinIds"],
        message: "The primary showroom pin must be included in the assigned pins.",
      });
    }
    if (new Set(project.showroomPinIds).size !== project.showroomPinIds.length) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["showroomPinIds"],
        message: "A showroom pin can only be assigned once per portfolio work item.",
      });
    }
  }
  if (!project.city.trim() && (project.installationStatus !== "planned" || project.mapPublished)) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["city"],
      message: "City is required for active installations and map entries.",
    });
  }
});

const MapUpdateBody = z.object({
  title: z.string().min(1, "Title is required").optional(),
  titleEn: z.string().trim().max(160).optional().nullable(),
  titleEs: z.string().trim().max(160).optional().nullable(),
  type: z.string().min(1, "Type is required").optional(),
  style: z.string().min(1, "Style is required").optional(),
  material: z.string().min(1, "Material is required").optional(),
  city: z.string().min(1, "City is required").optional(),
  description: z.string().optional().nullable(),
  descriptionEn: z.string().trim().max(2000).optional().nullable(),
  descriptionEs: z.string().trim().max(2000).optional().nullable(),
  challenge: z.string().optional().nullable(),
  showroomSceneId: z.string().trim().max(80).optional().nullable(),
  showroomHotspotId: z.string().trim().max(80).optional().nullable(),
  showroomPinIds: z.array(z.string().trim().min(1).max(160)).max(40).optional(),
  showroomImageViews: z.array(z.object({
    imageUrl: z.string().max(2048),
    type: z.enum(["product", "installed", "details", "assembly", "pattern", "unknown"]),
  }).strict()).max(40).optional(),
  galleryImages: z.array(z.string()).optional(),
  beforeImages: z.array(z.string()).optional(),
  afterImages: z.array(z.string()).optional(),
  isAwarded: z.boolean().optional(),
  relatedProductId: z.number().optional().nullable(),
  installationStatus: z.enum(["planned", "in_progress", "completed"]).optional(),
  completedAt: z.coerce.date().optional().nullable(),
  mapPublished: z.boolean().optional(),
  mapAddress: z.string().optional().nullable(),
  mapNeighborhood: z.string().optional().nullable(),
  mapPostalCodePartial: z.string().regex(/^\d{3,5}(?:-\d{1,4})?$/, "Use a partial ZIP code, such as 337 or 3370").optional().nullable(),
  mapLatitude: z.number().min(-90).max(90).optional().nullable(),
  mapLongitude: z.number().min(-180).max(180).optional().nullable(),
  mapTitle: z.string().optional().nullable(),
  mapDescription: z.string().optional().nullable(),
  mapImageUrl: z.string().min(1).optional().nullable(),
  googleMapsUrl: z.string().url().optional().nullable(),
  mapSeoTitle: z.string().optional().nullable(),
  mapSeoDescription: z.string().optional().nullable(),
  collectionSlugs: z.array(z.string().min(1)).optional(),
  pageSlugs: z.array(z.string().min(1)).optional(),
});

const CollectionBody = z.object({
  slug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use a lowercase URL slug"),
  nameEn: z.string().min(1, "English name is required"),
  nameEs: z.string().min(1, "Spanish name is required"),
  sortOrder: z.number().int().optional().default(0),
  isActive: z.boolean().optional().default(true),
});

function publicLocationLabel(project: Pick<typeof portfolioTable.$inferSelect, "city" | "mapNeighborhood" | "mapPostalCodePartial">): string {
  return [project.mapNeighborhood, project.city, project.mapPostalCodePartial]
    .filter(Boolean)
    .join(", ");
}

function mapsUrlForAddress(address: string | null | undefined): string | null {
  if (!address?.trim()) return null;
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address.trim())}`;
}

async function geocodePublicAddress(address: string): Promise<{ latitude: number; longitude: number } | null> {
  try {
    const url = new URL("https://nominatim.openstreetmap.org/search");
    url.searchParams.set("format", "jsonv2");
    url.searchParams.set("limit", "1");
    url.searchParams.set("countrycodes", "us");
    url.searchParams.set("q", `${address}, Florida, USA`);
    const response = await fetch(url, {
      headers: { "User-Agent": "Iron Transformation public work map/1.0" },
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) return null;
    const results = await response.json() as Array<{ lat?: string; lon?: string }>;
    const latitude = Number(results[0]?.lat);
    const longitude = Number(results[0]?.lon);
    return Number.isFinite(latitude) && Number.isFinite(longitude) ? { latitude, longitude } : null;
  } catch {
    return null;
  }
}

async function fetchAddressSuggestions(
  query: string,
  mode: "address" | "postal_code",
): Promise<AddressSuggestion[]> {
  const cacheKey = `${mode}:${query.toLowerCase()}`;
  const cached = addressSuggestionCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) return cached.data;

  const url = new URL("https://nominatim.openstreetmap.org/search");
  url.searchParams.set("format", "jsonv2");
  url.searchParams.set("addressdetails", "1");
  url.searchParams.set("limit", "5");
  url.searchParams.set("countrycodes", "us");
  url.searchParams.set("q", `${query}, Florida, USA`);

  const response = await fetch(url, {
    headers: { "User-Agent": "Iron Transformation admin address search/1.0" },
    signal: AbortSignal.timeout(5000),
  });
  if (!response.ok) throw new Error(`Address provider returned ${response.status}`);

  const results = await response.json() as NominatimResult[];
  const data = results
    .map((result): AddressSuggestion | null => {
      const address = result.address ?? {};
      const street = [address.house_number, address.road ?? address.pedestrian]
        .filter(Boolean)
        .join(" ");
      const area = address.neighbourhood ?? address.suburb ?? address.county ?? null;
      const city = address.city ?? address.town ?? address.village ?? null;
      const latitude = Number(result.lat);
      const longitude = Number(result.lon);
      return result.display_name?.trim()
        ? {
            displayName: result.display_name.trim(),
            streetAddress: street || null,
            area,
            city,
            state: address.state ?? null,
            postalCode: address.postcode ?? null,
            latitude: Number.isFinite(latitude) ? latitude : null,
            longitude: Number.isFinite(longitude) ? longitude : null,
          }
        : null;
    })
    .filter((suggestion): suggestion is AddressSuggestion => Boolean(suggestion));

  addressSuggestionCache.set(cacheKey, { expiresAt: Date.now() + 5 * 60 * 1000, data });
  if (addressSuggestionCache.size > 200) {
    const firstKey = addressSuggestionCache.keys().next().value;
    if (firstKey) addressSuggestionCache.delete(firstKey);
  }
  return data;
}

function approximateCoordinate(value: number | null | undefined): number | null {
  return value == null ? null : Number(value.toFixed(3));
}

function toPublicProject(project: typeof portfolioTable.$inferSelect) {
  const publicLatitude = approximateCoordinate(project.mapLatitude);
  const publicLongitude = approximateCoordinate(project.mapLongitude);
  const publicArea = publicLocationLabel(project);
  return {
    ...project,
    mapAddress: publicArea || project.city,
    mapLatitude: publicLatitude,
    mapLongitude: publicLongitude,
    googleMapsUrl: mapsUrlForAddress(publicArea || project.city),
  };
}

/**
 * Compatibility bridge for the five legacy projects that predate the
 * portfolio collection tables in production. This is deliberately keyed by
 * the canonical public slug, not inferred from a title or type, and is used
 * only when that project has no persisted collection membership.
 */
const LEGACY_PROJECT_COLLECTIONS: Record<string, string[]> = {
  "south-tampa-estate-gate": ["gates"],
  "harbour-island-stair-railing": ["railings", "stairs"],
  "clearwater-beach-balcony": ["railings"],
  "sarasota-commercial-fence": ["fencing"],
  "st-petersburg-historic-entry": ["railings"],
};

async function attachCollectionSlugs<T extends typeof portfolioTable.$inferSelect>(projects: T[]) {
  if (!projects.length) return projects.map((project) => ({ ...project, collectionSlugs: [] as string[] }));
  const projectIds = projects.map((project) => project.id);
  const memberships = await db
    .select({
      projectId: portfolioProjectCollectionsTable.projectId,
      slug: portfolioCollectionsTable.slug,
      sortOrder: portfolioProjectCollectionsTable.sortOrder,
    })
    .from(portfolioProjectCollectionsTable)
    .innerJoin(
      portfolioCollectionsTable,
      eq(portfolioCollectionsTable.id, portfolioProjectCollectionsTable.collectionId),
    )
    .where(inArray(portfolioProjectCollectionsTable.projectId, projectIds));
  const byProject = new Map<number, Array<{ slug: string; sortOrder: number }>>();
  for (const membership of memberships) {
    const current = byProject.get(membership.projectId) ?? [];
    current.push({ slug: membership.slug, sortOrder: membership.sortOrder });
    byProject.set(membership.projectId, current);
  }
  return projects.map((project) => ({
    ...project,
    collectionSlugs: (() => {
      const persisted = (byProject.get(project.id) ?? [])
        .sort((a, b) => a.sortOrder - b.sortOrder || a.slug.localeCompare(b.slug))
        .map((membership) => membership.slug);
      return persisted.length > 0
        ? persisted
        : LEGACY_PROJECT_COLLECTIONS[publicProjectSlug(project)] ?? [];
    })(),
  }));
}

async function replaceProjectCollections(projectId: number, collectionSlugs: string[]) {
  const uniqueSlugs = [...new Set(collectionSlugs)];
  const collections = uniqueSlugs.length
    ? await db
      .select({ id: portfolioCollectionsTable.id, slug: portfolioCollectionsTable.slug })
      .from(portfolioCollectionsTable)
      .where(inArray(portfolioCollectionsTable.slug, uniqueSlugs))
    : [];
  if (collections.length !== uniqueSlugs.length) {
    const found = new Set(collections.map((collection) => collection.slug));
    const missing = uniqueSlugs.filter((slug) => !found.has(slug));
    throw new Error(`Unknown portfolio collection: ${missing.join(", ")}`);
  }
  await db.delete(portfolioProjectCollectionsTable)
    .where(eq(portfolioProjectCollectionsTable.projectId, projectId));
  if (collections.length) {
    await db.insert(portfolioProjectCollectionsTable).values(
      collections.map((collection) => ({ projectId, collectionId: collection.id })),
    );
  }
}

async function attachPageSlugs<T extends typeof portfolioTable.$inferSelect>(projects: T[]) {
  if (!projects.length) return projects.map((project) => ({ ...project, pageSlugs: [] as string[] }));
  const memberships = await db
    .select({
      projectId: sitePageProjectsTable.projectId,
      slug: sitePagesTable.slug,
    })
    .from(sitePageProjectsTable)
    .innerJoin(sitePagesTable, eq(sitePagesTable.id, sitePageProjectsTable.pageId))
    .where(inArray(sitePageProjectsTable.projectId, projects.map((project) => project.id)));
  const byProject = new Map<number, string[]>();
  for (const membership of memberships) {
    const current = byProject.get(membership.projectId) ?? [];
    current.push(membership.slug);
    byProject.set(membership.projectId, current);
  }
  return projects.map((project) => ({
    ...project,
    pageSlugs: [...new Set(byProject.get(project.id) ?? [])].sort(),
  }));
}

async function replaceProjectPages(projectId: number, pageSlugs: string[]) {
  const uniqueSlugs = [...new Set(pageSlugs)];
  let pages = uniqueSlugs.length
    ? await db
      .select({ id: sitePagesTable.id, slug: sitePagesTable.slug })
      .from(sitePagesTable)
      .where(inArray(sitePagesTable.slug, uniqueSlugs))
    : [];
  const found = new Set(pages.map((page) => page.slug));
  const missing = uniqueSlugs.filter((slug) => !found.has(slug));
  const missingCatalogEntries = missing.map((slug) => PAGE_CATALOG.find((entry) => entry.slug === slug)).filter(Boolean);
  if (missing.length !== missingCatalogEntries.length) {
    const unknown = missing.filter((slug) => !PAGE_CATALOG.some((entry) => entry.slug === slug));
    throw new Error(`Unknown public page: ${unknown.join(", ")}`);
  }
  if (missingCatalogEntries.length) {
    await db
      .insert(sitePagesTable)
      .values(missingCatalogEntries.map((entry) => ({
        pageType: entry!.pageType,
        slug: entry!.slug,
        nameEn: entry!.nameEn,
        nameEs: entry!.nameEs,
        canonicalPath: entry!.canonicalPath,
        content: {},
        isActive: true,
      })))
      .onConflictDoNothing({ target: sitePagesTable.slug });
    pages = await db
      .select({ id: sitePagesTable.id, slug: sitePagesTable.slug })
      .from(sitePagesTable)
      .where(inArray(sitePagesTable.slug, uniqueSlugs));
  }

  await db.transaction(async (tx) => {
    const existing = await tx
      .select({
        pageId: sitePageProjectsTable.pageId,
        sortOrder: sitePageProjectsTable.sortOrder,
        isFeatured: sitePageProjectsTable.isFeatured,
        isActive: sitePageProjectsTable.isActive,
      })
      .from(sitePageProjectsTable)
      .where(eq(sitePageProjectsTable.projectId, projectId));
    const existingByPage = new Map(existing.map((assignment) => [assignment.pageId, assignment]));
    const selectedPageIds = new Set(pages.map((page) => page.id));

    const deleteCondition = uniqueSlugs.length
      ? and(
        eq(sitePageProjectsTable.projectId, projectId),
        not(inArray(sitePageProjectsTable.pageId, Array.from(selectedPageIds))),
      )
      : eq(sitePageProjectsTable.projectId, projectId);
    await tx.delete(sitePageProjectsTable).where(deleteCondition);

    if (!uniqueSlugs.length) return;
    const maxSortOrder = existing.reduce((max, assignment) => Math.max(max, assignment.sortOrder), -1);
    const rows = pages
      .filter((page) => !existingByPage.has(page.id))
      .map((page, index) => ({
        pageId: page.id,
        projectId,
        sortOrder: maxSortOrder + index + 1,
        isFeatured: false,
        isActive: true,
      }));
    if (rows.length) await tx.insert(sitePageProjectsTable).values(rows);
  });
}

async function listPublicPortfolio(req: any, res: any): Promise<void> {
  const query = ListPortfolioQueryParams.safeParse(req.query);
  if (!query.success) {
    res.status(400).json({ error: query.error.message });
    return;
  }
  const { type, city } = query.data;
  const conditions: SQL[] = [];
  if (type) conditions.push(eq(portfolioTable.type, type));
  if (city) conditions.push(eq(portfolioTable.city, city));
  const projects = await db
    .select()
    .from(portfolioTable)
    .where(conditions.length ? and(...conditions) : undefined)
    .orderBy(desc(portfolioTable.createdAt), desc(portfolioTable.id));
  const relatedProductIds = projects.flatMap((project) => project.relatedProductId ? [project.relatedProductId] : []);
  const relatedProducts = relatedProductIds.length
    ? await db.select({ id: productsTable.id, slug: productsTable.slug, name: productsTable.name }).from(productsTable)
    : [];
  const productSlugs = new Map(relatedProducts.map((product) => [product.id, publicProductSlug(product)]));
  const projectsWithCollections = await attachCollectionSlugs(projects);
  res.json(projectsWithCollections.map((project) => ({
    ...toPublicProject(project),
    slug: publicProjectSlug(project),
    relatedProductSlug: project.relatedProductId ? productSlugs.get(project.relatedProductId) ?? null : null,
  })));
}

async function listPublicPortfolioCollections(_req: any, res: any): Promise<void> {
  const collections = await db
    .select()
    .from(portfolioCollectionsTable)
    .where(eq(portfolioCollectionsTable.isActive, true))
    .orderBy(portfolioCollectionsTable.sortOrder, portfolioCollectionsTable.nameEn);
  res.json(collections);
}

async function getPublicPortfolioProject(req: any, res: any): Promise<void> {
  const params = GetPortfolioProjectParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const requestedSlug = params.data.slug;
  let [project] = isLegacyNumericSlug(requestedSlug)
    ? await db.select().from(portfolioTable).where(eq(portfolioTable.id, Number(requestedSlug)))
    : await db.select().from(portfolioTable).where(eq(portfolioTable.slug, requestedSlug));
  if (!project && !isLegacyNumericSlug(requestedSlug)) {
    const candidates = await db.select().from(portfolioTable);
    const matchedProject = candidates.find((candidate) =>
      publicProjectSlug(candidate) === requestedSlug || slugify(candidate.title) === requestedSlug
    );
    if (matchedProject) project = matchedProject;
  }
  if (!project) {
    res.status(404).json({ error: "Portfolio project not found" });
    return;
  }
  let relatedProductSlug: string | null = null;
  if (project.relatedProductId) {
    const [relatedProduct] = await db.select({ slug: productsTable.slug, name: productsTable.name }).from(productsTable).where(eq(productsTable.id, project.relatedProductId));
    relatedProductSlug = relatedProduct ? publicProductSlug(relatedProduct) : null;
  }
  const [projectWithCollections] = await attachCollectionSlugs([project]);
  res.json({ ...toPublicProject(projectWithCollections), slug: publicProjectSlug(project), relatedProductSlug });
}

async function listPublicPortfolioMap(_req: any, res: any): Promise<void> {
  const [mapSetting] = await db
    .select({ value: systemSettingsTable.value })
    .from(systemSettingsTable)
    .where(eq(systemSettingsTable.key, "maps_enabled"));
  if (mapSetting?.value !== "true") {
    res.json([]);
    return;
  }
  const projects = await db
    .select()
    .from(portfolioTable)
    .where(and(
      eq(portfolioTable.installationStatus, "completed"),
      eq(portfolioTable.mapPublished, true),
      isNotNull(portfolioTable.mapLatitude),
      isNotNull(portfolioTable.mapLongitude),
    ))
    .orderBy(portfolioTable.completedAt);
  const projectsWithCollections = await attachCollectionSlugs(projects);
  res.json(projectsWithCollections.map((project) => ({ ...toPublicProject(project), slug: publicProjectSlug(project), relatedProductSlug: null })));
}

// ── Public reads ───────────────────────────────────────────────────────────

router.get("/portfolio", listPublicPortfolio);

router.get("/portfolio/collections", listPublicPortfolioCollections);

router.get("/portfolio/collections/admin", adminAuth, async (_req, res): Promise<void> => {
  const collections = await db
    .select()
    .from(portfolioCollectionsTable)
    .orderBy(portfolioCollectionsTable.sortOrder, portfolioCollectionsTable.nameEn);
  res.json(collections);
});

router.post("/portfolio/collections", adminAuth, async (req, res): Promise<void> => {
  const body = CollectionBody.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: body.error.message });
    return;
  }
  try {
    const [collection] = await db.insert(portfolioCollectionsTable).values(body.data).returning();
    res.status(201).json(collection);
  } catch (error) {
    res.status(409).json({ error: error instanceof Error ? error.message : "Unable to create portfolio collection" });
  }
});

router.patch("/portfolio/collections/:id", adminAuth, async (req, res): Promise<void> => {
  const params = NumericCollectionIdParams.safeParse(req.params);
  const body = CollectionBody.partial().safeParse(req.body);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  if (!body.success) {
    res.status(400).json({ error: body.error.message });
    return;
  }
  try {
    const [collection] = await db
      .update(portfolioCollectionsTable)
      .set({ ...body.data, updatedAt: new Date() })
      .where(eq(portfolioCollectionsTable.id, params.data.id))
      .returning();
    if (!collection) {
      res.status(404).json({ error: "Portfolio collection not found" });
      return;
    }
    res.json(collection);
  } catch (error) {
    res.status(409).json({ error: error instanceof Error ? error.message : "Unable to update portfolio collection" });
  }
});

router.delete("/portfolio/collections/:id", adminAuth, async (req, res): Promise<void> => {
  const params = NumericCollectionIdParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const [collection] = await db
    .delete(portfolioCollectionsTable)
    .where(eq(portfolioCollectionsTable.id, params.data.id))
    .returning({ id: portfolioCollectionsTable.id });
  if (!collection) {
    res.status(404).json({ error: "Portfolio collection not found" });
    return;
  }
  res.sendStatus(204);
});

router.get("/portfolio/collections", listPublicPortfolioCollections);

router.get("/portfolio/collections/admin", adminAuth, async (_req, res): Promise<void> => {
  const collections = await db
    .select()
    .from(portfolioCollectionsTable)
    .orderBy(portfolioCollectionsTable.sortOrder, portfolioCollectionsTable.nameEn);
  res.json(collections);
});

// Public map data is intentionally stricter than the regular portfolio feed.
// A project must be completed, explicitly published, and geocoded. The exact
// admin-only address is the preferred geocoding source when it is available;
// only the rounded coordinates and public area are returned.
router.get("/portfolio/map", listPublicPortfolioMap);

router.get("/portfolio/map/admin", adminAuth, async (_req, res): Promise<void> => {
  const projects = await db.select().from(portfolioTable).orderBy(portfolioTable.updatedAt);
  const projectsWithCollections = await attachCollectionSlugs(projects);
  const projectsWithPages = await attachPageSlugs(projectsWithCollections);
  res.json(projectsWithPages.map((project) => ({ ...project, slug: publicProjectSlug(project), relatedProductSlug: null })));
});

router.get("/portfolio/admin", adminAuth, async (_req, res): Promise<void> => {
  const projects = await db.select().from(portfolioTable).orderBy(desc(portfolioTable.updatedAt), desc(portfolioTable.id));
  const projectsWithCollections = await attachCollectionSlugs(projects);
  const projectsWithPages = await attachPageSlugs(projectsWithCollections);
  res.json(projectsWithPages.map((project) => ({ ...project, slug: publicProjectSlug(project), relatedProductSlug: null })));
});

router.get("/portfolio/address-suggestions", adminAuth, async (req, res): Promise<void> => {
  const query = AddressSuggestionsQuery.safeParse(req.query);
  if (!query.success) {
    res.status(400).json({ error: query.error.message });
    return;
  }

  try {
    res.json(await fetchAddressSuggestions(query.data.q, query.data.mode));
  } catch (error) {
    console.error("Address suggestions failed", error);
    res.status(502).json({ error: "No se pudieron cargar sugerencias de dirección." });
  }
});

router.patch("/portfolio/:id/map", adminAuth, async (req, res): Promise<void> => {
  const params = NumericPortfolioIdParams.safeParse(req.params);
  const body = MapUpdateBody.safeParse(req.body);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  if (!body.success) {
    res.status(400).json({ error: body.error.message });
    return;
  }
  const { pageSlugs, ...mapData } = body.data;

  const [existing] = await db.select().from(portfolioTable).where(eq(portfolioTable.id, params.data.id));
  if (!existing) {
    res.status(404).json({ error: "Portfolio project not found" });
    return;
  }

    const nextCity = body.data.city !== undefined ? body.data.city : existing.city;
    const nextNeighborhood = body.data.mapNeighborhood !== undefined
      ? body.data.mapNeighborhood
      : existing.mapNeighborhood;
    const nextPostalCodePartial = body.data.mapPostalCodePartial !== undefined
      ? body.data.mapPostalCodePartial
      : existing.mapPostalCodePartial;
    const nextMapAddress = body.data.mapAddress !== undefined
      ? body.data.mapAddress
      : existing.mapAddress;
    const publicAddress = publicLocationLabel({
      city: nextCity,
      mapNeighborhood: nextNeighborhood,
      mapPostalCodePartial: nextPostalCodePartial,
    });
    const hasPublicArea = Boolean(
      nextNeighborhood?.trim() || nextPostalCodePartial?.trim() || nextMapAddress?.trim(),
    );
    const geocodeAddress = portfolioMapGeocodeAddress({
      city: nextCity,
      mapNeighborhood: nextNeighborhood,
      mapPostalCodePartial: nextPostalCodePartial,
      mapAddress: nextMapAddress,
    });
    const geocodeTargetChanged = didPortfolioMapGeocodeTargetChange(existing, body.data);
    const geocoded = hasPublicArea && geocodeAddress && (geocodeTargetChanged || existing.mapLatitude == null || existing.mapLongitude == null)
     ? await geocodePublicAddress(geocodeAddress)
     : null;
   const next = {
    ...existing,
    ...mapData,
       mapLatitude: geocodeTargetChanged
         ? geocoded?.latitude ?? body.data.mapLatitude ?? null
         : geocoded?.latitude ?? existing.mapLatitude,
       mapLongitude: geocodeTargetChanged
         ? geocoded?.longitude ?? body.data.mapLongitude ?? null
         : geocoded?.longitude ?? existing.mapLongitude,
     googleMapsUrl: mapsUrlForAddress(publicAddress),
  };
  if (next.mapPublished && (
    next.installationStatus !== "completed" ||
     !hasPublicArea ||
    next.mapLatitude == null ||
    next.mapLongitude == null
  )) {
      res.status(400).json({
        error: next.installationStatus !== "completed"
          ? "Un trabajo publicado en el mapa debe estar marcado como completado."
          : !(next.city ?? "").trim()
          ? "Agrega la ciudad de instalación para publicar este trabajo en el mapa."
          : !hasPublicArea
          ? "Agrega un vecindario o ZIP parcial para publicar este trabajo en el mapa."
          : "No se pudo localizar el área pública. Prueba con un vecindario o ZIP parcial más específico.",
      });
    return;
  }

  const [updated] = await db.update(portfolioTable)
    .set({
      ...mapData,
       mapLatitude: next.mapLatitude,
       mapLongitude: next.mapLongitude,
      googleMapsUrl: next.googleMapsUrl,
      updatedAt: new Date(),
    })
    .where(eq(portfolioTable.id, params.data.id))
    .returning();
    if (!existing.mapPublished && updated.mapPublished && updated.installationStatus === "completed") {
      void publishPortfolioProjectToGoogleBusinessProfile(updated).catch((error) => {
        logger.warn({ err: error, projectId: updated.id }, "Google Business Profile publication failed");
      });
    }
   if (pageSlugs !== undefined) {
     try {
       await replaceProjectPages(updated.id, pageSlugs);
     } catch (error) {
       res.status(400).json({ error: error instanceof Error ? error.message : "Unable to assign public pages" });
       return;
     }
   }
   const [updatedWithCollections] = await attachCollectionSlugs([updated]);
   const [updatedWithPages] = await attachPageSlugs([updatedWithCollections]);
   res.json({ ...updatedWithPages, slug: publicProjectSlug(updated), relatedProductSlug: null });
});

router.get("/maps/public-settings", async (_req, res): Promise<void> => {
  const rows = await db.select().from(systemSettingsTable);
  const values = Object.fromEntries(rows.map((row) => [row.key, row.value]));
  res.json({
    enabled: values.maps_enabled === "true",
    widgetEnabled: values.maps_widget_enabled === "true",
  });
});

router.get("/portfolio/:slug", getPublicPortfolioProject);

// ── Admin mutations (require auth) ─────────────────────────────────────────

router.post("/portfolio", adminAuth, async (req, res): Promise<void> => {
  const body = PortfolioBody.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: body.error.message });
    return;
  }
  const baseSlug = slugify(body.data.title);
  let uniqueSlug = baseSlug;
  for (let suffix = 2; ; suffix += 1) {
    const [taken] = await db.select({ id: portfolioTable.id }).from(portfolioTable).where(eq(portfolioTable.slug, uniqueSlug));
    if (!taken) break;
    uniqueSlug = `${baseSlug}-${suffix}`;
  }
  const { collectionSlugs, pageSlugs, ...projectData } = body.data;
  const publicAddress = publicLocationLabel({
    city: projectData.city,
    mapNeighborhood: projectData.mapNeighborhood ?? null,
    mapPostalCodePartial: projectData.mapPostalCodePartial ?? null,
  });
  const hasPublicArea = Boolean(
    projectData.mapNeighborhood?.trim() ||
    projectData.mapPostalCodePartial?.trim() ||
    projectData.mapAddress?.trim(),
  );
  const geocodeAddress = projectData.mapAddress?.trim() || publicAddress;
  const geocoded = hasPublicArea && geocodeAddress ? await geocodePublicAddress(geocodeAddress) : null;
  const mapLatitude = geocoded?.latitude ?? projectData.mapLatitude ?? null;
  const mapLongitude = geocoded?.longitude ?? projectData.mapLongitude ?? null;
  if (projectData.mapPublished && (
    projectData.installationStatus !== "completed" ||
    !hasPublicArea ||
    mapLatitude == null ||
    mapLongitude == null
  )) {
    res.status(400).json({
      error: !projectData.installationStatus || projectData.installationStatus !== "completed"
        ? "Un trabajo publicado en el mapa debe estar marcado como completado."
        : !projectData.city?.trim()
        ? "Agrega la ciudad de instalación para publicar este trabajo en el mapa."
        : !hasPublicArea
        ? "Selecciona una dirección exacta para ubicar este trabajo en el mapa."
        : "No se pudo localizar el área pública. Prueba con un vecindario o ZIP parcial más específico.",
    });
    return;
  }
  const [project] = await db.insert(portfolioTable).values({
    ...projectData,
    mapLatitude,
    mapLongitude,
    googleMapsUrl: mapsUrlForAddress(publicAddress),
    slug: uniqueSlug,
  }).returning();
  try {
    await replaceProjectCollections(project.id, collectionSlugs);
    await replaceProjectPages(project.id, pageSlugs);
  } catch (error) {
    await db.delete(portfolioTable).where(eq(portfolioTable.id, project.id));
    res.status(400).json({ error: error instanceof Error ? error.message : "Unable to assign portfolio collections" });
    return;
  }
  const [projectWithCollections] = await attachCollectionSlugs([project]);
  const [projectWithPages] = await attachPageSlugs([projectWithCollections]);
  res.status(201).json(projectWithPages);
});

router.patch("/portfolio/:id", adminAuth, async (req, res): Promise<void> => {
  const params = NumericPortfolioIdParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const body = PortfolioBodyObject.partial().safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: body.error.message });
    return;
  }
  const { collectionSlugs, pageSlugs, ...projectData } = body.data;
  const [existing] = await db
    .select()
    .from(portfolioTable)
    .where(eq(portfolioTable.id, params.data.id));
  if (!existing) {
    res.status(404).json({ error: "Portfolio project not found" });
    return;
  }

  const nextCity = projectData.city !== undefined ? projectData.city : existing.city;
  const nextNeighborhood = projectData.mapNeighborhood !== undefined
    ? projectData.mapNeighborhood
    : existing.mapNeighborhood;
  const nextPostalCodePartial = projectData.mapPostalCodePartial !== undefined
    ? projectData.mapPostalCodePartial
    : existing.mapPostalCodePartial;
    const publicAddress = publicLocationLabel({
    city: nextCity,
    mapNeighborhood: nextNeighborhood,
    mapPostalCodePartial: nextPostalCodePartial,
  });
  const hasPublicArea = Boolean(
    nextNeighborhood?.trim() ||
    nextPostalCodePartial?.trim() ||
    projectData.mapAddress?.trim() ||
    existing.mapAddress?.trim(),
  );
  const publicAddressChanged = (
    projectData.city !== undefined ||
    projectData.mapNeighborhood !== undefined ||
    projectData.mapPostalCodePartial !== undefined ||
    projectData.mapAddress !== undefined
  );
  const geocodeAddress = projectData.mapAddress?.trim() || existing.mapAddress?.trim() || publicAddress;
  const geocoded = hasPublicArea && geocodeAddress && (
    publicAddressChanged || existing.mapLatitude == null || existing.mapLongitude == null
  )
    ? await geocodePublicAddress(geocodeAddress)
    : null;
  const mapLatitude = publicAddressChanged
    ? geocoded?.latitude ?? projectData.mapLatitude ?? null
    : geocoded?.latitude ?? projectData.mapLatitude ?? existing.mapLatitude;
  const mapLongitude = publicAddressChanged
    ? geocoded?.longitude ?? projectData.mapLongitude ?? null
    : geocoded?.longitude ?? projectData.mapLongitude ?? existing.mapLongitude;

  if (projectData.mapPublished && (
    (projectData.installationStatus ?? existing.installationStatus) !== "completed" ||
    !nextCity?.trim() ||
    !hasPublicArea ||
    mapLatitude == null ||
    mapLongitude == null
  )) {
    res.status(400).json({
      error: (projectData.installationStatus ?? existing.installationStatus) !== "completed"
        ? "Un trabajo publicado en el mapa debe estar marcado como completado."
        : !nextCity?.trim()
        ? "Agrega la ciudad de instalación para publicar este trabajo en el mapa."
        : !hasPublicArea
        ? "Agrega un vecindario o ZIP parcial para publicar este trabajo en el mapa."
        : "No se pudo localizar el área pública. Prueba con un vecindario o ZIP parcial más específico.",
    });
    return;
  }

  const [updated] = await db
    .update(portfolioTable)
    .set({
      ...projectData,
      mapLatitude,
      mapLongitude,
      googleMapsUrl: mapsUrlForAddress(publicAddress),
      updatedAt: new Date(),
    })
    .where(eq(portfolioTable.id, params.data.id))
    .returning();
  if (collectionSlugs !== undefined) {
    try {
      await replaceProjectCollections(updated.id, collectionSlugs);
    } catch (error) {
      res.status(400).json({ error: error instanceof Error ? error.message : "Unable to assign portfolio collections" });
      return;
    }
  }
  if (pageSlugs !== undefined) {
    try {
      await replaceProjectPages(updated.id, pageSlugs);
    } catch (error) {
      res.status(400).json({ error: error instanceof Error ? error.message : "Unable to assign public pages" });
      return;
    }
  }
  const [updatedWithCollections] = await attachCollectionSlugs([updated]);
  const [updatedWithPages] = await attachPageSlugs([updatedWithCollections]);
  res.json(updatedWithPages);
});

router.delete("/portfolio/:id", adminAuth, async (req, res): Promise<void> => {
  const params = NumericPortfolioIdParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const existing = await db.select({ id: portfolioTable.id }).from(portfolioTable).where(eq(portfolioTable.id, params.data.id));
  if (!existing.length) {
    res.status(404).json({ error: "Portfolio project not found" });
    return;
  }
  await db.delete(portfolioTable).where(eq(portfolioTable.id, params.data.id));
  res.sendStatus(204);
});

export const publicPortfolioRouter: IRouter = Router();
publicPortfolioRouter.get("/portfolio", listPublicPortfolio);
publicPortfolioRouter.get("/portfolio/collections", listPublicPortfolioCollections);
publicPortfolioRouter.get("/portfolio/map", listPublicPortfolioMap);
publicPortfolioRouter.get("/portfolio/:slug", getPublicPortfolioProject);

export default router;
