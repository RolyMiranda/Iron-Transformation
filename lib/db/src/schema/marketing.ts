import { pgTable, serial, text, timestamp, boolean, integer, uniqueIndex, jsonb, index, date } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const marketingContactsTable = pgTable("marketing_contacts", {
  id: serial("id").primaryKey(),
  email: text("email").notNull(),
  name: text("name"),
  company: text("company"),
  phone: text("phone"),
  city: text("city"),
  state: text("state").notNull().default("FL"),
  source: text("source").notNull().default("admin"),
  sourceUrl: text("source_url"),
  researchGroup: text("research_group").notNull().default("other"),
  consentStatus: text("consent_status").notNull().default("unknown"), // subscribed | unknown | unsubscribed
  consentSource: text("consent_source"),
  consentedAt: timestamp("consented_at", { withTimezone: true }),
  unsubscribedAt: timestamp("unsubscribed_at", { withTimezone: true }),
  radarStatus: text("radar_status").notNull().default("pending"), // pending | approved | dismissed | contacted | replied | do_not_contact
  deliverabilityStatus: text("deliverability_status").notNull().default("unknown"), // unknown | deliverable | bounced
  approvedAt: timestamp("approved_at", { withTimezone: true }),
  lastVerifiedAt: timestamp("last_verified_at", { withTimezone: true }),
  lastContactedAt: timestamp("last_contacted_at", { withTimezone: true }),
  bouncedAt: timestamp("bounced_at", { withTimezone: true }),
  notes: text("notes"),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
}, (table) => ({
  emailUnique: uniqueIndex("marketing_contacts_email_unique").on(table.email),
  radarStatusIndex: index("marketing_contacts_radar_status_idx").on(table.radarStatus),
}));

export const marketingTemplatesTable = pgTable("marketing_templates", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  subject: text("subject").notNull(),
  preheader: text("preheader"),
  htmlBody: text("html_body").notNull(),
  textBody: text("text_body"),
  category: text("category").notNull().default("general"),
  isSystem: boolean("is_system").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export const marketingCampaignsTable = pgTable("marketing_campaigns", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  subject: text("subject").notNull(),
  htmlBody: text("html_body").notNull(),
  textBody: text("text_body"),
  status: text("status").notNull().default("draft"), // draft | scheduled | sending | sent | failed
  audience: text("audience").notNull().default("subscribed"),
  scheduledAt: timestamp("scheduled_at", { withTimezone: true }),
  sentAt: timestamp("sent_at", { withTimezone: true }),
  totalRecipients: integer("total_recipients").notNull().default(0),
  deliveredCount: integer("delivered_count").notNull().default(0),
  failedCount: integer("failed_count").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export const marketingCampaignRecipientsTable = pgTable("marketing_campaign_recipients", {
  id: serial("id").primaryKey(),
  campaignId: integer("campaign_id").notNull(),
  contactId: integer("contact_id").notNull(),
  status: text("status").notNull().default("queued"), // queued | sent | delivered | bounced | complained | failed
  providerMessageId: text("provider_message_id"),
  error: text("error"),
  sentAt: timestamp("sent_at", { withTimezone: true }),
  deliveredAt: timestamp("delivered_at", { withTimezone: true }),
  bouncedAt: timestamp("bounced_at", { withTimezone: true }),
  openedAt: timestamp("opened_at", { withTimezone: true }),
  openCount: integer("open_count").notNull().default(0),
  lastOpenedAt: timestamp("last_opened_at", { withTimezone: true }),
  responseStatus: text("response_status").notNull().default("no_response"), // no_response | replied | interested | not_interested | converted
  responseNote: text("response_note"),
  respondedAt: timestamp("responded_at", { withTimezone: true }),
  followUpDate: date("follow_up_date", { mode: "string" }),
}, (table) => ({
  campaignContactUnique: uniqueIndex("marketing_campaign_recipient_unique").on(table.campaignId, table.contactId),
}));

export const marketingAutomationRunsTable = pgTable("marketing_automation_runs", {
  id: serial("id").primaryKey(),
  runKey: text("run_key").notNull(),
  status: text("status").notNull().default("running"), // running | completed | skipped | failed
  campaignId: integer("campaign_id"),
  scheduledFor: timestamp("scheduled_for", { withTimezone: true }).notNull(),
  startedAt: timestamp("started_at", { withTimezone: true }).notNull().defaultNow(),
  completedAt: timestamp("completed_at", { withTimezone: true }),
  selectedContactIds: jsonb("selected_contact_ids").notNull().default([]),
  selectedCount: integer("selected_count").notNull().default(0),
  sentCount: integer("sent_count").notNull().default(0),
  failedCount: integer("failed_count").notNull().default(0),
  error: text("error"),
}, (table) => ({
  runKeyUnique: uniqueIndex("marketing_automation_run_key_unique").on(table.runKey),
}));

export const marketingLeadRadarQueueTable = pgTable("marketing_lead_radar_queue", {
  id: serial("id").primaryKey(),
  queueDate: text("queue_date").notNull(),
  contactId: integer("contact_id").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => ({
  queueContactUnique: uniqueIndex("marketing_lead_radar_queue_contact_unique").on(table.contactId),
  queueDateIndex: index("marketing_lead_radar_queue_date_idx").on(table.queueDate, table.createdAt),
}));

export const marketingLeadRadarEventsTable = pgTable("marketing_lead_radar_events", {
  id: serial("id").primaryKey(),
  contactId: integer("contact_id").notNull(),
  eventType: text("event_type").notNull(), // status_change | outreach_sent | outreach_failed | provider_delivered | provider_bounced | provider_complained | provider_replied
  fromStatus: text("from_status"),
  toStatus: text("to_status"),
  note: text("note"),
  subject: text("subject"),
  providerMessageId: text("provider_message_id"),
  error: text("error"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => ({
  contactCreatedIndex: index("marketing_lead_radar_events_contact_created_idx").on(table.contactId, table.createdAt),
  createdIndex: index("marketing_lead_radar_events_created_idx").on(table.createdAt),
}));

export const marketingEmailProviderEventsTable = pgTable("marketing_email_provider_events", {
  id: serial("id").primaryKey(),
  providerEventId: text("provider_event_id").notNull(),
  eventType: text("event_type").notNull(),
  providerMessageId: text("provider_message_id"),
  processedAt: timestamp("processed_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => ({
  providerEventUnique: uniqueIndex("marketing_email_provider_events_event_unique").on(table.providerEventId),
  providerMessageIndex: index("marketing_email_provider_events_message_idx").on(table.providerMessageId),
}));

export const insertMarketingContactSchema = createInsertSchema(marketingContactsTable).omit({
  id: true, createdAt: true, updatedAt: true,
});
export const insertMarketingTemplateSchema = createInsertSchema(marketingTemplatesTable).omit({
  id: true, createdAt: true, updatedAt: true,
});
export const insertMarketingCampaignSchema = createInsertSchema(marketingCampaignsTable).omit({
  id: true, createdAt: true, updatedAt: true, sentAt: true, totalRecipients: true, deliveredCount: true, failedCount: true,
});

export type MarketingContact = typeof marketingContactsTable.$inferSelect;
export type MarketingTemplate = typeof marketingTemplatesTable.$inferSelect;
export type MarketingCampaign = typeof marketingCampaignsTable.$inferSelect;
export type MarketingAutomationRun = typeof marketingAutomationRunsTable.$inferSelect;
export type MarketingLeadRadarQueue = typeof marketingLeadRadarQueueTable.$inferSelect;
export type MarketingLeadRadarEvent = typeof marketingLeadRadarEventsTable.$inferSelect;
export type MarketingEmailProviderEvent = typeof marketingEmailProviderEventsTable.$inferSelect;
export type InsertMarketingContact = z.infer<typeof insertMarketingContactSchema>;