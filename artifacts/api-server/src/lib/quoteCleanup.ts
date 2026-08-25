import { and, eq, lt } from "drizzle-orm";
import { db, quotesTable } from "@workspace/db";
import { logger } from "./logger";

const REJECTED_QUOTE_RETENTION_MS = 24 * 60 * 60 * 1000;
const CLEANUP_INTERVAL_MS = 60 * 60 * 1000;

export async function deleteExpiredRejectedQuotes(): Promise<void> {
  const cutoff = new Date(Date.now() - REJECTED_QUOTE_RETENTION_MS);
  const deleted = await db
    .delete(quotesTable)
    .where(and(eq(quotesTable.status, "rejected"), lt(quotesTable.updatedAt, cutoff)))
    .returning({ id: quotesTable.id });

  if (deleted.length > 0) {
    logger.info({ count: deleted.length }, "Expired rejected quotes deleted");
  }
}

export function startQuoteCleanupPoller(): void {
  const run = () => {
    void deleteExpiredRejectedQuotes().catch((error) => {
      logger.error({ err: error }, "Rejected quote cleanup failed");
    });
  };

  run();
  const timer = setInterval(run, CLEANUP_INTERVAL_MS);
  timer.unref?.();
}