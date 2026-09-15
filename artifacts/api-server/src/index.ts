import app from "./app";
import { logger } from "./lib/logger";
import { startTrackingPoller } from "./lib/shipping";
import { runStartupMigrations } from "./lib/migrate";
import { startQuoteCleanupPoller } from "./lib/quoteCleanup";
import { startMarketingAutomationPoller } from "./lib/marketingAutomation";

// PORT defaults to 3000 so the server starts on any host without extra config.
// Override with the PORT environment variable (recommended for production).
const rawPort = process.env["PORT"] ?? "3000";
const port = Number(rawPort);

if (Number.isNaN(port) || port <= 0) {
  throw new Error(`Invalid PORT value: "${rawPort}"`);
}

function startBackgroundServices() {
  void (async () => {
    // Stripe is optional for this application. Keep publishing and the
    // non-payment parts of the API independent from the connector/secrets
    // service until the business explicitly enables payments.
    if (process.env.STRIPE_SYNC_ENABLED === "true") {
      try {
        const { initializeStripeSync } = await import("./lib/stripeClient");
        await initializeStripeSync();
        logger.info("Stripe synchronization initialized");
      } catch (error) {
        // Third-party/database synchronization must not prevent the HTTP
        // service from becoming ready for the publishing health probe.
        logger.error({ err: error }, "Stripe initialization failed; continuing without startup sync");
      }
    } else {
      logger.info("Stripe synchronization disabled; skipping Stripe startup connection");
    }

    try {
      await startTrackingPoller();
    } catch (error) {
      logger.error({ err: error }, "Shipping tracking poller failed to start");
    }

    startQuoteCleanupPoller();
    startMarketingAutomationPoller();
  })();
}

// Run idempotent startup migrations before accepting traffic so that
// existing production databases receive any new schema columns.
runStartupMigrations()
  .then(() => {
    const server = app.listen(port, (err) => {
      if (err) {
        logger.error({ err }, "Error listening on port");
        process.exit(1);
      }
      logger.info({ port }, "Server listening");
      startBackgroundServices();
    });

    process.on("SIGTERM", () => {
      server.close(() => {
        logger.info("Server closed");
        process.exit(0);
      });
    });
  })
  .catch((err) => {
    logger.error({ err }, "Startup migrations failed; aborting");
    process.exit(1);
  });

