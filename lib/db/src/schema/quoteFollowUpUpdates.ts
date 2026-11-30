import { pgTable, serial, integer, text, timestamp, index } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { quotesTable } from "./quotes";

export const quoteFollowUpUpdatesTable = pgTable("quote_follow_up_updates", {
  id: serial("id").primaryKey(),
  quoteId: integer("quote_id").notNull().references(() => quotesTable.id, { onDelete: "cascade" }),
  previousFollowUpStatus: text("previous_follow_up_status"),
  followUpStatus: text("follow_up_status").notNull(),
  visitAt: timestamp("visit_at", { withTimezone: true }),
  note: text("note"),
  recordedBy: text("recorded_by"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => ({
  quoteCreatedIndex: index("quote_follow_up_updates_quote_created_idx").on(table.quoteId, table.createdAt),
}));

export const insertQuoteFollowUpUpdateSchema = createInsertSchema(quoteFollowUpUpdatesTable)
  .omit({ id: true, createdAt: true });
export type InsertQuoteFollowUpUpdate = z.infer<typeof insertQuoteFollowUpUpdateSchema>;
export type QuoteFollowUpUpdate = typeof quoteFollowUpUpdatesTable.$inferSelect;