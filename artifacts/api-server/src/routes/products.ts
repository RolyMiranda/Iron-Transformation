import { Router, type IRouter } from "express";
import { eq, ilike, and, asc, desc, gte, lte, type SQL } from "drizzle-orm";
import { db, productsTable } from "@workspace/db";
import {
  ListProductsQueryParams,
  GetProductParams,
  DeleteProductParams,
} from "@workspace/api-zod";
import { z } from "zod";
import { adminAuth } from "../middleware/adminAuth";

const router: IRouter = Router();

const ProductBody = z.object({
  name: z.string().min(1, "Name is required"),
  category: z.string().min(1, "Category is required"),
  style: z.string().min(1, "Style is required"),
  material: z.string().min(1, "Material is required"),
  finish: z.string().min(1, "Finish is required"),
  description: z.string().optional().nullable(),
  price: z.number().optional().nullable(),
  pricePerFt: z.number().optional().nullable(),
  imageUrls: z.array(z.string()).optional().default([]),
  isCustom: z.boolean().optional().default(false),
  isActive: z.boolean().optional().default(true),
  specs: z.string().optional().nullable(),
  isFeatured: z.boolean().optional().default(false),
  isShopItem: z.boolean().optional().default(false),
  shippingPackageType: z.string().optional().nullable(),
  shippingWeightOz: z.number().nonnegative().optional().nullable(),
  shippingLengthIn: z.number().nonnegative().optional().nullable(),
  shippingWidthIn: z.number().nonnegative().optional().nullable(),
  shippingHeightIn: z.number().nonnegative().optional().nullable(),
  shippingNotes: z.string().optional().nullable(),
});

// ── Public reads ───────────────────────────────────────────────────────────

router.get("/products", async (req, res): Promise<void> => {
  const query = ListProductsQueryParams.safeParse(req.query);
  if (!query.success) {
    res.status(400).json({ error: query.error.message });
    return;
  }
  const { search, category, material, minPrice, maxPrice } = query.data;
  const isAdmin = req.signedCookies?.["admin_session"] === "ok";
  const conditions: SQL[] = [];
  if (!isAdmin) conditions.push(eq(productsTable.isActive, true));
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
  res.json(products);
});

router.get("/products/featured", async (_req, res): Promise<void> => {
  const products = await db
    .select()
    .from(productsTable)
    .where(and(eq(productsTable.isFeatured, true), eq(productsTable.isActive, true)))
    .orderBy(productsTable.createdAt);
  res.json(products);
});

// Public homepage sample: only purchasable products that also exist in /shop.
// Featured shop items are shown first, then the remaining active shop catalog.
router.get("/products/home-shop", async (_req, res): Promise<void> => {
  const products = await db
    .select()
    .from(productsTable)
    .where(and(eq(productsTable.isShopItem, true), eq(productsTable.isActive, true)))
    .orderBy(desc(productsTable.isFeatured), asc(productsTable.createdAt));
  res.json(products);
});

router.get("/products/:id", async (req, res): Promise<void> => {
  const params = GetProductParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const isAdmin = req.signedCookies?.["admin_session"] === "ok";
  const [product] = await db.select().from(productsTable).where(eq(productsTable.id, params.data.id));
  if (!product || (!product.isActive && !isAdmin)) {
    res.status(404).json({ error: "Product not found" });
    return;
  }
  res.json(product);
});

// ── Admin mutations (require auth) ─────────────────────────────────────────

router.post("/products", adminAuth, async (req, res): Promise<void> => {
  const body = ProductBody.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: body.error.message });
    return;
  }
  const [product] = await db.insert(productsTable).values(body.data).returning();
  res.status(201).json(product);
});

router.patch("/products/:id", adminAuth, async (req, res): Promise<void> => {
  const params = GetProductParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const body = ProductBody.partial().safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: body.error.message });
    return;
  }
  const [updated] = await db
    .update(productsTable)
    .set({ ...body.data, updatedAt: new Date() })
    .where(eq(productsTable.id, params.data.id))
    .returning();
  if (!updated) {
    res.status(404).json({ error: "Product not found" });
    return;
  }
  res.json(updated);
});

router.delete("/products/:id", adminAuth, async (req, res): Promise<void> => {
  const params = DeleteProductParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  await db.delete(productsTable).where(eq(productsTable.id, params.data.id));
  res.sendStatus(204);
});

export default router;
