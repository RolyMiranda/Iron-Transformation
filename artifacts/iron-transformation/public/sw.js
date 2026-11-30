const scope = self.registration.scope;

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("push", (event) => {
  let payload = {};
  try {
    payload = event.data ? event.data.json() : {};
  } catch {
    payload = {};
  }

  const title = typeof payload.title === "string" ? payload.title : "Iron Transformation";
  const body = typeof payload.body === "string"
    ? payload.body
    : "Hay una actualización pendiente.";
  const tag = typeof payload.tag === "string" ? payload.tag : "iron-transformation";
  const requestedUrl = typeof payload.url === "string" ? payload.url : "";
  const url = requestedUrl.startsWith("/") && !requestedUrl.startsWith("//")
    ? requestedUrl
    : `${scope}admin`;

  event.waitUntil(self.registration.showNotification(title, {
    body,
    tag,
    icon: `${scope}favicon.svg`,
    badge: `${scope}favicon.svg`,
    data: { url },
  }));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const targetUrl = event.notification.data?.url || `${scope}admin`;
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clients) => {
      const existing = clients.find((client) => "focus" in client);
      if (existing) {
        existing.navigate(targetUrl);
        return existing.focus();
      }
      return self.clients.openWindow(targetUrl);
    }),
  );
});