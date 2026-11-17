import { Router, type IRouter } from "express";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { db, adminNotificationsTable } from "@workspace/db";
import { adminAuth } from "../middleware/adminAuth";
import {
  ADMIN_NOTIFICATION_CATEGORIES,
  listAdminNotifications,
  markAdminNotificationRead,
  markAllAdminNotificationsRead,
  getAdminNotificationCategory,
} from "../lib/adminNotifications";

const router: IRouter = Router();

router.patch("/admin/notifications/:id/unread", adminAuth, async (req, res): Promise<void> => {
  const id = Number(req.params.id);
  if (!Number.isSafeInteger(id) || id <= 0) { res.status(400).json({ error: "Notificación inválida." }); return; }
  const result = await db.update(adminNotificationsTable).set({ readAt: null }).where(eq(adminNotificationsTable.id, id)).returning({ id: adminNotificationsTable.id });
  if (!result.length) { res.status(404).json({ error: "Notificación no encontrada." }); return; }
  res.json({ id, readAt: null });
});

router.get("/admin/notifications", adminAuth, async (req, res): Promise<void> => {
  const parsed = z.coerce.number().int().min(1).max(100).default(25).safeParse(req.query.limit);
  const category = z.enum(["all", ...ADMIN_NOTIFICATION_CATEGORIES]).default("all").safeParse(req.query.category);
  const filter = category.success ? category.data : "all";
  const { notifications, unreadCount, unreadByCategory } = await listAdminNotifications(parsed.success ? parsed.data : 25, filter);
  res.json({
    notifications: notifications.map((notification) => ({
      ...notification,
      href: notification.entityId && notification.entityType === "quote"
        ? `/admin/quotes?quoteId=${notification.entityId}`
        : notification.entityId && notification.entityType === "voice_call"
          ? `/admin?callId=${notification.entityId}`
          : notification.href,
      category: getAdminNotificationCategory(notification.type, notification.metadata),
      createdAt: notification.createdAt.toISOString(),
      readAt: notification.readAt?.toISOString() ?? null,
    })),
    unreadCount,
    unreadByCategory,
  });
});

router.patch("/admin/notifications/:id/read", adminAuth, async (req, res): Promise<void> => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: "Invalid notification id" });
    return;
  }
  const notification = await markAdminNotificationRead(id);
  if (!notification) {
    res.status(404).json({ error: "Notification not found" });
    return;
  }
  res.json({
    ...notification,
    createdAt: notification.createdAt.toISOString(),
    readAt: notification.readAt?.toISOString() ?? null,
  });
});

router.post("/admin/notifications/read-all", adminAuth, async (req, res): Promise<void> => {
  const category = z.enum(["all", ...ADMIN_NOTIFICATION_CATEGORIES]).default("all").safeParse(req.query.category);
  const count = await markAllAdminNotificationsRead(category.success ? category.data : "all");
  res.json({ ok: true, count });
});

export default router;