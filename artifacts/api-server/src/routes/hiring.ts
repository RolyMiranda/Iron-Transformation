import { Readable } from "node:stream";
import { Router, type IRouter } from "express";
import rateLimit from "express-rate-limit";
import { requestSocketIpKey } from "../lib/requestIp";
import { desc, eq } from "drizzle-orm";
import { db, directWorkers, welderApplications, type DirectWorkerCustomField } from "@workspace/db";
import {
  CreateWelderApplicationBody,
  RequestUploadUrlBody,
  RequestUploadUrlResponse,
  UpdateWelderApplicationBody,
} from "@workspace/api-zod";
import { z } from "zod";
import { adminAuth } from "../middleware/adminAuth";
import { notifyAdmin } from "../lib/adminNotifications";
import { sendWelderApplicationNotificationEmail } from "../lib/emailMarketing";
import { ObjectNotFoundError, ObjectStorageService } from "../lib/objectStorage";
import { createLocalUpload, isLocalStorage, serveLocalObjectPath } from "../lib/localStorage";
import {
  ADMIN_IMAGE_TYPES,
  inspectStoredObject,
  normalizeStoredObjectPath,
  validateStoredUpload,
  validateUploadRequest,
} from "../lib/uploadValidation";
import { GoogleGenerativeAI } from "@google/generative-ai";

const router: IRouter = Router();
const objectStorageService = new ObjectStorageService();
const DIRECT_WORKER_DOCUMENT_MAX_BYTES = 12 * 1024 * 1024;
const directWorkerUploadLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 60,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  keyGenerator: requestSocketIpKey,
  validate: { xForwardedForHeader: false },
});
const applicationLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 5,
  standardHeaders: true,
  legacyHeaders: false,
});

const clean = (value: string, max: number) => value.trim().replace(/\s+/g, " ").slice(0, max);
const serialize = (application: typeof welderApplications.$inferSelect) => ({
  ...application,
  website: "",
  createdAt: application.createdAt.toISOString(),
  updatedAt: application.updatedAt.toISOString(),
});

const DirectWorkerStatus = z.enum(["new", "reviewing", "approved", "rejected", "archived"]);
const DirectWorkerSpecialty = z.enum(["welding", "painting"]);
const DirectWorkerLevel = z.enum(["beginner", "intermediate", "advanced", "expert", "not_assessed"]);
const CustomField = z.object({
  label: z.string().trim().min(1).max(80),
  value: z.string().trim().max(500),
});

const DirectWorkerBody = z.object({
  fullName: z.string().trim().min(1).max(160),
  idNumber: z.string().trim().max(80).nullable().optional(),
  idType: z.string().trim().max(80).nullable().optional(),
  idCountry: z.string().trim().max(80).nullable().optional(),
  idDocumentObjectPath: z.string().regex(/^\/objects\/[A-Za-z0-9._/-]+$/).nullable().optional(),
  idDocumentFilename: z.string().trim().max(180).nullable().optional(),
  idDocumentContentType: z.enum(["image/jpeg", "image/png", "image/webp"]).nullable().optional(),
  idDocumentSize: z.number().int().positive().max(12 * 1024 * 1024).nullable().optional(),
  specialties: z.array(DirectWorkerSpecialty).max(2).default([]),
  demonstratedLevel: DirectWorkerLevel.nullable().optional(),
  phone: z.string().trim().max(40).nullable().optional(),
  email: z.string().trim().email().max(180).nullable().optional(),
  city: z.string().trim().max(100).nullable().optional(),
  customFields: z.array(CustomField).max(30).default([]),
  privateNotes: z.string().trim().max(5000).nullable().optional(),
  status: DirectWorkerStatus.default("new"),
});

const DirectWorkerPatch = DirectWorkerBody.partial();
const ImageAnalysisBody = z.object({
  imageData: z.string().min(1).max(10_700_000),
  mimeType: z.enum(["image/jpeg", "image/png", "image/webp"]),
});

const serializeDirectWorker = (worker: typeof directWorkers.$inferSelect) => {
  const { idDocumentObjectPath: _path, ...safeWorker } = worker;
  return {
    ...safeWorker,
    hasIdDocument: Boolean(worker.idDocumentObjectPath),
    createdAt: worker.createdAt.toISOString(),
    updatedAt: worker.updatedAt.toISOString(),
  };
};

const parseDirectWorkerId = (rawId: string) => {
  const id = Number(rawId);
  return Number.isInteger(id) && id > 0 ? id : null;
};

const safeDownloadName = (value: string | null | undefined) => {
  const fallback = "documento-identidad";
  const cleaned = (value || fallback).replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 120);
  return cleaned || fallback;
};

router.post("/hiring/direct-workers/document-upload-url", adminAuth, directWorkerUploadLimiter, async (req, res): Promise<void> => {
  const parsed = RequestUploadUrlBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Datos de carga inválidos." });
    return;
  }
  const { name, size, contentType } = parsed.data;
  const checked = validateUploadRequest(name, size, contentType, ADMIN_IMAGE_TYPES, DIRECT_WORKER_DOCUMENT_MAX_BYTES);
  if (!checked || !["image/jpeg", "image/png", "image/webp"].includes(checked.contentType)) {
    res.status(400).json({ error: "La foto debe ser JPG, PNG o WebP y pesar menos de 12 MB." });
    return;
  }

  try {
    let uploadURL: string;
    let objectPath: string;
    if (isLocalStorage()) {
      const local = await createLocalUpload(name, checked.contentType, {
        namespace: "private/hiring",
        expectedSize: size,
        maxBytes: DIRECT_WORKER_DOCUMENT_MAX_BYTES,
      });
      uploadURL = local.uploadURL;
      objectPath = local.objectPath;
    } else {
      uploadURL = await objectStorageService.getObjectEntityUploadURL({
        namespace: "private/hiring",
        contentType: checked.contentType,
      });
      objectPath = objectStorageService.normalizeObjectEntityPath(uploadURL);
    }
    res.json(RequestUploadUrlResponse.parse({
      uploadURL,
      objectPath,
      metadata: { name, size, contentType: checked.contentType },
    }));
  } catch (error) {
    req.log.error({ err: error }, "Failed to create direct worker document upload URL");
    res.status(500).json({ error: "No se pudo preparar la carga del documento." });
  }
});

router.post("/hiring/direct-workers/analyze-document", adminAuth, async (req, res): Promise<void> => {
  const parsed = ImageAnalysisBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "La imagen no es válida o es demasiado grande." });
    return;
  }
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    res.status(503).json({ error: "El servicio OCR no está disponible." });
    return;
  }

  try {
    const model = new GoogleGenerativeAI(apiKey).getGenerativeModel({ model: "gemini-3.6-flash" });
    const result = await Promise.race([
      model.generateContent([
        `Lee únicamente los datos visibles en esta foto de un documento de identidad.
No adivines, no completes campos ilegibles y no inventes información.
Devuelve exclusivamente JSON válido, sin markdown, con esta estructura:
{"fullName": string|null, "idNumber": string|null, "idType": string|null, "idCountry": string|null}
Conserva exactamente letras y números legibles del nombre y número. Si un dato no aparece o no es legible, usa null.`,
        { inlineData: { data: parsed.data.imageData, mimeType: parsed.data.mimeType } },
      ]),
      new Promise<never>((_, reject) => setTimeout(() => reject(new Error("OCR timeout")), 45_000)),
    ]);
    const rawText = result.response.text();
    const jsonText = rawText.match(/```(?:json)?\s*([\s\S]*?)\s*```/)?.[1] ?? rawText;
    const extracted = z.object({
      fullName: z.string().trim().max(160).nullable().catch(null),
      idNumber: z.string().trim().max(80).nullable().catch(null),
      idType: z.string().trim().max(80).nullable().catch(null),
      idCountry: z.string().trim().max(80).nullable().catch(null),
    }).parse(JSON.parse(jsonText));
    res.json(extracted);
  } catch (error) {
    req.log.error({ err: error }, "Direct worker document OCR failed");
    res.status(502).json({ error: "No se pudo leer el documento. Revisa los datos manualmente." });
  }
});

router.get("/hiring/direct-workers/admin", adminAuth, async (_req, res): Promise<void> => {
  const workers = await db.select().from(directWorkers).orderBy(desc(directWorkers.createdAt));
  res.json(workers.map(serializeDirectWorker));
});

router.post("/hiring/direct-workers/admin", adminAuth, async (req, res): Promise<void> => {
  const parsed = DirectWorkerBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Revisa los campos del trabajador.", details: parsed.error.flatten() });
    return;
  }
  const input = parsed.data;
  if (input.idDocumentObjectPath) {
    const objectPath = normalizeStoredObjectPath(input.idDocumentObjectPath);
    if (
      !objectPath ||
      !(objectPath.startsWith("/objects/private/hiring/") || objectPath.startsWith("/objects/uploads/"))
    ) {
      res.status(400).json({ error: "La ruta del documento no es válida." });
      return;
    }
    try {
      const inspection = await inspectStoredObject(objectPath, objectStorageService);
      if (!validateStoredUpload(inspection, {
        expectedSize: input.idDocumentSize ?? undefined,
        expectedMimeType: input.idDocumentContentType ?? undefined,
        allowedTypes: ["image/jpeg", "image/png", "image/webp"],
        maxBytes: DIRECT_WORKER_DOCUMENT_MAX_BYTES,
      })) {
        res.status(400).json({ error: "El documento no coincide con el formato y tamaño autorizados." });
        return;
      }
      input.idDocumentObjectPath = objectPath;
    } catch {
      res.status(400).json({ error: "No se pudo verificar el documento cargado." });
      return;
    }
  }
  const [worker] = await db.insert(directWorkers).values({
    ...input,
    idNumber: input.idNumber?.trim() || null,
    idType: input.idType?.trim() || null,
    idCountry: input.idCountry?.trim() || null,
    idDocumentFilename: input.idDocumentFilename?.trim() || null,
    phone: input.phone?.trim() || null,
    email: input.email?.trim().toLowerCase() || null,
    city: input.city?.trim() || null,
    privateNotes: input.privateNotes?.trim() || null,
    customFields: input.customFields as DirectWorkerCustomField[],
  }).returning();
  res.status(201).json(serializeDirectWorker(worker));
});

router.patch("/hiring/direct-workers/admin/:id", adminAuth, async (req, res): Promise<void> => {
  const id = parseDirectWorkerId(String(req.params.id));
  const parsed = DirectWorkerPatch.safeParse(req.body);
  if (!id || !parsed.success || Object.keys(parsed.data).length === 0) {
    res.status(400).json({ error: "Actualización inválida." });
    return;
  }
  const input = parsed.data;
  if (input.idDocumentObjectPath) {
    const objectPath = normalizeStoredObjectPath(input.idDocumentObjectPath);
    if (
      !objectPath ||
      !(objectPath.startsWith("/objects/private/hiring/") || objectPath.startsWith("/objects/uploads/"))
    ) {
      res.status(400).json({ error: "La ruta del documento no es válida." });
      return;
    }
    try {
      const inspection = await inspectStoredObject(objectPath, objectStorageService);
      if (!validateStoredUpload(inspection, {
        expectedSize: input.idDocumentSize ?? undefined,
        expectedMimeType: input.idDocumentContentType ?? undefined,
        allowedTypes: ["image/jpeg", "image/png", "image/webp"],
        maxBytes: DIRECT_WORKER_DOCUMENT_MAX_BYTES,
      })) {
        res.status(400).json({ error: "El documento no coincide con el formato y tamaño autorizados." });
        return;
      }
      input.idDocumentObjectPath = objectPath;
    } catch {
      res.status(400).json({ error: "No se pudo verificar el documento cargado." });
      return;
    }
  }
  const [worker] = await db.update(directWorkers).set({
    ...input,
    ...(input.idNumber !== undefined ? { idNumber: input.idNumber?.trim() || null } : {}),
    ...(input.idType !== undefined ? { idType: input.idType?.trim() || null } : {}),
    ...(input.idCountry !== undefined ? { idCountry: input.idCountry?.trim() || null } : {}),
    ...(input.idDocumentFilename !== undefined ? { idDocumentFilename: input.idDocumentFilename?.trim() || null } : {}),
    ...(input.phone !== undefined ? { phone: input.phone?.trim() || null } : {}),
    ...(input.email !== undefined ? { email: input.email?.trim().toLowerCase() || null } : {}),
    ...(input.city !== undefined ? { city: input.city?.trim() || null } : {}),
    ...(input.privateNotes !== undefined ? { privateNotes: input.privateNotes?.trim() || null } : {}),
    ...(input.customFields !== undefined ? { customFields: input.customFields as DirectWorkerCustomField[] } : {}),
    updatedAt: new Date(),
  }).where(eq(directWorkers.id, id)).returning();
  if (!worker) {
    res.status(404).json({ error: "Trabajador no encontrado." });
    return;
  }
  res.json(serializeDirectWorker(worker));
});

router.get("/hiring/direct-workers/:id/id-document", adminAuth, async (req, res): Promise<void> => {
  const id = parseDirectWorkerId(String(req.params.id));
  if (!id) {
    res.status(400).json({ error: "Identificador inválido." });
    return;
  }
  const [worker] = await db.select().from(directWorkers).where(eq(directWorkers.id, id));
  if (!worker?.idDocumentObjectPath) {
    res.status(404).json({ error: "Documento no encontrado." });
    return;
  }
  try {
    const inspection = await inspectStoredObject(worker.idDocumentObjectPath, objectStorageService);
    if (!validateStoredUpload(inspection, {
      expectedSize: worker.idDocumentSize ?? undefined,
      expectedMimeType: worker.idDocumentContentType ?? undefined,
      allowedTypes: ["image/jpeg", "image/png", "image/webp"],
      maxBytes: DIRECT_WORKER_DOCUMENT_MAX_BYTES,
    }) || !inspection.detectedMimeType) {
      res.status(404).json({ error: "Documento no encontrado." });
      return;
    }
    res.setHeader("Content-Disposition", `attachment; filename="${safeDownloadName(worker.idDocumentFilename)}"`);
    res.setHeader("Content-Type", inspection.detectedMimeType);
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Cache-Control", "private, no-store");
    if (isLocalStorage()) {
      await serveLocalObjectPath(worker.idDocumentObjectPath, res);
      return;
    }
    const objectFile = await objectStorageService.getObjectEntityFile(worker.idDocumentObjectPath);
    const response = await objectStorageService.downloadObject(objectFile, 60);
    res.status(response.status);
    response.headers.forEach((value, key) => {
      if (!["content-type", "content-disposition", "cache-control", "content-security-policy"].includes(key.toLowerCase())) {
        res.setHeader(key, value);
      }
    });
    if (response.body) Readable.fromWeb(response.body as ReadableStream<Uint8Array>).pipe(res);
    else res.end();
  } catch (error) {
    if (error instanceof ObjectNotFoundError) {
      res.status(404).json({ error: "Documento no encontrado." });
      return;
    }
    req.log.error({ err: error, workerId: id }, "Failed to serve direct worker document");
    res.status(500).json({ error: "No se pudo abrir el documento." });
  }
});

router.post("/hiring/welder-applications", applicationLimiter, async (req, res): Promise<void> => {
  const parsed = CreateWelderApplicationBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Revisa los campos requeridos." });
    return;
  }
  const input = parsed.data;
  if (input.website?.trim()) {
    res.status(201).json({ id: 0, received: true });
    return;
  }
  const yearsExperience = Math.trunc(input.yearsExperience);
  const email = clean(input.email.toLowerCase(), 180);
  if (yearsExperience < 0 || yearsExperience > 60 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    res.status(400).json({ error: "Los años de experiencia no son válidos." });
    return;
  }
  const [application] = await db.insert(welderApplications).values({
    name: clean(input.name, 120),
    email,
    phone: clean(input.phone, 40),
    city: clean(input.city, 100),
    yearsExperience,
    migExperience: input.migExperience,
    electrostaticExperience: input.electrostaticExperience,
    gatesAndRailingsExperience: input.gatesAndRailingsExperience,
    availability: clean(input.availability, 120),
    message: input.message ? input.message.trim().slice(0, 2000) : null,
  }).returning();
  await notifyAdmin({
    type: "welder_application",
    title: "Nueva solicitud de soldador",
    body: `${application.name} envió una solicitud desde ${application.city}.`,
    severity: "success",
    href: "/admin/hiring",
    entityType: "welder_application",
    entityId: application.id,
    dedupeKey: `welder-application:${application.id}`,
  });
  try {
    await sendWelderApplicationNotificationEmail({
      applicationId: application.id,
      name: application.name,
      email: application.email,
      phone: application.phone,
      city: application.city,
      yearsExperience: application.yearsExperience,
      migExperience: application.migExperience,
      electrostaticExperience: application.electrostaticExperience,
      gatesAndRailingsExperience: application.gatesAndRailingsExperience,
      availability: application.availability,
      message: application.message,
      createdAt: application.createdAt,
    });
  } catch (error) {
    req.log.error({ err: error, applicationId: application.id }, "Welder application email notification failed");
    await notifyAdmin({
      type: "email_failed",
      title: "No se pudo enviar el email de contratación",
      body: `La solicitud de ${application.name} se guardó, pero el aviso a sales@irontransformation.com falló.`,
      severity: "warning",
      href: "/admin/hiring",
      entityType: "welder_application",
      entityId: application.id,
      dedupeKey: `welder-application:${application.id}:email-failed`,
    });
  }
  res.status(201).json({ id: application.id, received: true });
});

router.get("/hiring/welder-applications/admin", adminAuth, async (_req, res): Promise<void> => {
  const applications = await db.select().from(welderApplications).orderBy(desc(welderApplications.createdAt));
  res.json(applications.map(serialize));
});

router.patch("/hiring/welder-applications/:id", adminAuth, async (req, res): Promise<void> => {
  const id = Number(req.params.id);
  const parsed = UpdateWelderApplicationBody.safeParse(req.body);
  if (!Number.isInteger(id) || !parsed.success || (!parsed.data.status && parsed.data.adminNotes === undefined)) {
    res.status(400).json({ error: "Actualización inválida." });
    return;
  }
  const [updated] = await db.update(welderApplications).set({
    ...(parsed.data.status ? { status: parsed.data.status } : {}),
    ...(parsed.data.adminNotes !== undefined ? { adminNotes: parsed.data.adminNotes?.trim().slice(0, 2000) || null } : {}),
    updatedAt: new Date(),
  }).where(eq(welderApplications.id, id)).returning();
  if (!updated) {
    res.status(404).json({ error: "Solicitud no encontrada." });
    return;
  }
  res.json(serialize(updated));
});

export default router;