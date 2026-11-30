import { Router, type IRouter } from "express";
import rateLimit from "express-rate-limit";
import {
  FetchReplaySessionEventsResponse,
  IngestReplayChunkBody,
  ListReplaySessionsResponse,
  RevokeReplayConsentBody,
} from "@workspace/api-zod";
import { masterAdminAuth } from "../middleware/adminAuth";
import {
  ReplayChunkError,
  SessionReplayStore,
  normalizeReplayPath,
} from "../lib/sessionReplayStore";
import { z } from "zod";

export const sessionReplayStore = new SessionReplayStore();
const router: IRouter = Router();
const replayPruneTimer = setInterval(() => sessionReplayStore.pruneExpired(), 5_000);
replayPruneTimer.unref();
const replayWriteLimiter = rateLimit({
  windowMs: 60_000,
  limit: 120,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many replay updates. Please try again shortly." },
});
const StrictReplayChunkBody = IngestReplayChunkBody.superRefine((value, context) => {
  if (!Number.isInteger(value.batchSequence)) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ["batchSequence"], message: "Batch sequence must be an integer." });
  }
});

router.post("/analytics/replay/chunks", replayWriteLimiter, (req, res): void => {
  const body = req.body && typeof req.body === "object"
    ? { ...req.body, pagePath: normalizeReplayPath(req.body.pagePath) }
    : req.body;
  const parsed = StrictReplayChunkBody.safeParse(body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid replay chunk." });
    return;
  }
  try {
    sessionReplayStore.append(parsed.data);
  } catch (error) {
    if (error instanceof ReplayChunkError && error.code === "sequence") {
      res.status(409).json({ error: "Replay batch sequence must be the next sequence." });
      return;
    }
    if (error instanceof ReplayChunkError) {
      res.status(413).json({ error: "Replay buffer capacity exceeded." });
      return;
    }
    res.status(400).json({ error: "Invalid replay chunk." });
    return;
  }
  res.sendStatus(204);
});

router.post("/analytics/replay/consent-revoked", replayWriteLimiter, (req, res): void => {
  const parsed = RevokeReplayConsentBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "A valid replay session ID is required." });
    return;
  }
  sessionReplayStore.delete(parsed.data.sessionId);
  res.sendStatus(204);
});

router.get("/analytics/replay/sessions", masterAdminAuth, (_req, res): void => {
  res.setHeader("Cache-Control", "private, no-store");
  const response = sessionReplayStore.list();
  const parsed = ListReplaySessionsResponse.safeParse(response);
  if (!parsed.success) {
    res.status(500).json({ error: "Replay session response failed validation." });
    return;
  }
  res.json(parsed.data);
});

router.get("/analytics/replay/sessions/:sessionId/events", masterAdminAuth, (req, res): void => {
  res.setHeader("Cache-Control", "private, no-store");
  const sessionId = z.string().uuid().safeParse(req.params.sessionId);
  const afterSequence = z.coerce.number().int().min(-1).safeParse(req.query.afterSequence ?? -1);
  if (!sessionId.success || !afterSequence.success) {
    res.status(400).json({ error: "A valid session ID and sequence are required." });
    return;
  }
  const response = sessionReplayStore.events(sessionId.data, afterSequence.data);
  const parsed = FetchReplaySessionEventsResponse.safeParse(response);
  if (!parsed.success) {
    res.status(500).json({ error: "Replay event response failed validation." });
    return;
  }
  res.json(parsed.data);
});

export default router;
