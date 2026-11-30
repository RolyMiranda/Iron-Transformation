import { pgTable, text, serial, timestamp, boolean, integer, jsonb, uniqueIndex, real } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const portfolioTable = pgTable("portfolio_projects", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  titleEn: text("title_en"),
  titleEs: text("title_es"),
  slug: text("slug"),
  type: text("type").notNull(),
  style: text("style").notNull(),
  material: text("material").notNull(),
  city: text("city").notNull(),
  description: text("description"),
  descriptionEn: text("description_en"),
  descriptionEs: text("description_es"),
  challenge: text("challenge"),
  showroomSceneId: text("showroom_scene_id"),
  showroomHotspotId: text("showroom_hotspot_id"),
  showroomPinIds: jsonb("showroom_pin_ids").$type<string[]>().notNull().default([]),
  showroomImageViews: jsonb("showroom_image_views").$type<Array<{
    imageUrl: string;
    type: "product" | "installed" | "details" | "assembly" | "pattern" | "unknown";
  }>>().notNull().default([]),
  galleryImages: jsonb("gallery_images").$type<string[]>().notNull().default([]),
  beforeImages: jsonb("before_images").$type<string[]>().notNull().default([]),
  afterImages: jsonb("after_images").$type<string[]>().notNull().default([]),
  isAwarded: boolean("is_awarded").notNull().default(false),
  relatedProductId: integer("related_product_id"),
  installationStatus: text("installation_status").notNull().default("planned"),
  completedAt: timestamp("completed_at", { withTimezone: true }),
  mapPublished: boolean("map_published").notNull().default(false),
  mapAddress: text("map_address"),
  mapNeighborhood: text("map_neighborhood"),
  mapPostalCodePartial: text("map_postal_code_partial"),
  mapLatitude: real("map_latitude"),
  mapLongitude: real("map_longitude"),
  mapTitle: text("map_title"),
  mapDescription: text("map_description"),
  mapImageUrl: text("map_image_url"),
  googleMapsUrl: text("google_maps_url"),
  mapSeoTitle: text("map_seo_title"),
  mapSeoDescription: text("map_seo_description"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
}, (table) => ({
  slugUnique: uniqueIndex("portfolio_projects_slug_unique").on(table.slug),
}));

export const insertPortfolioSchema = createInsertSchema(portfolioTable).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertPortfolio = z.infer<typeof insertPortfolioSchema>;
export type PortfolioProject = typeof portfolioTable.$inferSelect;
