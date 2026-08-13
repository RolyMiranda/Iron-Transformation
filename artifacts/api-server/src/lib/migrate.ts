/**
 * Idempotent startup migrations.
 *
 * Each statement uses IF NOT EXISTS / IF EXISTS so it is safe to run on
 * every server boot — on a fresh database nothing changes, on an existing
 * one the missing columns are added without touching data.
 *
 * Add new migrations at the END of the `MIGRATIONS` array. Never remove
 * or reorder existing entries so the log stays meaningful.
 */

import { pool } from "@workspace/db";
import { logger } from "./logger";

const MIGRATIONS: { name: string; sql: string }[] = [
  {
    name: "add_portfolio_map_neighborhood",
    sql: `ALTER TABLE portfolio_projects
            ADD COLUMN IF NOT EXISTS map_neighborhood TEXT,
            ADD COLUMN IF NOT EXISTS map_postal_code_partial TEXT;`,
  },
  {
    name: "add_quotes_chat_history_customer_name",
    sql: `ALTER TABLE quotes
            ADD COLUMN IF NOT EXISTS chat_history JSONB,
            ADD COLUMN IF NOT EXISTS customer_name TEXT;`,
  },
  {
    name: "add_marketing_contact_phone",
    sql: `ALTER TABLE marketing_contacts
            ADD COLUMN IF NOT EXISTS phone TEXT;`,
  },
];

export async function runStartupMigrations(): Promise<void> {
  const client = await pool.connect();
  try {
    for (const migration of MIGRATIONS) {
      try {
        await client.query(migration.sql);
        logger.debug({ migration: migration.name }, "Startup migration applied");
      } catch (err: unknown) {
        // Log but do not crash — the column may already exist in a form
        // that conflicts (e.g. a type mismatch). Let the server start and
        // surface the problem at query time with a clear error.
        logger.warn({ err, migration: migration.name }, "Startup migration warning");
      }
    }
  } finally {
    client.release();
  }
}
