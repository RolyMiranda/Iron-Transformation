import { pgTable, text, serial, timestamp, real, integer, jsonb } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const quotesTable = pgTable("quotes", {
  id: serial("id").primaryKey(),
  orderId: integer("order_id"),
  customerName: text("customer_name").notNull(),
  customerEmail: text("customer_email"),
  customerPhone: text("customer_phone"),
  siteAddress: text("site_address"),
  city: text("city"),
  siteState: text("site_state"),
  zipCode: text("zip_code"),
  projectType: text("project_type").notNull(),
  gateCatalogCode: text("gate_catalog_code"),
  gateCatalogName: text("gate_catalog_name"),
  fenceCatalogCode: text("fence_catalog_code"),
  fenceCatalogName: text("fence_catalog_name"),
  stairRailingCatalogCode: text("stair_railing_catalog_code"),
  stairRailingCatalogName: text("stair_railing_catalog_name"),
  style: text("style"),
  material: text("material"),
  finish: text("finish"),
  finishColorHex: text("finish_color_hex"),
  width: real("width"),
  height: real("height"),
  sections: integer("sections"),
  fulfillmentOption: text("fulfillment_option").notNull().default("installation"),
  serviceZone: text("service_zone"),
  travelMiles: real("travel_miles"),
  travelMinutes: integer("travel_minutes"),
  plannedVisits: integer("planned_visits"),
  travelCharge: real("travel_charge"),
  estimatedMin: real("estimated_min"),
  estimatedMax: real("estimated_max"),
  status: text("status").notNull().default("pending"),
  notes: text("notes"),
  adminNotes: text("admin_notes"),
  reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
  reviewedBy: text("reviewed_by"),
  contactPreference: text("contact_preference").notNull().default("email"),
  pageSource: text("page_source"),
  imageUrls: jsonb("image_urls").$type<string[]>().notNull().default([]),
  chatHistory: jsonb("chat_history").$type<Array<{ role: "user" | "assistant"; content: string }>>(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export const insertQuoteSchema = createInsertSchema(quotesTable).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertQuote = z.infer<typeof insertQuoteSchema>;
export type Quote = typeof quotesTable.$inferSelect;
