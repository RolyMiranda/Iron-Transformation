export const ADMIN_NOTIFICATION_CATEGORIES = ["general", "calls", "quotes", "laura", "email"] as const;
export type AdminNotificationCategory = (typeof ADMIN_NOTIFICATION_CATEGORIES)[number];
export type AdminNotificationFilter = AdminNotificationCategory | "all";
export type AdminNotificationMetadata = Record<string, unknown> | null | undefined;

export function getAdminNotificationCategory(
  type: string,
  metadata?: AdminNotificationMetadata,
): AdminNotificationCategory {
  if (type.startsWith("voice_call_")) return "calls";
  if (type === "chat_lead") {
    return metadata?.source === "laura-vapi-call" ? "calls" : "laura";
  }
  if (type === "chat_question" || type === "chat_handoff_requested" || type === "chat_after_hours") {
    return "laura";
  }
  if (type === "quote_created" || type.startsWith("quote_")) return "quotes";
  if (type.startsWith("email_") || type.startsWith("marketing_")) return "email";
  return "general";
}
