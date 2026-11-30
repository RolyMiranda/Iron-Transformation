import { integer, jsonb, pgTable, serial, text, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const gateDesignerDesignsTable = pgTable("gate_designer_designs", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  modelVersion: integer("model_version").notNull().default(1),
  model: jsonb("model").$type<Record<string, unknown>>().notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export const insertGateDesignerDesignSchema = createInsertSchema(gateDesignerDesignsTable).omit({
  id: true, createdAt: true, updatedAt: true,
});
export type InsertGateDesignerDesign = z.infer<typeof insertGateDesignerDesignSchema>;
export type GateDesignerDesign = typeof gateDesignerDesignsTable.$inferSelect;
