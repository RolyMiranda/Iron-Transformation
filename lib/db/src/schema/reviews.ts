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
  // Retain historical columns found in existing databases so schema pushes do not drop stored SMS delivery data.
  smsSentAt: timestamp("sms_sent_at", { withTimezone: true }),
  smsMessageSid: text("sms_message_sid"),
  smsError: text("sms_error"),
  smsDeliveryStatus: text("sms_delivery_status"),
  smsDeliveredAt: timestamp("sms_delivered_at", { withTimezone: true }),
  smsLastAttemptAt: timestamp("sms_last_attempt_at", { withTimezone: true }),
  smsAttemptCount: integer("sms_attempt_count").notNull().default(0),
  initialSmsMessageSid: text("initial_sms_message_sid"),
  initialSmsDeliveryStatus: text("initial_sms_delivery_status"),
  initialSmsDeliveredAt: timestamp("initial_sms_delivered_at", { withTimezone: true }),
  reminderSmsMessageSid: text("reminder_sms_message_sid"),
  reminderSmsDeliveryStatus: text("reminder_sms_delivery_status"),
  reminderSmsDeliveredAt: timestamp("reminder_sms_delivered_at", { withTimezone: true }),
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
  // Retain historical templates from existing databases; schema pushes must not delete these saved values.
  initialSmsTemplate: text("initial_sms_template"),
  reminderSmsTemplate: text("reminder_sms_template"),
  reminderDelayDays: integer("reminder_delay_days").notNull().default(6),
  tokenLifetimeDays: integer("token_lifetime_days").notNull().default(30),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export const googleBusinessReviewsTable = pgTable("google_business_reviews", {
  id: serial("id").primaryKey(),
  remoteName: text("remote_name").notNull().unique(),
  locationName: text("location_name").notNull(),
  reviewerName: text("reviewer_name"),
  reviewerProfilePhotoUrl: text("reviewer_profile_photo_url"),
  starRating: integer("star_rating").notNull(),
  comment: text("comment"),
  reviewCreatedAt: timestamp("review_created_at", { withTimezone: true }),
  reviewUpdatedAt: timestamp("review_updated_at", { withTimezone: true }),
  moderationStatus: text("moderation_status").notNull().default("pending"), // pending | approved | hidden
  approvedAt: timestamp("approved_at", { withTimezone: true }),
  syncedAt: timestamp("synced_at", { withTimezone: true }).notNull().defaultNow(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const insertReviewRequestSchema = createInsertSchema(reviewRequestsTable).omit({ id: true, createdAt: true });
export type InsertReviewRequest = z.infer<typeof insertReviewRequestSchema>;
export type ReviewRequest = typeof reviewRequestsTable.$inferSelect;
export type GoogleBusinessReview = typeof googleBusinessReviewsTable.$inferSelect;
