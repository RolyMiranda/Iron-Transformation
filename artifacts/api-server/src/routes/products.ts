import { Router, type IRouter } from "express";
import { eq, ilike, and, asc, desc, gte, lte, sql, type SQL } from "drizzle-orm";
import {
  db,
  MERCHANT_CENTER_PICKUP_SLA_VALUES,
  productsTable,
  reviewRequestsTable,
} from "@workspace/db";
import { ListProductsQueryParams, GetProductParams } from "@workspace/api-zod";
import { z } from "zod";
import { adminAuth, isAdminRequest } from "../middleware/adminAuth";
import { isLegacyNumericSlug, publicProductSlug, slugify } from "../lib/seoSlug";
import { isShopEnabled } from "../lib/shopStatus";
import { callCompletion } from "../lib/aiProvider";
import { hasPositiveSalePrice, normalizeUpcomingProduct } from "../lib/productState";
import { nextSequentialCatalogCode } from "../lib/catalogCodes";

export { normalizeUpcomingProduct } from "../lib/productState";

const router: IRouter = Router();
const NumericProductIdParams = z.object({ id: z.coerce.number().int().positive() });
const TechnicalSpecs = z.object({
  units: z.enum(["in", "cm", "mm"]).optional(),
  pieceType: z.string().optional(),
  dimensions: z.object({
    diameter: z.number().nonnegative().nullable().optional(),
    width: z.number().nonnegative().nullable().optional(),
    height: z.number().nonnegative().nullable().optional(),
    depth: z.number().nonnegative().nullable().optional(),
    thickness: z.number().nonnegative().nullable().optional(),
  }).optional(),
  additionalMeasurements: z.array(z.object({ label: z.string(), value: z.string() })).optional(),
  weight: z.number().nonnegative().nullable().optional(),
  tolerances: z.string().nullable().optional(),
  technicalDescription: z.string().nullable().optional(),
  materials: z.array(z.string()).optional(),
  finishes: z.array(z.string()).optional(),
  processes: z.array(z.string()).optional(),
  hardware: z.array(z.string()).optional(),
  fabricationNotes: z.string().nullable().optional(),
  installationNotes: z.string().nullable().optional(),
  internalNotes: z.string().nullable().optional(),
});

const ProductBody = z.object({
  name: z.string().min(1, "Name is required"),
  category: z.string().min(1, "Category is required"),
  style: z.string().min(1, "Style is required"),
  // Coming-soon previews may not have commercial material/finish data yet.
  // Sale products are checked by productFieldValidationError below.
  material: z.string().trim().optional().default(""),
  finish: z.string().trim().optional().default(""),
  description: z.string().optional().nullable(),
  price: z.number().nonnegative().optional().nullable(),
  pricePerFt: z.number().nonnegative().optional().nullable(),
  imageUrls: z.array(z.string()).optional().default([]),
  isCustom: z.boolean().optional().default(false),
  isActive: z.boolean().optional().default(true),
  specs: z.string().optional().nullable(),
  isFeatured: z.boolean().optional().default(false),
  isShopItem: z.boolean().optional().default(false),
  isUpcoming: z.boolean().optional().default(false),
  pickupOnly: z.boolean().optional().default(false),
  pickupSla: z.enum(MERCHANT_CENTER_PICKUP_SLA_VALUES).optional().nullable(),
  inventoryQuantity: z.number().int().nonnegative().optional().nullable(),
  shippingPackageType: z.string().optional().nullable(),
  shippingWeightOz: z.number().nonnegative().optional().nullable(),
  shippingLengthIn: z.number().nonnegative().optional().nullable(),
  shippingWidthIn: z.number().nonnegative().optional().nullable(),
  shippingHeightIn: z.number().nonnegative().optional().nullable(),
  shippingNotes: z.string().optional().nullable(),
  brand: z.string().optional().nullable(),
  gtin: z.string().optional().nullable(),
  mpn: z.string().optional().nullable(),
  identifierExists: z.boolean().optional().default(false),
  condition: z.enum(["new", "refurbished", "used"]).optional().default("new"),
  availability: z.enum(["in_stock", "out_of_stock", "preorder", "backorder"]).optional().default("in_stock"),
  googleProductCategory: z.string().optional().nullable(),
  productType: z.string().optional().nullable(),
  merchantShippingLabel: z.string().optional().nullable(),
  descriptionEn: z.string().optional().nullable(),
  descriptionEs: z.string().optional().nullable(),
  technicalSpecs: TechnicalSpecs.optional().nullable(),
});

function shopReadinessError(product: {
  isShopItem?: boolean;
  isUpcoming?: boolean;
  sku?: string | null;
  brand?: string | null;
  price?: number | null;
  imageUrls?: string[];
  descriptionEn?: string | null;
}) {
  if (!product.isShopItem || product.isUpcoming) return null;
  const missing = [
    !product.sku?.trim() && "sku",
    !product.brand?.trim() && "brand",
    product.price == null && "price",
    !product.imageUrls?.some(Boolean) && "image",
    !product.descriptionEn?.trim() && "descriptionEn",
  ].filter(Boolean);
  return missing.length ? `Shop products require: ${missing.join(", ")}` : null;
}

function pickupSlaValidationError(product: {
  isShopItem?: boolean;
  isUpcoming?: boolean;
  pickupOnly?: boolean;
  pickupSla?: string | null;
}) {
  if (product.pickupSla != null && (product.isUpcoming || !product.isShopItem || !product.pickupOnly)) {
    return "A pickup timeframe can only be set for a pickup-only shop product that is not upcoming.";
  }
  return null;
}

function productFieldValidationError(product: {
  name?: string;
  category?: string;
  style?: string;
  material?: string | null;
  finish?: string | null;
  isShopItem?: boolean;
  price?: number | null;
  isUpcoming?: boolean;
}) {
  if (product.isUpcoming) return null;
  const missing = [
    !product.name?.trim() && "name",
    !product.category?.trim() && "category",
    !product.style?.trim() && "style",
    !product.material?.trim() && "material",
    !product.finish?.trim() && "finish",
    product.isShopItem && !hasPositiveSalePrice(product) && "price",
  ].filter(Boolean);
  return missing.length ? `Products require: ${missing.join(", ")}` : null;
}

function productSku(product: { id: number; name: string; isShopItem: boolean; sku?: string | null }) {
  if (product.sku?.trim()) return product.sku.trim();
  if (!product.isShopItem) return product.sku ?? null;
  const namePart = slugify(product.name).toUpperCase().replace(/[^A-Z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  return namePart ? `IT-SHOP-${namePart}` : `IT-SHOP-${product.id}`;
}

function productResponse(product: typeof productsTable.$inferSelect, includeInternalFields = false) {
  const { technicalSpecs, shippingNotes, ...publicFields } = product;
  return {
    ...publicFields,
    ...(includeInternalFields ? { technicalSpecs, shippingNotes } : {}),
    sku: productSku(product),
    slug: publicProductSlug(product),
  };
}

// ── Public reads ───────────────────────────────────────────────────────────

router.get("/products", async (req, res): Promise<void> => {
  const query = ListProductsQueryParams.safeParse(req.query);
  if (!query.success) {
    res.status(400).json({ error: query.error.message });
    return;
  }
  const isAdmin = await isAdminRequest(req);
  if (!isAdmin && !(await isShopEnabled())) {
    res.status(404).json({ error: "Shop is not available" });
    return;
  }
  const { search, category, material, minPrice, maxPrice } = query.data;
  const conditions: SQL[] = [];
  if (!isAdmin || !query.data.includeInactive) conditions.push(eq(productsTable.isActive, true));
  const channel = query.data.channel ?? (isAdmin ? undefined : "catalog");
  if (channel === "catalog") conditions.push(eq(productsTable.isShopItem, false));
  if (channel === "shop") conditions.push(eq(productsTable.isShopItem, true));
  if (search) conditions.push(ilike(productsTable.name, `%${search}%`));
  if (category) conditions.push(eq(productsTable.category, category));
  if (material) conditions.push(eq(productsTable.material, material));
  if (minPrice !== undefined) conditions.push(gte(productsTable.price, minPrice));
  if (maxPrice !== undefined) conditions.push(lte(productsTable.price, maxPrice));
  const products = await db
    .select()
    .from(productsTable)
    .where(conditions.length ? and(...conditions) : undefined)
    .orderBy(productsTable.createdAt);
  res.json(products.map((product) => productResponse(product, isAdmin)));
});

router.get("/products/featured", async (req, res): Promise<void> => {
  const isAdmin = req.signedCookies?.["admin_session"] === "ok";
  if (!isAdmin && !(await isShopEnabled())) {
    res.status(404).json({ error: "Shop is not available" });
    return;
  }
  const products = await db
    .select()
    .from(productsTable)
    .where(and(eq(productsTable.isFeatured, true), eq(productsTable.isActive, true)))
    .orderBy(productsTable.createdAt);
  res.json(products.map((product) => productResponse(product, isAdmin)));
});

router.get("/products/:slug/reviews", async (req, res): Promise<void> => {
  if (!(await isShopEnabled())) {
    res.status(404).json({ error: "Shop is not available" });
    return;
  }

  const requestedSlug = String(req.params.slug);
  let product: typeof productsTable.$inferSelect | undefined;
  [product] = isLegacyNumericSlug(requestedSlug)
    ? await db.select().from(productsTable).where(eq(productsTable.id, Number(requestedSlug)))
    : await db.select().from(productsTable).where(eq(productsTable.slug, requestedSlug));
  if (!product && !isLegacyNumericSlug(requestedSlug)) {
    const candidates = await db.select().from(productsTable);
    product = candidates.find((candidate) => publicProductSlug(candidate) === requestedSlug);
  }
  if (!product || !product.isActive || !product.isShopItem) {
    res.status(404).json({ error: "Product not found" });
    return;
  }

  const reviews = await db
    .select({
      id: reviewRequestsTable.id,
      customerName: reviewRequestsTable.customerName,
      rating: reviewRequestsTable.rating,
      reviewText: reviewRequestsTable.reviewText,
      createdAt: reviewRequestsTable.createdAt,
    })
    .from(reviewRequestsTable)
    .where(and(
      eq(reviewRequestsTable.orderType, "shop"),
      eq(reviewRequestsTable.projectType, product.name),
      eq(reviewRequestsTable.status, "submitted"),
      eq(reviewRequestsTable.isPublished, true),
    ))
    .orderBy(desc(reviewRequestsTable.createdAt));

  res.json(reviews
    .filter((review) => review.rating != null && review.reviewText?.trim())
    .map((review) => ({
      ...review,
      createdAt: review.createdAt.toISOString(),
    })));
});

// Public homepage sample: active products that also exist in /shop, including
// explicitly marked upcoming previews. Featured shop items are shown first,
// then the remaining active shop catalog.
router.get("/products/home-shop", async (req, res): Promise<void> => {
  const isAdmin = req.signedCookies?.["admin_session"] === "ok";
  if (!isAdmin && !(await isShopEnabled())) {
    res.status(404).json({ error: "Shop is not available" });
    return;
  }
  const products = await db
    .select()
    .from(productsTable)
    .where(and(eq(productsTable.isShopItem, true), eq(productsTable.isActive, true)))
    .orderBy(desc(productsTable.isFeatured), asc(productsTable.createdAt));
  res.json(products.map((product) => productResponse(product, isAdmin)));
});

router.get("/products/:slug", async (req, res): Promise<void> => {
  const params = GetProductParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const isAdmin = req.signedCookies?.["admin_session"] === "ok";
  if (!isAdmin && !(await isShopEnabled())) {
    res.status(404).json({ error: "Shop is not available" });
    return;
  }
  const requestedSlug = params.data.slug;
  let [product] = isLegacyNumericSlug(requestedSlug)
    ? await db.select().from(productsTable).where(eq(productsTable.id, Number(requestedSlug)))
    : await db.select().from(productsTable).where(eq(productsTable.slug, requestedSlug));
  if (!product && !isLegacyNumericSlug(requestedSlug)) {
    const candidates = await db.select().from(productsTable);
    const matchedProduct = candidates.find((candidate) => publicProductSlug(candidate) === requestedSlug);
    if (matchedProduct) product = matchedProduct;
  }
  if (!product || (!product.isActive && !isAdmin)) {
    res.status(404).json({ error: "Product not found" });
    return;
  }
  res.json(productResponse(product, isAdmin));
});

// ── Admin mutations (require auth) ─────────────────────────────────────────

router.post("/products", adminAuth, async (req, res): Promise<void> => {
  const body = ProductBody.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: body.error.message });
    return;
  }
  const productPayload = normalizeUpcomingProduct(body.data);
  const pickupSlaError = pickupSlaValidationError(productPayload);
  if (pickupSlaError) {
    res.status(400).json({ error: pickupSlaError });
    return;
  }
  const fieldValidationError = productFieldValidationError(productPayload);
  if (fieldValidationError) {
    res.status(400).json({ error: fieldValidationError });
    return;
  }
  const readinessError = shopReadinessError(productPayload);
  if (readinessError) {
    res.status(400).json({ error: readinessError });
    return;
  }
  const baseSlug = slugify(body.data.name);
  let uniqueSlug = baseSlug;
  for (let suffix = 2; ; suffix += 1) {
    const [taken] = await db.select({ id: productsTable.id }).from(productsTable).where(eq(productsTable.slug, uniqueSlug));
    if (!taken) break;
    uniqueSlug = `${baseSlug}-${suffix}`;
  }
  const codePrefix = productPayload.isShopItem ? "IT-SHOP-" : "IT-CAT-";
  const codeNamespace = productPayload.isShopItem ? "catalog-code:products:shop" : "catalog-code:products:catalog";
  const [product] = await db.transaction(async (tx) => {
    await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext(${codeNamespace}))`);
    const existingSkus = await tx.select({ sku: productsTable.sku }).from(productsTable);
    const sku = nextSequentialCatalogCode(
      existingSkus.map((row) => row.sku),
      {
        fallbackPrefix: codePrefix,
        fallbackWidth: 6,
        prefixPattern: productPayload.isShopItem ? /^IT-SHOP-$/i : /^IT-CAT-$/i,
      },
    );
    return tx.insert(productsTable).values({ ...productPayload, sku, slug: uniqueSlug }).returning();
  });
  res.status(201).json(product);
});

router.patch("/products/:id", adminAuth, async (req, res): Promise<void> => {
  const params = NumericProductIdParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const body = ProductBody.partial().safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: body.error.message });
    return;
  }
  const [existing] = await db.select().from(productsTable).where(eq(productsTable.id, params.data.id));
  if (!existing) {
    res.status(404).json({ error: "Product not found" });
    return;
  }
  const mergedProduct = { ...existing, ...body.data };
  const pickupSlaError = body.data.pickupSla != null
    ? pickupSlaValidationError(mergedProduct)
    : null;
  if (pickupSlaError) {
    res.status(400).json({ error: pickupSlaError });
    return;
  }
  const productPayload = normalizeUpcomingProduct(body.data.isUpcoming || existing.isUpcoming
    ? { ...body.data, isUpcoming: mergedProduct.isUpcoming }
    : body.data);
  if (mergedProduct.isUpcoming || !mergedProduct.isShopItem || !mergedProduct.pickupOnly) {
    productPayload.pickupSla = null;
  }
  const fieldValidationError = productFieldValidationError(mergedProduct);
  if (fieldValidationError) {
    res.status(400).json({ error: fieldValidationError });
    return;
  }
  const readinessError = shopReadinessError(mergedProduct);
  if (readinessError) {
    res.status(400).json({ error: readinessError });
    return;
  }
  const [updated] = await db
    .update(productsTable)
    .set({ ...productPayload, updatedAt: new Date() })
    .where(eq(productsTable.id, params.data.id))
    .returning();
  res.json(updated);
});

router.post("/products/:id/generate-description", adminAuth, async (req, res): Promise<void> => {
  const params = NumericProductIdParams.safeParse(req.params);
  const language = z.enum(["en", "es"]).safeParse(req.body?.language ?? "en");
  if (!params.success || !language.success) {
    res.status(400).json({ error: "Invalid product or language" });
    return;
  }
  const [product] = await db.select().from(productsTable).where(eq(productsTable.id, params.data.id));
  if (!product) {
    res.status(404).json({ error: "Product not found" });
    return;
  }
  try {
    const specs = product.technicalSpecs ?? {};
    const text = await callCompletion([
      {
        role: "system",
        content: language.data === "es"
          ? "Escribe una descripción comercial en español para una pieza de herrería artesanal. No inventes medidas, materiales, procesos ni usos. Usa únicamente los datos entregados. Devuelve solo dos párrafos de texto, sin markdown."
          : "Write a concise commercial description in English for a handcrafted metalwork piece. Do not invent dimensions, materials, processes, or uses. Use only the supplied data. Return only two paragraphs of plain text, without markdown.",
      },
      {
        role: "user",
        content: JSON.stringify({
          name: product.name,
          category: product.category,
          style: product.style,
          material: product.material,
          finish: product.finish,
          technicalSpecs: specs,
        }),
      },
    ], { max_tokens: 500 });
    res.json({ language: language.data, text });
  } catch (error) {
    res.status(502).json({ error: error instanceof Error ? error.message : "AI description generation failed" });
  }
});

router.delete("/products/:slug", adminAuth, async (req, res): Promise<void> => {
  const params = GetProductParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const requestedSlug = params.data.slug;
  const condition = isLegacyNumericSlug(requestedSlug)
    ? eq(productsTable.id, Number(requestedSlug))
    : eq(productsTable.slug, requestedSlug);
  await db.delete(productsTable).where(condition);
  res.sendStatus(204);
});

export default router;
