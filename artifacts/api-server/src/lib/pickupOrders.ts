import { and, eq, lt } from "drizzle-orm";
import { db, ordersTable } from "@workspace/db";

export const PICKUP_READY_DELAY_HOURS = 24;
export const PICKUP_EXPIRY_AFTER_ORDER_HOURS = 48;

export function getPickupWindow(now = new Date()) {
  const pickupReadyAt = new Date(now.getTime() + PICKUP_READY_DELAY_HOURS * 60 * 60 * 1000);
  const pickupExpiresAt = new Date(now.getTime() + PICKUP_EXPIRY_AFTER_ORDER_HOURS * 60 * 60 * 1000);
  return { pickupReadyAt, pickupExpiresAt };
}

export async function expirePickupOrders() {
  const now = new Date();
  await db
    .update(ordersTable)
    .set({
      status: "pickup-expired",
      paymentStatus: "expired",
    })
    .where(and(
      eq(ordersTable.orderType, "shop"),
      eq(ordersTable.fulfillmentMethod, "pickup"),
      eq(ordersTable.status, "pending-pickup"),
      lt(ordersTable.pickupExpiresAt, now),
    ));
}

export function isPickupOrderExpired(order: {
  fulfillmentMethod: string;
  status: string;
  pickupExpiresAt: Date | null;
}, now = new Date()) {
  return order.fulfillmentMethod === "pickup"
    && (order.status === "pickup-expired" || (order.pickupExpiresAt != null && order.pickupExpiresAt <= now));
}