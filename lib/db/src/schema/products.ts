import { pgTable, text, serial, timestamp, boolean, real, jsonb, uniqueIndex, integer } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const productsTable = pgTable("products", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  slug: text("slug"),
  category: text("category").notNull(),
  style: text("style").notNull(),
  material: text("material").notNull(),
  finish: text("finish").notNull(),
  description: text("description"),
  price: real("price"),
  pricePerFt: real("price_per_ft"),
  imageUrls: jsonb("image_urls").$type<string[]>().notNull().default([]),
  isCustom: boolean("is_custom").notNull().default(false),
  isActive: boolean("is_active").notNull().default(true),
  specs: text("specs"),
  isFeatured: boolean("is_featured").notNull().default(false),
  isShopItem: boolean("is_shop_item").notNull().default(false),
  pickupOnly: boolean("pickup_only").notNull().default(false),
  inventoryQuantity: integer("inventory_quantity"),
  shippingPackageType: text("shipping_package_type"),
  shippingWeightOz: real("shipping_weight_oz"),
  shippingLengthIn: real("shipping_length_in"),
  shippingWidthIn: real("shipping_width_in"),
  shippingHeightIn: real("shipping_height_in"),
  shippingNotes: text("shipping_notes"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
}, (table) => ({
  slugUnique: uniqueIndex("products_slug_unique").on(table.slug),
}));

export const insertProductSchema = createInsertSchema(productsTable).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertProduct = z.infer<typeof insertProductSchema>;
export type Product = typeof productsTable.$inferSelect;
