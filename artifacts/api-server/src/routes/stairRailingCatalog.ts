import { basename, extname } from "node:path";
import { Readable } from "node:stream";
import { asc, eq } from "drizzle-orm";
import { Router, type IRouter, type Request, type Response } from "express";
import {
  CreateStairRailingCatalogDesignBody,
  CreateStairRailingCatalogDesignResponse,
  DeleteStairRailingCatalogDesignParams,
  DownloadStairRailingConstructionPlanParams,
  GetStairRailingCatalogDesignParams,
  GetStairRailingCatalogDesignResponse,
  ListAdminStairRailingCatalogResponse,
  ListStairRailingCatalogResponse,
  RequestStairRailingPlanUploadUrlBody,
  RequestStairRailingPlanUploadUrlParams,
  RequestStairRailingPlanUploadUrlResponse,
  UpdateStairRailingCatalogDesignBody,
  UpdateStairRailingCatalogDesignParams,
  UpdateStairRailingCatalogDesignResponse,
} from "@workspace/api-zod";
import { db, stairRailingCatalogTable, type StairRailingCatalogItem } from "@workspace/db";
import { adminAuth } from "../middleware/adminAuth";
import { ObjectNotFoundError, ObjectStorageService } from "../lib/objectStorage";
import { createLocalUpload, deleteLocalObjectPath, isLocalStorage, serveLocalObjectPath } from "../lib/localStorage";
import { slugify } from "../lib/seoSlug";

const router: IRouter = Router();
const storage = new ObjectStorageService();
const MAX_PLAN_BYTES = 25 * 1024 * 1024;
const PLAN_FILE_TYPES: Record<string, string[]> = {
  ".pdf": ["application/pdf", "application/octet-stream"],
  ".jpg": ["image/jpeg", "application/octet-stream"],
  ".jpeg": ["image/jpeg", "application/octet-stream"],
  ".png": ["image/png", "application/octet-stream"],
  ".webp": ["image/webp", "application/octet-stream"],
  ".dwg": ["application/dwg", "application/acad", "application/x-dwg", "application/octet-stream"],
  ".dxf": ["application/dxf", "application/x-dxf", "application/octet-stream"],
  ".zip": ["application/zip", "application/x-zip-compressed", "application/octet-stream"],
};

const optional = (value: string | null | undefined) => typeof value === "string" && value.trim() ? value.trim() : null;
function publicDesign(item: StairRailingCatalogItem) {
  return {
    id: item.id, code: item.code, name: item.name, nameEn: item.nameEn, nameEs: item.nameEs, slug: item.slug,
    descriptionEn: item.descriptionEn, descriptionEs: item.descriptionEs, detailsEn: item.detailsEn, detailsEs: item.detailsEs,
    material: item.material, imageUrl: item.imageUrl, detailImageUrls: item.detailImageUrls,
    isActive: item.isActive, isFeatured: item.isFeatured, sortOrder: item.sortOrder,
  };
}
function adminDesign(item: StairRailingCatalogItem) {
  return {
    ...publicDesign(item),
    hasConstructionPlan: Boolean(item.constructionPlanObjectPath),
    constructionPlanOriginalName: item.constructionPlanOriginalName,
    constructionPlanContentType: item.constructionPlanContentType,
    constructionPlanSize: item.constructionPlanSize,
  };
}
async function uniqueSlug(name: string, currentId?: number) {
  const base = slugify(name) || "stair-railing-design";
  let candidate = base;
  for (let suffix = 2; ; suffix += 1) {
    const [existing] = await db.select({ id: stairRailingCatalogTable.id }).from(stairRailingCatalogTable)
      .where(eq(stairRailingCatalogTable.slug, candidate)).limit(1);
    if (!existing || existing.id === currentId) return candidate;
    candidate = `${base}-${suffix}`;
  }
}
async function deletePlan(path: string | null) {
  if (!path) return;
  if (!path.startsWith("/objects/")) throw new Error("Invalid construction plan object path");
  if (isLocalStorage()) return deleteLocalObjectPath(path);
  return storage.deleteObjectEntity(path);
}
function attachmentHeaders(res: Response, name: string) {
  const safe = name.replace(/[\r\n"\\]/g, "_").replace(/[^\x20-\x7e]/g, "_").slice(0, 180) || "construction-plan";
  res.setHeader("Content-Disposition", `attachment; filename="${safe}"; filename*=UTF-8''${encodeURIComponent(name)}`);
  res.setHeader("Cache-Control", "private, no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
}
function fail(error: unknown, req: Request, res: Response, message: string) {
  req.log.error({ err: error }, message);
  if (!res.headersSent) res.status(500).json({ error: "Stair railing catalog request failed" });
}

router.get("/stair-railing-catalog", async (_req, res) => {
  const designs = await db.select().from(stairRailingCatalogTable).where(eq(stairRailingCatalogTable.isActive, true))
    .orderBy(asc(stairRailingCatalogTable.sortOrder), asc(stairRailingCatalogTable.id));
  res.json(ListStairRailingCatalogResponse.parse({ designs: designs.map(publicDesign) }));
});
router.get("/stair-railing-catalog/:slug", async (req, res) => {
  const params = GetStairRailingCatalogDesignParams.safeParse(req.params);
  if (!params.success) { res.status(400).json({ error: params.error.message }); return; }
  const [design] = await db.select().from(stairRailingCatalogTable).where(eq(stairRailingCatalogTable.slug, params.data.slug)).limit(1);
  if (!design?.isActive) { res.status(404).json({ error: "Stair railing catalog design not found" }); return; }
  res.json(GetStairRailingCatalogDesignResponse.parse(publicDesign(design)));
});
router.get("/admin/stair-railing-catalog", adminAuth, async (_req, res) => {
  const designs = await db.select().from(stairRailingCatalogTable)
    .orderBy(asc(stairRailingCatalogTable.sortOrder), asc(stairRailingCatalogTable.id));
  res.json(ListAdminStairRailingCatalogResponse.parse({ designs: designs.map(adminDesign) }));
});
router.post("/admin/stair-railing-catalog", adminAuth, async (req, res) => {
  const parsed = CreateStairRailingCatalogDesignBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }
  const data = parsed.data;
  if (data.sortOrder !== undefined && !Number.isInteger(data.sortOrder)) { res.status(400).json({ error: "Sort order must be a whole number" }); return; }
  const code = data.code.trim().toUpperCase();
  if (!code || !data.name.trim() || !data.imageUrl.trim()) { res.status(400).json({ error: "Code, name, and primary image are required" }); return; }
  const [duplicate] = await db.select({ id: stairRailingCatalogTable.id }).from(stairRailingCatalogTable).where(eq(stairRailingCatalogTable.code, code)).limit(1);
  if (duplicate) { res.status(409).json({ error: "That stair railing catalog code already exists" }); return; }
  const displayName = data.nameEn?.trim() || data.nameEs?.trim() || data.name.trim();
  const [created] = await db.insert(stairRailingCatalogTable).values({
    code, name: data.name.trim(), nameEn: optional(data.nameEn), nameEs: optional(data.nameEs), slug: await uniqueSlug(displayName),
    descriptionEn: optional(data.descriptionEn), descriptionEs: optional(data.descriptionEs), detailsEn: optional(data.detailsEn),
    detailsEs: optional(data.detailsEs), material: optional(data.material), imageUrl: data.imageUrl.trim(),
    detailImageUrls: data.detailImageUrls ?? [], isActive: data.isActive ?? true, isFeatured: data.isFeatured ?? false, sortOrder: data.sortOrder ?? 0,
  }).returning();
  res.status(201).json(CreateStairRailingCatalogDesignResponse.parse(adminDesign(created)));
});
router.patch("/admin/stair-railing-catalog/:id", adminAuth, async (req, res) => {
  const params = UpdateStairRailingCatalogDesignParams.safeParse(req.params);
  const parsed = UpdateStairRailingCatalogDesignBody.safeParse(req.body);
  if (!params.success) { res.status(400).json({ error: params.error.message }); return; }
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }
  if (!Number.isInteger(params.data.id) || params.data.id < 1 || (parsed.data.sortOrder !== undefined && !Number.isInteger(parsed.data.sortOrder))) {
    res.status(400).json({ error: "Invalid design id or sort order" }); return;
  }
  if (Object.keys(parsed.data).length === 0) { res.status(400).json({ error: "At least one design field is required" }); return; }
  if ((parsed.data.code !== undefined && !parsed.data.code.trim()) || (parsed.data.name !== undefined && !parsed.data.name.trim()) || (parsed.data.imageUrl !== undefined && !parsed.data.imageUrl.trim())) {
    res.status(400).json({ error: "Code, name, and primary image cannot be blank" }); return;
  }
  const [existing] = await db.select().from(stairRailingCatalogTable).where(eq(stairRailingCatalogTable.id, params.data.id)).limit(1);
  if (!existing) { res.status(404).json({ error: "Stair railing catalog design not found" }); return; }
  const code = parsed.data.code?.trim().toUpperCase();
  if (code && code !== existing.code) {
    const [duplicate] = await db.select({ id: stairRailingCatalogTable.id }).from(stairRailingCatalogTable).where(eq(stairRailingCatalogTable.code, code)).limit(1);
    if (duplicate) { res.status(409).json({ error: "That stair railing catalog code already exists" }); return; }
  }
  const nameEn = parsed.data.nameEn === undefined ? existing.nameEn : optional(parsed.data.nameEn);
  const nameEs = parsed.data.nameEs === undefined ? existing.nameEs : optional(parsed.data.nameEs);
  const name = parsed.data.name === undefined ? existing.name : parsed.data.name.trim();
  const [updated] = await db.update(stairRailingCatalogTable).set({
    ...(code ? { code } : {}), ...(parsed.data.name !== undefined ? { name } : {}),
    ...(parsed.data.nameEn !== undefined ? { nameEn } : {}), ...(parsed.data.nameEs !== undefined ? { nameEs } : {}),
    ...(parsed.data.descriptionEn !== undefined ? { descriptionEn: optional(parsed.data.descriptionEn) } : {}),
    ...(parsed.data.descriptionEs !== undefined ? { descriptionEs: optional(parsed.data.descriptionEs) } : {}),
    ...(parsed.data.detailsEn !== undefined ? { detailsEn: optional(parsed.data.detailsEn) } : {}),
    ...(parsed.data.detailsEs !== undefined ? { detailsEs: optional(parsed.data.detailsEs) } : {}),
    ...(parsed.data.material !== undefined ? { material: optional(parsed.data.material) } : {}),
    ...(parsed.data.imageUrl !== undefined ? { imageUrl: parsed.data.imageUrl.trim() } : {}),
    ...(parsed.data.detailImageUrls !== undefined ? { detailImageUrls: parsed.data.detailImageUrls } : {}),
    ...(parsed.data.isActive !== undefined ? { isActive: parsed.data.isActive } : {}),
    ...(parsed.data.isFeatured !== undefined ? { isFeatured: parsed.data.isFeatured } : {}),
    ...(parsed.data.sortOrder !== undefined ? { sortOrder: parsed.data.sortOrder } : {}),
    slug: await uniqueSlug(nameEn || nameEs || name, existing.id), updatedAt: new Date(),
  }).where(eq(stairRailingCatalogTable.id, existing.id)).returning();
  res.json(UpdateStairRailingCatalogDesignResponse.parse(adminDesign(updated)));
});
router.delete("/admin/stair-railing-catalog/:id", adminAuth, async (req, res) => {
  const params = DeleteStairRailingCatalogDesignParams.safeParse(req.params);
  if (!params.success) { res.status(400).json({ error: params.error.message }); return; }
  const [existing] = await db.select().from(stairRailingCatalogTable).where(eq(stairRailingCatalogTable.id, params.data.id)).limit(1);
  if (!existing) { res.status(404).json({ error: "Stair railing catalog design not found" }); return; }
  try { await deletePlan(existing.constructionPlanObjectPath); await db.delete(stairRailingCatalogTable).where(eq(stairRailingCatalogTable.id, existing.id)); res.sendStatus(204); }
  catch (error) { fail(error, req, res, "Could not delete stair railing design and private plan"); }
});
router.post("/admin/stair-railing-catalog/:id/construction-plan/upload-url", adminAuth, async (req, res) => {
  const params = RequestStairRailingPlanUploadUrlParams.safeParse(req.params);
  const parsed = RequestStairRailingPlanUploadUrlBody.safeParse(req.body);
  if (!params.success) { res.status(400).json({ error: params.error.message }); return; }
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }
  const [existing] = await db.select().from(stairRailingCatalogTable).where(eq(stairRailingCatalogTable.id, params.data.id)).limit(1);
  if (!existing) { res.status(404).json({ error: "Stair railing catalog design not found" }); return; }
  const fileName = basename(parsed.data.name).replace(/[\r\n]/g, "_").slice(0, 180);
  const contentType = parsed.data.contentType.toLowerCase().split(";")[0].trim();
  if (!fileName || !PLAN_FILE_TYPES[extname(fileName).toLowerCase()]?.includes(contentType) || !Number.isInteger(parsed.data.size) || parsed.data.size < 1 || parsed.data.size > MAX_PLAN_BYTES) {
    res.status(400).json({ error: "Use a PDF, image, DWG, DXF, or ZIP plan up to 25 MB" }); return;
  }
  try {
    let uploadURL: string; let objectPath: string;
    if (isLocalStorage()) { const local = await createLocalUpload(fileName, contentType); uploadURL = local.uploadURL; objectPath = local.objectPath; }
    else { uploadURL = await storage.getObjectEntityUploadURL(); objectPath = storage.normalizeObjectEntityPath(uploadURL); }
    if (!objectPath.startsWith("/objects/")) throw new Error("Object storage returned an invalid private path");
    if (existing.constructionPlanObjectPath) await deletePlan(existing.constructionPlanObjectPath);
    await db.update(stairRailingCatalogTable).set({ constructionPlanObjectPath: objectPath, constructionPlanOriginalName: fileName, constructionPlanContentType: contentType, constructionPlanSize: parsed.data.size, updatedAt: new Date() }).where(eq(stairRailingCatalogTable.id, existing.id));
    res.json(RequestStairRailingPlanUploadUrlResponse.parse({ uploadURL, objectPath, metadata: { name: fileName, size: parsed.data.size, contentType } }));
  } catch (error) { fail(error, req, res, "Could not create a stair railing plan upload URL"); }
});
router.get("/admin/stair-railing-catalog/:id/construction-plan", adminAuth, async (req, res) => {
  const params = DownloadStairRailingConstructionPlanParams.safeParse(req.params);
  if (!params.success) { res.status(400).json({ error: params.error.message }); return; }
  const [design] = await db.select().from(stairRailingCatalogTable).where(eq(stairRailingCatalogTable.id, params.data.id)).limit(1);
  if (!design?.constructionPlanObjectPath) { res.status(404).json({ error: "Construction plan not found" }); return; }
  const fileName = design.constructionPlanOriginalName || `${design.code}-construction-plan`;
  try {
    attachmentHeaders(res, fileName);
    if (isLocalStorage()) { await serveLocalObjectPath(design.constructionPlanObjectPath, res); return; }
    const response = await storage.downloadObject(await storage.getObjectEntityFile(design.constructionPlanObjectPath));
    res.status(response.status); response.headers.forEach((value, key) => res.setHeader(key, value)); attachmentHeaders(res, fileName);
    if (response.body) Readable.fromWeb(response.body as ReadableStream<Uint8Array>).pipe(res); else res.end();
  } catch (error) {
    if (error instanceof ObjectNotFoundError) { res.status(404).json({ error: "Construction plan not found" }); return; }
    fail(error, req, res, "Could not download private stair railing construction plan");
  }
});
export default router;