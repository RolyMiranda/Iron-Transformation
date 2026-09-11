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
  accent = "text-[#c9a66b]",
}: {
  label: string;
  value: string;
  detail: string;
  icon: typeof FileText;
  accent?: string;
}) {
  return (
    <div className="border border-[#38342e] bg-[#242321] p-4">
      <div className="flex items-start justify-between gap-3">
        <p className="max-w-[150px] text-[9px] font-bold uppercase tracking-[0.15em] text-[#8a8070]">{label}</p>
        <Icon className={`h-4 w-4 ${accent}`} strokeWidth={1.6} />
      </div>
      <p className="mt-5 text-2xl font-medium tracking-[-0.04em] text-[#f4ede3]">{value}</p>
      <p className="mt-1 text-[10px] leading-4 text-[#716a5f]">{detail}</p>
    </div>
  );
}

function LoadingBlock() {
  return (
    <div className="space-y-3" data-testid="dashboard-loading">
      {[0, 1, 2].map((item) => (
        <div key={item} className="h-[68px] animate-pulse border border-[#38342e] bg-[#292722]" />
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
  const conversion = data?.funnel.sessions.conversionRatePercent === null || data?.funnel.sessions.conversionRatePercent === undefined
    ? "—"
    : `${data.funnel.sessions.conversionRatePercent}%`;
  const oldestQuote = [...(data?.quotes ?? [])]
    .filter((quote) => pendingStatuses.has(quote.status))
    .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime())[0];

  return (
    <div className="space-y-5" data-testid="operations-dashboard">
      <section className="border border-[#c9a66b]/45 bg-[#292722] p-5 sm:p-6">
        <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
          <div>
            <p className="text-[9px] font-bold uppercase tracking-[0.22em] text-[#c9a66b]">Centro de control diario</p>
            <h2 className="mt-2 max-w-xl text-2xl font-medium tracking-[-0.04em] text-[#f4ede3]">
              Tu siguiente movimiento, sin revisar todo el panel.
            </h2>
            <p className="mt-2 max-w-xl text-[12px] leading-5 text-[#8a8070]">
              Oportunidades pendientes primero; adquisición y actividad comercial en una sola vista.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void loadDashboard(true)}
            disabled={refreshing || loading}
            className="inline-flex shrink-0 items-center justify-center gap-2 border border-[#5d574e] px-3 py-2 text-[9px] font-bold uppercase tracking-[0.16em] text-[#c9a66b] transition-colors hover:border-[#c9a66b] disabled:cursor-wait disabled:opacity-50"
            data-testid="button-refresh-dashboard"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} strokeWidth={1.7} />
            Actualizar
          </button>
        </div>
        <div className="mt-5 flex flex-col gap-3 border-t border-[#38342e] pt-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2 text-[11px] text-[#f4ede3]">
            <CircleAlert className="h-4 w-4 text-[#c9a66b]" strokeWidth={1.6} />
            {loading ? "Revisando oportunidades..." : pendingCount > 0 ? `${pendingCount} oportunidad${pendingCount === 1 ? "" : "es"} necesitan atención` : "No hay oportunidades pendientes"}
          </div>
          <button
            type="button"
            onClick={() => onNavigate("Cotizaciones")}
            className="inline-flex items-center gap-1 text-[9px] font-bold uppercase tracking-[0.14em] text-[#c9a66b] hover:text-[#f4ede3]"
            data-testid="button-dashboard-quotes"
          >
            Abrir cotizaciones <ArrowRight className="h-3 w-3" />
          </button>
        </div>
      </section>

      {error && (
        <div className="flex flex-col gap-3 border border-[#b84b43]/60 bg-[#3a211f] px-4 py-3 text-[11px] leading-5 text-[#e18a82] sm:flex-row sm:items-center sm:justify-between" role="alert" data-testid="dashboard-error">
          <span>{error}</span>
          <button type="button" onClick={() => void loadDashboard()} className="self-start font-bold uppercase tracking-[0.12em] text-[#f1a49c] hover:text-[#f4ede3] sm:self-auto">
            Reintentar
          </button>
        </div>
      )}

      <section className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4" aria-label="Resumen comercial">
        <MetricCard label="Cotizaciones pendientes" value={loading ? "—" : String(data?.stats.pendingQuotes ?? 0)} detail="Solicitudes esperando respuesta" icon={FileText} />
        <MetricCard label="Leads de Laura" value={loading ? "—" : String(data?.stats.chatLeads ?? 0)} detail="Conversaciones listas para seguir" icon={Users} accent="text-[#8fba93]" />
        <MetricCard label="Proyectos activos" value={loading ? "—" : String(data?.stats.activeProjects ?? 0)} detail="Trabajos antes de instalación" icon={Hammer} accent="text-[#82a9bd]" />
        <MetricCard label="Conversión de sesión" value={loading ? "—" : conversion} detail="Cohorte consentida · inicio → envío" icon={TrendingUp} accent="text-[#c9a66b]" />
      </section>

      <div className="grid gap-5 lg:grid-cols-[1.35fr_0.95fr]">
        <section className="border border-[#38342e] bg-[#242321] p-5 sm:p-6">
          <div className="mb-5 flex items-end justify-between gap-4">
            <div>
              <p className="text-[9px] font-bold uppercase tracking-[0.2em] text-[#c9a66b]">No dejar para después</p>
              <h2 className="mt-1 text-lg font-medium tracking-[-0.03em] text-[#f4ede3]">Seguimiento prioritario</h2>
            </div>
            <span className="font-mono text-[9px] uppercase tracking-[0.12em] text-[#716a5f]">Máx. 5</span>
          </div>

          {loading ? (
            <LoadingBlock />
          ) : priorityQuotes.length === 0 ? (
            <div className="border border-dashed border-[#5d574e] px-5 py-9 text-center" data-testid="dashboard-empty-quotes">
              <CheckCircle2 className="mx-auto h-5 w-5 text-[#6d9a73]" strokeWidth={1.5} />
              <p className="mt-3 text-[12px] text-[#8a8070]">La bandeja está al día.</p>
            </div>
          ) : (
            <div className="space-y-2">
              {priorityQuotes.map((quote) => (
                <button
                  key={quote.id}
                  type="button"
                  onClick={() => onNavigate("Cotizaciones")}
                  className="group flex w-full items-start gap-3 border border-[#38342e] bg-[#1e1b18] p-3 text-left transition-colors hover:border-[#c9a66b]/60"
                  data-testid={`dashboard-quote-${quote.id}`}
                >
                  <span className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center ${quote.status === "chat-lead" ? "bg-[#29433a] text-[#8fba93]" : "bg-[#3a3021] text-[#c9a66b]"}`}>
                    {quote.status === "chat-lead" ? <Users className="h-3.5 w-3.5" strokeWidth={1.7} /> : <FileText className="h-3.5 w-3.5" strokeWidth={1.7} />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center justify-between gap-3">
                      <span className="truncate text-[12px] font-semibold text-[#f4ede3]">{quote.customerName}</span>
                      <span className="shrink-0 font-mono text-[9px] text-[#c9a66b]">{formatQuoteAge(quote.createdAt)}</span>
                    </span>
                    <span className="mt-1 block truncate text-[10px] text-[#8a8070]">
                      {quote.projectType}{quote.city ? ` · ${quote.city}` : ""} · {sourceLabel(quote.pageSource)}
                    </span>
                  </span>
                  <ArrowRight className="mt-2 h-3.5 w-3.5 shrink-0 text-[#5d574e] transition-transform group-hover:translate-x-1 group-hover:text-[#c9a66b]" strokeWidth={1.5} />
                </button>
              ))}
            </div>
          )}
        </section>

        <div className="space-y-5">
          <section className="border border-[#38342e] bg-[#242321] p-5 sm:p-6">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-[9px] font-bold uppercase tracking-[0.2em] text-[#c9a66b]">Señales de adquisición</p>
                <h2 className="mt-1 text-lg font-medium tracking-[-0.03em] text-[#f4ede3]">Últimos 30 días</h2>
              </div>
              <BarChart3 className="h-4 w-4 text-[#c9a66b]" strokeWidth={1.6} />
            </div>
            <div className="mt-5 grid grid-cols-2 gap-3">
              {[
                ["Teléfono", data?.analytics.phone_click ?? 0],
                ["WhatsApp", data?.analytics.whatsapp_click ?? 0],
                ["Portafolio", data?.analytics.portfolio_view ?? 0],
                ["Sesiones con inicio", data?.funnel.sessions.started ?? 0],
                ["Pasos (eventos)", data?.funnel.steps.events ?? 0],
                ["Envíos (eventos)", data?.funnel.sends.events ?? 0],
              ].map(([label, value]) => (
                <div key={String(label)} className="border border-[#38342e] px-3 py-3">
                  <p className="font-mono text-[9px] uppercase tracking-[0.1em] text-[#716a5f]">{label}</p>
                  <p className="mt-2 text-lg font-medium text-[#f4ede3]">{loading ? "—" : String(value)}</p>
                </div>
              ))}
            </div>
            <div className="mt-4 space-y-1 text-[10px] leading-4 text-[#716a5f]">
              <p>
                {loading
                  ? "Calculando cohorte consentida…"
                  : `${data?.funnel.sessions.submitted ?? 0} sesiones con envío · ${data?.funnel.sends.sessions ?? 0} sesiones registraron envíos.`}
              </p>
              <p>
                Muestra de {data?.funnel.sampleSize.consentedSessions ?? 0} sesiones con consentimiento; no representa todos los visitantes ni leads.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate("Analítica")}
              className="mt-5 inline-flex items-center gap-1 text-[9px] font-bold uppercase tracking-[0.14em] text-[#c9a66b] hover:text-[#f4ede3]"
              data-testid="button-dashboard-analytics"
            >
              Ver analítica completa <ArrowRight className="h-3 w-3" />
            </button>
          </section>

          <section className="border border-[#38342e] bg-[#242321] p-5 sm:p-6">
            <div className="flex items-center gap-2">
              <Clock3 className="h-4 w-4 text-[#c9a66b]" strokeWidth={1.6} />
              <p className="text-[9px] font-bold uppercase tracking-[0.2em] text-[#c9a66b]">Ritmo sugerido</p>
            </div>
            <p className="mt-3 text-[12px] leading-5 text-[#f4ede3]">
              {oldestQuote ? `Responde primero la solicitud más antigua (${formatQuoteAge(oldestQuote.createdAt)}).` : "Con la bandeja al día, dedica el próximo bloque a clientes y reseñas."}
            </p>
            <p className="mt-2 text-[10px] leading-4 text-[#716a5f]">Una respuesta rápida mantiene vivo el impulso del primer contacto.</p>
          </section>
        </div>
      </div>
    </div>
  );
}