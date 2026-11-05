import { and, asc, eq, isNull, lt } from "drizzle-orm";
import { db, quoteDraftsTable } from "@workspace/db";
import {
  buildQuoteDraftAbandonmentNotification,
  QUOTE_DRAFT_IDLE_MS,
  QUOTE_DRAFT_RETENTION_MS,
} from "./quoteAbandonmentNotification";
import { notifyAdmin } from "./adminNotifications";
import { logger } from "./logger";
import { usableQuoteDraftContactSql } from "./quoteDraftContact";
import { hasUsableQuoteDraftContact } from "./quoteContact";

const POLL_INTERVAL_MS = 60 * 1000;
let lastDraftCleanupDay = "";

export async function scanQuoteAbandonmentNotifications(now = Date.now()): Promise<void> {
  const cleanupDay = new Date(now).toISOString().slice(0, 10);
  if (cleanupDay !== lastDraftCleanupDay) {
    const draftCutoff = new Date(now - QUOTE_DRAFT_RETENTION_MS);
    await db.delete(quoteDraftsTable).where(lt(quoteDraftsTable.updatedAt, draftCutoff));
    lastDraftCleanupDay = cleanupDay;
  }

  const idleDrafts = await db.select().from(quoteDraftsTable)
    .where(and(
      isNull(quoteDraftsTable.notifiedAt),
      usableQuoteDraftContactSql(),
      lt(quoteDraftsTable.updatedAt, new Date(now - QUOTE_DRAFT_IDLE_MS)),
    ))
    .orderBy(asc(quoteDraftsTable.updatedAt))
    .limit(100);

  for (const draft of idleDrafts) {
    if (!hasUsableQuoteDraftContact(draft.formData)) continue;
    try {
      await notifyAdmin(buildQuoteDraftAbandonmentNotification(draft.id));
      await db.update(quoteDraftsTable)
        .set({ notifiedAt: new Date(now) })
        .where(and(eq(quoteDraftsTable.id, draft.id), isNull(quoteDraftsTable.notifiedAt)));
    } catch (error) {
      logger.error({ err: error, draftId: draft.id }, "Quote draft notification failed");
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