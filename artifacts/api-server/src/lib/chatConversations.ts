import { asc, desc, eq, sql } from "drizzle-orm";
import { db, chatConversationsTable, chatMessagesTable } from "@workspace/db";
import { randomUUID } from "node:crypto";
import { cleanChatContent } from "./chatConversationRules";

export type ChatMessageSource = "visitor" | "laura" | "admin";

export type PublicChatMessage = {
  id: number;
  role: "user" | "assistant";
  source: ChatMessageSource;
  content: string;
  createdAt: string;
};

export async function getConversationByPublicId(publicId: string) {
  const [conversation] = await db
    .select()
    .from(chatConversationsTable)
    .where(eq(chatConversationsTable.publicId, publicId))
    .limit(1);
  return conversation ?? null;
}

export async function getOrCreateConversation(publicId?: string | null, language = "en") {
  const normalizedLanguage = language === "es" ? "es" : "en";
  if (publicId) {
    const existing = await getConversationByPublicId(publicId);
    if (existing) {
      if (existing.language === normalizedLanguage) return existing;
      const [updated] = await db
        .update(chatConversationsTable)
        .set({ language: normalizedLanguage })
        .where(eq(chatConversationsTable.id, existing.id))
        .returning();
      return updated ?? { ...existing, language: normalizedLanguage };
    }
  }

  const [created] = await db
    .insert(chatConversationsTable)
    .values({
      publicId: randomUUID(),
      language: normalizedLanguage,
    })
    .returning();
  return created;
}

export async function listConversationMessages(conversationId: number, limit = 100) {
  return db
    .select()
    .from(chatMessagesTable)
    .where(eq(chatMessagesTable.conversationId, conversationId))
    .orderBy(asc(chatMessagesTable.createdAt), asc(chatMessagesTable.id))
    .limit(Math.min(Math.max(Math.trunc(limit), 1), 200));
}

export async function appendConversationMessage(
  conversationId: number,
  role: "user" | "assistant",
  source: ChatMessageSource,
  rawContent: unknown,
) {
  const content = cleanChatContent(rawContent);
  if (!content) return null;

  const [message] = await db
    .insert(chatMessagesTable)
    .values({ conversationId, role, source, content })
    .returning();

  const conversationUpdate: {
    lastMessagePreview: string;
    lastMessageAt: Date;
    adminUnread?: boolean;
    updatedAt: Date;
  } = {
    lastMessagePreview: content.slice(0, 180),
    lastMessageAt: message.createdAt,
    updatedAt: new Date(),
  };
  if (source === "visitor") conversationUpdate.adminUnread = true;
  if (source === "admin") conversationUpdate.adminUnread = false;

  await db
    .update(chatConversationsTable)
    .set(conversationUpdate)
    .where(eq(chatConversationsTable.id, conversationId));

  return message;
}

export async function listChatConversations(limit = 50) {
  const safeLimit = Math.min(Math.max(Math.trunc(limit), 1), 100);
  const [conversations, counts] = await Promise.all([
    db
      .select()
      .from(chatConversationsTable)
      .orderBy(desc(chatConversationsTable.adminUnread), desc(chatConversationsTable.lastMessageAt), desc(chatConversationsTable.createdAt))
      .limit(safeLimit),
    db
      .select({
        conversationId: chatMessagesTable.conversationId,
        count: sql<number>`count(*)::int`,
      })
      .from(chatMessagesTable)
      .groupBy(chatMessagesTable.conversationId),
  ]);

  const countByConversation = new Map(counts.map((item) => [item.conversationId, Number(item.count)]));
  return conversations.map((conversation) => ({
    ...conversation,
    messageCount: countByConversation.get(conversation.id) ?? 0,
  }));
}

export async function markConversationRead(conversationId: number) {
  await db
    .update(chatConversationsTable)
    .set({ adminUnread: false, updatedAt: new Date() })
    .where(eq(chatConversationsTable.id, conversationId));
}

export async function attachConversationToQuote(
  conversationId: number,
  quote: { id: number; customerName: string; customerEmail?: string | null; customerPhone?: string | null; city?: string | null },
) {
  await db
    .update(chatConversationsTable)
    .set({
      quoteId: quote.id,
      customerName: quote.customerName,
      customerEmail: quote.customerEmail,
      customerPhone: quote.customerPhone ?? null,
      city: quote.city ?? null,
      status: "lead",
      adminUnread: true,
      updatedAt: new Date(),
    })
    .where(eq(chatConversationsTable.id, conversationId));
}

export function serializeChatMessage(message: typeof chatMessagesTable.$inferSelect): PublicChatMessage {
  return {
    id: message.id,
    role: message.role === "assistant" ? "assistant" : "user",
    source: message.source === "admin" || message.source === "laura" ? message.source : "visitor",
    content: message.content,
    createdAt: message.createdAt.toISOString(),
  };
}