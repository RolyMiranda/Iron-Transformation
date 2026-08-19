import { Router, type IRouter } from "express";
import { z } from "zod";
import { adminAuth } from "../middleware/adminAuth";
import {
  listAdminNotifications,
  markAdminNotificationRead,
  markAllAdminNotificationsRead,
} from "../lib/adminNotifications";

const router: IRouter = Router();

router.get("/admin/notifications", adminAuth, async (req, res): Promise<void> => {
  const parsed = z.coerce.number().int().min(1).max(100).default(25).safeParse(req.query.limit);
  const { notifications, unreadCount } = await listAdminNotifications(parsed.success ? parsed.data : 25);
  res.json({
    notifications: notifications.map((notification) => ({
      ...notification,
      createdAt: notification.createdAt.toISOString(),
      readAt: notification.readAt?.toISOString() ?? null,
    })),
    unreadCount,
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

router.post("/admin/notifications/read-all", adminAuth, async (_req, res): Promise<void> => {
  const count = await markAllAdminNotificationsRead();
  res.json({ ok: true, count });
});

export default router;