import { pgTable, serial, text, integer, doublePrecision, boolean, timestamp, jsonb, uniqueIndex, index } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const radarJurisdictionsTable = pgTable("radar_jurisdictions", {
  id: text("id").primaryKey(), name: text("name").notNull(), sourceUrl: text("source_url").notNull(),
  coverage: text("coverage").notNull(), status: text("status").notNull().default("pending"),
  detail: text("detail").notNull().default(""), failures: integer("failures").notNull().default(0),
  lastAttemptAt: timestamp("last_attempt_at", { withTimezone: true }),
  lastSuccessAt: timestamp("last_success_at", { withTimezone: true }),
  newestPermitAt: timestamp("newest_permit_at", { withTimezone: true }),
});
export const radarContractorsTable = pgTable("radar_contractors", {
  id: serial("id").primaryKey(), name: text("name").notNull(), license: text("license"),
  city: text("city").notNull().default(""), email: text("email"), phone: text("phone"), website: text("website"),
  sourceUrl: text("source_url").notNull(), status: text("status").notNull().default("new"),
  emailVerified: boolean("email_verified").notNull().default(false), crmLeadId: integer("crm_lead_id"),
  contactSourceUrl: text("contact_source_url"), contactCheckedAt: timestamp("contact_checked_at", {withTimezone:true}),
  automationDetail: text("automation_detail").notNull().default(""),
  outreachCampaignId: integer("outreach_campaign_id"),
  verifiedAt: timestamp("verified_at", { withTimezone: true }).notNull().defaultNow(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, t => [uniqueIndex("radar_contractor_license_unique").on(t.license)]);
export const radarWorksTable = pgTable("radar_works", {
  id: serial("id").primaryKey(), jurisdictionId: text("jurisdiction_id").notNull().references(() => radarJurisdictionsTable.id),
  permitNumber: text("permit_number").notNull(), address: text("address").notNull(), city: text("city").notNull(),
  type: text("type").notNull(), description: text("description").notNull().default(""),
  status: text("status").notNull(), sourceUrl: text("source_url").notNull(),
  issuedAt: timestamp("issued_at", { withTimezone: true }), value: doublePrecision("value"),
  lat: doublePrecision("lat"), lng: doublePrecision("lng"),
  score: integer("score").notNull().default(0), reason: text("reason").notNull().default(""),
  category: text("category").notNull().default("other"),
  classificationMethod: text("classification_method").notNull().default("rules"),
  promptVersion: integer("prompt_version").notNull().default(1), classificationModel: text("classification_model"),
  feedback: text("feedback").notNull().default("pending"),
  contractorId: integer("contractor_id").references(() => radarContractorsTable.id),
  sanitizedSource: jsonb("sanitized_source").notNull().default({}),
  opportunityStatus: text("opportunity_status").notNull().default("review"), rulesVersion: text("rules_version").notNull().default(""),
  automationStatus: text("automation_status").notNull().default("pending"),
  automationDetail: text("automation_detail").notNull().default(""),
  automationAttemptedAt: timestamp("automation_attempted_at", {withTimezone:true}),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, t => [uniqueIndex("radar_work_permit_unique").on(t.jurisdictionId, t.permitNumber),
  index("radar_work_coordinates_idx").on(t.lat, t.lng), index("radar_work_date_idx").on(t.issuedAt),
  index("radar_opportunity_queue_idx").on(t.opportunityStatus,t.automationAttemptedAt)]);
export const radarRunsTable = pgTable("radar_runs", {
  id: serial("id").primaryKey(), status: text("status").notNull().default("running"),
  trigger: text("trigger").notNull().default("manual"), startedAt: timestamp("started_at", { withTimezone: true }).notNull().defaultNow(),
  finishedAt: timestamp("finished_at", { withTimezone: true }), readCount: integer("read_count").notNull().default(0),
  newCount: integer("new_count").notNull().default(0), errorCount: integer("error_count").notNull().default(0),
  detail: text("detail").notNull().default(""),
});
export const radarSettingsTable = pgTable("radar_settings", {
  id: integer("id").primaryKey(), minimumValue: doublePrecision("minimum_value").notNull().default(50000),
  minimumScore: integer("minimum_score").notNull().default(0), prompt: text("prompt").notNull(),
  promptVersion: integer("prompt_version").notNull().default(1), nightlyEnabled: boolean("nightly_enabled").notNull().default(true),
});
export const radarCampaignLinksTable = pgTable("radar_campaign_links", {
  id: serial("id").primaryKey(), campaignId: integer("campaign_id").notNull(), contractorId: integer("contractor_id").notNull().references(() => radarContractorsTable.id),
  workIds: jsonb("work_ids").notNull(), createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, t => [uniqueIndex("radar_campaign_contractor_unique").on(t.campaignId, t.contractorId)]);
export const radarNoticesTable = pgTable("radar_notices", {
  id: serial("id").primaryKey(), noticeKey: text("notice_key").notNull(), subject: text("subject").notNull(),
  body: text("body").notNull(), status: text("status").notNull().default("pending"),
  attempts: integer("attempts").notNull().default(0), error: text("error"),
  sentAt: timestamp("sent_at", {withTimezone:true}), createdAt: timestamp("created_at", {withTimezone:true}).notNull().defaultNow(),
}, t => [uniqueIndex("radar_notice_key_unique").on(t.noticeKey)]);
export const insertRadarWorkSchema = createInsertSchema(radarWorksTable).omit({ id: true });
export type InsertRadarWork = z.infer<typeof insertRadarWorkSchema>;
export type RadarWork = typeof radarWorksTable.$inferSelect;
