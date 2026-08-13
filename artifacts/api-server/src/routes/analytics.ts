import { Router, type IRouter } from "express";
import { and, eq, gte, sql } from "drizzle-orm";
import { db, analyticsEventsTable } from "@workspace/db";
import { adminAuth } from "../middleware/adminAuth";
import { z } from "zod";

const router: IRouter = Router();

const AnalyticsEventBody = z.object({
  eventName: z.enum(["page_view", "quote_started", "quote_submitted", "phone_click", "sms_click", "whatsapp_click", "portfolio_view"]),
  pagePath: z.string().max(300).optional(),
  source: z.string().max(100).optional(),
  metadata: z.record(z.union([z.string(), z.number(), z.boolean(), z.null()])).optional(),
});

router.post("/analytics/events", async (req, res): Promise<void> => {
  const parsed = AnalyticsEventBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  await db.insert(analyticsEventsTable).values({
    ...parsed.data,
    source: parsed.data.source ?? (typeof parsed.data.metadata?.page_source === "string" ? parsed.data.metadata.page_source : null),
    metadata: parsed.data.metadata ?? {},
  });
  res.sendStatus(204);
});

router.get("/analytics/summary", adminAuth, async (_req, res): Promise<void> => {
  const since = new Date();
  since.setDate(since.getDate() - 30);
  const rows = await db
    .select({ eventName: analyticsEventsTable.eventName, count: sql<number>`count(*)` })
    .from(analyticsEventsTable)
    .where(gte(analyticsEventsTable.createdAt, since))
    .groupBy(analyticsEventsTable.eventName);
  const summary = Object.fromEntries(rows.map((row) => [row.eventName, Number(row.count)]));
  res.json({ since: since.toISOString(), ...summary });
});

export default router;