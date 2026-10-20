import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowRight,
  BarChart3,
  CheckCircle2,
  CircleAlert,
  Clock3,
  FileText,
  Hammer,
  RefreshCw,
  TrendingUp,
  Users,
} from "lucide-react";
import { Badge } from "@workspace/iron-transformation-design-system/components/ui/badge";
import { Button } from "@workspace/iron-transformation-design-system/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@workspace/iron-transformation-design-system/components/ui/card";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@workspace/iron-transformation-design-system/components/ui/empty";
import { Skeleton } from "@workspace/iron-transformation-design-system/components/ui/skeleton";
import { adminApiUrl } from "@/lib/admin-api";

type AdminStats = {
  pendingQuotes: number;
  activeProjects: number;
  totalCustomers: number;
  chatLeads: number;
  completedProjects: number;
};

type AnalyticsSummary = {
  [eventName: string]: number | string | undefined;
  quote_started?: number;
  quote_submitted?: number;
  phone_click?: number;
  whatsapp_click?: number;
  portfolio_view?: number;
};

type QuoteFunnel = {
  journey: {
    clicked: { events: number; sessions: number };
    loaded: { events: number; sessions: number };
    responded: { events: number; sessions: number };
    submitted: { events: number; sessions: number };
  };
  sessions: {
    started: number;
    submitted: number;
    conversionRatePercent: number | null;
  };
  steps: {
    events: number;
    sessions: number;
  };
  sends: {
    events: number;
    sessions: number;
  };
  sampleSize: {
    consentedSessions: number;
    startedSessions: number;
    eventsWithoutSession: number;
    consentedOnly: true;
    caveat: string;
  };
};

type Quote = {
  id: number;
  customerName: string;
  city?: string | null;
  projectType: string;
  status: string;
  pageSource?: string | null;
  createdAt: string;
};

type OperationsDashboardProps = {
  onNavigate: (destination: string) => void;
  onSessionExpired: () => void;
};

type DashboardData = {
  stats: AdminStats;
  analytics: AnalyticsSummary;
  funnel: QuoteFunnel;
  quotes: Quote[];
};

const pendingStatuses = new Set(["pending", "chat-lead"]);

async function fetchAdminJson<T>(path: string): Promise<T> {
  const response = await fetch(adminApiUrl(path), {
    credentials: "include",
    cache: "no-store",
  });
  if (response.status === 401) throw new Error("SESSION_EXPIRED");
  if (!response.ok) throw new Error(`No se pudo cargar ${path}`);
  return (await response.json()) as T;
}

function quoteAgeHours(createdAt: string) {
  const timestamp = new Date(createdAt).getTime();
  if (!Number.isFinite(timestamp)) return 0;
  return Math.max(0, Math.floor((Date.now() - timestamp) / (1000 * 60 * 60)));
}

function formatQuoteAge(createdAt: string) {
  const hours = quoteAgeHours(createdAt);
  if (hours < 1) return "Hace menos de 1 h";
  if (hours < 24) return `Hace ${hours} h`;
  const days = Math.floor(hours / 24);
  return `Hace ${days} día${days === 1 ? "" : "s"}`;
}

function sourceLabel(source?: string | null) {
  if (source === "sofia-chat") return "Laura IA";
  if (source === "home-studio") return "Home";
  if (source === "mobile-fixed-bar") return "Barra móvil";
  return source ? source.replace(/[-_]/g, " ") : "Formulario";
}

function MetricCard({
  label,
  value,
  detail,
  icon: Icon,
}: {
  label: string;
  value: string;
  detail: string;
  icon: typeof FileText;
}) {
  return (
    <Card className="min-w-0 border-border bg-background shadow-none">
      <CardContent className="p-3">
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs font-medium text-muted-foreground">{label}</p>
          <Icon className="h-4 w-4 shrink-0 text-primary" strokeWidth={1.7} aria-hidden="true" />
        </div>
        <div className="mt-2 flex items-baseline justify-between gap-2">
          <p className="font-mono text-xl font-bold tracking-tight text-card-foreground" data-testid={`metric-${label.toLowerCase().replaceAll(" ", "-")}`}>{value}</p>
          <p className="hidden text-xs text-muted-foreground xl:block">{detail}</p>
        </div>
        <p className="mt-1 text-xs leading-5 text-muted-foreground xl:hidden">{detail}</p>
      </CardContent>
    </Card>
  );
}

function LoadingBlock() {
  return (
    <div className="space-y-3" data-testid="dashboard-loading" aria-label="Cargando cotizaciones">
      {[0, 1, 2].map((item) => (
        <div key={item} className="flex items-center gap-3 rounded-xl border border-border p-3">
          <Skeleton className="h-9 w-9 rounded-full" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-4 w-2/5" />
            <Skeleton className="h-3 w-3/5" />
          </div>
          <Skeleton className="h-3 w-16" />
        </div>
      ))}
    </div>
  );
}

export default function OperationsDashboard({ onNavigate, onSessionExpired }: OperationsDashboardProps) {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const loadDashboard = useCallback(
    async (background = false) => {
      if (background) setRefreshing(true);
      else setLoading(true);
      setError("");

      try {
        const [stats, analytics, funnel, quotes] = await Promise.all([
          fetchAdminJson<AdminStats>("/admin/stats"),
          fetchAdminJson<AnalyticsSummary>("/analytics/summary"),
          fetchAdminJson<QuoteFunnel>("/analytics/quote-funnel"),
          fetchAdminJson<Quote[]>("/quotes"),
        ]);
        setData({ stats, analytics, funnel, quotes });
      } catch (loadError) {
        if (loadError instanceof Error && loadError.message === "SESSION_EXPIRED") {
          onSessionExpired();
          return;
        }
        setError("No pudimos actualizar el centro de control. Intenta nuevamente.");
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [onSessionExpired],
  );

  useEffect(() => {
    void loadDashboard();
    const interval = window.setInterval(() => void loadDashboard(true), 60_000);
    return () => window.clearInterval(interval);
  }, [loadDashboard]);

  const priorityQuotes = useMemo(
    () =>
      (data?.quotes ?? [])
        .filter((quote) => pendingStatuses.has(quote.status))
        .sort((a, b) => {
          if (a.status === "chat-lead" && b.status !== "chat-lead") return -1;
          if (b.status === "chat-lead" && a.status !== "chat-lead") return 1;
          return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
        })
        .slice(0, 5),
    [data?.quotes],
  );

  const pendingCount = (data?.quotes ?? []).filter((quote) => pendingStatuses.has(quote.status)).length;
  const conversion =
    data?.funnel.sessions.conversionRatePercent === null ||
    data?.funnel.sessions.conversionRatePercent === undefined
      ? "—"
      : `${data.funnel.sessions.conversionRatePercent}%`;
  const oldestQuote = [...(data?.quotes ?? [])]
    .filter((quote) => pendingStatuses.has(quote.status))
    .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime())[0];

  const acquisitionMetrics = [
    ["Teléfono", data?.analytics.phone_click ?? 0],
    ["WhatsApp", data?.analytics.whatsapp_click ?? 0],
    ["Portafolio", data?.analytics.portfolio_view ?? 0],
    ["Sesiones con inicio", data?.funnel.sessions.started ?? 0],
    ["Pasos (eventos)", data?.funnel.steps.events ?? 0],
    ["Envíos (eventos)", data?.funnel.sends.events ?? 0],
  ] as const;
  const quoteJourneyMetrics = [
    ["Clic en cotizar", data?.funnel.journey.clicked.sessions ?? 0],
    ["Formulario cargado", data?.funnel.journey.loaded.sessions ?? 0],
    ["Primera respuesta", data?.funnel.journey.responded.sessions ?? 0],
    ["Envío correcto", data?.funnel.journey.submitted.sessions ?? 0],
  ] as const;

  return (
    <div className="space-y-4" data-testid="operations-dashboard">
      <Card className="overflow-hidden border-border bg-card shadow-none">
        <CardContent className="p-4 sm:p-5">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div className="min-w-0">
              <Badge variant="outline" className="rounded-full border-primary/50 text-primary">Resumen comercial</Badge>
              <h2 className="mt-2 text-lg font-semibold tracking-tight text-card-foreground sm:text-xl">
                Tu operación, de un vistazo.
              </h2>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void loadDashboard(true)}
              disabled={refreshing || loading}
              className="shrink-0 rounded-full border-primary/50 text-primary"
              data-testid="button-refresh-dashboard"
              aria-label={refreshing ? "Actualizando dashboard" : "Actualizar dashboard"}
            >
              <RefreshCw className={refreshing ? "animate-spin" : ""} aria-hidden="true" />
              Actualizar
            </Button>
          </div>
          <div className="mt-4 flex flex-col gap-2 border-t border-border pt-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2 text-sm" role="status" aria-live="polite">
              <CircleAlert className="h-4 w-4 shrink-0 text-primary" strokeWidth={1.7} aria-hidden="true" />
              <span>{loading ? "Revisando oportunidades..." : pendingCount > 0 ? `${pendingCount} oportunidad${pendingCount === 1 ? "" : "es"} necesitan atención` : "No hay oportunidades pendientes"}</span>
            </div>
            <Button
              type="button"
              variant="link"
              size="sm"
              onClick={() => onNavigate("Cotizaciones")}
              className="self-start rounded-full px-3 sm:self-auto"
              data-testid="button-dashboard-quotes"
            >
              Abrir cotizaciones <ArrowRight aria-hidden="true" />
            </Button>
          </div>
        </CardContent>
      </Card>

      {error && (
        <div className="flex flex-col gap-3 rounded-md border border-destructive/50 bg-destructive/10 px-4 py-3 text-sm text-destructive-foreground sm:flex-row sm:items-center sm:justify-between" role="alert" data-testid="dashboard-error">
          <span>{error}</span>
          <Button type="button" variant="outline" size="sm" onClick={() => void loadDashboard()} className="self-start sm:self-auto" data-testid="button-retry-dashboard">
            Reintentar
          </Button>
        </div>
      )}

      <section className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-6" aria-label="Resumen comercial">
        <MetricCard label="Cotizaciones pendientes" value={loading ? "—" : String(data?.stats.pendingQuotes ?? 0)} detail="Solicitudes esperando respuesta" icon={FileText} />
        <MetricCard label="Leads de Laura" value={loading ? "—" : String(data?.stats.chatLeads ?? 0)} detail="Conversaciones listas para seguir" icon={Users} />
        <MetricCard label="Proyectos activos" value={loading ? "—" : String(data?.stats.activeProjects ?? 0)} detail="Trabajos antes de instalación" icon={Hammer} />
        <MetricCard label="Clientes" value={loading ? "—" : String(data?.stats.totalCustomers ?? 0)} detail="Contactos registrados" icon={Users} />
        <MetricCard label="Proyectos completados" value={loading ? "—" : String(data?.stats.completedProjects ?? 0)} detail="Trabajos finalizados" icon={CheckCircle2} />
        <MetricCard label="Conversión de sesión" value={loading ? "—" : conversion} detail="Cohorte consentida · inicio → envío" icon={TrendingUp} />
      </section>

      <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
        <Card className="min-w-0 border-border bg-card shadow-none">
          <CardHeader className="flex-row items-end justify-between gap-4 space-y-0 p-4 sm:p-5">
            <div>
              <Badge variant="outline" className="rounded-full border-primary/50 text-primary">Cotizaciones activas</Badge>
              <CardTitle className="mt-2 text-lg">Seguimiento prioritario</CardTitle>
            </div>
            <span className="shrink-0 font-mono text-xs text-muted-foreground">Hasta 5</span>
          </CardHeader>
          <CardContent className="px-4 pb-4 pt-0 sm:px-5 sm:pb-5">
            {loading ? (
              <LoadingBlock />
            ) : priorityQuotes.length === 0 ? (
              <Empty className="min-h-40 rounded-xl border border-dashed border-border p-6" data-testid="dashboard-empty-quotes">
                <EmptyHeader>
                  <EmptyMedia variant="icon"><CheckCircle2 className="text-chart-3" aria-hidden="true" /></EmptyMedia>
                  <EmptyTitle>La bandeja está al día.</EmptyTitle>
                  <EmptyDescription>No hay oportunidades que requieran seguimiento ahora.</EmptyDescription>
                </EmptyHeader>
              </Empty>
            ) : (
              <div className="relative space-y-2" aria-label="Cotizaciones pendientes ordenadas por prioridad">
                <div className="absolute bottom-4 left-4 top-4 w-px bg-border" aria-hidden="true" />
                {priorityQuotes.map((quote, index) => (
                  <div key={quote.id} className="relative flex items-stretch gap-3">
                    <div className="z-10 flex w-8 shrink-0 justify-center pt-4" aria-hidden="true">
                      <span className={`flex h-3 w-3 items-center justify-center rounded-full ring-4 ring-card ${quote.status === "chat-lead" ? "bg-chart-3" : "bg-primary"}`} />
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => onNavigate("Cotizaciones")}
                      className="group flex h-auto min-w-0 flex-1 items-start justify-start gap-3 whitespace-normal rounded-xl border-border bg-background p-3 text-left transition-colors hover:border-primary/60"
                      data-testid={`dashboard-quote-${quote.id}`}
                      aria-label={`Abrir cotizaciones, ${quote.customerName}, ${quote.projectType}, prioridad ${index + 1}`}
                    >
                      <span className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${quote.status === "chat-lead" ? "bg-chart-3/15 text-chart-3" : "bg-primary/15 text-primary"}`}>
                        {quote.status === "chat-lead" ? <Users className="h-4 w-4" aria-hidden="true" /> : <FileText className="h-4 w-4" aria-hidden="true" />}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-start justify-between gap-3">
                          <span className="truncate text-sm font-semibold text-foreground">{quote.customerName}</span>
                          <span className="shrink-0 font-mono text-xs text-primary">{formatQuoteAge(quote.createdAt)}</span>
                        </span>
                        <span className="mt-1 block truncate text-xs font-normal text-muted-foreground">
                          {quote.projectType}{quote.city ? ` · ${quote.city}` : ""} · {sourceLabel(quote.pageSource)}
                        </span>
                      </span>
                      <ArrowRight className="mt-2 h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-1 group-hover:text-primary" aria-hidden="true" />
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <div className="space-y-4">
          <Card className="border-border bg-card shadow-none">
            <CardHeader className="flex-row items-start justify-between gap-4 space-y-0 p-4 sm:p-5">
              <div>
                <Badge variant="outline" className="rounded-full border-primary/50 text-primary">Adquisición</Badge>
                <CardTitle className="mt-2 text-lg">Últimos 30 días</CardTitle>
              </div>
              <BarChart3 className="mt-1 h-5 w-5 text-primary" strokeWidth={1.7} aria-hidden="true" />
            </CardHeader>
            <CardContent className="px-4 pb-4 pt-0 sm:px-5 sm:pb-5">
              <div className="grid grid-cols-2 gap-2">
                {acquisitionMetrics.map(([label, value]) => (
                  <div key={label} className="rounded-xl border border-border bg-background p-3">
                    <p className="font-mono text-xs leading-4 text-muted-foreground">{label}</p>
                    <p className="mt-2 font-mono text-lg font-bold text-foreground">{loading ? "—" : String(value)}</p>
                  </div>
                ))}
              </div>
              <h3 className="mt-5 text-xs font-semibold text-card-foreground">Recorrido de cotización · sesiones</h3>
              <div className="mt-2 grid grid-cols-2 gap-2" data-testid="quote-conversion-journey">
                {quoteJourneyMetrics.map(([label, value]) => (
                  <div key={label} className="rounded-xl border border-border bg-background p-3">
                    <p className="font-mono text-xs leading-4 text-muted-foreground">{label}</p>
                    <p className="mt-2 font-mono text-lg font-bold text-foreground">{loading ? "—" : String(value)}</p>
                  </div>
                ))}
              </div>
              <p className="mt-2 text-xs text-muted-foreground">Solo incluye sesiones con consentimiento de analítica.</p>
              <div className="mt-4 space-y-2 text-xs leading-5 text-muted-foreground">
                <p>
                  {loading
                    ? "Calculando cohorte consentida…"
                    : `${data?.funnel.sessions.submitted ?? 0} sesiones con envío · ${data?.funnel.sends.sessions ?? 0} sesiones registraron envíos.`}
                </p>
                <p>Muestra de {data?.funnel.sampleSize.consentedSessions ?? 0} sesiones con consentimiento; no representa todos los visitantes ni leads.</p>
              </div>
              <Button
                type="button"
                variant="link"
                size="sm"
                onClick={() => onNavigate("Analítica")}
                className="mt-3 rounded-full px-3"
                data-testid="button-dashboard-analytics"
              >
                Ver analítica completa <ArrowRight aria-hidden="true" />
              </Button>
            </CardContent>
          </Card>

          <Card className="border-border bg-card shadow-none">
            <CardContent className="p-4 sm:p-5">
              <div className="flex items-center gap-2">
                <Clock3 className="h-4 w-4 text-primary" strokeWidth={1.7} aria-hidden="true" />
                <Badge variant="outline" className="rounded-full border-primary/50 text-primary">Ritmo sugerido</Badge>
              </div>
              <p className="mt-3 text-sm leading-6 text-card-foreground">
                {oldestQuote ? `Responde primero la solicitud más antigua (${formatQuoteAge(oldestQuote.createdAt)}).` : "Con la bandeja al día, dedica el próximo bloque a clientes y reseñas."}
              </p>
              <p className="mt-2 text-xs leading-5 text-muted-foreground">Una respuesta rápida mantiene vivo el impulso del primer contacto.</p>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
