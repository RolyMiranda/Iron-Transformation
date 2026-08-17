import { pgTable, serial, text, integer, boolean, timestamp, jsonb } from "drizzle-orm/pg-core";

export const seoAgentSettingsTable = pgTable("seo_agent_settings", {
  id: serial("id").primaryKey(),
  autonomyMode: text("autonomy_mode").notNull().default("suggest"),
  scanFrequency: text("scan_frequency").notNull().default("manual"),
  targetServices: jsonb("target_services").$type<string[]>().notNull().default([]),
  targetCities: jsonb("target_cities").$type<string[]>().notNull().default([]),
  targetKeywords: jsonb("target_keywords").$type<string[]>().notNull().default([]),
  competitors: jsonb("competitors").$type<string[]>().notNull().default([]),
  aiRules: text("ai_rules"),
  lastRunAt: timestamp("last_run_at", { withTimezone: true }),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export const seoAgentRunsTable = pgTable("seo_agent_runs", {
  id: serial("id").primaryKey(),
  status: text("status").notNull().default("running"),
  sourceStatus: text("source_status").notNull().default("site-audit"),
  summary: text("summary"),
  findings: jsonb("findings").$type<Record<string, unknown>>().notNull().default({}),
  pagesScanned: integer("pages_scanned").notNull().default(0),
  competitorsScanned: integer("competitors_scanned").notNull().default(0),
  recommendationsCreated: integer("recommendations_created").notNull().default(0),
  startedAt: timestamp("started_at", { withTimezone: true }).notNull().defaultNow(),
  completedAt: timestamp("completed_at", { withTimezone: true }),
});

export const seoRecommendationsTable = pgTable("seo_recommendations", {
  id: serial("id").primaryKey(),
  runId: integer("run_id"),
  status: text("status").notNull().default("pending"),
  riskLevel: text("risk_level").notNull().default("low"),
  kind: text("kind").notNull(),
  pageSlug: text("page_slug"),
  field: text("field"),
  title: text("title").notNull(),
  rationale: text("rationale").notNull(),
  currentValue: text("current_value"),
  proposedValue: text("proposed_value"),
  evidence: jsonb("evidence").$type<Record<string, unknown>>().notNull().default({}),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
  appliedAt: timestamp("applied_at", { withTimezone: true }),
});

export const seoChangeLogTable = pgTable("seo_change_log", {
  id: serial("id").primaryKey(),
  recommendationId: integer("recommendation_id"),
  pageSlug: text("page_slug").notNull(),
  field: text("field").notNull(),
  oldValue: text("old_value"),
  newValue: text("new_value"),
  action: text("action").notNull().default("applied"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export type SeoAgentSettings = typeof seoAgentSettingsTable.$inferSelect;
export type SeoAgentRun = typeof seoAgentRunsTable.$inferSelect;
export type SeoRecommendation = typeof seoRecommendationsTable.$inferSelect;
export type SeoChangeLog = typeof seoChangeLogTable.$inferSelect;