import { Router, type IRouter } from "express";
import { Readable } from "node:stream";
import { desc, eq, inArray } from "drizzle-orm";
import { randomBytes } from "node:crypto";
import { z } from "zod";
import {
  db,
  installationJobsTable,
  installationEventsTable,
  installationEventMediaTable,
  projectDossiersTable,
  quotesTable,
} from "@workspace/db";
import { installerModuleAuth, getAdminSession } from "../middleware/adminAuth";
import { ObjectNotFoundError, ObjectStorageService } from "../lib/objectStorage";
import { createLocalUpload, isLocalStorage, serveLocalObject } from "../lib/localStorage";
import { ADMIN_IMAGE_TYPES, ADMIN_VIDEO_TYPES, inspectStoredObject, normalizeStoredObjectPath, safeObjectDisposition, validateStoredUpload } from "../lib/uploadValidation";

const router: IRouter = Router();
const storage = new ObjectStorageService();
const mediaTypes = [...ADMIN_IMAGE_TYPES, ...ADMIN_VIDEO_TYPES] as const;
const maxImageBytes = 20 * 1024 * 1024;
const maxVideoBytes = 100 * 1024 * 1024;
const maxEventMediaBytes = 200 * 1024 * 1024;
const checklistTemplate = [
  ["site-protection", "Proteger el área de trabajo"],
  ["measurements", "Confirmar medidas y nivelación"],
  ["anchors", "Revisar anclajes y herrajes"],
  ["operation", "Probar operación y seguridad"],
  ["cleanup", "Limpiar el área y retirar residuos"],
  ["handoff", "Explicar cuidados y entrega al cliente"],
].map(([id, label]) => ({ id, label, checked: false, note: null as string | null }));

function actorFor(req: Parameters<typeof getAdminSession>[0]) {
  return getAdminSession(req).then((session) => session?.kind === "admin"
    ? { id: session.account.id, name: session.account.name }
    : { id: null, name: "Administrador" });
}

async function getJob(jobId: number) {
  const [job] = await db.select().from(installationJobsTable).where(eq(installationJobsTable.id, jobId)).limit(1);
  return job ?? null;
}

router.get("/installer/projects", installerModuleAuth, async (_req, res): Promise<void> => {
  const rows = await db.select({
    id: projectDossiersTable.id,
    projectNumber: projectDossiersTable.projectNumber,
    workOrder: projectDossiersTable.workOrder,
    projectTitle: projectDossiersTable.projectTitle,
    customerName: projectDossiersTable.customerName,
    city: projectDossiersTable.city,
    status: projectDossiersTable.status,
    siteAddress: quotesTable.siteAddress,
  }).from(projectDossiersTable)
    .leftJoin(quotesTable, eq(quotesTable.id, projectDossiersTable.quoteId))
    .where(inArray(projectDossiersTable.status, ["approved", "design", "fabrication", "welding", "production", "installation", "install", "blocked", "on_hold"]))
    .orderBy(desc(projectDossiersTable.updatedAt)).limit(250);
  res.json({ items: rows });
});

router.get("/installer/jobs", installerModuleAuth, async (_req, res): Promise<void> => {
  const jobs = await db.select().from(installationJobsTable).orderBy(desc(installationJobsTable.updatedAt)).limit(200);
  const items = await Promise.all(jobs.map(async (job) => {
    const events = await db.select().from(installationEventsTable)
      .where(eq(installationEventsTable.installationJobId, job.id))
      .orderBy(desc(installationEventsTable.eventAt));
    const timeline = await Promise.all(events.map(async (event) => ({
      ...event,
      media: await db.select({
        id: installationEventMediaTable.id,
        originalFilename: installationEventMediaTable.originalFilename,
        contentType: installationEventMediaTable.contentType,
        createdAt: installationEventMediaTable.createdAt,
      }).from(installationEventMediaTable)
        .where(eq(installationEventMediaTable.installationEventId, event.id)),
    })));
    return { ...job, timeline };
  }));
  res.json({ items });
});

const createJobSchema = z.object({
  projectDossierId: z.number().int().positive().nullable().optional(),
  projectTitle: z.string().trim().min(2).max(240).optional(),
  customerName: z.string().trim().max(160).nullable().optional(),
  siteAddress: z.string().trim().max(300).nullable().optional(),
  scheduledAt: z.string().datetime().nullable().optional(),
}).refine((value) => value.projectDossierId || value.projectTitle, { message: "Elige un expediente o describe el montaje independiente." });

router.post("/installer/jobs", installerModuleAuth, async (req, res): Promise<void> => {
  const parsed = createJobSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? "Datos de montaje no válidos." });
    return;
  }
  const input = parsed.data;
  let linked: { id: number; title: string | null; customer: string | null; address: string | null } | null = null;
  if (input.projectDossierId) {
    const [row] = await db.select({
      id: projectDossiersTable.id,
      title: projectDossiersTable.projectTitle,
      customer: projectDossiersTable.customerName,
      address: quotesTable.siteAddress,
    }).from(projectDossiersTable).leftJoin(quotesTable, eq(quotesTable.id, projectDossiersTable.quoteId))
      .where(eq(projectDossiersTable.id, input.projectDossierId)).limit(1);
    if (!row) {
      res.status(404).json({ error: "No se encontró el expediente seleccionado." });
      return;
    }
    linked = row;
  }
  const actor = await actorFor(req);
  const [job] = await db.insert(installationJobsTable).values({
    jobNumber: `MON-${Date.now().toString(36).toUpperCase()}-${randomBytes(2).toString("hex").toUpperCase()}`,
    projectDossierId: linked?.id ?? null,
    projectTitle: linked?.title ?? input.projectTitle!,
    customerName: linked?.customer ?? input.customerName ?? null,
    siteAddress: linked?.address ?? input.siteAddress ?? null,
    scheduledAt: input.scheduledAt ? new Date(input.scheduledAt) : null,
    checklist: checklistTemplate,
    createdByAdminId: actor.id,
    createdByName: actor.name,
  }).returning();
  res.status(201).json({ ...job, timeline: [] });
});

router.patch("/installer/jobs/:id/checklist", installerModuleAuth, async (req, res): Promise<void> => {
  const jobId = Number(req.params.id);
  const parsed = z.object({
    checklist: z.array(z.object({
      id: z.string().min(1).max(80),
      label: z.string().min(1).max(160),
      checked: z.boolean(),
      note: z.string().max(1000).nullable(),
    })).length(checklistTemplate.length),
  }).safeParse(req.body);
  if (!Number.isInteger(jobId) || jobId <= 0 || !parsed.success) {
    res.status(400).json({ error: "La lista de verificación no es válida." });
    return;
  }
  const expectedIds = new Set(checklistTemplate.map((item) => item.id));
  if (parsed.data.checklist.some((item) => !expectedIds.has(item.id))) {
    res.status(400).json({ error: "La lista contiene un paso no reconocido." });
    return;
  }
  const [updated] = await db.update(installationJobsTable)
    .set({ checklist: parsed.data.checklist, updatedAt: new Date() })
    .where(eq(installationJobsTable.id, jobId))
    .returning();
  if (!updated) {
    res.status(404).json({ error: "No se encontró el montaje." });
    return;
  }
  res.json(updated);
});

const eventMediaSchema = z.object({
  objectPath: z.string().min(1).max(1000),
  originalFilename: z.string().trim().min(1).max(255),
  contentType: z.enum(mediaTypes),
  size: z.number().int().positive().max(maxVideoBytes),
}).superRefine((file, ctx) => {
  if (file.contentType.startsWith("image/") && file.size > maxImageBytes) {
    ctx.addIssue({ code: "custom", message: "Las imágenes deben pesar menos de 20 MB." });
  }
});

const eventSchema = z.object({
  eventType: z.enum(["status", "note", "checklist", "photo", "completed"]),
  status: z.enum(["scheduled", "en_route", "arrived", "in_progress", "paused", "blocked", "completed"]),
  notes: z.string().trim().max(4000).nullable().optional(),
  media: z.array(eventMediaSchema).max(8).optional(),
}).superRefine((event, ctx) => {
  const totalBytes = (event.media ?? []).reduce((sum, file) => sum + file.size, 0);
  if (totalBytes > maxEventMediaBytes) {
    ctx.addIssue({ code: "custom", message: "El total de evidencia por actualización no puede superar 200 MB." });
  }
});

router.post("/installer/jobs/:id/events", installerModuleAuth, async (req, res): Promise<void> => {
  const jobId = Number(req.params.id);
  const parsed = eventSchema.safeParse(req.body);
  if (!Number.isInteger(jobId) || jobId <= 0 || !parsed.success) {
    res.status(400).json({ error: parsed.success ? "Montaje no válido." : parsed.error.issues[0]?.message ?? "Evento no válido." });
    return;
  }
  if (!await getJob(jobId)) {
    res.status(404).json({ error: "No se encontró el montaje." });
    return;
  }
  const media = parsed.data.media ?? [];
  const inspectedPaths: string[] = [];
  for (const file of media) {
    const objectPath = normalizeStoredObjectPath(file.objectPath);
    if (!objectPath || !objectPath.startsWith(`/objects/private/installation/${jobId}/`)) {
      res.status(400).json({ error: "La imagen no pertenece a este montaje." });
      return;
    }
    try {
      const object = await inspectStoredObject(objectPath, storage);
      const mediaMaxBytes = file.contentType.startsWith("video/") ? maxVideoBytes : maxImageBytes;
      if (!validateStoredUpload(object, { expectedSize: file.size, expectedMimeType: file.contentType, allowedTypes: mediaTypes, maxBytes: mediaMaxBytes })) {
        res.status(400).json({ error: "El archivo de evidencia no coincide con el tipo o tamaño esperado." });
        return;
      }
      inspectedPaths.push(objectPath);
    } catch (error) {
      res.status(error instanceof ObjectNotFoundError ? 400 : 503).json({ error: "No se pudo verificar un archivo de evidencia." });
      return;
    }
  }
  const actor = await actorFor(req);
  const [event] = await db.transaction(async (tx) => {
    const [created] = await tx.insert(installationEventsTable).values({
      installationJobId: jobId,
      eventType: parsed.data.eventType,
      status: parsed.data.status,
      notes: parsed.data.notes || null,
      createdByAdminId: actor.id,
      createdByName: actor.name,
    }).returning();
    if (media.length) {
      await tx.insert(installationEventMediaTable).values(media.map((file, index) => ({
        installationEventId: created.id,
        originalFilename: file.originalFilename,
        contentType: file.contentType,
        size: file.size,
        objectPath: inspectedPaths[index]!,
        uploadedByAdminId: actor.id,
      })));
    }
    await tx.update(installationJobsTable).set({ status: parsed.data.status, updatedAt: new Date() })
      .where(eq(installationJobsTable.id, jobId));
    return [created];
  });
  res.status(201).json({ ...event, media: await db.select().from(installationEventMediaTable).where(eq(installationEventMediaTable.installationEventId, event.id)) });
});

router.post("/installer/jobs/:id/media/request-url", installerModuleAuth, async (req, res): Promise<void> => {
  const jobId = Number(req.params.id);
  const request = z.object({ name: z.string().min(1).max(255), size: z.number().int().positive().max(maxVideoBytes), contentType: z.enum(mediaTypes) })
    .superRefine((file, ctx) => {
      const maxBytes = file.contentType.startsWith("video/") ? maxVideoBytes : maxImageBytes;
      if (file.size > maxBytes) ctx.addIssue({ code: "custom", message: `El archivo supera el límite de ${maxBytes / 1024 / 1024} MB.` });
    })
    .safeParse(req.body);
  if (!Number.isInteger(jobId) || jobId <= 0 || !request.success || !await getJob(jobId)) {
    res.status(400).json({ error: request.success ? "La solicitud de evidencia no es válida." : request.error.issues[0]?.message ?? "La solicitud de evidencia no es válida." });
    return;
  }
  const { name, size, contentType } = request.data;
  const maxBytes = contentType.startsWith("video/") ? maxVideoBytes : maxImageBytes;
  if (isLocalStorage()) {
    const upload = await createLocalUpload(name, contentType, { namespace: `private/installation/${jobId}`, expectedSize: size, maxBytes });
    res.json({ ...upload, metadata: { name, size, contentType } });
    return;
  }
  const uploadURL = await storage.getObjectEntityUploadURL({ namespace: `private/installation/${jobId}`, contentType });
  res.json({ uploadURL, objectPath: storage.normalizeObjectEntityPath(uploadURL), metadata: { name, size, contentType } });
});

router.get("/installer/media/:id", installerModuleAuth, async (req, res): Promise<void> => {
  const id = Number(req.params.id);
  const [media] = await db.select().from(installationEventMediaTable).where(eq(installationEventMediaTable.id, id)).limit(1);
  if (!Number.isInteger(id) || !media) {
    res.status(404).json({ error: "No se encontró el archivo de evidencia." });
    return;
  }
  const [event] = await db.select({ jobId: installationEventsTable.installationJobId }).from(installationEventsTable)
    .where(eq(installationEventsTable.id, media.installationEventId)).limit(1);
  const [job] = event ? await db.select({ id: installationJobsTable.id }).from(installationJobsTable).where(eq(installationJobsTable.id, event.jobId)).limit(1) : [];
  if (!job) {
    res.status(404).json({ error: "No se encontró el montaje." });
    return;
  }
  try {
    const inspection = await inspectStoredObject(media.objectPath, storage);
    const mediaMaxBytes = media.contentType.startsWith("video/") ? maxVideoBytes : maxImageBytes;
    if (!validateStoredUpload(inspection, { expectedSize: media.size, expectedMimeType: media.contentType, allowedTypes: mediaTypes, maxBytes: mediaMaxBytes }) || !inspection.detectedMimeType) {
      res.status(404).json({ error: "No se encontró el archivo de evidencia." });
      return;
    }
    res.setHeader("Content-Type", inspection.detectedMimeType);
    res.setHeader("Content-Disposition", safeObjectDisposition(inspection.detectedMimeType, media.originalFilename, true));
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Cache-Control", "private, no-store");
    if (isLocalStorage()) {
      req.params.path = media.objectPath.replace(/^\/objects\//, "");
      await serveLocalObject(req, res);
      return;
    }
    const file = await storage.getObjectEntityFile(media.objectPath);
    const response = await storage.downloadObject(file);
    res.status(response.status);
    if (response.body) Readable.fromWeb(response.body as ReadableStream<Uint8Array>).pipe(res);
    else res.end();
  } catch {
    res.status(404).json({ error: "El archivo de evidencia ya no está disponible." });
  }
});

export default router;
