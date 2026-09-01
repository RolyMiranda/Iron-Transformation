import { useGetAnalyticsSummary, useGetLiveAnalytics } from "@workspace/api-client-react";
import { useAdminAccess } from "@/context/AdminAccessContext";
import { Activity, BarChart3, Eye, FileText, MapPin, MessageCircle, MessageSquare, Phone, RefreshCw, Send, Users, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";

const METRICS = [
  { key: "quote_submitted", label: "Cotizaciones enviadas", icon: Send, color: "text-green-600" },
  { key: "quote_started", label: "Cotizaciones iniciadas", icon: FileText, color: "text-primary" },
  { key: "phone_click", label: "Clics en el teléfono", icon: Phone, color: "text-blue-600" },
  { key: "sms_click", label: "Clics en SMS", icon: MessageSquare, color: "text-cyan-700" },
  { key: "whatsapp_click", label: "Clics en WhatsApp", icon: MessageCircle, color: "text-emerald-600" },
  { key: "portfolio_view", label: "Vistas del portafolio", icon: Eye, color: "text-violet-600" },
  { key: "page_view", label: "Vistas de página", icon: BarChart3, color: "text-muted-foreground" },
] as const;

const LOCATION_LABELS: Record<string, string> = {
  unknown: "Ubicación no disponible",
  outside_florida: "Fuera de Florida",
  florida_other: "Otras zonas de Florida",
};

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
  const liveQuery = useGetLiveAnalytics({
    query: {
      queryKey: ["analytics-live"],
      enabled: isMasterAdmin,
      refetchInterval: 15_000,
      staleTime: 0,
    },
  });
  const summary = (data ?? {}) as Record<string, unknown>;
  const live = liveQuery.data;
  const previousActiveVisitors = useRef<number | null>(null);
  const noticeCooldownUntil = useRef(0);
  const [presenceNotice, setPresenceNotice] = useState("");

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
          onClick={() => void liveQuery.refetch()}
          disabled={liveQuery.isFetching}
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

      {isError ? (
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

      <div className="border border-border bg-card p-6">
        <h2 className="mb-4 text-sm font-bold uppercase tracking-widest">Conversión de cotizaciones</h2>
        <p className="text-sm text-muted-foreground">
          {Number(summary.quote_started ?? 0) > 0
            ? `${Math.round((Number(summary.quote_submitted ?? 0) / Number(summary.quote_started)) * 100)}% de las cotizaciones iniciadas se enviaron.`
            : "Cuando los visitantes empiecen el formulario de cotización, aquí aparecerá la tasa de conversión."}
        </p>
      </div>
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