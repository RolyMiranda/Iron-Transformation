import { Router, type IRouter } from "express";
import {
  CreateLauraVoiceCallQuoteBody,
  CreateLauraVoiceCallQuoteResponse,
  ListLauraVoiceCallsResponse,
  ListLauraVoiceCallsQueryParams,
  ManageLauraVoiceCallsBulkBody,
  ManageLauraVoiceCallsBulkResponse,
  SyncLauraVoiceCallsResponse,
  TranslateLauraVoiceCallSummariesBody,
  TranslateLauraVoiceCallSummariesResponse,
  UpdateLauraVoiceCallFollowUpBody,
  UpdateLauraVoiceCallFollowUpResponse,
  StartManualQuoteVoiceCallParams,
  StartManualQuoteVoiceCallResponse,
} from "@workspace/api-zod";
import { fullAdminAuth } from "../middleware/adminAuth";
import {
  createLauraVoiceQuoteFromAdmin,
  getLauraVoiceRuntimeConfig,
  listRecentLauraVoiceCalls,
  listQuickCallbackLauraVoiceCalls,
  manageLauraVoiceCalls,
  processVapiWebhookEvent,
  syncRecentLauraVoiceCalls,
  updateLauraVoiceCallFollowUp,
  startManualQuoteVoiceCall,
  LauraManualQuoteCallError,
  LauraVoiceCallQuoteError,
  LauraVoiceCallSyncError,
} from "../lib/lauraVoice";
import { translateLauraVoiceCallSummaries } from "../lib/lauraVoiceSummaryTranslation";
import {
  verifyVapiWebhookAuthorization,
} from "../lib/lauraVoiceRules";

const router: IRouter = Router();

router.post("/admin/quotes/:quoteId/voice-call", fullAdminAuth, async (req, res): Promise<void> => {
  const params = StartManualQuoteVoiceCallParams.safeParse(req.params);
  if (!params.success || !Number.isSafeInteger(params.data.quoteId)) {
    res.status(400).json({ error: "El identificador de cotización no es válido." });
    return;
  }
  try {
    const result = await startManualQuoteVoiceCall(params.data.quoteId);
    res.status(202).json(StartManualQuoteVoiceCallResponse.parse(result));
  } catch (error) {
    if (error instanceof LauraManualQuoteCallError) {
      res.status(error.statusCode).json({ error: error.message });
      return;
    }
    req.log.error({ err: error }, "Could not start manual Vapi call for quote");
    res.status(500).json({ error: "No se pudo iniciar la llamada de Mía." });
  }
});

router.post("/voice/vapi/webhook", async (req, res): Promise<void> => {
  const config = await getLauraVoiceRuntimeConfig();
  if (!config.webhookSecret) {
    res.status(503).json({ error: "Vapi webhook authentication is not configured." });
    return;
  }
  const authorization = typeof req.headers.authorization === "string"
    ? req.headers.authorization
    : undefined;
  if (!verifyVapiWebhookAuthorization(authorization, config.webhookSecret)) {
    res.status(401).json({ error: "Unauthorized." });
    return;
  }
  try {
    res.json(await processVapiWebhookEvent(req.body));
  } catch (error) {
    req.log.error({ err: error }, "Vapi webhook processing failed");
    res.status(500).json({ error: "The Vapi event could not be processed." });
  }
});

router.get("/admin/voice/calls", fullAdminAuth, async (req, res): Promise<void> => {
  const parsedQuery = ListLauraVoiceCallsQueryParams.safeParse(req.query);
  if (!parsedQuery.success) {
    res.status(400).json({ error: parsedQuery.error.message });
    return;
  }
  const calls = parsedQuery.data.filter === "quick-callbacks"
    ? await listQuickCallbackLauraVoiceCalls(parsedQuery.data.search)
    : await listRecentLauraVoiceCalls(parsedQuery.data.limit, parsedQuery.data.search);
  const response = calls.map((call) => ({
    ...call,
    startedAt: call.startedAt?.toISOString() ?? null,
    endedAt: call.endedAt?.toISOString() ?? null,
    createdAt: call.createdAt.toISOString(),
    reviewedAt: call.reviewedAt?.toISOString() ?? null,
    followUpDueAt: call.followUpDueAt?.toISOString() ?? null,
    followUpCompletedAt: call.followUpCompletedAt?.toISOString() ?? null,
    appointment: call.appointment
      ? {
          ...call.appointment,
          appointmentStart: call.appointment.appointmentStart?.toISOString() ?? null,
          appointmentEnd: call.appointment.appointmentEnd?.toISOString() ?? null,
          bookedAt: call.appointment.bookedAt?.toISOString() ?? null,
        }
      : null,
  }));
  res.json(ListLauraVoiceCallsResponse.parse(response));
});

router.post("/admin/voice/calls/sync", fullAdminAuth, async (req, res): Promise<void> => {
  try {
    const result = await syncRecentLauraVoiceCalls();
    res.json(SyncLauraVoiceCallsResponse.parse(result));
  } catch (error) {
    if (error instanceof LauraVoiceCallSyncError) {
      res.status(error.statusCode).json({ error: error.message });
      return;
    }
    req.log.error({ err: error }, "Vapi call synchronization failed while storing call records");
    res.status(500).json({ error: "No se pudieron guardar las llamadas sincronizadas." });
  }
});

router.post("/admin/voice/calls/translate-summaries", fullAdminAuth, async (req, res): Promise<void> => {
  const parsed = TranslateLauraVoiceCallSummariesBody.safeParse(req.body);
  if (!parsed.success || parsed.data.callIds.some((id) => !Number.isSafeInteger(id))) {
    res.status(400).json({ error: "La selección de llamadas no es válida." });
    return;
  }
  const result = await translateLauraVoiceCallSummaries(parsed.data.callIds);
  res.json(TranslateLauraVoiceCallSummariesResponse.parse(result));
});

router.post("/admin/voice/calls/bulk", fullAdminAuth, async (req, res): Promise<void> => {
  const parsed = ManageLauraVoiceCallsBulkBody.safeParse(req.body);
  if (!parsed.success || parsed.data.callIds.some((id) => !Number.isSafeInteger(id))) {
    res.status(400).json({ error: "La selección de llamadas no es válida." });
    return;
  }
  const affectedCount = await manageLauraVoiceCalls(parsed.data.callIds, parsed.data.action);
  res.json(ManageLauraVoiceCallsBulkResponse.parse({ affectedCount }));
});

router.put("/admin/voice/calls/:callId/follow-up", fullAdminAuth, async (req, res): Promise<void> => {
  const callId = Number(req.params.callId);
  if (!Number.isSafeInteger(callId) || callId < 1) {
    res.status(400).json({ error: "El identificador de llamada no es válido." });
    return;
  }
  const parsed = UpdateLauraVoiceCallFollowUpBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "La fecha del seguimiento no es válida." });
    return;
  }
  const dueAt = parsed.data.dueAt === null ? null : new Date(parsed.data.dueAt);
  if (dueAt && Number.isNaN(dueAt.getTime())) {
    res.status(400).json({ error: "La fecha del seguimiento no es válida." });
    return;
  }
  const affectedCount = await updateLauraVoiceCallFollowUp(callId, dueAt);
  if (affectedCount === 0) {
    res.status(404).json({ error: "No se encontró la llamada guardada." });
    return;
  }
  res.json(UpdateLauraVoiceCallFollowUpResponse.parse({ updated: true }));
});

router.post("/admin/voice/calls/:callId/quote", fullAdminAuth, async (req, res): Promise<void> => {
  const callId = Number(req.params.callId);
  if (!Number.isSafeInteger(callId) || callId < 1) {
    res.status(400).json({ error: "El identificador de llamada no es válido." });
    return;
  }
  const parsed = CreateLauraVoiceCallQuoteBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Revisa el nombre, teléfono y tipo de proyecto antes de crear la cotización." });
    return;
  }
  try {
    const result = await createLauraVoiceQuoteFromAdmin(callId, parsed.data);
    res.json(CreateLauraVoiceCallQuoteResponse.parse(result));
  } catch (error) {
    if (error instanceof LauraVoiceCallQuoteError) {
      res.status(error.statusCode).json({ error: error.message });
      return;
    }
    req.log.error({ err: error }, "Laura call quote creation failed");
    res.status(500).json({ error: "No se pudo crear la cotización desde esta llamada." });
  }
});

export default router;