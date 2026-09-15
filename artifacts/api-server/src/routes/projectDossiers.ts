import { Readable } from "node:stream";
import { and, desc, eq, inArray, isNull, or, sql } from "drizzle-orm";
import { Router, type IRouter, type Request, type Response } from "express";
import { z } from "zod";
import {
  db,
  customersTable,
  ordersTable,
  projectActivityLogTable,
  projectCallsTable,
  projectDossiersTable,
  projectFilesTable,
  quotesTable,
} from "@workspace/db";
import { adminAuth, getAdminSession } from "../middleware/adminAuth";
import {
  auditActor,
  canCreateProjectDossier,
  dossierEligibleQuoteStatuses,
  ensureAllProjectDossiers,
  ensureProjectDossierForQuote,
  reserveProjectNumber,
  recordProjectActivity,
} from "../lib/projectDossiers";
import {
  manualProjectDossierInputSchema,
  projectDossierActionTypeSchema,
  normalizeCustomerEmail,
  normalizeCustomerPhone,
} from "../lib/projectDossierRules";
import { ObjectNotFoundError, ObjectStorageService } from "../lib/objectStorage";
import { createLocalUpload, isLocalStorage, serveLocalObject } from "../lib/localStorage";
import { buildCalendarEvent, calendarStatus, createCalendarEvent, deleteCalendarEvent, updateCalendarEvent } from "../lib/googleCalendar";

const router: IRouter = Router();
const objectStorageService = new ObjectStorageService();
type CalendarSync = { status: "synced" | "failed" | "not_requested"; message?: string };

const statusValues = [
  "new",
  "contacting",
  "site_visit",
  "estimating",
  "approved",
  "production",
  "installation",
  "complete",
  "on_hold",
  "lost",
] as const;

const statusSchema = z.enum(statusValues);
const updateDossierSchema = z.object({
  status: statusSchema.optional(),
  internalNotes: z.string().max(12000).nullable().optional(),
  nextFollowUpAt: z.string().datetime().nullable().optional(),
  actionType: projectDossierActionTypeSchema.optional(),
  updatedAt: z.string().datetime().optional(),
});

const createCallSchema = z.object({
  contactedAt: z.string().datetime().optional(),
  direction: z.enum(["outbound", "inbound"]).default("outbound"),
  outcome: z.enum(["answered", "no-answer", "voicemail", "scheduled", "wrong-number"]),
  durationSeconds: z.coerce.number().int().min(0).max(86400).nullable().optional(),
  summary: z.string().max(6000).nullable().optional(),
  nextAction: z.string().max(2000).nullable().optional(),
  nextContactAt: z.string().datetime().nullable().optional(),
});

const fileRequestSchema = z.object({
  name: z.string().trim().min(1).max(240),
  size: z.number().int().positive().max(50 * 1024 * 1024),
  contentType: z.string().trim().min(1).max(160),
});

const createFileSchema = z.object({
  category: z.enum(["plan", "photo", "document", "other"]).default("document"),
  originalFilename: z.string().trim().min(1).max(240),
  contentType: z.string().trim().min(1).max(160),
  size: z.number().int().positive().max(50 * 1024 * 1024),
  objectPath: z.string().regex(/^\/objects\/[^/\s].*$/),
  notes: z.string().max(2000).nullable().optional(),
});

function iso(value: Date | null | undefined): string | null {
  return value ? value.toISOString() : null;
}

function serializeDossier(
  dossier: typeof projectDossiersTable.$inferSelect,
  quote: typeof quotesTable.$inferSelect | null,
  orderNumber: string | null,
) {
  const customer = {
    id: dossier.customerId,
    name: dossier.customerName ?? quote?.customerName ?? "",
    email: dossier.customerEmail ?? quote?.customerEmail ?? null,
    phone: dossier.customerPhone ?? quote?.customerPhone ?? null,
    city: dossier.city ?? quote?.city ?? null,
  };
  return {
    ...dossier,
    createdAt: dossier.createdAt.toISOString(),
    updatedAt: dossier.updatedAt.toISOString(),
    nextFollowUpAt: iso(dossier.nextFollowUpAt),
    quote: quote ? {
      ...quote,
      createdAt: quote.createdAt.toISOString(),
      updatedAt: quote.updatedAt.toISOString(),
      reviewedAt: iso(quote.reviewedAt),
    } : null,
    customer,
    orderNumber,
  };
}

function serializeCall(call: typeof projectCallsTable.$inferSelect) {
  return {
    ...call,
    contactedAt: call.contactedAt.toISOString(),
    nextContactAt: iso(call.nextContactAt),
    createdAt: call.createdAt.toISOString(),
  };
}

function serializeFile(file: typeof projectFilesTable.$inferSelect) {
  return {
    ...file,
    createdAt: file.createdAt.toISOString(),
    downloadUrl: `/api/project-dossiers/files/${file.id}/download`,
  };
}

function serializeActivity(activity: typeof projectActivityLogTable.$inferSelect) {
  return {
    ...activity,
    createdAt: activity.createdAt.toISOString(),
  };
}

function isAllowedProjectFile(name: string, contentType: string): boolean {
  if (contentType.startsWith("image/")) return true;
  if ([
    "application/pdf",
    "application/msword",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "application/vnd.ms-excel",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    "application/acad",
    "application/dxf",
    "text/plain",
  ].includes(contentType)) return true;
  return /\.(pdf|dwg|dxf|doc|docx|xls|xlsx|txt)$/i.test(name);
}

async function findDossier(id: number) {
  const [result] = await db
    .select({
      dossier: projectDossiersTable,
      quote: quotesTable,
      orderNumber: ordersTable.orderNumber,
    })
    .from(projectDossiersTable)
    .leftJoin(quotesTable, eq(quotesTable.id, projectDossiersTable.quoteId))
    .leftJoin(ordersTable, eq(ordersTable.id, projectDossiersTable.orderId))
    .where(and(
      eq(projectDossiersTable.id, id),
      or(
        isNull(projectDossiersTable.quoteId),
        inArray(quotesTable.status, [...dossierEligibleQuoteStatuses]),
      ),
    ))
    .limit(1);
  return result ?? null;
}

router.get("/project-dossiers", adminAuth, async (req, res): Promise<void> => {
  await ensureAllProjectDossiers();
  const status = typeof req.query.status === "string" ? req.query.status : null;
  const rows = await db
    .select({
      dossier: projectDossiersTable,
      quote: quotesTable,
      orderNumber: ordersTable.orderNumber,
    })
    .from(projectDossiersTable)
    .leftJoin(quotesTable, eq(quotesTable.id, projectDossiersTable.quoteId))
    .leftJoin(ordersTable, eq(ordersTable.id, projectDossiersTable.orderId))
    .where(and(
      or(
        isNull(projectDossiersTable.quoteId),
        inArray(quotesTable.status, [...dossierEligibleQuoteStatuses]),
      ),
      ...(status && statusValues.includes(status as typeof statusValues[number])
        ? [eq(projectDossiersTable.status, status)]
        : []),
    ))
    .orderBy(desc(projectDossiersTable.updatedAt));

  res.json({
    statuses: statusValues,
    items: rows.map(({ dossier, quote, orderNumber }) => serializeDossier(dossier, quote, orderNumber)),
  });
});

router.get("/project-dossiers/calendar/status", adminAuth, async (_req, res): Promise<void> => {
  res.json({ ...calendarStatus(), latestSyncError: null });
});

router.post("/project-dossiers/manual", adminAuth, async (req, res): Promise<void> => {
  const parsed = manualProjectDossierInputSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const input = parsed.data;
  const email = normalizeCustomerEmail(input.customerEmail);
  const phone = normalizeCustomerPhone(input.customerPhone);
  const [emailMatches, phoneMatches] = await Promise.all([
    email
      ? db.select().from(customersTable).where(sql`lower(${customersTable.email}) = ${email}`).limit(1)
      : Promise.resolve([]),
    phone
      ? db.select().from(customersTable).where(
        sql`regexp_replace(COALESCE(${customersTable.phone}, ''), '[^0-9]', '', 'g') = ${phone}`,
      ).limit(1)
      : Promise.resolve([]),
  ]);
  const emailCustomer = emailMatches[0];
  const phoneCustomer = phoneMatches[0];
  // If contact identifiers point at different records, do not guess or merge
  // them. The dossier keeps a snapshot and gets a new customer record instead.
  const customerId = emailCustomer && phoneCustomer && emailCustomer.id !== phoneCustomer.id
    ? null
    : emailCustomer?.id ?? phoneCustomer?.id ?? null;

  let createdCustomerId = customerId;
  if (!createdCustomerId) {
    const [customer] = await db.insert(customersTable).values({
      name: input.customerName,
      email,
      phone: input.customerPhone.trim(),
      city: input.city?.trim() || null,
      isLead: true,
      leadStatus: "new",
      source: input.source,
    }).returning({ id: customersTable.id });
    createdCustomerId = customer?.id ?? null;
  }

  let dossier: typeof projectDossiersTable.$inferSelect | undefined;
  for (let attempt = 0; attempt < 3 && !dossier; attempt += 1) {
    try {
      [dossier] = await db.insert(projectDossiersTable).values({
        projectNumber: await reserveProjectNumber(),
        quoteId: null,
        orderId: null,
        customerId: createdCustomerId,
        source: input.source,
        customerName: input.customerName,
        customerEmail: email,
        customerPhone: input.customerPhone.trim(),
        city: input.city?.trim() || null,
        projectTitle: input.projectTitle?.trim() || null,
        projectDescription: input.projectDescription?.trim() || null,
        actionType: input.actionType,
        status: input.status,
        nextFollowUpAt: input.nextFollowUpAt ? new Date(input.nextFollowUpAt) : null,
        internalNotes: input.internalNotes ?? null,
      }).returning();
    } catch (error) {
      if (!(error instanceof Error) || !/unique|duplicate/i.test(error.message) || attempt === 2) throw error;
    }
  }
  if (!dossier) {
    res.status(500).json({ error: "No se pudo crear el expediente." });
    return;
  }

  const actor = auditActor(await getAdminSession(req));
  await recordProjectActivity({
    projectDossierId: dossier.id,
    action: "dossier_created",
    description: "Creó manualmente el expediente de un proyecto recibido por teléfono.",
    actor,
    metadata: {
      source: input.source,
      customerId: createdCustomerId,
      linkedExistingCustomer: Boolean(customerId),
    },
  });
  const result = await findDossier(dossier.id);
  let calendarSync: CalendarSync = { status: "not_requested" };
  if (dossier.nextFollowUpAt) {
    try {
      const eventId = await createCalendarEvent(buildCalendarEvent({
        date: dossier.nextFollowUpAt,
        dossier: { projectNumber: dossier.projectNumber, customerName: dossier.customerName, projectTitle: dossier.projectTitle, actionType: dossier.actionType, adminPath: `/admin/project-dossiers/${dossier.id}` },
      }));
      await db.update(projectDossiersTable).set({ googleCalendarEventId: eventId }).where(eq(projectDossiersTable.id, dossier.id));
      calendarSync = { status: "synced" };
    } catch (error) {
      req.log.error({ err: error, dossierId: dossier.id }, "Project dossier calendar sync failed");
      calendarSync = { status: "failed", message: error instanceof Error ? error.message : "Google Calendar unavailable" };
    }
  }
  res.status(201).json({
    ...serializeDossier(result?.dossier ?? dossier, null, null),
    created: true,
    calendarSync,
  });
});

router.post("/project-dossiers/from-quote/:quoteId", adminAuth, async (req, res): Promise<void> => {
  const quoteId = Number(req.params.quoteId);
  if (!Number.isInteger(quoteId) || quoteId <= 0) {
    res.status(400).json({ error: "Invalid quote id" });
    return;
  }
  const [quote] = await db
    .select()
    .from(quotesTable)
    .where(eq(quotesTable.id, quoteId))
    .limit(1);
  if (!quote) {
    res.status(404).json({ error: "Quote not found" });
    return;
  }
  if (!canCreateProjectDossier(quote.status)) {
    res.status(409).json({ error: "El expediente se puede crear cuando la cotización está en revisión o aceptada." });
    return;
  }

  const existing = await db
    .select({ id: projectDossiersTable.id })
    .from(projectDossiersTable)
    .where(eq(projectDossiersTable.quoteId, quoteId))
    .limit(1);
  const dossier = await ensureProjectDossierForQuote(quoteId, quote.orderId);
  if (!dossier) {
    res.status(500).json({ error: "No se pudo crear el expediente." });
    return;
  }

  const actor = auditActor(await getAdminSession(req));
  if (!existing[0]) {
    await recordProjectActivity({
      projectDossierId: dossier.id,
      action: "dossier_created",
      description: "Creó el expediente. Todo comienza con una llamada.",
      actor,
      metadata: { quoteId, quoteStatus: quote.status },
    });
  }
  const result = await findDossier(dossier.id);
  res.status(existing[0] ? 200 : 201).json({
    ...serializeDossier(result?.dossier ?? dossier, result?.quote ?? quote, result?.orderNumber ?? null),
    created: !existing[0],
  });
});

router.get("/project-dossiers/:id", adminAuth, async (req, res): Promise<void> => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: "Invalid project dossier id" });
    return;
  }
  const result = await findDossier(id);
  if (!result) {
    res.status(404).json({ error: "Project dossier not found" });
    return;
  }

  const [calls, files, activity] = await Promise.all([
    db.select().from(projectCallsTable).where(eq(projectCallsTable.projectDossierId, id)).orderBy(desc(projectCallsTable.contactedAt)),
    db.select().from(projectFilesTable).where(and(eq(projectFilesTable.projectDossierId, id), eq(projectFilesTable.isArchived, false))).orderBy(desc(projectFilesTable.createdAt)),
    db.select().from(projectActivityLogTable).where(eq(projectActivityLogTable.projectDossierId, id)).orderBy(desc(projectActivityLogTable.createdAt)),
  ]);

  res.json({
    ...serializeDossier(result.dossier, result.quote, result.orderNumber),
    calls: calls.map(serializeCall),
    files: files.map(serializeFile),
    activity: activity.map(serializeActivity),
  });
});

router.patch("/project-dossiers/:id", adminAuth, async (req, res): Promise<void> => {
  const id = Number(req.params.id);
  const parsed = updateDossierSchema.safeParse(req.body);
  if (!Number.isInteger(id) || id <= 0 || !parsed.success) {
    res.status(400).json({ error: parsed.success ? "Invalid project dossier id" : parsed.error.message });
    return;
  }
  const result = await findDossier(id);
  if (!result) {
    res.status(404).json({ error: "Project dossier not found" });
    return;
  }

  if (parsed.data.updatedAt) {
    const expected = new Date(parsed.data.updatedAt).getTime();
    if (!Number.isFinite(expected) || Math.abs(result.dossier.updatedAt.getTime() - expected) > 1000) {
      res.status(409).json({ error: "Este expediente cambió en otra sesión. Recarga los datos antes de guardar." });
      return;
    }
  }

  const session = await getAdminSession(req);
  const actor = auditActor(session);
  const nextStatus = parsed.data.status ?? result.dossier.status;
  const nextActionType = parsed.data.actionType ?? result.dossier.actionType;
  const nextNotes = parsed.data.internalNotes === undefined ? result.dossier.internalNotes : parsed.data.internalNotes;
  const nextFollowUpAt = parsed.data.nextFollowUpAt === undefined
    ? result.dossier.nextFollowUpAt
    : parsed.data.nextFollowUpAt
      ? new Date(parsed.data.nextFollowUpAt)
      : null;

  const [updated] = await db
    .update(projectDossiersTable)
    .set({
      status: nextStatus,
      actionType: nextActionType,
      internalNotes: nextNotes,
      nextFollowUpAt,
      updatedAt: new Date(),
    })
    .where(eq(projectDossiersTable.id, id))
    .returning();

  const changed: string[] = [];
  if (result.dossier.status !== updated.status) changed.push(`etapa: ${result.dossier.status} → ${updated.status}`);
  if (result.dossier.actionType !== updated.actionType) changed.push("tipo de acción");
  if (result.dossier.internalNotes !== updated.internalNotes) changed.push("notas internas");
  if (iso(result.dossier.nextFollowUpAt) !== iso(updated.nextFollowUpAt)) changed.push("próximo seguimiento");
  if (changed.length) {
    await recordProjectActivity({
      projectDossierId: id,
      action: "dossier_updated",
      description: `Actualizó ${changed.join(", ")}.`,
      actor,
      metadata: { changes: changed },
    });
  }

  let calendarSync: CalendarSync = { status: "not_requested" };
  if (iso(result.dossier.nextFollowUpAt) !== iso(updated.nextFollowUpAt) || result.dossier.actionType !== updated.actionType) {
    try {
      const event = updated.nextFollowUpAt ? buildCalendarEvent({
        date: updated.nextFollowUpAt,
        dossier: { projectNumber: updated.projectNumber, customerName: updated.customerName, projectTitle: updated.projectTitle, actionType: updated.actionType, adminPath: `/admin/project-dossiers/${updated.id}` },
      }) : null;
      if (event && result.dossier.googleCalendarEventId) {
        await updateCalendarEvent(result.dossier.googleCalendarEventId, event);
      } else if (event) {
        const eventId = await createCalendarEvent(event);
        await db.update(projectDossiersTable).set({ googleCalendarEventId: eventId }).where(eq(projectDossiersTable.id, id));
      } else if (result.dossier.googleCalendarEventId) {
        await deleteCalendarEvent(result.dossier.googleCalendarEventId);
        await db.update(projectDossiersTable).set({ googleCalendarEventId: null }).where(eq(projectDossiersTable.id, id));
      }
      calendarSync = { status: "synced" };
    } catch (error) {
      req.log.error({ err: error, dossierId: id }, "Project dossier calendar sync failed");
      calendarSync = { status: "failed", message: error instanceof Error ? error.message : "Google Calendar unavailable" };
    }
  }
  res.json({
    ...serializeDossier(updated, result.quote, result.orderNumber),
    changedBy: actor.name,
    calendarSync,
  });
});

router.post("/project-dossiers/:id/calls", adminAuth, async (req, res): Promise<void> => {
  const id = Number(req.params.id);
  const parsed = createCallSchema.safeParse(req.body);
  if (!Number.isInteger(id) || id <= 0 || !parsed.success) {
    res.status(400).json({ error: parsed.success ? "Invalid project dossier id" : parsed.error.message });
    return;
  }
  const dossier = await db.select({ id: projectDossiersTable.id }).from(projectDossiersTable).where(eq(projectDossiersTable.id, id)).limit(1);
  if (!dossier[0]) {
    res.status(404).json({ error: "Project dossier not found" });
    return;
  }

  const actor = auditActor(await getAdminSession(req));
  const [call] = await db
    .insert(projectCallsTable)
    .values({
      projectDossierId: id,
      contactedAt: parsed.data.contactedAt ? new Date(parsed.data.contactedAt) : new Date(),
      direction: parsed.data.direction,
      outcome: parsed.data.outcome,
      durationSeconds: parsed.data.durationSeconds ?? null,
      summary: parsed.data.summary ?? null,
      nextAction: parsed.data.nextAction ?? null,
      nextContactAt: parsed.data.nextContactAt ? new Date(parsed.data.nextContactAt) : null,
      createdByAdminId: actor.id,
      createdByName: actor.name,
    })
    .returning();

  await recordProjectActivity({
    projectDossierId: id,
    action: "call_logged",
    description: `Registró una llamada: ${parsed.data.outcome}.`,
    actor,
    entityType: "call",
    entityId: call.id,
    metadata: {
      outcome: parsed.data.outcome,
      direction: parsed.data.direction,
      nextContactAt: parsed.data.nextContactAt ?? null,
    },
  });
  let calendarSync: CalendarSync = { status: "not_requested" };
  if (call.nextContactAt) {
    try {
      const [dossierDetails] = await db.select().from(projectDossiersTable).where(eq(projectDossiersTable.id, id)).limit(1);
      if (!dossierDetails) throw new Error("Project dossier not found");
      const eventId = await createCalendarEvent(buildCalendarEvent({
        date: call.nextContactAt,
        dossier: { projectNumber: dossierDetails.projectNumber, customerName: dossierDetails.customerName, projectTitle: dossierDetails.projectTitle, actionType: "call", adminPath: `/admin/project-dossiers/${id}` },
        detail: call.nextAction,
      }));
      await db.update(projectCallsTable).set({ googleCalendarEventId: eventId }).where(eq(projectCallsTable.id, call.id));
      calendarSync = { status: "synced" };
    } catch (error) {
      req.log.error({ err: error, dossierId: id, callId: call.id }, "Project call calendar sync failed");
      calendarSync = { status: "failed", message: error instanceof Error ? error.message : "Google Calendar unavailable" };
    }
  }
  res.status(201).json({ ...serializeCall(call), calendarSync });
});

router.post("/project-dossiers/:id/files/request-url", adminAuth, async (req, res): Promise<void> => {
  const id = Number(req.params.id);
  const parsed = fileRequestSchema.safeParse(req.body);
  if (!Number.isInteger(id) || id <= 0 || !parsed.success) {
    res.status(400).json({ error: parsed.success ? "Invalid project dossier id" : parsed.error.message });
    return;
  }
  if (!isAllowedProjectFile(parsed.data.name, parsed.data.contentType)) {
    res.status(400).json({ error: "Solo se permiten imágenes, PDF, documentos y planos DWG/DXF." });
    return;
  }
  const dossier = await db.select({ id: projectDossiersTable.id }).from(projectDossiersTable).where(eq(projectDossiersTable.id, id)).limit(1);
  if (!dossier[0]) {
    res.status(404).json({ error: "Project dossier not found" });
    return;
  }

  if (isLocalStorage()) {
    const local = await createLocalUpload(parsed.data.name, parsed.data.contentType);
    res.json({ ...local, metadata: parsed.data });
    return;
  }
  const uploadURL = await objectStorageService.getObjectEntityUploadURL();
  const objectPath = objectStorageService.normalizeObjectEntityPath(uploadURL);
  res.json({ uploadURL, objectPath, metadata: parsed.data });
});

router.post("/project-dossiers/:id/files", adminAuth, async (req, res): Promise<void> => {
  const id = Number(req.params.id);
  const parsed = createFileSchema.safeParse(req.body);
  if (!Number.isInteger(id) || id <= 0 || !parsed.success) {
    res.status(400).json({ error: parsed.success ? "Invalid project dossier id" : parsed.error.message });
    return;
  }
  const dossier = await db.select({ id: projectDossiersTable.id }).from(projectDossiersTable).where(eq(projectDossiersTable.id, id)).limit(1);
  if (!dossier[0]) {
    res.status(404).json({ error: "Project dossier not found" });
    return;
  }

  const actor = auditActor(await getAdminSession(req));
  const [file] = await db.insert(projectFilesTable).values({
    projectDossierId: id,
    category: parsed.data.category,
    originalFilename: parsed.data.originalFilename,
    contentType: parsed.data.contentType,
    size: parsed.data.size,
    objectPath: parsed.data.objectPath,
    notes: parsed.data.notes ?? null,
    uploadedByAdminId: actor.id,
    uploadedByName: actor.name,
  }).returning();
  await db.update(projectDossiersTable).set({ updatedAt: new Date() }).where(eq(projectDossiersTable.id, id));
  await recordProjectActivity({
    projectDossierId: id,
    action: "file_uploaded",
    description: `Subió ${parsed.data.originalFilename}.`,
    actor,
    entityType: "file",
    entityId: file.id,
    metadata: { category: parsed.data.category, contentType: parsed.data.contentType, size: parsed.data.size },
  });
  res.status(201).json(serializeFile(file));
});

router.get("/project-dossiers/files/:fileId/download", adminAuth, async (req, res): Promise<void> => {
  const fileId = Number(req.params.fileId);
  if (!Number.isInteger(fileId) || fileId <= 0) {
    res.status(400).json({ error: "Invalid file id" });
    return;
  }
  const [file] = await db.select().from(projectFilesTable).where(and(eq(projectFilesTable.id, fileId), eq(projectFilesTable.isArchived, false))).limit(1);
  if (!file) {
    res.status(404).json({ error: "Project file not found" });
    return;
  }

  try {
    if (isLocalStorage()) {
      req.params.path = file.objectPath.replace(/^\/objects\//, "");
      await serveLocalObject(req, res);
      return;
    }
    const objectFile = await objectStorageService.getObjectEntityFile(file.objectPath);
    const response = await objectStorageService.downloadObject(objectFile);
    res.status(response.status);
    res.setHeader("Content-Disposition", `inline; filename="${file.originalFilename.replace(/["\r\n]/g, "_")}"`);
    response.headers.forEach((value, key) => res.setHeader(key, value));
    if (response.body) {
      Readable.fromWeb(response.body as ReadableStream<Uint8Array>).pipe(res);
    } else {
      res.end();
    }
  } catch (error) {
    if (error instanceof ObjectNotFoundError) {
      res.status(404).json({ error: "Stored project file not found" });
      return;
    }
    req.log.error({ err: error, fileId }, "Project file download failed");
    res.status(500).json({ error: "Failed to download project file" });
  }
});

router.patch("/project-dossiers/files/:fileId/archive", adminAuth, async (req, res): Promise<void> => {
  const fileId = Number(req.params.fileId);
  if (!Number.isInteger(fileId) || fileId <= 0) {
    res.status(400).json({ error: "Invalid file id" });
    return;
  }
  const [file] = await db.select().from(projectFilesTable).where(eq(projectFilesTable.id, fileId)).limit(1);
  if (!file) {
    res.status(404).json({ error: "Project file not found" });
    return;
  }
  const actor = auditActor(await getAdminSession(req));
  await db.update(projectFilesTable).set({ isArchived: true }).where(eq(projectFilesTable.id, fileId));
  await recordProjectActivity({
    projectDossierId: file.projectDossierId,
    action: "file_archived",
    description: `Archivó ${file.originalFilename}.`,
    actor,
    entityType: "file",
    entityId: file.id,
  });
  res.json({ archived: true });
});

export default router;