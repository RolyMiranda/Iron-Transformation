import { boolean, integer, pgTable, serial, text, timestamp, uniqueIndex, jsonb } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const stairRailingCatalogTable = pgTable("stair_railing_catalog", {
  id: serial("id").primaryKey(),
  code: text("code").notNull(),
  name: text("name").notNull(),
  nameEn: text("name_en"),
  nameEs: text("name_es"),
  slug: text("slug").notNull(),
  descriptionEn: text("description_en"),
  descriptionEs: text("description_es"),
  detailsEn: text("details_en"),
  detailsEs: text("details_es"),
  material: text("material"),
  imageUrl: text("image_url").notNull(),
  detailImageUrls: jsonb("detail_image_urls").$type<string[]>().notNull().default([]),
  constructionPlanObjectPath: text("construction_plan_object_path"),
  constructionPlanOriginalName: text("construction_plan_original_name"),
  constructionPlanContentType: text("construction_plan_content_type"),
  constructionPlanSize: integer("construction_plan_size"),
  isActive: boolean("is_active").notNull().default(true),
  isFeatured: boolean("is_featured").notNull().default(false),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
}, (table) => ({
  codeUnique: uniqueIndex("stair_railing_catalog_code_unique").on(table.code),
  slugUnique: uniqueIndex("stair_railing_catalog_slug_unique").on(table.slug),
}));

export const insertStairRailingCatalogSchema = createInsertSchema(stairRailingCatalogTable).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertStairRailingCatalog = z.infer<typeof insertStairRailingCatalogSchema>;
export type StairRailingCatalogItem = typeof stairRailingCatalogTable.$inferSelect;