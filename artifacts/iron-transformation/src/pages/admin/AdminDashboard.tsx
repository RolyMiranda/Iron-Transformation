import { useEffect, useMemo, useState } from "react";
import { Link } from "wouter";
import {
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  CircleAlert,
  Clock3,
  FolderKanban,
  Package,
  PhoneCall,
  RefreshCw,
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
  type Order,
  type QuoteAppointment,
} from "@workspace/api-client-react";
import { Badge } from "@workspace/iron-transformation-design-system/components/ui/badge";
import { Button } from "@workspace/iron-transformation-design-system/components/ui/button";
import { Input } from "@workspace/iron-transformation-design-system/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@workspace/iron-transformation-design-system/components/ui/select";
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

type DashboardInboxKind = "quote" | "call" | "appointment" | "dossier" | "order";

type DashboardInboxItem = {
  id: string;
  kind: DashboardInboxKind;
  date: string;
  title: string;
  customer: string;
  context: string;
  status: string;
  href: string;
  phone?: string;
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
          className="inline-flex shrink-0 items-center gap-1 text-xs font-bold uppercase tracking-wider text-muted-foreground hover:text-primary"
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

function InboxRow({ item }: { item: DashboardInboxItem }) {
  const Icon = item.kind === "quote"
    ? Clock3
    : item.kind === "call"
      ? PhoneCall
      : item.kind === "appointment"
        ? CalendarDays
        : item.kind === "dossier"
          ? FolderKanban
          : Package;
  const kindLabel = item.kind === "quote"
    ? "Cotización"
    : item.kind === "call"
      ? "Llamada"
      : item.kind === "appointment"
        ? "Visita"
        : item.kind === "dossier"
          ? "Expediente"
          : "Orden";
  const phoneHref = item.phone?.replace(/[^\d+]/g, "");

  return (
    <article
      className="flex min-w-0 items-center gap-3 border-b border-border last:border-b-0"
      data-testid={`row-dashboard-inbox-${item.id}`}
    >
      <Link
        href={item.href}
        className="group flex min-w-0 flex-1 items-center gap-3 py-3 pl-4 transition-colors hover:bg-secondary/50 sm:gap-4 sm:py-4"
        data-testid={`link-dashboard-inbox-${item.id}`}
      >
        <span className="grid h-9 w-9 shrink-0 place-items-center border border-border bg-background text-primary" aria-hidden="true">
          <Icon className="h-4 w-4" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-2 text-xs font-bold uppercase tracking-wider text-primary">
            <span>{kindLabel}</span>
            <span className="font-mono font-normal text-muted-foreground">{formatDate(item.date, true)}</span>
          </span>
          <strong className="mt-1 block truncate text-sm">{item.customer}</strong>
          <span className="mt-1 block truncate text-xs text-muted-foreground">
            {item.title}{item.context ? ` · ${item.context}` : ""}
          </span>
        </span>
        <Badge variant="secondary" className="hidden shrink-0 sm:inline-flex">{item.status}</Badge>
        <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground group-hover:text-primary" aria-hidden="true" />
      </Link>
      {phoneHref && (
        <a
          href={`tel:${phoneHref}`}
          className="mr-3 inline-flex h-9 shrink-0 items-center gap-2 border border-primary px-3 text-xs font-bold uppercase tracking-wide text-primary hover:bg-primary/10 sm:mr-4"
          aria-label={`Devolver llamada a ${item.phone}`}
          data-testid={`link-dashboard-inbox-call-${item.id}`}
        >
          <PhoneCall className="h-4 w-4" aria-hidden="true" />
          <span className="hidden sm:inline">Llamar</span>
        </a>
      )}
    </article>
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
  const [inboxFilter, setInboxFilter] = useState<DashboardInboxKind | "all">("all");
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
          if (quote.workflowAutoReviewedAt) return false;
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
  const inboxItems = useMemo<DashboardInboxItem[]>(() => [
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
    ...(callbacksQuery.data ?? []).map((call) => ({
      id: `call-${call.id}`,
      kind: "call" as const,
      date: call.followUpDueAt ?? call.startedAt ?? call.createdAt,
      title: call.lead?.projectType || "Llamada para devolver",
      customer: displayName(call.lead?.customerName || call.phone),
      context: call.summaryEs || call.summary || call.phone,
      status: label(call.status),
      href: isFullAdmin ? "/admin/laura-calls" : "/admin/laura",
      phone: call.phone,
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
    .filter((item) => Number.isFinite(Date.parse(item.date)))
    .sort((left, right) => Date.parse(left.date) - Date.parse(right.date)),
  [activeDossiers, activeOrders, bookedAppointments, callbacksQuery.data, isFullAdmin, pendingQuotes]);
  const filteredInboxItems = inboxFilter === "all"
    ? inboxItems
    : inboxItems.filter((item) => item.kind === inboxFilter);
  const visibleInboxItems = filteredInboxItems.slice(0, 10);
  const visibleAppointments = bookedAppointments.slice(0, 4);
  const startOfToday = new Date(startOfLocalDay());
  const startOfTomorrow = new Date(startOfToday);
  startOfTomorrow.setDate(startOfTomorrow.getDate() + 1);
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
  const todayCalls = (voiceCallsQuery.data ?? []).filter((call) => {
    const timestamp = Date.parse(call.startedAt ?? call.createdAt);
    return timestamp >= todayStart && timestamp < tomorrowStart;
  });
  const inboxLoading =
    quoteQuery.isLoading ||
    callbacksQuery.isLoading ||
    dossierQuery.isLoading ||
    appointmentQuery.isLoading ||
    orderQuery.isLoading;
  const inboxHasError =
    quoteQuery.isError ||
    callbacksQuery.isError ||
    dossierQuery.isError ||
    appointmentQuery.isError ||
    orderQuery.isError;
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
      note: "Solicitudes y seguimientos comerciales",
      icon: Clock3,
      href: "/admin/quotes",
      testId: "quotes",
      notification: true,
    },
    {
      label: "Llamadas por devolver",
      value: callbacksQuery.isLoading ? null : callbacksQuery.isError ? "—" : String(callbacksQuery.data?.length ?? 0),
      note: "Solicitudes de seguimiento telefónico",
      icon: PhoneCall,
      href: isFullAdmin ? "/admin/laura-calls" : "/admin/laura",
      testId: "callbacks",
      notification: true,
    },
    {
      label: "Visitas de hoy",
      value: appointmentQuery.isLoading ? null : appointmentQuery.isError ? "—" : String(appointmentsToday.length),
      note: "Citas confirmadas para hoy",
      icon: CalendarDays,
      href: "/admin/appointments",
      testId: "appointments",
      notification: false,
    },
    {
      label: "Seguimientos vencidos",
      value: quoteQuery.isLoading || dossierQuery.isLoading ? null : quoteQuery.isError || dossierQuery.isError ? "—" : String(overdueFollowUps),
      note: "Cotizaciones y expedientes atrasados",
      icon: CircleAlert,
      href: "/admin/quotes",
      testId: "overdue",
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
  ];

  return (
    <div className="admin-dashboard space-y-6 sm:space-y-8" data-testid="dashboard-operations">
      <header className="flex items-start justify-between gap-3 border-b border-border pb-4 sm:gap-4 sm:pb-5 md:items-end">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-primary">Centro de operaciones · Clearwater</p>
          <h1 className="mt-1 font-display text-4xl font-normal leading-none tracking-tight md:text-5xl">Lo que toca hoy</h1>
          <p className="mt-2 hidden max-w-xl text-sm leading-6 text-muted-foreground sm:block">
            Prioridades, agenda y avances para mantener cada trabajo en movimiento.
          </p>
        </div>
        <div className="hidden items-center gap-2 text-xs uppercase leading-5 tracking-wider text-muted-foreground sm:flex md:text-right">
          <span className="h-2 w-2 shrink-0 rounded-full bg-primary" aria-hidden="true" />
          <span><strong className="text-foreground">Iron Transformation</strong><br />Taller · Florida</span>
        </div>
      </header>

      <section className="space-y-3" aria-labelledby="dashboard-indicators-heading" data-testid="dashboard-daily-indicators">
        <div className="flex items-end justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-primary">Prioridad del día</p>
            <h2 id="dashboard-indicators-heading" className="mt-1 text-xl font-semibold">Pendientes de hoy</h2>
          </div>
          <span className="text-xs text-muted-foreground" data-testid="text-dashboard-today-date">{formatDate(new Date().toISOString())}</span>
        </div>
        <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-5">
          {metrics.map((metric) => {
            const Icon = metric.icon;
            const hasAttention = metric.notification && metric.value !== null && Number(metric.value) > 0;
            return (
              <Link
                key={metric.testId}
                href={metric.href}
                className="flex min-h-24 items-center justify-between gap-3 border border-border bg-card p-3 transition-colors hover:border-primary sm:p-4"
                data-testid={`card-dashboard-stat-${metric.testId}`}
              >
                <span className="min-w-0">
                  <span className="flex items-center gap-2 text-xs font-bold uppercase leading-4 tracking-wider text-muted-foreground">
                    <Icon className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                    {metric.label}
                  </span>
                  <span className="mt-2 block text-xs leading-4 text-muted-foreground">{metric.note}</span>
                </span>
                <span
                  className={`shrink-0 font-mono text-2xl font-bold tabular-nums ${hasAttention ? "text-primary" : "text-foreground"}`}
                  role="status"
                  aria-label={`${metric.value ?? "Cargando"} ${metric.label.toLocaleLowerCase()}`}
                  data-testid={`value-dashboard-${metric.testId}`}
                >
                  {metric.value ?? "…"}
                </span>
              </Link>
            );
          })}
        </div>
      </section>

      <div className="grid items-start gap-5 xl:grid-cols-3">
        <section className="min-w-0 border border-border bg-card xl:col-span-2" aria-labelledby="dashboard-inbox-heading" data-testid="dashboard-action-inbox">
          <header className="flex flex-wrap items-start justify-between gap-3 border-b border-border p-4 sm:items-end sm:p-5">
            <div>
              <p className="text-xs font-bold uppercase tracking-widest text-primary">Siguiente acción</p>
              <h2 id="dashboard-inbox-heading" className="mt-1 text-xl font-semibold">Tu bandeja de hoy</h2>
              <p className="mt-1 text-xs leading-5 text-muted-foreground">Leads, llamadas, visitas y trabajo activo ordenados por fecha registrada.</p>
            </div>
            <Badge variant="outline" className="font-mono tabular-nums" data-testid="count-dashboard-inbox">
              {filteredInboxItems.length} elementos
            </Badge>
          </header>
          <div className="flex gap-1 overflow-x-auto border-b border-border p-3" role="group" aria-label="Filtrar bandeja de trabajo" data-testid="dashboard-inbox-filters">
            {[
              { value: "all" as const, label: "Todo", count: inboxItems.length },
              { value: "quote" as const, label: "Cotizaciones", count: inboxItems.filter((item) => item.kind === "quote").length },
              { value: "call" as const, label: "Llamadas", count: inboxItems.filter((item) => item.kind === "call").length },
              { value: "appointment" as const, label: "Visitas", count: inboxItems.filter((item) => item.kind === "appointment").length },
              { value: "dossier" as const, label: "Expedientes", count: inboxItems.filter((item) => item.kind === "dossier").length },
              { value: "order" as const, label: "Órdenes", count: inboxItems.filter((item) => item.kind === "order").length },
            ].map((tab) => (
              <Button
                key={tab.value}
                type="button"
                size="sm"
                variant={inboxFilter === tab.value ? "secondary" : "ghost"}
                onClick={() => setInboxFilter(tab.value)}
                aria-pressed={inboxFilter === tab.value}
                data-testid={`button-dashboard-inbox-filter-${tab.value}`}
              >
                {tab.label}<span className="ml-1 font-mono text-muted-foreground">{tab.count}</span>
              </Button>
            ))}
          </div>
          {inboxLoading && inboxItems.length === 0 && (
            <div className="space-y-3 p-4" data-testid="state-dashboard-inbox-loading">
              {[1, 2, 3, 4].map((item) => <Skeleton key={item} className="h-16 w-full" />)}
            </div>
          )}
          {visibleInboxItems.length > 0 && (
            <div data-testid="list-dashboard-inbox">
              {visibleInboxItems.map((item) => <InboxRow key={item.id} item={item} />)}
              {filteredInboxItems.length > visibleInboxItems.length && (
                <p className="border-t border-border px-4 py-3 text-xs text-muted-foreground" data-testid="text-dashboard-inbox-truncated">
                  Mostrando los 10 primeros. Abre la bandeja del área para consultar todos los registros.
                </p>
              )}
            </div>
          )}
          {!inboxLoading && visibleInboxItems.length === 0 && !inboxHasError && (
            <EmptyState
              title={inboxFilter === "all" ? "No hay pendientes en la bandeja" : "No hay elementos en este filtro"}
              description={inboxFilter === "all" ? "Las cotizaciones, llamadas, visitas y movimientos activos aparecerán aquí cuando existan." : "Prueba otra categoría o abre la sección correspondiente."}
              testId="state-dashboard-inbox-empty"
            />
          )}
          {quoteQuery.isError && <ErrorState message="No se pudieron cargar las cotizaciones." onRetry={() => void quoteQuery.refetch()} testId="state-dashboard-quotes-error" />}
          {callbacksQuery.isError && <ErrorState message="No se pudieron cargar las llamadas para devolver." onRetry={() => void callbacksQuery.refetch()} testId="state-dashboard-callbacks-error" />}
          {appointmentQuery.isError && <ErrorState message="No se pudo cargar la agenda de visitas." onRetry={() => void appointmentQuery.refetch()} testId="state-dashboard-appointments-error" />}
          {dossierQuery.isError && <ErrorState message="No se pudieron cargar los expedientes." onRetry={() => void dossierQuery.refetch()} testId="state-dashboard-dossiers-error" />}
          {orderQuery.isError && <ErrorState message="No se pudieron cargar las órdenes." onRetry={() => void orderQuery.refetch()} testId="state-dashboard-orders-error" />}
          <footer className="flex flex-wrap gap-x-5 gap-y-2 border-t border-border px-4 py-3 text-xs font-bold uppercase tracking-wide text-primary sm:px-5">
            <Link href="/admin/quotes" data-testid="link-dashboard-inbox-quotes">Cotizaciones</Link>
            <Link href={isFullAdmin ? "/admin/laura-calls" : "/admin/laura"} data-testid="link-dashboard-inbox-calls">Llamadas</Link>
            <Link href="/admin/appointments" data-testid="link-dashboard-inbox-appointments">Visitas</Link>
            <Link href="/admin/projects" data-testid="link-dashboard-inbox-projects">Expedientes</Link>
            <Link href="/admin/orders" data-testid="link-dashboard-inbox-orders">Órdenes</Link>
          </footer>
        </section>

        <aside className="space-y-5">
          <section className="border border-border bg-card" aria-labelledby="dashboard-agenda-heading" data-testid="dashboard-agenda">
            <div className="flex items-center justify-between gap-3 border-b border-border p-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-widest text-primary">Agenda</p>
                <h2 id="dashboard-agenda-heading" className="mt-1 text-lg font-semibold">Próximas visitas</h2>
              </div>
              <Link href="/admin/appointments" className="text-xs font-bold uppercase tracking-wide text-primary" data-testid="link-dashboard-agenda-all">Abrir agenda</Link>
            </div>
            {appointmentQuery.isLoading ? (
              <div className="space-y-3 p-4" data-testid="state-dashboard-agenda-loading">
                {[1, 2].map((item) => <Skeleton key={item} className="h-16 w-full" />)}
              </div>
            ) : appointmentQuery.isError ? (
              <ErrorState message="No se pudo cargar la agenda." onRetry={() => void appointmentQuery.refetch()} testId="state-dashboard-agenda-error" />
            ) : visibleAppointments.length === 0 ? (
              <EmptyState title="Sin visitas confirmadas" description="Las próximas citas reservadas aparecerán aquí." testId="state-dashboard-agenda-empty" />
            ) : (
              <div data-testid="list-dashboard-agenda">
                {visibleAppointments.map((appointment) => <AppointmentRow key={appointment.id} appointment={appointment} />)}
              </div>
            )}
          </section>

          <section className="border border-border bg-card p-4" aria-label="Resumen de analítica" data-testid="dashboard-analytics-summary">
            <SectionHeading eyebrow="Señales de desempeño" title="Actividad" href="/admin/analytics" action="Abrir analítica" />
            <div className="grid grid-cols-2 gap-2">
              <article className="flex min-h-24 flex-col justify-between border border-border bg-background p-3" data-testid="card-dashboard-activity-submissions">
                <span className="text-xs font-semibold text-muted-foreground">Cotizaciones enviadas</span>
                <span className="font-mono text-2xl font-bold tabular-nums" data-testid="text-dashboard-quote-submissions">
                  {analyticsQuery.isLoading ? "…" : analyticsQuery.isError ? "—" : quoteSubmissions}
                </span>
                <span className="text-xs text-muted-foreground">{analyticsQuery.isError ? "Señal no disponible." : "En el periodo seleccionado."}</span>
              </article>
              <article className="flex min-h-24 flex-col justify-between border border-border bg-background p-3" data-testid="card-dashboard-activity-conversion">
                <span className="text-xs font-semibold text-muted-foreground">Conversión de sesión</span>
                <span className="font-mono text-2xl font-bold tabular-nums" data-testid="text-dashboard-funnel-conversion">
                  {quoteFunnelLoading ? "…" : quoteFunnelError ? "—" : conversion}
                </span>
                <span className="text-xs text-muted-foreground">{quoteFunnelError ? "Conversión no disponible." : "De inicio a envío."}</span>
                {quoteFunnelError && (
                  <Button type="button" variant="outline" size="sm" className="mt-2" onClick={() => setFunnelAttempt((attempt) => attempt + 1)} data-testid="button-retry-dashboard-funnel">
                    Reintentar
                  </Button>
                )}
              </article>
              <article className="col-span-2 flex items-center justify-between gap-3 border border-border bg-background p-3" data-testid="card-dashboard-calls-today">
                <span className="flex items-center gap-2 text-xs font-semibold text-muted-foreground">
                  <PhoneCall className="h-4 w-4 text-primary" aria-hidden="true" />Llamadas registradas hoy
                </span>
                <span className="font-mono text-lg font-bold tabular-nums" data-testid="text-dashboard-calls-today">
                  {voiceCallsQuery.isLoading ? "…" : voiceCallsQuery.isError ? "—" : todayCalls.length}
                </span>
              </article>
            </div>
          </section>

          <section className="border border-border bg-card p-4" aria-labelledby="dashboard-shortcuts-heading">
            <p className="text-xs font-bold uppercase tracking-widest text-primary">Accesos directos</p>
            <h2 id="dashboard-shortcuts-heading" className="mt-1 text-lg font-semibold">Clientes y operación</h2>
            <div className="mt-3 grid gap-2">
              <Link href="/admin/customers" className="flex items-center justify-between gap-3 border border-border bg-background p-3 text-sm hover:border-primary" data-testid="link-dashboard-customers">
                <span className="flex items-center gap-2"><Users className="h-4 w-4 text-primary" aria-hidden="true" />Clientes</span>
                <span className="font-mono text-xs text-muted-foreground" data-testid="text-dashboard-customer-count">
                  {statsQuery.isLoading ? "…" : statsQuery.isError ? "—" : statsQuery.data?.totalCustomers ?? 0}
                </span>
              </Link>
              <Link href="/admin/orders" className="flex items-center justify-between gap-3 border border-border bg-background p-3 text-sm hover:border-primary" data-testid="link-dashboard-orders">
                <span className="flex items-center gap-2"><Package className="h-4 w-4 text-primary" aria-hidden="true" />Órdenes por atender</span>
                <span className="font-mono text-xs text-muted-foreground" data-testid="text-dashboard-active-orders">
                  {orderQuery.isLoading ? "…" : orderQuery.isError ? "—" : activeOrders.length}
                </span>
              </Link>
            </div>
          </section>
        </aside>
      </div>

      <PendingQuotesAlert embedded />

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

      <section className="space-y-3 border border-border bg-card/50" aria-labelledby="dashboard-recent-quotes-heading" data-testid="dashboard-recent-quotes">
        <div className="flex flex-col gap-3 border-b border-border p-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-primary">Entrada comercial</p>
            <h2 id="dashboard-recent-quotes-heading" className="mt-1 text-lg font-semibold">Cotizaciones recientes</h2>
          </div>
          <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
            <label className="text-xs font-semibold text-muted-foreground">Desde
              <Input type="date" value={quoteFromDate} onChange={(event) => setQuoteFromDate(event.target.value)} className="mt-1 bg-background" data-testid="input-dashboard-quotes-from-date" />
            </label>
            <label className="text-xs font-semibold text-muted-foreground">Hasta
              <Input type="date" value={quoteToDate} onChange={(event) => setQuoteToDate(event.target.value)} className="mt-1 bg-background" data-testid="input-dashboard-quotes-to-date" />
            </label>
            <div className="text-xs font-semibold text-muted-foreground">
              <span id="dashboard-quotes-status-label">Estado</span>
              <Select value={quoteStatusFilter} onValueChange={setQuoteStatusFilter}>
                <SelectTrigger aria-labelledby="dashboard-quotes-status-label" className="mt-1 bg-background" data-testid="select-dashboard-quotes-status">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todos los estados</SelectItem>
                  {[...new Set((quoteQuery.data ?? []).map((quote) => quote.status))].sort().map((status) => <SelectItem key={status} value={status}>{label(status)}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="text-xs font-semibold text-muted-foreground">
              <span id="dashboard-quotes-source-label">Origen</span>
              <Select value={quoteSourceFilter} onValueChange={setQuoteSourceFilter}>
                <SelectTrigger aria-labelledby="dashboard-quotes-source-label" className="mt-1 bg-background" data-testid="select-dashboard-quotes-source">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todos los orígenes</SelectItem>
                  {recentQuoteSources.map((source) => <SelectItem key={source} value={source}>{sourceLabel(source)}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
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

      {isFullAdmin && <div id="dashboard-call-queue"><LauraVoiceCallsPanel /></div>}

      <GoogleAdsLeadsPanel />

      {statsQuery.isError && (
        <div className="flex flex-wrap items-center gap-3 text-xs text-destructive" data-testid="state-dashboard-stats-error">
          <span>No se pudieron cargar todas las estadísticas; las colas muestran los datos disponibles.</span>
          <Button type="button" variant="outline" size="sm" onClick={() => void statsQuery.refetch()} data-testid="button-retry-dashboard-stats">
            Reintentar resumen
          </Button>
        </div>
      )}
    </div>
  );
}
