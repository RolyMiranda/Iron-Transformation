import { pool } from "@workspace/db";
import { runStartupMigrations } from "../lib/migrate";
import { runConstructionRadar } from "../lib/constructionRadar";
import { logger } from "../lib/logger";
import { queueRadarDailySummary, deliverRadarNotices } from "../lib/constructionRadarNotices";
import { reclassifyRadarWorks, runRadarAutomation } from "../lib/radarAutomation";
import { verifyRadarAutomation } from "./radarAutomationCheck";

try {
  await runStartupMigrations();
  if(process.argv.includes("--verify-automation")) {
    logger.info({result:await verifyRadarAutomation()},"Radar automation safety checks passed");
  } else if(process.argv.includes("--classify-only")) {
    logger.info({result:await reclassifyRadarWorks(true)},"Iron opportunity classification finished");
  } else if(process.argv.includes("--qualify")) {
    logger.info({result:await runRadarAutomation(false,3)},"Radar business discovery finished");
  } else if(process.argv.includes("--summary")) {
    await queueRadarDailySummary();
    await deliverRadarNotices();
    logger.info("Construction Radar summary processing finished");
  } else {
    const selectedSources = process.argv.find(arg => arg.startsWith("--sources="))?.slice("--sources=".length).split(",").filter(Boolean);
    const result = await runConstructionRadar(process.argv.includes("--manual") ? "manual" : "nightly", selectedSources);
    logger.info({ result }, "Construction Radar nightly run finished");
    if ("errorCount" in result && result.errorCount) process.exitCode = 1;
  }
} catch (err) {
  logger.error({ err }, "Construction Radar nightly run failed");
  process.exitCode = 1;
} finally {
  await pool.end();
}
