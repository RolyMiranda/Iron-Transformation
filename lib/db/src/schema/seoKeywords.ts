import { pgTable, serial, text, timestamp, boolean, integer } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const seoKeywordTargetsTable = pgTable("seo_keyword_targets", {
  id: serial("id").primaryKey(),
  keyword: text("keyword").notNull(),
  language: text("language").notNull().default("en"),
  intent: text("intent").notNull().default("commercial"),
  serviceSlug: text("service_slug"),
  city: text("city"),
  pageSlug: text("page_slug").notNull(),
  priority: text("priority").notNull().default("medium"),
  role: text("role").notNull().default("supporting"),
  source: text("source").notNull().default("manual"),
  sourceRecommendationId: integer("source_recommendation_id"),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export const insertSeoKeywordTargetSchema = createInsertSchema(seoKeywordTargetsTable).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type SeoKeywordTarget = typeof seoKeywordTargetsTable.$inferSelect;
export type InsertSeoKeywordTarget = z.infer<typeof insertSeoKeywordTargetSchema>;