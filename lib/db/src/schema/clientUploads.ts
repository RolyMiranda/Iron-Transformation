import {
  pgTable,
  serial,
  text,
  timestamp,
  integer,
  boolean,
  index,
  uniqueIndex,
} from "drizzle-orm/pg-core";

import { relations } from "drizzle-orm";

export const clientUploadLinks = pgTable(
  "client_upload_links",
  {
    id: serial("id").primaryKey(),
    token: text("token").notNull().unique(),
    label: text("label").notNull(),
    notes: text("notes"),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    isRevoked: boolean("is_revoked").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => {
    return {
      tokenIdx: uniqueIndex("client_upload_links_token_idx").on(table.token),
      createdIdx: index("client_upload_links_created_at_idx").on(table.createdAt),
    };
  }
);

export const clientUploadedFiles = pgTable(
  "client_uploaded_files",
  {
    id: serial("id").primaryKey(),
    linkId: integer("link_id")
      .notNull()
      .references(() => clientUploadLinks.id, { onDelete: "cascade" }),
    originalFilename: text("original_filename").notNull(),
    contentType: text("content_type").notNull(),
    size: integer("size").notNull(),
    objectPath: text("object_path").notNull(),
    status: text("status").notNull().default("confirmed"),
    confirmationTokenHash: text("confirmation_token_hash"),
    confirmedAt: timestamp("confirmed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => {
    return {
      linkIdIdx: index("client_uploaded_files_link_id_idx").on(table.linkId),
    };
  }
);

export const clientUploadLinksRelations = relations(
  clientUploadLinks,
  ({ many }) => ({
    files: many(clientUploadedFiles),
  })
);

export const clientUploadedFilesRelations = relations(
  clientUploadedFiles,
  ({ one }) => ({
    link: one(clientUploadLinks, {
      fields: [clientUploadedFiles.linkId],
      references: [clientUploadLinks.id],
    }),
  })
);
