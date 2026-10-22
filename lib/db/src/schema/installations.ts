import { boolean, index, integer, jsonb, pgTable, serial, text, timestamp, uniqueIndex } from "drizzle-orm/pg-core";
import { adminUsersTable } from "./adminUsers";
import { projectDossiersTable } from "./projectDossiers";

export type InstallationChecklistItem = {
  id: string;
  label: string;
  checked: boolean;
  note: string | null;
};

export const installationJobsTable = pgTable("installation_jobs", {
  id: serial("id").primaryKey(),
  jobNumber: text("job_number").notNull(),
  projectDossierId: integer("project_dossier_id").references(() => projectDossiersTable.id, { onDelete: "set null" }),
  projectTitle: text("project_title").notNull(),
  customerName: text("customer_name"),
  siteAddress: text("site_address"),
  scheduledAt: timestamp("scheduled_at", { withTimezone: true }),
  status: text("status").notNull().default("scheduled"),
  checklist: jsonb("checklist").$type<InstallationChecklistItem[]>().notNull().default([]),
  createdByAdminId: integer("created_by_admin_id").references(() => adminUsersTable.id, { onDelete: "set null" }),
  createdByName: text("created_by_name").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
}, (table) => ({
  jobNumberUnique: uniqueIndex("installation_jobs_job_number_unique").on(table.jobNumber),
  dossierIdx: index("installation_jobs_dossier_idx").on(table.projectDossierId),
  statusIdx: index("installation_jobs_status_idx").on(table.status),
  scheduledIdx: index("installation_jobs_scheduled_idx").on(table.scheduledAt),
}));

export const installationEventsTable = pgTable("installation_events", {
  id: serial("id").primaryKey(),
  installationJobId: integer("installation_job_id").notNull().references(() => installationJobsTable.id, { onDelete: "cascade" }),
  eventType: text("event_type").notNull(),
  status: text("status").notNull(),
  notes: text("notes"),
  eventAt: timestamp("event_at", { withTimezone: true }).notNull().defaultNow(),
  createdByAdminId: integer("created_by_admin_id").references(() => adminUsersTable.id, { onDelete: "set null" }),
  createdByName: text("created_by_name").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => ({
  jobIdx: index("installation_events_job_idx").on(table.installationJobId, table.eventAt),
}));

export const installationEventMediaTable = pgTable("installation_event_media", {
  id: serial("id").primaryKey(),
  installationEventId: integer("installation_event_id").notNull().references(() => installationEventsTable.id, { onDelete: "cascade" }),
  originalFilename: text("original_filename").notNull(),
  contentType: text("content_type").notNull(),
  size: integer("size").notNull(),
  objectPath: text("object_path").notNull(),
  uploadedByAdminId: integer("uploaded_by_admin_id").references(() => adminUsersTable.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => ({
  eventIdx: index("installation_event_media_event_idx").on(table.installationEventId),
}));
