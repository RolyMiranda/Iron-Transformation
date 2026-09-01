import { Activity, MapPin, RefreshCw, Users, X } from "lucide-react";
import { useEffect, useState } from "react";
import { adminApiUrl } from "@/lib/admin-api";

type LiveCount = {
  label: string;
  count: number;
};

type LiveSummary = {
  activeVisitors: number;
  updatedAt: string;
  pages: LiveCount[];
  locations: LiveCount[];
};

const LOCATION_LABELS: Record<string, string> = {
  unknown: "Ubicación no disponible",
  outside_florida: "Fuera de Florida",
  florida_other: "Otras zonas de Florida",
};

function displayLabel(label: string) {
  if (label === "/") return "Inicio";
  return LOCATION_LABELS[label] ?? (label.replace(/\/+$/, "") || "Inicio");
}

function displayTime(value?: string) {
  if (!value) return "Esperando datos";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Hace un momento";
  return new Intl.DateTimeFormat("es-US", {
    hour: "numeric",
    minute: "2-digit",
    second: "2-digit",
  }).format(date);
}

type AdminLiveVisitorsWidgetProps = {
  onSessionExpired?: () => void;
};

export default function AdminLiveVisitorsWidget({ onSessionExpired }: AdminLiveVisitorsWidgetProps) {
  const [open, setOpen] = useState(false);
  const [summary, setSummary] = useState<LiveSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = async () => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch(adminApiUrl("/analytics/live"), {
        credentials: "include",
        cache: "no-store",
      });
      if (response.status === 401) {
        onSessionExpired?.();
        throw new Error("La sesión expiró. Vuelve a iniciar sesión.");
      }
      if (!response.ok) throw new Error("No se pudo cargar la actividad.");
      const data = await response.json() as LiveSummary;
      setSummary(data);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "No se pudo cargar la actividad.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
    const interval = window.setInterval(() => void load(), 15_000);
    return () => window.clearInterval(interval);
  }, [onSessionExpired]);

  const count = loading ? "—" : error ? "!" : String(summary?.activeVisitors ?? 0);

  return (
    <div className="fixed bottom-5 right-4 z-[60] w-[min(370px,calc(100vw-2rem))] sm:bottom-6 sm:right-6" data-testid="admin-live-visitors-widget">
      {open ? (
        <section
          className="overflow-hidden border border-[#c9a66b]/70 bg-[#242321] shadow-[0_18px_55px_rgba(0,0,0,0.55)]"
          role="dialog"
          aria-labelledby="admin-live-visitors-title"
          data-testid="admin-live-visitors-panel"
        >
          <div className="flex items-start justify-between border-b border-[#38342e] bg-[#292722] px-4 py-3.5">
            <div className="flex items-center gap-3">
              <div className="relative flex h-9 w-9 items-center justify-center bg-[#c9a66b] text-[#1a1714]">
                <Users className="h-4 w-4" />
                <span className="absolute -right-1 -top-1 h-2.5 w-2.5 animate-pulse rounded-full border-2 border-[#292722] bg-[#6d9a73]" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h2 id="admin-live-visitors-title" className="text-xs font-bold uppercase tracking-[0.17em] text-[#f4ede3]">Visitantes en vivo</h2>
                  <span className="rounded-full bg-[#6d9a73] px-1.5 py-0.5 text-[8px] font-bold uppercase tracking-widest text-[#172019]">En vivo</span>
                </div>
                <p className="mt-1 text-[11px] text-[#8a8070]">Actividad anónima con consentimiento</p>
              </div>
            </div>
            <div className="flex items-center gap-1">
              <button type="button" onClick={() => void load()} disabled={loading} className="flex h-8 w-8 items-center justify-center text-[#8a8070] hover:text-[#c9a66b] disabled:opacity-50" aria-label="Actualizar visitantes">
                <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
              </button>
              <button type="button" onClick={() => setOpen(false)} className="flex h-8 w-8 items-center justify-center text-[#8a8070] hover:text-[#f4ede3]" aria-label="Cerrar visitantes en vivo">
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="border-b border-[#38342e] px-4 py-4">
            <p className="text-4xl font-medium tracking-[-0.05em] text-[#c9a66b]" data-testid="text-live-active-visitors">{count}</p>
            <div className="mt-1 flex items-center justify-between gap-3">
              <p className="text-[9px] font-bold uppercase tracking-[0.16em] text-[#8a8070]">personas navegando ahora</p>
              <p className="text-right font-mono text-[9px] text-[#5d574e]">{displayTime(summary?.updatedAt)}</p>
            </div>
          </div>

          {error ? (
            <div className="px-4 py-5 text-xs text-[#d4776f]" data-testid="state-live-visitors-error">
              {error}
            </div>
          ) : (
            <div className="grid gap-4 px-4 py-4 sm:grid-cols-2">
              <Breakdown title="Páginas" icon={Activity} items={summary?.pages ?? []} />
              <Breakdown title="Zonas" icon={MapPin} items={summary?.locations ?? []} />
            </div>
          )}

          <div className="border-t border-[#38342e] px-4 py-3 text-[10px] leading-4 text-[#716a5f]">
            No se muestran nombres ni IP. Las sesiones expiran tras 90 segundos.
          </div>
        </section>
      ) : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="group flex w-full items-center justify-between gap-4 border border-[#c9a66b]/70 bg-[#242321] px-4 py-3 text-left shadow-[0_12px_35px_rgba(0,0,0,0.45)] transition-transform hover:-translate-y-0.5 hover:border-[#c9a66b]"
          aria-expanded={false}
          aria-controls="admin-live-visitors-panel"
          data-testid="button-open-live-visitors"
        >
          <span className="flex min-w-0 items-center gap-3">
            <span className="relative flex h-9 w-9 shrink-0 items-center justify-center bg-[#c9a66b] text-[#1a1714]">
              <Users className="h-4 w-4" />
              <span className="absolute -right-1 -top-1 h-2.5 w-2.5 animate-pulse rounded-full border-2 border-[#242321] bg-[#6d9a73]" />
            </span>
            <span className="min-w-0">
              <span className="block text-[9px] font-bold uppercase tracking-[0.18em] text-[#8a8070]">Ahora en el sitio</span>
              <span className="mt-1 block truncate text-sm font-semibold text-[#f4ede3]">{count} visitante(s) en vivo</span>
              {summary && summary.activeVisitors > 0 && (
                <span className="mt-1 block truncate text-[10px] text-[#c9a66b]" title={`Páginas: ${summary.pages.map((page) => `${displayLabel(page.label)} (${page.count})`).join(", ")}`}>
                  En: {summary.pages.map((page) => `${displayLabel(page.label)} (${page.count})`).join(", ")}
                </span>
              )}
            </span>
          </span>
          <Activity className="h-4 w-4 shrink-0 text-[#c9a66b] transition-transform group-hover:scale-110" />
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
  items: LiveCount[];
}) {
  const maxCount = Math.max(...items.map((item) => item.count), 1);

  return (
    <div className="min-w-0">
      <div className="mb-2 flex items-center gap-1.5 text-[9px] font-bold uppercase tracking-[0.17em] text-[#8a8070]">
        <Icon className="h-3.5 w-3.5 text-[#c9a66b]" />
        {title}
      </div>
      {items.length === 0 ? (
        <p className="py-2 text-[11px] text-[#716a5f]">Sin visitantes activos</p>
      ) : (
        <div className="space-y-2.5">
          {items.map((item) => (
            <div key={item.label}>
              <div className="mb-1 flex items-center justify-between gap-2 text-[11px] text-[#f4ede3]">
                <span className="min-w-0 truncate" title={displayLabel(item.label)}>{displayLabel(item.label)}</span>
                <span className="shrink-0 font-mono text-[#c9a66b]">{item.count}</span>
              </div>
              <div className="h-1.5 bg-[#38342e]">
                <div className="h-full bg-[#c9a66b] transition-[width] duration-500" style={{ width: `${Math.max((item.count / maxCount) * 100, 8)}%` }} />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}