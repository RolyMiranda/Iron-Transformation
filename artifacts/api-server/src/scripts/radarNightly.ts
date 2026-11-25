import { pool } from "@workspace/db";
import { runStartupMigrations } from "../lib/migrate";
import { runConstructionRadar } from "../lib/constructionRadar";
import { logger } from "../lib/logger";
import { queueRadarDailySummary, deliverRadarNotices } from "../lib/constructionRadarNotices";

try {
  await runStartupMigrations();
  if(process.argv.includes("--summary")) {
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
