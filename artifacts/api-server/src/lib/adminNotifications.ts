import { and, desc, eq, isNull } from "drizzle-orm";
import { adminNotificationsTable, db } from "@workspace/db";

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

  return created ?? null;
}

export async function listAdminNotifications(limit = 25) {
  const safeLimit = Math.min(Math.max(Math.trunc(limit), 1), 100);
  const [notifications, unread] = await Promise.all([
    db.select().from(adminNotificationsTable)
      .orderBy(desc(adminNotificationsTable.createdAt))
      .limit(safeLimit),
    db.select({ id: adminNotificationsTable.id })
      .from(adminNotificationsTable)
      .where(isNull(adminNotificationsTable.readAt)),
  ]);
  return { notifications, unreadCount: unread.length };
}

export async function markAdminNotificationRead(id: number) {
  const [notification] = await db.update(adminNotificationsTable)
    .set({ readAt: new Date() })
    .where(and(eq(adminNotificationsTable.id, id), isNull(adminNotificationsTable.readAt)))
    .returning();
  return notification ?? null;
}

export async function markAllAdminNotificationsRead() {
  const result = await db.update(adminNotificationsTable)
    .set({ readAt: new Date() })
    .where(isNull(adminNotificationsTable.readAt))
    .returning({ id: adminNotificationsTable.id });
  return result.length;
}