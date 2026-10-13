import { pgTable, serial, text, integer, timestamp, uniqueIndex } from "drizzle-orm/pg-core";

export const twilioSmsPreferencesTable = pgTable("twilio_sms_preferences", {
  id: serial("id").primaryKey(),
  phoneDigits: text("phone_digits").notNull(),
  optedOutAt: timestamp("opted_out_at", { withTimezone: true }).notNull(),
  source: text("source").notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => ({ phoneUnique: uniqueIndex("twilio_sms_preferences_phone_unique").on(table.phoneDigits) }));

export const twilioMessagesTable = pgTable("twilio_messages", {
  id: serial("id").primaryKey(),
  quoteId: integer("quote_id"),
  appointmentId: integer("appointment_id"),
  toPhone: text("to_phone").notNull(),
  channel: text("channel").notNull(),
  body: text("body").notNull(),
  mediaUrl: text("media_url"),
  status: text("status").notNull().default("queued"),
  scheduledAt: timestamp("scheduled_at", { withTimezone: true }),
  sentAt: timestamp("sent_at", { withTimezone: true }),
  providerMessageId: text("provider_message_id"),
  failureReason: text("failure_reason"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});
