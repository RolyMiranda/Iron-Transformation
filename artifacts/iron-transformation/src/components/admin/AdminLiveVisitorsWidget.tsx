import { useGetLiveAnalytics } from "@workspace/api-client-react";
import { Activity, MapPin, RefreshCw, Users, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link } from "wouter";

const LOCATION_LABELS: Record<string, string> = {
  unknown: "Ubicación no disponible",
  outside_florida: "Fuera de Florida",
  florida_other: "Otras zonas de Florida",
};

function formatLabel(label: string) {
  if (label === "/") return "Inicio";
  return LOCATION_LABELS[label] ?? (label.replace(/\/+$/, "") || "Inicio");
}

function formatActivePages(pages: Array<{ label: string; count: number }>) {
  if (pages.length === 0) return "página no identificada";
  return pages.map((page) => `${formatLabel(page.label)} (${page.count})`).join(", ");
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

export default function AdminLiveVisitorsWidget({ embedded = false }: { embedded?: boolean }) {
  const [isOpen, setIsOpen] = useState(false);
  const [notice, setNotice] = useState("");
  const previousActive = useRef<number | null>(null);
  const noticeCooldownUntil = useRef(0);
  const liveQuery = useGetLiveAnalytics({
    query: {
      queryKey: ["dashboard-live-analytics"],
      refetchInterval: 15_000,
      staleTime: 0,
    },
  });
  const live = liveQuery.data;

  useEffect(() => {
    if (!live) return;
    const wasEmpty = previousActive.current === 0;
    if (wasEmpty && live.activeVisitors > 0 && Date.now() >= noticeCooldownUntil.current) {
      setNotice(`Hay ${live.activeVisitors} visitante(s) activo(s) ahora. Páginas: ${formatActivePages(live.pages)}.`);
      noticeCooldownUntil.current = Date.now() + 10 * 60 * 1000;
    }
    previousActive.current = live.activeVisitors;
  }, [live]);

  useEffect(() => {
    if (!notice) return;
    const timeout = window.setTimeout(() => setNotice(""), 8_000);
    return () => window.clearTimeout(timeout);
  }, [notice]);

  const activeVisitors = liveQuery.isLoading ? "—" : liveQuery.isError ? "!" : String(live?.activeVisitors ?? 0);

  return (
    <div
      className={`${embedded ? "w-full" : "fixed bottom-[calc(5.25rem+env(safe-area-inset-bottom))] right-4 z-[45] w-[min(360px,calc(100vw-2rem))] sm:bottom-5 sm:right-6"}`}
      data-testid="admin-live-visitors-widget"
    >
      {!isOpen && notice && (
        <div className="mb-2 border border-emerald-600/40 bg-card px-3 py-2 text-xs text-emerald-900 shadow-lg" role="status" data-testid="status-dashboard-live-notice">
          {notice}
        </div>
      )}

      {isOpen ? (
        <section className="overflow-hidden border border-primary/45 bg-card shadow-[0_18px_50px_hsl(var(--foreground)/0.2)]" role="dialog" aria-labelledby="dashboard-live-visitors-title" data-testid="panel-dashboard-live-visitors">
          <div className="flex items-start justify-between border-b border-border bg-primary/[0.07] px-4 py-3">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center bg-primary text-primary-foreground">
                <Users className="h-4 w-4" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h2 id="dashboard-live-visitors-title" className="text-xs font-bold uppercase tracking-[0.16em]">Visitantes en vivo</h2>
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-600 px-1.5 py-0.5 text-[8px] font-bold uppercase tracking-widest text-white">
                    <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-white" />
                    En vivo
                  </span>
                </div>
                <p className="mt-1 text-[11px] text-muted-foreground">Solo sesiones con consentimiento</p>
              </div>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => void liveQuery.refetch()}
                disabled={liveQuery.isFetching}
                className="flex h-8 w-8 items-center justify-center text-muted-foreground hover:text-primary disabled:opacity-50"
                aria-label="Actualizar visitantes en vivo"
                data-testid="button-refresh-dashboard-live-visitors"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${liveQuery.isFetching ? "animate-spin" : ""}`} />
              </button>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="flex h-8 w-8 items-center justify-center text-muted-foreground hover:text-foreground"
                aria-label="Cerrar visitantes en vivo"
                data-testid="button-close-dashboard-live-visitors"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="border-b border-border px-4 py-4">
            <div className="flex items-end justify-between gap-3">
              <div>
                <p className="text-4xl font-display font-bold leading-none text-primary" data-testid="text-dashboard-live-active-visitors">{activeVisitors}</p>
                <p className="mt-2 text-[9px] font-bold uppercase tracking-[0.16em] text-muted-foreground">personas navegando ahora</p>
              </div>
              <p className="text-right text-[10px] text-muted-foreground">Actualizado<br />{formatUpdatedAt(live?.updatedAt)}</p>
            </div>
          </div>

          {liveQuery.isError ? (
            <div className="px-4 py-5 text-xs text-destructive" data-testid="state-dashboard-live-error">
              No se pudo cargar la actividad. Comprueba tu sesión.
            </div>
          ) : (
            <div className="grid gap-4 px-4 py-4 sm:grid-cols-2">
              <Breakdown title="Páginas" icon={Activity} items={live?.pages ?? []} />
              <Breakdown title="Zonas" icon={MapPin} items={live?.locations ?? []} />
            </div>
          )}

          <div className="flex items-center justify-between border-t border-border px-4 py-3">
            <span className="text-[10px] text-muted-foreground">La sesión expira tras 90 s sin actividad.</span>
            <Link href="/admin/analytics" onClick={() => setIsOpen(false)} className="shrink-0 text-[10px] font-bold uppercase tracking-widest text-primary hover:underline hover:underline-offset-4" data-testid="link-dashboard-live-analytics">
              Ver más
            </Link>
          </div>
        </section>
      ) : (
        <button
          type="button"
          onClick={() => setIsOpen(true)}
          className="group flex w-full items-center justify-between gap-4 border border-primary/50 bg-card px-4 py-3 text-left shadow-[0_12px_35px_hsl(var(--foreground)/0.16)] transition-all hover:-translate-y-0.5 hover:border-primary"
          aria-expanded={false}
          aria-controls="dashboard-live-visitors-title"
          data-testid="button-open-dashboard-live-visitors"
        >
          <span className="flex min-w-0 items-center gap-3">
            <span className="relative flex h-9 w-9 shrink-0 items-center justify-center bg-primary text-primary-foreground">
              <Users className="h-4 w-4" />
              <span className="absolute -right-1 -top-1 h-2.5 w-2.5 animate-pulse rounded-full border-2 border-card bg-emerald-600" />
            </span>
            <span className="min-w-0">
              <span className="block text-[10px] font-bold uppercase tracking-[0.16em] text-muted-foreground">Ahora en el sitio</span>
              <span className="mt-1 block truncate text-sm font-bold">{activeVisitors} visitante(s) en vivo</span>
              {live && live.activeVisitors > 0 && (
                <span className="mt-1 block truncate text-[10px] text-primary" title={`Páginas: ${formatActivePages(live.pages)}`}>
                  En: {formatActivePages(live.pages)}
                </span>
              )}
            </span>
          </span>
          <Activity className="h-4 w-4 shrink-0 text-primary transition-transform group-hover:scale-110" />
        </button>
      )}
    </div>
  );
}

function Breakdown({
  title,
  icon: Icon,
  items,
}: {
  title: string;
  icon: typeof Activity;
  items: Array<{ label: string; count: number }>;
}) {
  const maxCount = Math.max(...items.map((item) => item.count), 1);

  return (
    <div className="min-w-0">
      <div className="mb-2 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-muted-foreground">
        <Icon className="h-3.5 w-3.5 text-primary" />
        {title}
      </div>
      {items.length === 0 ? (
        <p className="py-2 text-[11px] text-muted-foreground">Sin visitantes</p>
      ) : (
        <div className="space-y-2.5">
          {items.map((item) => (
            <div key={item.label}>
              <div className="mb-1 flex items-center justify-between gap-2 text-[11px]">
                <span className="min-w-0 truncate" title={formatLabel(item.label)}>{formatLabel(item.label)}</span>
                <span className="shrink-0 font-bold text-primary">{item.count}</span>
              </div>
              <div className="h-1.5 bg-secondary">
                <div className="h-full bg-primary transition-[width] duration-500" style={{ width: `${Math.max((item.count / maxCount) * 100, 8)}%` }} />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}