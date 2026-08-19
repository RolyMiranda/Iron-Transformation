import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Bell, Check, CheckCheck, ChevronRight, CircleAlert, Inbox, Loader2, RefreshCw, X } from "lucide-react";
import { Link } from "wouter";

const BASE = import.meta.env.BASE_URL?.replace(/\/$/, "") || "";

export type AdminNotification = {
  id: number | string;
  type: string;
  title: string;
  body: string;
  severity: string;
  href?: string | null;
  createdAt: string;
  readAt?: string | null;
};

function notificationTone(severity: string) {
  if (severity === "critical" || severity === "error") {
    return "border-l-red-700 bg-red-950/[0.04] text-red-800";
  }
  if (severity === "warning") {
    return "border-l-amber-700 bg-amber-950/[0.04] text-amber-900";
  }
  return "border-l-primary bg-primary/[0.04] text-foreground";
}

function formatTime(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Hace un momento";
  return new Intl.DateTimeFormat("es-US", {
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

async function readNotifications(): Promise<AdminNotification[]> {
  const response = await fetch(`${BASE}/api/admin/notifications?limit=25`, {
    credentials: "include",
  });
  if (!response.ok) throw new Error("No se pudieron cargar las notificaciones.");
  const payload = await response.json();
  const records = Array.isArray(payload) ? payload : payload?.notifications ?? payload?.data;
  return Array.isArray(records) ? records : [];
}

async function postReadAll() {
  const response = await fetch(`${BASE}/api/admin/notifications/read-all`, {
    method: "POST",
    credentials: "include",
  });
  if (!response.ok) throw new Error("No se pudieron marcar las notificaciones.");
}

async function patchRead(id: number | string) {
  const response = await fetch(`${BASE}/api/admin/notifications/${id}/read`, {
    method: "PATCH",
    credentials: "include",
  });
  if (!response.ok) throw new Error("No se pudo marcar la notificación.");
}

export default function AdminNotifications() {
  const [isOpen, setIsOpen] = useState(false);
  const [notifications, setNotifications] = useState<AdminNotification[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const rootRef = useRef<HTMLDivElement>(null);

  const loadNotifications = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setNotifications(await readNotifications());
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "No se pudieron cargar las notificaciones.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadNotifications();
    const interval = window.setInterval(() => {
      void loadNotifications();
    }, 30_000);
    return () => window.clearInterval(interval);
  }, [loadNotifications]);

  useEffect(() => {
    const closeOnOutsideClick = (event: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) setIsOpen(false);
    };
    document.addEventListener("mousedown", closeOnOutsideClick);
    return () => document.removeEventListener("mousedown", closeOnOutsideClick);
  }, []);

  const unreadCount = useMemo(
    () => notifications.filter((notification) => !notification.readAt).length,
    [notifications],
  );

  const markAllRead = async () => {
    if (!unreadCount || busy) return;
    setBusy(true);
    setError("");
    try {
      await postReadAll();
      const now = new Date().toISOString();
      setNotifications((current) => current.map((notification) => ({ ...notification, readAt: notification.readAt ?? now })));
    } catch (markError) {
      setError(markError instanceof Error ? markError.message : "No se pudieron marcar las notificaciones.");
    } finally {
      setBusy(false);
    }
  };

  const markRead = async (id: number | string) => {
    const selected = notifications.find((notification) => notification.id === id);
    if (!selected || selected.readAt || busy) return;
    setBusy(true);
    setError("");
    try {
      await patchRead(id);
      setNotifications((current) =>
        current.map((notification) => notification.id === id ? { ...notification, readAt: new Date().toISOString() } : notification),
      );
    } catch (markError) {
      setError(markError instanceof Error ? markError.message : "No se pudo marcar la notificación.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div ref={rootRef} className="relative" data-testid="admin-notifications">
      <button
        type="button"
        aria-label={unreadCount ? `${unreadCount} notificaciones sin leer` : "Abrir notificaciones"}
        aria-expanded={isOpen}
        onClick={() => setIsOpen((current) => !current)}
        className="relative flex h-10 w-10 items-center justify-center border border-border bg-card text-muted-foreground transition-colors hover:border-primary/50 hover:text-primary"
        data-testid="button-open-notifications"
      >
        <Bell className="h-[17px] w-[17px]" />
        {unreadCount > 0 && (
          <span className="absolute -right-1 -top-1 flex min-h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[9px] font-bold text-primary-foreground" data-testid="badge-unread-notifications">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </button>

      {isOpen && (
        <section className="absolute right-0 top-12 z-50 w-[min(370px,calc(100vw-2rem))] overflow-hidden border border-border bg-card shadow-[0_18px_45px_hsl(var(--foreground)/0.14)]" aria-label="Actividad reciente" data-testid="panel-notifications">
          <div className="flex items-start justify-between border-b border-border px-4 py-3">
            <div>
              <div className="flex items-center gap-2">
                <span className="h-2 w-2 bg-primary" />
                <h2 className="text-xs font-bold uppercase tracking-[0.18em]">Actividad</h2>
              </div>
              <p className="mt-1 text-xs text-muted-foreground">
                {unreadCount ? `${unreadCount} pendientes de revisar` : "Todo está al día"}
              </p>
            </div>
            <div className="flex items-center gap-1">
              <button type="button" onClick={() => void loadNotifications()} className="p-1.5 text-muted-foreground hover:text-primary" aria-label="Actualizar notificaciones" data-testid="button-refresh-notifications">
                <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
              </button>
              <button type="button" onClick={() => setIsOpen(false)} className="p-1.5 text-muted-foreground hover:text-foreground" aria-label="Cerrar actividad" data-testid="button-close-notifications">
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {unreadCount > 0 && (
            <div className="flex justify-end border-b border-border px-4 py-2">
              <button type="button" onClick={() => void markAllRead()} disabled={busy} className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-widest text-primary hover:text-primary/70 disabled:opacity-50" data-testid="button-mark-all-notifications-read">
                <CheckCheck className="h-3.5 w-3.5" />
                Marcar todo leído
              </button>
            </div>
          )}

          {loading ? (
            <div className="space-y-3 p-4" data-testid="state-notifications-loading">
              {[0, 1, 2].map((item) => <div key={item} className="h-14 animate-pulse bg-secondary" />)}
            </div>
          ) : error ? (
            <div className="p-5" data-testid="state-notifications-error">
              <div className="flex gap-3 text-destructive">
                <CircleAlert className="mt-0.5 h-4 w-4 shrink-0" />
                <div>
                  <p className="text-xs font-semibold">{error}</p>
                  <button type="button" onClick={() => void loadNotifications()} className="mt-3 inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-widest underline underline-offset-4" data-testid="button-retry-notifications">
                    <RefreshCw className="h-3 w-3" /> Reintentar
                  </button>
                </div>
              </div>
            </div>
          ) : notifications.length === 0 ? (
            <div className="px-6 py-10 text-center" data-testid="state-notifications-empty">
              <Inbox className="mx-auto h-8 w-8 text-muted-foreground/50" />
              <p className="mt-3 text-sm font-semibold">Sin actividad nueva</p>
              <p className="mt-1 text-xs text-muted-foreground">Aquí aparecerán nuevos contactos, pedidos y alertas.</p>
            </div>
          ) : (
            <div className="max-h-[min(430px,60vh)] overflow-y-auto" data-testid="list-notifications">
              {notifications.map((notification) => {
                const content = (
                  <>
                    <div className="flex items-start justify-between gap-3">
                      <p className="text-xs font-bold leading-4">{notification.title}</p>
                      {!notification.readAt && <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />}
                    </div>
                    <p className="mt-1 text-xs leading-4 text-muted-foreground">{notification.body}</p>
                    <div className="mt-2 flex items-center justify-between gap-2 text-[10px] uppercase tracking-wider text-muted-foreground/70">
                      <span>{formatTime(notification.createdAt)}</span>
                      {notification.href && <ChevronRight className="h-3 w-3 text-primary" />}
                    </div>
                  </>
                );
                return notification.href ? (
                  <Link key={notification.id} href={notification.href} onClick={() => { void markRead(notification.id); setIsOpen(false); }} className={`block border-l-2 px-4 py-3 transition-colors hover:bg-secondary/60 ${notificationTone(notification.severity)} ${notification.readAt ? "opacity-60" : ""}`} data-testid={`link-notification-${notification.id}`}>
                    {content}
                  </Link>
                ) : (
                  <button key={notification.id} type="button" onClick={() => void markRead(notification.id)} className={`block w-full border-l-2 px-4 py-3 text-left transition-colors hover:bg-secondary/60 ${notificationTone(notification.severity)} ${notification.readAt ? "opacity-60" : ""}`} data-testid={`button-notification-${notification.id}`}>
                    {content}
                  </button>
                );
              })}
            </div>
          )}

          {busy && <div className="flex items-center gap-2 border-t border-border px-4 py-2 text-[10px] uppercase tracking-widest text-muted-foreground"><Loader2 className="h-3 w-3 animate-spin" /> Actualizando</div>}
        </section>
      )}
    </div>
  );
}