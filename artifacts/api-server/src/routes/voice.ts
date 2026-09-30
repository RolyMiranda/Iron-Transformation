import { Router, type IRouter } from "express";
import { fullAdminAuth } from "../middleware/adminAuth";
import {
  getLauraVoiceRuntimeConfig,
  listRecentLauraVoiceCalls,
  processVapiWebhookEvent,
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
  res.json(await listRecentLauraVoiceCalls(limit));
});

export default router;