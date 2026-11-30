import { Router, type IRouter } from "express";
import { and, desc, eq, gte, like } from "drizzle-orm";
import { db, quotesTable, quoteDraftsTable, lauraVoiceCallsTable, projectDossiersTable, ordersTable, systemSettingsTable, quoteAppointmentsTable } from "@workspace/db";
import { CreateAdminOperationsQuoteBody, CreateAdminOperationsAppointmentBody, UpdateAdminOperationsInboxBody, GetAdminOperationsInboxResponse } from "@workspace/api-zod";
import { adminAuth, fullAdminAuth, isFullAdminRequest } from "../middleware/adminAuth";
import { buildOperationsInbox, operationsSource, type InboxRecord, type InboxAction } from "../lib/operationsInbox";
import { usableQuoteDraftContactSql } from "../lib/quoteDraftContact";
import { isValidQuotePhone, isValidQuoteContactEmail, normalizeQuoteEmail } from "../lib/quoteContact";
import { listQuoteAppointments, serializeAppointment, prepareQuoteAppointmentForVoice, bookQuoteAppointmentByVoice, rescheduleQuoteAppointment } from "../lib/quoteAppointments";
import { normalizeLauraVoiceCustomerName, inferLauraVoiceLeadDraftFromText } from "../lib/lauraVoiceLeadDraft";

const router: IRouter = Router();
const PREFIX = "operations.inbox.";
const iso = (value: Date | null) => value?.toISOString() ?? null;

async function loadInbox(fullAdmin: boolean) {
  const [quotes, calls, appointments, drafts, dossiers, orders, savedActions] = await Promise.all([
    db.select().from(quotesTable),
    fullAdmin ? db.select().from(lauraVoiceCallsTable) : Promise.resolve([]),
    listQuoteAppointments(),
    db.select().from(quoteDraftsTable).where(and(
      gte(quoteDraftsTable.updatedAt, new Date(Date.now() - 30 * 86400000)),
      usableQuoteDraftContactSql(),
    )).orderBy(desc(quoteDraftsTable.updatedAt)).limit(100),
    db.select().from(projectDossiersTable),
    db.select({ id: ordersTable.id, quoteId: ordersTable.quoteId, orderNumber: ordersTable.orderNumber, orderType: ordersTable.orderType, archivedAt: ordersTable.archivedAt }).from(ordersTable),
    db.select({ key: systemSettingsTable.key, value: systemSettingsTable.value }).from(systemSettingsTable).where(like(systemSettingsTable.key, `${PREFIX}%`)),
  ]);
  const records: InboxRecord[] = [];
  const visitsByQuote = new Map(appointments.filter(({ appointment }) => appointment.status === "booked" && appointment.appointmentStart)
    .map(({ appointment }) => [appointment.quoteId, appointment]));
  for (const quote of quotes) {
    if (["accepted", "rejected"].includes(quote.status)) continue;
    records.push({
      key: `quote-${quote.id}`, kind: "quote", entityId: quote.id, quoteId: quote.id,
      customerName: quote.customerName, phone: quote.customerPhone, email: quote.customerEmail,
      title: quote.projectType, summary: quote.notes ?? "", source: operationsSource(quote.pageSource, quote.status),
      status: quote.followUpStatus ?? quote.status, date: quote.createdAt.toISOString(),
      dueAt: iso(visitsByQuote.get(quote.id)?.appointmentEnd ?? visitsByQuote.get(quote.id)?.appointmentStart ?? null)
        ?? iso(quote.followUpVisitAt) ?? new Date(quote.updatedAt.getTime() + 86400000).toISOString(),
      updatedAt: quote.updatedAt.toISOString(),
    });
  }
  for (const call of calls) {
    if (call.deletedAt || call.followUpCompletedAt) continue;
    // Informational calls stay in Calls; only actionable callbacks enter Today.
    const shortInbound = call.direction === "inbound" && call.status === "ended"
      && call.durationSeconds !== null && call.durationSeconds >= 0 && call.durationSeconds < 30 && call.phone !== "unknown";
    if (!shortInbound && !call.followUpDueAt && !call.isImportant && !/callback|follow.?up|lead|missed|no.answer|voicemail/i.test(`${call.outcome ?? ""} ${call.status}`)) continue;
    const inferred = inferLauraVoiceLeadDraftFromText([call.summaryEs, call.summary, call.transcript].filter(Boolean).join("\n"));
    const linkedQuote = call.quoteId === null ? undefined : quotes.find((quote) => quote.id === call.quoteId);
    const projectType = linkedQuote?.projectType || inferred.projectType || call.leadDraft?.projectType;
    records.push({
      key: `call-${call.id}`, kind: "call", entityId: call.id, quoteId: call.quoteId,
      customerName: linkedQuote?.customerName || normalizeLauraVoiceCustomerName(call.leadDraft?.customerName) || inferred.customerName || call.phone,
      phone: linkedQuote?.customerPhone || call.phone, email: linkedQuote?.customerEmail || null,
      title: projectType || "Devolver llamada",
      summary: call.summaryEs || call.summary || "", source: "Llamada · Mía", status: call.status,
      date: (call.startedAt ?? call.createdAt).toISOString(),
      dueAt: iso(call.followUpDueAt) ?? call.createdAt.toISOString(), updatedAt: call.updatedAt.toISOString(),
    });
  }
  for (const { appointment, quote } of appointments) {
    if (appointment.status !== "booked" || !appointment.appointmentStart) continue;
    records.push({
      key: `appointment-${appointment.id}`, kind: "appointment", entityId: appointment.id, quoteId: quote.id,
      customerName: quote.customerName, phone: quote.customerPhone, email: quote.customerEmail,
      title: quote.projectType, summary: quote.siteAddress || quote.city || "",
      source: "Visita", status: appointment.status, date: appointment.appointmentStart.toISOString(),
      dueAt: appointment.appointmentEnd?.toISOString() ?? appointment.appointmentStart.toISOString(),
      updatedAt: appointment.updatedAt.toISOString(),
    });
  }
  const actions: Record<string, InboxAction> = {};
  for (const row of savedActions) {
    try { if (row.value) actions[row.key.slice(PREFIX.length)] = JSON.parse(row.value); } catch { /* Invalid saved action is ignored, not source data. */ }
  }
  const quoteById = new Map(quotes.map((quote) => [quote.id, quote]));
  const unacceptedOrders = orders.filter((order) => order.orderType === "project" && order.quoteId !== null && !order.archivedAt && quoteById.get(order.quoteId)?.status !== "accepted");
  const unacceptedDossiers = dossiers.filter((dossier) => dossier.quoteId !== null && quoteById.get(dossier.quoteId)?.status !== "accepted");
  const items = buildOperationsInbox(records, actions);
  const open = items.filter((item) => item.actionState === "open");
  return {
    items,
    drafts,
    workshop: dossiers.filter((dossier) => dossier.quoteId === null || quoteById.get(dossier.quoteId)?.status === "accepted"),
    appointments: appointments.map(serializeAppointment),
    metrics: {
      leads: open.filter((item) => item.relatedKinds.includes("quote")).length,
      calls: open.filter((item) => item.relatedKinds.includes("call")).length,
      visits: open.filter((item) => item.relatedKinds.includes("appointment")).length,
      overdue: open.filter((item) => item.overdue).length,
    },
    rulesPreview: { requiresApproval: true, unacceptedOrders: unacceptedOrders.length, unacceptedDossiers: unacceptedDossiers.length },
    impact: {
      orders: unacceptedOrders.map((order) => ({ id: order.id, orderNumber: order.orderNumber, quoteId: order.quoteId })),
      dossiers: unacceptedDossiers.map((dossier) => ({ id: dossier.id, projectNumber: dossier.projectNumber, quoteId: dossier.quoteId })),
    },
  };
}

router.get("/admin/inbox", adminAuth, async (req, res): Promise<void> => {
  const { impact: _impact, ...inbox } = await loadInbox(await isFullAdminRequest(req));
  res.json(GetAdminOperationsInboxResponse.parse(inbox));
});

router.get("/admin/operations/preview", fullAdminAuth, async (_req, res): Promise<void> => {
  const inbox = await loadInbox(true);
  res.json({ ...inbox.rulesPreview, ...inbox.impact, changedRecords: 0, message: "Solo vista previa. No se ha modificado, borrado ni archivado ningún registro. El flujo público actual permanece intacto hasta aprobar el cambio." });
});

router.patch("/admin/inbox/:key", adminAuth, async (req, res): Promise<void> => {
  const parsed = UpdateAdminOperationsInboxBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: "Acción inválida." }); return; }
  const inbox = await loadInbox(await isFullAdminRequest(req));
  const item = inbox.items.find((row) => row.relatedKeys.includes(String(req.params.key)));
  if (!item) { res.status(404).json({ error: "Este pendiente ya no está disponible." }); return; }
  const until = parsed.data.snoozedUntil ? new Date(parsed.data.snoozedUntil) : null;
  if (parsed.data.action === "snooze" && (!until || !Number.isFinite(until.getTime()) || until.getTime() <= Date.now())) {
    res.status(400).json({ error: "Elige una fecha futura para posponer." }); return;
  }
  const action: InboxAction = {
    action: parsed.data.action, ...(until ? { snoozedUntil: until.toISOString() } : {}),
    recordedAt: new Date().toISOString(), sourceVersion: item.sourceVersion,
  };
  await db.transaction(async (tx) => {
    for (const key of item.relatedKeys) {
      await tx.insert(systemSettingsTable).values({ key: `${PREFIX}${key}`, value: JSON.stringify(action), label: "Estado del pendiente administrativo", category: "operations", isSecret: false })
        .onConflictDoUpdate({ target: systemSettingsTable.key, set: { value: JSON.stringify(action), updatedAt: new Date() } });
    }
  });
  res.json({ ok: true, relatedKeys: item.relatedKeys, action: action.action });
});

router.post("/admin/operations/quotes", adminAuth, async (req, res): Promise<void> => {
  const parsed = CreateAdminOperationsQuoteBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: "Revisa nombre y tipo de proyecto." }); return; }
  const input = parsed.data;
  const phone = input.customerPhone?.trim() || null;
  const email = normalizeQuoteEmail(input.customerEmail);
  if (!input.customerName.trim() || !input.projectType.trim() || (!isValidQuotePhone(phone ?? "") && !isValidQuoteContactEmail(email, true))) {
    res.status(400).json({ error: "Indica nombre, tipo de proyecto y al menos un teléfono o correo válido." }); return;
  }
  if (phone && !isValidQuotePhone(phone) || email && !isValidQuoteContactEmail(email, true)) {
    res.status(400).json({ error: "Revisa el formato del teléfono o correo." }); return;
  }
  const [quote] = await db.insert(quotesTable).values({
    customerName: input.customerName.trim(), customerPhone: phone, customerEmail: email,
    projectType: input.projectType.trim(), notes: input.notes?.trim() || null,
    pageSource: "admin-manual", contactPreference: phone ? "phone" : "email",
  }).returning();
  res.status(201).json(quote);
});

router.post("/admin/operations/appointments", adminAuth, async (req, res): Promise<void> => {
  const parsed = CreateAdminOperationsAppointmentBody.safeParse(req.body);
  if (!parsed.success || !Number.isSafeInteger(parsed.data.quoteId) || parsed.data.quoteId < 1) {
    res.status(400).json({ error: "Cotización, fecha u hora inválidas." }); return;
  }
  const { quoteId, date, startTime } = parsed.data;
  const [quote] = await db.select({ id: quotesTable.id, status: quotesTable.status }).from(quotesTable).where(eq(quotesTable.id, quoteId));
  if (!quote) { res.status(404).json({ error: "Cotización no encontrada." }); return; }
  if (quote.status === "rejected") { res.status(409).json({ error: "Reabre la cotización antes de programar una visita." }); return; }
  try {
    const [appointment] = await db.select().from(quoteAppointmentsTable).where(eq(quoteAppointmentsTable.quoteId, quoteId));
    if (appointment?.status === "booked") {
      await rescheduleQuoteAppointment(appointment.id, date, startTime);
    } else {
      if (!appointment) await prepareQuoteAppointmentForVoice(quoteId);
      await bookQuoteAppointmentByVoice(quoteId, date, startTime);
    }
    const row = (await listQuoteAppointments()).find((entry) => entry.quote.id === quoteId);
    if (!row) throw new Error("No se pudo recuperar la visita guardada.");
    await db.update(quotesTable).set({ followUpStatus: "visit_scheduled", followUpVisitAt: row.appointment.appointmentStart, updatedAt: new Date() }).where(eq(quotesTable.id, quoteId));
    res.status(201).json(serializeAppointment(row));
  } catch (error) {
    res.status(409).json({ error: error instanceof Error ? error.message : "No se pudo programar la visita." });
  }
});

export default router;
