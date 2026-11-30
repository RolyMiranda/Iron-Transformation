import { pgTable, serial, text, timestamp, boolean, real, jsonb, integer } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { productsTable } from "./products";

export type TechnicalSheetDimensions = {
  diameter?: number | null;
  width?: number | null;
  height?: number | null;
  depth?: number | null;
  thickness?: number | null;
};

export type TechnicalSheetAdditionalMeasurement = {
  label: string;
  value: string;
};

export const ornamentTechnicalSheetsTable = pgTable("ornament_technical_sheets", {
  id: serial("id").primaryKey(),
  internalCode: text("internal_code").notNull(),
  name: text("name").notNull(),
  pieceType: text("piece_type").notNull().default("Ornamento"),
  units: text("units").notNull().default("in"),
  dimensions: jsonb("dimensions").$type<TechnicalSheetDimensions>().notNull().default({}),
  additionalMeasurements: jsonb("additional_measurements")
    .$type<TechnicalSheetAdditionalMeasurement[]>()
    .notNull()
    .default([]),
  weight: real("weight"),
  tolerances: text("tolerances"),
  technicalDescription: text("technical_description"),
  materials: jsonb("materials").$type<string[]>().notNull().default([]),
  finishes: jsonb("finishes").$type<string[]>().notNull().default([]),
  processes: jsonb("processes").$type<string[]>().notNull().default([]),
  hardware: jsonb("hardware").$type<string[]>().notNull().default([]),
  fabricationNotes: text("fabrication_notes"),
  installationNotes: text("installation_notes"),
  internalNotes: text("internal_notes"),
  outlineSvgPath: text("outline_svg_path"),
  imageUrls: jsonb("image_urls").$type<string[]>().notNull().default([]),
  relatedProductId: integer("related_product_id").references(() => productsTable.id, { onDelete: "set null" }),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export const insertOrnamentTechnicalSheetSchema = createInsertSchema(ornamentTechnicalSheetsTable).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});
export type InsertOrnamentTechnicalSheet = z.infer<typeof insertOrnamentTechnicalSheetSchema>;
export type OrnamentTechnicalSheet = typeof ornamentTechnicalSheetsTable.$inferSelect;