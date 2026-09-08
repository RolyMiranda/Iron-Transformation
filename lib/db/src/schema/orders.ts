import { boolean, pgTable, text, serial, timestamp, real, jsonb, uniqueIndex, integer } from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const ordersTable = pgTable("orders", {
  id: serial("id").primaryKey(),
  orderNumber: text("order_number").notNull(),
  quoteId: integer("quote_id"),
  customerName: text("customer_name").notNull(),
  customerEmail: text("customer_email").notNull(),
  customerPhone: text("customer_phone"),
  smsConsent: boolean("sms_consent").notNull().default(false),
  smsConsentAt: timestamp("sms_consent_at", { withTimezone: true }),
  smsConsentSource: text("sms_consent_source"),
  smsConsentVersion: text("sms_consent_version"),
  address: text("address"),
  city: text("city"),
  state: text("state"),
  zip: text("zip"),
  orderNotes: text("order_notes"),
  checkoutReference: text("checkout_reference"),
  total: real("total").notNull().default(0),
  subtotal: real("subtotal").notNull().default(0),
  tax: real("tax").notNull().default(0),
  balanceDue: real("balance_due").notNull().default(0),
  status: text("status").notNull().default("quoted"),
  paymentStatus: text("payment_status").notNull().default("pending"),
  stripePaymentIntentId: text("stripe_payment_intent_id"),
  orderType: text("order_type").notNull().default("project"),
  fulfillmentMethod: text("fulfillment_method").notNull().default("shipping"),
  items: jsonb("items").$type<Array<{
    productId?: number;
    name: string;
    quantity: number;
    unitPrice: number;
  }>>().notNull().default([]),
  shippingStatus: text("shipping_status").notNull().default("not_applicable"),
  shippingRateId: text("shipping_rate_id"),
  shippingService: text("shipping_service"),
  shippingLabelUrl: text("shipping_label_url"),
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
  pickupReadyAt: timestamp("pickup_ready_at", { withTimezone: true }),
  pickupExpiresAt: timestamp("pickup_expires_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
}, (table) => ({
  checkoutReferenceUnique: uniqueIndex("orders_checkout_reference_unique")
    .on(table.checkoutReference)
    .where(sql`${table.checkoutReference} IS NOT NULL`),
  stripePaymentIntentUnique: uniqueIndex("orders_stripe_payment_intent_id_unique")
    .on(table.stripePaymentIntentId)
    .where(sql`${table.stripePaymentIntentId} IS NOT NULL`),
  orderNumberUnique: uniqueIndex("orders_order_number_unique").on(table.orderNumber),
  quoteIdUnique: uniqueIndex("orders_quote_id_unique")
    .on(table.quoteId)
    .where(sql`${table.quoteId} IS NOT NULL`),
}));

export const insertOrderSchema = createInsertSchema(ordersTable).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertOrder = z.infer<typeof insertOrderSchema>;
export type Order = typeof ordersTable.$inferSelect;
