import { Router, type IRouter } from "express";
import { eq, and, type SQL } from "drizzle-orm";
import { db, portfolioTable, productsTable } from "@workspace/db";
import {
  ListPortfolioQueryParams,
  GetPortfolioProjectParams,
} from "@workspace/api-zod";
import { z } from "zod";
import { adminAuth } from "../middleware/adminAuth";
import { isLegacyNumericSlug, publicProjectSlug, publicProductSlug, slugify } from "../lib/seoSlug";

const router: IRouter = Router();
const NumericPortfolioIdParams = z.object({ id: z.coerce.number().int().positive() });

const PortfolioBody = z.object({
  title: z.string().min(1, "Title is required"),
  type: z.string().min(1, "Type is required"),
  style: z.string().min(1, "Style is required"),
  material: z.string().min(1, "Material is required"),
  city: z.string().min(1, "City is required"),
  description: z.string().optional().nullable(),
  challenge: z.string().optional().nullable(),
  beforeImages: z.array(z.string()).optional().default([]),
  afterImages: z.array(z.string()).optional().default([]),
  isAwarded: z.boolean().optional().default(false),
  relatedProductId: z.number().optional().nullable(),
});

// ── Public reads ───────────────────────────────────────────────────────────

router.get("/portfolio", async (req, res): Promise<void> => {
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
    .orderBy(portfolioTable.createdAt);
  const relatedProductIds = projects.flatMap((project) => project.relatedProductId ? [project.relatedProductId] : []);
  const relatedProducts = relatedProductIds.length
    ? await db.select({ id: productsTable.id, slug: productsTable.slug, name: productsTable.name }).from(productsTable)
    : [];
  const productSlugs = new Map(relatedProducts.map((product) => [product.id, publicProductSlug(product)]));
  res.json(projects.map((project) => ({
    ...project,
    slug: publicProjectSlug(project),
    relatedProductSlug: project.relatedProductId ? productSlugs.get(project.relatedProductId) ?? null : null,
  })));
});

router.get("/portfolio/:slug", async (req, res): Promise<void> => {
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
    const matchedProject = candidates.find((candidate) => publicProjectSlug(candidate) === requestedSlug);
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
  res.json({ ...project, slug: publicProjectSlug(project), relatedProductSlug });
});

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
  const [project] = await db.insert(portfolioTable).values({ ...body.data, slug: uniqueSlug }).returning();
  res.status(201).json(project);
});

router.patch("/portfolio/:id", adminAuth, async (req, res): Promise<void> => {
  const params = NumericPortfolioIdParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const body = PortfolioBody.partial().safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: body.error.message });
    return;
  }
  const [updated] = await db
    .update(portfolioTable)
    .set({ ...body.data, updatedAt: new Date() })
    .where(eq(portfolioTable.id, params.data.id))
    .returning();
  if (!updated) {
    res.status(404).json({ error: "Portfolio project not found" });
    return;
  }
  res.json(updated);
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

export default router;
