import { Router, type IRouter } from "express";
import { and, eq, isNull } from "drizzle-orm";
import { z } from "zod";
import {
  db,
  ordersTable,
  projectDossiersTable,
  quoteWorkflowHistoryTable,
  quoteWorkflowsTable,
  quotesTable,
} from "@workspace/db";
import { AdvanceQuoteWorkflowBody } from "@workspace/api-zod";
import { adminAuth, getAdminSession } from "../middleware/adminAuth";
import { auditActor, syncProjectDossierFromQuote } from "../lib/projectDossiers";
import { createOrderNumber } from "../lib/orderNumber";
import {
  canAdvanceQuoteWorkflowWithIncomplete,
  calculateQuoteWorkflowBalance,
  calculateQuoteWorkflowTotal,
  getMissingQuoteWorkflowFields,
  getQuoteWorkflowChannel,
  QUOTE_WORKFLOW_LOST_REASONS,
  quoteWorkflowDataSchema,
  type QuoteWorkflowStage,
} from "../lib/quoteWorkflowRules";
import {
  getQuoteWorkflowItem,
  getQuoteWorkflowMigrationPreview,
  initializeQuoteWorkflow,
  isQuoteWorkflowInitialized,
  listQuoteWorkflowHistory,
  listQuoteWorkflowItems,
  type QuoteWorkflowItem,
} from "../lib/quoteWorkflowService";

const router: IRouter = Router();
const paramsSchema = z.object({ id: z.coerce.number().int().positive() });
const dataPatchSchema = z.object({
  data: quoteWorkflowDataSchema.partial(),
}).strict();
const advanceBodySchema = AdvanceQuoteWorkflowBody;
const lostInputSchema = z.object({
  reason: z.enum(QUOTE_WORKFLOW_LOST_REASONS),
  note: z.string().trim().max(2000).nullable().optional(),
}).strict();

const fieldStage: Record<keyof ReturnType<typeof quoteWorkflowDataSchema.parse>, number> = {
  manualChannel: 0,
  contactDate: 1,
  desiredDate: 1,
  contactNotes: 1,
  siteVisitDate: 2,
  siteMeasurements: 2,
  sitePhotosTaken: 2,
  visitNotes: 2,
  quoteSentAt: 3,
  materialCost: 3,
  fabricationCost: 3,
  finishCost: 3,
  installationCost: 3,
  otherCost: 3,
  validityDays: 3,
  followupDay1: 3,
  followupDay3: 3,
  followupDay7: 3,
  approvalDate: 4,
  contractSigned: 4,
  lienNoticeSent: 4,
  contractorTerms: 4,
  contractorDocumentsSent: 4,
  depositAmount: 4,
  paymentMethod: 4,
  shopDrawingApproved: 5,
  materialPurchased: 5,
  qualityReview: 5,
  productionCompletionDate: 5,
  installationDate: 6,
  installerName: 6,
  installationConfirmed: 6,
  finalPhotosTaken: 7,
  customerTestPassed: 7,
  acceptanceSigned: 7,
  changeOrderAmount: 7,
  installationNotes: 7,
  invoiceDate: 8,
  lienWaiverSent: 8,
  amountPaid: 9,
  paymentDate: 9,
  warrantySent: 9,
  reviewRequested: 9,
  offlineConversionUploaded: 9,
};

function businessDate(now = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/New_York",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${values.year}-${values.month}-${values.day}`;
}

function workflowNumber(prefix: "IT" | "F", quoteId: number, createdAt: Date): string {
  const year = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/New_York",
    year: "numeric",
  }).format(createdAt);
  return `${prefix}-${year}-${String(quoteId).padStart(3, "0")}`;
}

function actorName(session: Awaited<ReturnType<typeof getAdminSession>>): string {
  if (session?.kind === "admin") return session.account.name;
  if (session?.kind === "master") return "Master admin";
  return "Administrador";
}

router.get("/quotes/workflow/migration-preview", adminAuth, async (_req, res): Promise<void> => {
  res.json(await getQuoteWorkflowMigrationPreview());
});

router.post("/quotes/workflow/initialize", adminAuth, async (_req, res): Promise<void> => {
  res.json(await initializeQuoteWorkflow());
});

router.get("/quotes/workflow", adminAuth, async (_req, res): Promise<void> => {
  res.json(await listQuoteWorkflowItems());
});

router.get("/quotes/:id/workflow-history", adminAuth, async (req, res): Promise<void> => {
  const params = paramsSchema.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: "Cotización inválida." });
    return;
  }
  const [quote] = await db.select({ id: quotesTable.id }).from(quotesTable)
    .where(eq(quotesTable.id, params.data.id)).limit(1);
  if (!quote) {
    res.status(404).json({ error: "No se encontró la cotización." });
    return;
  }
  const history = await listQuoteWorkflowHistory(quote.id);
  res.json(history);
});

router.patch("/quotes/:id/workflow", adminAuth, async (req, res): Promise<void> => {
  const params = paramsSchema.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: "Cotización inválida." });
    return;
  }
  if (!(await isQuoteWorkflowInitialized())) {
    res.status(409).json({ error: "Inicializa primero el flujo de cotizaciones." });
    return;
  }
  const parsed = dataPatchSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Revisa los datos del paso." });
    return;
  }
  const keys = Object.keys(parsed.data.data) as Array<keyof typeof parsed.data.data>;
  const result = await db.transaction(async (tx) => {
    const [locked] = await tx.select({
      quote: quotesTable,
      workflow: quoteWorkflowsTable,
    })
      .from(quoteWorkflowsTable)
      .innerJoin(quotesTable, eq(quotesTable.id, quoteWorkflowsTable.quoteId))
      .where(eq(quoteWorkflowsTable.quoteId, params.data.id))
      .for("update");
    if (!locked) return { kind: "not_found" as const };
    if (locked.workflow.lostAt) return { kind: "lost" as const };
    const futureField = keys.find((key) => fieldStage[key] > locked.workflow.stage);
    if (futureField) return { kind: "future_field" as const };
    if (keys.includes("manualChannel") && locked.quote.pageSource !== "admin-manual") {
      return { kind: "automatic_channel" as const };
    }
    const merged = quoteWorkflowDataSchema.parse({
      ...locked.workflow.data,
      ...parsed.data.data,
    });
    const [saved] = await tx.update(quoteWorkflowsTable)
      .set({ data: merged, updatedAt: new Date() })
      .where(and(
        eq(quoteWorkflowsTable.quoteId, params.data.id),
        eq(quoteWorkflowsTable.stage, locked.workflow.stage),
        isNull(quoteWorkflowsTable.lostAt),
      ))
      .returning({ quoteId: quoteWorkflowsTable.quoteId });
    return saved ? { kind: "saved" as const } : { kind: "changed" as const };
  });
  if (result.kind === "not_found") { res.status(404).json({ error: "No se encontró la cotización." }); return; }
  if (result.kind === "lost") { res.status(409).json({ error: "Reactiva la cotización antes de editar sus pasos." }); return; }
  if (result.kind === "future_field") { res.status(409).json({ error: "No se pueden editar campos de un paso futuro." }); return; }
  if (result.kind === "automatic_channel") { res.status(409).json({ error: "El canal de una cotización recibida se determina automáticamente." }); return; }
  if (result.kind === "changed") { res.status(409).json({ error: "La etapa cambió en otra sesión. Recarga la cotización." }); return; }
  const item = await getQuoteWorkflowItem(params.data.id);
  if (!item) {
    res.status(404).json({ error: "No se encontró la cotización." });
    return;
  }
  res.json(item);
});

router.post("/quotes/:id/workflow/advance", adminAuth, async (req, res): Promise<void> => {
  const params = paramsSchema.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: "Cotización inválida." });
    return;
  }
  const body = advanceBodySchema.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: "Indica si quieres avanzar con datos pendientes." });
    return;
  }
  const allowIncomplete = body.data.allowIncomplete;
  if (!(await isQuoteWorkflowInitialized())) {
    res.status(409).json({ error: "Inicializa primero el flujo de cotizaciones." });
    return;
  }
  const session = await getAdminSession(req);
  const actor = actorName(session);
  const now = new Date();
  const outcome = await db.transaction(async (tx) => {
    const [locked] = await tx.select({
      quote: quotesTable,
      workflow: quoteWorkflowsTable,
    })
      .from(quoteWorkflowsTable)
      .innerJoin(quotesTable, eq(quotesTable.id, quoteWorkflowsTable.quoteId))
      .where(eq(quoteWorkflowsTable.quoteId, params.data.id))
      .for("update");
    if (!locked) return { kind: "not_found" as const };
    if (locked.workflow.lostAt) return { kind: "lost" as const };
    if (locked.workflow.stage >= 10) return { kind: "closed" as const };

    const sourceStage = locked.workflow.stage;
    const data = quoteWorkflowDataSchema.parse(locked.workflow.data ?? {});
    const missing = getMissingQuoteWorkflowFields({
      stage: sourceStage as QuoteWorkflowStage,
      quote: locked.quote,
      data,
      quoteNumber: locked.workflow.quoteNumber,
      invoiceNumber: locked.workflow.invoiceNumber,
    });
    if (
      missing.length
      && (!allowIncomplete || !canAdvanceQuoteWorkflowWithIncomplete(sourceStage, missing))
    ) {
      return { kind: "missing" as const, missingFields: missing };
    }

    const targetStage = (sourceStage === 9 ? 10 : sourceStage + 1) as QuoteWorkflowStage;
    const nextData = { ...data };
    if (targetStage === 1 && !nextData.contactDate) nextData.contactDate = businessDate(now);
    const quoteNumber = locked.workflow.quoteNumber
      ?? (targetStage >= 3 ? workflowNumber("IT", locked.quote.id, locked.quote.createdAt) : null);
    const invoiceNumber = locked.workflow.invoiceNumber
      ?? (targetStage >= 8 ? workflowNumber("F", locked.quote.id, locked.quote.createdAt) : null);
    const nextQuoteStatus = targetStage >= 4 ? "accepted" : targetStage === 1 ? "reviewed" : locked.quote.status;
    const nextFollowUpStatus = targetStage === 1
      ? "contacted"
      : targetStage === 2
        ? "visit_scheduled"
        : targetStage === 3
          ? "price_sent"
          : targetStage === 4
            ? "closed"
            : targetStage >= 5 ? "closed" : locked.quote.followUpStatus;

    let nextOrderId = locked.quote.orderId;
    if (targetStage >= 4) {
      const [existingOrder] = await tx.select({ id: ordersTable.id })
        .from(ordersTable).where(eq(ordersTable.quoteId, params.data.id)).limit(1);
      if (existingOrder) {
        nextOrderId = existingOrder.id;
      } else if (locked.quote.orderId) {
        return { kind: "order_conflict" as const };
      } else {
        const total = calculateQuoteWorkflowTotal(nextData);
        const balance = calculateQuoteWorkflowBalance(nextData);
        const [createdOrder] = await tx.insert(ordersTable).values({
          orderNumber: createOrderNumber(),
          quoteId: params.data.id,
          customerName: locked.quote.customerName,
          customerEmail: locked.quote.customerEmail,
          customerPhone: locked.quote.customerPhone,
          address: locked.quote.siteAddress,
          city: locked.quote.city,
          state: locked.quote.siteState,
          zip: locked.quote.zipCode,
          orderNotes: locked.quote.notes,
          subtotal: total,
          total,
          tax: 0,
          balanceDue: balance,
          status: "quoted",
          paymentStatus: "not_applicable",
          orderType: "project",
          items: [{ name: locked.quote.projectType, quantity: 1, unitPrice: total }],
          shippingStatus: "not_applicable",
        }).returning({ id: ordersTable.id });
        nextOrderId = createdOrder.id;
      }
    }

    await tx.update(quoteWorkflowsTable)
      .set({
        stage: targetStage,
        stageEnteredAt: now,
        data: nextData,
        quoteNumber,
        invoiceNumber,
        autoReviewedAt: targetStage === 1 ? null : locked.workflow.autoReviewedAt,
        updatedAt: now,
      })
      .where(eq(quoteWorkflowsTable.quoteId, params.data.id));
    await tx.update(quotesTable)
      .set({
        status: nextQuoteStatus,
        followUpStatus: nextFollowUpStatus,
        ...(targetStage >= 4 ? { orderId: nextOrderId } : {}),
        ...(targetStage === 1 || targetStage === 4 ? { reviewedAt: now, reviewedBy: actor } : {}),
        ...(targetStage === 2 && nextData.siteVisitDate
          ? { followUpVisitAt: new Date(`${nextData.siteVisitDate}T12:00:00.000Z`) }
          : {}),
        updatedAt: now,
      })
      .where(eq(quotesTable.id, params.data.id));
    await tx.insert(quoteWorkflowHistoryTable).values({
      quoteId: params.data.id,
      fromStage: sourceStage,
      toStage: targetStage,
      action: missing.length ? "advance_incomplete" : "advance",
      actor,
      detail: missing.length
        ? `Avanzó a la etapa ${targetStage} dejando pendientes: ${missing.join(", ")}.`
        : `Avanzó a ${targetStage}.`,
      createdAt: now,
    });

    const total = calculateQuoteWorkflowTotal(nextData);
    const balance = calculateQuoteWorkflowBalance(nextData);
    if (targetStage === 5) {
      await tx.update(ordersTable)
        .set({
          subtotal: total,
          total: total,
          balanceDue: balance,
          status: "in-fabrication",
          updatedAt: now,
        })
        .where(eq(ordersTable.quoteId, params.data.id));
    } else if (targetStage === 6) {
      await tx.update(ordersTable)
        .set({ status: "ready-for-install", updatedAt: now })
        .where(eq(ordersTable.quoteId, params.data.id));
    } else if (targetStage === 7) {
      await tx.update(ordersTable)
        .set({ status: "installed", updatedAt: now })
        .where(eq(ordersTable.quoteId, params.data.id));
    } else if (targetStage === 10) {
      const [{ order }] = await tx.select({ order: ordersTable })
        .from(ordersTable)
        .where(eq(ordersTable.quoteId, params.data.id))
        .limit(1);
      if (order) {
        const subtotal = total + (nextData.changeOrderAmount ?? 0);
        await tx.update(ordersTable)
          .set({
            subtotal,
            total: subtotal + order.tax,
            balanceDue: 0,
            paymentStatus: "paid",
            updatedAt: now,
          })
          .where(eq(ordersTable.id, order.id));
      }
    }
    return {
      kind: "advanced" as const,
      quote: locked.quote,
      orderId: nextOrderId,
      targetStage,
      nextQuoteStatus,
      nextData,
    };
  });
  if (outcome.kind === "not_found") {
    res.status(404).json({ error: "No se encontró la cotización." });
    return;
  }
  if (outcome.kind === "lost") {
    res.status(409).json({ error: "Reactiva la cotización antes de avanzar." });
    return;
  }
  if (outcome.kind === "closed") {
    res.status(409).json({ error: "La cotización ya está cerrada." });
    return;
  }
  if (outcome.kind === "missing") {
    res.status(400).json({ error: "Completa los campos obligatorios antes de avanzar.", missingFields: outcome.missingFields });
    return;
  }
  if (outcome.kind === "order_conflict") {
    res.status(409).json({ error: "La cotización tiene un vínculo de orden antiguo que requiere revisión antes de aceptarla." });
    return;
  }
  if (outcome.kind !== "advanced") {
    res.status(409).json({ error: "La etapa cambió en otra sesión. Recarga la cotización." });
    return;
  }

  if (outcome.targetStage >= 4) {
    try {
      await syncProjectDossierFromQuote(
        outcome.quote.id,
        outcome.nextQuoteStatus,
        outcome.orderId,
        auditActor(session),
      );
      const dossierPatch: Partial<typeof projectDossiersTable.$inferInsert> = {
        status: outcome.targetStage === 4
          ? "approved"
          : outcome.targetStage === 5
            ? "production"
            : outcome.targetStage === 6
              ? "installation"
              : "complete",
        updatedAt: now,
      };
      if (outcome.targetStage === 6 && outcome.nextData.installationDate) {
        dossierPatch.plannedInstallDate = new Date(`${outcome.nextData.installationDate}T12:00:00.000Z`);
      }
      if (outcome.targetStage === 7 || outcome.targetStage === 10) {
        dossierPatch.completionPercent = 100;
        dossierPatch.finalDate = new Date(`${outcome.nextData.installationDate ?? businessDate(now)}T12:00:00.000Z`);
      }
      await db.update(projectDossiersTable)
        .set(dossierPatch)
        .where(eq(projectDossiersTable.quoteId, params.data.id));
    } catch (error) {
      req.log.error({ err: error, quoteId: params.data.id }, "Quote workflow advanced but dossier sync failed");
    }
  }

  const item = await getQuoteWorkflowItem(params.data.id);
  if (!item) {
    res.status(404).json({ error: "No se encontró la cotización." });
    return;
  }
  res.json(item);
});

router.post("/quotes/:id/workflow/lose", adminAuth, async (req, res): Promise<void> => {
  const params = paramsSchema.safeParse(req.params);
  const parsed = lostInputSchema.safeParse(req.body);
  if (!params.success || !parsed.success) {
    res.status(400).json({ error: "Elige un motivo válido para marcarla como perdida." });
    return;
  }
  const session = await getAdminSession(req);
  const actor = actorName(session);
  const now = new Date();
  const result = await db.transaction(async (tx) => {
    const [locked] = await tx.select({
      quote: quotesTable,
      workflow: quoteWorkflowsTable,
    })
      .from(quoteWorkflowsTable)
      .innerJoin(quotesTable, eq(quotesTable.id, quoteWorkflowsTable.quoteId))
      .where(eq(quoteWorkflowsTable.quoteId, params.data.id))
      .for("update");
    if (!locked) return { kind: "not_found" as const };
    if (locked.workflow.lostAt) return { kind: "already_lost" as const };
    if (locked.workflow.stage >= 10) return { kind: "closed" as const };
    await tx.update(quoteWorkflowsTable)
      .set({
        lostReason: parsed.data.reason,
        lostNote: parsed.data.note?.trim() || null,
        lostAt: now,
        stageBeforeLoss: locked.workflow.stage,
        updatedAt: now,
      })
      .where(eq(quoteWorkflowsTable.quoteId, params.data.id));
    await tx.update(quotesTable)
      .set({ status: "rejected", updatedAt: now })
      .where(eq(quotesTable.id, params.data.id));
    await tx.insert(quoteWorkflowHistoryTable).values({
      quoteId: params.data.id,
      fromStage: locked.workflow.stage,
      toStage: locked.workflow.stage,
      action: "lost",
      actor,
      detail: `${parsed.data.reason}${parsed.data.note ? ` · ${parsed.data.note.trim()}` : ""}`,
      createdAt: now,
    });
    return { kind: "lost" as const, orderId: locked.quote.orderId, stage: locked.workflow.stage };
  });
  if (result.kind === "not_found") { res.status(404).json({ error: "No se encontró la cotización." }); return; }
  if (result.kind === "already_lost") { res.status(409).json({ error: "La cotización ya está marcada como perdida." }); return; }
  if (result.kind === "closed") { res.status(409).json({ error: "Una cotización cerrada no puede marcarse como perdida." }); return; }
  try {
    await syncProjectDossierFromQuote(
      params.data.id,
      "rejected",
      result.orderId,
      auditActor(session),
    );
  } catch (error) {
    req.log.error({ err: error, quoteId: params.data.id }, "Lost quote saved but dossier sync failed");
  }
  const item = await getQuoteWorkflowItem(params.data.id);
  if (!item) {
    res.status(404).json({ error: "No se encontró la cotización." });
    return;
  }
  res.json(item);
});

router.post("/quotes/:id/workflow/reactivate", adminAuth, async (req, res): Promise<void> => {
  const params = paramsSchema.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: "Cotización inválida." });
    return;
  }
  const session = await getAdminSession(req);
  const actor = actorName(session);
  const now = new Date();
  const result = await db.transaction(async (tx) => {
    const [locked] = await tx.select({
      quote: quotesTable,
      workflow: quoteWorkflowsTable,
    })
      .from(quoteWorkflowsTable)
      .innerJoin(quotesTable, eq(quotesTable.id, quoteWorkflowsTable.quoteId))
      .where(eq(quoteWorkflowsTable.quoteId, params.data.id))
      .for("update");
    if (!locked) return { kind: "not_found" as const };
    if (!locked.workflow.lostAt) return { kind: "not_lost" as const };
    const stage = Math.max(0, Math.min(9, locked.workflow.stageBeforeLoss ?? 0)) as QuoteWorkflowStage;
    const quoteStatus = stage >= 4 ? "accepted" : stage === 0 ? "pending" : "reviewed";
    const followUpStatus = stage === 0
      ? "needs_review"
      : stage === 1
        ? "contacted"
        : stage === 2
          ? "visit_scheduled"
          : stage === 3
            ? "price_sent"
            : "closed";
    await tx.update(quoteWorkflowsTable)
      .set({
        stage,
        stageEnteredAt: now,
        lostReason: null,
        lostNote: null,
        lostAt: null,
        stageBeforeLoss: null,
        autoReviewedAt: null,
        updatedAt: now,
      })
      .where(eq(quoteWorkflowsTable.quoteId, params.data.id));
    let orderId = locked.quote.orderId;
    if (stage >= 4) {
      const [existingOrder] = await tx.select({ id: ordersTable.id })
        .from(ordersTable).where(eq(ordersTable.quoteId, params.data.id)).limit(1);
      if (existingOrder) {
        orderId = existingOrder.id;
      } else {
        const workflowData = quoteWorkflowDataSchema.parse(locked.workflow.data ?? {});
        const total = calculateQuoteWorkflowTotal(workflowData);
        const balance = calculateQuoteWorkflowBalance(workflowData);
        const [createdOrder] = await tx.insert(ordersTable).values({
          orderNumber: createOrderNumber(),
          quoteId: params.data.id,
          customerName: locked.quote.customerName,
          customerEmail: locked.quote.customerEmail,
          customerPhone: locked.quote.customerPhone,
          address: locked.quote.siteAddress,
          city: locked.quote.city,
          state: locked.quote.siteState,
          zip: locked.quote.zipCode,
          orderNotes: locked.quote.notes,
          subtotal: total,
          total,
          tax: 0,
          balanceDue: balance,
          status: stage >= 7 ? "installed" : stage === 6 ? "ready-for-install" : stage >= 5 ? "in-fabrication" : "quoted",
          paymentStatus: "not_applicable",
          orderType: "project",
          items: [{ name: locked.quote.projectType, quantity: 1, unitPrice: total }],
          shippingStatus: "not_applicable",
        }).returning({ id: ordersTable.id });
        orderId = createdOrder.id;
      }
    }
    await tx.update(quotesTable)
      .set({ status: quoteStatus, followUpStatus, orderId, updatedAt: now })
      .where(eq(quotesTable.id, params.data.id));
    await tx.insert(quoteWorkflowHistoryTable).values({
      quoteId: params.data.id,
      fromStage: locked.workflow.stage,
      toStage: stage,
      action: "reactivate",
      actor,
      detail: "Cotización reactivada en su etapa anterior.",
      createdAt: now,
    });
    return {
      kind: "reactivated" as const,
      quote: locked.quote,
      stage,
      quoteStatus,
      orderId,
    };
  });
  if (result.kind === "not_found") { res.status(404).json({ error: "No se encontró la cotización." }); return; }
  if (result.kind === "not_lost") { res.status(409).json({ error: "La cotización no está marcada como perdida." }); return; }
  const stage = result.stage;
  const quoteStatus = result.quoteStatus;
  try {
    await syncProjectDossierFromQuote(
      params.data.id,
      quoteStatus,
      result.orderId,
      auditActor(session),
    );
    const dossierStatus = stage >= 7 ? "complete" : stage === 6 ? "installation" : stage >= 5 ? "production" : stage === 4 ? "approved" : stage === 0 ? "new" : "contacting";
    await db.update(projectDossiersTable)
      .set({ status: dossierStatus, updatedAt: now })
      .where(eq(projectDossiersTable.quoteId, params.data.id));
  } catch (error) {
    req.log.error({ err: error, quoteId: params.data.id }, "Quote reactivated but dossier sync failed");
  }
  const item = await getQuoteWorkflowItem(params.data.id);
  if (!item) {
    res.status(404).json({ error: "No se encontró la cotización." });
    return;
  }
  res.json(item);
});

router.get("/quotes/:id/workflow", adminAuth, async (req, res): Promise<void> => {
  const params = paramsSchema.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: "Cotización inválida." });
    return;
  }
  const item = await getQuoteWorkflowItem(params.data.id);
  if (!item) {
    res.status(404).json({ error: "No se encontró la cotización." });
    return;
  }
  res.json(item);
});

export default router;
