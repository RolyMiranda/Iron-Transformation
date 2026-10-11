import { useMemo, useState } from "react";
import { Alert, AlertDescription, AlertTitle } from "@workspace/iron-transformation-design-system/components/ui/alert";
import { Badge } from "@workspace/iron-transformation-design-system/components/ui/badge";
import { Button } from "@workspace/iron-transformation-design-system/components/ui/button";
import { Checkbox } from "@workspace/iron-transformation-design-system/components/ui/checkbox";
import { Input } from "@workspace/iron-transformation-design-system/components/ui/input";
import {
  BellRing,
  Check,
  CheckCheck,
  ChevronDown,
  CalendarDays,
  Clock3,
  FolderKanban,
  Package,
  PhoneCall,
  RefreshCw,
  Search,
  Star,
  Trash2,
  Users,
} from "lucide-react";

const dashboardMetrics = [
  { label: "Cotizaciones por revisar", value: "4", note: "Leads nuevos y solicitudes pendientes", icon: Clock3, attention: true },
  { label: "Expedientes activos", value: "21", note: "Proyectos abiertos en seguimiento", icon: FolderKanban, attention: false },
  { label: "Órdenes por atender", value: "45", note: "Tienda y proyectos, con estados separados", icon: Package, attention: true },
  { label: "Visitas confirmadas", value: "3", note: "Próximas citas en la agenda", icon: CalendarDays, attention: false },
  { label: "Clientes", value: "33", note: "Registros de clientes", icon: Users, attention: false },
];

const filters = [
  { id: "attention", label: "Requieren atención" },
  { id: "unreviewed", label: "Sin revisar" },
  { id: "follow-up", label: "Seguimientos" },
  { id: "quick", label: "Llamadas cortas (<30 s) (37)" },
  { id: "quoted", label: "Con cotización" },
  { id: "important", label: "Importantes" },
  { id: "missing-quote", label: "Sin cotización" },
  { id: "proposed", label: "Cita propuesta" },
  { id: "all", label: "Todas (90)" },
];
const primaryFilterIds = new Set(["attention", "unreviewed", "all"]);
const primaryFilters = filters.filter((filter) => primaryFilterIds.has(filter.id));
const additionalFilters = filters.filter((filter) => !primaryFilterIds.has(filter.id));

const initialCalls = [
  {
    id: "call-1",
    phone: "+1 (813) 982-5500",
    direction: "Saliente",
    status: "Finalizada",
    date: "9 oct 2026, 6:40 p. m.",
    duration: "0 s",
    summary: "La llamada terminó antes de que el cliente pudiera explicar los detalles del proyecto.",
    followUp: "Sin seguimiento programado",
    tags: ["attention", "unreviewed", "quick", "missing-quote"],
    reviewed: false,
    important: false,
    quote: "",
  },
  {
    id: "call-2",
    phone: "+1 (727) 555-0148",
    direction: "Entrante",
    status: "Finalizada",
    date: "9 oct 2026, 4:18 p. m.",
    duration: "3 min 24 s",
    summary: "Consulta sobre una puerta de hierro a medida para una vivienda en Clearwater. Se conversó sobre medidas y acabado.",
    followUp: "Seguimiento pendiente · 12 oct 2026",
    tags: ["attention", "follow-up", "quoted", "proposed"],
    reviewed: true,
    important: true,
    quote: "QT-2048",
  },
  {
    id: "call-3",
    phone: "+1 (813) 555-0192",
    direction: "Entrante",
    status: "Finalizada",
    date: "9 oct 2026, 2:06 p. m.",
    duration: "18 s",
    summary: "Devolución breve; no se pudo confirmar el tipo de proyecto. Conviene intentar contactar de nuevo.",
    followUp: "Devolución pendiente · 10 oct 2026",
    tags: ["attention", "unreviewed", "follow-up", "quick", "missing-quote"],
    reviewed: false,
    important: false,
    quote: "",
  },
];

type CallRecord = (typeof initialCalls)[number];

export function Sectioned() {
  const [calls, setCalls] = useState(initialCalls);
  const [activeFilter, setActiveFilter] = useState("attention");
  const [search, setSearch] = useState("");
  const [showAdditionalFilters, setShowAdditionalFilters] = useState(false);
  const [callsExpanded, setCallsExpanded] = useState(false);
  const [showAreaDetails, setShowAreaDetails] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [notice, setNotice] = useState("");
  const [showPendingQuotes, setShowPendingQuotes] = useState(true);

  const visibleCalls = useMemo(() => {
    const query = search.trim().toLowerCase();
    return calls.filter((call) => {
      const matchesFilter = activeFilter === "all" || call.tags.includes(activeFilter);
      const matchesSearch = !query || `${call.phone} ${call.summary} ${call.quote}`.toLowerCase().includes(query);
      return matchesFilter && matchesSearch;
    });
  }, [activeFilter, calls, search]);

  const selectedCalls = calls.filter((call) => selectedIds.includes(call.id));
  const allVisibleSelected = visibleCalls.length > 0 && visibleCalls.every((call) => selectedIds.includes(call.id));
  const activeAdditionalFilter = additionalFilters.find((filter) => filter.id === activeFilter);

  const updateCall = (callId: string, updates: Partial<CallRecord>) => {
    setCalls((current) => current.map((call) => call.id === callId ? { ...call, ...updates } : call));
  };

  const toggleSelected = (callId: string, checked: boolean) => {
    setSelectedIds((current) => checked
      ? Array.from(new Set([...current, callId]))
      : current.filter((id) => id !== callId));
  };

  const runBulkAction = (action: string) => {
    if (action === "review") {
      setCalls((current) => current.map((call) => selectedIds.includes(call.id) ? { ...call, reviewed: true } : call));
      setNotice(`${selectedIds.length} llamadas marcadas como revisadas.`);
    } else if (action === "follow-up") {
      setCalls((current) => current.map((call) => selectedIds.includes(call.id) && call.followUp.includes("pendiente")
        ? { ...call, followUp: "Seguimiento completado · 10 oct 2026" }
        : call));
      setNotice("Seguimientos seleccionados actualizados.");
    } else if (action === "important") {
      setCalls((current) => current.map((call) => selectedIds.includes(call.id) ? { ...call, important: true } : call));
      setNotice("Llamadas seleccionadas marcadas como importantes.");
    } else if (action === "unimportant") {
      setCalls((current) => current.map((call) => selectedIds.includes(call.id) ? { ...call, important: false } : call));
      setNotice("Se quitó la importancia de las llamadas seleccionadas.");
    } else if (action === "delete") {
      setNotice("La eliminación requiere confirmación en el panel de operaciones.");
    }
  };

  return (
    <main className="min-h-screen bg-background p-4 text-foreground md:p-8">
      <div className="mx-auto max-w-6xl space-y-8">
        <header className="flex flex-col justify-between gap-4 border-b border-border pb-6 md:flex-row md:items-end">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-primary">Centro de operaciones</p>
            <h1 className="mt-2 text-3xl font-semibold tracking-tight">Panel de operaciones</h1>
            <p className="mt-2 text-sm text-muted-foreground">Iron Transformation · Operaciones privadas</p>
          </div>
          <p className="text-xs uppercase tracking-wider text-muted-foreground">Operaciones privadas · Clearwater, Florida</p>
        </header>

        {notice && (
          <div className="flex items-center justify-between gap-3 border border-border bg-card px-4 py-3" role="status">
            <p className="text-sm text-muted-foreground">{notice}</p>
            <Button variant="ghost" size="sm" onClick={() => setNotice("")}>Cerrar</Button>
          </div>
        )}

        <section aria-labelledby="operations-summary-title" className="space-y-3">
          <div className="flex items-end justify-between gap-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Resumen del equipo</p>
              <h2 id="operations-summary-title" className="mt-1 text-lg font-semibold">Trabajo en curso</h2>
            </div>
            <p className="text-xs text-muted-foreground">Indicadores de operaciones</p>
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 2xl:grid-cols-5">
            {dashboardMetrics.map(({ label, value, note, icon: Icon, attention }) => (
              <article key={label} className="flex min-h-32 flex-col justify-between gap-4 border border-border border-t-2 border-t-primary bg-card p-4">
                <div className="flex items-start justify-between gap-3">
                  <p className="text-xs font-bold uppercase leading-5 tracking-wider text-muted-foreground">{label}</p>
                  <Icon className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                </div>
                <div className="flex items-end justify-between gap-2">
                  <p className="text-xs leading-5 text-muted-foreground">{note}</p>
                  <Badge variant={attention ? "default" : "secondary"} className="shrink-0 font-mono text-sm tabular-nums">{value}</Badge>
                </div>
              </article>
            ))}
          </div>
        </section>

        <section aria-labelledby="calls-title" className="space-y-4">
          <article className="flex flex-col gap-4 border border-border bg-card p-4 md:flex-row md:items-center md:justify-between md:p-5">
            <div className="flex items-start gap-3">
              <span className="grid h-10 w-10 shrink-0 place-items-center border border-border bg-background text-primary">
                <PhoneCall className="h-4 w-4" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="text-xs font-bold uppercase tracking-widest text-primary">Actividad telefónica</p>
                <h2 id="calls-title" className="mt-1 text-xl font-semibold tracking-tight">Llamadas de Laura</h2>
                <p className="mt-1 text-sm text-muted-foreground">Resumen de llamadas y tareas pendientes.</p>
                <div className="mt-3 flex flex-wrap gap-2" aria-label="Notificaciones de llamadas">
                  <Badge variant="default">89 sin revisar</Badge>
                  <Badge variant="secondary">0 seguimientos</Badge>
                  <Badge variant="default">5 con cotización</Badge>
                </div>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" size="sm" onClick={() => setNotice("Sincronización con Vapi solicitada.")}>
                <RefreshCw className="mr-2 h-4 w-4" aria-hidden="true" />Sincronizar
              </Button>
              <Button variant="outline" size="sm" onClick={() => setNotice("La vista se actualizó.")}>
                <RefreshCw className="mr-2 h-4 w-4" aria-hidden="true" />Actualizar
              </Button>
              <Button
                size="sm"
                onClick={() => setCallsExpanded((current) => !current)}
                aria-expanded={callsExpanded}
                aria-controls="calls-details"
              >
                {callsExpanded ? "Ocultar llamadas" : "Ver bandeja"}
                <ChevronDown className={`ml-2 h-4 w-4 transition-transform ${callsExpanded ? "rotate-180" : ""}`} aria-hidden="true" />
              </Button>
            </div>
          </article>

          {showPendingQuotes && (
            <Alert className="border-primary/40 bg-card">
              <BellRing className="h-4 w-4 text-primary" aria-hidden="true" />
              <div className="flex flex-1 flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <AlertTitle>Tienes 2 cotizaciones pendientes</AlertTitle>
                  <AlertDescription>Revisa los leads nuevos y las solicitudes que esperan respuesta.</AlertDescription>
                </div>
                <div className="flex gap-2">
                  <Button variant="outline" size="sm" onClick={() => setNotice("Abre Cotizaciones por revisar desde el panel de operaciones.")}>Revisar cotizaciones</Button>
                  <Button variant="ghost" size="sm" onClick={() => setShowPendingQuotes(false)}>Descartar</Button>
                </div>
              </div>
            </Alert>
          )}

          {callsExpanded && <section id="calls-details" aria-labelledby="call-list-title" className="space-y-4">
            <div className="flex flex-col gap-3 border border-border bg-card p-4">
              <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                <div>
                  <p className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Bandeja telefónica</p>
                  <h3 id="call-list-title" className="mt-1 text-lg font-semibold">Llamadas para revisar</h3>
                </div>
                <div className="relative w-full md:max-w-sm">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
                  <Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Buscar nombre, teléfono o solicitud" aria-label="Buscar llamadas" className="pl-9" />
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 border-t border-border pt-3" aria-label="Filtrar llamadas">
                {primaryFilters.map((filter) => (
                  <Button
                    key={filter.id}
                    size="sm"
                    variant={activeFilter === filter.id ? "default" : "outline"}
                    onClick={() => { setActiveFilter(filter.id); setSelectedIds([]); setShowAdditionalFilters(false); }}
                    aria-pressed={activeFilter === filter.id}
                  >
                    {filter.label}
                  </Button>
                ))}
                <Button
                  size="sm"
                  variant={activeAdditionalFilter ? "secondary" : "outline"}
                  onClick={() => setShowAdditionalFilters((current) => !current)}
                  aria-expanded={showAdditionalFilters}
                  aria-controls="additional-call-filters"
                >
                  {activeAdditionalFilter ? `Más filtros · ${activeAdditionalFilter.label}` : "Más filtros"}
                  <ChevronDown className={`ml-2 h-4 w-4 transition-transform ${showAdditionalFilters ? "rotate-180" : ""}`} aria-hidden="true" />
                </Button>
              </div>
              {showAdditionalFilters && (
                <div id="additional-call-filters" className="flex flex-wrap gap-2 border-t border-border pt-3" aria-label="Filtros adicionales">
                  {additionalFilters.map((filter) => (
                    <Button
                      key={filter.id}
                      size="sm"
                      variant={activeFilter === filter.id ? "default" : "outline"}
                      onClick={() => { setActiveFilter(filter.id); setSelectedIds([]); setShowAdditionalFilters(false); }}
                      aria-pressed={activeFilter === filter.id}
                    >
                      {filter.label}
                    </Button>
                  ))}
                </div>
              )}
              <div className="flex flex-col gap-3 border-t border-border pt-3 md:flex-row md:items-center md:justify-between">
                <label className="flex items-center gap-2 text-sm font-medium">
                  <Checkbox
                    checked={allVisibleSelected}
                    onCheckedChange={(checked) => setSelectedIds(checked === true ? visibleCalls.map((call) => call.id) : [])}
                    aria-label="Seleccionar llamadas visibles"
                  />
                  Seleccionar visibles ({visibleCalls.length})
                </label>
                <p className="font-mono text-xs text-muted-foreground">89 de 90 llamadas</p>
              </div>
              {selectedIds.length > 0 && (
                <div className="flex flex-wrap items-center gap-2 border-t border-border pt-3">
                  <span className="mr-1 text-xs text-muted-foreground">{selectedIds.length} seleccionadas</span>
                  <Button size="sm" variant="outline" onClick={() => runBulkAction("review")}>Marcar revisadas</Button>
                  {selectedCalls.some((call) => call.followUp.includes("pendiente")) && (
                    <Button size="sm" variant="outline" onClick={() => runBulkAction("follow-up")}>
                      <CheckCheck className="mr-2 h-4 w-4" aria-hidden="true" />Completar seguimiento
                    </Button>
                  )}
                  <Button size="sm" variant="outline" onClick={() => runBulkAction("important")}>Marcar importantes</Button>
                  <Button size="sm" variant="outline" onClick={() => runBulkAction("unimportant")}>Quitar importancia</Button>
                  <Button size="sm" variant="destructive" onClick={() => runBulkAction("delete")}>
                    <Trash2 className="mr-2 h-4 w-4" aria-hidden="true" />Eliminar
                  </Button>
                </div>
              )}
            </div>

            {visibleCalls.length === 0 ? (
              <div className="border border-border bg-card p-6 text-center">
                <p className="font-semibold">No hay llamadas que coincidan</p>
                <p className="mt-1 text-sm text-muted-foreground">Prueba otra búsqueda o cambia el filtro.</p>
                <Button variant="outline" size="sm" className="mt-4" onClick={() => { setActiveFilter("all"); setSearch(""); }}>
                  Ver todas las llamadas
                </Button>
              </div>
            ) : (
              <div className="space-y-3">
                {visibleCalls.map((call) => (
                  <CallCard
                    key={call.id}
                    call={call}
                    checked={selectedIds.includes(call.id)}
                    onCheckedChange={(checked) => toggleSelected(call.id, checked)}
                    onUpdate={updateCall}
                    onNotice={setNotice}
                  />
                ))}
              </div>
            )}
          </section>}
        </section>

        <section aria-labelledby="area-details-title" className="space-y-3">
          <div className="flex items-center justify-between gap-3 border-b border-border pb-3">
            <div>
              <p className="text-xs font-bold uppercase tracking-widest text-primary">Prioridades del equipo</p>
              <h2 id="area-details-title" className="mt-1 text-xl font-semibold">Detalles por área</h2>
            </div>
            <Button variant="outline" size="sm" onClick={() => setShowAreaDetails((current) => !current)} aria-expanded={showAreaDetails} aria-controls="area-details">
              {showAreaDetails ? "Ocultar detalles" : "Ver listas detalladas"}
              <ChevronDown className={`ml-2 h-4 w-4 transition-transform ${showAreaDetails ? "rotate-180" : ""}`} aria-hidden="true" />
            </Button>
          </div>
          <div id="area-details" className={showAreaDetails ? "grid gap-2 sm:grid-cols-2 lg:grid-cols-3" : "hidden"}>
            {dashboardMetrics.map(({ label, value, icon: Icon }) => (
              <article key={label} className="flex items-center gap-3 border border-border bg-card p-4">
                <Icon className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                <span className="flex-1 text-sm font-medium">{label}</span>
                <Badge variant="secondary">{value}</Badge>
              </article>
            ))}
          </div>
        </section>

        <footer className="flex justify-end border-t border-border pt-4">
          <Button onClick={() => setNotice("Acceso a la secretaria disponible desde el panel de operaciones.")}>Secretaria</Button>
        </footer>
      </div>
    </main>
  );
}

function CallCard({
  call,
  checked,
  onCheckedChange,
  onUpdate,
  onNotice,
}: {
  call: CallRecord;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  onUpdate: (callId: string, updates: Partial<CallRecord>) => void;
  onNotice: (message: string) => void;
}) {
  return (
    <article className="border border-border bg-card p-4 md:p-5">
      <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
        <div className="flex min-w-0 items-start gap-3">
          <Checkbox checked={checked} onCheckedChange={(value) => onCheckedChange(value === true)} aria-label={`Seleccionar llamada ${call.phone}`} className="mt-1" />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h4 className="font-semibold">{call.phone}</h4>
              <Badge variant="outline">{call.direction}</Badge>
              <Badge variant="secondary">{call.status}</Badge>
              {call.reviewed
                ? <Badge variant="outline">Revisada</Badge>
                : <Badge variant="secondary">Sin revisar</Badge>}
              {call.important && <Badge>Importante</Badge>}
              {call.quote && <Badge variant="outline">Cotización vinculada</Badge>}
            </div>
            <p className="mt-1 font-mono text-xs text-muted-foreground">{call.phone} · {call.date} · {call.duration}</p>
            <div className="mt-3 border-l-2 border-primary pl-3">
              <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Resumen de llamada</p>
              <p className="mt-1 text-sm leading-6 text-muted-foreground">{call.summary}</p>
            </div>
            <p className="mt-3 text-xs text-muted-foreground">{call.followUp}</p>
          </div>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-2 md:justify-end">
          <Button
            variant="ghost"
            size="icon"
            aria-label={call.important ? "Quitar importancia" : "Marcar importante"}
            title={call.important ? "Quitar importancia" : "Marcar importante"}
            onClick={() => onUpdate(call.id, { important: !call.important })}
          >
            <Star className={call.important ? "h-4 w-4 fill-primary text-primary" : "h-4 w-4"} aria-hidden="true" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            aria-label={call.reviewed ? "Marcar pendiente de revisión" : "Marcar revisada"}
            title={call.reviewed ? "Marcar pendiente de revisión" : "Marcar revisada"}
            onClick={() => onUpdate(call.id, { reviewed: !call.reviewed })}
          >
            <Check className={call.reviewed ? "h-4 w-4 text-primary" : "h-4 w-4"} aria-hidden="true" />
          </Button>
          <Button variant="outline" size="sm" onClick={() => onNotice(`Vista de llamada: ${call.phone}`)}>Ver llamada</Button>
          {call.quote
            ? <Button variant="outline" size="sm" onClick={() => onNotice(`Cotización vinculada: ${call.quote}`)}>{call.quote}</Button>
            : <Button size="sm" onClick={() => onNotice(`Preparar cotización para ${call.phone}`)}>Crear cotización</Button>}
        </div>
      </div>
    </article>
  );
}
