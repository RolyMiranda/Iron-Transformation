import { Readable } from "node:stream";
import { and, asc, desc, eq, inArray, isNull, or, sql } from "drizzle-orm";
import { Router, type IRouter, type Request, type Response } from "express";
import { z } from "zod";
import rateLimit from "express-rate-limit";
import {
  db,
  customersTable,
  ordersTable,
  projectActivityLogTable,
  projectCallsTable,
  projectDossierProductionLinesTable,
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
import { requestSocketIpKey } from "../lib/requestIp";
import { createLocalUpload, isLocalStorage, serveLocalObject } from "../lib/localStorage";
import {
  PROJECT_FILE_TYPES,
  inspectStoredObject,
  normalizeStoredObjectPath,
  safeObjectDisposition,
  validateStoredUpload,
  validateUploadRequest,
} from "../lib/uploadValidation";
import {
  getGoogleSheetSyncSettings,
  previewGoogleSheetSync,
  pushDossierToGoogleSheet,
  syncGoogleSheetToProjectDossiers,
} from "../lib/googleSheetsSync";
import {
  publishProjectDossierChange,
  subscribeProjectDossierChanges,
} from "../lib/projectDossierRealtime";
import { nextProjectDossierUpdatedAt, projectDossierUpdatedAtMatches } from "../lib/projectDossierVersion";

const router: IRouter = Router();
const objectStorageService = new ObjectStorageService();
const MAX_PROJECT_FILE_BYTES = 50 * 1024 * 1024;
const projectUploadLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 100,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  keyGenerator: requestSocketIpKey,
  validate: { xForwardedForHeader: false },
});

const statusValues = [
  "pending",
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
  "design",
  "fabrication",
  "welding",
  "install",
  "blocked",
] as const;

const statusSchema = z.enum(statusValues);
const productionDossierStatuses = [
  "approved",
  "design",
  "fabrication",
  "welding",
  "production",
  "installation",
  "install",
  "blocked",
  "on_hold",
  "complete",
] as const;
const updateDossierSchema = z.object({
  status: statusSchema.optional(),
  customerName: z.string().trim().min(1).max(160).nullable().optional(),
  customerPhone: z.string().trim().max(40).nullable().optional(),
  customerEmail: z.string().trim().email().max(254).nullable().optional(),
  city: z.string().trim().max(120).nullable().optional(),
  projectTitle: z.string().trim().max(240).nullable().optional(),
  receivedDate: z.string().datetime().nullable().optional(),
  workOrder: z.string().trim().max(120).nullable().optional(),
  finalDate: z.string().datetime().nullable().optional(),
  planNumber: z.string().trim().max(160).nullable().optional(),
  welder: z.string().trim().max(160).nullable().optional(),
  price: z.number().min(0).nullable().optional(),
  quantity: z.number().min(0).nullable().optional(),
  total: z.number().min(0).nullable().optional(),
  measurementStatus: z.string().trim().max(80).nullable().optional(),
  priority: z.string().trim().max(40).nullable().optional(),
  productionOwner: z.string().trim().max(160).nullable().optional(),
  material: z.string().trim().max(160).nullable().optional(),
  finish: z.string().trim().max(160).nullable().optional(),
  plannedInstallDate: z.string().datetime().nullable().optional(),
  completionPercent: z.coerce.number().int().min(0).max(100).nullable().optional(),
  blocker: z.string().trim().max(2000).nullable().optional(),
  productionNotes: z.string().max(12000).nullable().optional(),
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
    receivedDate: dossier.receivedDate.toISOString(),
    finalDate: iso(dossier.finalDate),
    plannedInstallDate: iso(dossier.plannedInstallDate),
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

function serializeProductionLine(line: typeof projectDossierProductionLinesTable.$inferSelect) {
  return {
    ...line,
    startedDate: iso(line.startedDate),
    finalDate: iso(line.finalDate),
    lastSyncedAt: line.lastSyncedAt.toISOString(),
    createdAt: line.createdAt.toISOString(),
    updatedAt: line.updatedAt.toISOString(),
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

router.get("/project-dossiers/events", adminAuth, async (req, res): Promise<void> => {
  let streamReady = false;
  let streamClosed = false;
  let listenerError: Error | null = null;
  let heartbeat: ReturnType<typeof setInterval> | undefined;
  let unsubscribe: (() => void) | undefined;
  const pendingEvents: Array<{ dossierId: number; changeType: string; emittedAt: string }> = [];
  const sendEvent = (event: { dossierId: number; changeType: string; emittedAt: string }) => {
    if (!res.destroyed && !res.writableEnded) {
      res.write(`data: ${JSON.stringify(event)}\n\n`);
    }
  };
  const closeStream = () => {
    if (streamClosed) return;
    streamClosed = true;
    if (heartbeat) clearInterval(heartbeat);
    unsubscribe?.();
  };

  try {
    unsubscribe = await subscribeProjectDossierChanges((event) => {
      if (streamReady) sendEvent(event);
      else pendingEvents.push(event);
    }, (error) => {
      listenerError = error;
      req.log.warn({ err: error }, "Project dossier event stream disconnected from PostgreSQL");
      closeStream();
      if (res.headersSent && !res.writableEnded) res.end();
    });
  } catch (error) {
    req.log.error({ err: error }, "Could not subscribe to project dossier updates");
    if (!res.headersSent) {
      res.status(503).json({ error: "No se pudo abrir el canal de actualización de expedientes." });
    }
    return;
  }

  if (listenerError) {
    if (!res.headersSent) {
      res.status(503).json({ error: "No se pudo abrir el canal de actualización de expedientes." });
    }
    return;
  }
  if (res.destroyed || res.writableEnded) {
    closeStream();
    return;
  }

  res.status(200);
  res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
  res.setHeader("Cache-Control", "no-cache, no-transform");
  res.setHeader("Connection", "keep-alive");
  res.setHeader("X-Accel-Buffering", "no");
  res.flushHeaders();
  res.write("retry: 5000\n\n");
  streamReady = true;
  pendingEvents.forEach(sendEvent);
  heartbeat = setInterval(() => {
    if (res.destroyed || res.writableEnded) {
      closeStream();
      return;
    }
    res.write(": keepalive\n\n");
  }, 25_000);
  res.on("close", closeStream);
});

router.get("/project-dossiers", adminAuth, async (req, res): Promise<void> => {
  await ensureAllProjectDossiers();
  const status = typeof req.query.status === "string" ? req.query.status : null;
  const productionOnly = req.query.productionOnly === "true";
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
      ...(productionOnly ? [inArray(projectDossiersTable.status, [...productionDossierStatuses])] : []),
    ))
    .orderBy(desc(projectDossiersTable.updatedAt));

  res.json({
    statuses: statusValues,
    items: rows.map(({ dossier, quote, orderNumber }) => serializeDossier(dossier, quote, orderNumber)),
  });
});

const googleSheetSyncInputSchema = z.object({
  spreadsheetUrl: z.string().url(),
  sheetName: z.string().trim().min(1).max(200).optional(),
});

const productionLineUpdateSchema = z.object({
  nom: z.string().trim().max(160).nullable().optional(),
  startedDate: z.string().datetime().nullable().optional(),
  workOrder: z.string().trim().max(120).nullable().optional(),
  finalDate: z.string().datetime().nullable().optional(),
  customerName: z.string().trim().max(160).nullable().optional(),
  planNumber: z.string().trim().max(160).nullable().optional(),
  itemName: z.string().trim().max(240).nullable().optional(),
  welder: z.string().trim().max(160).nullable().optional(),
  price: z.coerce.number().min(0).nullable().optional(),
  quantity: z.coerce.number().min(0).nullable().optional(),
  total: z.coerce.number().min(0).nullable().optional(),
  process: z.string().trim().max(120).nullable().optional(),
  updatedAt: z.string().datetime().optional(),
});

function normalizedProductionValue(value: string | null | undefined): string {
  return String(value ?? "").trim().toUpperCase();
}

function productionStatusFromLines(processes: Array<string | null>): string {
  const values = [...new Set(processes.map(normalizedProductionValue).filter(Boolean))];
  if (values.length === 1 && (values[0] === "ENTREGADO" || values[0] === "TERMINADO")) return "complete";
  if (values.length === 1 && values[0] === "SOLDADURA") return "welding";
  if (values.length === 1 && values[0] === "PINTURA") return "fabrication";
  return values.length ? "production" : "pending";
}

function firstProductionValue(values: Array<string | null | undefined>): string | null {
  return values.map((value) => value?.trim() || "").find(Boolean) ?? null;
}

function minProductionDate(values: Array<Date | null | undefined>): Date | null {
  const dates = values.filter((value): value is Date => Boolean(value));
  return dates.length ? new Date(Math.min(...dates.map((value) => value.getTime()))) : null;
}

function maxProductionDate(values: Array<Date | null | undefined>): Date | null {
  const dates = values.filter((value): value is Date => Boolean(value));
  return dates.length ? new Date(Math.max(...dates.map((value) => value.getTime()))) : null;
}

function uniqueProductionValue(values: Array<string | null | undefined>): string | null {
  const unique = [...new Set(values.map((value) => value?.trim() || "").filter(Boolean))];
  return unique.length === 1 ? unique[0] : null;
}

router.get("/project-dossiers/google-sheet-sync", adminAuth, async (_req, res): Promise<void> => {
  res.json({ items: await getGoogleSheetSyncSettings() });
});

router.post("/project-dossiers/google-sheet-sync/preview", adminAuth, async (req, res): Promise<void> => {
  const parsed = googleSheetSyncInputSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  try {
    res.json(await previewGoogleSheetSync(parsed.data.spreadsheetUrl, parsed.data.sheetName));
  } catch (error) {
    req.log.error({ err: error }, "Google Sheets preview failed");
    res.status(502).json({ error: error instanceof Error ? error.message : "No se pudo analizar Google Sheets." });
  }
});

router.post("/project-dossiers/google-sheet-sync/sync", adminAuth, async (req, res): Promise<void> => {
  const parsed = googleSheetSyncInputSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  try {
    const actor = auditActor(await getAdminSession(req));
    res.json(await syncGoogleSheetToProjectDossiers({ ...parsed.data, actor }));
  } catch (error) {
    req.log.error({ err: error }, "Google Sheets sync failed");
    res.status(502).json({ error: error instanceof Error ? error.message : "No se pudo sincronizar Google Sheets." });
  }
});

router.get("/project-dossiers/production-board", adminAuth, async (_req, res): Promise<void> => {
  const rows = await db
    .select({
      dossier: projectDossiersTable,
      quote: quotesTable,
      orderNumber: ordersTable.orderNumber,
      line: projectDossierProductionLinesTable,
    })
    .from(projectDossiersTable)
    .leftJoin(quotesTable, eq(quotesTable.id, projectDossiersTable.quoteId))
    .leftJoin(ordersTable, eq(ordersTable.id, projectDossiersTable.orderId))
    .leftJoin(projectDossierProductionLinesTable, eq(projectDossierProductionLinesTable.projectDossierId, projectDossiersTable.id))
    .where(and(
      or(
        isNull(projectDossiersTable.quoteId),
        inArray(quotesTable.status, [...dossierEligibleQuoteStatuses]),
      ),
      inArray(projectDossiersTable.status, [...productionDossierStatuses]),
    ))
    .orderBy(desc(projectDossiersTable.updatedAt), asc(projectDossierProductionLinesTable.sourceRowNumber));

  res.json({
    items: rows.map(({ dossier, quote, orderNumber, line }) => ({
      dossier: serializeDossier(dossier, quote, orderNumber),
      productionLine: line ? serializeProductionLine(line) : null,
    })),
  });
});

router.patch("/project-dossiers/production-lines/:lineId", adminAuth, async (req, res): Promise<void> => {
  const lineId = Number(req.params.lineId);
  const parsed = productionLineUpdateSchema.safeParse(req.body);
  if (!Number.isInteger(lineId) || lineId <= 0 || !parsed.success) {
    res.status(400).json({ error: parsed.success ? "Invalid production line id" : parsed.error.message });
    return;
  }

  const [lineResult] = await db
    .select({
      line: projectDossierProductionLinesTable,
      dossier: projectDossiersTable,
      quote: quotesTable,
      orderNumber: ordersTable.orderNumber,
    })
    .from(projectDossierProductionLinesTable)
    .innerJoin(projectDossiersTable, eq(projectDossiersTable.id, projectDossierProductionLinesTable.projectDossierId))
    .leftJoin(quotesTable, eq(quotesTable.id, projectDossiersTable.quoteId))
    .leftJoin(ordersTable, eq(ordersTable.id, projectDossiersTable.orderId))
    .where(eq(projectDossierProductionLinesTable.id, lineId))
    .limit(1);
  if (!lineResult) {
    res.status(404).json({ error: "Production line not found" });
    return;
  }

  const expectedUpdatedAt = parsed.data.updatedAt ? new Date(parsed.data.updatedAt) : null;

  if (expectedUpdatedAt && !Number.isFinite(expectedUpdatedAt.getTime())) {
    res.status(409).json({ error: "La línea cambió en otra sesión. Tu borrador se conservó; recarga antes de guardar." });
    return;
  }

  const saveResult = await db.transaction(async (tx) => {
    const [lockedDossier] = await tx
      .select()
      .from(projectDossiersTable)
      .where(eq(projectDossiersTable.id, lineResult.dossier.id))
      .for("update");
    if (!lockedDossier) return { kind: "missing" as const };
    if (expectedUpdatedAt && lockedDossier.updatedAt.getTime() !== expectedUpdatedAt.getTime()) {
      return { kind: "conflict" as const };
    }

    const [currentLine] = await tx
      .select()
      .from(projectDossierProductionLinesTable)
      .where(and(
        eq(projectDossierProductionLinesTable.id, lineId),
        eq(projectDossierProductionLinesTable.projectDossierId, lockedDossier.id),
      ))
      .for("update");
    if (!currentLine) return { kind: "missing" as const };

    const [updatedLine] = await tx
      .update(projectDossierProductionLinesTable)
      .set({
        nom: parsed.data.nom === undefined ? currentLine.nom : parsed.data.nom,
        startedDate: parsed.data.startedDate === undefined ? currentLine.startedDate : parsed.data.startedDate ? new Date(parsed.data.startedDate) : null,
        workOrder: parsed.data.workOrder === undefined ? currentLine.workOrder : parsed.data.workOrder,
        finalDate: parsed.data.finalDate === undefined ? currentLine.finalDate : parsed.data.finalDate ? new Date(parsed.data.finalDate) : null,
        customerName: parsed.data.customerName === undefined ? currentLine.customerName : parsed.data.customerName,
        planNumber: parsed.data.planNumber === undefined ? currentLine.planNumber : parsed.data.planNumber,
        itemName: parsed.data.itemName === undefined ? currentLine.itemName : parsed.data.itemName,
        welder: parsed.data.welder === undefined ? currentLine.welder : parsed.data.welder,
        price: parsed.data.price === undefined ? currentLine.price : parsed.data.price,
        quantity: parsed.data.quantity === undefined ? currentLine.quantity : parsed.data.quantity,
        total: parsed.data.total === undefined ? currentLine.total : parsed.data.total,
        process: parsed.data.process === undefined ? currentLine.process : parsed.data.process,
        updatedAt: new Date(),
      })
      .where(eq(projectDossierProductionLinesTable.id, lineId))
      .returning();
    if (!updatedLine) return { kind: "missing" as const };

    const allLines = await tx
      .select()
      .from(projectDossierProductionLinesTable)
      .where(eq(projectDossierProductionLinesTable.projectDossierId, lockedDossier.id));
    const quantityValues = allLines.map((line) => line.quantity).filter((value): value is number => value !== null);
    const totalValues = allLines.map((line) => line.total).filter((value): value is number => value !== null);
    const nextStatus = productionStatusFromLines(allLines.map((line) => line.process));
    const [updatedDossier] = await tx
      .update(projectDossiersTable)
      .set({
        receivedDate: minProductionDate(allLines.map((line) => line.startedDate)) ?? lockedDossier.receivedDate,
        workOrder: firstProductionValue(allLines.map((line) => line.workOrder)) ?? lockedDossier.workOrder,
        finalDate: maxProductionDate(allLines.map((line) => line.finalDate)),
        customerName: firstProductionValue(allLines.map((line) => line.customerName)) ?? lockedDossier.customerName,
        planNumber: uniqueProductionValue(allLines.map((line) => line.planNumber)) ?? lockedDossier.planNumber,
        welder: uniqueProductionValue(allLines.map((line) => line.welder)) ?? lockedDossier.welder,
        quantity: quantityValues.length ? quantityValues.reduce((sum, value) => sum + value, 0) : null,
        total: totalValues.length ? totalValues.reduce((sum, value) => sum + value, 0) : null,
        status: lockedDossier.status === "lost" ? "lost" : nextStatus,
        completionPercent: nextStatus === "complete" ? 100 : lockedDossier.completionPercent,
        updatedAt: nextProjectDossierUpdatedAt(),
      })
      .where(eq(projectDossiersTable.id, lockedDossier.id))
      .returning();
    if (!updatedDossier) return { kind: "missing" as const };
    return { kind: "saved" as const, updatedDossier, updatedLine };
  });

  if (saveResult.kind === "conflict") {
    res.status(409).json({ error: "La línea cambió en otra sesión. Tu borrador se conservó; recarga antes de guardar." });
    return;
  }
  if (saveResult.kind === "missing") {
    res.status(404).json({ error: "Production line not found" });
    return;
  }
  const { updatedDossier, updatedLine } = saveResult;

  const actor = auditActor(await getAdminSession(req));
  await recordProjectActivity({
    projectDossierId: updatedDossier.id,
    action: "production_line_updated",
    description: `Actualizó la línea ${updatedLine.sourceRowNumber} de producción.`,
    actor,
    entityType: "production_line",
    entityId: updatedLine.id,
    metadata: { sourceKey: updatedLine.sourceKey, spreadsheetId: updatedLine.spreadsheetId, sheetName: updatedLine.sheetName },
  });

  const refreshed = await findDossier(updatedDossier.id);
  res.json({
    dossier: serializeDossier(refreshed?.dossier ?? updatedDossier, refreshed?.quote ?? lineResult.quote, refreshed?.orderNumber ?? lineResult.orderNumber),
    productionLine: serializeProductionLine(updatedLine),
  });
  void pushDossierToGoogleSheet(updatedDossier.id).catch((error) => {
    req.log.warn({ err: error, projectDossierId: updatedDossier.id, productionLineId: lineId }, "Google Sheets push after production line update failed");
  });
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
        receivedDate: input.receivedDate ? new Date(input.receivedDate) : new Date(),
        workOrder: input.workOrder?.trim() || null,
        finalDate: input.finalDate ? new Date(input.finalDate) : null,
        planNumber: input.planNumber?.trim() || null,
        welder: input.welder?.trim() || null,
        price: input.price ?? null,
        quantity: input.quantity ?? null,
        total: input.total ?? null,
        measurementStatus: input.measurementStatus?.trim() || "pending",
        priority: input.priority?.trim() || "normal",
        productionOwner: input.productionOwner?.trim() || null,
        material: input.material?.trim() || null,
        finish: input.finish?.trim() || null,
        plannedInstallDate: input.plannedInstallDate ? new Date(input.plannedInstallDate) : null,
        completionPercent: input.completionPercent ?? 0,
        blocker: input.blocker?.trim() || null,
        productionNotes: input.productionNotes ?? null,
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
  res.status(201).json({
    ...serializeDossier(result?.dossier ?? dossier, null, null),
    created: true,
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
    res.status(409).json({ error: "Esta cotización no puede incorporarse al tablero." });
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

  const [calls, files, activity, productionLines] = await Promise.all([
    db.select().from(projectCallsTable).where(eq(projectCallsTable.projectDossierId, id)).orderBy(desc(projectCallsTable.contactedAt)),
    db.select().from(projectFilesTable).where(and(eq(projectFilesTable.projectDossierId, id), eq(projectFilesTable.isArchived, false))).orderBy(desc(projectFilesTable.createdAt)),
    db.select().from(projectActivityLogTable).where(eq(projectActivityLogTable.projectDossierId, id)).orderBy(desc(projectActivityLogTable.createdAt)),
    db.select().from(projectDossierProductionLinesTable).where(eq(projectDossierProductionLinesTable.projectDossierId, id)).orderBy(projectDossierProductionLinesTable.sourceRowNumber),
  ]);

  res.json({
    ...serializeDossier(result.dossier, result.quote, result.orderNumber),
    calls: calls.map(serializeCall),
    files: files.map(serializeFile),
    activity: activity.map(serializeActivity),
    productionLines: productionLines.map(serializeProductionLine),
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

  const expectedUpdatedAt = parsed.data.updatedAt ? new Date(parsed.data.updatedAt) : null;
  if (
    expectedUpdatedAt &&
    (!Number.isFinite(expectedUpdatedAt.getTime()) ||
      result.dossier.updatedAt.getTime() !== expectedUpdatedAt.getTime())
  ) {
    res.status(409).json({ error: "Este expediente cambió en otra sesión. Tu borrador se conservó; recarga antes de guardar." });
    return;
  }

  const session = await getAdminSession(req);
  const actor = auditActor(session);
  const nextStatus = parsed.data.status ?? result.dossier.status;
  const nextActionType = parsed.data.actionType ?? result.dossier.actionType;
  const nextNotes = parsed.data.internalNotes === undefined ? result.dossier.internalNotes : parsed.data.internalNotes;
  const nullableDate = <T extends "finalDate" | "plannedInstallDate">(key: T, current: Date | null) =>
    parsed.data[key] === undefined ? current : parsed.data[key] ? new Date(parsed.data[key] as string) : null;
  const nextReceivedDate = parsed.data.receivedDate === undefined || parsed.data.receivedDate === null
    ? result.dossier.receivedDate
    : new Date(parsed.data.receivedDate);
  const nextCompletion = parsed.data.completionPercent === undefined
    ? result.dossier.completionPercent
    : parsed.data.completionPercent ?? 0;
  const nextFollowUpAt = parsed.data.nextFollowUpAt === undefined
    ? result.dossier.nextFollowUpAt
    : parsed.data.nextFollowUpAt
      ? new Date(parsed.data.nextFollowUpAt)
      : null;

  const [updated] = await db
    .update(projectDossiersTable)
    .set({
      status: nextStatus,
      customerName: parsed.data.customerName === undefined ? result.dossier.customerName : parsed.data.customerName,
      customerPhone: parsed.data.customerPhone === undefined ? result.dossier.customerPhone : normalizeCustomerPhone(parsed.data.customerPhone),
      customerEmail: parsed.data.customerEmail === undefined ? result.dossier.customerEmail : normalizeCustomerEmail(parsed.data.customerEmail),
      city: parsed.data.city === undefined ? result.dossier.city : parsed.data.city,
      projectTitle: parsed.data.projectTitle === undefined ? result.dossier.projectTitle : parsed.data.projectTitle,
      receivedDate: nextReceivedDate,
      workOrder: parsed.data.workOrder === undefined ? result.dossier.workOrder : parsed.data.workOrder,
      finalDate: nullableDate("finalDate", result.dossier.finalDate),
      planNumber: parsed.data.planNumber === undefined ? result.dossier.planNumber : parsed.data.planNumber,
      welder: parsed.data.welder === undefined ? result.dossier.welder : parsed.data.welder,
      price: parsed.data.price === undefined ? result.dossier.price : parsed.data.price,
      quantity: parsed.data.quantity === undefined ? result.dossier.quantity : parsed.data.quantity,
      total: parsed.data.total === undefined ? result.dossier.total : parsed.data.total,
      measurementStatus: parsed.data.measurementStatus === undefined || parsed.data.measurementStatus === null
        ? result.dossier.measurementStatus
        : parsed.data.measurementStatus,
      priority: parsed.data.priority === undefined || parsed.data.priority === null
        ? result.dossier.priority
        : parsed.data.priority,
      productionOwner: parsed.data.productionOwner === undefined ? result.dossier.productionOwner : parsed.data.productionOwner,
      material: parsed.data.material === undefined ? result.dossier.material : parsed.data.material,
      finish: parsed.data.finish === undefined ? result.dossier.finish : parsed.data.finish,
      plannedInstallDate: nullableDate("plannedInstallDate", result.dossier.plannedInstallDate),
      completionPercent: nextCompletion,
      blocker: parsed.data.blocker === undefined ? result.dossier.blocker : parsed.data.blocker,
      productionNotes: parsed.data.productionNotes === undefined ? result.dossier.productionNotes : parsed.data.productionNotes,
      actionType: nextActionType,
      internalNotes: nextNotes,
      nextFollowUpAt,
      updatedAt: nextProjectDossierUpdatedAt(),
    })
    .where(expectedUpdatedAt
      ? and(eq(projectDossiersTable.id, id), projectDossierUpdatedAtMatches(expectedUpdatedAt))
      : eq(projectDossiersTable.id, id))
    .returning();
  if (!updated) {
    const current = await findDossier(id);
    if (!current) {
      res.status(404).json({ error: "Project dossier not found" });
      return;
    }
    res.status(409).json({ error: "Este expediente cambió en otra sesión. Tu borrador se conservó; recarga antes de guardar." });
    return;
  }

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
  } else {
    await publishProjectDossierChange({ dossierId: id, changeType: "dossier_updated" });
  }

  res.json({
    ...serializeDossier(updated, result.quote, result.orderNumber),
    changedBy: actor.name,
  });
  void pushDossierToGoogleSheet(id).catch((error) => {
    req.log.warn({ err: error, projectDossierId: id }, "Google Sheets push after dossier update failed");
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
  res.status(201).json(serializeCall(call));
});

router.post("/project-dossiers/:id/files/request-url", adminAuth, projectUploadLimiter, async (req, res): Promise<void> => {
  const id = Number(req.params.id);
  const parsed = fileRequestSchema.safeParse(req.body);
  if (!Number.isInteger(id) || id <= 0 || !parsed.success) {
    res.status(400).json({ error: parsed.success ? "Invalid project dossier id" : parsed.error.message });
    return;
  }
  const checkedUpload = validateUploadRequest(
    parsed.data.name,
    parsed.data.size,
    parsed.data.contentType,
    PROJECT_FILE_TYPES,
    MAX_PROJECT_FILE_BYTES,
  );
  if (!checkedUpload || !isAllowedProjectFile(parsed.data.name, checkedUpload.contentType)) {
    res.status(400).json({ error: "Solo se permiten imágenes, PDF, documentos y planos DWG/DXF de hasta 50 MB." });
    return;
  }
  const dossier = await db.select({ id: projectDossiersTable.id }).from(projectDossiersTable).where(eq(projectDossiersTable.id, id)).limit(1);
  if (!dossier[0]) {
    res.status(404).json({ error: "Project dossier not found" });
    return;
  }

  if (isLocalStorage()) {
    const local = await createLocalUpload(parsed.data.name, checkedUpload.contentType, {
      namespace: `private/project/${id}`,
      expectedSize: parsed.data.size,
      maxBytes: MAX_PROJECT_FILE_BYTES,
    });
    res.json({ ...local, metadata: { ...parsed.data, contentType: checkedUpload.contentType } });
    return;
  }
  const uploadURL = await objectStorageService.getObjectEntityUploadURL({
    namespace: `private/project/${id}`,
    contentType: checkedUpload.contentType,
  });
  const objectPath = objectStorageService.normalizeObjectEntityPath(uploadURL);
  res.json({ uploadURL, objectPath, metadata: { ...parsed.data, contentType: checkedUpload.contentType } });
});

router.post("/project-dossiers/:id/files", adminAuth, projectUploadLimiter, async (req, res): Promise<void> => {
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

  const objectPath = normalizeStoredObjectPath(parsed.data.objectPath);
  if (
    !objectPath ||
    !(objectPath.startsWith(`/objects/private/project/${id}/`) || objectPath.startsWith("/objects/uploads/"))
  ) {
    res.status(400).json({ error: "Project file path is invalid." });
    return;
  }
  try {
    const inspection = await inspectStoredObject(objectPath, objectStorageService);
    if (!validateStoredUpload(inspection, {
      expectedSize: parsed.data.size,
      expectedMimeType: parsed.data.contentType,
      allowedTypes: PROJECT_FILE_TYPES,
      maxBytes: MAX_PROJECT_FILE_BYTES,
    })) {
      res.status(400).json({ error: "Project file content does not match its declared type or size." });
      return;
    }
  } catch (error) {
    if (error instanceof ObjectNotFoundError) {
      res.status(400).json({ error: "Uploaded project file could not be found." });
      return;
    }
    req.log.error({ err: error, dossierId: id }, "Could not verify project dossier upload");
    res.status(503).json({ error: "Project file could not be verified right now." });
    return;
  }

  const actor = auditActor(await getAdminSession(req));
  const [file] = await db.insert(projectFilesTable).values({
    projectDossierId: id,
    category: parsed.data.category,
    originalFilename: parsed.data.originalFilename,
    contentType: parsed.data.contentType,
    size: parsed.data.size,
    objectPath,
    notes: parsed.data.notes ?? null,
    uploadedByAdminId: actor.id,
    uploadedByName: actor.name,
  }).returning();
  await db.update(projectDossiersTable).set({ updatedAt: nextProjectDossierUpdatedAt() }).where(eq(projectDossiersTable.id, id));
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
    const inspection = await inspectStoredObject(file.objectPath, objectStorageService);
    if (!validateStoredUpload(inspection, {
      expectedSize: file.size,
      expectedMimeType: file.contentType,
      allowedTypes: PROJECT_FILE_TYPES,
      maxBytes: MAX_PROJECT_FILE_BYTES,
    }) || !inspection.detectedMimeType) {
      res.status(404).json({ error: "Project file not found" });
      return;
    }
    res.setHeader("Content-Type", inspection.detectedMimeType);
    res.setHeader("Content-Disposition", safeObjectDisposition(inspection.detectedMimeType, file.originalFilename, true));
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Cache-Control", "private, no-store");
    if (isLocalStorage()) {
      req.params.path = file.objectPath.replace(/^\/objects\//, "");
      await serveLocalObject(req, res);
      return;
    }
    const objectFile = await objectStorageService.getObjectEntityFile(file.objectPath);
    const response = await objectStorageService.downloadObject(objectFile);
    res.status(response.status);
    response.headers.forEach((value, key) => {
      if (!["content-type", "content-disposition", "cache-control", "content-security-policy"].includes(key.toLowerCase())) {
        res.setHeader(key, value);
      }
    });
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