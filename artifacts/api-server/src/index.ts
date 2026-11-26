import app from "./app";
import { logger } from "./lib/logger";
import { startTrackingPoller } from "./lib/shipping";
import { runStartupMigrations } from "./lib/migrate";
import { startQuoteCleanupPoller } from "./lib/quoteCleanup";
import { startMarketingAutomationPoller } from "./lib/marketingAutomation";
import { startGoogleSheetSyncPoller } from "./lib/googleSheetsSync";
import { startQuoteAppointmentPoller } from "./lib/quoteAppointments";
import { startLauraVoiceCallSyncPoller, startLauraVoiceOutboundPoller } from "./lib/lauraVoice";
import { startQuoteAbandonmentPoller } from "./lib/quoteAbandonmentNotifier";
import { startTwilioMessagePoller } from "./lib/twilioMessaging";
import { startGoogleAdsLeadSyncPoller } from "./lib/googleAds";
import { startQuoteWorkflowAutomation } from "./lib/quoteWorkflowAutomation";
import { startConstructionRadarPoller } from "./lib/constructionRadar";
import { startRadarAutomationPoller } from "./lib/radarAutomation";
import { initWholesaleStripe } from "./lib/wholesaleStripe";
import { startWholesaleWorker } from "./lib/wholesaleWorker";

// PORT defaults to 3000 so the server starts on any host without extra config.
// Override with the PORT environment variable (recommended for production).
const rawPort = process.env["PORT"] ?? "3000";
const port = Number(rawPort);

if (Number.isNaN(port) || port <= 0) {
  throw new Error(`Invalid PORT value: "${rawPort}"`);
}

function startBackgroundServices() {
  void (async () => {
    try {
      await startTrackingPoller();
    } catch (error) {
      logger.error({ err: error }, "Shipping tracking poller failed to start");
    }

    startQuoteCleanupPoller();
    startMarketingAutomationPoller();
    startConstructionRadarPoller();
    startRadarAutomationPoller();
    startWholesaleWorker();
    startGoogleSheetSyncPoller();
    startGoogleAdsLeadSyncPoller();
    startQuoteAppointmentPoller();
    startLauraVoiceOutboundPoller();
    startLauraVoiceCallSyncPoller();
    startQuoteAbandonmentPoller();
    startQuoteWorkflowAutomation();
    await startTwilioMessagePoller();
  })();
}

// Run idempotent startup migrations before accepting traffic so that
// existing production databases receive any new schema columns.
runStartupMigrations()
  .then(() => initWholesaleStripe())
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

