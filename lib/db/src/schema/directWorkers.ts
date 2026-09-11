import { index, integer, jsonb, pgTable, serial, text, timestamp } from "drizzle-orm/pg-core";

export type DirectWorkerCustomField = {
  label: string;
  value: string;
};

export const directWorkers = pgTable(
  "direct_workers",
  {
    id: serial("id").primaryKey(),
    fullName: text("full_name").notNull(),
    idNumber: text("id_number"),
    idType: text("id_type"),
    idCountry: text("id_country"),
    idDocumentObjectPath: text("id_document_object_path"),
    idDocumentFilename: text("id_document_filename"),
    idDocumentContentType: text("id_document_content_type"),
    idDocumentSize: integer("id_document_size"),
    specialties: jsonb("specialties").$type<string[]>().notNull().default([]),
    demonstratedLevel: text("demonstrated_level"),
    phone: text("phone"),
    email: text("email"),
    city: text("city"),
    customFields: jsonb("custom_fields").$type<DirectWorkerCustomField[]>().notNull().default([]),
    privateNotes: text("private_notes"),
    status: text("status").notNull().default("new"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    statusIdx: index("direct_workers_status_idx").on(table.status),
    createdIdx: index("direct_workers_created_at_idx").on(table.createdAt),
    idNumberIdx: index("direct_workers_id_number_idx").on(table.idNumber),
  }),
);