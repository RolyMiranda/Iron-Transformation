import { boolean, pgTable, text, serial, timestamp, real, integer, jsonb } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const quotesTable = pgTable("quotes", {
  id: serial("id").primaryKey(),
  orderId: integer("order_id"),
  customerName: text("customer_name").notNull(),
  customerEmail: text("customer_email").notNull(),
  customerPhone: text("customer_phone"),
  city: text("city"),
  zipCode: text("zip_code"),
  projectType: text("project_type").notNull(),
  style: text("style").notNull(),
  material: text("material").notNull(),
  finish: text("finish").notNull(),
  width: real("width"),
  height: real("height"),
  sections: integer("sections"),
  estimatedMin: real("estimated_min"),
  estimatedMax: real("estimated_max"),
  status: text("status").notNull().default("pending"),
  notes: text("notes"),
  adminNotes: text("admin_notes"),
  reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
  reviewedBy: text("reviewed_by"),
  contactPreference: text("contact_preference").notNull().default("email"),
  smsConsent: boolean("sms_consent").notNull().default(false),
  smsConsentAt: timestamp("sms_consent_at", { withTimezone: true }),
  smsConsentSource: text("sms_consent_source"),
  smsConsentVersion: text("sms_consent_version"),
  pageSource: text("page_source"),
  imageUrls: jsonb("image_urls").$type<string[]>().notNull().default([]),
  chatHistory: jsonb("chat_history").$type<Array<{ role: "user" | "assistant"; content: string }>>(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export const insertQuoteSchema = createInsertSchema(quotesTable).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertQuote = z.infer<typeof insertQuoteSchema>;
export type Quote = typeof quotesTable.$inferSelect;
