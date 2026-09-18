import { Router, type IRouter } from "express";
import { asc, eq, or } from "drizzle-orm";
import { db, gateCatalogTable } from "@workspace/db";
import { z } from "zod";
import { adminAuth } from "../middleware/adminAuth";
import { slugify } from "../lib/seoSlug";

const router: IRouter = Router();
const IdParams = z.object({ id: z.coerce.number().int().positive() });
const GateBody = z.object({
  code: z.string().trim().regex(/^Gate\s+\d{7}$/i),
  name: z.string().trim().min(1),
  nameEn: z.string().trim().nullable().optional(),
  nameEs: z.string().trim().nullable().optional(),
  descriptionEn: z.string().trim().nullable().optional(),
  descriptionEs: z.string().trim().nullable().optional(),
  detailsEn: z.string().trim().nullable().optional(),
  detailsEs: z.string().trim().nullable().optional(),
  material: z.string().trim().nullable().optional(),
  imageUrl: z.string().trim().min(1),
  detailImageUrls: z.array(z.string().trim().min(1)).default([]),
  isActive: z.boolean().default(true),
  isFeatured: z.boolean().default(false),
  sortOrder: z.number().int().default(0),
});

function publicGate(gate: typeof gateCatalogTable.$inferSelect) {
  return gate;
}

async function uniqueSlug(name: string, currentId?: number) {
  const base = slugify(name) || "gate";
  let candidate = base;
  for (let suffix = 2; ; suffix += 1) {
    const [existing] = await db
      .select({ id: gateCatalogTable.id })
      .from(gateCatalogTable)
      .where(eq(gateCatalogTable.slug, candidate))
      .limit(1);
    if (!existing || existing.id === currentId) return candidate;
    candidate = `${base}-${suffix}`;
  }
}

router.get("/gate-catalog", async (_req, res): Promise<void> => {
  const gates = await db
    .select()
    .from(gateCatalogTable)
    .where(eq(gateCatalogTable.isActive, true))
    .orderBy(asc(gateCatalogTable.sortOrder), asc(gateCatalogTable.id));
  res.json({ gates: gates.map(publicGate) });
});

router.get("/gate-catalog/:code", async (req, res): Promise<void> => {
  const code = decodeURIComponent(req.params.code).trim();
  const legacySlugMatch = code.toLowerCase().match(/^porton-(\d+)$/);
  const legacyNumber = legacySlugMatch ? Number(legacySlugMatch[1]) : NaN;
  const legacyCode = Number.isInteger(legacyNumber) && legacyNumber > 0
    ? `Gate ${String(12000 + legacyNumber).padStart(7, "0")}`
    : null;
  const lookupConditions = [
    eq(gateCatalogTable.code, code),
    eq(gateCatalogTable.slug, code),
  ];
  if (legacyCode) lookupConditions.push(eq(gateCatalogTable.code, legacyCode));
  const [gate] = await db
    .select()
    .from(gateCatalogTable)
    .where(or(...lookupConditions))
    .limit(1);
  if (!gate?.isActive) {
    res.status(404).json({ error: "Gate catalog design not found" });
    return;
  }
  res.json(publicGate(gate));
});

router.get("/admin/gate-catalog", adminAuth, async (_req, res): Promise<void> => {
  const gates = await db
    .select()
    .from(gateCatalogTable)
    .orderBy(asc(gateCatalogTable.sortOrder), asc(gateCatalogTable.id));
  res.json({ gates: gates.map(publicGate) });
});

router.post("/admin/gate-catalog", adminAuth, async (req, res): Promise<void> => {
  const parsed = GateBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const [existingCode] = await db.select({ id: gateCatalogTable.id }).from(gateCatalogTable).where(eq(gateCatalogTable.code, parsed.data.code)).limit(1);
  if (existingCode) {
    res.status(409).json({ error: "That catalog code already exists" });
    return;
  }
  const [gate] = await db.insert(gateCatalogTable).values({
    ...parsed.data,
    slug: await uniqueSlug(parsed.data.name),
  }).returning();
  res.status(201).json(publicGate(gate));
});

router.patch("/admin/gate-catalog/:id", adminAuth, async (req, res): Promise<void> => {
  const params = IdParams.safeParse(req.params);
  const parsed = GateBody.partial().safeParse(req.body);
  if (!params.success || !parsed.success) {
    res.status(400).json({ error: !params.success ? params.error.message : "Invalid gate catalog data" });
    return;
  }
  const [existing] = await db.select().from(gateCatalogTable).where(eq(gateCatalogTable.id, params.data.id)).limit(1);
  if (!existing) {
    res.status(404).json({ error: "Gate catalog design not found" });
    return;
  }
  if (parsed.data.code && parsed.data.code !== existing.code) {
    const [sameCode] = await db.select({ id: gateCatalogTable.id }).from(gateCatalogTable).where(eq(gateCatalogTable.code, parsed.data.code)).limit(1);
    if (sameCode) {
      res.status(409).json({ error: "That catalog code already exists" });
      return;
    }
  }
  const [gate] = await db.update(gateCatalogTable).set({
    ...parsed.data,
    ...(parsed.data.name ? { slug: await uniqueSlug(parsed.data.name, existing.id) } : {}),
    updatedAt: new Date(),
  }).where(eq(gateCatalogTable.id, existing.id)).returning();
  res.json(publicGate(gate));
});

router.delete("/admin/gate-catalog/:id", adminAuth, async (req, res): Promise<void> => {
  const params = IdParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  await db.update(gateCatalogTable).set({ isActive: false, updatedAt: new Date() }).where(eq(gateCatalogTable.id, params.data.id));
  res.sendStatus(204);
});

export default router;