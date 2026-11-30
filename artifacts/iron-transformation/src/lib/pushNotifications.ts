const BASE = import.meta.env.BASE_URL?.replace(/\/$/, "") || "";

export type PushAudience = "admin" | "visitor";

function isSupported() {
  return typeof window !== "undefined" &&
    "Notification" in window &&
    "serviceWorker" in navigator &&
    "PushManager" in window;
}

function decodeBase64Url(value: string): ArrayBuffer {
  const padding = "=".repeat((4 - (value.length % 4)) % 4);
  const binary = window.atob(value.replace(/-/g, "+").replace(/_/g, "/") + padding);
  const buffer = new ArrayBuffer(binary.length);
  const bytes = new Uint8Array(buffer);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return buffer;
}

async function getRegistration() {
  return navigator.serviceWorker.register(`${BASE}/sw.js`, { scope: `${BASE || "/"}` });
}

export async function registerPushSubscription(audience: PushAudience, conversationId?: string) {
  if (!isSupported()) throw new Error("Push notifications are not supported in this browser.");
  if (Notification.permission !== "granted") throw new Error("Notification permission is not granted.");

  const keyResponse = await fetch(`${BASE}/api/push/public-key`, { credentials: "include" });
  if (!keyResponse.ok) throw new Error("Push notifications are not configured.");
  const { publicKey } = await keyResponse.json() as { publicKey?: string };
  if (!publicKey) throw new Error("Push notifications are not configured.");

  const registration = await getRegistration();
  const subscription = await registration.pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: decodeBase64Url(publicKey),
  });
  const body = {
    subscription: subscription.toJSON(),
    ...(audience === "visitor" ? { conversationId } : {}),
  };

  const endpoint = audience === "admin"
    ? `${BASE}/api/admin/push-subscription`
    : `${BASE}/api/push/visitor-subscription`;
  const response = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify(body),
  });
  if (!response.ok) {
    const detail = await response.json().catch(() => null) as { error?: string } | null;
    throw new Error(detail?.error || "Unable to save push subscription.");
  }
  return subscription;
}

export async function requestAndRegisterPushSubscription(audience: PushAudience, conversationId?: string) {
  if (!isSupported()) throw new Error("Push notifications are not supported in this browser.");
  const permission = Notification.permission === "granted"
    ? "granted"
    : await Notification.requestPermission();
  if (permission !== "granted") throw new Error("Notification permission was not granted.");
  return registerPushSubscription(audience, conversationId);
}

export async function revokePushSubscription(audience: PushAudience, conversationId?: string) {
  if (!isSupported()) return;
  const registration = await navigator.serviceWorker.getRegistration(`${BASE || "/"}`);
  const subscription = await registration?.pushManager.getSubscription();
  if (!subscription) return;

  const endpoint = audience === "admin"
    ? `${BASE}/api/admin/push-subscription`
    : `${BASE}/api/push/visitor-subscription`;
  const body = audience === "admin"
    ? { endpoint: subscription.endpoint }
    : { endpoint: subscription.endpoint, conversationId };
  const response = await fetch(endpoint, {
    method: "DELETE",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify(body),
  });
  if (!response.ok) {
    const detail = await response.json().catch(() => null) as { error?: string } | null;
    throw new Error(detail?.error || "Unable to disable push notifications.");
  }
}