import { createInsertSchema } from "drizzle-zod";
import { index, integer, jsonb, pgTable, serial, text, timestamp, uniqueIndex } from "drizzle-orm/pg-core";
import { z } from "zod/v4";

export type SeoContentSnapshot = {
  content: Record<string, unknown>;
  seoTitleEn: string | null;
  seoTitleEs: string | null;
  seoDescriptionEn: string | null;
  seoDescriptionEs: string | null;
};

export const seoContentDraftVersionsTable = pgTable(
  "seo_content_draft_versions",
  {
    id: serial("id").primaryKey(),
    pageSlug: text("page_slug").notNull(),
    version: integer("version").notNull(),
    status: text("status").notNull().default("draft"),
    title: text("title").notNull(),
    content: jsonb("content").$type<Record<string, unknown>>().notNull().default({}),
    seoTitleEn: text("seo_title_en"),
    seoTitleEs: text("seo_title_es"),
    seoDescriptionEn: text("seo_description_en"),
    seoDescriptionEs: text("seo_description_es"),
    evidence: jsonb("evidence").$type<string[]>().notNull().default([]),
    baseSnapshot: jsonb("base_snapshot").$type<SeoContentSnapshot>().notNull(),
    baseHash: text("base_hash").notNull(),
    contentHash: text("content_hash").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    approvedAt: timestamp("approved_at", { withTimezone: true }),
    publishedAt: timestamp("published_at", { withTimezone: true }),
    rolledBackAt: timestamp("rolled_back_at", { withTimezone: true }),
  },
  (table) => ({
    pageVersionUnique: uniqueIndex("seo_content_draft_versions_page_version_unique").on(table.pageSlug, table.version),
    pageCreatedIdx: index("seo_content_draft_versions_page_created_idx").on(table.pageSlug, table.createdAt),
  }),
);

export const insertSeoContentDraftVersionSchema = createInsertSchema(seoContentDraftVersionsTable).omit({
  id: true,
  createdAt: true,
  approvedAt: true,
  publishedAt: true,
  rolledBackAt: true,
});

export type InsertSeoContentDraftVersion = z.infer<typeof insertSeoContentDraftVersionSchema>;
export type SeoContentDraftVersion = typeof seoContentDraftVersionsTable.$inferSelect;
