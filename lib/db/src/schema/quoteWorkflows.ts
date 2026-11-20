import {
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import { quotesTable } from "./quotes";

export const quoteWorkflowsTable = pgTable(
  "quote_workflows",
  {
    id: serial("id").primaryKey(),
    quoteId: integer("quote_id")
      .notNull()
      .references(() => quotesTable.id, { onDelete: "cascade" }),
    stage: integer("stage").notNull().default(0),
    stageEnteredAt: timestamp("stage_entered_at", { withTimezone: true }).notNull().defaultNow(),
    data: jsonb("data").$type<Record<string, unknown>>().notNull().default({}),
    quoteNumber: text("quote_number"),
    invoiceNumber: text("invoice_number"),
    autoReviewedAt: timestamp("auto_reviewed_at", { withTimezone: true }),
    lostReason: text("lost_reason"),
    lostNote: text("lost_note"),
    lostAt: timestamp("lost_at", { withTimezone: true }),
    stageBeforeLoss: integer("stage_before_loss"),
    mappedFromLegacy: boolean("mapped_from_legacy").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    quoteUnique: uniqueIndex("quote_workflows_quote_id_unique").on(table.quoteId),
    stageIndex: index("quote_workflows_stage_entered_at_idx").on(table.stage, table.stageEnteredAt),
    autoReviewedIndex: index("quote_workflows_auto_reviewed_at_idx").on(table.autoReviewedAt),
  }),
);

export const quoteWorkflowHistoryTable = pgTable(
  "quote_workflow_history",
  {
    id: serial("id").primaryKey(),
    quoteId: integer("quote_id")
      .notNull()
      .references(() => quotesTable.id, { onDelete: "cascade" }),
    fromStage: integer("from_stage"),
    toStage: integer("to_stage").notNull(),
    action: text("action").notNull().default("advance"),
    actor: text("actor"),
    detail: text("detail"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    quoteHistoryIndex: index("quote_workflow_history_quote_created_idx").on(table.quoteId, table.createdAt),
  }),
);

export type QuoteWorkflow = typeof quoteWorkflowsTable.$inferSelect;
export type QuoteWorkflowHistory = typeof quoteWorkflowHistoryTable.$inferSelect;
