import { pgTable, serial, text, timestamp, integer, jsonb, uniqueIndex, index } from "drizzle-orm/pg-core";

export const smsPreferencesTable = pgTable("sms_preferences", {
  id: serial("id").primaryKey(),
  phone: text("phone").notNull(),
  consentStatus: text("consent_status").notNull().default("unknown"), // unknown | subscribed | unsubscribed
  consentedAt: timestamp("consented_at", { withTimezone: true }),
  consentSource: text("consent_source"),
  consentVersion: text("consent_version"),
  optedOutAt: timestamp("opted_out_at", { withTimezone: true }),
  optedOutSource: text("opted_out_source"),
  language: text("language").notNull().default("en"),
  lastInboundAt: timestamp("last_inbound_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
}, (table) => ({
  phoneUnique: uniqueIndex("sms_preferences_phone_unique").on(table.phone),
}));

export const smsMessagesTable = pgTable("sms_messages", {
  id: serial("id").primaryKey(),
  dedupeKey: text("dedupe_key"),
  messageSid: text("message_sid"),
  toPhone: text("to_phone").notNull(),
  fromPhone: text("from_phone"),
  category: text("category").notNull().default("transactional"),
  eventType: text("event_type"),
  body: text("body").notNull(),
  status: text("status").notNull().default("queued"), // queued | sending | sent | delivered | read | failed | opted_out
  error: text("error"),
  attemptCount: integer("attempt_count").notNull().default(0),
  lastAttemptAt: timestamp("last_attempt_at", { withTimezone: true }),
  sentAt: timestamp("sent_at", { withTimezone: true }),
  deliveredAt: timestamp("delivered_at", { withTimezone: true }),
  failedAt: timestamp("failed_at", { withTimezone: true }),
  scheduledFor: timestamp("scheduled_for", { withTimezone: true }),
  metadata: jsonb("metadata").$type<Record<string, unknown>>().notNull().default({}),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
}, (table) => ({
  dedupeUnique: uniqueIndex("sms_messages_dedupe_unique").on(table.dedupeKey),
  sidIndex: index("sms_messages_sid_idx").on(table.messageSid),
  phoneCreatedIndex: index("sms_messages_phone_created_idx").on(table.toPhone, table.createdAt),
}));

export type SmsPreference = typeof smsPreferencesTable.$inferSelect;
export type SmsMessage = typeof smsMessagesTable.$inferSelect;