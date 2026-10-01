import { and, desc, eq, inArray, isNull } from "drizzle-orm";
import { adminNotificationsTable, db } from "@workspace/db";
import { sendAdminPushForNotification } from "./pushNotifications";

export const ADMIN_NOTIFICATION_CATEGORIES = ["general", "calls", "quotes", "laura", "email"] as const;
export type AdminNotificationCategory = (typeof ADMIN_NOTIFICATION_CATEGORIES)[number];
export type AdminNotificationFilter = AdminNotificationCategory | "all";

export function getAdminNotificationCategory(type: string): AdminNotificationCategory {
  if (type.startsWith("voice_call_")) return "calls";
  if (type === "chat_question" || type === "chat_handoff_requested" || type === "chat_after_hours") return "laura";
  if (type === "quote_created" || type === "chat_lead" || type.startsWith("quote_")) return "quotes";
  if (type.startsWith("email_") || type.startsWith("marketing_")) return "email";
  return "general";
}

export type AdminNotificationInput = {
  type: string;
  title: string;
  body: string;
  severity?: "info" | "success" | "warning" | "error" | "critical";
  href?: string | null;
  entityType?: string | null;
  entityId?: number | null;
  metadata?: Record<string, unknown>;
  dedupeKey?: string | null;
};

export async function notifyAdmin(input: AdminNotificationInput) {
  if (input.dedupeKey) {
    const [existing] = await db
      .select()
      .from(adminNotificationsTable)
      .where(eq(adminNotificationsTable.dedupeKey, input.dedupeKey))
      .limit(1);
    if (existing) return existing;
  }

  const [created] = await db.insert(adminNotificationsTable).values({
    type: input.type,
    title: input.title,
    body: input.body,
    severity: input.severity ?? "info",
    href: input.href ?? null,
    entityType: input.entityType ?? null,
    entityId: input.entityId ?? null,
    metadata: input.metadata ?? {},
    dedupeKey: input.dedupeKey ?? null,
  }).onConflictDoNothing({ target: adminNotificationsTable.dedupeKey }).returning();

  if (created) {
    void sendAdminPushForNotification(created).catch((error) => {
      console.error("[push] admin notification delivery failed", error);
    });
  }
  return created ?? null;
}

export async function listAdminNotifications(limit = 25, category: AdminNotificationFilter = "all") {
  const safeLimit = Math.min(Math.max(Math.trunc(limit), 1), 100);
  const [allNotifications, unread] = await Promise.all([
    db.select().from(adminNotificationsTable)
      .orderBy(desc(adminNotificationsTable.createdAt))
      .limit(500),
    db.select({ id: adminNotificationsTable.id, type: adminNotificationsTable.type })
      .from(adminNotificationsTable)
      .where(isNull(adminNotificationsTable.readAt)),
  ]);
  const notifications = category === "all"
    ? allNotifications.slice(0, safeLimit)
    : allNotifications.filter((notification) => getAdminNotificationCategory(notification.type) === category).slice(0, safeLimit);
  const unreadByCategory = ADMIN_NOTIFICATION_CATEGORIES.reduce<Record<AdminNotificationCategory, number>>((counts, item) => {
    counts[item] = unread.filter((notification) => getAdminNotificationCategory(notification.type) === item).length;
    return counts;
  }, { general: 0, calls: 0, quotes: 0, laura: 0, email: 0 });

  return {
    notifications,
    unreadCount: category === "all" ? unread.length : unreadByCategory[category],
    unreadByCategory,
  };
}

export async function markAdminNotificationRead(id: number) {
  const [notification] = await db.update(adminNotificationsTable)
    .set({ readAt: new Date() })
    .where(and(eq(adminNotificationsTable.id, id), isNull(adminNotificationsTable.readAt)))
    .returning();
  return notification ?? null;
}

export async function markAllAdminNotificationsRead(category: AdminNotificationFilter = "all") {
  if (category === "all") {
    const result = await db.update(adminNotificationsTable)
      .set({ readAt: new Date() })
      .where(isNull(adminNotificationsTable.readAt))
      .returning({ id: adminNotificationsTable.id });
    return result.length;
  }

  const unread = await db.select({ id: adminNotificationsTable.id, type: adminNotificationsTable.type })
    .from(adminNotificationsTable)
    .where(isNull(adminNotificationsTable.readAt));
  const ids = unread
    .filter((notification) => getAdminNotificationCategory(notification.type) === category)
    .map((notification) => notification.id);
  if (!ids.length) return 0;

  const result = await db.update(adminNotificationsTable)
    .set({ readAt: new Date() })
    .where(inArray(adminNotificationsTable.id, ids))
    .returning({ id: adminNotificationsTable.id });
  return result.length;
}