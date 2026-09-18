import { boolean, integer, jsonb, pgTable, serial, text, timestamp, uniqueIndex } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const gateCatalogTable = pgTable("gate_catalog", {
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
  developmentImageUrls: jsonb("development_image_urls").$type<string[]>().notNull().default([]),
  isActive: boolean("is_active").notNull().default(true),
  isFeatured: boolean("is_featured").notNull().default(false),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
}, (table) => ({
  codeUnique: uniqueIndex("gate_catalog_code_unique").on(table.code),
  slugUnique: uniqueIndex("gate_catalog_slug_unique").on(table.slug),
}));

export const insertGateCatalogSchema = createInsertSchema(gateCatalogTable).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertGateCatalog = z.infer<typeof insertGateCatalogSchema>;
export type GateCatalogItem = typeof gateCatalogTable.$inferSelect;