import { index, integer, pgTable, serial, text, timestamp, uniqueIndex } from "drizzle-orm/pg-core";

export const pushSubscriptionsTable = pgTable("push_subscriptions", {
  id: serial("id").primaryKey(),
  endpoint: text("endpoint").notNull(),
  p256dh: text("p256dh").notNull(),
  auth: text("auth").notNull(),
  audience: text("audience").notNull(),
  conversationPublicId: text("conversation_public_id"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => ({
  endpointAudienceUnique: uniqueIndex("push_subscriptions_endpoint_audience_unique")
    .on(table.endpoint, table.audience),
  audienceConversationIndex: index("push_subscriptions_audience_conversation_idx")
    .on(table.audience, table.conversationPublicId),
}));

export type PushSubscription = typeof pushSubscriptionsTable.$inferSelect;