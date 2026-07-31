import { pgTable, text, serial, timestamp, integer, boolean, jsonb } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const reviewRequestsTable = pgTable("review_requests", {
  id: serial("id").primaryKey(),
  token: text("token").notNull().unique(),
  orderId: integer("order_id").notNull(),
  customerName: text("customer_name").notNull(),
  customerEmail: text("customer_email").notNull(),
  customerPhone: text("customer_phone"),
  status: text("status").notNull().default("pending"), // pending | submitted
  rating: integer("rating"),
  reviewText: text("review_text"),
  isPublished: boolean("is_published").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const reviewSettingsTable = pgTable("review_settings", {
  id: serial("id").primaryKey(),
  googleReviewUrl: text("google_review_url"),
  platformOrder: jsonb("platform_order").$type<string[]>().notNull().default(["google", "facebook", "yelp"]),
  facebookUrl: text("facebook_url"),
  yelpUrl: text("yelp_url"),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export const insertReviewRequestSchema = createInsertSchema(reviewRequestsTable).omit({ id: true, createdAt: true });
export type InsertReviewRequest = z.infer<typeof insertReviewRequestSchema>;
export type ReviewRequest = typeof reviewRequestsTable.$inferSelect;
