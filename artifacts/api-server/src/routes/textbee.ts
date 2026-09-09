import { Router, type IRouter, type Request } from "express";
import { adminAuth } from "../middleware/adminAuth";
import { getTextBeeConfig, listTextBeeDevices, sendTextBeeSms, verifyTextBeeWebhook } from "../lib/textbee";
import { notifyAdmin } from "../lib/adminNotifications";

const router: IRouter = Router();

router.get("/textbee/status", adminAuth, async (_req, res): Promise<void> => {
  const config = await getTextBeeConfig();
  if (!config.apiKey) {
    res.json({ configured: false, enabled: false, devices: [] });
    return;
  }
  try {
    const devices = await listTextBeeDevices();
    const payload = devices as { data?: unknown };
    res.json({ configured: true, enabled: config.enabled, deviceId: config.deviceId || null, devices: payload.data ?? devices });
  } catch (error) {
    res.status(502).json({ configured: true, enabled: config.enabled, error: error instanceof Error ? error.message : "TextBee is unreachable." });
  }
});

router.post("/textbee/test", adminAuth, async (req, res): Promise<void> => {
  const to = typeof req.body?.to === "string" ? req.body.to.trim() : "";
  const message = typeof req.body?.message === "string" ? req.body.message : "";
  try {
    const result = await sendTextBeeSms(to, message);
    res.json({ ok: true, result });
  } catch (error) {
    res.status(400).json({ ok: false, error: error instanceof Error ? error.message : "TextBee could not send the message." });
  }
});

router.post("/webhooks/textbee", async (req, res): Promise<void> => {
  const rawBody = (req as Request & { rawBody?: Buffer }).rawBody ?? Buffer.from(JSON.stringify(req.body));
  const config = await getTextBeeConfig();
  if (!verifyTextBeeWebhook(rawBody, typeof req.headers["x-signature"] === "string" ? req.headers["x-signature"] : undefined, config.webhookSecret)) {
    res.status(401).json({ error: "Invalid TextBee signature." });
    return;
  }
  const event = req.body as Record<string, unknown>;
  const eventName = typeof event.webhookEvent === "string" ? event.webhookEvent : "TEXTBEE_EVENT";
  const idempotencyKey = typeof event.idempotencyKey === "string" ? event.idempotencyKey : `${eventName}:${event.smsId ?? "unknown"}`;
  await notifyAdmin({
    type: `textbee_${eventName.toLowerCase()}`,
    title: eventName === "MESSAGE_FAILED" ? "TextBee message failed" : "TextBee message update",
    body: typeof event.errorMessage === "string" ? event.errorMessage : `${eventName} received from TextBee.`,
    severity: eventName === "MESSAGE_FAILED" ? "error" : "info",
    dedupeKey: `textbee:${idempotencyKey}`,
    metadata: event,
  });
  res.status(200).json({ received: true });
});

export default router;