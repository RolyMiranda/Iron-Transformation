import {
  boolean,
  index,
  integer,
  jsonb,
  date,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { quotesTable } from "./quotes";

export type LauraVoiceMessage = {
  role: "user" | "assistant";
  content: string;
};

export type LauraVoiceLeadDraft = {
  customerName?: string;
  projectType?: string;
  phone?: string;
  notes?: string;
  siteAddress?: string;
  city?: string;
  siteState?: string;
  zipCode?: string;
};

export const lauraVoiceCallsTable = pgTable(
  "laura_voice_calls",
  {
    id: serial("id").primaryKey(),
    idempotencyKey: text("idempotency_key").notNull(),
    providerCallId: text("provider_call_id"),
    quoteId: integer("quote_id").references(() => quotesTable.id, { onDelete: "set null" }),
    automatedVoiceCallConsent: boolean("automated_voice_call_consent"),
    automatedVoiceCallConsentAt: timestamp("automated_voice_call_consent_at", { withTimezone: true }),
    callbackSourceCallId: text("callback_source_call_id"),
    direction: text("direction").notNull(),
    phone: text("phone").notNull(),
    status: text("status").notNull(),
    language: text("language").notNull().default("en"),
    messages: jsonb("messages").$type<LauraVoiceMessage[]>().notNull().default([]),
    summary: text("summary"),
    summaryEs: text("summary_es"),
    outcome: text("outcome"),
    transcript: text("transcript"),
    leadDraft: jsonb("lead_draft").$type<LauraVoiceLeadDraft | null>(),
    proposedAppointmentDate: date("proposed_appointment_date", { mode: "string" }),
    proposedAppointmentStartTime: text("proposed_appointment_start_time"),
    proposedAppointmentTimezone: text("proposed_appointment_timezone"),
    isImportant: boolean("is_important").notNull().default(false),
    reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
    followUpDueAt: timestamp("follow_up_due_at", { withTimezone: true }),
    followUpCompletedAt: timestamp("follow_up_completed_at", { withTimezone: true }),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
    durationSeconds: integer("duration_seconds"),
    attempts: integer("attempts").notNull().default(0),
    nextAttemptAt: timestamp("next_attempt_at", { withTimezone: true }),
    startedAt: timestamp("started_at", { withTimezone: true }),
    endedAt: timestamp("ended_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
  },
  (table) => [
    uniqueIndex("laura_voice_calls_idempotency_key_unique").on(table.idempotencyKey),
    uniqueIndex("laura_voice_calls_provider_call_id_unique").on(table.providerCallId),
    index("laura_voice_calls_status_next_attempt_idx").on(table.status, table.nextAttemptAt),
    index("laura_voice_calls_created_at_idx").on(table.createdAt),
    index("laura_voice_calls_follow_up_idx").on(table.followUpCompletedAt, table.followUpDueAt),
    index("laura_voice_calls_callback_source_idx").on(table.callbackSourceCallId),
  ],
);

export const insertLauraVoiceCallSchema = createInsertSchema(lauraVoiceCallsTable).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});
export type InsertLauraVoiceCall = z.infer<typeof insertLauraVoiceCallSchema>;
export type LauraVoiceCall = typeof lauraVoiceCallsTable.$inferSelect;