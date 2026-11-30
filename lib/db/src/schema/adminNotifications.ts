import { jsonb, integer, pgTable, serial, text, timestamp, uniqueIndex, index } from "drizzle-orm/pg-core";

export const adminNotificationsTable = pgTable("admin_notifications", {
  id: serial("id").primaryKey(),
  type: text("type").notNull(),
  title: text("title").notNull(),
  body: text("body").notNull(),
  severity: text("severity").notNull().default("info"),
  href: text("href"),
  entityType: text("entity_type"),
  entityId: integer("entity_id"),
  metadata: jsonb("metadata").$type<Record<string, unknown>>().notNull().default({}),
  dedupeKey: text("dedupe_key"),
  readAt: timestamp("read_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => ({
  dedupeUnique: uniqueIndex("admin_notifications_dedupe_unique").on(table.dedupeKey),
  createdAtIndex: index("admin_notifications_created_at_idx").on(table.createdAt),
  unreadIndex: index("admin_notifications_unread_idx").on(table.readAt, table.createdAt),
}));

export type AdminNotification = typeof adminNotificationsTable.$inferSelect;