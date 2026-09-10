import { Router, type IRouter } from "express";
import { asc, eq } from "drizzle-orm";
import { db, ornamentTechnicalSheetsTable } from "@workspace/db";
import { z } from "zod";
import { adminAuth } from "../middleware/adminAuth";

const router: IRouter = Router();
const IdParams = z.object({ id: z.coerce.number().int().positive() });

const Dimensions = z.object({
  diameter: z.number().nonnegative().nullable().optional(),
  width: z.number().nonnegative().nullable().optional(),
  height: z.number().nonnegative().nullable().optional(),
  depth: z.number().nonnegative().nullable().optional(),
  thickness: z.number().nonnegative().nullable().optional(),
});

const SheetBody = z.object({
  name: z.string().trim().min(1, "Name is required"),
  pieceType: z.string().trim().min(1).optional().default("Ornamento"),
  units: z.enum(["in", "cm", "mm"]).optional().default("in"),
  dimensions: Dimensions.optional().default({}),
  additionalMeasurements: z.array(z.object({ label: z.string(), value: z.string() })).optional().default([]),
  weight: z.number().nonnegative().nullable().optional(),
  tolerances: z.string().nullable().optional(),
  technicalDescription: z.string().nullable().optional(),
  materials: z.array(z.string()).optional().default([]),
  finishes: z.array(z.string()).optional().default([]),
  processes: z.array(z.string()).optional().default([]),
  hardware: z.array(z.string()).optional().default([]),
  fabricationNotes: z.string().nullable().optional(),
  installationNotes: z.string().nullable().optional(),
  internalNotes: z.string().nullable().optional(),
  imageUrls: z.array(z.string()).optional().default([]),
  relatedProductId: z.number().int().positive().nullable().optional(),
  isActive: z.boolean().optional().default(true),
});

router.get("/ornament-technical-sheets", adminAuth, async (_req, res): Promise<void> => {
  const sheets = await db
    .select()
    .from(ornamentTechnicalSheetsTable)
    .orderBy(asc(ornamentTechnicalSheetsTable.name));
  res.json(sheets);
});

router.get("/ornament-technical-sheets/:id", adminAuth, async (req, res): Promise<void> => {
  const params = IdParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const [sheet] = await db.select().from(ornamentTechnicalSheetsTable).where(eq(ornamentTechnicalSheetsTable.id, params.data.id));
  if (!sheet) {
    res.status(404).json({ error: "Ornament technical sheet not found" });
    return;
  }
  res.json(sheet);
});

router.post("/ornament-technical-sheets", adminAuth, async (req, res): Promise<void> => {
  const body = SheetBody.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: body.error.message });
    return;
  }
  const [sheet] = await db.insert(ornamentTechnicalSheetsTable).values(body.data).returning();
  res.status(201).json(sheet);
});

router.patch("/ornament-technical-sheets/:id", adminAuth, async (req, res): Promise<void> => {
  const params = IdParams.safeParse(req.params);
  const body = SheetBody.partial().safeParse(req.body);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  if (!body.success) {
    res.status(400).json({ error: body.error.message });
    return;
  }
  const [existing] = await db.select({ id: ornamentTechnicalSheetsTable.id }).from(ornamentTechnicalSheetsTable).where(eq(ornamentTechnicalSheetsTable.id, params.data.id));
  if (!existing) {
    res.status(404).json({ error: "Ornament technical sheet not found" });
    return;
  }
  const [sheet] = await db
    .update(ornamentTechnicalSheetsTable)
    .set({ ...body.data, updatedAt: new Date() })
    .where(eq(ornamentTechnicalSheetsTable.id, params.data.id))
    .returning();
  res.json(sheet);
});

router.delete("/ornament-technical-sheets/:id", adminAuth, async (req, res): Promise<void> => {
  const params = IdParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const deleted = await db.delete(ornamentTechnicalSheetsTable).where(eq(ornamentTechnicalSheetsTable.id, params.data.id)).returning({ id: ornamentTechnicalSheetsTable.id });
  if (!deleted.length) {
    res.status(404).json({ error: "Ornament technical sheet not found" });
    return;
  }
  res.sendStatus(204);
});

export default router;