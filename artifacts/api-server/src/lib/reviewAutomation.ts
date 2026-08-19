import { and, eq, inArray, lte, or } from "drizzle-orm";
import {
  db,
  ordersTable,
  reviewRequestsTable,
  reviewSettingsTable,
  type Order,
} from "@workspace/db";
import { logger } from "./logger";
import { getReviewUrl, isTwilioEnabled, sendSms, type SmsSendResult } from "./twilioSms";

const DEFAULT_PROJECT_DELAY_HOURS = 2;
const DEFAULT_SHOP_DELAY_DAYS = 3;
const DEFAULT_REMINDER_DELAY_DAYS = 6;
const DEFAULT_TOKEN_LIFETIME_DAYS = 30;
const RETRY_DELAY_HOURS = 6;
const MANUAL_INITIAL_DELAY_HOURS = 24;
const MANUAL_REMINDER_INTERVAL_HOURS = 72;
const MANUAL_MAX_REMINDERS = 3;

type ReviewSettings = typeof reviewSettingsTable.$inferSelect;

function addHours(date: Date, hours: number) {
  return new Date(date.getTime() + hours * 60 * 60 * 1000);
}

function addDays(date: Date, days: number) {
  return addHours(date, days * 24);
}

function orderProjectType(order: Order) {
  if (order.orderType === "shop") {
    return order.items[0]?.name || "product";
  }
  return order.items[0]?.name || "custom project";
}

async function getSettings(): Promise<ReviewSettings> {
  const [settings] = await db.select().from(reviewSettingsTable).limit(1);
  return settings ?? {
    id: 0,
    googleReviewUrl: null,
    initialSmsTemplate: null,
    reminderSmsTemplate: null,
    guidePhrases: {},
    moduleEnabled: true,
    platformOrder: ["google", "facebook", "yelp"],
    facebookUrl: null,
    yelpUrl: null,
    projectDelayHours: DEFAULT_PROJECT_DELAY_HOURS,
    shopDelayDays: DEFAULT_SHOP_DELAY_DAYS,
    reminderDelayDays: DEFAULT_REMINDER_DELAY_DAYS,
    tokenLifetimeDays: DEFAULT_TOKEN_LIFETIME_DAYS,
    updatedAt: new Date(0),
  };
}

export async function ensureReviewRequestForOrder(order: Order, now = new Date()) {
  const settings = await getSettings();
  if (!settings.moduleEnabled) return null;

  const isShopDelivered = order.orderType === "shop" && order.shippingStatus === "delivered";
  const isProjectInstalled = order.orderType !== "shop" && order.status === "installed";
  if (!isShopDelivered && !isProjectInstalled) return null;

  const existing = await db
    .select()
    .from(reviewRequestsTable)
    .where(eq(reviewRequestsTable.orderId, order.id))
    .limit(1);
  if (existing[0]) return existing[0];

  const completedAt = isShopDelivered
    ? order.deliveredAt ?? now
    : now;
  const sendAfterAt = isShopDelivered
    ? addDays(completedAt, Math.max(0, settings.shopDelayDays ?? DEFAULT_SHOP_DELAY_DAYS))
    : addHours(completedAt, Math.max(0, settings.projectDelayHours ?? DEFAULT_PROJECT_DELAY_HOURS));
  const tokenExpiresAt = addDays(
    sendAfterAt,
    Math.max(1, settings.tokenLifetimeDays ?? DEFAULT_TOKEN_LIFETIME_DAYS),
  );

  const [created] = await db
    .insert(reviewRequestsTable)
    .values({
      token: crypto.randomUUID().replaceAll("-", "") + crypto.randomUUID().replaceAll("-", ""),
      orderId: order.id,
      customerName: order.customerName,
      customerEmail: order.customerEmail,
      customerPhone: order.customerPhone,
      orderType: order.orderType === "shop" ? "shop" : "project",
      projectType: orderProjectType(order),
      sendAfterAt,
      tokenExpiresAt,
    })
    .onConflictDoNothing({ target: reviewRequestsTable.orderId })
    .returning();

  if (created) {
    logger.info({ orderId: order.id, orderType: created.orderType, sendAfterAt }, "Review request queued");
    return created;
  }

  const [afterConflict] = await db
    .select()
    .from(reviewRequestsTable)
    .where(eq(reviewRequestsTable.orderId, order.id))
    .limit(1);
  return afterConflict ?? null;
}

async function sendReviewMessage(
  request: typeof reviewRequestsTable.$inferSelect,
  mode: "initial" | "reminder",
  reminderNumber?: number,
): Promise<SmsSendResult> {
  const settings = await getSettings();
  const template = mode === "reminder"
    ? settings.reminderSmsTemplate
    : settings.initialSmsTemplate;
  const fallback = mode === "reminder"
    ? "Hi {{name}}, a quick reminder from Iron Transformation. We would appreciate your honest feedback about your {{projectType}}: {{link}} Reply STOP to opt out."
    : "Hi {{name}}, thank you for choosing Iron Transformation. Would you share your honest experience with your {{projectType}} on Google? {{link}} Reply STOP to opt out.";
  const body = (template || fallback)
    .replaceAll("{{name}}", request.customerName.split(/\s+/)[0] || "there")
    .replaceAll("{{link}}", getReviewUrl(request.token))
    .replaceAll("{{projectType}}", request.projectType || "project")
    .trim();
  const modeKey = mode === "reminder"
    ? request.campaignSource === "manual" && reminderNumber
      ? `reminder:${reminderNumber}`
      : "reminder"
    : "initial";
  return sendSms(request.customerPhone || "", body, {
    category: "review",
    eventType: mode === "reminder" ? "review_reminder" : "review_initial",
    dedupeKey: `review:${request.id}:${modeKey}`,
    metadata: { reviewRequestId: request.id, orderId: request.orderId },
  });
}

async function sendInitial(request: typeof reviewRequestsTable.$inferSelect) {
  if (!request.customerPhone || !(await isTwilioEnabled())) return;
  const settings = await getSettings();
  if (!settings.googleReviewUrl?.trim()) return;
  if (request.smsSentAt) return;
  if (request.googleClickedAt) return;
  if (request.smsLastAttemptAt && request.smsLastAttemptAt > addHours(new Date(), -RETRY_DELAY_HOURS)) return;

  const sms = await sendReviewMessage(request, "initial");
  if (sms.ok) {
    await db.update(reviewRequestsTable).set({
      status: "sent",
      smsSentAt: new Date(),
      smsMessageSid: sms.messageSid,
      initialSmsMessageSid: sms.messageSid,
      initialSmsDeliveryStatus: "queued",
      smsDeliveryStatus: "queued",
      smsLastAttemptAt: new Date(),
      smsAttemptCount: (request.smsAttemptCount ?? 0) + 1,
      smsError: null,
    }).where(eq(reviewRequestsTable.id, request.id));
  } else {
    await db.update(reviewRequestsTable).set({
      smsLastAttemptAt: new Date(),
      smsAttemptCount: (request.smsAttemptCount ?? 0) + 1,
      smsError: sms.error,
    }).where(eq(reviewRequestsTable.id, request.id));
  }
}

async function sendReminder(request: typeof reviewRequestsTable.$inferSelect, now: Date, settings: ReviewSettings) {
  if (!request.customerPhone || !request.smsSentAt || request.googleClickedAt) return;
  if (!settings.googleReviewUrl?.trim()) return;
  const isManual = request.campaignSource === "manual";
  const reminderCount = request.reminderCount ?? 0;
  const maxReminders = isManual ? MANUAL_MAX_REMINDERS : 1;
  if (reminderCount >= maxReminders || ["submitted", "opted_out", "closed"].includes(request.status)) return;
  const reminderAnchor = reminderCount > 0 && request.reminderSentAt
    ? request.reminderSentAt
    : request.smsSentAt;
  const reminderAt = isManual
    ? addHours(reminderAnchor, MANUAL_REMINDER_INTERVAL_HOURS)
    : addDays(reminderAnchor, Math.max(1, settings.reminderDelayDays ?? DEFAULT_REMINDER_DELAY_DAYS));
  if (now < reminderAt) return;
  if (!(await isTwilioEnabled())) return;

  const nextReminderCount = reminderCount + 1;
  const sms = await sendReviewMessage(request, "reminder", nextReminderCount);
  if (sms.ok) {
    await db.update(reviewRequestsTable).set({
      status: "reminder_sent",
      reminderSentAt: now,
      reminderCount: nextReminderCount,
      smsMessageSid: sms.messageSid,
      reminderSmsMessageSid: sms.messageSid,
      reminderSmsDeliveryStatus: "queued",
      smsDeliveryStatus: "queued",
      smsError: null,
    }).where(eq(reviewRequestsTable.id, request.id));
  } else {
    await db.update(reviewRequestsTable).set({ smsError: sms.error }).where(eq(reviewRequestsTable.id, request.id));
  }
}

export async function processReviewAutomation() {
  const settings = await getSettings();
  if (!settings.moduleEnabled) return;

  const eligibleOrders = await db
    .select()
    .from(ordersTable)
    .where(or(
      and(eq(ordersTable.orderType, "shop"), eq(ordersTable.shippingStatus, "delivered")),
      and(eq(ordersTable.orderType, "project"), eq(ordersTable.status, "installed")),
    ));
  for (const order of eligibleOrders) await ensureReviewRequestForOrder(order);

  const now = new Date();
  const requests = await db
    .select()
    .from(reviewRequestsTable)
    .where(inArray(reviewRequestsTable.status, ["pending", "sent", "opened", "reminder_sent"]));

  for (const request of requests) {
    if (request.tokenExpiresAt && request.tokenExpiresAt <= now) {
      await db.update(reviewRequestsTable).set({ status: "closed" }).where(eq(reviewRequestsTable.id, request.id));
      continue;
    }
    if (request.status === "pending" && (!request.sendAfterAt || request.sendAfterAt <= now)) {
      await sendInitial(request);
      continue;
    }
    await sendReminder(request, now, settings);
  }
}

export function startReviewAutomationPoller() {
  const run = () => processReviewAutomation().catch((error) => {
    logger.error({ err: error }, "Review automation failed");
  });
  void run();
  setInterval(run, 15 * 60 * 1000);
}

export const MANUAL_REVIEW_INITIAL_DELAY_HOURS = MANUAL_INITIAL_DELAY_HOURS;
export const MANUAL_REVIEW_REMINDER_INTERVAL_HOURS = MANUAL_REMINDER_INTERVAL_HOURS;
export const MANUAL_REVIEW_MAX_REMINDERS = MANUAL_MAX_REMINDERS;