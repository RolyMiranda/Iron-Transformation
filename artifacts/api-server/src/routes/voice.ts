import { Router, type IRouter } from "express";
import { ListLauraVoiceCallsResponse, SyncLauraVoiceCallsResponse } from "@workspace/api-zod";
import { fullAdminAuth } from "../middleware/adminAuth";
import {
  getLauraVoiceRuntimeConfig,
  listRecentLauraVoiceCalls,
  processVapiWebhookEvent,
  syncRecentLauraVoiceCalls,
  LauraVoiceCallSyncError,
} from "../lib/lauraVoice";
import {
  verifyVapiWebhookAuthorization,
} from "../lib/lauraVoiceRules";

const router: IRouter = Router();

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
  const requestedLimit = Number(req.query.limit ?? 50);
  const limit = Number.isFinite(requestedLimit)
    ? Math.max(1, Math.min(100, Math.trunc(requestedLimit)))
    : 50;
  const calls = await listRecentLauraVoiceCalls(limit);
  const response = calls.map((call) => ({
    ...call,
    startedAt: call.startedAt?.toISOString() ?? null,
    endedAt: call.endedAt?.toISOString() ?? null,
    createdAt: call.createdAt.toISOString(),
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

export default router;