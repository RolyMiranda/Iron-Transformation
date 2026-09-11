import { useGetLiveAnalytics } from "@workspace/api-client-react";
import { Activity, MapPin, RefreshCw, Users, X } from "lucide-react";
import { useState } from "react";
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

export default function AdminLiveVisitorsWidget() {
  const [isOpen, setIsOpen] = useState(false);
  const liveQuery = useGetLiveAnalytics({
    query: {
      queryKey: ["dashboard-live-analytics"],
      refetchInterval: 15_000,
      staleTime: 0,
    },
  });
  const live = liveQuery.data;
  const activeVisitors = liveQuery.isLoading ? "—" : liveQuery.isError ? "!" : String(live?.activeVisitors ?? 0);
  const visitorCount = live?.activeVisitors ?? 0;

  return (
    <div
      className="relative"
      data-testid="admin-live-visitors-widget"
    >
      {isOpen ? (
        <section className="fixed left-3 right-3 top-[calc(3.5rem+env(safe-area-inset-top)+0.75rem)] z-[80] max-h-[calc(100dvh-5.5rem-env(safe-area-inset-top))] overflow-y-auto border border-primary/45 bg-card shadow-[0_18px_50px_hsl(var(--foreground)/0.2)] sm:absolute sm:left-auto sm:right-0 sm:top-10 sm:max-h-none sm:w-[min(360px,calc(100vw-2rem))] sm:overflow-hidden" role="dialog" aria-labelledby="dashboard-live-visitors-title" data-testid="panel-dashboard-live-visitors">
          <div className="flex min-w-0 items-start justify-between gap-3 border-b border-border bg-primary/[0.07] px-4 py-3">
            <div className="flex min-w-0 items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center bg-primary text-primary-foreground">
                <Users className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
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

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border px-4 py-3">
            <span className="min-w-0 flex-1 text-[10px] text-muted-foreground">La sesión expira tras 90 s sin actividad.</span>
            <Link href="/admin/analytics" onClick={() => setIsOpen(false)} className="shrink-0 text-[10px] font-bold uppercase tracking-widest text-primary hover:underline hover:underline-offset-4" data-testid="link-dashboard-live-analytics">
              Ver más
            </Link>
          </div>
        </section>
      ) : (
        <button
          type="button"
          onClick={() => setIsOpen(true)}
          className="relative flex h-8 w-8 items-center justify-center text-muted-foreground transition-colors hover:text-primary"
          aria-expanded={false}
          aria-controls="dashboard-live-visitors-title"
          aria-label={`Visitantes en vivo: ${activeVisitors}`}
          data-testid="button-open-dashboard-live-visitors"
        >
          <Users className="h-[17px] w-[17px]" strokeWidth={1.8} />
          {visitorCount > 0 && (
            <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-emerald-600 px-1 text-[8px] font-bold leading-none text-white" aria-label={`${visitorCount} visitantes activos`}>
              {visitorCount > 99 ? "99+" : visitorCount}
            </span>
          )}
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