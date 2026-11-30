import { useGetAnalyticsSummary, useGetCatalogDownloadStats, useGetLiveAnalytics } from "@workspace/api-client-react";
import { useAdminAccess } from "@/context/AdminAccessContext";
import { Activity, BarChart3, Eye, FileText, MapPin, MessageCircle, MessageSquare, Phone, RefreshCw, Send, Users, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import QuoteAbandonmentPanel, { type QuoteAbandonmentData } from "./QuoteAbandonmentPanel";
import LiveSessionReplayViewer from "./LiveSessionReplayViewer";

const METRICS = [
  { key: "quote_submitted", label: "Envíos (eventos)", icon: Send, color: "text-green-600" },
  { key: "quote_started", label: "Inicios (eventos)", icon: FileText, color: "text-primary" },
  { key: "phone_click", label: "Clics en el teléfono", icon: Phone, color: "text-blue-600" },
  { key: "whatsapp_click", label: "Clics en WhatsApp", icon: MessageCircle, color: "text-emerald-600" },
  { key: "portfolio_view", label: "Vistas del portafolio", icon: Eye, color: "text-violet-600" },
  { key: "page_view", label: "Vistas de página", icon: BarChart3, color: "text-muted-foreground" },
] as const;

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
  abandonment: QuoteAbandonmentData;
};

const BASE = import.meta.env.BASE_URL?.replace(/\/$/, "") || "";

async function fetchQuoteFunnel(): Promise<QuoteFunnel> {
  const response = await fetch(`${BASE}/api/analytics/quote-funnel`, {
    credentials: "include",
    cache: "no-store",
  });
  if (!response.ok) throw new Error("No se pudo cargar la cohorte de cotizaciones.");
  return (await response.json()) as QuoteFunnel;
}

const LOCATION_LABELS: Record<string, string> = {
  unknown: "Ubicación no disponible",
  outside_florida: "Fuera de Florida",
  florida_other: "Otras zonas de Florida",
};

const CATALOG_DOWNLOAD_LABELS = {
  "product-catalog": "Catálogo de productos 2026",
  "design-gallery": "Galería de diseño 2026",
} as const;

function formatDownloadTimestamp(value: string | null) {
  if (!value) return "Sin descargas registradas";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Fecha no disponible";
  return new Intl.DateTimeFormat("es-US", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

function formatDownloadSource(path: string | null) {
  if (!path) return "Página no identificada";
  if (path === "/") return "Inicio";
  if (path === "/catalog") return "Página Catálogo";
  return path;
}

function formatPagePath(path: string) {
  if (path === "/") return "Inicio";
  return path.replace(/\/+$/, "") || "Inicio";
}

function formatActivePages(pages: Array<{ label: string; count: number }>) {
  if (pages.length === 0) return "página no identificada";
  return pages.map((page) => `${formatPagePath(page.label)} (${page.count})`).join(", ");
}

function formatLocation(label: string) {
  return LOCATION_LABELS[label] ?? label;
}

function formatUpdatedAt(value?: string) {
  if (!value) return "Esperando datos";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Hace un momento";
  return new Intl.DateTimeFormat("es-US", {
    hour: "numeric",
    minute: "2-digit",
    second: "2-digit",
  }).format(date);
}

export default function AdminAnalytics() {
  const { isMasterAdmin } = useAdminAccess();
  const { data, isLoading, isError } = useGetAnalyticsSummary();
  const [funnel, setFunnel] = useState<QuoteFunnel | null>(null);
  const [funnelLoading, setFunnelLoading] = useState(true);
  const [funnelError, setFunnelError] = useState(false);
  const [funnelReloadKey, setFunnelReloadKey] = useState(0);
  const liveQuery = useGetLiveAnalytics({
    query: {
      queryKey: ["analytics-live"],
      enabled: isMasterAdmin,
      refetchInterval: 15_000,
      staleTime: 0,
    },
  });
  const catalogDownloadsQuery = useGetCatalogDownloadStats();
  const summary = (data ?? {}) as Record<string, unknown>;
  const live = liveQuery.data;
  const previousActiveVisitors = useRef<number | null>(null);
  const noticeCooldownUntil = useRef(0);
  const [presenceNotice, setPresenceNotice] = useState("");

  useEffect(() => {
    let active = true;
    setFunnelLoading(true);
    setFunnelError(false);
    void fetchQuoteFunnel()
      .then((nextFunnel) => {
        if (active) setFunnel(nextFunnel);
      })
      .catch(() => {
        if (active) setFunnelError(true);
      })
      .finally(() => {
        if (active) setFunnelLoading(false);
      });
    return () => {
      active = false;
    };
  }, [funnelReloadKey]);

  useEffect(() => {
    if (!live) return;
    const previous = previousActiveVisitors.current;
    const hasQuoteActivity = live.pages.some((page) => page.label === "/quote" && page.count > 0);
    const isNewActivity = previous === 0 && live.activeVisitors > 0;
    const shouldNotify = isNewActivity || (hasQuoteActivity && previous !== live.activeVisitors);

    if (shouldNotify && Date.now() >= noticeCooldownUntil.current) {
      setPresenceNotice(`Hay ${live.activeVisitors} visitante(s) activo(s) en el sitio. Páginas: ${formatActivePages(live.pages)}.`);
      noticeCooldownUntil.current = Date.now() + 10 * 60 * 1000;
    }
    previousActiveVisitors.current = live.activeVisitors;
  }, [live]);

  useEffect(() => {
    if (!presenceNotice) return;
    const timeout = window.setTimeout(() => setPresenceNotice(""), 8_000);
    return () => window.clearTimeout(timeout);
  }, [presenceNotice]);

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-3xl font-display font-bold uppercase tracking-tight">Analítica de conversiones</h1>
          <p className="text-muted-foreground">Acciones públicas y actividad en vivo del sitio.</p>
        </div>
        <button
          type="button"
          onClick={() => {
            void liveQuery.refetch();
            setFunnelReloadKey((current) => current + 1);
            void catalogDownloadsQuery.refetch();
          }}
          disabled={liveQuery.isFetching || funnelLoading || catalogDownloadsQuery.isFetching}
          className="inline-flex min-h-10 items-center justify-center gap-2 border border-border bg-card px-4 text-xs font-bold uppercase tracking-widest text-foreground transition-colors hover:border-primary hover:text-primary disabled:opacity-60"
          data-testid="button-refresh-live-analytics"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${liveQuery.isFetching ? "animate-spin" : ""}`} />
          Actualizar
        </button>
      </div>

      {isMasterAdmin && (
      <section className="border border-primary/45 bg-primary/[0.07] p-5 shadow-sm sm:p-6" aria-labelledby="live-visitors-heading">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <div className="flex h-12 w-12 items-center justify-center bg-primary text-primary-foreground">
              <Users className="h-6 w-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 id="live-visitors-heading" className="text-sm font-bold uppercase tracking-[0.18em]">Visitantes ahora</h2>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-600 px-2 py-1 text-[9px] font-bold uppercase tracking-widest text-white">
                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-white" />
                  En vivo
                </span>
              </div>
              <p className="mt-1 text-xs text-muted-foreground">
                Solo sesiones con consentimiento de analítica. Ubicación aproximada.
              </p>
            </div>
          </div>
          <div className="sm:text-right">
            <div className="text-5xl font-display font-bold leading-none text-primary" data-testid="text-live-active-visitors">
              {liveQuery.isLoading ? "—" : liveQuery.isError ? "!" : (live?.activeVisitors ?? 0)}
            </div>
            <p className="mt-2 text-[10px] uppercase tracking-widest text-muted-foreground">
              actualizado {formatUpdatedAt(live?.updatedAt)}
            </p>
          </div>
        </div>

        {presenceNotice && (
          <div className="mt-5 flex items-start justify-between gap-3 border border-emerald-600/40 bg-emerald-600/[0.09] px-4 py-3 text-sm text-emerald-900" role="status" data-testid="status-live-visitor-notice">
            <div className="flex items-center gap-2">
              <Activity className="h-4 w-4 shrink-0" />
              <span>{presenceNotice}</span>
            </div>
            <button type="button" onClick={() => setPresenceNotice("")} className="shrink-0 text-emerald-900/70 hover:text-emerald-950" aria-label="Cerrar aviso de visitantes">
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {liveQuery.isError ? (
          <div className="mt-5 border border-destructive/35 bg-destructive/[0.08] p-4 text-sm text-destructive" data-testid="state-live-analytics-error">
            No se pudo actualizar la actividad en vivo. Revisa tu sesión de administrador e inténtalo de nuevo.
          </div>
        ) : (
          <div className="mt-6 grid gap-5 lg:grid-cols-2">
            <LiveBreakdown
              title="Páginas activas"
              icon={Activity}
              emptyLabel="No hay visitantes activos en este momento."
              items={live?.pages ?? []}
              formatLabel={formatPagePath}
              testId="live-pages"
            />
            <LiveBreakdown
              title="Zonas aproximadas"
              icon={MapPin}
              emptyLabel="Todavía no hay ubicación disponible."
              items={live?.locations ?? []}
              formatLabel={formatLocation}
              testId="live-locations"
            />
          </div>
        )}
      </section>
      )}

      <LiveSessionReplayViewer />

      {isError || funnelError ? (
        <div className="border border-destructive/30 bg-destructive/10 p-6 text-destructive">
          La analítica solo está disponible para administradores autenticados.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {METRICS.map(({ key, label, icon: Icon, color }) => (
            <div key={key} className="border border-border bg-card p-6">
              <Icon className={`mb-5 h-5 w-5 ${color}`} />
              <div className={`text-4xl font-display font-bold ${color}`}>
                {isLoading ? "—" : Number(summary[key] ?? 0).toLocaleString()}
              </div>
              <div className="mt-2 text-xs uppercase tracking-widest text-muted-foreground">{label}</div>
            </div>
          ))}
        </div>
      )}

      <section className="border border-border bg-card p-5 sm:p-6" aria-labelledby="catalog-downloads-heading" data-testid="catalog-download-statistics">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h2 id="catalog-downloads-heading" className="text-sm font-bold uppercase tracking-widest">Descargas de catálogos</h2>
            <p className="mt-1 max-w-3xl text-xs leading-5 text-muted-foreground">
              Cuenta los clics en los enlaces de descarga de la página Catálogo y el pie del sitio.
              Solo registra visitas que aceptaron analítica; no guarda identidad ni confirma si el PDF se guardó en el dispositivo.
              El historial comienza con este cambio y no incluye clics anteriores.
            </p>
          </div>
          <span className="shrink-0 text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
            Últimos {catalogDownloadsQuery.data?.windowDays ?? 30} días + total
          </span>
        </div>

        {catalogDownloadsQuery.isLoading ? (
          <p className="mt-5 border border-border/80 bg-secondary/30 p-4 text-sm text-muted-foreground" role="status">
            Cargando estadísticas de descargas…
          </p>
        ) : catalogDownloadsQuery.isError ? (
          <p className="mt-5 border border-destructive/35 bg-destructive/[0.08] p-4 text-sm text-destructive" role="alert">
            No se pudieron cargar las estadísticas de descargas. Actualiza la página o vuelve a intentarlo.
          </p>
        ) : (
          <>
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              {(catalogDownloadsQuery.data?.catalogs ?? []).map((catalog) => (
                <article key={catalog.catalogId} className="border border-border/80 bg-secondary/30 p-4" data-testid={`catalog-download-${catalog.catalogId}`}>
                  <h3 className="text-xs font-bold uppercase tracking-widest text-foreground">
                    {CATALOG_DOWNLOAD_LABELS[catalog.catalogId]}
                  </h3>
                  <div className="mt-4 grid grid-cols-2 gap-4">
                    <div>
                      <p className="font-mono text-3xl font-bold text-primary" data-testid={`catalog-download-all-time-${catalog.catalogId}`}>
                        {catalog.downloadsAllTime.toLocaleString("es-US")}
                      </p>
                      <p className="mt-1 text-[10px] uppercase tracking-widest text-muted-foreground">Total</p>
                    </div>
                    <div>
                      <p className="font-mono text-3xl font-bold text-foreground" data-testid={`catalog-download-30d-${catalog.catalogId}`}>
                        {catalog.downloadsLast30Days.toLocaleString("es-US")}
                      </p>
                      <p className="mt-1 text-[10px] uppercase tracking-widest text-muted-foreground">Últimos 30 días</p>
                    </div>
                  </div>
                  <p className="mt-4 border-t border-border/80 pt-3 text-xs text-muted-foreground">
                    Último clic: <span className="font-medium text-foreground">{formatDownloadTimestamp(catalog.lastDownloadedAt)}</span>
                  </p>
                </article>
              ))}
            </div>

            <div className="mt-6 border-t border-border pt-5">
              <div className="mb-3 flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                <h3 className="text-xs font-bold uppercase tracking-widest">Actividad reciente</h3>
                <span className="text-[10px] uppercase tracking-widest text-muted-foreground">
                  Total combinado: {Number(catalogDownloadsQuery.data?.totalDownloads ?? 0).toLocaleString("es-US")}
                </span>
              </div>
              {(catalogDownloadsQuery.data?.recent ?? []).length === 0 ? (
                <p className="border border-border/80 bg-secondary/30 p-4 text-sm text-muted-foreground">
                  Todavía no hay clics de descarga registrados con consentimiento de analítica.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[520px] border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-border text-[10px] uppercase tracking-widest text-muted-foreground">
                        <th scope="col" className="py-2 pr-4 font-bold">Catálogo</th>
                        <th scope="col" className="py-2 pr-4 font-bold">Fecha y hora local</th>
                        <th scope="col" className="py-2 font-bold">Página</th>
                      </tr>
                    </thead>
                    <tbody>
                      {catalogDownloadsQuery.data?.recent.map((event, index) => (
                        <tr key={`${event.createdAt}-${event.catalogId}-${index}`} className="border-b border-border/70 last:border-0">
                          <td className="py-3 pr-4 font-medium text-foreground">{CATALOG_DOWNLOAD_LABELS[event.catalogId]}</td>
                          <td className="py-3 pr-4 text-muted-foreground">{formatDownloadTimestamp(event.createdAt)}</td>
                          <td className="py-3 text-muted-foreground">{formatDownloadSource(event.pagePath)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </>
        )}
      </section>

      <div className="border border-border bg-card p-6">
        <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-start">
          <div>
            <h2 className="text-sm font-bold uppercase tracking-widest">Cohorte de sesiones consentidas</h2>
            <p className="mt-1 text-xs text-muted-foreground">Últimos 30 días · inicio de sesión → envío posterior</p>
          </div>
          <p className="text-[10px] uppercase tracking-wider text-muted-foreground">No representa todos los visitantes ni leads</p>
        </div>
        <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <FunnelMetric
            label="Conversión"
            value={funnelLoading ? "—" : funnel?.sessions.conversionRatePercent === null || funnel?.sessions.conversionRatePercent === undefined ? "—" : `${funnel.sessions.conversionRatePercent}%`}
            detail="Sesiones con envío / sesiones con inicio"
            testId="text-quote-session-conversion"
          />
          <FunnelMetric
            label="Sesiones con inicio"
            value={funnelLoading ? "—" : String(funnel?.sessions.started ?? 0)}
            detail="Cohorte consentida deduplicada"
            testId="text-quote-started-sessions"
          />
          <FunnelMetric
            label="Sesiones con envío"
            value={funnelLoading ? "—" : String(funnel?.sessions.submitted ?? 0)}
            detail="Envío estrictamente posterior"
            testId="text-quote-submitted-sessions"
          />
          <FunnelMetric
            label="Pasos (eventos)"
            value={funnelLoading ? "—" : String(funnel?.steps.events ?? 0)}
            detail={`${funnel?.steps.sessions ?? 0} sesiones con pasos`}
            testId="text-quote-step-events"
          />
          <FunnelMetric
            label="Envíos (eventos)"
            value={funnelLoading ? "—" : String(funnel?.sends.events ?? 0)}
            detail={`${funnel?.sends.sessions ?? 0} sesiones con envíos`}
            testId="text-quote-send-events"
          />
        </div>
        <p className="mt-5 text-xs leading-5 text-muted-foreground">
          Muestra: {funnelLoading ? "—" : funnel?.sampleSize.consentedSessions ?? 0} sesiones con consentimiento de analítica. Los pasos y envíos son conteos de eventos; la conversión solo usa sesiones únicas con un inicio y un envío posterior.
        </p>
      </div>

      <QuoteAbandonmentPanel
        data={funnel?.abandonment ?? null}
        loading={funnelLoading}
        error={funnelError}
      />
    </div>
  );
}

function FunnelMetric({ label, value, detail, testId }: { label: string; value: string; detail: string; testId: string }) {
  return (
    <div className="border border-border/80 bg-secondary/30 p-4">
      <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">{label}</p>
      <p className="mt-3 text-2xl font-display font-bold text-foreground" data-testid={testId}>{value}</p>
      <p className="mt-1 text-[10px] leading-4 text-muted-foreground">{detail}</p>
    </div>
  );
}

function LiveBreakdown({
  title,
  icon: Icon,
  emptyLabel,
  items,
  formatLabel,
  testId,
}: {
  title: string;
  icon: typeof Activity;
  emptyLabel: string;
  items: Array<{ label: string; count: number }>;
  formatLabel: (label: string) => string;
  testId: string;
}) {
  const maxCount = Math.max(...items.map((item) => item.count), 1);

  return (
    <div className="border border-border bg-card p-5" data-testid={testId}>
      <div className="mb-4 flex items-center gap-2">
        <Icon className="h-4 w-4 text-primary" />
        <h3 className="text-xs font-bold uppercase tracking-[0.16em]">{title}</h3>
      </div>
      {items.length === 0 ? (
        <p className="py-5 text-sm text-muted-foreground">{emptyLabel}</p>
      ) : (
        <div className="space-y-4">
          {items.map((item) => (
            <div key={item.label}>
              <div className="mb-1.5 flex items-center justify-between gap-3 text-xs">
                <span className="min-w-0 truncate text-foreground" title={formatLabel(item.label)}>{formatLabel(item.label)}</span>
                <span className="shrink-0 font-bold text-primary">{item.count}</span>
              </div>
              <div className="h-2 overflow-hidden bg-secondary" aria-hidden="true">
                <div className="h-full bg-primary transition-[width] duration-500" style={{ width: `${Math.max((item.count / maxCount) * 100, 8)}%` }} />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}