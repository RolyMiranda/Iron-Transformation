import { boolean, integer, jsonb, pgTable, real, serial, text, timestamp, uniqueIndex } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const doorModelsTable = pgTable("door_models", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  slug: text("slug").notNull(),
  doorType: text("door_type").notNull().default("double"),
  descriptionEn: text("description_en"),
  descriptionEs: text("description_es"),
  imageUrls: jsonb("image_urls").$type<string[]>().notNull().default([]),
  basePrice: real("base_price"),
  isActive: boolean("is_active").notNull().default(true),
  isFeatured: boolean("is_featured").notNull().default(false),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
}, (table) => ({
  slugUnique: uniqueIndex("door_models_slug_unique").on(table.slug),
}));

export const doorOptionsTable = pgTable("door_options", {
  id: serial("id").primaryKey(),
  optionType: text("option_type").notNull().default("glass"),
  name: text("name").notNull(),
  slug: text("slug").notNull(),
  descriptionEn: text("description_en"),
  descriptionEs: text("description_es"),
  thickness: text("thickness"),
  priceAdjustment: real("price_adjustment"),
  imageUrl: text("image_url"),
  isActive: boolean("is_active").notNull().default(true),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
}, (table) => ({
  slugUnique: uniqueIndex("door_options_slug_unique").on(table.slug),
}));

export const insertDoorModelSchema = createInsertSchema(doorModelsTable).omit({ id: true, createdAt: true, updatedAt: true });
export const insertDoorOptionSchema = createInsertSchema(doorOptionsTable).omit({ id: true, createdAt: true, updatedAt: true });

export type InsertDoorModel = z.infer<typeof insertDoorModelSchema>;
export type InsertDoorOption = z.infer<typeof insertDoorOptionSchema>;
export type DoorModel = typeof doorModelsTable.$inferSelect;
export type DoorOption = typeof doorOptionsTable.$inferSelect;