import { createECDH, createHmac } from "node:crypto";
import webpush, { type PushSubscription as WebPushSubscription } from "web-push";
import { and, eq, inArray } from "drizzle-orm";
import { db, pushSubscriptionsTable } from "@workspace/db";
import { logger } from "./logger";
import { getAdminPushCopy, getAdminPushTag } from "./adminPushCopy";

type PushAudience = "admin" | "visitor";

type StoredSubscription = {
  endpoint: string;
  keys: {
    p256dh: string;
    auth: string;
  };
};

type PushPayload = {
  title: string;
  body: string;
  url?: string;
  tag?: string;
};

const VAPID_SUBJECT = process.env.VAPID_SUBJECT?.trim() || "mailto:sales@irontransformation.com";
const CURVE_ORDER = BigInt("0xffffffff00000000ffffffffffffffffbce6faada7179e84f3b9cac2fc632551");

function toBase64Url(value: Buffer): string {
  return value.toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function createStableVapidDetails() {
  const sessionSecret = process.env.SESSION_SECRET?.trim();
  if (!sessionSecret) return null;

  // Derive one stable P-256 key from the existing session secret. This keeps
  // subscriptions valid across restarts without storing another private key or
  // asking the operator to paste credentials into chat.
  const digest = createHmac("sha256", sessionSecret).update("iron-transformation:web-push:v1").digest();
  const scalar = (BigInt(`0x${digest.toString("hex")}`) % (CURVE_ORDER - 1n)) + 1n;
  const privateKey = Buffer.from(scalar.toString(16).padStart(64, "0"), "hex");
  const ecdh = createECDH("prime256v1");
  ecdh.setPrivateKey(privateKey);
  const publicKey = ecdh.getPublicKey(undefined, "uncompressed");

  return {
    subject: VAPID_SUBJECT,
    publicKey: toBase64Url(publicKey),
    privateKey: toBase64Url(privateKey),
  };
}

const vapidDetails = createStableVapidDetails();
if (vapidDetails) {
  webpush.setVapidDetails(vapidDetails.subject, vapidDetails.publicKey, vapidDetails.privateKey);
}

export function getPushPublicKey(): string | null {
  return vapidDetails?.publicKey ?? null;
}

function isPushAudience(value: string): value is PushAudience {
  return value === "admin" || value === "visitor";
}

export async function upsertPushSubscription(input: {
  audience: PushAudience;
  endpoint: string;
  p256dh: string;
  auth: string;
  conversationPublicId?: string | null;
}) {
  const [subscription] = await db.insert(pushSubscriptionsTable).values({
    audience: input.audience,
    endpoint: input.endpoint,
    p256dh: input.p256dh,
    auth: input.auth,
    conversationPublicId: input.conversationPublicId ?? null,
    updatedAt: new Date(),
  }).onConflictDoUpdate({
    target: [pushSubscriptionsTable.endpoint, pushSubscriptionsTable.audience],
    set: {
      p256dh: input.p256dh,
      auth: input.auth,
      conversationPublicId: input.conversationPublicId ?? null,
      updatedAt: new Date(),
    },
  }).returning();
  return subscription ?? null;
}

export async function removePushSubscription(input: {
  audience: PushAudience;
  endpoint: string;
  conversationPublicId?: string | null;
}) {
  const conditions = [
    eq(pushSubscriptionsTable.audience, input.audience),
    eq(pushSubscriptionsTable.endpoint, input.endpoint),
  ];
  if (input.conversationPublicId) {
    conditions.push(eq(pushSubscriptionsTable.conversationPublicId, input.conversationPublicId));
  }
  const removed = await db.delete(pushSubscriptionsTable)
    .where(and(...conditions))
    .returning({ id: pushSubscriptionsTable.id });
  return removed.length;
}

export async function sendPushToAudience(audience: PushAudience, payload: PushPayload, conversationPublicId?: string) {
  if (!vapidDetails) {
    logger.warn("Web Push skipped because SESSION_SECRET is not configured");
    return { sent: 0, removed: 0 };
  }

  const conditions = [eq(pushSubscriptionsTable.audience, audience)];
  if (conversationPublicId) {
    conditions.push(eq(pushSubscriptionsTable.conversationPublicId, conversationPublicId));
  }
  const subscriptions = await db.select().from(pushSubscriptionsTable).where(and(...conditions));
  if (!subscriptions.length) return { sent: 0, removed: 0 };

  const invalidIds: number[] = [];
  let sent = 0;
  await Promise.all(subscriptions.map(async (subscription) => {
    const webPushSubscription: WebPushSubscription = {
      endpoint: subscription.endpoint,
      keys: { p256dh: subscription.p256dh, auth: subscription.auth },
    };
    try {
      await webpush.sendNotification(webPushSubscription, JSON.stringify(payload), {
        TTL: audience === "admin" ? 24 * 60 * 60 : 60,
        timeout: 5_000,
        urgency: "normal",
      });
      sent += 1;
    } catch (error: unknown) {
      const statusCode = typeof error === "object" && error !== null && "statusCode" in error
        ? Number((error as { statusCode?: unknown }).statusCode)
        : undefined;
      if (statusCode === 404 || statusCode === 410) {
        invalidIds.push(subscription.id);
      } else {
        logger.warn({ err: error, subscriptionId: subscription.id, audience }, "Web Push delivery failed");
      }
    }
  }));

  if (invalidIds.length) {
    await db.delete(pushSubscriptionsTable).where(inArray(pushSubscriptionsTable.id, invalidIds));
  }
  return { sent, removed: invalidIds.length };
}

export async function sendAdminPushForNotification(input: { id?: number; type: string; href?: string | null }) {
  const url = input.href && input.href.startsWith("/") && !input.href.startsWith("//")
    ? input.href
    : "/admin";
  return sendPushToAudience("admin", {
    ...getAdminPushCopy(input.type),
    url,
    tag: getAdminPushTag(input.type,input.id),
  });
}

export async function sendVisitorReplyPush(conversationPublicId: string) {
  return sendPushToAudience("visitor", {
    title: "Iron Transformation",
    body: "El equipo respondió en tu conversación con Mía.",
    url: "/",
    tag: `chat-reply-${conversationPublicId}`,
  }, conversationPublicId);
}

export function validatePushAudience(value: string): PushAudience | null {
  return isPushAudience(value) ? value : null;
}