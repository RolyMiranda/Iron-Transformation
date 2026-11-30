import { and, desc, eq, inArray, isNull, lt } from "drizzle-orm";
import { adminNotificationsTable, db } from "@workspace/db";
import { sendAdminPushForNotification } from "./pushNotifications";
import {
  ADMIN_NOTIFICATION_CATEGORIES,
  getAdminNotificationCategory,
  type AdminNotificationCategory,
  type AdminNotificationFilter,
} from "./adminNotificationCategories";
import {
  getQuoteNotificationRetentionCutoff,
  isQuoteAdminNotification,
} from "./adminNotificationRetention";

export { ADMIN_NOTIFICATION_CATEGORIES, getAdminNotificationCategory };
export type { AdminNotificationCategory, AdminNotificationFilter };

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
    const delivery = sendAdminPushForNotification(created).catch((error) => {
      console.error("[push] admin notification delivery failed", error);
    });
    // Finish the provider request before acknowledging a new quote submission.
    // Other notifications keep their existing asynchronous delivery behavior.
    if (input.type === "quote_created") await delivery;
  }
  return created ?? null;
}

export async function listAdminNotifications(limit = 25, category: AdminNotificationFilter = "all") {
  const safeLimit = Math.min(Math.max(Math.trunc(limit), 1), 100);
  const retentionCutoff = getQuoteNotificationRetentionCutoff();
  const unreadQuotes = await db.select({
    id: adminNotificationsTable.id,
    type: adminNotificationsTable.type,
  })
    .from(adminNotificationsTable)
    .where(and(
      isNull(adminNotificationsTable.readAt),
      lt(adminNotificationsTable.createdAt, retentionCutoff),
    ));
  const expiredQuoteIds = unreadQuotes
    .filter((notification) => isQuoteAdminNotification(notification.type))
    .map((notification) => notification.id);
  if (expiredQuoteIds.length) {
    await db.update(adminNotificationsTable)
      .set({ readAt: new Date() })
      .where(and(
        inArray(adminNotificationsTable.id, expiredQuoteIds),
        isNull(adminNotificationsTable.readAt),
      ));
  }

  const [allNotifications, unread] = await Promise.all([
    db.select().from(adminNotificationsTable)
      .orderBy(desc(adminNotificationsTable.createdAt))
      .limit(1000),
    db.select({
      id: adminNotificationsTable.id,
      type: adminNotificationsTable.type,
      metadata: adminNotificationsTable.metadata,
      createdAt: adminNotificationsTable.createdAt,
    })
      .from(adminNotificationsTable)
      .where(isNull(adminNotificationsTable.readAt)),
  ]);
  const visibleNotifications = allNotifications.filter((notification) =>
    // Opens are campaign-level contact activity, not actionable admin alerts.
    notification.type !== "email_opened"
      && (!isQuoteAdminNotification(notification.type)
        || notification.createdAt >= retentionCutoff),
  );
  const visibleUnread = unread.filter((notification) => notification.type !== "email_opened");
  const notifications = category === "all"
    ? visibleNotifications.slice(0, safeLimit)
    : visibleNotifications.filter((notification) =>
      getAdminNotificationCategory(notification.type, notification.metadata) === category,
    ).slice(0, safeLimit);
  const unreadByCategory = ADMIN_NOTIFICATION_CATEGORIES.reduce<Record<AdminNotificationCategory, number>>((counts, item) => {
    counts[item] = visibleUnread.filter((notification) =>
      getAdminNotificationCategory(notification.type, notification.metadata) === item
        && (!isQuoteAdminNotification(notification.type)
          || notification.createdAt >= retentionCutoff),
    ).length;
    return counts;
  }, { general: 0, calls: 0, quotes: 0, laura: 0, email: 0 });

  return {
    notifications,
    unreadCount: category === "all" ? visibleUnread.length : unreadByCategory[category],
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

  const unread = await db.select({
    id: adminNotificationsTable.id,
    type: adminNotificationsTable.type,
    metadata: adminNotificationsTable.metadata,
  })
    .from(adminNotificationsTable)
    .where(isNull(adminNotificationsTable.readAt));
  const ids = unread
    .filter((notification) => getAdminNotificationCategory(notification.type, notification.metadata) === category)
    .map((notification) => notification.id);
  if (!ids.length) return 0;

  const result = await db.update(adminNotificationsTable)
    .set({ readAt: new Date() })
    .where(inArray(adminNotificationsTable.id, ids))
    .returning({ id: adminNotificationsTable.id });
  return result.length;
}