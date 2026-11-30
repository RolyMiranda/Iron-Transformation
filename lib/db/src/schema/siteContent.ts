import {
  boolean,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
  primaryKey,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { portfolioTable } from "./portfolio";

export type LocalizedSiteText = {
  en: string;
  es: string;
};

export type SitePageContent = Record<string, unknown>;

export const sitePagesTable = pgTable(
  "site_pages",
  {
    id: serial("id").primaryKey(),
    pageType: text("page_type").notNull(),
    slug: text("slug").notNull(),
    nameEn: text("name_en").notNull(),
    nameEs: text("name_es").notNull(),
    seoTitleEn: text("seo_title_en"),
    seoTitleEs: text("seo_title_es"),
    seoDescriptionEn: text("seo_description_en"),
    seoDescriptionEs: text("seo_description_es"),
    canonicalPath: text("canonical_path").notNull(),
    content: jsonb("content").$type<SitePageContent>().notNull().default({}),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (table) => ({
    slugUnique: uniqueIndex("site_pages_slug_unique").on(table.slug),
  }),
);

export const sitePageProjectsTable = pgTable(
  "site_page_projects",
  {
    pageId: integer("page_id")
      .notNull()
      .references(() => sitePagesTable.id, { onDelete: "cascade" }),
    projectId: integer("project_id")
      .notNull()
      .references(() => portfolioTable.id, { onDelete: "cascade" }),
    sortOrder: integer("sort_order").notNull().default(0),
    isFeatured: boolean("is_featured").notNull().default(false),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    pageProjectPk: primaryKey({ columns: [table.pageId, table.projectId] }),
  }),
);

export const insertSitePageSchema = createInsertSchema(sitePagesTable).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertSitePage = z.infer<typeof insertSitePageSchema>;
export type SitePage = typeof sitePagesTable.$inferSelect;
export type SitePageProject = typeof sitePageProjectsTable.$inferSelect;