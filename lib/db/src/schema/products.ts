import { pgTable, text, serial, timestamp, boolean, real, jsonb, uniqueIndex, integer } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const MERCHANT_CENTER_PICKUP_SLA_VALUES = [
  "same_day",
  "next_day",
  "2-day",
  "3-day",
  "4-day",
  "5-day",
  "6-day",
  "multi-week",
] as const;
export type MerchantCenterPickupSla = typeof MERCHANT_CENTER_PICKUP_SLA_VALUES[number];

export type ProductTechnicalSpecs = {
  units?: "in" | "cm" | "mm";
  pieceType?: string;
  dimensions?: {
    diameter?: number | null;
    width?: number | null;
    height?: number | null;
    depth?: number | null;
    thickness?: number | null;
  };
  additionalMeasurements?: Array<{ label: string; value: string }>;
  weight?: number | null;
  tolerances?: string | null;
  technicalDescription?: string | null;
  materials?: string[];
  finishes?: string[];
  processes?: string[];
  hardware?: string[];
  fabricationNotes?: string | null;
  installationNotes?: string | null;
  internalNotes?: string | null;
};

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
  isUpcoming: boolean("is_upcoming").notNull().default(false),
  pickupOnly: boolean("pickup_only").notNull().default(false),
  pickupSla: text("pickup_sla").$type<MerchantCenterPickupSla>(),
  inventoryQuantity: integer("inventory_quantity"),
  shippingPackageType: text("shipping_package_type"),
  shippingWeightOz: real("shipping_weight_oz"),
  shippingLengthIn: real("shipping_length_in"),
  shippingWidthIn: real("shipping_width_in"),
  shippingHeightIn: real("shipping_height_in"),
  shippingNotes: text("shipping_notes"),
  sku: text("sku"),
  brand: text("brand"),
  gtin: text("gtin"),
  mpn: text("mpn"),
  identifierExists: boolean("identifier_exists").notNull().default(false),
  condition: text("condition").notNull().default("new"),
  availability: text("availability").notNull().default("in_stock"),
  googleProductCategory: text("google_product_category"),
  productType: text("product_type"),
  merchantShippingLabel: text("merchant_shipping_label"),
  descriptionEn: text("description_en"),
  descriptionEs: text("description_es"),
  technicalSpecs: jsonb("technical_specs").$type<ProductTechnicalSpecs>(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
}, (table) => ({
  slugUnique: uniqueIndex("products_slug_unique").on(table.slug),
  skuUnique: uniqueIndex("products_sku_unique").on(table.sku),
}));

export const insertProductSchema = createInsertSchema(productsTable).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertProduct = z.infer<typeof insertProductSchema>;
export type Product = typeof productsTable.$inferSelect;
