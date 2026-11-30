import { basename, extname } from "node:path";
import { asc, eq, sql } from "drizzle-orm";
import { Router, type IRouter, type Request, type Response } from "express";
import {
  CreateFenceCatalogDesignBody,
  CreateFenceCatalogDesignResponse,
  DeleteFenceCatalogDesignParams,
  DownloadFenceConstructionPlanParams,
  GetFenceCatalogDesignParams,
  GetFenceCatalogDesignResponse,
  ListAdminFenceCatalogResponse,
  ListFenceCatalogResponse,
  RequestFencePlanUploadUrlBody,
  RequestFencePlanUploadUrlParams,
  RequestFencePlanUploadUrlResponse,
  UpdateFenceCatalogDesignBody,
  UpdateFenceCatalogDesignParams,
  UpdateFenceCatalogDesignResponse,
} from "@workspace/api-zod";
import {
  db,
  fenceCatalogTable,
  type FenceCatalogItem,
} from "@workspace/db";
import { adminAuth } from "../middleware/adminAuth";
import { ObjectNotFoundError, ObjectStorageService } from "../lib/objectStorage";
import {
  createLocalUpload,
  deleteLocalObjectPath,
  isLocalStorage,
  serveLocalObjectPath,
} from "../lib/localStorage";
import { slugify } from "../lib/seoSlug";
import { nextSequentialCatalogCode } from "../lib/catalogCodes";
import { Readable } from "node:stream";
import rateLimit from "express-rate-limit";
import { requestSocketIpKey } from "../lib/requestIp";
import {
  CONSTRUCTION_PLAN_TYPES,
  inspectStoredObject,
  validateStoredUpload,
  validateUploadRequest,
} from "../lib/uploadValidation";

const router: IRouter = Router();
const objectStorageService = new ObjectStorageService();
const MAX_PLAN_BYTES = 25 * 1024 * 1024;
const planUploadLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 60,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  keyGenerator: requestSocketIpKey,
  validate: { xForwardedForHeader: false },
});

function cleanOptional(value: string | null | undefined): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function publicDesign(item: FenceCatalogItem) {
  return {
    id: item.id,
    code: item.code,
    name: item.name,
    nameEn: item.nameEn,
    nameEs: item.nameEs,
    slug: item.slug,
    descriptionEn: item.descriptionEn,
    descriptionEs: item.descriptionEs,
    detailsEn: item.detailsEn,
    detailsEs: item.detailsEs,
    material: item.material,
    imageUrl: item.imageUrl,
    detailImageUrls: item.detailImageUrls,
    isActive: item.isActive,
    isFeatured: item.isFeatured,
    sortOrder: item.sortOrder,
  };
}

function adminDesign(item: FenceCatalogItem) {
  return {
    ...publicDesign(item),
    hasConstructionPlan: Boolean(item.constructionPlanObjectPath),
    constructionPlanOriginalName: item.constructionPlanOriginalName,
    constructionPlanContentType: item.constructionPlanContentType,
    constructionPlanSize: item.constructionPlanSize,
  };
}

async function uniqueSlug(name: string, currentId?: number): Promise<string> {
  const base = slugify(name) || "fence-design";
  let candidate = base;
  for (let suffix = 2; ; suffix += 1) {
    const [existing] = await db
      .select({ id: fenceCatalogTable.id })
      .from(fenceCatalogTable)
      .where(eq(fenceCatalogTable.slug, candidate))
      .limit(1);
    if (!existing || existing.id === currentId) return candidate;
    candidate = `${base}-${suffix}`;
  }
}

async function deletePlanObject(objectPath: string | null): Promise<void> {
  if (!objectPath) return;
  if (!objectPath.startsWith("/objects/")) {
    throw new Error("Invalid construction plan object path");
  }
  if (isLocalStorage()) {
    await deleteLocalObjectPath(objectPath);
    return;
  }
  await objectStorageService.deleteObjectEntity(objectPath);
}

function attachmentHeaders(res: Response, fileName: string): void {
  const fallback = fileName
    .replace(/[\r\n"\\]/g, "_")
    .replace(/[^\x20-\x7e]/g, "_")
    .slice(0, 180) || "construction-plan";
  res.setHeader(
    "Content-Disposition",
    `attachment; filename="${fallback}"; filename*=UTF-8''${encodeURIComponent(fileName)}`,
  );
  res.setHeader("Cache-Control", "private, no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
}

function logAndReply(error: unknown, req: Request, res: Response, message: string): void {
  req.log.error({ err: error }, message);
  if (!res.headersSent) res.status(500).json({ error: "Fence catalog request failed" });
}

router.get("/fence-catalog", async (_req, res): Promise<void> => {
  const designs = await db
    .select()
    .from(fenceCatalogTable)
    .where(eq(fenceCatalogTable.isActive, true))
    .orderBy(asc(fenceCatalogTable.sortOrder), asc(fenceCatalogTable.id));
  res.json(ListFenceCatalogResponse.parse({ designs: designs.map(publicDesign) }));
});

router.get("/fence-catalog/:slug", async (req, res): Promise<void> => {
  const params = GetFenceCatalogDesignParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const [design] = await db
    .select()
    .from(fenceCatalogTable)
    .where(eq(fenceCatalogTable.slug, params.data.slug))
    .limit(1);
  if (!design?.isActive) {
    res.status(404).json({ error: "Fence catalog design not found" });
    return;
  }
  res.json(GetFenceCatalogDesignResponse.parse(publicDesign(design)));
});

router.get("/admin/fence-catalog", adminAuth, async (_req, res): Promise<void> => {
  const designs = await db
    .select()
    .from(fenceCatalogTable)
    .orderBy(asc(fenceCatalogTable.sortOrder), asc(fenceCatalogTable.id));
  res.json(ListAdminFenceCatalogResponse.parse({ designs: designs.map(adminDesign) }));
});

router.post("/admin/fence-catalog", adminAuth, async (req, res): Promise<void> => {
  const parsed = CreateFenceCatalogDesignBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const data = parsed.data;
  if (data.sortOrder !== undefined && !Number.isInteger(data.sortOrder)) {
    res.status(400).json({ error: "Sort order must be a whole number" });
    return;
  }
  if (!data.name.trim() || !data.imageUrl.trim()) {
    res.status(400).json({ error: "Name and primary image are required" });
    return;
  }
  const displayName = data.nameEn?.trim() || data.nameEs?.trim() || data.name.trim();
  const slug = await uniqueSlug(displayName);
  const [created] = await db.transaction(async (tx) => {
    await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext('catalog-code:fence'))`);
    const existingCodes = await tx.select({ code: fenceCatalogTable.code }).from(fenceCatalogTable);
    const code = nextSequentialCatalogCode(existingCodes.map((row) => row.code), {
      fallbackPrefix: "FENCE-",
      fallbackWidth: 6,
    });
    return tx.insert(fenceCatalogTable).values({
      code,
      name: data.name.trim(),
      nameEn: cleanOptional(data.nameEn),
      nameEs: cleanOptional(data.nameEs),
      slug,
      descriptionEn: cleanOptional(data.descriptionEn),
      descriptionEs: cleanOptional(data.descriptionEs),
      detailsEn: cleanOptional(data.detailsEn),
      detailsEs: cleanOptional(data.detailsEs),
      material: cleanOptional(data.material),
      imageUrl: data.imageUrl.trim(),
      detailImageUrls: data.detailImageUrls ?? [],
      isActive: data.isActive ?? true,
      isFeatured: data.isFeatured ?? false,
      sortOrder: data.sortOrder ?? 0,
    }).returning();
  });
  res.status(201).json(CreateFenceCatalogDesignResponse.parse(adminDesign(created)));
});

router.patch("/admin/fence-catalog/:id", adminAuth, async (req, res): Promise<void> => {
  const params = UpdateFenceCatalogDesignParams.safeParse(req.params);
  const parsed = UpdateFenceCatalogDesignBody.safeParse(req.body);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  if (!Number.isInteger(params.data.id) || params.data.id < 1) {
    res.status(400).json({ error: "Invalid design id" });
    return;
  }
  if (parsed.data.sortOrder !== undefined && !Number.isInteger(parsed.data.sortOrder)) {
    res.status(400).json({ error: "Sort order must be a whole number" });
    return;
  }
  if (
    (parsed.data.name !== undefined && !parsed.data.name.trim()) ||
    (parsed.data.imageUrl !== undefined && !parsed.data.imageUrl.trim())
  ) {
    res.status(400).json({ error: "Name and primary image cannot be blank" });
    return;
  }
  if (Object.keys(parsed.data).length === 0) {
    res.status(400).json({ error: "At least one design field is required" });
    return;
  }
  const [existing] = await db
    .select()
    .from(fenceCatalogTable)
    .where(eq(fenceCatalogTable.id, params.data.id))
    .limit(1);
  if (!existing) {
    res.status(404).json({ error: "Fence catalog design not found" });
    return;
  }
  const nameEn = parsed.data.nameEn === undefined ? existing.nameEn : cleanOptional(parsed.data.nameEn);
  const nameEs = parsed.data.nameEs === undefined ? existing.nameEs : cleanOptional(parsed.data.nameEs);
  const name = parsed.data.name === undefined ? existing.name : parsed.data.name.trim();
  const slugBasis = nameEn || nameEs || name;
  const [updated] = await db.update(fenceCatalogTable).set({
    ...(parsed.data.name !== undefined ? { name } : {}),
    ...(parsed.data.nameEn !== undefined ? { nameEn } : {}),
    ...(parsed.data.nameEs !== undefined ? { nameEs } : {}),
    ...(parsed.data.descriptionEn !== undefined ? { descriptionEn: cleanOptional(parsed.data.descriptionEn) } : {}),
    ...(parsed.data.descriptionEs !== undefined ? { descriptionEs: cleanOptional(parsed.data.descriptionEs) } : {}),
    ...(parsed.data.detailsEn !== undefined ? { detailsEn: cleanOptional(parsed.data.detailsEn) } : {}),
    ...(parsed.data.detailsEs !== undefined ? { detailsEs: cleanOptional(parsed.data.detailsEs) } : {}),
    ...(parsed.data.material !== undefined ? { material: cleanOptional(parsed.data.material) } : {}),
    ...(parsed.data.imageUrl !== undefined ? { imageUrl: parsed.data.imageUrl.trim() } : {}),
    ...(parsed.data.detailImageUrls !== undefined ? { detailImageUrls: parsed.data.detailImageUrls } : {}),
    ...(parsed.data.isActive !== undefined ? { isActive: parsed.data.isActive } : {}),
    ...(parsed.data.isFeatured !== undefined ? { isFeatured: parsed.data.isFeatured } : {}),
    ...(parsed.data.sortOrder !== undefined ? { sortOrder: parsed.data.sortOrder } : {}),
    slug: await uniqueSlug(slugBasis, existing.id),
    updatedAt: new Date(),
  }).where(eq(fenceCatalogTable.id, existing.id)).returning();
  res.json(UpdateFenceCatalogDesignResponse.parse(adminDesign(updated)));
});

router.delete("/admin/fence-catalog/:id", adminAuth, async (req, res): Promise<void> => {
  const params = DeleteFenceCatalogDesignParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  if (!Number.isInteger(params.data.id) || params.data.id < 1) {
    res.status(400).json({ error: "Invalid design id" });
    return;
  }
  const [existing] = await db
    .select()
    .from(fenceCatalogTable)
    .where(eq(fenceCatalogTable.id, params.data.id))
    .limit(1);
  if (!existing) {
    res.status(404).json({ error: "Fence catalog design not found" });
    return;
  }
  try {
    await deletePlanObject(existing.constructionPlanObjectPath);
    await db.delete(fenceCatalogTable).where(eq(fenceCatalogTable.id, existing.id));
    res.sendStatus(204);
  } catch (error) {
    logAndReply(error, req, res, "Could not delete fence design and private plan");
  }
});

router.post(
  "/admin/fence-catalog/:id/construction-plan/upload-url",
  adminAuth,
  planUploadLimiter,
  async (req, res): Promise<void> => {
    const params = RequestFencePlanUploadUrlParams.safeParse(req.params);
    const parsed = RequestFencePlanUploadUrlBody.safeParse(req.body);
    if (!params.success) {
      res.status(400).json({ error: params.error.message });
      return;
    }
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.message });
      return;
    }
    if (!Number.isInteger(params.data.id) || params.data.id < 1) {
      res.status(400).json({ error: "Invalid design id" });
      return;
    }
    const [existing] = await db
      .select()
      .from(fenceCatalogTable)
      .where(eq(fenceCatalogTable.id, params.data.id))
      .limit(1);
    if (!existing) {
      res.status(404).json({ error: "Fence catalog design not found" });
      return;
    }

    const fileName = basename(parsed.data.name).replace(/[\r\n]/g, "_").slice(0, 180);
    const extension = extname(fileName).toLowerCase();
    const checked = validateUploadRequest(
      fileName,
      parsed.data.size,
      parsed.data.contentType,
      CONSTRUCTION_PLAN_TYPES,
      MAX_PLAN_BYTES,
    );
    const contentType = checked?.contentType ?? "";
    const extensionTypes: Record<string, string> = {
      ".pdf": "application/pdf",
      ".jpg": "image/jpeg",
      ".jpeg": "image/jpeg",
      ".png": "image/png",
      ".webp": "image/webp",
      ".dwg": "application/x-autocad",
      ".dxf": "application/dxf",
      ".zip": "application/zip",
    };
    if (
      !fileName ||
      !checked ||
      extensionTypes[extension] !== contentType
    ) {
      res.status(400).json({ error: "Use a PDF, image, DWG, DXF, or ZIP plan up to 25 MB" });
      return;
    }

    try {
      let uploadURL: string;
      let objectPath: string;
      if (isLocalStorage()) {
        const local = await createLocalUpload(fileName, contentType, {
          namespace: `private/fence/${existing.id}`,
          expectedSize: parsed.data.size,
          maxBytes: MAX_PLAN_BYTES,
        });
        uploadURL = local.uploadURL;
        objectPath = local.objectPath;
      } else {
        uploadURL = await objectStorageService.getObjectEntityUploadURL({
          namespace: `private/fence/${existing.id}`,
          contentType,
        });
        objectPath = objectStorageService.normalizeObjectEntityPath(uploadURL);
      }
      if (!objectPath.startsWith("/objects/")) {
        throw new Error("Object storage returned an invalid private path");
      }
      if (existing.constructionPlanObjectPath) {
        await deletePlanObject(existing.constructionPlanObjectPath);
      }
      await db.update(fenceCatalogTable).set({
        constructionPlanObjectPath: objectPath,
        constructionPlanOriginalName: fileName,
        constructionPlanContentType: contentType,
        constructionPlanSize: parsed.data.size,
        updatedAt: new Date(),
      }).where(eq(fenceCatalogTable.id, existing.id));
      res.json(RequestFencePlanUploadUrlResponse.parse({
        uploadURL,
        objectPath,
        metadata: {
          name: fileName,
          size: parsed.data.size,
          contentType,
        },
      }));
    } catch (error) {
      logAndReply(error, req, res, "Could not create a fence plan upload URL");
    }
  },
);

router.get(
  "/admin/fence-catalog/:id/construction-plan",
  adminAuth,
  async (req, res): Promise<void> => {
    const params = DownloadFenceConstructionPlanParams.safeParse(req.params);
    if (!params.success) {
      res.status(400).json({ error: params.error.message });
      return;
    }
    if (!Number.isInteger(params.data.id) || params.data.id < 1) {
      res.status(400).json({ error: "Invalid design id" });
      return;
    }
    const [design] = await db
      .select()
      .from(fenceCatalogTable)
      .where(eq(fenceCatalogTable.id, params.data.id))
      .limit(1);
    if (!design?.constructionPlanObjectPath) {
      res.status(404).json({ error: "Construction plan not found" });
      return;
    }
    const fileName = design.constructionPlanOriginalName || `${design.code}-construction-plan`;
    try {
      const inspection = await inspectStoredObject(design.constructionPlanObjectPath, objectStorageService);
      if (
        !validateStoredUpload(inspection, {
          expectedSize: design.constructionPlanSize ?? undefined,
          expectedMimeType: design.constructionPlanContentType ?? undefined,
          allowedTypes: CONSTRUCTION_PLAN_TYPES,
          maxBytes: MAX_PLAN_BYTES,
        }) ||
        !inspection.detectedMimeType
      ) {
        res.status(404).json({ error: "Construction plan not found" });
        return;
      }
      attachmentHeaders(res, fileName);
      res.setHeader("Content-Type", inspection.detectedMimeType);
      if (isLocalStorage()) {
        await serveLocalObjectPath(design.constructionPlanObjectPath, res);
        return;
      }
      const file = await objectStorageService.getObjectEntityFile(design.constructionPlanObjectPath);
      const response = await objectStorageService.downloadObject(file);
      res.status(response.status);
      response.headers.forEach((value, key) => res.setHeader(key, value));
      attachmentHeaders(res, fileName);
      if (response.body) {
        Readable.fromWeb(response.body as ReadableStream<Uint8Array>).pipe(res);
      } else {
        res.end();
      }
    } catch (error) {
      if (error instanceof ObjectNotFoundError) {
        res.status(404).json({ error: "Construction plan not found" });
        return;
      }
      logAndReply(error, req, res, "Could not download private fence construction plan");
    }
  },
);

export default router;