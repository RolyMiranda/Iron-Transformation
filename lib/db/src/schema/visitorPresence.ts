import { index, pgTable, text, timestamp } from "drizzle-orm/pg-core";

/**
 * Ephemeral, anonymous visitor presence. This table intentionally contains no
 * IP address, account identifier, contact data, or free-form location data.
 */
export const visitorPresenceTable = pgTable("visitor_presence", {
  sessionId: text("session_id").primaryKey(),
  currentPath: text("current_path").notNull(),
  locationArea: text("location_area").notNull().default("unknown"),
  lastSeenAt: timestamp("last_seen_at", { withTimezone: true }).notNull().defaultNow(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => ({
  lastSeenAtIndex: index("visitor_presence_last_seen_at_idx").on(table.lastSeenAt),
  currentPathIndex: index("visitor_presence_current_path_idx").on(table.currentPath),
  locationAreaIndex: index("visitor_presence_location_area_idx").on(table.locationArea),
}));

export type VisitorPresence = typeof visitorPresenceTable.$inferSelect;