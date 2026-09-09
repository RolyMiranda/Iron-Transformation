import { pgTable, text, serial, timestamp, integer, boolean, jsonb, uniqueIndex } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const reviewRequestsTable = pgTable("review_requests", {
  id: serial("id").primaryKey(),
  token: text("token").notNull().unique(),
  orderId: integer("order_id"),
  customerName: text("customer_name").notNull(),
  customerEmail: text("customer_email"),
  customerPhone: text("customer_phone"),
  orderType: text("order_type").notNull().default("project"), // project | shop
  campaignSource: text("campaign_source").notNull().default("order"), // order | manual
  projectType: text("project_type"),
  completedAt: timestamp("completed_at", { withTimezone: true }),
  status: text("status").notNull().default("pending"), // pending | sent | opened | reminder_sent | submitted | opted_out | closed
  rating: integer("rating"),
  reviewText: text("review_text"),
  isPublished: boolean("is_published").notNull().default(false),
  sendAfterAt: timestamp("send_after_at", { withTimezone: true }),
  tokenExpiresAt: timestamp("token_expires_at", { withTimezone: true }),
  reminderCount: integer("reminder_count").notNull().default(0),
  reminderSentAt: timestamp("reminder_sent_at", { withTimezone: true }),
  openedAt: timestamp("opened_at", { withTimezone: true }),
  googleClickedAt: timestamp("google_clicked_at", { withTimezone: true }),
  siteReviewClickedAt: timestamp("site_review_clicked_at", { withTimezone: true }),
  optOutAt: timestamp("opt_out_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => ({
  orderUnique: uniqueIndex("review_requests_order_unique").on(table.orderId),
}));

export const reviewSettingsTable = pgTable("review_settings", {
  id: serial("id").primaryKey(),
  googleReviewUrl: text("google_review_url"),
  guidePhrases: jsonb("guide_phrases").$type<Record<string, string[]>>().notNull().default({}),
  moduleEnabled: boolean("module_enabled").notNull().default(true),
  platformOrder: jsonb("platform_order").$type<string[]>().notNull().default(["google", "facebook", "yelp"]),
  facebookUrl: text("facebook_url"),
  yelpUrl: text("yelp_url"),
  projectDelayHours: integer("project_delay_hours").notNull().default(2),
  shopDelayDays: integer("shop_delay_days").notNull().default(3),
  reminderDelayDays: integer("reminder_delay_days").notNull().default(6),
  tokenLifetimeDays: integer("token_lifetime_days").notNull().default(30),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export const insertReviewRequestSchema = createInsertSchema(reviewRequestsTable).omit({ id: true, createdAt: true });
export type InsertReviewRequest = z.infer<typeof insertReviewRequestSchema>;
export type ReviewRequest = typeof reviewRequestsTable.$inferSelect;
