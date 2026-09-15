import {
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  real,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { quotesTable } from "./quotes";
import { ordersTable } from "./orders";
import { adminUsersTable } from "./adminUsers";
import { customersTable } from "./customers";

export const projectDossiersTable = pgTable(
  "project_dossiers",
  {
    id: serial("id").primaryKey(),
    projectNumber: text("project_number").notNull(),
    quoteId: integer("quote_id").references(() => quotesTable.id, { onDelete: "cascade" }),
    orderId: integer("order_id").references(() => ordersTable.id, { onDelete: "set null" }),
    customerId: integer("customer_id").references(() => customersTable.id, { onDelete: "set null" }),
    source: text("source").notNull().default("quote"),
    customerName: text("customer_name"),
    customerEmail: text("customer_email"),
    customerPhone: text("customer_phone"),
    city: text("city"),
    projectTitle: text("project_title"),
    projectDescription: text("project_description"),
    actionType: text("action_type").notNull().default("call"),
    status: text("status").notNull().default("new"),
     receivedDate: timestamp("received_date", { withTimezone: true }).notNull().defaultNow(),
     workOrder: text("work_order"),
     finalDate: timestamp("final_date", { withTimezone: true }),
     planNumber: text("plan_number"),
     welder: text("welder"),
     price: real("price"),
     quantity: real("quantity"),
     total: real("total"),
     measurementStatus: text("measurement_status").notNull().default("pending"),
     priority: text("priority").notNull().default("normal"),
     productionOwner: text("production_owner"),
     material: text("material"),
     finish: text("finish"),
     plannedInstallDate: timestamp("planned_install_date", { withTimezone: true }),
     completionPercent: integer("completion_percent").notNull().default(0),
     blocker: text("blocker"),
     productionNotes: text("production_notes"),
    internalNotes: text("internal_notes"),
    nextFollowUpAt: timestamp("next_follow_up_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
  },
  (table) => ({
    projectNumberUnique: uniqueIndex("project_dossiers_project_number_unique").on(table.projectNumber),
    quoteUnique: uniqueIndex("project_dossiers_quote_id_unique").on(table.quoteId),
    customerIdx: index("project_dossiers_customer_id_idx").on(table.customerId),
    statusIdx: index("project_dossiers_status_idx").on(table.status),
    updatedAtIdx: index("project_dossiers_updated_at_idx").on(table.updatedAt),
  }),
);

export const projectCallsTable = pgTable(
  "project_calls",
  {
    id: serial("id").primaryKey(),
    projectDossierId: integer("project_dossier_id")
      .notNull()
      .references(() => projectDossiersTable.id, { onDelete: "cascade" }),
    contactedAt: timestamp("contacted_at", { withTimezone: true }).notNull().defaultNow(),
    direction: text("direction").notNull().default("outbound"),
    outcome: text("outcome").notNull(),
    durationSeconds: integer("duration_seconds"),
    summary: text("summary"),
    nextAction: text("next_action"),
    nextContactAt: timestamp("next_contact_at", { withTimezone: true }),
    createdByAdminId: integer("created_by_admin_id").references(() => adminUsersTable.id, { onDelete: "set null" }),
    createdByName: text("created_by_name").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    projectIdx: index("project_calls_project_dossier_id_idx").on(table.projectDossierId),
    contactedAtIdx: index("project_calls_contacted_at_idx").on(table.contactedAt),
  }),
);

export const projectFilesTable = pgTable(
  "project_files",
  {
    id: serial("id").primaryKey(),
    projectDossierId: integer("project_dossier_id")
      .notNull()
      .references(() => projectDossiersTable.id, { onDelete: "cascade" }),
    category: text("category").notNull().default("document"),
    originalFilename: text("original_filename").notNull(),
    contentType: text("content_type").notNull(),
    size: integer("size").notNull(),
    objectPath: text("object_path").notNull(),
    notes: text("notes"),
    isArchived: boolean("is_archived").notNull().default(false),
    uploadedByAdminId: integer("uploaded_by_admin_id").references(() => adminUsersTable.id, { onDelete: "set null" }),
    uploadedByName: text("uploaded_by_name").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    projectIdx: index("project_files_project_dossier_id_idx").on(table.projectDossierId),
    createdAtIdx: index("project_files_created_at_idx").on(table.createdAt),
  }),
);

export const projectActivityLogTable = pgTable(
  "project_activity_log",
  {
    id: serial("id").primaryKey(),
    projectDossierId: integer("project_dossier_id")
      .notNull()
      .references(() => projectDossiersTable.id, { onDelete: "cascade" }),
    action: text("action").notNull(),
    description: text("description").notNull(),
    entityType: text("entity_type"),
    entityId: integer("entity_id"),
    metadata: jsonb("metadata").$type<Record<string, unknown> | null>(),
    adminId: integer("admin_id").references(() => adminUsersTable.id, { onDelete: "set null" }),
    adminName: text("admin_name").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    projectIdx: index("project_activity_log_project_dossier_id_idx").on(table.projectDossierId),
    createdAtIdx: index("project_activity_log_created_at_idx").on(table.createdAt),
  }),
);

export const insertProjectDossierSchema = createInsertSchema(projectDossiersTable).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});
export type InsertProjectDossier = z.infer<typeof insertProjectDossierSchema>;
export type ProjectDossier = typeof projectDossiersTable.$inferSelect;
export type ProjectCall = typeof projectCallsTable.$inferSelect;
export type ProjectFile = typeof projectFilesTable.$inferSelect;
export type ProjectActivityLog = typeof projectActivityLogTable.$inferSelect;