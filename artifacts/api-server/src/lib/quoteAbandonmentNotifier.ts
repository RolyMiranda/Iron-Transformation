import { and, gte, inArray, or } from "drizzle-orm";
import { analyticsEventsTable, db } from "@workspace/db";
import { type QuoteFunnelEvent, type QuoteFunnelEventName } from "./analyticsFunnel";
import { buildQuoteAbandonmentNotifications } from "./quoteAbandonmentNotification";
import { notifyAdmin } from "./adminNotifications";
import { logger } from "./logger";

const QUOTE_FUNNEL_EVENT_NAMES: QuoteFunnelEventName[] = [
  "quote_started",
  "quote_step_completed",
  "quote_submitted",
  "quote_step_viewed",
  "quote_activity",
  "quote_validation_failed",
  "quote_submit_attempted",
  "quote_submit_failed",
  "quote_submission_filtered",
];
const REPORT_WINDOW_MS = 30 * 24 * 60 * 60 * 1000;
const POLL_INTERVAL_MS = 60 * 1000;
const RECENT_ACTIVITY_WINDOW_MS = 32 * 60 * 1000;
const HISTORICAL_EVENT_NAMES: QuoteFunnelEventName[] = [
  "quote_started",
  "quote_submitted",
  "quote_submission_filtered",
];

export async function scanQuoteAbandonmentNotifications(now = Date.now()): Promise<void> {
  const reportSince = new Date(now - REPORT_WINDOW_MS);
  const recentActivitySince = new Date(now - RECENT_ACTIVITY_WINDOW_MS);
  const rows = await db
    .select({
      eventName: analyticsEventsTable.eventName,
      metadata: analyticsEventsTable.metadata,
      createdAt: analyticsEventsTable.createdAt,
      pagePath: analyticsEventsTable.pagePath,
    })
    .from(analyticsEventsTable)
    .where(and(
      inArray(analyticsEventsTable.eventName, QUOTE_FUNNEL_EVENT_NAMES),
      or(
        and(
          gte(analyticsEventsTable.createdAt, reportSince),
          inArray(analyticsEventsTable.eventName, HISTORICAL_EVENT_NAMES),
        ),
        gte(analyticsEventsTable.createdAt, recentActivitySince),
      ),
    ));

  const events: QuoteFunnelEvent[] = rows.map((row) => ({
    eventName: row.eventName as QuoteFunnelEventName,
    metadata: row.metadata,
    createdAt: row.createdAt,
    pagePath: row.pagePath,
  }));
  const notifications = buildQuoteAbandonmentNotifications(events, now);
  for (const notification of notifications) {
    try {
      await notifyAdmin(notification);
    } catch (error) {
      logger.error({ err: error }, "Quote abandonment notification failed");
    }
  }
}

export function startQuoteAbandonmentPoller(): void {
  let running = false;
  const run = () => {
    if (running) return;
    running = true;
    void scanQuoteAbandonmentNotifications()
      .catch((error) => {
        logger.error({ err: error }, "Quote abandonment scan failed");
      })
      .finally(() => {
        running = false;
      });
  };

  run();
  const timer = setInterval(run, POLL_INTERVAL_MS);
  timer.unref?.();
}