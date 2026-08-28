import { boolean, index, integer, pgTable, serial, text, timestamp, uniqueIndex } from "drizzle-orm/pg-core";

export const chatConversationsTable = pgTable("chat_conversations", {
  id: serial("id").primaryKey(),
  publicId: text("public_id").notNull(),
  status: text("status").notNull().default("open"),
  language: text("language").notNull().default("en"),
  adminUnread: boolean("admin_unread").notNull().default(true),
  quoteId: integer("quote_id"),
  customerName: text("customer_name"),
  customerEmail: text("customer_email"),
  customerPhone: text("customer_phone"),
  city: text("city"),
  lastMessagePreview: text("last_message_preview"),
  lastMessageAt: timestamp("last_message_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => ({
  publicIdUnique: uniqueIndex("chat_conversations_public_id_unique").on(table.publicId),
  unreadIndex: index("chat_conversations_unread_idx").on(table.adminUnread, table.lastMessageAt),
  lastMessageIndex: index("chat_conversations_last_message_idx").on(table.lastMessageAt),
}));

export const chatMessagesTable = pgTable("chat_messages", {
  id: serial("id").primaryKey(),
  conversationId: integer("conversation_id").notNull(),
  role: text("role").notNull(),
  source: text("source").notNull().default("visitor"),
  content: text("content").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => ({
  conversationIndex: index("chat_messages_conversation_idx").on(table.conversationId, table.createdAt),
}));

export type ChatConversation = typeof chatConversationsTable.$inferSelect;
export type ChatMessage = typeof chatMessagesTable.$inferSelect;