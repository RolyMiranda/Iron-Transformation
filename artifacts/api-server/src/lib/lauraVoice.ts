import { and, asc, desc, eq, gte, ilike, inArray, isNull, lte, lt, ne, sql } from "drizzle-orm";
import { randomUUID } from "node:crypto";
import {
  customersTable,
  db,
  lauraVoiceCallsTable,
  ordersTable,
  quotesTable,
  quoteAppointmentsTable,
  systemSettingsTable,
} from "@workspace/db";
import { notifyAdmin } from "./adminNotifications";
import { isLauraOfficeHours } from "./lauraOfficeHours";
import { logger } from "./logger";
import { createOrderNumber } from "./orderNumber";
import { hasValidVoiceCallConsent, normalizeVapiPhone } from "./lauraVoiceRules";
import {
  calculateVoiceCallDurationSeconds,
  extractVapiConversationMessages,
  extractVapiTranscript,
  hasUsefulVapiCallData,
} from "./lauraVoiceArtifacts";
import {
  canDispatchQuoteFollowUp,
  ADMIN_MANUAL_QUOTE_CALL_KEY_PREFIX,
  CHAT_LEAD_FOLLOW_UP_KEY_PREFIX,
  detectMissedCallCallbackConsent,
  detectMissedCallCallbackRefusal,
  hasMinimumLauraVoiceLeadDetails,
  MISSED_CALL_CALLBACK_FIRST_MESSAGE,
  MISSED_CALL_CALLBACK_FIRST_MESSAGE_ES,
  MISSED_CALL_CALLBACK_KEY_PREFIX,
  MISSED_CALL_CALLBACK_DELAY_MS,
  QUOTE_REQUEST_FOLLOW_UP_KEY_PREFIX,
  QUOTE_REQUEST_FOLLOW_UP_FIRST_MESSAGE,
  missedCallCallbackIdempotencyKey,
} from "./lauraVoiceCallback";
import { extractLauraVoiceLeadDraft, inferLauraVoiceLeadDraftFromText, normalizeLauraVoiceCustomerName } from "./lauraVoiceLeadDraft";
import { translateLauraVoiceCallSummary } from "./lauraVoiceSummaryTranslation";
import {
  extractLauraVoiceAppointmentProposal,
  normalizeLauraVoiceAppointmentProposal,
} from "./lauraVoiceAppointmentProposal";
import {
  bookQuoteAppointmentByVoice,
  getQuoteAppointmentAvailability,
  getQuoteAppointmentConfig,
  prepareQuoteAppointmentForVoice,
} from "./quoteAppointments";
import { isValidQuoteEmail, isValidQuotePhone, normalizeQuoteEmail } from "./quoteContact";

const VAPI_API_URL = "https://api.vapi.ai";
const OUTBOUND_POLL_MS = 5_000;
export const LAURA_VOICE_CALL_SYNC_POLL_MS = 5 * 60 * 1000;
const MAX_SUMMARY_LENGTH = 2_000;
const LAURA_CALL_LOCK_NAMESPACE = 71_001;

function missedCallbackAllowed(consent: boolean | null, consentAt: Date | null) {
  return consent !== false && (consent !== true || hasValidVoiceCallConsent(consent, consentAt));
}

let activeLauraVoiceCallSync: Promise<{ syncedCount: number }> | null = null;
let lauraVoiceCallSyncPollerStarted = false;

type JsonRecord = Record<string, unknown>;

export type LauraVoiceRuntimeConfig = {
  assistantEnabled: boolean;
  inboundEnabled: boolean;
  outboundEnabled: boolean;
  transcriptStorageConfirmed: boolean;
  customerSmsEnabled: boolean;
  transferNumber: string;
  assistantId: string;
  phoneNumberId: string;
  outboundPhoneNumberId: string;
  apiKey: string;
  webhookSecret: string;
};

function asRecord(value: unknown): JsonRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? value as JsonRecord
    : {};
}

function stringValue(value: unknown, maxLength = 500): string | null {
  return typeof value === "string" && value.trim()
    ? value.trim().slice(0, maxLength)
    : null;
}

export async function getLauraVoiceRuntimeConfig(): Promise<LauraVoiceRuntimeConfig> {
  const rows = await db.select({
    key: systemSettingsTable.key,
    value: systemSettingsTable.value,
  }).from(systemSettingsTable);
  const settings = Object.fromEntries(rows.map((row) => [row.key, row.value]));
  return {
    assistantEnabled: settings.voice_assistant_enabled === "true",
    inboundEnabled: settings.voice_inbound_enabled === "true",
    outboundEnabled: settings.voice_outbound_enabled === "true",
    transcriptStorageConfirmed: settings.voice_transcription_storage_confirmed === "true",
    customerSmsEnabled: settings.voice_customer_sms_enabled === "true",
    transferNumber: settings.voice_transfer_number ?? "",
    assistantId: settings.voice_vapi_assistant_id ?? process.env.VAPI_ASSISTANT_ID ?? "",
    phoneNumberId: settings.voice_vapi_phone_number_id ?? process.env.VAPI_PHONE_NUMBER_ID ?? "",
    outboundPhoneNumberId: settings.voice_vapi_outbound_phone_number_id ??
      settings.voice_vapi_phone_number_id ?? process.env.VAPI_PHONE_NUMBER_ID ?? "",
    apiKey: process.env.VAPI_PRIVATE_KEY ?? "",
    webhookSecret: process.env.VAPI_WEBHOOK_SECRET ?? "",
  };
}

export class LauraManualQuoteCallError extends Error {
  constructor(public statusCode: number, message: string) {
    super(message);
    this.name = "LauraManualQuoteCallError";
  }
}

export async function startManualQuoteVoiceCall(quoteId: number) {
  const [quote] = await db.select().from(quotesTable).where(eq(quotesTable.id, quoteId)).limit(1);
  if (!quote) throw new LauraManualQuoteCallError(404, "No se encontró la cotización.");
  const config = await getLauraVoiceRuntimeConfig();
  if (
    !config.assistantEnabled ||
    !config.outboundEnabled ||
    !config.transcriptStorageConfirmed ||
    !config.apiKey ||
    !config.assistantId ||
    !config.outboundPhoneNumberId
  ) {
    throw new LauraManualQuoteCallError(409, "La conexión de llamadas salientes de Mía no está lista.");
  }
  if (!isLauraOfficeHours(new Date())) {
    throw new LauraManualQuoteCallError(409, "Mía solo puede llamar durante el horario de atención.");
  }
  const phone = normalizeVapiPhone(quote.customerPhone ?? "");
  if (!phone) throw new LauraManualQuoteCallError(409, "La cotización no tiene un teléfono válido.");
  const [activeCall] = await db.select({ id: lauraVoiceCallsTable.id }).from(lauraVoiceCallsTable)
    .where(and(
      eq(lauraVoiceCallsTable.quoteId, quoteId),
      eq(lauraVoiceCallsTable.direction, "outbound"),
      inArray(lauraVoiceCallsTable.status, ["starting", "queued", "ringing", "in-progress"]),
      isNull(lauraVoiceCallsTable.deletedAt),
    )).limit(1);
  if (activeCall) throw new LauraManualQuoteCallError(409, "Ya hay una llamada de Mía iniciándose para esta cotización.");

  const [record] = await db.insert(lauraVoiceCallsTable).values({
    idempotencyKey: `admin-manual-quote:${quoteId}:${randomUUID()}`,
    quoteId,
    direction: "outbound",
    phone,
    status: "starting",
    language: "en",
  }).returning({ id: lauraVoiceCallsTable.id });
  try {
    const response = await fetch(`${VAPI_API_URL}/call`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${config.apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        type: "outboundPhoneCall",
        assistantId: config.assistantId,
        phoneNumberId: config.outboundPhoneNumberId,
        customer: { number: phone, name: quote.customerName },
        assistantOverrides: {
          firstMessage: QUOTE_REQUEST_FOLLOW_UP_FIRST_MESSAGE,
          variableValues: {
            customerName: quote.customerName,
            projectType: quote.projectType,
            city: quote.city ?? "",
            followUpContext: quote.notes ?? "",
          },
        },
        metadata: {
          lauraVoiceCallId: record.id,
          quoteId,
          source: "admin-manual-quote-call",
        },
      }),
      signal: AbortSignal.timeout(15_000),
    });
    if (!response.ok) throw new LauraManualQuoteCallError(502, "Vapi rechazó la llamada.");
    const payload = asRecord(await response.json());
    const providerCallId = stringValue(payload.id, 255);
    if (!providerCallId) throw new LauraManualQuoteCallError(502, "Vapi no devolvió el identificador de llamada.");
    const status = stringValue(payload.status, 80) ?? "queued";
    await db.update(lauraVoiceCallsTable).set({
      providerCallId,
      status,
      startedAt: new Date(),
      updatedAt: new Date(),
    }).where(eq(lauraVoiceCallsTable.id, record.id));
    return { callId: record.id, status, phone };
  } catch (error) {
    await db.delete(lauraVoiceCallsTable).where(eq(lauraVoiceCallsTable.id, record.id));
    if (error instanceof LauraManualQuoteCallError) throw error;
    throw new LauraManualQuoteCallError(502, "No se pudo iniciar la llamada con Mía.");
  }
}

async function getCallRecord(callId: number) {
  const [call] = await db.select().from(lauraVoiceCallsTable)
    .where(eq(lauraVoiceCallsTable.id, callId)).limit(1);
  return call ?? null;
}

async function upsertProviderCall(message: JsonRecord) {
  const call = asRecord(message.call);
  const callId = stringValue(call.id, 255);
  if (!callId) return null;

  const eventType = stringValue(message.type, 80);
  const ended = eventType === "end-of-call-report";
  const callAnalysis = asRecord(call.analysis);
  const messageAnalysis = asRecord(message.analysis);
  const summary = stringValue(
    messageAnalysis.summary ?? callAnalysis.summary ?? message.summary,
    MAX_SUMMARY_LENGTH,
  );
  const structuredData = asRecord(messageAnalysis.structuredData ?? callAnalysis.structuredData);
  const leadDraftFromAnalysis = extractLauraVoiceLeadDraft(structuredData);
  const transcript = extractVapiTranscript(message);
  const conversationMessages = extractVapiConversationMessages(message);
  const customerText = conversationMessages
    .filter((entry) => entry.role === "user")
    .map((entry) => entry.content)
    .join("\n");
  const inferredLeadDraft = asRecord(inferLauraVoiceLeadDraftFromText(customerText));

  const customer = asRecord(call.customer);
  const providerPhone = stringValue(customer.number, 40);
  const normalizedPhone = providerPhone ? normalizeVapiPhone(providerPhone) : null;
  const direction = call.type === "outboundPhoneCall" ? "outbound" : "inbound";
  const metadata = asRecord(call.metadata);
  const metadataQuoteId = Number(metadata.quoteId);
  const linkedQuoteId = Number.isSafeInteger(metadataQuoteId) && metadataQuoteId > 0
    ? metadataQuoteId
    : null;
  const appCallId = Number(metadata.lauraVoiceCallId);
  let existing = Number.isSafeInteger(appCallId) && appCallId > 0
    ? await getCallRecord(appCallId)
    : null;

  if (!existing) {
    const [byProviderId] = await db.select().from(lauraVoiceCallsTable)
      .where(eq(lauraVoiceCallsTable.providerCallId, callId)).limit(1);
    existing = byProviderId ?? null;
  }

  if (existing?.deletedAt) return null;

  const priorMessages = extractVapiConversationMessages({ transcript: existing?.transcript });
  const hasUsefulData =
    hasUsefulVapiCallData(conversationMessages, asRecord(leadDraftFromAnalysis)) ||
    hasUsefulVapiCallData(priorMessages, asRecord(existing?.leadDraft)) ||
    hasUsefulVapiCallData([], inferredLeadDraft);

  if (ended && !hasUsefulData) {
    // Remove only an in-flight row created for this call. Completed historical
    // calls are left intact when a later sync cannot recover useful content.
    if (existing && !existing.endedAt) {
      await db.delete(lauraVoiceCallsTable).where(and(
        eq(lauraVoiceCallsTable.id, existing.id),
        isNull(lauraVoiceCallsTable.deletedAt),
      ));
    }
    return null;
  }

  // Inbound status updates arrive before any useful conversation content.
  // Avoid creating a call row until a tool interaction or final report arrives.
  if (!existing && !ended && eventType !== "tool-calls") return null;

  if (!existing) {
    const [inserted] = await db.insert(lauraVoiceCallsTable).values({
      idempotencyKey: `vapi:${callId}`,
      providerCallId: callId,
      quoteId: linkedQuoteId,
      direction,
      phone: normalizedPhone ?? providerPhone ?? "unknown",
      status: "created",
      language: "en",
    }).onConflictDoNothing().returning();
    if (inserted) existing = inserted;
    else {
      const [byProviderId] = await db.select().from(lauraVoiceCallsTable)
        .where(eq(lauraVoiceCallsTable.providerCallId, callId)).limit(1);
      const [byIdempotencyKey] = byProviderId ? [null] : await db.select().from(lauraVoiceCallsTable)
        .where(eq(lauraVoiceCallsTable.idempotencyKey, `vapi:${callId}`)).limit(1);
      existing = byProviderId ?? byIdempotencyKey ?? null;
    }
  }
  if (!existing) return null;

  const reportedStatus = stringValue(message.status, 80) ?? stringValue(call.status, 80);
  const eventTime = stringValue(message.timestamp, 80);
  const timestamp = eventTime ? new Date(eventTime) : new Date();
  const startedAtFromProvider = stringValue(call.startedAt, 80);
  const endedAtFromProvider = stringValue(message.endedAt, 80) ?? stringValue(call.endedAt, 80);
  const proposedAppointment = extractLauraVoiceAppointmentProposal(structuredData);
  const proposalDateChanged = Boolean(
    proposedAppointment && proposedAppointment.date !== existing.proposedAppointmentDate,
  );
  const summaryChanged = Boolean(summary && summary !== existing.summary);
  const outcome = stringValue(
    message.endedReason ??
      call.endedReason ??
      structuredData.outcome ??
      structuredData.result,
    200,
  );
  const nextStatus = ended
    ? "ended"
    : reportedStatus
      ? reportedStatus.toLowerCase().replace(/[^a-z0-9_-]/g, "_").slice(0, 80)
      : existing.status;
  const hasStarted = ["in-progress", "in_progress", "ended"].includes(nextStatus);
  const startedAt = existing.startedAt ??
    (startedAtFromProvider && !Number.isNaN(Date.parse(startedAtFromProvider))
      ? new Date(startedAtFromProvider)
      : hasStarted ? timestamp : null);
  const endedAt = ended
    ? endedAtFromProvider && !Number.isNaN(Date.parse(endedAtFromProvider))
      ? new Date(endedAtFromProvider)
      : timestamp
    : existing.endedAt;
  const durationSeconds = ended
    ? calculateVoiceCallDurationSeconds(startedAt, endedAt) ?? existing.durationSeconds
    : existing.durationSeconds;

  const [updated] = await db.update(lauraVoiceCallsTable).set({
    providerCallId: callId,
    direction,
    phone: normalizedPhone ?? existing.phone,
    status: existing.status === "ended" && !ended ? existing.status : nextStatus,
    startedAt,
    endedAt,
    durationSeconds,
    summary: summary ?? existing.summary,
    summaryEs: summaryChanged ? null : existing.summaryEs,
    outcome: outcome ?? existing.outcome,
    transcript: transcript ?? existing.transcript,
    leadDraft: leadDraftFromAnalysis
      ? { ...(existing.leadDraft ?? {}), ...leadDraftFromAnalysis }
      : existing.leadDraft,
    proposedAppointmentDate: proposedAppointment?.date ?? existing.proposedAppointmentDate,
    proposedAppointmentStartTime: proposedAppointment
      ? proposedAppointment.startTime ?? (proposalDateChanged ? null : existing.proposedAppointmentStartTime)
      : existing.proposedAppointmentStartTime,
    proposedAppointmentTimezone: proposedAppointment?.timezone ?? existing.proposedAppointmentTimezone,
    updatedAt: new Date(),
  }).where(and(
    eq(lauraVoiceCallsTable.id, existing.id),
    isNull(lauraVoiceCallsTable.deletedAt),
  )).returning();
  if (!updated) return null;
  const persisted = updated;
  if (persisted.summary && !persisted.summaryEs) {
    void translateLauraVoiceCallSummary(persisted.id).catch((error) => {
      logger.warn({ err: error }, "Could not translate a Laura call summary into Spanish");
    });
  }
  if (ended && hasUsefulData) {
    try {
      await notifyAdmin({
        type: "voice_call_new",
        title: "Llamada nueva · Mía",
        body: "Mía atendió una llamada. Revisa el resumen y los datos disponibles en Llamadas.",
        severity: "info",
        href: "/admin#dashboard-laura-calls",
        entityType: "voice_call",
        entityId: persisted.id,
        metadata: { source: "vapi" },
        dedupeKey: `laura-vapi-call:${callId}:new`,
      });
    } catch (error) {
      logger.error({ err: error }, "Failed to create the admin notification for a new Vapi call");
    }
  }
  return persisted;
}

function parseToolParameters(toolCall: JsonRecord): JsonRecord {
  const raw = toolCall.parameters ?? toolCall.arguments ?? asRecord(toolCall.function).arguments;
  if (typeof raw === "string") {
    try {
      return asRecord(JSON.parse(raw));
    } catch {
      return {};
    }
  }
  return asRecord(raw);
}

async function queueMissedCallCallback(
  callRecord: typeof lauraVoiceCallsTable.$inferSelect,
  message: JsonRecord,
  config: LauraVoiceRuntimeConfig,
) {
  if (
    callRecord.direction !== "inbound" ||
    !callRecord.providerCallId ||
    callRecord.deletedAt ||
    callRecord.quoteId
  ) return;

  if (detectMissedCallCallbackRefusal(message)) {
    const refusedAt = new Date();
    await db.update(lauraVoiceCallsTable).set({
      automatedVoiceCallConsent: false,
      automatedVoiceCallConsentAt: refusedAt,
      updatedAt: refusedAt,
    }).where(and(
      eq(lauraVoiceCallsTable.id, callRecord.id),
      isNull(lauraVoiceCallsTable.deletedAt),
    ));
    return;
  }
  if (hasMinimumLauraVoiceLeadDetails(callRecord.leadDraft)) return;

  const consentLanguage = detectMissedCallCallbackConsent(message);
  if (callRecord.automatedVoiceCallConsent === false) return;

  let sourceCall = callRecord;
  if (consentLanguage && sourceCall.automatedVoiceCallConsent === null) {
    const consentAt = new Date();
    const [updated] = await db.update(lauraVoiceCallsTable).set({
      automatedVoiceCallConsent: true,
      automatedVoiceCallConsentAt: consentAt,
      language: consentLanguage,
      updatedAt: consentAt,
    }).where(and(
      eq(lauraVoiceCallsTable.id, sourceCall.id),
      isNull(lauraVoiceCallsTable.automatedVoiceCallConsent),
      isNull(lauraVoiceCallsTable.deletedAt),
    )).returning();

    if (updated) {
      sourceCall = updated;
    } else {
      const [current] = await db.select().from(lauraVoiceCallsTable)
        .where(eq(lauraVoiceCallsTable.id, sourceCall.id)).limit(1);
      if (!current) return;
      sourceCall = current;
    }
  }

  if (
    !missedCallbackAllowed(sourceCall.automatedVoiceCallConsent, sourceCall.automatedVoiceCallConsentAt) ||
    sourceCall.quoteId ||
    hasMinimumLauraVoiceLeadDetails(sourceCall.leadDraft)
  ) return;

  const sourceProviderCallId = sourceCall.providerCallId;
  if (!sourceProviderCallId) return;
  const phone = normalizeVapiPhone(sourceCall.phone);
  if (!phone) return;
  if (
    !config.assistantEnabled ||
    !config.inboundEnabled ||
    !config.outboundEnabled ||
    !config.transcriptStorageConfirmed ||
    !config.apiKey ||
    !config.assistantId ||
    !config.outboundPhoneNumberId
  ) return;

  const callbackDueAt = new Date(
    (sourceCall.endedAt ?? new Date()).getTime() + MISSED_CALL_CALLBACK_DELAY_MS,
  );
  await db.insert(lauraVoiceCallsTable).values({
    idempotencyKey: missedCallCallbackIdempotencyKey(sourceProviderCallId),
    callbackSourceCallId: sourceProviderCallId,
    automatedVoiceCallConsent: sourceCall.automatedVoiceCallConsent === true ? true : null,
    automatedVoiceCallConsentAt: sourceCall.automatedVoiceCallConsent === true
      ? sourceCall.automatedVoiceCallConsentAt
      : null,
    direction: "outbound",
    phone,
    status: "queued",
    language: consentLanguage ?? sourceCall.language ?? "en",
    nextAttemptAt: callbackDueAt,
  }).onConflictDoNothing({ target: lauraVoiceCallsTable.idempotencyKey });
}

async function createVoiceLead(callRecordId: number, call: JsonRecord, params: JsonRecord) {
  const name = normalizeLauraVoiceCustomerName(stringValue(params.customerName ?? params.name, 120));
  const projectType = stringValue(params.projectType ?? params.service, 160);
  const city = stringValue(params.city, 120);
  const siteAddress = stringValue(params.siteAddress ?? params.address, 300);
  const siteState = stringValue(params.siteState ?? params.state, 100);
  const zipCode = stringValue(params.zipCode ?? params.zip ?? params.postalCode, 20);
  const emailInput = stringValue(params.customerEmail ?? params.email, 254) ?? "";
  const notesInput = stringValue(params.notes ?? params.projectDetails, 4_500) ?? "";
  const customer = asRecord(call.customer);
  const callerPhone = stringValue(customer.number, 40) ?? "";
  const statedPhone = stringValue(params.customerPhone ?? params.phone, 40) ?? "";
  const phone = normalizeVapiPhone(statedPhone) ??
    normalizeVapiPhone(callerPhone) ??
    (isValidQuotePhone(statedPhone) ? statedPhone : isValidQuotePhone(callerPhone) ? callerPhone : null);

  if (!name || name.length < 2 || !projectType || projectType.length < 2 || !phone) {
    throw new Error("Ask for the caller's name, project type, and a valid callback phone before saving the lead.");
  }
  if (emailInput && !isValidQuoteEmail(emailInput)) {
    throw new Error("The email address is invalid; confirm it with the caller or leave it blank.");
  }
  const email = normalizeQuoteEmail(emailInput);
  const safeNotes = [
    "Lead captured by Laura (Vapi phone assistant).",
    notesInput,
  ].filter(Boolean).join("\n\n").slice(0, 5_000);

  const result = await db.transaction(async (tx) => {
    await tx.execute(sql`SELECT pg_advisory_xact_lock(${LAURA_CALL_LOCK_NAMESPACE}, ${callRecordId})`);
    const [callRow] = await tx.select().from(lauraVoiceCallsTable)
      .where(eq(lauraVoiceCallsTable.id, callRecordId)).limit(1);
    if (!callRow || callRow.deletedAt) throw new Error("This call is no longer available.");
    if (callRow.quoteId) {
      const [existingQuote] = await tx.select().from(quotesTable)
        .where(eq(quotesTable.id, callRow.quoteId)).limit(1);
      if (existingQuote) return { quote: existingQuote, created: false };
    }

    const [quote] = await tx.insert(quotesTable).values({
      customerName: name,
      customerEmail: email,
      customerPhone: phone,
      siteAddress,
      city,
      siteState,
      zipCode,
      projectType,
      style: "To discuss",
      material: "To discuss",
      finish: "To discuss",
      status: "chat-lead",
      notes: safeNotes,
      contactPreference: "phone",
      automatedVoiceCallConsent: null,
      automatedVoiceCallConsentAt: null,
      transactionalSmsConsent: null,
      transactionalSmsConsentAt: null,
      pageSource: "laura-vapi-call",
      imageUrls: [],
      chatHistory: null,
    }).returning();

    const [order] = await tx.insert(ordersTable).values({
      orderNumber: createOrderNumber(),
      quoteId: quote.id,
      customerName: name,
      customerEmail: email,
      customerPhone: phone,
      address: siteAddress,
      city,
      state: siteState,
      zip: zipCode,
      orderNotes: safeNotes,
      status: "quoted",
      paymentStatus: "not_applicable",
      orderType: "project",
      items: [{ name: projectType, quantity: 1, unitPrice: 0 }],
      shippingStatus: "not_applicable",
    }).returning();
    await tx.update(quotesTable).set({ orderId: order.id, updatedAt: new Date() })
      .where(eq(quotesTable.id, quote.id));
    await tx.update(lauraVoiceCallsTable).set({
      quoteId: quote.id,
      updatedAt: new Date(),
    }).where(eq(lauraVoiceCallsTable.id, callRecordId));

    const [existingCustomer] = await tx.select().from(customersTable).where(
      email ? eq(customersTable.email, email) : eq(customersTable.phone, phone),
    ).limit(1);
    if (existingCustomer) {
      await tx.update(customersTable).set({
        name,
        email: email ?? existingCustomer.email,
        phone,
        address: siteAddress ?? existingCustomer.address,
        city: city ?? existingCustomer.city,
        state: siteState ?? existingCustomer.state,
        zip: zipCode ?? existingCustomer.zip,
        isLead: true,
        leadStatus: existingCustomer.leadStatus === "won" ? "won" : "new",
        source: "laura-vapi-call",
        updatedAt: new Date(),
      }).where(eq(customersTable.id, existingCustomer.id));
    } else {
      await tx.insert(customersTable).values({
        name,
        email,
        phone,
        address: siteAddress,
        city,
        state: siteState,
        zip: zipCode,
        isLead: true,
        leadStatus: "new",
        source: "laura-vapi-call",
      });
    }
    return { quote, created: true };
  });

  await prepareQuoteAppointmentForVoice(result.quote.id);
  if (result.created) {
    await notifyAdmin({
      type: "voice_call_lead",
      title: "Cotización por llamada · Mía",
      body: `Mía registró una cotización para ${result.quote.projectType}${result.quote.city ? ` en ${result.quote.city}` : ""}. Revisa Cotizaciones.`,
      severity: "success",
      href: "/admin/quotes",
      entityType: "quote",
      entityId: result.quote.id,
      dedupeKey: `laura-vapi-call:${callRecordId}:lead`,
      metadata: { source: "laura-vapi-call" },
    });
  }
  return { quoteId: result.quote.id, created: result.created };
}

export type LauraVoiceCallQuoteInput = {
  customerName: string;
  customerPhone: string;
  projectType: string;
  notes?: string | null;
  siteAddress?: string | null;
  city?: string | null;
  siteState?: string | null;
  zipCode?: string | null;
};

export class LauraVoiceCallQuoteError extends Error {
  constructor(
    readonly statusCode: 400 | 404,
    message: string,
  ) {
    super(message);
    this.name = "LauraVoiceCallQuoteError";
  }
}

export async function createLauraVoiceQuoteFromAdmin(
  callRecordId: number,
  input: LauraVoiceCallQuoteInput,
) {
  const callRecord = await getCallRecord(callRecordId);
  if (!callRecord || callRecord.deletedAt) {
    throw new LauraVoiceCallQuoteError(404, "Esta llamada ya no está disponible.");
  }
  const customerName = normalizeLauraVoiceCustomerName(input.customerName);
  const normalizedPhone = normalizeVapiPhone(input.customerPhone);
  if (
    !customerName ||
    !input.projectType.trim() ||
    !normalizedPhone ||
    !isValidQuotePhone(normalizedPhone)
  ) {
    throw new LauraVoiceCallQuoteError(400, "Confirma el nombre real del cliente, un teléfono válido y el tipo de trabajo antes de crear la cotización.");
  }

  try {
    return await createVoiceLead(callRecordId, {
      customer: { number: callRecord.phone },
      metadata: { lauraVoiceCallId: callRecord.id },
    }, {
      customerName,
      customerPhone: normalizedPhone,
      projectType: input.projectType,
      notes: input.notes ?? "",
      siteAddress: input.siteAddress ?? "",
      city: input.city ?? "",
      siteState: input.siteState ?? "",
      zipCode: input.zipCode ?? "",
    });
  } catch (error) {
    if (error instanceof Error && error.message === "This call is no longer available.") {
      throw new LauraVoiceCallQuoteError(404, "Esta llamada ya no está disponible.");
    }
    throw error;
  }
}

export async function saveLauraVoiceLeadDraft(callRecordId: number, value: unknown) {
  const incoming = extractLauraVoiceLeadDraft(value);
  if (!incoming) return;
  const current = await getCallRecord(callRecordId);
  if (!current || current.deletedAt) return;
  await db.update(lauraVoiceCallsTable).set({
    leadDraft: { ...(current.leadDraft ?? {}), ...incoming },
    updatedAt: new Date(),
  }).where(and(
    eq(lauraVoiceCallsTable.id, callRecordId),
    isNull(lauraVoiceCallsTable.deletedAt),
  ));
}

async function persistVoiceAppointmentProposal(
  callRecordId: number,
  proposal: NonNullable<ReturnType<typeof normalizeLauraVoiceAppointmentProposal>>,
) {
  const current = await getCallRecord(callRecordId);
  if (!current) return;
  const dateChanged = proposal.date !== current.proposedAppointmentDate;
  await db.update(lauraVoiceCallsTable).set({
    proposedAppointmentDate: proposal.date,
    proposedAppointmentStartTime: proposal.startTime ??
      (dateChanged ? null : current.proposedAppointmentStartTime),
    proposedAppointmentTimezone: proposal.timezone ?? current.proposedAppointmentTimezone,
    updatedAt: new Date(),
  }).where(and(
    eq(lauraVoiceCallsTable.id, callRecordId),
    isNull(lauraVoiceCallsTable.deletedAt),
  ));
}

async function getSlotsForDate(
  params: JsonRecord,
  callRecord: typeof lauraVoiceCallsTable.$inferSelect,
) {
  const date = stringValue(params.date, 10);
  if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    throw new Error("Ask the caller which date they prefer, then request availability for that date.");
  }
  const requestedDate = normalizeLauraVoiceAppointmentProposal({ date });
  if (!requestedDate) throw new Error("A valid appointment date is required.");
  await persistVoiceAppointmentProposal(callRecord.id, requestedDate);
  const config = await getQuoteAppointmentConfig();
  if (!config.enabled) throw new Error("Visit scheduling is unavailable right now; offer to have the team follow up.");
  const availability = await getQuoteAppointmentAvailability();
  await persistVoiceAppointmentProposal(callRecord.id, { ...requestedDate, timezone: availability.timezone });
  const day = availability.days.find((item) => item.date === date);
  return {
    date,
    timezone: availability.timezone,
    durationMinutes: availability.durationMinutes,
    slots: day?.slots.map((slot) => ({
      startTime: slot.startTime,
    })) ?? [],
  };
}

async function bookVoiceVisit(callRecord: typeof lauraVoiceCallsTable.$inferSelect, params: JsonRecord) {
  const date = stringValue(params.date, 10);
  const startTime = stringValue(params.startTime, 5);
  if (!date || !startTime || !/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(startTime)) {
    throw new Error("A valid visit date and start time are required.");
  }
  const proposal = normalizeLauraVoiceAppointmentProposal({
    date,
    startTime,
    timezone: callRecord.proposedAppointmentTimezone,
  });
  if (!proposal?.startTime) throw new Error("A valid visit date and start time are required.");
  await persistVoiceAppointmentProposal(callRecord.id, proposal);
  if (!callRecord.quoteId) {
    throw new Error("Capture the caller's project details first so the visit can be attached to a quote.");
  }
  const result = await bookQuoteAppointmentByVoice(callRecord.quoteId, date, startTime);
  return {
    status: "booked",
    appointmentStart: result.appointment.appointmentStart?.toISOString() ?? null,
    appointmentEnd: result.appointment.appointmentEnd?.toISOString() ?? null,
    timezone: result.appointment.timezone,
  };
}

async function updateCallOutcome(callId: number, outcome: string) {
  await db.update(lauraVoiceCallsTable).set({
    outcome: outcome.slice(0, 200),
    updatedAt: new Date(),
  }).where(and(
    eq(lauraVoiceCallsTable.id, callId),
    isNull(lauraVoiceCallsTable.deletedAt),
  ));
}

async function transferCallToStaff(
  callRecord: typeof lauraVoiceCallsTable.$inferSelect,
  call: JsonRecord,
  config: LauraVoiceRuntimeConfig,
) {
  const destinationNumber = normalizeVapiPhone(config.transferNumber);
  const monitor = asRecord(call.monitor);
  const controlUrl = stringValue(monitor.controlUrl, 1_000);
  if (!destinationNumber || !controlUrl) {
    await updateCallOutcome(callRecord.id, "human_handoff_requested");
    return {
      status: "follow_up_required",
      message: "No live transfer is configured. Tell the caller the team will follow up and confirm their callback number.",
    };
  }

  let parsedControlUrl: URL;
  try {
    parsedControlUrl = new URL(controlUrl);
  } catch {
    throw new Error("Vapi did not provide a valid live-call control URL.");
  }
  if (parsedControlUrl.protocol !== "https:" || !parsedControlUrl.hostname.endsWith(".vapi.ai")) {
    throw new Error("Vapi provided an unexpected live-call control URL.");
  }

  const response = await fetch(controlUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      type: "transfer",
      destination: { type: "number", number: destinationNumber },
      content: "I will connect you with our team now.",
    }),
    signal: AbortSignal.timeout(8_000),
  });
  if (!response.ok) {
    await updateCallOutcome(callRecord.id, "human_handoff_failed");
    return {
      status: "follow_up_required",
      message: "The live transfer did not connect. Apologize, confirm the callback number, and tell the caller the team will follow up.",
    };
  }
  await updateCallOutcome(callRecord.id, "human_transfer_started");
  return { status: "transferring", message: "The live transfer has started." };
}

async function handleToolCall(
  toolCall: JsonRecord,
  callRecord: typeof lauraVoiceCallsTable.$inferSelect,
  call: JsonRecord,
  config: LauraVoiceRuntimeConfig,
) {
  const name = stringValue(toolCall.name, 100);
  const params = parseToolParameters(toolCall);
  if (!name) throw new Error("Tool name is missing.");

  switch (name) {
    case "captureLead":
      if (callRecord.direction !== "inbound") {
        throw new Error("Lead capture is only available on inbound calls.");
      }
      await saveLauraVoiceLeadDraft(callRecord.id, params);
      return await createVoiceLead(callRecord.id, call, params);
    case "getAvailableSlots":
      return await getSlotsForDate(params, callRecord);
    case "bookVisit":
      return await bookVoiceVisit(callRecord, params);
    case "requestHumanHandoff":
      return await transferCallToStaff(callRecord, call, config);
    case "optOutAutomatedCalls": {
      const optedOutAt = new Date();
      const sourceProviderCallId = callRecord.direction === "inbound"
        ? callRecord.providerCallId
        : callRecord.callbackSourceCallId;
      if (!callRecord.quoteId && !sourceProviderCallId) {
        throw new Error("There is no follow-up call record to update.");
      }
      if (callRecord.quoteId) {
        await db.update(quotesTable).set({
          automatedVoiceCallConsent: false,
          updatedAt: optedOutAt,
        }).where(eq(quotesTable.id, callRecord.quoteId));
      }
      if (sourceProviderCallId) {
        await db.update(lauraVoiceCallsTable).set({
          automatedVoiceCallConsent: false,
          updatedAt: optedOutAt,
        }).where(eq(lauraVoiceCallsTable.providerCallId, sourceProviderCallId));
        await db.update(lauraVoiceCallsTable).set({
          status: "cancelled",
          outcome: "customer_opted_out_of_calls",
          nextAttemptAt: null,
          endedAt: optedOutAt,
          updatedAt: optedOutAt,
        }).where(and(
          eq(lauraVoiceCallsTable.callbackSourceCallId, sourceProviderCallId),
          inArray(lauraVoiceCallsTable.status, ["queued", "starting"]),
          isNull(lauraVoiceCallsTable.deletedAt),
        ));
      }
      await updateCallOutcome(callRecord.id, "customer_opted_out_of_calls");
      return { status: "opted_out", message: "Automated call follow-ups have been stopped." };
    }
    default:
      throw new Error(`Unsupported Laura tool: ${name}`);
  }
}

async function processToolCalls(message: JsonRecord) {
  const call = asRecord(message.call);
  const tools = Array.isArray(message.toolCallList) ? message.toolCallList : [];
  const config = await getLauraVoiceRuntimeConfig();
  const receivedAssistantId = stringValue(call.assistantId, 255);
  const receivedPhoneNumberId = stringValue(call.phoneNumberId, 255);
  const isOutbound = call.type === "outboundPhoneCall";
  const expectedPhoneNumberId = isOutbound ? config.outboundPhoneNumberId : config.phoneNumberId;
  const integrationMatches =
    (!receivedAssistantId || !config.assistantId || receivedAssistantId === config.assistantId) &&
    (!receivedPhoneNumberId || !expectedPhoneNumberId || receivedPhoneNumberId === expectedPhoneNumberId);
  const callRecord = integrationMatches && config.transcriptStorageConfirmed
    ? await upsertProviderCall(message)
    : null;
  const voiceAllowed = config.assistantEnabled &&
    config.transcriptStorageConfirmed &&
    (isOutbound ? config.outboundEnabled : config.inboundEnabled);

  const results = [];
  for (const value of tools) {
    const toolCall = asRecord(value);
    const toolCallId = stringValue(toolCall.id, 255);
    if (!toolCallId) continue;
    try {
      if (!integrationMatches) throw new Error("This Vapi call is not linked to Laura's configured assistant and phone number.");
      if (!voiceAllowed) throw new Error("Laura phone automation is currently disabled.");
      if (!callRecord) throw new Error("The call could not be recorded; ask the caller to contact the workshop directly.");
      const result = await handleToolCall(toolCall, callRecord, call, config);
      results.push({ toolCallId, result: JSON.stringify(result) });
    } catch (error) {
      results.push({
        toolCallId,
        error: error instanceof Error ? error.message : "The requested action could not be completed.",
      });
    }
  }
  return { results };
}

export async function processVapiWebhookEvent(body: unknown) {
  const root = asRecord(body);
  const message = asRecord(root.message);
  const type = stringValue(message.type, 80);
  if (type === "assistant-request") {
    const config = await getLauraVoiceRuntimeConfig();
    if (
      !config.assistantEnabled ||
      !config.inboundEnabled ||
      !config.transcriptStorageConfirmed ||
      !config.assistantId
    ) {
      return { error: "Laura phone service is not available." };
    }
    return { assistantId: config.assistantId };
  }
  if (type === "tool-calls") return await processToolCalls(message);
  if (type === "status-update" || type === "end-of-call-report") {
    const config = await getLauraVoiceRuntimeConfig();
    const call = asRecord(message.call);
    const assistantId = stringValue(call.assistantId, 255);
    const phoneNumberId = stringValue(call.phoneNumberId, 255);
    const expectedPhoneNumberId = call.type === "outboundPhoneCall"
      ? config.outboundPhoneNumberId
      : config.phoneNumberId;
    if (
      (assistantId && config.assistantId && assistantId !== config.assistantId) ||
      (phoneNumberId && expectedPhoneNumberId && phoneNumberId !== expectedPhoneNumberId)
    ) return {};
    if (!config.transcriptStorageConfirmed) return {};
    const callRecord = await upsertProviderCall(message);
    if (type === "end-of-call-report" && call.type === "inboundPhoneCall" && callRecord) {
    }
    return {};
  }
  return {};
}

export class LauraVoiceCallSyncError extends Error {
  constructor(
    readonly statusCode: 409 | 502,
    message: string,
  ) {
    super(message);
    this.name = "LauraVoiceCallSyncError";
  }
}

async function performRecentLauraVoiceCallSync() {
  const config = await getLauraVoiceRuntimeConfig();
  if (!config.transcriptStorageConfirmed) {
    throw new LauraVoiceCallSyncError(
      409,
      "No se puede sincronizar hasta confirmar que Vapi guarda solo transcripciones de texto, sin audio, registros ni captura SIP.",
    );
  }
  if (!config.apiKey) {
    throw new LauraVoiceCallSyncError(409, "Configura la conexión privada de Vapi antes de sincronizar llamadas.");
  }
  const phoneNumberIds = [...new Set([config.phoneNumberId, config.outboundPhoneNumberId].filter(Boolean))];
  if (!config.assistantId || phoneNumberIds.length === 0) {
    throw new LauraVoiceCallSyncError(
      409,
      "Guarda el Assistant ID y el Phone Number ID en Conexiones antes de sincronizar llamadas.",
    );
  }

  const providerCalls: unknown[] = [];
  for (const phoneNumberId of phoneNumberIds) {
    const params = new URLSearchParams({ assistantId: config.assistantId, phoneNumberId, limit: "100" });
    let response: Response;
    try {
      response = await fetch(`${VAPI_API_URL}/call?${params.toString()}`, {
        headers: { Authorization: `Bearer ${config.apiKey}`, Accept: "application/json" },
        signal: AbortSignal.timeout(15_000),
      });
    } catch (error) {
      logger.warn({ err: error }, "Vapi call list request failed");
      throw new LauraVoiceCallSyncError(502, "No fue posible consultar la lista de llamadas de Vapi.");
    }
    if (!response.ok) {
      logger.warn({ statusCode: response.status }, "Vapi call list request was rejected");
      throw new LauraVoiceCallSyncError(502, "Vapi rechazó la consulta de llamadas.");
    }
    let batch: unknown;
    try {
      batch = await response.json();
    } catch (error) {
      logger.warn({ err: error }, "Vapi returned an unreadable call list response");
      throw new LauraVoiceCallSyncError(502, "Vapi devolvió una respuesta de llamadas no válida.");
    }
    if (!Array.isArray(batch)) throw new LauraVoiceCallSyncError(502, "Vapi devolvió una respuesta de llamadas no válida.");
    providerCalls.push(...batch);
  }

  let syncedCount = 0;
  for (const providerCallValue of providerCalls) {
    const providerCall = asRecord(providerCallValue);
    const callId = stringValue(providerCall.id, 255);
    const callType = stringValue(providerCall.type, 80);
    if (
      !callId ||
      (callType !== "inboundPhoneCall" && callType !== "outboundPhoneCall") ||
      stringValue(providerCall.status, 80) !== "ended" ||
      !phoneNumberIds.includes(stringValue(providerCall.phoneNumberId, 255) ?? "") ||
      stringValue(providerCall.assistantId, 255) !== config.assistantId
    ) continue;

    const endedAt = stringValue(providerCall.endedAt, 80);
    const updatedAt = stringValue(providerCall.updatedAt, 80);
    const timestamp = [endedAt, updatedAt].find((value) => value && !Number.isNaN(Date.parse(value))) ??
      new Date().toISOString();
    const synced = await upsertProviderCall({
      type: "end-of-call-report",
      timestamp,
      endedAt,
      call: providerCall,
    });
    if (synced) syncedCount += 1;
  }

  return { syncedCount };
}

export async function syncRecentLauraVoiceCalls() {
  if (activeLauraVoiceCallSync) return activeLauraVoiceCallSync;

  const syncPromise = performRecentLauraVoiceCallSync();
  activeLauraVoiceCallSync = syncPromise;
  try {
    return await syncPromise;
  } finally {
    if (activeLauraVoiceCallSync === syncPromise) activeLauraVoiceCallSync = null;
  }
}

export function startLauraVoiceCallSyncPoller(): void {
  if (lauraVoiceCallSyncPollerStarted) return;
  lauraVoiceCallSyncPollerStarted = true;

  const run = async () => {
    try {
      const config = await getLauraVoiceRuntimeConfig();
      if (
        !config.transcriptStorageConfirmed ||
        !config.apiKey ||
        !config.assistantId ||
        !(config.phoneNumberId || config.outboundPhoneNumberId)
      ) return;

      const result = await syncRecentLauraVoiceCalls();
      logger.info(
        { syncedCount: result.syncedCount },
        "Automatic Vapi call synchronization completed",
      );
    } catch (error) {
      if (error instanceof LauraVoiceCallSyncError && error.statusCode === 409) return;
      logger.warn({ err: error }, "Automatic Vapi call synchronization failed");
    }
  };

  void run();
  setInterval(() => void run(), LAURA_VOICE_CALL_SYNC_POLL_MS);
  logger.info(
    { intervalMs: LAURA_VOICE_CALL_SYNC_POLL_MS },
    "Laura Vapi call synchronization poller started",
  );
}

function cleanVoiceLeadNotes(notes: string | null) {
  const cleaned = notes
    ?.replace(/^Lead captured by Laura \(Vapi phone assistant\)\.\s*/i, "")
    .trim();
  return cleaned || null;
}

export async function manageLauraVoiceCalls(
  callIds: number[],
  action: "mark_important" | "unmark_important" | "mark_reviewed" | "unmark_reviewed" | "complete_follow_up" | "delete",
) {
  const ids = [...new Set(callIds)].filter((id) => Number.isSafeInteger(id) && id > 0);
  if (!ids.length) return 0;

  if (action === "delete") {
    const deletedAt = new Date();
    const orderedIds = [...ids].sort((left, right) => left - right);
    const affected = await db.transaction(async (tx) => {
      for (const id of orderedIds) {
        await tx.execute(sql`SELECT pg_advisory_xact_lock(${LAURA_CALL_LOCK_NAMESPACE}, ${id})`);
      }
      return await tx.update(lauraVoiceCallsTable).set({
        quoteId: null,
        phone: "deleted",
        status: "deleted",
        language: "und",
        messages: [],
        summary: null,
        summaryEs: null,
        outcome: null,
        transcript: null,
        leadDraft: null,
        proposedAppointmentDate: null,
        proposedAppointmentStartTime: null,
        proposedAppointmentTimezone: null,
        durationSeconds: null,
        attempts: 0,
        startedAt: null,
        endedAt: null,
        nextAttemptAt: null,
        isImportant: false,
        reviewedAt: null,
        followUpDueAt: null,
        followUpCompletedAt: null,
        deletedAt,
        updatedAt: deletedAt,
      }).where(and(
        inArray(lauraVoiceCallsTable.id, ids),
        isNull(lauraVoiceCallsTable.deletedAt),
      )).returning({ id: lauraVoiceCallsTable.id });
    });
    return affected.length;
  }

  if (action === "mark_reviewed" || action === "unmark_reviewed") {
    const affected = await db.update(lauraVoiceCallsTable).set({
      reviewedAt: action === "mark_reviewed" ? new Date() : null,
      updatedAt: new Date(),
    }).where(and(
      inArray(lauraVoiceCallsTable.id, ids),
      isNull(lauraVoiceCallsTable.deletedAt),
    )).returning({ id: lauraVoiceCallsTable.id });
    return affected.length;
  }

  if (action === "complete_follow_up") {
    const affected = await db.update(lauraVoiceCallsTable).set({
      followUpCompletedAt: new Date(),
      updatedAt: new Date(),
    }).where(and(
      inArray(lauraVoiceCallsTable.id, ids),
      isNull(lauraVoiceCallsTable.deletedAt),
      sql`${lauraVoiceCallsTable.followUpDueAt} IS NOT NULL`,
      isNull(lauraVoiceCallsTable.followUpCompletedAt),
    )).returning({ id: lauraVoiceCallsTable.id });
    return affected.length;
  }

  const affected = await db.update(lauraVoiceCallsTable).set({
    isImportant: action === "mark_important",
    updatedAt: new Date(),
  }).where(and(
    inArray(lauraVoiceCallsTable.id, ids),
    isNull(lauraVoiceCallsTable.deletedAt),
  )).returning({ id: lauraVoiceCallsTable.id });
  return affected.length;
}

export async function updateLauraVoiceCallFollowUp(callId: number, dueAt: Date | null) {
  const affected = await db.update(lauraVoiceCallsTable).set({
    followUpDueAt: dueAt,
    followUpCompletedAt: null,
    updatedAt: new Date(),
  }).where(and(
    eq(lauraVoiceCallsTable.id, callId),
    isNull(lauraVoiceCallsTable.deletedAt),
  )).returning({ id: lauraVoiceCallsTable.id });
  return affected.length;
}

export async function listRecentLauraVoiceCalls(limit = 50, search?: string) {
  return listLauraVoiceCalls(limit, false, search);
}

export async function listQuickCallbackLauraVoiceCalls(search?: string) {
  return listLauraVoiceCalls(undefined, true, search);
}

async function listLauraVoiceCalls(limit: number | undefined, quickCallbacksOnly: boolean, search?: string) {
  const baseConditions = quickCallbacksOnly
    ? and(
      isNull(lauraVoiceCallsTable.deletedAt),
      eq(lauraVoiceCallsTable.direction, "inbound"),
      eq(lauraVoiceCallsTable.status, "ended"),
      gte(lauraVoiceCallsTable.durationSeconds, 0),
      lt(lauraVoiceCallsTable.durationSeconds, 30),
      ne(lauraVoiceCallsTable.phone, "unknown"),
    )
    : isNull(lauraVoiceCallsTable.deletedAt);
  const searchTerms = search?.trim().split(/\s+/).filter(Boolean) ?? [];
  const searchableText = sql`concat_ws(' ',
    ${lauraVoiceCallsTable.transcript},
    ${lauraVoiceCallsTable.summary},
    ${lauraVoiceCallsTable.summaryEs},
    ${lauraVoiceCallsTable.outcome},
    ${lauraVoiceCallsTable.phone},
    ${lauraVoiceCallsTable.leadDraft}::text,
    ${quotesTable.customerName},
    ${quotesTable.projectType},
    ${quotesTable.siteAddress},
    ${quotesTable.city},
    ${quotesTable.notes}
  )`;
  const searchCondition = searchTerms.length
    ? and(...searchTerms.map((term) => {
      const escapedTerm = term.replace(/[\\%_]/g, "\\$&");
      return ilike(searchableText, `%${escapedTerm}%`);
    }))
    : undefined;
  const conditions = searchCondition ? and(baseConditions, searchCondition) : baseConditions;
  const query = db.select({
    id: lauraVoiceCallsTable.id,
    providerCallId: lauraVoiceCallsTable.providerCallId,
    quoteId: lauraVoiceCallsTable.quoteId,
    direction: lauraVoiceCallsTable.direction,
    phone: lauraVoiceCallsTable.phone,
    status: lauraVoiceCallsTable.status,
    language: lauraVoiceCallsTable.language,
    summary: lauraVoiceCallsTable.summary,
    summaryEs: lauraVoiceCallsTable.summaryEs,
    outcome: lauraVoiceCallsTable.outcome,
    transcript: lauraVoiceCallsTable.transcript,
    isImportant: lauraVoiceCallsTable.isImportant,
    reviewedAt: lauraVoiceCallsTable.reviewedAt,
    followUpDueAt: lauraVoiceCallsTable.followUpDueAt,
    followUpCompletedAt: lauraVoiceCallsTable.followUpCompletedAt,
    leadDraft: lauraVoiceCallsTable.leadDraft,
    quoteCustomerName: quotesTable.customerName,
    quoteCustomerPhone: quotesTable.customerPhone,
    quoteProjectType: quotesTable.projectType,
    quoteSiteAddress: quotesTable.siteAddress,
    quoteCity: quotesTable.city,
    quoteSiteState: quotesTable.siteState,
    quoteZipCode: quotesTable.zipCode,
    quoteNotes: quotesTable.notes,
    proposedAppointmentDate: lauraVoiceCallsTable.proposedAppointmentDate,
    proposedAppointmentStartTime: lauraVoiceCallsTable.proposedAppointmentStartTime,
    proposedAppointmentTimezone: lauraVoiceCallsTable.proposedAppointmentTimezone,
    durationSeconds: lauraVoiceCallsTable.durationSeconds,
    attempts: lauraVoiceCallsTable.attempts,
    startedAt: lauraVoiceCallsTable.startedAt,
    endedAt: lauraVoiceCallsTable.endedAt,
    createdAt: lauraVoiceCallsTable.createdAt,
    appointmentStatus: quoteAppointmentsTable.status,
    appointmentTimezone: quoteAppointmentsTable.timezone,
    appointmentDurationMinutes: quoteAppointmentsTable.durationMinutes,
    appointmentStart: quoteAppointmentsTable.appointmentStart,
    appointmentEnd: quoteAppointmentsTable.appointmentEnd,
    appointmentBookedAt: quoteAppointmentsTable.bookedAt,
    appointmentCalendarEventUrl: quoteAppointmentsTable.calendarEventUrl,
  }).from(lauraVoiceCallsTable)
    .leftJoin(quotesTable, eq(quotesTable.id, lauraVoiceCallsTable.quoteId))
    .leftJoin(quoteAppointmentsTable, eq(quoteAppointmentsTable.quoteId, lauraVoiceCallsTable.quoteId))
    .where(conditions)
    .orderBy(desc(lauraVoiceCallsTable.isImportant), desc(lauraVoiceCallsTable.createdAt));
  const rows = limit === undefined
    ? await query
    : await query.limit(Math.max(1, Math.min(100, limit)));
  let visibleRows = rows;
  if (quickCallbacksOnly) {
    const sourceCallIds = rows.flatMap((row) => row.providerCallId ? [row.providerCallId] : []);
    if (sourceCallIds.length) {
      const existingCallbacks = await db.select({
        callbackSourceCallId: lauraVoiceCallsTable.callbackSourceCallId,
      }).from(lauraVoiceCallsTable).where(and(
        inArray(lauraVoiceCallsTable.callbackSourceCallId, sourceCallIds),
        ne(lauraVoiceCallsTable.status, "failed"),
      ));
      const coveredCallIds = new Set(
        existingCallbacks.flatMap((row) => row.callbackSourceCallId ? [row.callbackSourceCallId] : []),
      );
      visibleRows = rows.filter((row) =>
        !row.providerCallId || !coveredCallIds.has(row.providerCallId),
      );
    }
  }
  return visibleRows.map((row) => {
    const leadDraft = row.leadDraft ?? {};
    const inferredLeadDraft = inferLauraVoiceLeadDraftFromText(
      [row.summaryEs, row.summary, row.transcript].filter(Boolean).join("\n"),
    );
    const customerPhone = row.quoteCustomerPhone && isValidQuotePhone(row.quoteCustomerPhone)
      ? row.quoteCustomerPhone
      : isValidQuotePhone(row.phone)
        ? row.phone
        : typeof leadDraft.phone === "string" && isValidQuotePhone(leadDraft.phone)
          ? leadDraft.phone
          : null;
    const lead = {
      customerName: normalizeLauraVoiceCustomerName(row.quoteCustomerName) ?? normalizeLauraVoiceCustomerName(leadDraft.customerName) ?? inferredLeadDraft.customerName ?? null,
      projectType: row.quoteProjectType ?? leadDraft.projectType ?? inferredLeadDraft.projectType ?? null,
      phone: customerPhone,
      siteAddress: row.quoteSiteAddress ?? leadDraft.siteAddress ?? inferredLeadDraft.siteAddress ?? null,
      city: row.quoteCity ?? leadDraft.city ?? inferredLeadDraft.city ?? null,
      siteState: row.quoteSiteState ?? leadDraft.siteState ?? inferredLeadDraft.siteState ?? null,
      zipCode: row.quoteZipCode ?? leadDraft.zipCode ?? inferredLeadDraft.zipCode ?? null,
      notes: cleanVoiceLeadNotes(row.quoteNotes) ?? leadDraft.notes ?? null,
    };
    const hasLeadDetails = Boolean(
      lead.customerName ||
      lead.projectType ||
      lead.siteAddress ||
      lead.city ||
      lead.siteState ||
      lead.zipCode ||
      lead.notes
    );

    return {
      id: row.id,
      quoteId: row.quoteId,
      direction: row.direction,
      phone: row.phone,
      status: row.status,
      language: row.language,
      summary: row.summary,
      summaryEs: row.summaryEs,
      outcome: row.outcome,
      isImportant: row.isImportant,
      reviewedAt: row.reviewedAt,
      followUpDueAt: row.followUpDueAt,
      followUpCompletedAt: row.followUpCompletedAt,
      lead: hasLeadDetails ? lead : null,
      transcript: row.transcript,
      durationSeconds: row.durationSeconds ?? calculateVoiceCallDurationSeconds(row.startedAt, row.endedAt),
      attempts: row.attempts,
      startedAt: row.startedAt,
      endedAt: row.endedAt,
      createdAt: row.createdAt,
      proposedAppointment: row.proposedAppointmentDate ? {
        date: row.proposedAppointmentDate,
        startTime: row.proposedAppointmentStartTime,
        timezone: row.proposedAppointmentTimezone,
      } : null,
      appointment: row.appointmentStatus === null ? null : {
        status: row.appointmentStatus,
        timezone: row.appointmentTimezone!,
        durationMinutes: row.appointmentDurationMinutes!,
        appointmentStart: row.appointmentStart,
        appointmentEnd: row.appointmentEnd,
        bookedAt: row.appointmentBookedAt,
        calendarEventUrl: row.appointmentCalendarEventUrl,
      },
    };
  });
}

export async function processLauraVoiceOutboundQueue(now = new Date()) {
  const config = await getLauraVoiceRuntimeConfig();
  if (
    !config.assistantEnabled ||
    !config.outboundEnabled ||
    !config.transcriptStorageConfirmed ||
    !config.apiKey ||
    !config.assistantId ||
    !config.outboundPhoneNumberId ||
    !isLauraOfficeHours(now)
  ) return 0;

  await db.update(lauraVoiceCallsTable).set({
    status: "cancelled",
    outcome: "automatic_outbound_disabled",
    nextAttemptAt: null,
    endedAt: now,
    updatedAt: now,
  }).where(and(
    eq(lauraVoiceCallsTable.direction, "outbound"),
    eq(lauraVoiceCallsTable.status, "queued"),
    isNull(lauraVoiceCallsTable.deletedAt),
    sql`${lauraVoiceCallsTable.idempotencyKey} NOT LIKE ${`${ADMIN_MANUAL_QUOTE_CALL_KEY_PREFIX}%`}`,
  ));

  const candidates = await db.select().from(lauraVoiceCallsTable).where(and(
    eq(lauraVoiceCallsTable.direction, "outbound"),
    eq(lauraVoiceCallsTable.status, "queued"),
    lte(lauraVoiceCallsTable.nextAttemptAt, now),
    isNull(lauraVoiceCallsTable.deletedAt),
    sql`${lauraVoiceCallsTable.idempotencyKey} LIKE ${`${ADMIN_MANUAL_QUOTE_CALL_KEY_PREFIX}%`}`,
  )).orderBy(asc(lauraVoiceCallsTable.nextAttemptAt)).limit(10);

  let dispatched = 0;
  for (const candidate of candidates) {
    const [claimed] = await db.update(lauraVoiceCallsTable).set({
      status: "starting",
      attempts: candidate.attempts + 1,
      updatedAt: now,
    }).where(and(
      eq(lauraVoiceCallsTable.id, candidate.id),
      eq(lauraVoiceCallsTable.status, "queued"),
      isNull(lauraVoiceCallsTable.deletedAt),
    )).returning();
    if (!claimed) continue;

    const isMissedCallCallback = candidate.idempotencyKey.startsWith(MISSED_CALL_CALLBACK_KEY_PREFIX);
    const [quote] = !isMissedCallCallback && candidate.quoteId
      ? await db.select().from(quotesTable).where(eq(quotesTable.id, candidate.quoteId)).limit(1)
      : [];
    const isChatLeadFollowUp = Boolean(
      candidate.idempotencyKey.startsWith(CHAT_LEAD_FOLLOW_UP_KEY_PREFIX) ||
      quote?.status === "chat-lead",
    );
    const isManualAdminQuoteCall = candidate.idempotencyKey.startsWith(ADMIN_MANUAL_QUOTE_CALL_KEY_PREFIX);
    const isQuoteRequestFollowUp = isManualAdminQuoteCall;
    let callbackSourceCall: typeof lauraVoiceCallsTable.$inferSelect | null = null;
    if (isMissedCallCallback && candidate.callbackSourceCallId) {
      const [source] = await db.select().from(lauraVoiceCallsTable)
        .where(eq(lauraVoiceCallsTable.providerCallId, candidate.callbackSourceCallId)).limit(1);
      callbackSourceCall = source ?? null;
    }
    const callbackSourceEligible = Boolean(
      isMissedCallCallback &&
      candidate.callbackSourceCallId &&
      candidate.idempotencyKey === missedCallCallbackIdempotencyKey(candidate.callbackSourceCallId) &&
      !candidate.quoteId &&
      callbackSourceCall &&
      callbackSourceCall.direction === "inbound" &&
      !callbackSourceCall.deletedAt &&
      !callbackSourceCall.quoteId &&
      !hasMinimumLauraVoiceLeadDetails(callbackSourceCall.leadDraft) &&
      missedCallbackAllowed(candidate.automatedVoiceCallConsent, candidate.automatedVoiceCallConsentAt) &&
      missedCallbackAllowed(callbackSourceCall.automatedVoiceCallConsent, callbackSourceCall.automatedVoiceCallConsentAt)
    );
    const quoteFollowUpAllowed = Boolean(
      quote &&
      (isChatLeadFollowUp || isQuoteRequestFollowUp) &&
      canDispatchQuoteFollowUp("manual-admin", false),
    );
    if (isMissedCallCallback ? !callbackSourceEligible : !quoteFollowUpAllowed) {
      await db.update(lauraVoiceCallsTable).set({
        status: "cancelled",
        outcome: isMissedCallCallback
          ? "missed_callback_source_ineligible"
          : isChatLeadFollowUp
            ? "call_consent_missing"
            : "quote_follow_up_not_eligible",
        nextAttemptAt: null,
        endedAt: new Date(),
        updatedAt: new Date(),
      }).where(and(
        eq(lauraVoiceCallsTable.id, claimed.id),
        isNull(lauraVoiceCallsTable.deletedAt),
      ));
      continue;
    }
    const phoneSource = isMissedCallCallback ? callbackSourceCall?.phone : quote?.customerPhone;
    const phone = normalizeVapiPhone(phoneSource ?? "");
    if (!phone) {
      await db.update(lauraVoiceCallsTable).set({
        status: "failed",
        outcome: "invalid_phone_number",
        endedAt: new Date(),
        updatedAt: new Date(),
      }).where(and(
        eq(lauraVoiceCallsTable.id, claimed.id),
        isNull(lauraVoiceCallsTable.deletedAt),
      ));
      continue;
    }

    if (isMissedCallCallback && callbackSourceCall?.providerCallId) {
      const [currentSource] = await db.select().from(lauraVoiceCallsTable)
        .where(eq(lauraVoiceCallsTable.providerCallId, callbackSourceCall.providerCallId)).limit(1);
      const stillEligible = Boolean(
        currentSource &&
        currentSource.direction === "inbound" &&
        !currentSource.deletedAt &&
        !currentSource.quoteId &&
        !hasMinimumLauraVoiceLeadDetails(currentSource.leadDraft) &&
        missedCallbackAllowed(currentSource.automatedVoiceCallConsent, currentSource.automatedVoiceCallConsentAt)
      );
      if (!stillEligible) {
        await db.update(lauraVoiceCallsTable).set({
          status: "cancelled",
          outcome: "customer_opted_out_of_calls",
          nextAttemptAt: null,
          endedAt: new Date(),
          updatedAt: new Date(),
        }).where(and(
          eq(lauraVoiceCallsTable.id, claimed.id),
          isNull(lauraVoiceCallsTable.deletedAt),
        ));
        continue;
      }
      callbackSourceCall = currentSource ?? null;
    }

    try {
      const customer: JsonRecord = { number: phone };
      if (!isMissedCallCallback && quote) customer.name = quote.customerName;
      const assistantOverrides = isMissedCallCallback
        ? {
          firstMessage: claimed.language === "es"
            ? MISSED_CALL_CALLBACK_FIRST_MESSAGE_ES
            : MISSED_CALL_CALLBACK_FIRST_MESSAGE,
        }
        : {
          firstMessage: QUOTE_REQUEST_FOLLOW_UP_FIRST_MESSAGE,
          variableValues: {
            customerName: quote?.customerName,
            projectType: quote?.projectType,
            city: quote?.city ?? "",
            followUpContext: quote?.notes ?? "",
          },
        };
      const response = await fetch(`${VAPI_API_URL}/call`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${config.apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          type: "outboundPhoneCall",
          assistantId: config.assistantId,
          phoneNumberId: config.outboundPhoneNumberId,
          customer,
          assistantOverrides,
          metadata: {
            lauraVoiceCallId: claimed.id,
            source: isMissedCallCallback
              ? "missed-call-callback"
              : isChatLeadFollowUp
                ? "consented-chat-lead-follow-up"
                : "quote-request-follow-up",
            ...(isMissedCallCallback && callbackSourceCall?.providerCallId
              ? { originalCallId: callbackSourceCall.providerCallId }
              : {}),
          },
        }),
        signal: AbortSignal.timeout(15_000),
      });
      if (!response.ok) {
        await db.update(lauraVoiceCallsTable).set({
          status: "failed",
          outcome: `vapi_http_${response.status}`,
          endedAt: new Date(),
          updatedAt: new Date(),
        }).where(and(
          eq(lauraVoiceCallsTable.id, claimed.id),
          isNull(lauraVoiceCallsTable.deletedAt),
        ));
        logger.error({ status: response.status, voiceCallId: claimed.id }, "Vapi outbound call request failed");
        continue;
      }
      const payload = asRecord(await response.json());
      const providerCallId = stringValue(payload.id, 255);
      if (!providerCallId) {
        await db.update(lauraVoiceCallsTable).set({
          status: "failed",
          outcome: "vapi_call_id_missing",
          endedAt: new Date(),
          updatedAt: new Date(),
        }).where(and(
          eq(lauraVoiceCallsTable.id, claimed.id),
          isNull(lauraVoiceCallsTable.deletedAt),
        ));
        continue;
      }
      await db.update(lauraVoiceCallsTable).set({
        providerCallId,
        status: stringValue(payload.status, 80) ?? "queued",
        startedAt: new Date(),
        updatedAt: new Date(),
      }).where(and(
        eq(lauraVoiceCallsTable.id, claimed.id),
        isNull(lauraVoiceCallsTable.deletedAt),
      ));
      dispatched += 1;
    } catch (error) {
      await db.update(lauraVoiceCallsTable).set({
        status: "failed",
        outcome: "dispatch_error",
        endedAt: new Date(),
        updatedAt: new Date(),
      }).where(and(
        eq(lauraVoiceCallsTable.id, claimed.id),
        isNull(lauraVoiceCallsTable.deletedAt),
      ));
      logger.error({ err: error, voiceCallId: claimed.id }, "Vapi outbound call dispatch failed; not retrying to avoid duplicate calls");
    }
  }
  return dispatched;
}

export function startLauraVoiceOutboundPoller() {
  const run = () => processLauraVoiceOutboundQueue().catch((error) => {
    logger.error({ err: error }, "Laura Vapi outbound queue poller failed");
  });
  void run();
  setInterval(run, OUTBOUND_POLL_MS);
}