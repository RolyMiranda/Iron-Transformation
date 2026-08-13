import { pgTable, text, serial, timestamp, integer, boolean } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const homeGalleryImagesTable = pgTable("home_gallery_images", {
  id: serial("id").primaryKey(),
  imageUrl: text("image_url").notNull(),
  altText: text("alt_text").notNull(),
  sortOrder: integer("sort_order").notNull().default(0),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export const insertHomeGalleryImageSchema = createInsertSchema(homeGalleryImagesTable).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});
export type InsertHomeGalleryImage = z.infer<typeof insertHomeGalleryImageSchema>;
export type HomeGalleryImage = typeof homeGalleryImagesTable.$inferSelect;