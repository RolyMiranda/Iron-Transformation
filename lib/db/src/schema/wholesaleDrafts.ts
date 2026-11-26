import {sql} from "drizzle-orm";
import {pgTable,text,jsonb,integer,timestamp,uniqueIndex} from "drizzle-orm/pg-core";
import {createInsertSchema} from "drizzle-zod";
import {z} from "zod/v4";

// Editorial preparation only: these are not Stripe products or payable prices.
// Publishing/payment activation is a separate, explicit future operation.
export const wholesaleDraftsTable=pgTable("wholesale_catalog_drafts",{
  id:text("id").primaryKey(),
  sku:text("sku").notNull(),
  data:jsonb("data").$type<Record<string,unknown>>().notNull(),
  version:integer("version").notNull().default(1),
  createdAt:timestamp("created_at",{withTimezone:true}).notNull().defaultNow(),
  updatedAt:timestamp("updated_at",{withTimezone:true}).notNull().defaultNow(),
},table=>({skuUnique:uniqueIndex("wholesale_catalog_drafts_sku").on(sql`lower(${table.sku})`)}));
export const insertWholesaleDraftSchema=createInsertSchema(wholesaleDraftsTable).omit({createdAt:true,updatedAt:true});
export type WholesaleDraft=typeof wholesaleDraftsTable.$inferSelect;
export type InsertWholesaleDraft=z.infer<typeof insertWholesaleDraftSchema>;
