import { Router, type IRouter } from "express";
import { and, asc, eq, inArray } from "drizzle-orm";
import { db, doorModelsTable, doorOptionsTable } from "@workspace/db";
import { z } from "zod";
import { adminAuth } from "../middleware/adminAuth";
import { slugify } from "../lib/seoSlug";

const router: IRouter = Router();

const IdParams = z.object({ id: z.coerce.number().int().positive() });
const DoorModelBody = z.object({
  name: z.string().trim().min(1),
  doorType: z.string().trim().min(1).default("double"),
  descriptionEn: z.string().trim().nullable().optional(),
  descriptionEs: z.string().trim().nullable().optional(),
  imageUrls: z.array(z.string().trim().min(1)).default([]),
  basePrice: z.number().nonnegative().nullable().optional(),
  isActive: z.boolean().default(true),
  isFeatured: z.boolean().default(false),
  sortOrder: z.number().int().default(0),
});
const DoorOptionBody = z.object({
  optionType: z.enum(["glass", "ornament"]).default("glass"),
  name: z.string().trim().min(1),
  descriptionEn: z.string().trim().nullable().optional(),
  descriptionEs: z.string().trim().nullable().optional(),
  thickness: z.string().trim().nullable().optional(),
  priceAdjustment: z.number().nonnegative().nullable().optional(),
  imageUrl: z.string().trim().nullable().optional(),
  isActive: z.boolean().default(true),
  sortOrder: z.number().int().default(0),
});
const QuoteBody = z.object({
  doorId: z.number().int().positive(),
  glassOptionId: z.number().int().positive().nullable().optional(),
  ornamentOptionIds: z.array(z.number().int().positive()).default([]),
});

function publicDoor(door: typeof doorModelsTable.$inferSelect) {
  return {
    ...door,
    basePrice: door.basePrice == null ? null : Number(door.basePrice),
  };
}

function publicOption(option: typeof doorOptionsTable.$inferSelect) {
  return {
    ...option,
    priceAdjustment: option.priceAdjustment == null ? null : Number(option.priceAdjustment),
  };
}

async function uniqueSlug(name: string, table: typeof doorModelsTable | typeof doorOptionsTable, currentId?: number) {
  const base = slugify(name) || "door-option";
  let candidate = base;
  for (let suffix = 2; ; suffix += 1) {
    const rows = await db.select({ id: table.id }).from(table).where(eq(table.slug, candidate)).limit(1);
    if (!rows[0] || rows[0].id === currentId) return candidate;
    candidate = `${base}-${suffix}`;
  }
}

// The public catalog intentionally returns only active records. Admin clients
// use the authenticated endpoint below so drafts and inactive options remain manageable.
router.get("/door-catalog", async (_req, res): Promise<void> => {
  const [doors, options] = await Promise.all([
    db.select().from(doorModelsTable).where(eq(doorModelsTable.isActive, true)).orderBy(asc(doorModelsTable.sortOrder), asc(doorModelsTable.id)),
    db.select().from(doorOptionsTable).where(eq(doorOptionsTable.isActive, true)).orderBy(asc(doorOptionsTable.optionType), asc(doorOptionsTable.sortOrder), asc(doorOptionsTable.id)),
  ]);
  res.json({
    doors: doors.map(publicDoor),
    glassOptions: options.filter((option) => option.optionType === "glass").map(publicOption),
    ornaments: options.filter((option) => option.optionType === "ornament").map(publicOption),
  });
});

router.post("/door-catalog/quote", async (req, res): Promise<void> => {
  const body = QuoteBody.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: body.error.message });
    return;
  }
  const [door] = await db.select().from(doorModelsTable).where(and(eq(doorModelsTable.id, body.data.doorId), eq(doorModelsTable.isActive, true))).limit(1);
  if (!door) {
    res.status(404).json({ error: "Door model not found" });
    return;
  }
  const optionIds = [
    ...(body.data.glassOptionId ? [body.data.glassOptionId] : []),
    ...body.data.ornamentOptionIds,
  ];
  const options = optionIds.length
    ? await db.select().from(doorOptionsTable).where(and(inArray(doorOptionsTable.id, optionIds), eq(doorOptionsTable.isActive, true)))
    : [];
  if (options.length !== optionIds.length) {
    res.status(400).json({ error: "One or more selected options are unavailable" });
    return;
  }
  const glass = body.data.glassOptionId ? options.find((option) => option.id === body.data.glassOptionId) : undefined;
  if (!glass) {
    res.status(400).json({ error: "Select a glass option" });
    return;
  }
  const missingPrice = door.basePrice == null || options.some((option) => option.priceAdjustment == null);
  const price = missingPrice
    ? null
    : Number(door.basePrice) + options.reduce((sum, option) => sum + Number(option.priceAdjustment), 0);
  res.json({
    door: publicDoor(door),
    glassOption: publicOption(glass),
    ornaments: options.filter((option) => option.optionType === "ornament").map(publicOption),
    price,
    priceConfigured: price != null,
    currency: "USD",
  });
});

router.get("/admin/door-catalog", adminAuth, async (_req, res): Promise<void> => {
  const [doors, options] = await Promise.all([
    db.select().from(doorModelsTable).orderBy(asc(doorModelsTable.sortOrder), asc(doorModelsTable.id)),
    db.select().from(doorOptionsTable).orderBy(asc(doorOptionsTable.optionType), asc(doorOptionsTable.sortOrder), asc(doorOptionsTable.id)),
  ]);
  res.json({
    doors: doors.map(publicDoor),
    glassOptions: options.filter((option) => option.optionType === "glass").map(publicOption),
    ornaments: options.filter((option) => option.optionType === "ornament").map(publicOption),
  });
});

router.post("/admin/doors", adminAuth, async (req, res): Promise<void> => {
  const body = DoorModelBody.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: body.error.message });
    return;
  }
  const [door] = await db.insert(doorModelsTable).values({
    ...body.data,
    slug: await uniqueSlug(body.data.name, doorModelsTable),
  }).returning();
  res.status(201).json(publicDoor(door));
});

router.patch("/admin/doors/:id", adminAuth, async (req, res): Promise<void> => {
  const params = IdParams.safeParse(req.params);
  const body = DoorModelBody.partial().safeParse(req.body);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  if (!body.success) {
    res.status(400).json({ error: body.error.message });
    return;
  }
  const [existing] = await db.select().from(doorModelsTable).where(eq(doorModelsTable.id, params.data.id)).limit(1);
  if (!existing) {
    res.status(404).json({ error: "Door model not found" });
    return;
  }
  const values = {
    ...body.data,
    ...(body.data.name ? { slug: await uniqueSlug(body.data.name, doorModelsTable, existing.id) } : {}),
    updatedAt: new Date(),
  };
  const [door] = await db.update(doorModelsTable).set(values).where(eq(doorModelsTable.id, existing.id)).returning();
  res.json(publicDoor(door));
});

router.delete("/admin/doors/:id", adminAuth, async (req, res): Promise<void> => {
  const params = IdParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  await db.update(doorModelsTable).set({ isActive: false, updatedAt: new Date() }).where(eq(doorModelsTable.id, params.data.id));
  res.sendStatus(204);
});

router.post("/admin/door-options", adminAuth, async (req, res): Promise<void> => {
  const body = DoorOptionBody.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: body.error.message });
    return;
  }
  const [option] = await db.insert(doorOptionsTable).values({
    ...body.data,
    slug: await uniqueSlug(body.data.name, doorOptionsTable),
  }).returning();
  res.status(201).json(publicOption(option));
});

router.patch("/admin/door-options/:id", adminAuth, async (req, res): Promise<void> => {
  const params = IdParams.safeParse(req.params);
  const body = DoorOptionBody.partial().safeParse(req.body);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  if (!body.success) {
    res.status(400).json({ error: body.error.message });
    return;
  }
  const [existing] = await db.select().from(doorOptionsTable).where(eq(doorOptionsTable.id, params.data.id)).limit(1);
  if (!existing) {
    res.status(404).json({ error: "Door option not found" });
    return;
  }
  const values = {
    ...body.data,
    ...(body.data.name ? { slug: await uniqueSlug(body.data.name, doorOptionsTable, existing.id) } : {}),
    updatedAt: new Date(),
  };
  const [option] = await db.update(doorOptionsTable).set(values).where(eq(doorOptionsTable.id, existing.id)).returning();
  res.json(publicOption(option));
});

router.delete("/admin/door-options/:id", adminAuth, async (req, res): Promise<void> => {
  const params = IdParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  await db.update(doorOptionsTable).set({ isActive: false, updatedAt: new Date() }).where(eq(doorOptionsTable.id, params.data.id));
  res.sendStatus(204);
});

export default router;