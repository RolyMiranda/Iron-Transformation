import { useEffect, useMemo, useState } from "react";
import { Link } from "wouter";
import {
  ArrowRight,
  Bell,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  CircleAlert,
  Clock3,
  FolderKanban,
  Hammer,
  Package,
  PhoneCall,
  RefreshCw,
  TrendingUp,
  Users,
} from "lucide-react";
import {
  useGetAdminStats,
  useGetAnalyticsSummary,
  useGetProjectPipeline,
  useListOrders,
  useListProjectDossiers,
  useListQuoteAppointments,
  useListQuotes,
  getListLauraVoiceCallsQueryKey,
  useListLauraVoiceCalls,
  type LauraVoiceCall,
  type Order,
  type ProjectDossier,
  type Quote,
  type QuoteAppointment,
} from "@workspace/api-client-react";
import { Badge } from "@workspace/iron-transformation-design-system/components/ui/badge";
import { Button } from "@workspace/iron-transformation-design-system/components/ui/button";
import { Card } from "@workspace/iron-transformation-design-system/components/ui/card";
import { Skeleton } from "@workspace/iron-transformation-design-system/components/ui/skeleton";
import { useAdminAccess } from "../../context/AdminAccessContext";
import PendingQuotesAlert from "../../components/admin/PendingQuotesAlert";
import LauraVoiceCallsPanel from "./LauraVoiceCallsPanel";
import GoogleAdsLeadsPanel from "./GoogleAdsLeadsPanel";

type QuoteFunnel = {
  sessions: {
    started: number;
    submitted: number;
    conversionRatePercent: number | null;
  };
};

type DashboardTimelineItem = {
  id: string;
  kind: "quote" | "dossier" | "appointment" | "order";
  date: string;
  title: string;
  customer: string;
  context: string;
  status: string;
  href: string;
};

const BASE = import.meta.env.BASE_URL?.replace(/\/$/, "") || "";
const OPEN_DOSSIER_STATES = new Set(["complete", "lost"]);
const COMPLETE_PROJECT_ORDER_STATES = new Set(["complete", "completed", "cancelled", "canceled", "delivered"]);
const COMPLETE_SHOP_PAYMENT_STATES = new Set(["paid", "succeeded", "complete", "completed"]);
const COMPLETE_SHOP_SHIPPING_STATES = new Set(["shipped", "delivered", "picked_up", "fulfilled", "cancelled", "canceled"]);

async function fetchQuoteFunnel(): Promise<QuoteFunnel> {
  const response = await fetch(`${BASE}/api/analytics/quote-funnel`, {
    credentials: "include",
    cache: "no-store",
  });
  if (!response.ok) throw new Error("No se pudo cargar la cohorte de cotizaciones.");
  return (await response.json()) as QuoteFunnel;
}

function formatDate(value: string | null | undefined, withTime = false) {
  if (!value) return "Fecha pendiente";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Fecha pendiente";
  return new Intl.DateTimeFormat("es-US", {
    dateStyle: "medium",
    ...(withTime ? { timeStyle: "short" as const } : {}),
  }).format(date);
}

function startOfLocalDay(timestamp = Date.now()) {
  const date = new Date(timestamp);
  date.setHours(0, 0, 0, 0);
  return date.getTime();
}

function ageLabel(createdAt: string) {
  const timestamp = new Date(createdAt).getTime();
  if (!Number.isFinite(timestamp)) return "Fecha no disponible";
  const hours = Math.max(0, Math.floor((Date.now() - timestamp) / 3_600_000));
  if (hours < 1) return "Hace menos de 1 h";
  if (hours < 24) return `Hace ${hours} h`;
  const days = Math.floor(hours / 24);
  return `Hace ${days} día${days === 1 ? "" : "s"}`;
}

function label(value: string | null | undefined) {
  if (!value) return "Sin estado";
  const labels: Record<string, string> = {
    "chat-lead": "Lead de Laura",
    pending: "Pendiente",
    reviewed: "Revisada",
    accepted: "Aceptada",
    rejected: "Rechazada",
    needs_review: "Requiere revisión",
    contacted: "Contactado",
    visit_scheduled: "Visita programada",
    visited: "Visita realizada",
    awaiting_final_price: "Falta precio final",
    price_sent: "Precio enviado",
    awaiting_customer: "Espera al cliente",
    follow_up: "Seguimiento",
    closed: "Cerrado",
    site_visit: "Visita de sitio",
    on_hold: "En pausa",
    production: "Producción",
    installation: "Instalación",
    complete: "Completado",
    installed: "Instalada",
    "in-fabrication": "En fabricación",
    "deposit-paid": "Depósito pagado",
    "measurement-scheduled": "Medición programada",
    "ready-for-install": "Lista para instalación",
    quoted: "Cotizada",
    packed: "Empacado",
    exception: "Incidencia",
    fulfilled: "Completado",
    picked_up: "Recogido",
    new: "Nuevo",
    qualified: "Calificado",
    won: "Ganado",
    lost: "Perdido",
    blocked: "Bloqueado",
    fabrication: "Fabricación",
    welding: "Soldadura",
    install: "Instalación",
    paid: "Pagado",
    shipped: "Enviado",
    delivered: "Entregado",
    pending_payment: "Pago pendiente",
    unpaid: "Sin pagar",
    processing: "En proceso",
    awaiting_shipment: "Preparando envío",
    ready_for_pickup: "Listo para recoger",
    pickup: "Recogida",
    shipping: "Envío",
    shop: "Tienda",
    project: "Proyecto",
  };
  return labels[value] ?? value.replace(/[-_]/g, " ");
}

function sourceLabel(source?: string | null, status?: string) {
  const normalizedSource = source?.toLocaleLowerCase() ?? "";
  if (normalizedSource.includes("vapi-call") || normalizedSource.includes("phone-call")) return "Llamada telefónica";
  if (status === "chat-lead" || normalizedSource.includes("chat")) return "Chat con Laura";
  if (!normalizedSource || normalizedSource === "home-studio") return "Formulario web";
  return source!.replace(/[-_]/g, " ");
}

function SectionHeading({
  eyebrow,
  title,
  href,
  action,
}: {
  eyebrow: string;
  title: string;
  href?: string;
  action?: string;
}) {
  return (
    <div className="mb-4 flex items-end justify-between gap-4">
      <div>
        <p className="text-xs font-bold uppercase tracking-widest text-primary">{eyebrow}</p>
        <h2 className="mt-1 text-xl font-semibold tracking-tight md:text-2xl">{title}</h2>
      </div>
      {href && (
        <Link
          href={href}
          className="hidden items-center gap-1 text-xs font-bold uppercase tracking-wider text-muted-foreground hover:text-primary sm:flex"
          data-testid={`link-dashboard-all-${href.split("/").pop()}`}
        >
          {action ?? "Ver todo"} <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      )}
    </div>
  );
}

function ErrorState({
  message,
  onRetry,
  testId,
}: {
  message: string;
  onRetry: () => void;
  testId: string;
}) {
  return (
    <div className="flex flex-col items-start gap-3 p-5" role="alert" data-testid={testId}>
      <p className="flex items-center gap-2 text-sm text-destructive">
        <CircleAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
        {message}
      </p>
      <Button type="button" variant="outline" size="sm" onClick={onRetry} data-testid={`${testId}-retry`}>
        <RefreshCw className="mr-2 h-4 w-4" aria-hidden="true" />
        Reintentar
      </Button>
    </div>
  );
}

function EmptyState({
  title,
  description,
  testId,
}: {
  title: string;
  description: string;
  testId: string;
}) {
  return (
    <div className="p-7 text-center" data-testid={testId}>
      <CheckCircle2 className="mx-auto h-7 w-7 text-primary" aria-hidden="true" />
      <p className="mt-2 text-sm font-semibold">{title}</p>
      <p className="mt-1 text-xs leading-5 text-muted-foreground">{description}</p>
    </div>
  );
}

function displayName(value: string | null | undefined) {
  return value?.trim() || "Cliente sin nombre";
}

function initials(value: string | null | undefined) {
  const name = displayName(value);
  return name.split(/\s+/).map((part) => part[0]).join("").slice(0, 2).toLocaleUpperCase();
}

function QuoteRow({ quote }: { quote: Quote }) {
  const isNewRequest = quote.status === "pending" || quote.status === "chat-lead";
  return (
    <Link
      href={`/admin/quotes?quoteId=${quote.id}`}
      className="group flex items-center gap-3 border-b border-border p-4 last:border-b-0 hover:bg-secondary/50 md:gap-4"
      data-testid={`row-dashboard-quote-${quote.id}`}
    >
      <span className="grid h-9 w-9 shrink-0 place-items-center border border-border bg-background text-xs font-bold text-primary" aria-hidden="true">
        {initials(quote.customerName)}
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-center gap-2 text-xs font-bold uppercase tracking-wider text-primary">
          <span>{quote.status === "chat-lead" ? "Lead entrante" : isNewRequest ? "Cotización nueva" : "Seguimiento"}</span>
          <span className="font-normal text-muted-foreground">{ageLabel(quote.createdAt)}</span>
        </span>
        <strong className="mt-1 block truncate text-sm">{displayName(quote.customerName)}</strong>
        <span className="mt-1 block truncate text-xs text-muted-foreground">
          {quote.projectType}{quote.city ? ` · ${quote.city}` : ""}
        </span>
      </span>
      <Badge variant="outline" className="hidden shrink-0 sm:inline-flex">{sourceLabel(quote.pageSource, quote.status)}</Badge>
      <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground group-hover:text-primary" aria-hidden="true" />
    </Link>
  );
}

function DossierRow({ dossier, hasBookedAppointment }: { dossier: ProjectDossier; hasBookedAppointment: boolean }) {
  const hasFollowUp = Boolean(dossier.nextFollowUpAt && !hasBookedAppointment);
  const isBlocked = Boolean(dossier.blocker) || dossier.status === "blocked";
  return (
    <Link
      href={`/admin/projects?projectId=${dossier.id}`}
      className="group flex items-start gap-3 border-b border-border p-4 last:border-b-0 hover:bg-secondary/50"
      data-testid={`row-dashboard-dossier-${dossier.id}`}
    >
      <span className="mt-0.5 grid h-9 w-9 shrink-0 place-items-center border border-border bg-background text-primary" aria-hidden="true">
        <FolderKanban className="h-4 w-4" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-xs font-bold">{dossier.projectNumber}</span>
          <Badge variant={isBlocked ? "destructive" : "secondary"}>{label(dossier.status)}</Badge>
          {dossier.priority && <span className="text-xs text-muted-foreground">Prioridad {label(dossier.priority)}</span>}
        </span>
        <strong className="mt-1 block truncate text-sm">{dossier.projectTitle || displayName(dossier.customerName)}</strong>
        <span className="mt-1 block truncate text-xs text-muted-foreground">
          {displayName(dossier.customerName)}{dossier.city ? ` · ${dossier.city}` : ""}
        </span>
        {dossier.blocker && <span className="mt-2 block text-xs text-destructive">Bloqueo: {dossier.blocker}</span>}
        {hasFollowUp && (
          <span className="mt-2 block text-xs text-muted-foreground">
            Seguimiento · {formatDate(dossier.nextFollowUpAt, true)}
          </span>
        )}
        {hasBookedAppointment && !dossier.blocker && (
          <span className="mt-2 block text-xs text-muted-foreground">Visita confirmada · consulta la agenda</span>
        )}
      </span>
      <ArrowRight className="mt-2 h-4 w-4 shrink-0 text-muted-foreground group-hover:text-primary" aria-hidden="true" />
    </Link>
  );
}

function AppointmentRow({ appointment }: { appointment: QuoteAppointment }) {
  const quote = appointment.quote;
  return (
    <Link
      href={`/admin/appointments?quoteId=${quote.id}`}
      className="group flex items-center gap-3 border-b border-border p-4 last:border-b-0 hover:bg-secondary/50"
      data-testid={`row-dashboard-appointment-${appointment.id}`}
    >
      <span className="grid h-9 w-9 shrink-0 place-items-center border border-border bg-background text-primary" aria-hidden="true">
        <CalendarDays className="h-4 w-4" />
      </span>
      <span className="min-w-0 flex-1">
        <strong className="block truncate text-sm">{displayName(quote.customerName)}</strong>
        <span className="mt-1 block truncate text-xs text-muted-foreground">
          {quote.projectType}{quote.city ? ` · ${quote.city}` : ""}
        </span>
        <span className="mt-1 block text-xs font-medium text-foreground">
          {formatDate(appointment.appointmentStart, true)}
        </span>
      </span>
      <Badge variant="secondary">{label(appointment.status)}</Badge>
      <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground group-hover:text-primary" aria-hidden="true" />
    </Link>
  );
}

function shopOrderIsComplete(order: Order) {
  if (["cancelled", "canceled"].includes(order.status.toLowerCase())) return true;
  const paymentDone = COMPLETE_SHOP_PAYMENT_STATES.has((order.paymentStatus ?? "").toLowerCase());
  const shippingDone = COMPLETE_SHOP_SHIPPING_STATES.has((order.shippingStatus ?? "").toLowerCase());
  return paymentDone && shippingDone;
}

function projectOrderIsComplete(order: Order) {
  return COMPLETE_PROJECT_ORDER_STATES.has(order.status.toLowerCase());
}

function OrderRow({ order }: { order: Order }) {
  const isShopOrder = order.orderType === "shop";
  return (
    <Link
      href={`/admin/orders?orderId=${order.id}`}
      className="group flex items-start gap-3 border-b border-border p-4 last:border-b-0 hover:bg-secondary/50"
      data-testid={`row-dashboard-order-${order.id}`}
    >
      <span className="mt-0.5 grid h-9 w-9 shrink-0 place-items-center border border-border bg-background text-primary" aria-hidden="true">
        <Package className="h-4 w-4" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-xs font-bold">{order.orderNumber}</span>
          <Badge variant="outline">{isShopOrder ? "Orden de tienda" : "Orden de proyecto"}</Badge>
        </span>
        <strong className="mt-1 block truncate text-sm">{displayName(order.customerName)}</strong>
        {isShopOrder ? (
          <span className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
            <span>Pago: <strong className="font-medium text-foreground">{label(order.paymentStatus)}</strong></span>
            <span>Envío: <strong className="font-medium text-foreground">{label(order.shippingStatus)}</strong></span>
          </span>
        ) : (
          <span className="mt-2 block text-xs text-muted-foreground">
            Estado de orden: <strong className="font-medium text-foreground">{label(order.status)}</strong>
          </span>
        )}
      </span>
      <ArrowRight className="mt-2 h-4 w-4 shrink-0 text-muted-foreground group-hover:text-primary" aria-hidden="true" />
    </Link>
  );
}

export default function AdminDashboard() {
  const { isFullAdmin } = useAdminAccess();
  const statsQuery = useGetAdminStats();
  const quoteQuery = useListQuotes();
  const dossierQuery = useListProjectDossiers();
  const appointmentQuery = useListQuoteAppointments();
  const orderQuery = useListOrders();
  const voiceCallParams = { limit: 100 };
  const voiceCallsQuery = useListLauraVoiceCalls(voiceCallParams, {
    query: {
      queryKey: getListLauraVoiceCallsQueryKey(voiceCallParams),
      refetchInterval: 30_000,
    },
  });
  const callbackParams = { filter: "quick-callbacks" } as const;
  const callbacksQuery = useListLauraVoiceCalls(callbackParams, {
    query: {
      queryKey: getListLauraVoiceCallsQueryKey(callbackParams),
      refetchInterval: 30_000,
    },
  });
  const pipelineQuery = useGetProjectPipeline();
  const analyticsQuery = useGetAnalyticsSummary();
  const [quoteFunnel, setQuoteFunnel] = useState<QuoteFunnel | null>(null);
  const [quoteFunnelLoading, setQuoteFunnelLoading] = useState(true);
  const [quoteFunnelError, setQuoteFunnelError] = useState(false);
  const [funnelAttempt, setFunnelAttempt] = useState(0);
  const [showQueueDetails, setShowQueueDetails] = useState(false);
  const [quoteFromDate, setQuoteFromDate] = useState("");
  const [quoteToDate, setQuoteToDate] = useState("");
  const [quoteStatusFilter, setQuoteStatusFilter] = useState("all");
  const [quoteSourceFilter, setQuoteSourceFilter] = useState("all");

  useEffect(() => {
    let active = true;
    setQuoteFunnelLoading(true);
    setQuoteFunnelError(false);
    void fetchQuoteFunnel()
      .then((funnel) => {
        if (active) setQuoteFunnel(funnel);
      })
      .catch(() => {
        if (active) {
          setQuoteFunnel(null);
          setQuoteFunnelError(true);
        }
      })
      .finally(() => {
        if (active) setQuoteFunnelLoading(false);
      });
    return () => {
      active = false;
    };
  }, [funnelAttempt]);

  const pendingQuotes = useMemo(
    () => {
      const confirmedQuoteIds = new Set(
        (appointmentQuery.data ?? [])
          .filter((appointment) => appointment.status === "booked")
          .map((appointment) => appointment.quoteId),
      );
      return (quoteQuery.data ?? [])
        .filter((quote) => {
          if (quote.status === "rejected") return false;
          if (quote.status === "pending" || quote.status === "chat-lead") return true;
          const needsFollowUp = ["follow_up", "awaiting_customer", "price_sent", "awaiting_final_price"]
            .includes(quote.followUpStatus ?? "");
          return needsFollowUp && !confirmedQuoteIds.has(quote.id);
        })
        .sort((left, right) => {
          const leftIsNew = left.status === "pending" || left.status === "chat-lead";
          const rightIsNew = right.status === "pending" || right.status === "chat-lead";
          if (leftIsNew !== rightIsNew) return leftIsNew ? -1 : 1;
          const leftDate = leftIsNew ? left.createdAt : left.followUpVisitAt ?? left.createdAt;
          const rightDate = rightIsNew ? right.createdAt : right.followUpVisitAt ?? right.createdAt;
          return Date.parse(leftDate) - Date.parse(rightDate);
        });
    },
    [appointmentQuery.data, quoteQuery.data],
  );

  const bookedAppointments = useMemo(
    () => (appointmentQuery.data ?? [])
      .filter((appointment) =>
        appointment.status === "booked" &&
        Boolean(appointment.appointmentStart) &&
        !Number.isNaN(Date.parse(appointment.appointmentStart as string)) &&
        Date.parse(appointment.appointmentStart as string) >= startOfLocalDay())
      .sort((left, right) =>
        Date.parse(left.appointmentStart ?? "") - Date.parse(right.appointmentStart ?? "")),
    [appointmentQuery.data],
  );
  const bookedQuoteIds = useMemo(
    () => new Set(bookedAppointments.map((appointment) => appointment.quoteId)),
    [bookedAppointments],
  );
  const activeDossiers = useMemo(
    () => (dossierQuery.data?.items ?? [])
      .filter((dossier) =>
        !OPEN_DOSSIER_STATES.has(dossier.status) &&
        (Boolean(dossier.blocker) || Boolean(dossier.nextFollowUpAt) || !["complete", "lost"].includes(dossier.status)))
      .sort((left, right) => {
        const leftBlocked = Boolean(left.blocker) || left.status === "blocked";
        const rightBlocked = Boolean(right.blocker) || right.status === "blocked";
        if (leftBlocked !== rightBlocked) return leftBlocked ? -1 : 1;
        const leftDue = left.nextFollowUpAt && !(left.quoteId !== null && bookedQuoteIds.has(left.quoteId)) ? Date.parse(left.nextFollowUpAt) : Number.POSITIVE_INFINITY;
        const rightDue = right.nextFollowUpAt && !(right.quoteId !== null && bookedQuoteIds.has(right.quoteId)) ? Date.parse(right.nextFollowUpAt) : Number.POSITIVE_INFINITY;
        if (leftDue !== rightDue) return leftDue - rightDue;
        return Date.parse(left.updatedAt) - Date.parse(right.updatedAt);
      }),
    [bookedQuoteIds, dossierQuery.data],
  );
  const activeOrders = useMemo(
    () => (orderQuery.data ?? [])
      .filter((order) => !order.archivedAt && (order.orderType === "shop" ? !shopOrderIsComplete(order) : !projectOrderIsComplete(order)))
      .sort((left, right) => Date.parse(left.createdAt) - Date.parse(right.createdAt)),
    [orderQuery.data],
  );
  const timelineItems = useMemo<DashboardTimelineItem[]>(() => [
    ...pendingQuotes.map((quote) => ({
      id: `quote-${quote.id}`,
      kind: "quote" as const,
      date: quote.followUpVisitAt ?? quote.createdAt,
      title: quote.projectType || "Cotización",
      customer: displayName(quote.customerName),
      context: quote.city || sourceLabel(quote.pageSource),
      status: label(quote.followUpStatus ?? quote.status),
      href: `/admin/quotes?quoteId=${quote.id}`,
    })),
    ...activeDossiers.map((dossier) => ({
      id: `dossier-${dossier.id}`,
      kind: "dossier" as const,
      date: dossier.nextFollowUpAt ?? dossier.updatedAt,
      title: dossier.projectTitle || dossier.projectNumber,
      customer: displayName(dossier.customerName),
      context: dossier.projectNumber,
      status: label(dossier.status),
      href: `/admin/projects?projectId=${dossier.id}`,
    })),
    ...bookedAppointments.map((appointment) => ({
      id: `appointment-${appointment.id}`,
      kind: "appointment" as const,
      date: appointment.appointmentStart as string,
      title: appointment.quote.projectType || "Visita de sitio",
      customer: displayName(appointment.quote.customerName),
      context: appointment.quote.city || "Agenda comercial",
      status: label(appointment.status),
      href: `/admin/appointments?quoteId=${appointment.quote.id}`,
    })),
    ...activeOrders.map((order) => ({
      id: `order-${order.id}`,
      kind: "order" as const,
      date: order.createdAt,
      title: order.orderNumber,
      customer: displayName(order.customerName),
      context: order.orderType === "shop" ? `Envío · ${label(order.shippingStatus)}` : "Orden de proyecto",
      status: order.orderType === "shop" ? `Pago · ${label(order.paymentStatus)}` : label(order.status),
      href: `/admin/orders?orderId=${order.id}`,
    })),
  ]
    .filter((item) => !Number.isNaN(Date.parse(item.date)) && Date.parse(item.date) >= startOfLocalDay())
    .sort((left, right) => Date.parse(left.date) - Date.parse(right.date))
    .slice(0, 8), [activeDossiers, activeOrders, bookedAppointments, pendingQuotes]);
  const visibleQuotes = pendingQuotes.slice(0, 4);
  const visibleDossiers = activeDossiers.slice(0, 4);
  const visibleAppointments = bookedAppointments.slice(0, 4);
  const visibleOrders = activeOrders.slice(0, 4);
  const startOfToday = new Date(startOfLocalDay());
  const startOfTomorrow = new Date(startOfToday);
  startOfTomorrow.setDate(startOfTomorrow.getDate() + 1);
  const quotesToReview = (quoteQuery.data ?? []).filter((quote) => ["pending", "chat-lead"].includes(quote.status));
  const appointmentsToday = bookedAppointments.filter((appointment) => {
    const time = Date.parse(appointment.appointmentStart ?? "");
    return time >= startOfToday.getTime() && time < startOfTomorrow.getTime();
  });
  const overdueQuoteFollowUps = pendingQuotes.filter((quote) =>
    ["follow_up", "awaiting_customer", "price_sent", "awaiting_final_price"].includes(quote.followUpStatus ?? "") &&
    Boolean(quote.followUpVisitAt) &&
    Date.parse(quote.followUpVisitAt ?? "") < startOfToday.getTime() &&
    !bookedQuoteIds.has(quote.id),
  );
  const overdueDossierFollowUps = activeDossiers.filter((dossier) =>
    Boolean(dossier.nextFollowUpAt) &&
    Date.parse(dossier.nextFollowUpAt ?? "") < startOfToday.getTime() &&
    !(dossier.quoteId !== null && bookedQuoteIds.has(dossier.quoteId)),
  );
  const overdueFollowUps = overdueQuoteFollowUps.length + overdueDossierFollowUps.length;
  const todayStart = startOfToday.getTime();
  const tomorrowStart = startOfTomorrow.getTime();
  const todayQuotes = (quoteQuery.data ?? []).filter((quote) => {
    const timestamp = Date.parse(quote.createdAt);
    return timestamp >= todayStart && timestamp < tomorrowStart;
  });
  const todayCalls = (voiceCallsQuery.data ?? []).filter((call) => {
    const timestamp = Date.parse(call.startedAt ?? call.createdAt);
    return timestamp >= todayStart && timestamp < tomorrowStart;
  });
  const recentQuoteSources = [...new Set((quoteQuery.data ?? []).map((quote) => quote.pageSource).filter((source): source is string => Boolean(source)))].sort();
  const recentQuotes = (quoteQuery.data ?? [])
    .filter((quote) => {
      const createdAt = new Date(quote.createdAt);
      if (quoteFromDate && createdAt < new Date(`${quoteFromDate}T00:00:00`)) return false;
      if (quoteToDate && createdAt >= new Date(`${quoteToDate}T23:59:59.999`)) return false;
      if (quoteStatusFilter !== "all" && quote.status !== quoteStatusFilter) return false;
      if (quoteSourceFilter !== "all" && quote.pageSource !== quoteSourceFilter) return false;
      return true;
    })
    .sort((left, right) => Date.parse(right.createdAt) - Date.parse(left.createdAt))
    .slice(0, 8);
  const quoteSubmissions = Number(analyticsQuery.data?.quote_submitted ?? 0);
  const conversion = quoteFunnel?.sessions.conversionRatePercent == null
    ? "—"
    : `${quoteFunnel.sessions.conversionRatePercent}%`;

  const metrics = [
    {
      label: "Cotizaciones por revisar",
      value: quoteQuery.isLoading ? null : quoteQuery.isError ? "—" : String(pendingQuotes.length),
      note: "Leads nuevos y solicitudes pendientes",
      icon: Clock3,
      href: "/admin/quotes",
      testId: "quotes",
      notification: true,
    },
    {
      label: "Expedientes activos",
      value: dossierQuery.isLoading ? null : dossierQuery.isError ? "—" : String(activeDossiers.length),
      note: "Proyectos abiertos en seguimiento",
      icon: FolderKanban,
      href: "/admin/projects",
      testId: "dossiers",
      notification: false,
    },
    {
      label: "Órdenes por atender",
      value: orderQuery.isLoading ? null : orderQuery.isError ? "—" : String(activeOrders.length),
      note: "Tienda y proyectos, con estados separados",
      icon: Package,
      href: "/admin/orders",
      testId: "orders",
      notification: true,
    },
    {
      label: "Visitas confirmadas",
      value: appointmentQuery.isLoading ? null : appointmentQuery.isError ? "—" : String(bookedAppointments.length),
      note: "Próximas citas en la agenda",
      icon: CalendarDays,
      href: "/admin/appointments",
      testId: "appointments",
      notification: false,
    },
    {
      label: "Clientes",
      value: statsQuery.isLoading ? null : statsQuery.isError ? "—" : String(statsQuery.data?.totalCustomers ?? 0),
      note: statsQuery.isError ? "Estadística temporalmente no disponible" : "Registros de clientes",
      icon: Users,
      href: "/admin/customers",
      testId: "customers",
      notification: false,
    },
  ];

  return (
    <Card className="admin-dashboard space-y-6 border-border bg-card/70 p-3 sm:space-y-7 sm:p-5 lg:p-7" data-testid="dashboard-operations">
      <header className="flex items-start justify-between gap-3 border-b border-border pb-4 sm:gap-4 sm:pb-5 md:items-end">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-primary">Centro de operaciones · Clearwater</p>
          <h1 className="mt-1 text-2xl font-semibold leading-tight tracking-tight md:text-4xl">Panel de operaciones</h1>
          <p className="mt-2 hidden max-w-xl text-sm leading-6 text-muted-foreground sm:block">
            El siguiente trabajo, desde la primera consulta hasta el taller y la entrega.
          </p>
        </div>
        <div className="hidden items-center gap-2 text-xs uppercase leading-5 tracking-wider text-muted-foreground sm:flex md:text-right">
          <span className="h-2 w-2 shrink-0 rounded-full bg-primary" aria-hidden="true" />
          <span><strong className="text-foreground">Iron Transformation</strong><br />Taller · Florida</span>
        </div>
      </header>

      <section className="space-y-3 border border-primary/30 bg-primary/5 p-4 sm:p-5" aria-labelledby="dashboard-today-heading" data-testid="dashboard-today-focus">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-primary">Prioridad del día</p>
            <h2 id="dashboard-today-heading" className="mt-1 text-xl font-semibold">Pendientes de hoy</h2>
          </div>
          <span className="text-xs text-muted-foreground">{formatDate(new Date().toISOString())}</span>
        </div>
        <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-5">
          {[
            { label: "Llamadas de hoy", value: voiceCallsQuery.isLoading ? "…" : voiceCallsQuery.isError ? "—" : todayCalls.length, href: "#dashboard-call-queue", detail: "Abrir llamadas y seguimientos" },
            { label: "Cotizaciones de hoy", value: quoteQuery.isLoading ? "…" : quoteQuery.isError ? "—" : todayQuotes.length, href: "/admin/quotes", detail: "Solicitudes recibidas hoy" },
            { label: "Cotizaciones por revisar", value: quoteQuery.isLoading ? "…" : quoteQuery.isError ? "—" : quotesToReview.length, href: "/admin/quotes", detail: "Solicitudes nuevas" },
            { label: "Visitas de hoy", value: appointmentQuery.isLoading ? "…" : appointmentQuery.isError ? "—" : appointmentsToday.length, href: "/admin/appointments", detail: "Citas confirmadas para hoy" },
            { label: "Seguimientos vencidos", value: quoteQuery.isLoading || dossierQuery.isLoading ? "…" : quoteQuery.isError || dossierQuery.isError ? "—" : overdueFollowUps, href: "/admin/quotes", detail: "Cotizaciones y expedientes atrasados" },
          ].map((item) => (
            item.href.startsWith("#") ? (
              <a key={item.label} href={item.href} className="flex min-h-20 items-center justify-between gap-3 border border-border bg-card p-3 hover:border-primary" data-testid={`today-item-${item.label.toLocaleLowerCase().replaceAll(" ", "-")}`}>
                <span><strong className="block text-sm">{item.label}</strong><span className="text-xs text-muted-foreground">{item.detail}</span></span>
                <span className="font-mono text-2xl font-bold tabular-nums text-primary">{item.value}</span>
              </a>
            ) : <Link key={item.label} href={item.href} className="flex min-h-20 items-center justify-between gap-3 border border-border bg-card p-3 hover:border-primary" data-testid={`today-item-${item.label.toLocaleLowerCase().replaceAll(" ", "-")}`}>
              <span><strong className="block text-sm">{item.label}</strong><span className="text-xs text-muted-foreground">{item.detail}</span></span>
              <span className="font-mono text-2xl font-bold tabular-nums text-primary">{item.value}</span>
            </Link>
          ))}
        </div>
      </section>

      <PendingQuotesAlert embedded />
      <GoogleAdsLeadsPanel />

      <section className="space-y-3 border border-border bg-card/50" aria-labelledby="dashboard-callbacks-heading" data-testid="dashboard-callbacks">
        <div className="flex items-center justify-between gap-3 border-b border-border p-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-primary">Atención telefónica</p>
            <h2 id="dashboard-callbacks-heading" className="mt-1 text-lg font-semibold">Llamadas que requieren devolución</h2>
            <p className="mt-1 text-xs text-muted-foreground">Llamadas entrantes cortas identificadas para seguimiento; confirma el contexto en el registro antes de llamar.</p>
          </div>
          <Badge variant={callbacksQuery.isError ? "destructive" : "secondary"}>{callbacksQuery.isLoading ? "…" : callbacksQuery.isError ? "Error" : callbacksQuery.data?.length ?? 0}</Badge>
        </div>
        {callbacksQuery.isError ? (
          <ErrorState message="No se pudieron cargar las llamadas para devolver." onRetry={() => void callbacksQuery.refetch()} testId="state-dashboard-callbacks-error" />
        ) : (callbacksQuery.data?.length ?? 0) === 0 && !callbacksQuery.isLoading ? (
          <p className="p-4 text-sm text-muted-foreground">No hay llamadas cortas pendientes de devolución.</p>
        ) : (
          <div className="divide-y divide-border">
            {(callbacksQuery.data ?? []).slice(0, 5).map((call: LauraVoiceCall) => {
              const phone = call.phone?.trim() ?? "";
              const tel = phone.replace(/[^\d+]/g, "");
              return (
                <div key={call.id} className="flex flex-wrap items-center justify-between gap-3 p-4" data-testid={`row-dashboard-callback-${call.id}`}>
                  <div className="min-w-0">
                    <strong className="block truncate text-sm">{phone || "Teléfono no disponible"}</strong>
                    <span className="mt-1 block text-xs text-muted-foreground">{formatDate(call.startedAt ?? call.createdAt, true)} · {call.summaryEs || call.summary || "Llamada entrante breve"}</span>
                  </div>
                  {tel && <a href={`tel:${tel}`} className="inline-flex h-9 items-center gap-2 border border-primary px-3 text-xs font-bold uppercase tracking-wider text-primary hover:bg-primary/10" aria-label={`Llamar a ${phone}`}>
                    <PhoneCall className="h-4 w-4" aria-hidden="true" /> Devolver llamada
                  </a>}
                </div>
              );
            })}
          </div>
        )}
      </section>

      <section className="space-y-3 border border-border bg-card/50" aria-labelledby="dashboard-recent-quotes-heading" data-testid="dashboard-recent-quotes">
        <div className="flex flex-col gap-3 border-b border-border p-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-primary">Entrada comercial</p>
            <h2 id="dashboard-recent-quotes-heading" className="mt-1 text-lg font-semibold">Cotizaciones recientes</h2>
          </div>
          <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
            <label className="text-xs font-semibold text-muted-foreground">Desde
              <input type="date" value={quoteFromDate} onChange={(event) => setQuoteFromDate(event.target.value)} className="mt-1 h-9 w-full border border-input bg-background px-2 text-sm text-foreground" />
            </label>
            <label className="text-xs font-semibold text-muted-foreground">Hasta
              <input type="date" value={quoteToDate} onChange={(event) => setQuoteToDate(event.target.value)} className="mt-1 h-9 w-full border border-input bg-background px-2 text-sm text-foreground" />
            </label>
            <label className="text-xs font-semibold text-muted-foreground">Estado
              <select value={quoteStatusFilter} onChange={(event) => setQuoteStatusFilter(event.target.value)} className="mt-1 h-9 w-full border border-input bg-background px-2 text-sm text-foreground">
                <option value="all">Todos los estados</option>
                {[...new Set((quoteQuery.data ?? []).map((quote) => quote.status))].sort().map((status) => <option key={status} value={status}>{label(status)}</option>)}
              </select>
            </label>
            <label className="text-xs font-semibold text-muted-foreground">Origen
              <select value={quoteSourceFilter} onChange={(event) => setQuoteSourceFilter(event.target.value)} className="mt-1 h-9 w-full border border-input bg-background px-2 text-sm text-foreground">
                <option value="all">Todos los orígenes</option>
                {recentQuoteSources.map((source) => <option key={source} value={source}>{sourceLabel(source)}</option>)}
              </select>
            </label>
          </div>
        </div>
        {quoteQuery.isLoading ? <div className="p-4"><Skeleton className="h-24 w-full" /></div> : quoteQuery.isError ? (
          <ErrorState message="No se pudieron cargar las cotizaciones." onRetry={() => void quoteQuery.refetch()} testId="state-dashboard-recent-quotes-error" />
        ) : recentQuotes.length === 0 ? (
          <p className="p-4 text-sm text-muted-foreground">No hay cotizaciones que coincidan con estos filtros.</p>
        ) : (
          <div className="divide-y divide-border">
            {recentQuotes.map((quote) => (
              <Link key={quote.id} href={`/admin/quotes?quoteId=${quote.id}`} className="flex flex-wrap items-center justify-between gap-3 p-4 hover:bg-secondary/50" data-testid={`row-dashboard-recent-quote-${quote.id}`}>
                <span className="min-w-0">
                  <strong className="block truncate text-sm">{displayName(quote.customerName)} · {quote.projectType || "Cotización"}</strong>
                  <span className="mt-1 block text-xs text-muted-foreground">{formatDate(quote.createdAt, true)} · {sourceLabel(quote.pageSource, quote.status)}{quote.city ? ` · ${quote.city}` : ""}</span>
                </span>
                <Badge variant="outline">{label(quote.followUpStatus ?? quote.status)}</Badge>
              </Link>
            ))}
          </div>
        )}
      </section>

      <section className="space-y-3" aria-labelledby="dashboard-summary-heading">
        <div className="flex items-end justify-between gap-3">
          <div>
          <p className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Referencia</p>
          <h2 id="dashboard-summary-heading" className="mt-1 text-lg font-semibold tracking-tight">Indicadores generales</h2>
          </div>
          <span className="hidden text-xs text-muted-foreground sm:inline">En vivo · colas operativas</span>
        </div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-5">
          {metrics.map((metric) => {
            const Icon = metric.icon;
            const hasAttention = metric.notification && metric.value !== null && Number(metric.value) > 0;
            return (
              <Link
                key={metric.testId}
                href={metric.href}
                className="flex min-h-28 flex-col justify-between gap-3 border border-border border-t-2 border-t-primary bg-background/70 p-3 transition-colors hover:border-primary last:col-span-2 sm:min-h-24 sm:p-4 sm:last:col-span-1"
                data-testid={`card-dashboard-stat-${metric.testId}`}
              >
                <span className="flex items-start justify-between gap-3">
                  <span className="text-xs font-bold uppercase leading-4 tracking-wider text-muted-foreground">{metric.label}</span>
                  <Icon className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                </span>
                <span className="flex items-end justify-between gap-2">
                  <span className="min-w-0 text-xs leading-4 text-muted-foreground">{metric.note}</span>
                  <span
                    className={`shrink-0 font-mono text-2xl font-bold leading-none tabular-nums sm:text-sm ${hasAttention ? "text-primary" : "text-foreground"}`}
                    role="status"
                    aria-label={`${metric.value ?? "Cargando"} ${metric.label.toLocaleLowerCase()}`}
                    data-testid={`value-dashboard-${metric.testId}`}
                  >
                    {metric.value ?? "…"}
                  </span>
                </span>
              </Link>
            );
          })}
        </div>
      </section>

      {isFullAdmin && <div id="dashboard-call-queue"><LauraVoiceCallsPanel /></div>}

      <section aria-labelledby="dashboard-timeline-heading" data-testid="dashboard-follow-up-timeline">
        <div className="mb-4 flex flex-col gap-2 border-b border-border pb-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-primary">Seguimiento conectado</p>
            <h2 id="dashboard-timeline-heading" className="mt-1 text-xl font-semibold tracking-tight md:text-2xl">Próximos movimientos</h2>
            <p className="mt-1 text-xs leading-5 text-muted-foreground">Cotizaciones, visitas, expedientes y órdenes con sus fechas y estados actuales.</p>
          </div>
          <Badge variant="outline" className="w-fit font-mono tabular-nums">{timelineItems.length} en línea</Badge>
        </div>
        {quoteQuery.isLoading || dossierQuery.isLoading || appointmentQuery.isLoading || orderQuery.isLoading ? (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4" data-testid="state-dashboard-timeline-loading">
            {[1, 2, 3, 4].map((item) => <Skeleton key={item} className="h-36 w-full rounded-md" />)}
          </div>
        ) : timelineItems.length ? (
          <div className="relative grid gap-3 sm:grid-cols-2 xl:grid-cols-4" data-testid="list-dashboard-timeline">
            <div className="absolute left-8 right-8 top-3 hidden h-px bg-border xl:block" aria-hidden="true" />
            {timelineItems.map((item) => {
              const Icon = item.kind === "quote" ? Clock3 : item.kind === "dossier" ? FolderKanban : item.kind === "appointment" ? CalendarDays : Package;
              const kindLabel = item.kind === "quote" ? "Cotización" : item.kind === "dossier" ? "Expediente" : item.kind === "appointment" ? "Visita confirmada" : "Orden activa";
              return (
                <Link
                  key={item.id}
                  href={item.href}
                  className="group relative flex min-h-36 flex-col gap-2 border border-border bg-background/90 p-4 pt-7 transition-colors hover:border-primary"
                  data-testid={`card-dashboard-timeline-${item.id}`}
                >
                  <span className="absolute left-4 top-3 z-10 grid h-6 w-6 place-items-center border border-primary bg-card text-primary xl:left-1/2 xl:-translate-x-1/2" aria-hidden="true">
                    <Icon className="h-3 w-3" />
                  </span>
                  <span className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold uppercase tracking-wider text-primary">{kindLabel}</span>
                    <ArrowRight className="h-3.5 w-3.5 text-muted-foreground group-hover:text-primary" aria-hidden="true" />
                  </span>
                  <strong className="truncate text-sm">{item.title}</strong>
                  <span className="truncate text-xs text-muted-foreground">{item.customer}{item.context ? ` · ${item.context}` : ""}</span>
                  <span className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-border pt-2">
                    <span className="font-mono text-xs text-muted-foreground">{formatDate(item.date, true)}</span>
                    <Badge variant="secondary">{item.status}</Badge>
                  </span>
                </Link>
              );
            })}
          </div>
        ) : quoteQuery.isError || dossierQuery.isError || appointmentQuery.isError || orderQuery.isError ? (
          <div className="flex flex-col items-start gap-3 border border-border bg-background/70 p-5" data-testid="state-dashboard-timeline-error">
            <p className="text-sm text-muted-foreground">No hay elementos cargados para la línea de seguimiento. Abre las listas detalladas para reintentar las áreas con error.</p>
            <Button type="button" variant="outline" size="sm" onClick={() => setShowQueueDetails(true)} data-testid="button-open-dashboard-timeline-details">
              Abrir listas detalladas <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Button>
          </div>
        ) : (
          <div className="border border-border bg-background/70 p-6 text-center" data-testid="state-dashboard-timeline-empty">
            <CheckCircle2 className="mx-auto h-6 w-6 text-primary" aria-hidden="true" />
            <p className="mt-2 text-sm font-semibold">Todo despejado por ahora</p>
            <p className="mt-1 text-xs text-muted-foreground">El seguimiento aparecerá aquí cuando haya una cotización, visita, expediente activo u orden pendiente.</p>
          </div>
        )}
      </section>

      <section id="dashboard-queue-details-section" aria-labelledby="dashboard-queue-heading">
        <div className="mb-5 flex flex-col gap-2 border-b border-border pb-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-primary">Prioridades del equipo</p>
            <h2 id="dashboard-queue-heading" className="mt-1 text-2xl font-semibold tracking-tight md:text-3xl">Detalles por área</h2>
          </div>
          <Button
            type="button"
            variant={showQueueDetails ? "secondary" : "outline"}
            size="sm"
            onClick={() => setShowQueueDetails((current) => !current)}
            aria-expanded={showQueueDetails}
            aria-controls="dashboard-queue-details"
            data-testid="button-toggle-dashboard-queue"
          >
            {showQueueDetails ? "Ocultar detalles" : "Ver listas detalladas"}
            <ChevronDown className={`ml-2 h-4 w-4 transition-transform ${showQueueDetails ? "rotate-180" : ""}`} aria-hidden="true" />
          </Button>
        </div>

        <div id="dashboard-queue-details" className={showQueueDetails ? "grid gap-6 xl:grid-cols-2" : "hidden"}>
          <section className="min-w-0 border border-border bg-card/50" aria-label="Cotizaciones entrantes">
            <div className="flex items-center justify-between border-b border-border p-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Entrada comercial</p>
                <h3 className="mt-1 text-lg font-semibold">Cotizaciones nuevas</h3>
              </div>
              <Badge variant="secondary">{quoteQuery.isLoading ? "…" : pendingQuotes.length}</Badge>
            </div>
            {quoteQuery.isLoading ? (
              <div className="space-y-3 p-4" data-testid="state-dashboard-quotes-loading">
                {[1, 2, 3].map((item) => <Skeleton key={item} className="h-16 w-full" />)}
              </div>
            ) : quoteQuery.isError ? (
              <ErrorState message="No se pudo cargar la bandeja de cotizaciones." onRetry={() => void quoteQuery.refetch()} testId="state-dashboard-quotes-error" />
            ) : visibleQuotes.length === 0 ? (
              <EmptyState title="Sin solicitudes pendientes" description="Las cotizaciones que requieren revisión aparecerán aquí." testId="state-dashboard-quotes-empty" />
            ) : (
              <div data-testid="list-dashboard-quotes">
                {visibleQuotes.map((quote) => <QuoteRow key={quote.id} quote={quote} />)}
              </div>
            )}
            <Link href="/admin/quotes" className="flex items-center justify-between border-t border-border px-4 py-3 text-xs font-bold uppercase tracking-wider text-primary sm:hidden" data-testid="link-dashboard-quotes-mobile">
              Abrir cotizaciones <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </section>

          <section className="min-w-0 border border-border bg-card/50" aria-label="Expedientes de proyecto">
            <div className="flex items-center justify-between border-b border-border p-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Dossiers y seguimiento</p>
                <h3 className="mt-1 text-lg font-semibold">Proyectos activos</h3>
              </div>
              <Badge variant="secondary">{dossierQuery.isLoading ? "…" : activeDossiers.length}</Badge>
            </div>
            {dossierQuery.isLoading ? (
              <div className="space-y-3 p-4" data-testid="state-dashboard-dossiers-loading">
                {[1, 2, 3].map((item) => <Skeleton key={item} className="h-20 w-full" />)}
              </div>
            ) : dossierQuery.isError ? (
              <ErrorState message="No se pudieron cargar los expedientes." onRetry={() => void dossierQuery.refetch()} testId="state-dashboard-dossiers-error" />
            ) : visibleDossiers.length === 0 ? (
              <EmptyState title="Sin expedientes activos" description="Los proyectos abiertos y sus seguimientos aparecerán aquí." testId="state-dashboard-dossiers-empty" />
            ) : (
              <div data-testid="list-dashboard-dossiers">
                {visibleDossiers.map((dossier) => (
                  <DossierRow
                    key={dossier.id}
                    dossier={dossier}
                    hasBookedAppointment={dossier.quoteId !== null && bookedQuoteIds.has(dossier.quoteId)}
                  />
                ))}
              </div>
            )}
            <Link href="/admin/projects" className="flex items-center justify-between border-t border-border px-4 py-3 text-xs font-bold uppercase tracking-wider text-primary sm:hidden" data-testid="link-dashboard-projects-mobile">
              Abrir expedientes <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </section>

          <section className="min-w-0 border border-border bg-card/50" aria-label="Visitas de sitio confirmadas">
            <div className="flex items-center justify-between border-b border-border p-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Agenda comercial</p>
                <h3 className="mt-1 text-lg font-semibold">Visitas confirmadas</h3>
              </div>
              <Badge variant="secondary">{appointmentQuery.isLoading ? "…" : bookedAppointments.length}</Badge>
            </div>
            {appointmentQuery.isLoading ? (
              <div className="space-y-3 p-4" data-testid="state-dashboard-appointments-loading">
                {[1, 2].map((item) => <Skeleton key={item} className="h-16 w-full" />)}
              </div>
            ) : appointmentQuery.isError ? (
              <ErrorState message="No se pudo cargar la agenda de visitas." onRetry={() => void appointmentQuery.refetch()} testId="state-dashboard-appointments-error" />
            ) : visibleAppointments.length === 0 ? (
              <EmptyState title="Sin visitas confirmadas" description="Las citas reservadas aparecerán aquí; las propuestas no se muestran como confirmadas." testId="state-dashboard-appointments-empty" />
            ) : (
              <div data-testid="list-dashboard-appointments">
                {visibleAppointments.map((appointment) => <AppointmentRow key={appointment.id} appointment={appointment} />)}
              </div>
            )}
            <Link href="/admin/appointments" className="flex items-center justify-between border-t border-border px-4 py-3 text-xs font-bold uppercase tracking-wider text-primary sm:hidden" data-testid="link-dashboard-appointments-mobile">
              Abrir agenda <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </section>

          <section className="min-w-0 border border-border bg-card/50" aria-label="Órdenes por atender">
            <div className="flex items-center justify-between border-b border-border p-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Órdenes separadas por proceso</p>
                <h3 className="mt-1 text-lg font-semibold">Tienda y proyectos</h3>
              </div>
              <Badge variant="secondary">{orderQuery.isLoading ? "…" : activeOrders.length}</Badge>
            </div>
            {orderQuery.isLoading ? (
              <div className="space-y-3 p-4" data-testid="state-dashboard-orders-loading">
                {[1, 2, 3].map((item) => <Skeleton key={item} className="h-16 w-full" />)}
              </div>
            ) : orderQuery.isError ? (
              <ErrorState message="No se pudieron cargar las órdenes." onRetry={() => void orderQuery.refetch()} testId="state-dashboard-orders-error" />
            ) : visibleOrders.length === 0 ? (
              <EmptyState title="Sin órdenes pendientes" description="Las órdenes activas de tienda y proyecto aparecerán aquí con sus estados propios." testId="state-dashboard-orders-empty" />
            ) : (
              <div data-testid="list-dashboard-orders">
                {visibleOrders.map((order) => <OrderRow key={order.id} order={order} />)}
              </div>
            )}
            <Link href="/admin/orders" className="flex items-center justify-between border-t border-border px-4 py-3 text-xs font-bold uppercase tracking-wider text-primary sm:hidden" data-testid="link-dashboard-orders-mobile">
              Abrir órdenes <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </section>
        </div>
      </section>

      <section className="grid gap-7 xl:grid-cols-2">
        <div>
          <SectionHeading eyebrow="Señales de desempeño" title="Actividad" href="/admin/analytics" action="Abrir analítica" />
          <div className="grid gap-3 sm:grid-cols-3">
            <article className="flex min-h-32 flex-col justify-between border border-border bg-card/50 p-4" data-testid="card-dashboard-activity-queue">
              <div className="flex items-center justify-between gap-3">
                <strong className="text-sm">Trabajo pendiente</strong>
                <Bell className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
              </div>
              <Badge variant="default" className="w-fit font-mono text-sm tabular-nums" data-testid="text-dashboard-queue-summary">
                {pendingQuotes.length + activeDossiers.length + bookedAppointments.length + activeOrders.length}
              </Badge>
              <p className="text-xs leading-5 text-muted-foreground">Elementos en cotizaciones, expedientes, agenda y órdenes.</p>
            </article>
            <article className="flex min-h-32 flex-col justify-between border border-border bg-card/50 p-4" data-testid="card-dashboard-activity-submissions">
              <div className="flex items-center justify-between gap-3">
                <strong className="text-sm">Cotizaciones enviadas</strong>
                <TrendingUp className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
              </div>
              <Badge variant="secondary" className="w-fit font-mono text-sm tabular-nums" data-testid="text-dashboard-quote-submissions">
                {analyticsQuery.isLoading ? "…" : analyticsQuery.isError ? "—" : quoteSubmissions}
              </Badge>
              <p className="text-xs leading-5 text-muted-foreground">
                {analyticsQuery.isError ? "Señal del escaparate no disponible." : "En el periodo seleccionado."}
              </p>
            </article>
            <article className="flex min-h-32 flex-col justify-between border border-border bg-card/50 p-4" data-testid="card-dashboard-activity-conversion">
              <div className="flex items-center justify-between gap-3">
                <strong className="text-sm">Conversión de sesión</strong>
                <TrendingUp className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
              </div>
              <Badge variant="secondary" className="w-fit font-mono text-sm tabular-nums" data-testid="text-dashboard-funnel-conversion">
                {quoteFunnelLoading ? "…" : quoteFunnelError ? "—" : conversion}
              </Badge>
              <p className="text-xs leading-5 text-muted-foreground">
                {quoteFunnelError ? "No se pudo cargar la conversión." : "De inicio a envío, en sesiones consentidas."}
              </p>
              {quoteFunnelError && (
                <Button type="button" variant="outline" size="sm" className="mt-2" onClick={() => setFunnelAttempt((attempt) => attempt + 1)} data-testid="button-retry-dashboard-funnel">
                  Reintentar
                </Button>
              )}
            </article>
          </div>
        </div>
        <aside>
          <SectionHeading eyebrow="Accesos directos" title="Operación" />
          <div className="flex flex-wrap gap-2">
            <Link href="/admin/quotes" className="flex items-center gap-2 rounded-full border border-border bg-background px-3 py-2 text-xs font-bold uppercase tracking-wider hover:border-primary" data-testid="link-dashboard-quotes">
              <Clock3 className="h-4 w-4 text-primary" aria-hidden="true" /><span>Cotizaciones</span>
            </Link>
            <Link href="/admin/appointments" className="flex items-center gap-2 rounded-full border border-border bg-background px-3 py-2 text-xs font-bold uppercase tracking-wider hover:border-primary" data-testid="link-dashboard-appointments">
              <CalendarDays className="h-4 w-4 text-primary" aria-hidden="true" /><span>Visitas</span>
            </Link>
            <Link href="/admin/projects" className="flex items-center gap-2 rounded-full border border-border bg-background px-3 py-2 text-xs font-bold uppercase tracking-wider hover:border-primary" data-testid="link-dashboard-projects">
              <FolderKanban className="h-4 w-4 text-primary" aria-hidden="true" /><span>Expedientes</span>
            </Link>
            <Link href="/admin/orders" className="flex items-center gap-2 rounded-full border border-border bg-background px-3 py-2 text-xs font-bold uppercase tracking-wider hover:border-primary" data-testid="link-dashboard-orders">
              <Package className="h-4 w-4 text-primary" aria-hidden="true" /><span>Órdenes</span>
            </Link>
            <Link href="/admin/customers" className="flex items-center gap-2 rounded-full border border-border bg-background px-3 py-2 text-xs font-bold uppercase tracking-wider hover:border-primary" data-testid="link-dashboard-customers">
              <Users className="h-4 w-4 text-primary" aria-hidden="true" /><span>Clientes</span>
            </Link>
          </div>
        </aside>
      </section>

      <section aria-label="Resumen de producción">
        <SectionHeading eyebrow="Taller · producción" title="Proyectos en movimiento" href="/admin/projects" action="Abrir producción" />
        <div className="border border-border bg-card/50 p-5 md:p-6">
          {pipelineQuery.isLoading ? (
            <div className="space-y-5" data-testid="state-pipeline-loading">{[1, 2, 3].map((item) => <Skeleton key={item} className="h-10 w-full" />)}</div>
          ) : pipelineQuery.isError ? (
            <ErrorState message="No se pudo cargar el flujo de producción." onRetry={() => void pipelineQuery.refetch()} testId="state-pipeline-error" />
          ) : !pipelineQuery.data?.length ? (
            <EmptyState title="Todavía no hay proyectos activos" description="Cuando haya trabajo en el flujo de producción, el resumen aparecerá aquí." testId="state-pipeline-empty" />
          ) : (
            <div className="grid gap-5 md:grid-cols-2" data-testid="list-dashboard-production-pipeline">
              {pipelineQuery.data.map((stage) => {
                const max = Math.max(...pipelineQuery.data.map((item) => item.count), 1);
                const width = Math.max(8, stage.count / max * 100);
                return (
                  <div key={stage.status} data-testid={`row-pipeline-${stage.status}`}>
                    <div className="mb-2 flex justify-between gap-3 text-xs font-bold uppercase tracking-wider">
                      <span>{label(stage.status)}</span>
                      <span className="font-mono text-muted-foreground">{stage.count}</span>
                    </div>
                    <div className="h-2 bg-secondary" aria-label={`${label(stage.status)}: ${stage.count}`}>
                      <div className="h-full bg-primary" style={{ width: `${width}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>

      <section className="grid gap-3 sm:grid-cols-2" aria-label="Otras áreas operativas">
        <Link href="/admin/orders" className="flex items-center gap-3 border border-border bg-card/50 p-4 hover:border-primary" data-testid="link-dashboard-production-orders">
          <Hammer className="h-4 w-4 text-primary" aria-hidden="true" /><span className="text-xs font-bold uppercase tracking-wider">Órdenes de producción y tienda</span><ArrowRight className="ml-auto h-4 w-4 text-muted-foreground" aria-hidden="true" />
        </Link>
        <Link href="/admin/analytics" className="flex items-center gap-3 border border-border bg-card/50 p-4 hover:border-primary" data-testid="link-dashboard-analytics">
          <TrendingUp className="h-4 w-4 text-primary" aria-hidden="true" /><span className="text-xs font-bold uppercase tracking-wider">Analítica del negocio</span><ArrowRight className="ml-auto h-4 w-4 text-muted-foreground" aria-hidden="true" />
        </Link>
      </section>
      {statsQuery.isError && (
        <div className="flex flex-wrap items-center gap-3 text-xs text-destructive" data-testid="state-dashboard-stats-error">
          <span>No se pudieron cargar todas las estadísticas; las colas muestran los datos disponibles.</span>
          <Button type="button" variant="outline" size="sm" onClick={() => void statsQuery.refetch()} data-testid="button-retry-dashboard-stats">
            Reintentar resumen
          </Button>
        </div>
      )}
    </Card>
  );
}
