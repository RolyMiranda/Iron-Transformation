import { pgTable, text, timestamp } from "drizzle-orm/pg-core";

// Internal idempotency markers used by the existing startup backfill.
// Keeping this table in the schema prevents Drizzle from treating it as
// an unknown table and proposing a destructive drop during validation.
export const startupMigrationMarkersTable = pgTable("startup_migration_markers", {
  name: text("name").primaryKey(),
  appliedAt: timestamp("applied_at", { withTimezone: true }).notNull().defaultNow(),
});