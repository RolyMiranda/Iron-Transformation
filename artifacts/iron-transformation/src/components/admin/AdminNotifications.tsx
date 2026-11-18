import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Bell, CheckCheck, ChevronRight, CircleAlert, FileText, Inbox, Loader2, Mail, MessageCircle, PhoneCall, RefreshCw, ClipboardList, Settings2, X, type LucideIcon } from "lucide-react";
import { Link, useLocation } from "wouter";
import { getListQuotesQueryKey, useListQuotes } from "@workspace/api-client-react";
import { toDrawerLocation } from "@/lib/adminOperations";
import { Button } from "@workspace/iron-transformation-design-system/components/ui/button";
import { Checkbox } from "@workspace/iron-transformation-design-system/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@workspace/iron-transformation-design-system/components/ui/dialog";
import { Input } from "@workspace/iron-transformation-design-system/components/ui/input";
import { QuoteImageGallery } from "@/components/admin/QuoteImageGallery";
import AdminPushNotifications from "@/components/admin/AdminPushNotifications";
import { notifyFailed, notifySaved } from "@/lib/adminFeedback";
import {
  readAdminAlertPreferences,
  writeAdminAlertPreferences,
  type AdminAlertPreferences,
} from "@/lib/adminAlertPreferences";

const BASE = import.meta.env.BASE_URL?.replace(/\/$/, "") || "";

export type AdminNotification = {
  id: number | string;
  type: string;
  title: string;
  body: string;
  severity: string;
  category?: NotificationCategory;
  href?: string | null;
  createdAt: string;
  readAt?: string | null;
  metadata?: Record<string, unknown>;
};

type NotificationCategory = "all" | "general" | "calls" | "quotes" | "laura" | "email";
type NotificationPayload = {
  notifications: AdminNotification[];
  unreadCount: number;
  unreadByCategory?: Partial<Record<NotificationCategory, number>>;
};

const CATEGORY_META: Record<NotificationCategory, {
  label: string;
  description: string;
  icon: LucideIcon;
}> = {
  all: {label:"Todo",description:"Toda la actividad administrativa",icon:Bell},
  general: { label: "Generales", description: "Actividad general del taller", icon: Bell },
  calls: { label: "Llamadas", description: "Llamadas nuevas de Mía", icon: PhoneCall },
  quotes: { label: "Cotizaciones", description: "Nuevas solicitudes y cotizaciones", icon: ClipboardList },
  laura: { label: "Mía", description: "Conversaciones y solicitudes humanas", icon: MessageCircle },
  email: { label: "Campañas por correo", description: "Campañas y actividad de email", icon: Mail },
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

function getNotificationKind(notification: AdminNotification): {
  label: string;
  icon: LucideIcon;
  tone: string;
} | null {
  const source = notification.metadata?.source;
  if (notification.type.startsWith("email_") || notification.type.startsWith("marketing_email_")) {
    const isFailure = notification.type.includes("failed")
      || notification.type.includes("bounced")
      || notification.type.includes("complained");
    const isOpened = notification.type.includes("opened");
    return {
      label: isFailure ? "CORREO · REVISAR" : isOpened ? "CORREO ABIERTO" : "CORREO",
      icon: Mail,
      tone: isFailure
        ? "border-destructive/30 bg-destructive/5 text-destructive"
        : "border-primary/30 bg-primary/10 text-primary",
    };
  }
  if (notification.type === "voice_call_lead" || (notification.type === "chat_lead" && source === "laura-vapi-call")) {
    return { label: "COTIZACIÓN POR LLAMADA", icon: PhoneCall, tone: "border-primary/30 bg-primary/10 text-primary" };
  }
  if (notification.type === "voice_call_new") {
    return { label: "LLAMADA NUEVA · MÍA", icon: PhoneCall, tone: "border-primary/30 bg-primary/10 text-primary" };
  }
  if (notification.type === "quote_created") {
    return { label: "COTIZACIÓN RECIBIDA", icon: ClipboardList, tone: "border-border bg-secondary text-foreground" };
  }
  if (notification.type === "quote_abandoned") {
    return { label: "INTENTO SIN ENVIAR", icon: FileText, tone: "border-destructive/30 bg-destructive/5 text-destructive" };
  }
  if (notification.type === "quote_callback_requested") {
    return { label: "SOLICITÓ LLAMADA", icon: PhoneCall, tone: "border-primary/30 bg-primary/5 text-primary" };
  }
  if (notification.type === "chat_lead") {
    return { label: "LEAD POR CHAT", icon: MessageCircle, tone: "border-muted-foreground/30 bg-muted text-muted-foreground" };
  }
  return null;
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

async function readNotifications(category: NotificationCategory): Promise<NotificationPayload> {
  const response = await fetch(`${BASE}/api/admin/notifications?limit=25&category=${category}`, {
    credentials: "include",
  });
  if (!response.ok) throw new Error("No se pudieron cargar las notificaciones.");
  const payload = await response.json();
  const records = Array.isArray(payload) ? payload : payload?.notifications ?? payload?.data;
  return {
    notifications: Array.isArray(records) ? records : [],
    unreadCount: typeof payload?.unreadCount === "number" ? payload.unreadCount : 0,
    unreadByCategory: payload?.unreadByCategory ?? {},
  };
}

async function postReadAll(category: NotificationCategory) {
  const response = await fetch(`${BASE}/api/admin/notifications/read-all?category=${category}`, {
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

function quoteIdForEmail(notification: AdminNotification | null, emailText: string): number | null {
  if (!notification) return null;
  if (notification.href) {
    try {
      const id = Number(new URL(notification.href, window.location.origin).searchParams.get("quoteId"));
      if (Number.isSafeInteger(id) && id > 0) return id;
    } catch {
      // Older notifications may contain only the quote number in their email text.
    }
  }
  const match = emailText.match(/\bQuote:\s*#?(\d+)\b/i);
  const id = match ? Number(match[1]) : NaN;
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

function hidePrivatePhotoPaths(text: string): string {
  let inCustomerPhotos = false;
  return text.split(/\r?\n/).filter((line) => {
    if (/^\s*Customer photos:\s*$/i.test(line)) {
      inCustomerPhotos = true;
      return true;
    }
    if (inCustomerPhotos && !line.trim()) return true;
    if (inCustomerPhotos && /^\s*(?:\/objects\/private\/quote\/|\/api\/quotes\/\d+\/attachments\/|https?:\/\/\S+\.(?:jpe?g|png|webp|gif|heic|pdf)(?:\?\S*)?$)/i.test(line)) {
      return false;
    }
    if (line.trim()) inCustomerPhotos = false;
    return true;
  }).join("\n");
}

function quotePhotoUrl(quoteId: number, index: number, storedUrl: string): string | null {
  if (storedUrl.includes("/objects/")) return `${BASE}/api/quotes/${quoteId}/attachments/${index}`;
  if (/^https:\/\//i.test(storedUrl) || storedUrl.startsWith("/images/")) return storedUrl;
  return null;
}

export default function AdminNotifications() {
  const [location] = useLocation();
  const [isOpen, setIsOpen] = useState(false);
  const [activeCategory, setActiveCategory] = useState<NotificationCategory>("all");
  const [notifications, setNotifications] = useState<AdminNotification[]>([]);
  const [unreadByCategory, setUnreadByCategory] = useState<Partial<Record<NotificationCategory, number>>>({});
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [selectedEmailNotification, setSelectedEmailNotification] = useState<AdminNotification | null>(null);
  const [alertPreferences, setAlertPreferences] = useState<AdminAlertPreferences>(() => readAdminAlertPreferences());
  const [showAlertPreferences, setShowAlertPreferences] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  const updateAlertPreferences = (changes: Partial<AdminAlertPreferences>) => {
    setAlertPreferences((current) => {
      const next = { ...current, ...changes };
      writeAdminAlertPreferences(next);
      return next;
    });
  };

  const loadNotifications = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const payload = await readNotifications(activeCategory);
      setNotifications(payload.notifications);
      setUnreadByCategory(payload.unreadByCategory ?? {});
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "No se pudieron cargar las notificaciones.");
    } finally {
      setLoading(false);
    }
  }, [activeCategory]);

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

  useEffect(() => {
    if (!isOpen) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setIsOpen(false);
    };
    document.addEventListener("keydown", closeOnEscape);
    const isMobile = window.matchMedia("(max-width: 639px)").matches;
    const previousOverflow = document.body.style.overflow;
    if (isMobile) {
      document.body.style.overflow = "hidden";
      window.requestAnimationFrame(() => closeButtonRef.current?.focus());
    }
    return () => {
      document.removeEventListener("keydown", closeOnEscape);
      if (isMobile) document.body.style.overflow = previousOverflow;
    };
  }, [isOpen]);

  const unreadCount = useMemo(
    () => unreadByCategory[activeCategory] ?? notifications.filter((notification) => !notification.readAt).length,
    [activeCategory, notifications, unreadByCategory],
  );

  const markAllRead = async () => {
    if (!unreadCount || busy) return;
    setBusy(true);
    setError("");
    try {
      await postReadAll(activeCategory);
      const now = new Date().toISOString();
      setNotifications((current) => current.map((notification) => ({ ...notification, readAt: notification.readAt ?? now })));
      setUnreadByCategory((current) => ({ ...current, [activeCategory]: 0 }));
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
    const before = notifications;
    setNotifications(current => current.map(n => n.id === id ? {...n,readAt:new Date().toISOString()} : n));
    try {
      await patchRead(id);
      setNotifications((current) =>
        current.map((notification) => notification.id === id ? { ...notification, readAt: new Date().toISOString() } : notification),
      );
      notifySaved("Notificación leída.",() => {
        const undo = async () => {
          try {
            const response = await fetch(`${BASE}/api/admin/notifications/${id}/unread`,{method:"PATCH",credentials:"include"});
            if(!response.ok) throw new Error("No se pudo deshacer.");
            setNotifications(current => current.map(n => n.id === id ? {...n,readAt:null} : n));
          } catch(error) {notifyFailed(error,() => void undo());}
        };
        void undo();
      });
    } catch (markError) {
      setNotifications(before);
      setError(markError instanceof Error ? markError.message : "No se pudo marcar la notificación.");
      notifyFailed(markError,() => void markRead(id));
    } finally {
      setBusy(false);
    }
  };

  const activeMeta = CATEGORY_META[activeCategory];
  const ActiveIcon = activeMeta.icon;
  const totalUnreadCount = Object.values(unreadByCategory).reduce((total, count) => total + (count ?? 0), 0);
  const emailDetails = selectedEmailNotification?.metadata;
  const emailText = typeof emailDetails?.text === "string" ? emailDetails.text : "";
  const emailSubject = typeof emailDetails?.subject === "string" ? emailDetails.subject : "Sin asunto";
  const emailRecipient = typeof emailDetails?.recipient === "string" ? emailDetails.recipient : "Destinatario no disponible";
  const emailQuoteId = quoteIdForEmail(selectedEmailNotification, emailText);
  const emailQuotes = useListQuotes(undefined, { query: { queryKey: getListQuotesQueryKey(), enabled: Boolean(emailQuoteId), staleTime: 60_000 } });
  const emailQuote = emailQuotes.data?.find((quote) => quote.id === emailQuoteId);
  const emailPhotoImages = (emailQuote?.imageUrls ?? []).flatMap((url, index) => {
    const src = emailQuoteId ? quotePhotoUrl(emailQuoteId, index, url) : null;
    return src ? [{ src, label: `Foto del cliente ${index + 1}`, pdf: /\.pdf(?:$|\?)/i.test(url) }] : [];
  });
  const visibleEmailText = hidePrivatePhotoPaths(emailText);

  return (
    <div ref={rootRef} className="relative" data-testid="admin-notifications">
      <div className="flex items-center gap-1" role="group" aria-label="Canales de notificaciones">
        {(["all"] as NotificationCategory[]).map((category) => {
          const meta = CATEGORY_META[category];
          const Icon = meta.icon;
          const count = totalUnreadCount;
          const selected = activeCategory === category && isOpen;
          return (
            <button
              key={category}
              type="button"
              aria-label={count ? `${count} notificaciones sin leer de ${meta.label}` : `Abrir ${meta.label}`}
              aria-expanded={selected}
              onClick={() => {
                setActiveCategory(category);
                setIsOpen(true);
              }}
              className={`relative flex h-9 w-9 items-center justify-center border bg-card transition-colors ${
                selected ? "border-primary bg-primary/[0.08] text-primary" : "border-border text-muted-foreground hover:border-primary/50 hover:text-primary"
              }`}
              data-testid={`button-open-notifications-${category}`}
              title={meta.label}
            >
              <Icon className="h-[16px] w-[16px]" />
              {count > 0 && (
                <span className="absolute -right-1 -top-1 flex min-h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[9px] font-bold text-primary-foreground" data-testid={`badge-unread-notifications-${category}`}>
                  {count > 9 ? "9+" : count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {isOpen && (
        <>
          <button
            type="button"
            className="fixed inset-x-0 bottom-0 top-[calc(3.5rem+env(safe-area-inset-top))] z-[55] bg-black/45 sm:hidden"
            onClick={() => setIsOpen(false)}
            aria-label="Cerrar actividad"
            data-testid="button-dismiss-notifications-mobile"
          />
          <section
            className="ops-drawer fixed inset-y-0 right-0 z-[60] flex w-full max-w-lg flex-col overflow-hidden border-l border-border bg-card shadow-xl"
            role="dialog"
            aria-modal="true"
            aria-labelledby="admin-notifications-title"
            data-testid="panel-notifications"
          >
          <div className="flex items-start justify-between border-b border-border px-4 py-3">
            <div>
              <div className="flex items-center gap-2">
                <ActiveIcon className="h-4 w-4 text-primary" />
                <h2 id="admin-notifications-title" className="text-xs font-bold uppercase tracking-[0.18em]">{activeMeta.label}</h2>
              </div>
              <p className="mt-1 text-xs text-muted-foreground">
                {activeCategory === "quotes"
                  ? "Se conservan las de hoy y ayer; las anteriores se marcan como leídas."
                  : unreadCount ? `${unreadCount} pendientes de revisar` : activeMeta.description}
              </p>
            </div>
            <div className="flex items-center gap-1">
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={() => setShowAlertPreferences((value) => !value)}
                aria-label="Preferencias de sonido"
                aria-expanded={showAlertPreferences}
                aria-controls="admin-alert-preferences"
                title="Preferencias de sonido"
                data-testid="button-admin-alert-preferences"
              >
                <Settings2 className="h-3.5 w-3.5" aria-hidden="true" />
              </Button>
              <button type="button" onClick={() => void loadNotifications()} className="p-1.5 text-muted-foreground hover:text-primary" aria-label="Actualizar notificaciones" data-testid="button-refresh-notifications">
                <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
              </button>
              <button ref={closeButtonRef} type="button" onClick={() => setIsOpen(false)} className="p-1.5 text-muted-foreground hover:text-foreground" aria-label="Cerrar actividad" data-testid="button-close-notifications">
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <div className="space-y-2 border-b border-border px-4 py-3">
            <p className="text-sm font-semibold">Avisos en este teléfono</p>
            <p className="text-xs text-muted-foreground">Recibe un aviso por cada cotización nueva, aunque el panel esté cerrado.</p>
            <AdminPushNotifications />
          </div>
          {showAlertPreferences && (
            <section id="admin-alert-preferences" className="space-y-3 border-b border-border bg-secondary/30 px-4 py-3" aria-label="Preferencias de sonido">
              <p className="text-[10px] font-bold uppercase tracking-[0.14em]">Sonidos de este navegador</p>
              <div className="grid gap-2 sm:grid-cols-2">
                <label className="flex items-center gap-2 text-xs">
                  <Checkbox
                    checked={alertPreferences.callSoundEnabled}
                    onCheckedChange={(checked) => updateAlertPreferences({ callSoundEnabled: checked === true })}
                    data-testid="checkbox-call-alert-sound"
                  />
                  Sonido de llamadas
                </label>
                <label className="flex items-center gap-2 text-xs">
                  <Checkbox
                    checked={alertPreferences.quoteSoundEnabled}
                    onCheckedChange={(checked) => updateAlertPreferences({ quoteSoundEnabled: checked === true })}
                    data-testid="checkbox-quote-alert-sound"
                  />
                  Sonido de cotizaciones
                </label>
              </div>
              <label className="flex items-center gap-2 text-xs font-medium">
                <Checkbox
                  checked={alertPreferences.quietHoursEnabled}
                  onCheckedChange={(checked) => updateAlertPreferences({ quietHoursEnabled: checked === true })}
                  data-testid="checkbox-alert-quiet-hours"
                />
                Silenciar sonidos durante horario tranquilo
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="space-y-1 text-xs text-muted-foreground">
                  <span className="block">Desde</span>
                  <Input
                    type="time"
                    value={alertPreferences.quietHoursStart}
                    disabled={!alertPreferences.quietHoursEnabled}
                    onChange={(event) => updateAlertPreferences({ quietHoursStart: event.target.value })}
                    aria-label="Inicio del horario tranquilo"
                    data-testid="input-alert-quiet-start"
                  />
                </label>
                <label className="space-y-1 text-xs text-muted-foreground">
                  <span className="block">Hasta</span>
                  <Input
                    type="time"
                    value={alertPreferences.quietHoursEnd}
                    disabled={!alertPreferences.quietHoursEnabled}
                    onChange={(event) => updateAlertPreferences({ quietHoursEnd: event.target.value })}
                    aria-label="Fin del horario tranquilo"
                    data-testid="input-alert-quiet-end"
                  />
                </label>
              </div>
              <p className="text-[10px] leading-4 text-muted-foreground">
                El horario usa la hora local del navegador. Si las horas coinciden, no se silencia. Los avisos push siguen activos.
              </p>
            </section>
          )}

          <div className="flex shrink-0 overflow-x-auto border-b border-border" role="tablist" aria-label="Categorías de actividad">
            {(Object.keys(CATEGORY_META) as NotificationCategory[]).map((category) => {
              const meta = CATEGORY_META[category];
              const Icon = meta.icon;
              const count = unreadByCategory[category] ?? 0;
              const selected = activeCategory === category;
              return (
                <button
                  key={category}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => setActiveCategory(category)}
                  className={`relative flex min-h-12 min-w-[105px] flex-1 items-center justify-center gap-1.5 border-b-2 px-2 text-[10px] font-bold uppercase tracking-[0.08em] ${
                    selected ? "border-primary text-primary" : "border-transparent text-muted-foreground"
                  }`}
                  data-testid={`tab-notifications-${category}`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{meta.label}</span>
                  {count > 0 && <span className="rounded-full bg-primary px-1.5 py-0.5 text-[9px] text-primary-foreground">{count > 9 ? "9+" : count}</span>}
                </button>
              );
            })}
          </div>

          {totalUnreadCount > 0 && (
            <div className="border-b border-border px-4 py-2 text-[10px] font-semibold uppercase tracking-[0.12em] text-muted-foreground sm:hidden">
              {totalUnreadCount > 9 ? "9+" : totalUnreadCount} avisos pendientes en total
            </div>
          )}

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
              <p className="mt-3 text-sm font-semibold">{activeCategory === "calls" ? "Sin llamadas nuevas" : "Sin actividad nueva"}</p>
              <p className="mt-1 text-xs text-muted-foreground">
                {activeCategory === "calls" ? "Las llamadas nuevas de Mía aparecerán aquí, separadas de las cotizaciones." : "Aquí aparecerán nuevos contactos, pedidos y alertas."}
              </p>
            </div>
          ) : (
            <div className="max-h-[min(430px,60vh)] overflow-y-auto max-sm:min-h-0 max-sm:flex-1 max-sm:max-h-none" data-testid="list-notifications">
              {notifications.map((notification) => {
                const notificationKind = getNotificationKind(notification);
                const NotificationIcon = notificationKind?.icon ?? CATEGORY_META[notification.category ?? activeCategory]?.icon ?? activeMeta.icon;
                const isEmailNotification = notification.type.startsWith("email_") || notification.type.startsWith("marketing_email_");
                const canOpenEmailDetails = notification.type === "email_sent"
                  && typeof notification.metadata?.text === "string";
                const content = (
                  <>
                    <div className="flex items-start gap-3">
                      <NotificationIcon
                        className={`mt-0.5 h-4 w-4 shrink-0 ${isEmailNotification ? "text-sky-600 dark:text-sky-400" : "text-primary"}`}
                        aria-hidden="true"
                        data-testid={isEmailNotification ? "icon-email-notification" : undefined}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            {notificationKind && (
                              <span className={`mb-1 inline-flex border px-1.5 py-0.5 text-[8px] font-bold uppercase tracking-[0.12em] ${notificationKind.tone}`}>
                                {notificationKind.label}
                              </span>
                            )}
                            <p className="text-xs font-bold leading-4">{notification.title}</p>
                          </div>
                          {!notification.readAt && <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />}
                        </div>
                        <p className="mt-1 text-xs leading-4 text-muted-foreground">{notification.body}</p>
                      </div>
                    </div>
                    <div className="mt-2 flex items-center justify-between gap-2 pl-7 text-[10px] uppercase tracking-wider text-muted-foreground/70">
                      <span>{formatTime(notification.createdAt)}</span>
                      {notification.href && <ChevronRight className="h-3 w-3 text-primary" />}
                    </div>
                  </>
                );
                return canOpenEmailDetails ? (
                  <button
                    key={notification.id}
                    type="button"
                    onClick={() => {
                      setSelectedEmailNotification(notification);
                      void markRead(notification.id);
                    }}
                    className={`block w-full border-l-2 px-4 py-3 text-left transition-colors hover:bg-secondary/60 ${notificationTone(notification.severity)} ${notification.readAt ? "opacity-60" : ""}`}
                    data-testid={`button-notification-${notification.id}`}
                  >
                    {content}
                  </button>
                ) : notification.href ? (
                  <Link key={notification.id} href={toDrawerLocation(notification.href,location)} onClick={() => { void markRead(notification.id); setIsOpen(false); }} className={`block border-l-2 px-4 py-3 transition-colors hover:bg-secondary/60 ${notificationTone(notification.severity)} ${notification.readAt ? "opacity-60" : ""}`} data-testid={`link-notification-${notification.id}`}>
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
        </>
      )}
      <Dialog open={Boolean(selectedEmailNotification)} onOpenChange={(open) => { if (!open) setSelectedEmailNotification(null); }}>
        <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto border-border bg-card">
          <DialogHeader>
            <DialogTitle className="pr-6 text-lg">{selectedEmailNotification?.title ?? "Email enviado"}</DialogTitle>
            <DialogDescription>
              Contenido de texto plano guardado para revisar el correo administrativo.
            </DialogDescription>
          </DialogHeader>
          {selectedEmailNotification && (
            <div className="space-y-5 text-sm">
              <dl className="grid gap-3 border-y border-border py-4 sm:grid-cols-[auto_1fr] sm:gap-x-5">
                <dt className="text-[10px] font-bold uppercase tracking-[0.14em] text-muted-foreground">Asunto</dt>
                <dd className="min-w-0 break-words font-medium">{emailSubject}</dd>
                <dt className="text-[10px] font-bold uppercase tracking-[0.14em] text-muted-foreground">Destinatario</dt>
                <dd className="min-w-0 break-words font-medium">{emailRecipient}</dd>
                <dt className="text-[10px] font-bold uppercase tracking-[0.14em] text-muted-foreground">Enviado</dt>
                <dd className="text-muted-foreground">{formatTime(selectedEmailNotification.createdAt)}</dd>
              </dl>
              <div>
                <div className="mb-2 text-[10px] font-bold uppercase tracking-[0.14em] text-muted-foreground">Texto del correo</div>
                <pre className="max-h-[50vh] overflow-auto whitespace-pre-wrap break-words border border-border bg-secondary/40 p-4 font-sans text-xs leading-5 text-foreground">
                  {visibleEmailText || "El texto del correo no está disponible."}
                </pre>
              </div>
              {emailQuoteId && (
                <section className="space-y-3" aria-label="Fotos adjuntas a la cotización">
                  <div>
                    <div className="text-[10px] font-bold uppercase tracking-[0.14em] text-muted-foreground">Fotos de la cotización #{emailQuoteId}</div>
                    {emailQuotes.isLoading && <p className="mt-2 text-sm text-muted-foreground">Cargando fotos…</p>}
                    {emailQuotes.isError && <p className="mt-2 text-sm text-destructive">No se pudieron cargar las fotos. Abre la cotización para volver a intentarlo.</p>}
                    {!emailQuotes.isLoading && !emailQuotes.isError && emailPhotoImages.length === 0 && <p className="mt-2 text-sm text-muted-foreground">Esta cotización no tiene archivos adjuntos disponibles.</p>}
                  </div>
                  {emailPhotoImages.length > 0 && <QuoteImageGallery images={emailPhotoImages} />}
                </section>
              )}
              {selectedEmailNotification.href && (
                <Link
                  href={selectedEmailNotification.href}
                  onClick={() => setSelectedEmailNotification(null)}
                  className="inline-flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.15em] text-primary hover:underline"
                >
                  Abrir cotización <ChevronRight className="h-3.5 w-3.5" />
                </Link>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}