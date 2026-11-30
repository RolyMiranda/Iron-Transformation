import express, { Router, type IRouter } from "express";
import { asc, eq, sql } from "drizzle-orm";
import { db, pool, ornamentTechnicalSheetsTable, productsTable } from "@workspace/db";
import { z } from "zod";
import { adminAuth } from "../middleware/adminAuth";
import { sanitizeSvgPath } from "../lib/svgSanitizer";
import { formatOrnamentCode } from "../lib/ornamentCode";
import { generateStoreSku, mapSheetToProductSpecs } from "../lib/ornamentStoreProductMapper";
import { callCompletion } from "../lib/aiProvider";
import { publicProductSlug, slugify } from "../lib/seoSlug";
import { hasPositiveSalePrice, normalizeUpcomingProduct } from "../lib/productState";
import { generateVisionTextWithFallback, VisionProviderUnavailableError } from "../lib/visionAnalysis";

const router: IRouter = Router();
const IdParams = z.object({ id: z.coerce.number().int().positive() });

async function withTimeout<T>(promise: Promise<T>, milliseconds: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error("La generación de descripciones tardó demasiado")), milliseconds);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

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
  imageUrls: z.array(z.string()).max(3, "Cada ficha admite hasta 3 imágenes").optional().default([]),
  relatedProductId: z.number().int().positive().nullable().optional(),
  isActive: z.boolean().optional().default(true),
});

const ImageAnalysisBody = z.object({
  imageData: z.string().min(1).max(11_200_000),
  mimeType: z.enum(["image/jpeg", "image/png", "image/webp", "image/heic", "image/heif"]),
});

router.get("/ornament-technical-sheets", adminAuth, async (_req, res): Promise<void> => {
  const sheets = await db
    .select()
    .from(ornamentTechnicalSheetsTable)
    .orderBy(asc(ornamentTechnicalSheetsTable.name));
  res.json(sheets);
});

// La página pública de pedidos solo necesita referencias visuales y medidas
// aprobadas; nunca debe recibir notas internas ni datos de fabricación privada.
router.get("/ornament-technical-sheets/public", async (_req, res): Promise<void> => {
  const sheets = await db
    .select({
      id: ornamentTechnicalSheetsTable.id,
      name: ornamentTechnicalSheetsTable.name,
      pieceType: ornamentTechnicalSheetsTable.pieceType,
      units: ornamentTechnicalSheetsTable.units,
      dimensions: ornamentTechnicalSheetsTable.dimensions,
      additionalMeasurements: ornamentTechnicalSheetsTable.additionalMeasurements,
      materials: ornamentTechnicalSheetsTable.materials,
      finishes: ornamentTechnicalSheetsTable.finishes,
      imageUrls: ornamentTechnicalSheetsTable.imageUrls,
      relatedProductId: ornamentTechnicalSheetsTable.relatedProductId,
    })
    .from(ornamentTechnicalSheetsTable)
    .where(eq(ornamentTechnicalSheetsTable.isActive, true))
    .orderBy(asc(ornamentTechnicalSheetsTable.name));
  res.json(sheets);
});

router.post("/ornament-technical-sheets/analyze-image", adminAuth, async (req, res): Promise<void> => {
  const body = ImageAnalysisBody.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: body.error.message });
    return;
  }

  if (!process.env.GEMINI_API_KEY && !process.env.GROQ_API_KEY && !process.env.ANTHROPIC_API_KEY) {
    res.status(503).json({ error: "Configura un proveedor de análisis visual para usar esta función." });
    return;
  }

  try {
    const prompt = `
Analiza esta imagen de un ornamento o pieza de herrería y propón los datos técnicos.
Devuelve únicamente un objeto JSON válido, sin bloques Markdown ni texto adicional.
NO inventes dimensiones (scale, size), pesos, ni tolerancias ni mediciones inferidas (está estrictamente prohibido, omítelos de tu respuesta).

El JSON debe tener EXACTAMENTE esta estructura:
{
  "name": "Descriptive product name in English",
  "pieceType": "Piece type in English (e.g. rosette, scroll, finial, panel)",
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
    const schema = {
      type: "object" as const,
      properties: {
        name: { type: "string" },
        pieceType: { type: "string" },
        technicalDescription: { type: "string" },
        materials: { type: "array", items: { type: "string" } },
        finishes: { type: "array", items: { type: "string" } },
        processes: { type: "array", items: { type: "string" } },
        hardware: { type: "array", items: { type: "string" } },
        fabricationNotes: { type: ["string", "null"] },
        installationNotes: { type: ["string", "null"] },
        outlineSvgPath: { type: ["string", "null"] },
      },
      required: [
        "name",
        "pieceType",
        "technicalDescription",
        "materials",
        "finishes",
        "processes",
        "hardware",
        "fabricationNotes",
        "installationNotes",
        "outlineSvgPath",
      ],
      additionalProperties: false,
    };
    const SanitizeSchema = z.object({
      name: z.string().default("Ornament"),
      pieceType: z.string().default("Ornament"),
      technicalDescription: z.string().nullable().default(null),
      materials: z.array(z.string()).default([]),
      finishes: z.array(z.string()).default([]),
      processes: z.array(z.string()).default([]),
      hardware: z.array(z.string()).default([]),
      fabricationNotes: z.string().nullable().default(null),
      installationNotes: z.string().nullable().default(null),
      outlineSvgPath: z.string().nullable().optional().default(null)
    });

    const parseResponse = (responseText: string) => {
      const match = responseText.match(/```(?:json)?\s*([\s\S]*?)\s*```/);
      try {
        return SanitizeSchema.safeParse(JSON.parse(match ? match[1] : responseText));
      } catch {
        return SanitizeSchema.safeParse(null);
      }
    };
    const text = await generateVisionTextWithFallback(prompt, body.data, schema, (responseText) => parseResponse(responseText).success);
    const parsed = parseResponse(text);
    if (!parsed.success) throw new Error("El modelo no devolvió JSON válido");

    const safeData = parsed.data;
    safeData.outlineSvgPath = sanitizeSvgPath(safeData.outlineSvgPath);
    res.json(safeData);
  } catch (err) {
    const details = err instanceof Error ? err.message : String(err);
    const unavailable = err instanceof VisionProviderUnavailableError;
    const timedOut = /superó el límite|timed out|timeout/i.test(details);
    const providerUnavailable = /\b(429|503)\b|high demand|service unavailable/i.test(details);
    req.log.error({
      unavailable,
      timedOut,
      providerUnavailable,
      failureType: unavailable ? "no_provider" : timedOut ? "timeout" : providerUnavailable ? "provider_busy" : "analysis_error",
    }, "Ornament image analysis failed");
    res.status(unavailable || providerUnavailable ? 503 : timedOut ? 504 : 502).json({
      error: unavailable
        ? "El análisis visual no está configurado."
        : timedOut
          ? "El análisis tardó demasiado. Intenta nuevamente; la imagen ya quedó adjunta."
          : providerUnavailable
            ? "Los proveedores de análisis están temporalmente ocupados. Intenta nuevamente; la imagen ya quedó adjunta."
            : "Fallo al procesar la imagen con IA.",
      details,
    });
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

  const outlineSvgPath = sanitizeSvgPath(body.data.outlineSvgPath);
  const codeResult = await pool.query<{ sequence_value: string }>(
    "SELECT nextval('ornament_technical_sheet_code_seq')::text AS sequence_value",
  );
  const internalCode = formatOrnamentCode(BigInt(codeResult.rows[0].sequence_value));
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

  const payload = { ...body.data, updatedAt: new Date() } as any;
  if (Object.prototype.hasOwnProperty.call(body.data, "outlineSvgPath")) {
    payload.outlineSvgPath = sanitizeSvgPath(body.data.outlineSvgPath);
  }
  delete payload.internalCode;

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


router.post("/ornament-technical-sheets/:id/store-product", adminAuth, async (req, res): Promise<void> => {
  const params = IdParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const bodySchema = z.object({
    enabled: z.boolean(),
    isUpcoming: z.boolean().default(false),
    price: z.number().nonnegative().nullable().optional(),
    inventoryQuantity: z.number().int().nonnegative().nullable().optional(),
    pickupOnly: z.boolean().default(false),
    isActive: z.boolean().default(true),
    descriptionEn: z.string().nullable().optional(),
    descriptionEs: z.string().nullable().optional(),
  });

  const body = bodySchema.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: body.error.message });
    return;
  }

  try {
    await db.transaction(async (tx) => {
      const [sheet] = await tx.select().from(ornamentTechnicalSheetsTable).where(eq(ornamentTechnicalSheetsTable.id, params.data.id));

      if (!sheet) {
        res.status(404).json({ error: "Technical sheet not found" });
        return;
      }

      const {
        enabled,
        isUpcoming,
        price,
        inventoryQuantity,
        pickupOnly,
        isActive,
        descriptionEn,
        descriptionEs,
      } = body.data;
      if (!enabled) {
        if (!sheet.relatedProductId) {
          res.json({ sheet, product: null });
          return;
        }
        const [disabledProduct] = await tx
          .update(productsTable)
          .set({ isShopItem: false, isActive: false, updatedAt: new Date() })
          .where(eq(productsTable.id, sheet.relatedProductId))
          .returning();
        res.json({
          sheet,
          product: disabledProduct ? { ...disabledProduct, slug: publicProductSlug(disabledProduct) } : null,
        });
        return;
      }

      if (!isUpcoming && !hasPositiveSalePrice({ isUpcoming, price })) {
        res.status(400).json({ error: "El precio es obligatorio para vender este ornamento en la tienda." });
        return;
      }
      if (!isUpcoming && (!sheet.materials?.length || !sheet.finishes?.length)) {
        res.status(400).json({ error: "Completa al menos un material y un acabado en la ficha técnica antes de publicarla en la tienda." });
        return;
      }

      let aiDescriptionEn = descriptionEn;
      let aiDescriptionEs = descriptionEs;

      // Auto-fill bilingual commercial descriptions only for products that are
      // actually being sold. Upcoming previews must never invent commercial
      // copy or physical/commercial fields.
      if (!isUpcoming && (!aiDescriptionEn || !aiDescriptionEs)) {
        req.log.info({ sheetId: sheet.id }, "Generating AI store descriptions for technical sheet");
        try {
          const specs = {
            units: sheet.units as "in" | "cm" | "mm",
            pieceType: sheet.pieceType,
            dimensions: sheet.dimensions,
            weight: sheet.weight,
            tolerances: sheet.tolerances,
            technicalDescription: sheet.technicalDescription,
            materials: sheet.materials,
            finishes: sheet.finishes,
            processes: sheet.processes,
            hardware: sheet.hardware,
          };

          const englishPromise = aiDescriptionEn
            ? Promise.resolve(aiDescriptionEn)
            : callCompletion([
              {
                role: "system",
                content: "Write a concise commercial description in English for a handcrafted metalwork piece. Do not invent dimensions, materials, processes, or uses. Use only the supplied data. Return only two paragraphs of plain text, without markdown."
              },
              {
                role: "user",
                content: JSON.stringify({
                  name: sheet.name,
                  category: "Ornamentos",
                  style: sheet.pieceType || "Ornament",
                  material: sheet.materials?.join(", ") || "",
                  finish: sheet.finishes?.join(", ") || "",
                  technicalSpecs: specs,
                })
              }
            ], { max_tokens: 500 });
          const spanishPromise = aiDescriptionEs
            ? Promise.resolve(aiDescriptionEs)
            : callCompletion([
              {
                role: "system",
                content: "Escribe una descripción comercial en español para una pieza de herrería artesanal. No inventes medidas, materiales, procesos ni usos. Usa únicamente los datos entregados. Devuelve solo dos párrafos de texto, sin markdown."
              },
              {
                role: "user",
                content: JSON.stringify({
                  name: sheet.name,
                  category: "Ornamentos",
                  style: sheet.pieceType || "Ornament",
                  material: sheet.materials?.join(", ") || "",
                  finish: sheet.finishes?.join(", ") || "",
                  technicalSpecs: specs,
                })
              }
            ], { max_tokens: 500 });
          [aiDescriptionEn, aiDescriptionEs] = await withTimeout(
            Promise.all([englishPromise, spanishPromise]),
            45_000,
          );
        } catch (err) {
          req.log.error({ err }, "AI description generation failed");
          res.status(502).json({ error: "No se pudieron generar las descripciones. Puedes escribirlas manualmente y volver a guardar." });
          return;
        }
      }

      const productPayload = normalizeUpcomingProduct({
        name: sheet.name,
        category: "Ornamentos",
        style: sheet.pieceType || "Ornament",
        material: sheet.materials.join(", "),
        finish: sheet.finishes.join(", "),
        imageUrls: sheet.imageUrls || [],
        price: isUpcoming ? (price ?? null) : price,
        inventoryQuantity: isUpcoming ? 0 : inventoryQuantity,
        pickupOnly: isUpcoming ? false : pickupOnly,
        isShopItem: true,
        isUpcoming,
        isActive,
        descriptionEn: aiDescriptionEn ?? null,
        descriptionEs: aiDescriptionEs ?? null,
        description: aiDescriptionEn,
        brand: "Iron Transformation",
        productType: "Decorative Iron Ornament",
        technicalSpecs: mapSheetToProductSpecs(sheet),
      });

      const targetSku = generateStoreSku(sheet.internalCode);
      await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext(${targetSku}))`);

      // Shop readiness checks apply to sale products only. Upcoming products
      // are public previews and intentionally may omit commercial data.
      if (!isUpcoming && ((sheet.imageUrls?.length || 0) === 0 || !aiDescriptionEn || !aiDescriptionEs)) {
        res.status(400).json({ error: "El producto comercial requiere precio, al menos una imagen y descripciones bilingües." });
        return;
      }

      let productResult;

      if (sheet.relatedProductId) {
        const [existingProduct] = await tx.select().from(productsTable).where(eq(productsTable.id, sheet.relatedProductId));
        if (existingProduct) {
          // Sync, do not overwrite existing descriptions/price if they are explicitly present?
          // "explicit request commercial values win. Existing product values should not be overwritten with blanks"
          // "meaningful sheet updates should sync name, images, technicalSpecs, material/finish/style"

          [productResult] = await tx.update(productsTable).set({
            ...productPayload,
            descriptionEn: aiDescriptionEn || existingProduct.descriptionEn,
            descriptionEs: aiDescriptionEs || existingProduct.descriptionEs,
             price: isUpcoming ? null : (price ?? existingProduct.price),
             pricePerFt: isUpcoming ? null : existingProduct.pricePerFt,
            inventoryQuantity: isUpcoming ? 0 : (inventoryQuantity ?? existingProduct.inventoryQuantity),
            pickupOnly: isUpcoming ? false : (pickupOnly ?? existingProduct.pickupOnly),
            sku: existingProduct.sku || targetSku, // Preserve if existing has a different SKU? No, SKU deterministic
            updatedAt: new Date()
          }).where(eq(productsTable.id, existingProduct.id)).returning();
        }
      }

      if (!productResult) {
        // Try linking by SKU if unlinked product exists
        const [existingBySku] = await tx.select().from(productsTable).where(eq(productsTable.sku, targetSku));

        if (existingBySku) {
           [productResult] = await tx.update(productsTable).set({
            ...productPayload,
            descriptionEn: aiDescriptionEn || existingBySku.descriptionEn,
            descriptionEs: aiDescriptionEs || existingBySku.descriptionEs,
              price: isUpcoming ? null : (price ?? existingBySku.price),
              pricePerFt: isUpcoming ? null : existingBySku.pricePerFt,
             inventoryQuantity: isUpcoming ? 0 : (inventoryQuantity ?? existingBySku.inventoryQuantity),
             pickupOnly: isUpcoming ? false : (pickupOnly ?? existingBySku.pickupOnly),
            updatedAt: new Date()
          }).where(eq(productsTable.id, existingBySku.id)).returning();
        } else {
          // Generate unique slug
          const baseSlug = slugify(sheet.name);
          let uniqueSlug = baseSlug;
          for (let suffix = 2; ; suffix += 1) {
            const [taken] = await tx.select({ id: productsTable.id }).from(productsTable).where(eq(productsTable.slug, uniqueSlug));
            if (!taken) break;
            uniqueSlug = `${baseSlug}-${suffix}`;
          }

          [productResult] = await tx.insert(productsTable).values({
            ...productPayload,
            sku: targetSku,
            slug: uniqueSlug
          }).returning();
        }

        // Link to sheet
        await tx.update(ornamentTechnicalSheetsTable).set({
          relatedProductId: productResult.id
        }).where(eq(ornamentTechnicalSheetsTable.id, sheet.id));

        sheet.relatedProductId = productResult.id;
      }

      const { shippingNotes, ...publicFields } = productResult;

      // Compute correct return fields
      const finalProduct = {
        ...publicFields,
        slug: publicProductSlug(productResult),
      };

      res.json({ sheet, product: finalProduct });
    });
  } catch (err) {
    req.log.error({ err }, "Error creating store product from technical sheet");
    res.status(500).json({ error: "Internal server error" });
  }
});
export default router;
