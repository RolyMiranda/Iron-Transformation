import { logger } from "./logger";
import { markStaleQuoteWorkflowsReviewed } from "./quoteWorkflowService";

const POLL_INTERVAL_MS = 60 * 60 * 1000;
let polling = false;

export function startQuoteWorkflowAutomation(): void {
  const run = async () => {
    if (polling) return;
    polling = true;
    try {
      const reviewed = await markStaleQuoteWorkflowsReviewed();
      if (reviewed > 0) {
        logger.info({ reviewed }, "Automatically reviewed stale initial quote workflow leads");
      }
    } catch (error) {
      logger.error({ err: error }, "Quote workflow automation failed");
    } finally {
      polling = false;
    }
  };
  void run();
  const timer = setInterval(() => void run(), POLL_INTERVAL_MS);
  timer.unref();
}
