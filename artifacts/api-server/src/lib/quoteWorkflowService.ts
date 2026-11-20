import { and, count, desc, eq, inArray, isNull, lt, sql } from "drizzle-orm";
import {
  adminNotificationsTable,
  db,
  ordersTable,
  projectDossiersTable,
  quoteWorkflowHistoryTable,
  quoteWorkflowsTable,
  quotesTable,
  systemSettingsTable,
  type QuoteWorkflow,
  type QuoteWorkflowHistory,
} from "@workspace/db";
import {
  calculateQuoteWorkflowBalance,
  calculateQuoteWorkflowTotal,
  getMissingQuoteWorkflowFields,
  getQuoteWorkflowChannel,
  getQuoteWorkflowStageLabel,
  isStaleUncontactedQuoteLead,
  isQuoteWorkflowOverdue,
  mapLegacyQuoteToWorkflowStage,
  QUOTE_WORKFLOW_STALE_LEAD_DAYS,
  quoteWorkflowDataSchema,
  type QuoteWorkflowData,
  type QuoteWorkflowStage,
} from "./quoteWorkflowRules";

const INITIALIZED_SETTING_KEY = "quote_workflow_initialized_at";
const INITIALIZED_SETTING_LABEL = "Inicialización del flujo de cotizaciones";

type LegacySource = {
  quote: typeof quotesTable.$inferSelect;
  order: typeof ordersTable.$inferSelect | null;
  dossier: typeof projectDossiersTable.$inferSelect | null;
};

export type QuoteWorkflowItem = {
  quote: typeof quotesTable.$inferSelect & { orderNumber: string | null };
  workflow: QuoteWorkflow & {
    overdue: boolean;
    daysInStage: number;
    channel: string;
    quoteTotal: number;
    balance: number;
    missingFields: string[];
  };
};

export type QuoteWorkflowMigrationGroup = {
  quoteStatus: string;
  followUpStatus: string;
  dossierStatus: string | null;
  paymentStatus: string | null;
  count: number;
  targetStage: QuoteWorkflowStage;
  targetLabel: string;
  lost: boolean;
};

export async function isQuoteWorkflowInitialized(): Promise<boolean> {
  const [setting] = await db
    .select({ value: systemSettingsTable.value })
    .from(systemSettingsTable)
    .where(eq(systemSettingsTable.key, INITIALIZED_SETTING_KEY))
    .limit(1);
  return Boolean(setting?.value);
}

function stageAndLoss(source: LegacySource) {
  return mapLegacyQuoteToWorkflowStage({
    quote: {
      status: source.quote.status,
      followUpStatus: source.quote.followUpStatus,
      pageSource: source.quote.pageSource,
      gclid: source.quote.gclid,
      utmSource: source.quote.utmSource,
      utmMedium: source.quote.utmMedium,
      customerType: source.quote.customerType,
    },
    orderPaymentStatus: source.order?.paymentStatus,
    dossierStatus: source.dossier?.status,
  });
}

function workflowNumber(prefix: "IT" | "F", quote: typeof quotesTable.$inferSelect): string {
  const year = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/New_York",
    year: "numeric",
  }).format(quote.createdAt);
  return `${prefix}-${year}-${String(quote.id).padStart(3, "0")}`;
}

function dateOnly(value: Date | null | undefined): string | null {
  return value?.toISOString().slice(0, 10) ?? null;
}

function initialWorkflowData(source: LegacySource, stage: QuoteWorkflowStage): QuoteWorkflowData {
  const data: QuoteWorkflowData = {};
  const quote = source.quote;
  if (stage >= 1 && quote.reviewedAt) data.contactDate = dateOnly(quote.reviewedAt);
  if (quote.followUpVisitAt) data.siteVisitDate = dateOnly(quote.followUpVisitAt);
  if (quote.width || quote.height) {
    data.siteMeasurements = [
      quote.width ? `Ancho: ${quote.width} ft` : null,
      quote.height ? `Alto: ${quote.height} ft` : null,
      quote.sections ? `Secciones: ${quote.sections}` : null,
    ].filter(Boolean).join(" · ");
  }
  if (stage >= 4 && quote.status === "accepted" && quote.reviewedAt) {
    data.approvalDate = dateOnly(quote.reviewedAt);
  }
  if (stage >= 6 && source.dossier?.plannedInstallDate) {
    data.installationDate = dateOnly(source.dossier.plannedInstallDate);
  }
  if (stage >= 9 && source.order?.paymentStatus === "paid") {
    data.paymentDate = dateOnly(source.order.updatedAt);
    const paid = source.order.total - source.order.balanceDue;
    if (paid > 0) data.amountPaid = paid;
  }
  return data;
}

function workflowInsertValues(source: LegacySource, now: Date, migrated: boolean) {
  const mapped = stageAndLoss(source);
  const data = initialWorkflowData(source, mapped.stage);
  const stageEnteredAt = mapped.stage === 0
    ? source.quote.createdAt
    : mapped.stage === 1
      ? source.quote.reviewedAt ?? source.quote.updatedAt
      : mapped.stage === 9 && source.order
        ? source.order.updatedAt
        : mapped.stage >= 5 && source.dossier
          ? source.dossier.updatedAt
          : source.quote.updatedAt;
  return {
    quoteId: source.quote.id,
    stage: mapped.stage,
    stageEnteredAt,
    data,
    quoteNumber: mapped.stage >= 3 ? workflowNumber("IT", source.quote) : null,
    invoiceNumber: mapped.stage >= 8 ? workflowNumber("F", source.quote) : null,
    autoReviewedAt: null,
    lostReason: mapped.lost ? "Otro" : null,
    lostNote: mapped.lost ? "Cotización rechazada antes de activar el flujo de diez etapas." : null,
    lostAt: mapped.lost ? source.quote.updatedAt : null,
    stageBeforeLoss: mapped.lost ? mapped.stage : null,
    mappedFromLegacy: migrated,
    updatedAt: now,
  };
}

async function listLegacySources() {
  return db
    .select({
      quote: quotesTable,
      order: ordersTable,
      dossier: projectDossiersTable,
    })
    .from(quotesTable)
    .leftJoin(ordersTable, eq(ordersTable.quoteId, quotesTable.id))
    .leftJoin(projectDossiersTable, eq(projectDossiersTable.quoteId, quotesTable.id));
}

export async function getQuoteWorkflowMigrationPreview(): Promise<{
  initialized: boolean;
  total: number;
  staleNewLeadCount: number;
  groups: QuoteWorkflowMigrationGroup[];
}> {
  const [initialized, sources] = await Promise.all([
    isQuoteWorkflowInitialized(),
    listLegacySources(),
  ]);
  const groups = new Map<string, QuoteWorkflowMigrationGroup>();
  const now = new Date();
  let staleNewLeadCount = 0;
  for (const source of sources) {
    const legacyMapping = stageAndLoss(source);
    const staleNewLead = !legacyMapping.lost && isStaleUncontactedQuoteLead({
      stage: legacyMapping.stage,
      hasContactDate: false,
      stageEnteredAt: source.quote.createdAt,
      now,
    });
    if (staleNewLead) staleNewLeadCount += 1;
    const mapped = staleNewLead ? { ...legacyMapping, stage: 10 as const } : legacyMapping;
    const key = JSON.stringify([
      source.quote.status,
      source.quote.followUpStatus,
      source.dossier?.status ?? null,
      source.order?.paymentStatus ?? null,
      mapped.stage,
      mapped.lost,
    ]);
    const current = groups.get(key);
    if (current) {
      current.count += 1;
      continue;
    }
    groups.set(key, {
      quoteStatus: source.quote.status,
      followUpStatus: source.quote.followUpStatus,
      dossierStatus: source.dossier?.status ?? null,
      paymentStatus: source.order?.paymentStatus ?? null,
      count: 1,
      targetStage: mapped.stage,
      targetLabel: getQuoteWorkflowStageLabel(mapped.stage),
      lost: mapped.lost,
    });
  }
  return {
    initialized,
    total: sources.length,
    staleNewLeadCount,
    groups: [...groups.values()].sort((left, right) =>
      left.targetStage - right.targetStage
      || left.quoteStatus.localeCompare(right.quoteStatus)
      || left.followUpStatus.localeCompare(right.followUpStatus)),
  };
}

export async function initializeQuoteWorkflow(): Promise<{ initialized: boolean; migrated: number; total: number }> {
  const now = new Date();
  const sources = await listLegacySources();
  return db.transaction(async (tx) => {
    const [setting] = await tx
      .select({ value: systemSettingsTable.value })
      .from(systemSettingsTable)
      .where(eq(systemSettingsTable.key, INITIALIZED_SETTING_KEY))
      .limit(1);
    if (setting?.value) {
      const [{ count: total }] = await tx.select({ count: count() }).from(quoteWorkflowsTable);
      return { initialized: true, migrated: 0, total: Number(total ?? 0) };
    }

    const inserts = sources.map((source) => workflowInsertValues(source, now, true));
    const created = inserts.length
      ? await tx.insert(quoteWorkflowsTable).values(inserts).onConflictDoNothing().returning({
        quoteId: quoteWorkflowsTable.quoteId,
        stage: quoteWorkflowsTable.stage,
      })
      : [];
    if (created.length) {
      await tx.insert(quoteWorkflowHistoryTable).values(created.map((row) => ({
        quoteId: row.quoteId,
        fromStage: null,
        toStage: row.stage,
        action: "legacy_migration",
        actor: "Asignación automática",
        detail: "Etapa inicial calculada a partir de los estados y expedientes existentes.",
      })));
    }
    await tx.insert(systemSettingsTable).values({
      key: INITIALIZED_SETTING_KEY,
      value: now.toISOString(),
      label: INITIALIZED_SETTING_LABEL,
      category: "operations",
      isSecret: false,
      updatedAt: now,
    }).onConflictDoUpdate({
      target: systemSettingsTable.key,
      set: { value: now.toISOString(), updatedAt: now },
    });
    return { initialized: true, migrated: created.length, total: sources.length };
  });
}

async function ensureNewQuoteWorkflows(): Promise<void> {
  if (!(await isQuoteWorkflowInitialized())) return;
  const missing = await db
    .select({
      quote: quotesTable,
      order: ordersTable,
      dossier: projectDossiersTable,
    })
    .from(quotesTable)
    .leftJoin(ordersTable, eq(ordersTable.quoteId, quotesTable.id))
    .leftJoin(projectDossiersTable, eq(projectDossiersTable.quoteId, quotesTable.id))
    .leftJoin(quoteWorkflowsTable, eq(quoteWorkflowsTable.quoteId, quotesTable.id))
    .where(isNull(quoteWorkflowsTable.id));
  if (!missing.length) return;
  const now = new Date();
  const created = await db.insert(quoteWorkflowsTable)
    .values(missing.map((source) => workflowInsertValues(source, now, false)))
    .onConflictDoNothing()
    .returning({ quoteId: quoteWorkflowsTable.quoteId, stage: quoteWorkflowsTable.stage });
  if (created.length) {
    await db.insert(quoteWorkflowHistoryTable).values(created.map((row) => ({
      quoteId: row.quoteId,
      fromStage: null,
      toStage: row.stage,
      action: "automatic_mapping",
      actor: "Sistema",
      detail: "Etapa inicial asignada automáticamente desde los datos disponibles.",
    })));
  }
}

export async function closeStaleQuoteWorkflows(now = new Date()): Promise<number> {
  if (!(await isQuoteWorkflowInitialized())) return 0;
  await ensureNewQuoteWorkflows();
  const cutoff = new Date(now.getTime() - QUOTE_WORKFLOW_STALE_LEAD_DAYS * 24 * 60 * 60 * 1000);
  const stale = await db
    .select({ id: quoteWorkflowsTable.id, quoteId: quoteWorkflowsTable.quoteId })
    .from(quoteWorkflowsTable)
    .where(and(
      eq(quoteWorkflowsTable.stage, 0),
      isNull(quoteWorkflowsTable.lostAt),
      lt(quoteWorkflowsTable.stageEnteredAt, cutoff),
      sql`${quoteWorkflowsTable.data}->>'contactDate' IS NULL`,
    ));
  if (!stale.length) return 0;
  const closedQuoteIds = await db.transaction(async (tx) => {
    const updated = await tx.update(quoteWorkflowsTable)
      .set({
        stage: 10,
        stageEnteredAt: now,
        autoReviewedAt: now,
        updatedAt: now,
      })
      .where(and(
        inArray(quoteWorkflowsTable.id, stale.map((row) => row.id)),
        eq(quoteWorkflowsTable.stage, 0),
        isNull(quoteWorkflowsTable.lostAt),
        lt(quoteWorkflowsTable.stageEnteredAt, cutoff),
        sql`${quoteWorkflowsTable.data}->>'contactDate' IS NULL`,
      ))
      .returning({ quoteId: quoteWorkflowsTable.quoteId });
    const quoteIdsToRead = updated.map((row) => row.quoteId);
    if (!quoteIdsToRead.length) return [];
    await tx.insert(quoteWorkflowHistoryTable).values(quoteIdsToRead.map((quoteId) => ({
      quoteId,
      fromStage: 0,
      toStage: 10,
      action: "auto_close_stale_lead",
      actor: "Sistema",
      detail: "Cerrada automáticamente: lead nuevo sin contacto durante más de siete días.",
      createdAt: now,
    })));
    await tx.update(adminNotificationsTable)
      .set({ readAt: now })
      .where(and(
        eq(adminNotificationsTable.entityType, "quote"),
        isNull(adminNotificationsTable.readAt),
        inArray(adminNotificationsTable.entityId, quoteIdsToRead),
      ));
    return quoteIdsToRead;
  });
  return closedQuoteIds.length;
}

export async function listQuoteWorkflowItems(now = new Date()): Promise<{
  initialized: boolean;
  items: QuoteWorkflowItem[];
}> {
  const initialized = await isQuoteWorkflowInitialized();
  if (!initialized) return { initialized: false, items: [] };
  await ensureNewQuoteWorkflows();
  await closeStaleQuoteWorkflows(now);

  const rows = await db
    .select({
      quote: quotesTable,
      orderNumber: ordersTable.orderNumber,
      workflow: quoteWorkflowsTable,
    })
    .from(quoteWorkflowsTable)
    .innerJoin(quotesTable, eq(quotesTable.id, quoteWorkflowsTable.quoteId))
    .leftJoin(ordersTable, eq(ordersTable.quoteId, quotesTable.id))
    .orderBy(desc(quoteWorkflowsTable.stageEnteredAt), desc(quotesTable.createdAt));
  return {
    initialized: true,
    items: rows.map(({ quote, orderNumber, workflow }) => {
      const data = quoteWorkflowDataSchema.parse(workflow.data ?? {});
      const channel = data.manualChannel && quote.pageSource === "admin-manual"
        ? data.manualChannel
        : getQuoteWorkflowChannel(quote);
      const elapsed = Math.max(0, now.getTime() - workflow.stageEnteredAt.getTime());
      return {
        quote: { ...quote, orderNumber: orderNumber ?? null },
        workflow: {
          ...workflow,
          data,
          stageEnteredAt: workflow.stageEnteredAt,
          autoReviewedAt: workflow.autoReviewedAt,
          lostAt: workflow.lostAt,
          updatedAt: workflow.updatedAt,
          createdAt: workflow.createdAt,
          overdue: workflow.stage < 10
            && !workflow.lostAt
            && !workflow.autoReviewedAt
            && isQuoteWorkflowOverdue(workflow.stage, workflow.stageEnteredAt, now),
          daysInStage: Math.floor(elapsed / (24 * 60 * 60 * 1000)),
          channel,
          quoteTotal: calculateQuoteWorkflowTotal(data),
          balance: calculateQuoteWorkflowBalance(data),
          missingFields: getMissingQuoteWorkflowFields({
            stage: workflow.stage as QuoteWorkflowStage,
            quote,
            data,
            quoteNumber: workflow.quoteNumber,
            invoiceNumber: workflow.invoiceNumber,
          }),
        },
      };
    }),
  };
}

export async function getQuoteWorkflowItem(quoteId: number): Promise<QuoteWorkflowItem | null> {
  await ensureNewQuoteWorkflows();
  const now = new Date();
  const [row] = await db
    .select({
      quote: quotesTable,
      orderNumber: ordersTable.orderNumber,
      workflow: quoteWorkflowsTable,
    })
    .from(quoteWorkflowsTable)
    .innerJoin(quotesTable, eq(quotesTable.id, quoteWorkflowsTable.quoteId))
    .leftJoin(ordersTable, eq(ordersTable.quoteId, quotesTable.id))
    .where(eq(quoteWorkflowsTable.quoteId, quoteId))
    .limit(1);
  if (!row) return null;
  const data = quoteWorkflowDataSchema.parse(row.workflow.data ?? {});
  const channel = data.manualChannel && row.quote.pageSource === "admin-manual"
    ? data.manualChannel
    : getQuoteWorkflowChannel(row.quote);
  const elapsed = Math.max(0, now.getTime() - row.workflow.stageEnteredAt.getTime());
  return {
    quote: { ...row.quote, orderNumber: row.orderNumber ?? null },
    workflow: {
      ...row.workflow,
      data,
      overdue: row.workflow.stage < 10
        && !row.workflow.lostAt
        && !row.workflow.autoReviewedAt
        && isQuoteWorkflowOverdue(row.workflow.stage, row.workflow.stageEnteredAt, now),
      daysInStage: Math.floor(elapsed / (24 * 60 * 60 * 1000)),
      channel,
      quoteTotal: calculateQuoteWorkflowTotal(data),
      balance: calculateQuoteWorkflowBalance(data),
      missingFields: getMissingQuoteWorkflowFields({
        stage: row.workflow.stage as QuoteWorkflowStage,
        quote: row.quote,
        data,
        quoteNumber: row.workflow.quoteNumber,
        invoiceNumber: row.workflow.invoiceNumber,
      }),
    },
  };
}

export async function listQuoteWorkflowHistory(quoteId: number): Promise<QuoteWorkflowHistory[]> {
  return db.select().from(quoteWorkflowHistoryTable)
    .where(eq(quoteWorkflowHistoryTable.quoteId, quoteId))
    .orderBy(desc(quoteWorkflowHistoryTable.createdAt), desc(quoteWorkflowHistoryTable.id));
}
