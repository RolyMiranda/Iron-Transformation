import { pgTable, serial, integer, text, timestamp, uniqueIndex } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const googleBusinessPostsTable = pgTable("google_business_posts", {
  id: serial("id").primaryKey(),
  projectId: integer("project_id").notNull(),
  locationName: text("location_name").notNull(),
  remotePostName: text("remote_post_name"),
  status: text("status").notNull().default("pending"),
  error: text("error"),
  attemptedAt: timestamp("attempted_at", { withTimezone: true }),
  publishedAt: timestamp("published_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
}, (table) => ({
  projectLocationUnique: uniqueIndex("google_business_posts_project_location_unique").on(table.projectId, table.locationName),
}));

export const insertGoogleBusinessPostSchema = createInsertSchema(googleBusinessPostsTable).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertGoogleBusinessPost = z.infer<typeof insertGoogleBusinessPostSchema>;
export type GoogleBusinessPost = typeof googleBusinessPostsTable.$inferSelect;