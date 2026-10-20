import { pgTable, serial, text, integer, jsonb, timestamp, uniqueIndex, index } from "drizzle-orm/pg-core";

export type QuoteDraftFormData = Record<string, string | boolean>;
export type QuoteDraftPhoto = { name: string; url: string };

export const quoteDraftsTable = pgTable("quote_drafts", {
  id: serial("id").primaryKey(),
  flowId: text("flow_id").notNull(),
  projectId: text("project_id").notNull(),
  contextId: text("context_id").notNull(),
  step: integer("step").notNull(),
  formData: jsonb("form_data").$type<QuoteDraftFormData>().notNull(),
  uploadedPhotos: jsonb("uploaded_photos").$type<QuoteDraftPhoto[]>().notNull().default([]),
  notifiedAt: timestamp("notified_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => ({
  flowIdUnique: uniqueIndex("quote_drafts_flow_id_unique").on(table.flowId),
  updatedAtIndex: index("quote_drafts_updated_at_idx").on(table.updatedAt),
}));
