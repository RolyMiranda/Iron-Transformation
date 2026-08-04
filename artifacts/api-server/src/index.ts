import app from "./app";
import { logger } from "./lib/logger";
import { initializeStripeSync } from "./lib/stripeClient";
import { startTrackingPoller } from "./lib/shipping";
import { startReviewAutomationPoller } from "./lib/reviewAutomation";

// PORT defaults to 3000 so the server starts on any host without extra config.
// Override with the PORT environment variable (recommended for production).
const rawPort = process.env["PORT"] ?? "3000";
const port = Number(rawPort);

if (Number.isNaN(port) || port <= 0) {
  throw new Error(`Invalid PORT value: "${rawPort}"`);
}

async function start() {
  try {
    await initializeStripeSync();
    await startTrackingPoller();
    startReviewAutomationPoller();
  } catch (error) {
    logger.error({ err: error }, "Stripe initialization failed");
    process.exit(1);
  }

  app.listen(port, (err) => {
    if (err) {
      logger.error({ err }, "Error listening on port");
      process.exit(1);
    }
    logger.info({ port }, "Server listening");
  });
}

void start();
