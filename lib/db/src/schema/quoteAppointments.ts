import { pgTable, serial, integer, text, timestamp, uniqueIndex } from "drizzle-orm/pg-core";

export const quoteAppointmentsTable = pgTable("quote_appointments", {
  id: serial("id").primaryKey(),
  quoteId: integer("quote_id").notNull(),
  bookingTokenHash: text("booking_token_hash").notNull(),
  inviteScheduledAt: timestamp("invite_scheduled_at", { withTimezone: true }).notNull(),
  inviteSentAt: timestamp("invite_sent_at", { withTimezone: true }),
  inviteMessageId: text("invite_message_id"),
  status: text("status").notNull().default("queued"),
  timezone: text("timezone").notNull().default("America/New_York"),
  durationMinutes: integer("duration_minutes").notNull().default(90),
  calendarId: text("calendar_id").notNull().default("primary"),
  appointmentStart: timestamp("appointment_start", { withTimezone: true }),
  appointmentEnd: timestamp("appointment_end", { withTimezone: true }),
  calendarEventId: text("calendar_event_id"),
  calendarEventUrl: text("calendar_event_url"),
  bookedAt: timestamp("booked_at", { withTimezone: true }),
  failureReason: text("failure_reason"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
}, (table) => ({
  quoteUnique: uniqueIndex("quote_appointments_quote_id_unique").on(table.quoteId),
  tokenUnique: uniqueIndex("quote_appointments_token_hash_unique").on(table.bookingTokenHash),
}));

export type QuoteAppointment = typeof quoteAppointmentsTable.$inferSelect;