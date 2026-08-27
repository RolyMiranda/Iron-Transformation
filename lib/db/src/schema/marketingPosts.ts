import { boolean, integer, pgTable, serial, text, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const marketingPostsTable = pgTable("home_marketing_posts", {
  id: serial("id").primaryKey(),
  imageUrl: text("image_url").notNull(),
  altText: text("alt_text").notNull(),
  language: text("language").notNull().default("both"),
  labelEn: text("label_en"),
  labelEs: text("label_es"),
  titleEn: text("title_en"),
  titleEs: text("title_es"),
  descriptionEn: text("description_en"),
  descriptionEs: text("description_es"),
  ctaEn: text("cta_en"),
  ctaEs: text("cta_es"),
  href: text("href"),
  sortOrder: integer("sort_order").notNull().default(0),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export const insertMarketingPostSchema = createInsertSchema(marketingPostsTable).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});
export type InsertMarketingPost = z.infer<typeof insertMarketingPostSchema>;
export type MarketingPost = typeof marketingPostsTable.$inferSelect;