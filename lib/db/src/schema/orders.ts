import { pgTable, text, serial, timestamp, real, jsonb } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const ordersTable = pgTable("orders", {
  id: serial("id").primaryKey(),
  customerName: text("customer_name").notNull(),
  customerEmail: text("customer_email").notNull(),
  customerPhone: text("customer_phone"),
  address: text("address"),
  city: text("city"),
  total: real("total").notNull().default(0),
  balanceDue: real("balance_due").notNull().default(0),
  status: text("status").notNull().default("quoted"),
  orderType: text("order_type").notNull().default("project"),
  items: jsonb("items").$type<Array<{
    productId?: number;
    name: string;
    quantity: number;
    unitPrice: number;
  }>>().notNull().default([]),
  shippingStatus: text("shipping_status").notNull().default("not_applicable"),
  shippingCarrier: text("shipping_carrier"),
  shippingTrackingNumber: text("shipping_tracking_number"),
  shippingTrackingUrl: text("shipping_tracking_url"),
  shippingPackageType: text("shipping_package_type"),
  shippingWeightOz: real("shipping_weight_oz"),
  shippingLengthIn: real("shipping_length_in"),
  shippingWidthIn: real("shipping_width_in"),
  shippingHeightIn: real("shipping_height_in"),
  shippingNotes: text("shipping_notes"),
  shippedAt: timestamp("shipped_at", { withTimezone: true }),
  deliveredAt: timestamp("delivered_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export const insertOrderSchema = createInsertSchema(ordersTable).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertOrder = z.infer<typeof insertOrderSchema>;
export type Order = typeof ordersTable.$inferSelect;
