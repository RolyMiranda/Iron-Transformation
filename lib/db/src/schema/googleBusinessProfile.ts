import { pgTable, serial, integer, text, timestamp, uniqueIndex } from "drizzle-orm/pg-core";

export const googleBusinessProfilePostsTable = pgTable("google_business_profile_posts", {
  id: serial("id").primaryKey(),
  portfolioProjectId: integer("portfolio_project_id").notNull(),
  googlePostName: text("google_post_name"),
  status: text("status").notNull().default("not_published"),
  errorMessage: text("error_message"),
  publishedAt: timestamp("published_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => ({
  projectUnique: uniqueIndex("google_business_profile_posts_project_unique").on(table.portfolioProjectId),
}));

export type GoogleBusinessProfilePost = typeof googleBusinessProfilePostsTable.$inferSelect;