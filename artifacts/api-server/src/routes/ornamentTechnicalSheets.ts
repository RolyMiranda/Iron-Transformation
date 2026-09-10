import express, { Router, type IRouter } from "express";
import { asc, eq } from "drizzle-orm";
import { db, ornamentTechnicalSheetsTable } from "@workspace/db";
import { z } from "zod";
import { adminAuth } from "../middleware/adminAuth";
import { GoogleGenerativeAI } from "@google/generative-ai";
import { sanitizeSvgPath } from "../lib/svgSanitizer";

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
  internalCode: z.string().nullable().optional(),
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
  outlineSvgPath: z.string().nullable().optional(),
  imageUrls: z.array(z.string()).optional().default([]),
  relatedProductId: z.number().int().positive().nullable().optional(),
  isActive: z.boolean().optional().default(true),
});

const ImageAnalysisBody = z.object({
  imageData: z.string().min(1).max(10_700_000),
  mimeType: z.enum(["image/jpeg", "image/png", "image/webp", "image/heic", "image/heif"]),
});

async function generateUniqueCode(suggested?: string | null, forceSuffix = false): Promise<string> {
  const base = suggested ? suggested.toUpperCase().replace(/[^A-Z0-9-]/g, "-").replace(/-+/g, "-").replace(/^-|-$/g, "").slice(0, 15) : "ORN-GEN";
  const prefix = base.startsWith("ORN") ? base : `ORN-${base}`;

  if (suggested && !forceSuffix) {
    const [existing] = await db.select({ id: ornamentTechnicalSheetsTable.id }).from(ornamentTechnicalSheetsTable).where(eq(ornamentTechnicalSheetsTable.internalCode, prefix));
    if (!existing) return prefix;
  }

  for (let i = 0; i < 5; i++) {
    const suffix = Math.floor(Math.random() * 65536).toString(16).toUpperCase().padStart(4, "0");
    const code = `${prefix}-${suffix}`;
    const [existing] = await db.select({ id: ornamentTechnicalSheetsTable.id }).from(ornamentTechnicalSheetsTable).where(eq(ornamentTechnicalSheetsTable.internalCode, code));
    if (!existing) return code;
  }
  return `${prefix}-${Date.now().toString(36).toUpperCase()}`;
}

router.get("/ornament-technical-sheets", adminAuth, async (_req, res): Promise<void> => {
  const sheets = await db
    .select()
    .from(ornamentTechnicalSheetsTable)
    .orderBy(asc(ornamentTechnicalSheetsTable.name));
  res.json(sheets);
});

router.post("/ornament-technical-sheets/analyze-image", adminAuth, async (req, res): Promise<void> => {
  const body = ImageAnalysisBody.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: body.error.message });
    return;
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    res.status(503).json({ error: "Servicio de análisis de imágenes no disponible (Falta GEMINI_API_KEY)" });
    return;
  }

  const genAI = new GoogleGenerativeAI(apiKey);
  const model = genAI.getGenerativeModel({ model: "gemini-3.6-flash" });

  try {
    const prompt = `
Analiza esta imagen de un ornamento o pieza de herrería y propón los datos técnicos.
IMPORTANTE: Debes devolver un objeto JSON estrictamente válido, sin texto adicional. Usa markdown de código JSON.
NO inventes dimensiones (scale, size), pesos, ni tolerancias ni mediciones inferidas (está estrictamente prohibido, omítelos de tu respuesta).

El JSON debe tener EXACTAMENTE esta estructura:
{
  "name": "Nombre descriptivo de la pieza",
  "internalCode": "Sugerencia de código interno tipo ORN-CATEGORIA (ej. ORN-ROSETA, ORN-VOLUTA), sin sufijo numérico final",
  "pieceType": "Tipo de pieza (ej. Roseta, Voluta, Remate, Panel)",
  "technicalDescription": "Descripción técnica detallada",
  "materials": ["material 1", "material 2"],
  "finishes": ["acabado 1"],
  "processes": ["proceso 1"],
  "hardware": ["herraje 1"],
  "fabricationNotes": "Notas sobre cómo fabricarlo",
  "installationNotes": "Notas sobre su instalación",
  "outlineSvgPath": "Un solo path de SVG cerrado que represente la silueta o contorno de la pieza fotografiada. Es una ayuda visual, no una medida. Genera solo los comandos (M/L/C/etc.) normalizados para un viewBox de 0 0 100 100. Para una voluta dibuja la voluta, para una flor dibuja los pétalos, etc. No uses etiquetas <path> ni código HTML, solo el valor del atributo d. Mantenlo simple, menos de 100 comandos."
}
`;

    const result = await model.generateContent([
      prompt,
      {
        inlineData: {
          data: body.data.imageData,
          mimeType: body.data.mimeType
        }
      }
    ]);

    const text = result.response.text();
    const match = text.match(/```(?:json)?\s*([\s\S]*?)\s*```/);
    const jsonStr = match ? match[1] : text;

    // We parse and sanitize
    let parsed: any = {};
    try {
      parsed = JSON.parse(jsonStr);
    } catch (e) {
      throw new Error("El modelo no devolvió JSON válido");
    }

    const SanitizeSchema = z.object({
      name: z.string().default("Ornamento"),
      internalCode: z.string().default("ORN-GENERIC"),
      pieceType: z.string().default("Ornamento"),
      technicalDescription: z.string().nullable().default(null),
      materials: z.array(z.string()).default([]),
      finishes: z.array(z.string()).default([]),
      processes: z.array(z.string()).default([]),
      hardware: z.array(z.string()).default([]),
      fabricationNotes: z.string().nullable().default(null),
      installationNotes: z.string().nullable().default(null),
      outlineSvgPath: z.string().nullable().optional().default(null)
    });

    const safeData = SanitizeSchema.parse(parsed);
    safeData.outlineSvgPath = sanitizeSvgPath(safeData.outlineSvgPath);
    const internalCode = await generateUniqueCode(safeData.internalCode, true);
    res.json({ ...safeData, internalCode });
  } catch (err) {
    console.error("AI Analysis error:", err);
    res.status(502).json({ error: "Fallo al procesar la imagen con IA", details: err instanceof Error ? err.message : String(err) });
  }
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

  const internalCode = await generateUniqueCode(body.data.internalCode);
  const outlineSvgPath = sanitizeSvgPath(body.data.outlineSvgPath);

  const [sheet] = await db.insert(ornamentTechnicalSheetsTable).values({
    ...body.data,
    internalCode,
    outlineSvgPath,
  }).returning();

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

  let internalCode = body.data.internalCode;
  if (internalCode) {
    // Check if it's taken by someone else
    const [conflict] = await db.select({ id: ornamentTechnicalSheetsTable.id }).from(ornamentTechnicalSheetsTable).where(eq(ornamentTechnicalSheetsTable.internalCode, internalCode));
    if (conflict && conflict.id !== existing.id) {
      internalCode = await generateUniqueCode(internalCode);
    }
  }

  const payload = { ...body.data, updatedAt: new Date() } as any;
  if (Object.prototype.hasOwnProperty.call(body.data, "outlineSvgPath")) {
    payload.outlineSvgPath = sanitizeSvgPath(body.data.outlineSvgPath);
  }
  if (internalCode) {
    payload.internalCode = internalCode;
  } else {
    delete payload.internalCode; // don't null it out if empty, retain existing or we might need it, actually wait, if user sends empty internalCode we should generate a new one. But the frontend doesn't send empty unless they cleared it.
  }

  const [sheet] = await db
    .update(ornamentTechnicalSheetsTable)
    .set(payload)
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
