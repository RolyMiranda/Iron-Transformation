import { pgTable, text, serial, timestamp, boolean, integer, jsonb, uniqueIndex } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const portfolioTable = pgTable("portfolio_projects", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  slug: text("slug"),
  type: text("type").notNull(),
  style: text("style").notNull(),
  material: text("material").notNull(),
  city: text("city").notNull(),
  description: text("description"),
  challenge: text("challenge"),
  beforeImages: jsonb("before_images").$type<string[]>().notNull().default([]),
  afterImages: jsonb("after_images").$type<string[]>().notNull().default([]),
  isAwarded: boolean("is_awarded").notNull().default(false),
  relatedProductId: integer("related_product_id"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
}, (table) => ({
  slugUnique: uniqueIndex("portfolio_projects_slug_unique").on(table.slug),
}));

export const insertPortfolioSchema = createInsertSchema(portfolioTable).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertPortfolio = z.infer<typeof insertPortfolioSchema>;
export type PortfolioProject = typeof portfolioTable.$inferSelect;
