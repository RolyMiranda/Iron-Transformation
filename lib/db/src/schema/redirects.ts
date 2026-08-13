import { pgTable, text, serial, timestamp, boolean, integer } from "drizzle-orm/pg-core";

export const redirectsTable = pgTable("redirects", {
  id: serial("id").primaryKey(),
  fromPath: text("from_path").notNull().unique(),   // e.g. /old-page
  toPath: text("to_path").notNull(),                // e.g. /new-page or https://...
  isActive: boolean("is_active").notNull().default(true),
  hitCount: integer("hit_count").notNull().default(0),
  note: text("note"),                               // admin description
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export type Redirect = typeof redirectsTable.$inferSelect;
