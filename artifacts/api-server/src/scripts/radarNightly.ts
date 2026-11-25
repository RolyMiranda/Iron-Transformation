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
    const result = await runConstructionRadar("nightly");
    logger.info({ result }, "Construction Radar nightly run finished");
    if ("errorCount" in result && result.errorCount) process.exitCode = 1;
  }
} catch (err) {
  logger.error({ err }, "Construction Radar nightly run failed");
  process.exitCode = 1;
} finally {
  await pool.end();
}
