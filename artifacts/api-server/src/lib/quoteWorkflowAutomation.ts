import { logger } from "./logger";
import { closeStaleQuoteWorkflows } from "./quoteWorkflowService";

const POLL_INTERVAL_MS = 60 * 60 * 1000;
let polling = false;

export function startQuoteWorkflowAutomation(): void {
  const run = async () => {
    if (polling) return;
    polling = true;
    try {
      const closed = await closeStaleQuoteWorkflows();
      if (closed > 0) {
        logger.info({ closed }, "Automatically closed stale new quote leads");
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
