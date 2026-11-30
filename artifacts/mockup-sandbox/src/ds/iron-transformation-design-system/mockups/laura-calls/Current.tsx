import { Badge } from "@workspace/iron-transformation-design-system/components/ui/badge";
import { Button } from "@workspace/iron-transformation-design-system/components/ui/button";
import { Checkbox } from "@workspace/iron-transformation-design-system/components/ui/checkbox";
import { Input } from "@workspace/iron-transformation-design-system/components/ui/input";
import { BellRing, Clock3, FolderKanban, Package, PhoneCall, RefreshCw, Search, Users, X } from "lucide-react";

const dashboardMetrics = [
  { label: "Cotizaciones por revisar", value: "4", note: "Leads nuevos y solicitudes pendientes", icon: Clock3 },
  { label: "Expedientes activos", value: "21", note: "Proyectos abiertos en seguimiento", icon: FolderKanban },
  { label: "Órdenes por atender", value: "45", note: "Tienda y proyectos, con estados separados", icon: Package },
  { label: "Clientes", value: "33", note: "Registros de clientes", icon: Users },
];

const filters = [
  "Requieren atención",
  "Sin revisar",
  "Seguimientos",
  "Llamadas cortas (<30 s) (37)",
  "Con cotización",
  "Importantes",
  "Sin cotización",
  "Cita propuesta",
  "Todas (90)",
];

export function Current() {
  return (
    <main className="relative min-h-screen overflow-hidden bg-background p-6 text-foreground">
      <div className="mx-auto max-w-[1280px] space-y-5">
        <section className="grid grid-cols-2 gap-2 lg:grid-cols-4" aria-label="Resumen de operaciones">
          {dashboardMetrics.map(({ label, value, note, icon: Icon }) => (
            <article key={label} className="border border-border border-t-2 border-t-primary bg-card/60 p-4">
              <p className="flex items-center justify-between gap-2 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                {label}<Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              </p>
              <p className="mt-2 font-mono text-2xl font-bold tabular-nums">{value}</p>
              <p className="mt-1 text-[10px] leading-4 text-muted-foreground">{note}</p>
            </article>
          ))}
        </section>

        <section className="space-y-3" aria-labelledby="current-calls-title">
          <div className="flex flex-col gap-3 border border-border bg-card p-4 md:flex-row md:items-center md:justify-between">
            <div className="flex items-start gap-3">
              <span className="grid h-9 w-9 shrink-0 place-items-center border border-border bg-background text-primary">
                <PhoneCall className="h-4 w-4" aria-hidden="true" />
              </span>
              <div>
                <p className="text-[10px] font-bold uppercase tracking-widest text-primary">Actividad telefónica</p>
                <h1 id="current-calls-title" className="mt-1 text-xl font-semibold tracking-tight">Llamadas de Laura</h1>
                <p className="mt-1 text-xs text-muted-foreground">Revisa necesidades, registra cotizaciones y da seguimiento a cada llamada.</p>
                <p className="mt-1 text-[10px] text-muted-foreground">Con Vapi configurado, las llamadas finalizadas se sincronizan automáticamente cada 5 minutos.</p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" size="sm"><RefreshCw className="mr-2 h-3.5 w-3.5" />Sincronizar con Vapi</Button>
              <Button variant="outline" size="sm"><RefreshCw className="mr-2 h-3.5 w-3.5" />Actualizar</Button>
            </div>
          </div>

          <dl className="grid grid-cols-1 gap-2 sm:grid-cols-3" aria-label="Resumen de llamadas recientes">
            <div className="border border-border bg-card px-4 py-3"><dt className="text-[10px] text-muted-foreground">Sin revisar</dt><dd className="mt-1 font-mono text-xl font-semibold tabular-nums">89</dd></div>
            <div className="border border-border bg-card px-4 py-3"><dt className="text-[10px] text-muted-foreground">Seguimientos pendientes</dt><dd className="mt-1 font-mono text-xl font-semibold tabular-nums">0</dd></div>
            <div className="border border-border bg-card px-4 py-3"><dt className="text-[10px] text-muted-foreground">Con cotización</dt><dd className="mt-1 font-mono text-xl font-semibold tabular-nums">5</dd></div>
          </dl>

          <section className="space-y-3 border border-border bg-card p-3" aria-label="Buscar y filtrar llamadas">
            <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
              <div className="relative w-full md:max-w-sm">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
                <Input placeholder="Buscar nombre, teléfono o solicitud" className="pl-9" />
              </div>
              <p className="font-mono text-[10px] text-muted-foreground">89 de 90 llamadas</p>
            </div>
            <div className="flex flex-wrap gap-1.5" aria-label="Filtrar llamadas">
              {filters.map((filter, index) => (
                <Button key={filter} variant={index === 0 ? "default" : "outline"} size="sm" className="h-8 px-2 text-[10px]">
                  {filter}
                </Button>
              ))}
            </div>
            <div className="flex flex-col gap-2 border-t border-border pt-3 sm:flex-row sm:items-center sm:justify-between">
              <label className="flex items-center gap-2 text-xs font-medium"><Checkbox />Seleccionar visibles (8)</label>
              <p className="text-[10px] text-muted-foreground">Selecciona llamadas para ver acciones en lote</p>
            </div>
          </section>

          <article className="border border-border bg-card p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex min-w-0 items-start gap-3">
                <Checkbox className="mt-1" />
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-semibold">+1 (813) 982-5500</h2>
                    <Badge variant="outline">Saliente</Badge>
                    <Badge variant="secondary">Finalizada</Badge>
                    <Badge variant="secondary">Sin revisar</Badge>
                  </div>
                  <p className="mt-1 text-[10px] text-muted-foreground">+1 (813) 982-5500 · 9 oct 2026, 6:40 p. m. · 0 s</p>
                  <p className="mt-3 line-clamp-2 max-w-3xl text-xs text-muted-foreground">
                    La llamada terminó antes de que el cliente pudiera explicar los detalles del proyecto.
                  </p>
                </div>
              </div>
              <div className="flex shrink-0 gap-2">
                <Button variant="outline" size="sm">Ver llamada</Button>
                <Button size="sm">Crear cotización</Button>
              </div>
            </div>
          </article>
        </section>
      </div>

      <aside className="absolute bottom-10 right-4 z-20 w-[min(320px,calc(100%-2rem))] border border-primary/40 bg-foreground text-background shadow-2xl" role="alert">
        <div className="flex items-center gap-2 border-b border-background/15 px-3 py-2">
          <BellRing className="h-4 w-4 text-primary" aria-hidden="true" />
          <p className="flex-1 text-[9px] font-bold uppercase tracking-widest text-primary">Seguimiento · Atención</p>
          <Button variant="ghost" size="icon" aria-label="Cerrar aviso"><X className="h-4 w-4" /></Button>
        </div>
        <div className="px-3 py-3">
          <p className="text-xs font-semibold">¡Oye! Tienes 2 cotizaciones pendientes.</p>
          <p className="mt-1 text-[9px] uppercase tracking-wider text-background/70">Revisar cotizaciones ›</p>
        </div>
      </aside>
      <Button className="absolute bottom-2 right-4 z-20 h-9 text-[9px] uppercase tracking-widest">
        Secretaria
      </Button>
    </main>
  );
}
