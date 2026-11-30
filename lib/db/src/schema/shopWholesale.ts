import { pgTable, text, integer, jsonb, timestamp, serial, uniqueIndex } from "drizzle-orm/pg-core";
import { ordersTable } from "./orders";
import { customersTable } from "./customers";

// Stripe owns products, prices and Stripe customers. These tables only own
// workshop configuration, accepted order snapshots and fulfillment.
export const shopWholesaleSettingsTable = pgTable("shop_wholesale_settings", {
  id: integer("id").primaryKey().default(1),
  config: jsonb("config").notNull().default({}),
  version: integer("version").notNull().default(1),
});
export const shopWholesaleOrdersTable = pgTable("shop_wholesale_orders", {
  id: text("id").primaryKey(),
  unifiedOrderId: integer("unified_order_id").notNull().unique().references(() => ordersTable.id),
  customerId: integer("customer_id").references(() => customersTable.id),
  stripeCustomerId: text("stripe_customer_id"),
  reference: text("reference").notNull().unique(),
  tokenHash: text("token_hash").notNull().unique(),
  sessionId: text("session_id").unique(),
  paymentIntentId: text("payment_intent_id").unique(),
  refundId: text("refund_id").unique(),
  invoiceUrl: text("invoice_url"),
  status: text("status").notNull().default("pending"),
  snapshot: jsonb("snapshot").notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  checkoutExpiresAt: timestamp("checkout_expires_at", { withTimezone: true }),
  recipientName: text("recipient_name"),
  signaturePath: text("signature_path"),
  history: jsonb("history").notNull().default([]),
  version: integer("version").notNull().default(1),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});
export const shopWholesaleMailTable = pgTable("shop_wholesale_mail", {
  id: serial("id").primaryKey(),
  orderId: text("order_id").notNull().references(() => shopWholesaleOrdersTable.id),
  status: text("status").notNull(),
  state: text("state").notNull().default("pending"),
  attempts: integer("attempts").notNull().default(0),
  nextAt: timestamp("next_at", { withTimezone: true }).notNull().defaultNow(),
  lastError: text("last_error"),
}, table => ({
  orderStatus: uniqueIndex("shop_wholesale_mail_order_status").on(table.orderId, table.status),
}));
