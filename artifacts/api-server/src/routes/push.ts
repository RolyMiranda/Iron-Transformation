import { Router, type IRouter } from "express";
import { z } from "zod";
import rateLimit from "express-rate-limit";
import { adminAuth } from "../middleware/adminAuth";
import { getConversationByPublicId } from "../lib/chatConversations";
import {
  getPushPublicKey,
  removePushSubscription,
  upsertPushSubscription,
} from "../lib/pushNotifications";

const router: IRouter = Router();
const visitorPushLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  limit: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many push subscription requests. Please try again shortly." },
});
const pushSubscriptionBody = z.object({
  endpoint: z.string().url().max(2048),
  keys: z.object({
    p256dh: z.string().min(20).max(256),
    auth: z.string().min(8).max(256),
  }),
});
const publicConversationId = z.string().uuid();

router.get("/push/public-key", (_req, res): void => {
  const publicKey = getPushPublicKey();
  if (!publicKey) {
    res.status(503).json({ error: "Push notifications are not configured." });
    return;
  }
  res.json({ publicKey });
});

router.post("/push/visitor-subscription", visitorPushLimiter, async (req, res): Promise<void> => {
  const parsed = z.object({
    subscription: pushSubscriptionBody,
    conversationId: publicConversationId,
  }).safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "A valid chat conversation and push subscription are required." });
    return;
  }
  const conversation = await getConversationByPublicId(parsed.data.conversationId);
  if (!conversation) {
    res.status(404).json({ error: "Conversation not found." });
    return;
  }
  await upsertPushSubscription({
    audience: "visitor",
    endpoint: parsed.data.subscription.endpoint,
    p256dh: parsed.data.subscription.keys.p256dh,
    auth: parsed.data.subscription.keys.auth,
    conversationPublicId: conversation.publicId,
  });
  res.status(201).json({ ok: true });
});

router.delete("/push/visitor-subscription", async (req, res): Promise<void> => {
  const parsed = z.object({
    endpoint: z.string().url().max(2048),
    conversationId: publicConversationId,
  }).safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "A valid chat conversation and endpoint are required." });
    return;
  }
  await removePushSubscription({
    audience: "visitor",
    endpoint: parsed.data.endpoint,
    conversationPublicId: parsed.data.conversationId,
  });
  res.json({ ok: true });
});

router.post("/admin/push-subscription", adminAuth, async (req, res): Promise<void> => {
  const parsed = pushSubscriptionBody.safeParse(req.body?.subscription);
  if (!parsed.success) {
    res.status(400).json({ error: "A valid push subscription is required." });
    return;
  }
  await upsertPushSubscription({
    audience: "admin",
    endpoint: parsed.data.endpoint,
    p256dh: parsed.data.keys.p256dh,
    auth: parsed.data.keys.auth,
  });
  res.status(201).json({ ok: true });
});

router.delete("/admin/push-subscription", adminAuth, async (req, res): Promise<void> => {
  const parsed = z.object({ endpoint: z.string().url().max(2048) }).safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "A valid push endpoint is required." });
    return;
  }
  await removePushSubscription({ audience: "admin", endpoint: parsed.data.endpoint });
  res.json({ ok: true });
});

export default router;