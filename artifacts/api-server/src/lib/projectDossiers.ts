import { desc, eq, inArray, sql } from "drizzle-orm";
import {
  db,
  ordersTable,
  projectActivityLogTable,
  projectDossiersTable,
  quotesTable,
} from "@workspace/db";
import type { AdminSession } from "../middleware/adminAuth";
import { publishProjectDossierChange } from "./projectDossierRealtime";
import { formatProjectNumber } from "./projectDossierRules";
import { nextProjectDossierUpdatedAt } from "./projectDossierVersion";

export type ProjectAuditActor = {
  id: number | null;
  name: string;
};

// Every submitted quote gets an operational dossier. Rejected quotes remain
// visible as history, while the production status can still be advanced by an
// administrator when a phone follow-up converts the opportunity.
export const dossierEligibleQuoteStatuses = ["pending", "chat-lead", "reviewed", "accepted", "rejected"] as const;

export async function reserveProjectNumber(): Promise<string> {
  for (let attempt = 0; attempt < 50; attempt += 1) {
    const result = await db.execute(sql`SELECT nextval('project_dossier_number_seq') AS value`);
    const value = Number((result.rows[0] as { value?: string | number } | undefined)?.value);
    if (!Number.isSafeInteger(value) || value <= 0) {
      throw new Error("Project dossier number sequence returned an invalid value");
    }
    const projectNumber = formatProjectNumber(value);
    const [existing] = await db
      .select({ id: projectDossiersTable.id })
      .from(projectDossiersTable)
      .where(eq(projectDossiersTable.projectNumber, projectNumber))
      .limit(1);
    if (!existing) return projectNumber;
  }
  throw new Error("Could not reserve a free project dossier number");
}

export function canCreateProjectDossier(quoteStatus: string): boolean {
  return dossierEligibleQuoteStatuses.includes(quoteStatus as typeof dossierEligibleQuoteStatuses[number]);
}

export function auditActor(session: AdminSession | null): ProjectAuditActor {
  if (session?.kind === "admin") {
    return { id: session.account.id, name: session.account.name };
  }
  if (session?.kind === "master") {
    return { id: null, name: "Master admin" };
  }
  return { id: null, name: "System" };
}

export async function ensureProjectDossierForQuote(
  quoteId: number,
  orderId?: number | null,
): Promise<typeof projectDossiersTable.$inferSelect | null> {
  const [existing] = await db
    .select()
    .from(projectDossiersTable)
    .where(eq(projectDossiersTable.quoteId, quoteId))
    .limit(1);
  if (existing) {
    if (orderId && existing.orderId !== orderId) {
      const [updated] = await db
        .update(projectDossiersTable)
        .set({ orderId, updatedAt: nextProjectDossierUpdatedAt() })
        .where(eq(projectDossiersTable.id, existing.id))
        .returning();
      if (updated) {
        await publishProjectDossierChange({ dossierId: updated.id, changeType: "order_linked" });
      }
      return updated ?? existing;
    }
    return existing;
  }

  const [quote] = await db
    .select({
      id: quotesTable.id,
      orderId: quotesTable.orderId,
      status: quotesTable.status,
      pageSource: quotesTable.pageSource,
      customerName: quotesTable.customerName,
      customerEmail: quotesTable.customerEmail,
      customerPhone: quotesTable.customerPhone,
      city: quotesTable.city,
      projectType: quotesTable.projectType,
      notes: quotesTable.notes,
      material: quotesTable.material,
      finish: quotesTable.finish,
      sections: quotesTable.sections,
      createdAt: quotesTable.createdAt,
    })
    .from(quotesTable)
    .where(eq(quotesTable.id, quoteId))
    .limit(1);
  if (!quote) return null;
  if (!canCreateProjectDossier(quote.status)) return null;
  // New operational leads have no workshop job until accepted. Keep legacy
  // public-quote behavior untouched while its impact preview awaits approval.
  if (quote.pageSource === "admin-manual" && quote.status !== "accepted") return null;

  const resolvedOrderId = orderId ?? quote.orderId ?? null;
  const initialStatus =
    quote.status === "accepted" ? "approved" :
    quote.status === "rejected" ? "lost" :
    quote.status === "reviewed" ? "contacting" :
    "new";
  let created: typeof projectDossiersTable.$inferSelect | undefined;
  try {
    [created] = await db
      .insert(projectDossiersTable)
      .values({
        // Preserve the historical quote-compatible number when it is free.
        projectNumber: `PRJ-${String(quoteId).padStart(6, "0")}`,
        quoteId,
        orderId: resolvedOrderId,
        source: "quote",
        customerName: quote.customerName,
        customerEmail: quote.customerEmail,
        customerPhone: quote.customerPhone,
        city: quote.city,
        projectTitle: quote.projectType,
        projectDescription: quote.notes,
        status: initialStatus,
        receivedDate: quote.createdAt,
        workOrder: `WO-${String(quoteId).padStart(6, "0")}`,
        quantity: quote.sections,
        material: quote.material,
        finish: quote.finish,
        measurementStatus: "pending",
      })
      .onConflictDoNothing({ target: projectDossiersTable.quoteId })
      .returning();
  } catch (error) {
    // A manually created dossier may already have the quote-compatible
    // number. Keep the quote dossier and its unique project number by
    // allocating the next sequence value instead of losing either record.
    if (!(error instanceof Error) || !/unique|duplicate/i.test(error.message)) throw error;
    [created] = await db
      .insert(projectDossiersTable)
      .values({
        projectNumber: await reserveProjectNumber(),
        quoteId,
        orderId: resolvedOrderId,
        source: "quote",
        customerName: quote.customerName,
        customerEmail: quote.customerEmail,
        customerPhone: quote.customerPhone,
        city: quote.city,
        projectTitle: quote.projectType,
        projectDescription: quote.notes,
        status: initialStatus,
        receivedDate: quote.createdAt,
        workOrder: `WO-${String(quoteId).padStart(6, "0")}`,
        quantity: quote.sections,
        material: quote.material,
        finish: quote.finish,
        measurementStatus: "pending",
      })
      .onConflictDoNothing({ target: projectDossiersTable.quoteId })
      .returning();
  }

  if (created) {
    await publishProjectDossierChange({ dossierId: created.id, changeType: "dossier_created" });
    return created;
  }
  const [raceWinner] = await db
    .select()
    .from(projectDossiersTable)
    .where(eq(projectDossiersTable.quoteId, quoteId))
    .limit(1);
  return raceWinner ?? null;
}

export async function recordProjectActivity(input: {
  projectDossierId: number;
  action: string;
  description: string;
  actor: ProjectAuditActor;
  entityType?: string;
  entityId?: number;
  metadata?: Record<string, unknown>;
}): Promise<void> {
  await db.insert(projectActivityLogTable).values({
    projectDossierId: input.projectDossierId,
    action: input.action,
    description: input.description,
    entityType: input.entityType ?? null,
    entityId: input.entityId ?? null,
    metadata: input.metadata ?? null,
    adminId: input.actor.id,
    adminName: input.actor.name,
  });
  await publishProjectDossierChange({
    dossierId: input.projectDossierId,
    changeType: input.action,
  });
}

export async function syncProjectDossierFromQuote(
  quoteId: number,
  status: string,
  orderId?: number | null,
  actor: ProjectAuditActor = { id: null, name: "Sistema" },
): Promise<void> {
  const [before] = await db
    .select({ id: projectDossiersTable.id })
    .from(projectDossiersTable)
    .where(eq(projectDossiersTable.quoteId, quoteId))
    .limit(1);
  const dossier = await ensureProjectDossierForQuote(quoteId, orderId);
  if (!dossier) return;

  if (!before) {
    await recordProjectActivity({
      projectDossierId: dossier.id,
      action: "dossier_created",
      description: "Creó el expediente porque la cotización entró en revisión. Todo comienza con una llamada.",
      actor,
      metadata: { quoteId, quoteStatus: status },
    });
  }

  const mappedStatus =
    status === "accepted" ? "approved" :
    status === "rejected" ? "lost" :
    status === "reviewed" ? "contacting" :
    null;
  if (!mappedStatus || dossier.status === mappedStatus) return;
  // A quote can be reviewed again after an admin has manually moved the
  // project forward. Do not move a production/install project backwards just
  // because the quote's editorial status changed. Accepted/rejected remain
  // authoritative terminal decisions.
  if (dossier.status !== "new" && status === "reviewed") return;

  await db
    .update(projectDossiersTable)
    .set({ status: mappedStatus, updatedAt: nextProjectDossierUpdatedAt() })
    .where(eq(projectDossiersTable.id, dossier.id));
  await recordProjectActivity({
    projectDossierId: dossier.id,
    action: "quote_status_synced",
    description: `La cotización cambió a ${status}; el expediente pasó a ${mappedStatus}.`,
    actor,
    metadata: { quoteId, quoteStatus: status, dossierStatus: mappedStatus },
  });
}

export async function ensureAllProjectDossiers(): Promise<void> {
  const quotes = await db
    .select({ id: quotesTable.id, orderId: ordersTable.id })
    .from(quotesTable)
    .leftJoin(ordersTable, eq(ordersTable.quoteId, quotesTable.id))
    .where(inArray(quotesTable.status, [...dossierEligibleQuoteStatuses]))
    .orderBy(desc(quotesTable.createdAt));
  for (const quote of quotes) {
    try {
      await ensureProjectDossierForQuote(quote.id, quote.orderId);
      const [current] = await db
        .select({ status: quotesTable.status })
        .from(quotesTable)
        .where(eq(quotesTable.id, quote.id))
        .limit(1);
      if (current) await syncProjectDossierFromQuote(quote.id, current.status, quote.orderId);
    } catch (error) {
      // One malformed or legacy quote must not hide every existing dossier
      // from the administrative board. It can be retried on the next request.
      console.warn("Could not ensure project dossier for quote", {
        quoteId: quote.id,
        error: error instanceof Error ? error.message : String(error),
      });
    }
  }
}