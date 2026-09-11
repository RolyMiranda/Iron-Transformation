import { boolean, integer, pgTable, serial, text, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const homeReelsTable = pgTable("home_reels", {
  id: serial("id").primaryKey(),
  videoUrl: text("video_url").notNull(),
  posterUrl: text("poster_url"),
  titleEn: text("title_en"),
  titleEs: text("title_es"),
  descriptionEn: text("description_en"),
  descriptionEs: text("description_es"),
  category: text("category").notNull().default("Workshop"),
  language: text("language").notNull().default("both"),
  sortOrder: integer("sort_order").notNull().default(0),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export const insertHomeReelSchema = createInsertSchema(homeReelsTable).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});
export type InsertHomeReel = z.infer<typeof insertHomeReelSchema>;
export type HomeReel = typeof homeReelsTable.$inferSelect;