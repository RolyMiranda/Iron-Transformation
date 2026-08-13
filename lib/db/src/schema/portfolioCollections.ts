import { integer, pgTable, primaryKey, serial, text, timestamp, boolean } from "drizzle-orm/pg-core";
import { portfolioTable } from "./portfolio";

/**
 * A public portfolio collection is intentionally separate from a project's
 * type. A project can belong to several collections without duplicating it.
 */
export const portfolioCollectionsTable = pgTable("portfolio_collections", {
  id: serial("id").primaryKey(),
  slug: text("slug").notNull().unique(),
  nameEn: text("name_en").notNull(),
  nameEs: text("name_es").notNull(),
  sortOrder: integer("sort_order").notNull().default(0),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export const portfolioProjectCollectionsTable = pgTable("portfolio_project_collections", {
  projectId: integer("project_id").notNull().references(() => portfolioTable.id, { onDelete: "cascade" }),
  collectionId: integer("collection_id").notNull().references(() => portfolioCollectionsTable.id, { onDelete: "cascade" }),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => ({
  projectCollectionPk: primaryKey({ columns: [table.projectId, table.collectionId] }),
}));

export type PortfolioCollection = typeof portfolioCollectionsTable.$inferSelect;