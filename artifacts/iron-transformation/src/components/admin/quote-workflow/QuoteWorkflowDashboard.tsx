import { useMemo, useState } from "react";
import { ArrowRight, CalendarDays, CircleDollarSign, Clock3, Search, TriangleAlert } from "lucide-react";
import type { QuoteWorkflowItem } from "@workspace/api-client-react";
import { Badge } from "@workspace/iron-transformation-design-system/components/ui/badge";
import { Button } from "@workspace/iron-transformation-design-system/components/ui/button";
import { Card, CardContent } from "@workspace/iron-transformation-design-system/components/ui/card";
import { Input } from "@workspace/iron-transformation-design-system/components/ui/input";

type QuoteFilter = "open" | "closed" | "lost" | "all" | `stage:${number}`;

function isLost(item: QuoteWorkflowItem) {
  return Boolean(item.workflow.lostAt);
}

function money(value: number) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(value);
}

function nextStep(stage: number, missingFields: string[]) {
  if (missingFields.length) return "Completar los datos pendientes";
  return [
    "Contactar y calificar al cliente",
    "Registrar el resultado del contacto",
    "Documentar visita y medidas",
    "Enviar la cotización y dar seguimiento",
    "Confirmar aprobación y depósito",
    "Actualizar el avance de fabricación",
    "Confirmar fecha de instalación",
    "Completar y documentar la instalación",
    "Enviar la factura final",
    "Registrar el pago final",
  ][stage] ?? "Revisar el expediente";
}

function QuoteMetric({
  label,
  value,
  detail,
  icon: Icon,
  testId,
}: {
  label: string;
  value: string | number;
  detail: string;
  icon: typeof CalendarDays;
  testId: string;
}) {
  return (
    <Card className="min-w-0" data-testid={testId}>
      <CardContent className="flex min-h-24 items-start gap-3 p-4">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center border border-primary/30 bg-primary/10 text-primary">
          <Icon className="h-4 w-4" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <p className="text-xs font-semibold text-muted-foreground">{label}</p>
          <p className="mt-1 break-words font-mono text-xl font-semibold" data-testid={`${testId}-value`}>{value}</p>
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{detail}</p>
        </div>
      </CardContent>
    </Card>
  );
}

function QuoteCard({
  item,
  stageLabels,
  onOpen,
}: {
  item: QuoteWorkflowItem;
  stageLabels: readonly string[];
  onOpen: () => void;
}) {
  const { quote, workflow } = item;
  const lost = isLost(item);
  const closed = workflow.stage >= 10 && !lost;
  const stageName = lost ? "Perdida" : closed ? "Cerrada" : stageLabels[workflow.stage] ?? "En seguimiento";
  const quoteNumber = workflow.quoteNumber || quote.orderNumber || `COT-${quote.id}`;
  const location = [quote.city, quote.siteState].filter(Boolean).join(", ") || "Ubicación pendiente";
  const progress = closed ? 100 : Math.min(100, Math.round(((workflow.stage + 1) / stageLabels.length) * 100));
  const submittedDate = new Date(quote.createdAt);
  const nextAction = lost ? "Revisar el motivo de pérdida" : closed ? "Proceso completado" : nextStep(workflow.stage, workflow.missingFields);

  return (
    <Card className="overflow-hidden transition-colors hover:border-primary/50" data-testid={`card-workflow-quote-${quote.id}`}>
      <CardContent className="p-0">
        <div className="flex w-full min-w-0 items-start justify-between gap-3 border-b border-border px-4 py-3">
          <div className="min-w-0">
            <p className="font-mono text-xs text-muted-foreground">{quoteNumber}</p>
            <h3 className="mt-1 truncate text-base font-semibold text-foreground">{quote.customerName}</h3>
            <p className="mt-1 truncate text-sm text-muted-foreground">{quote.projectType} · {location}</p>
          </div>
          <div className="flex shrink-0 flex-col items-end gap-1">
            <Badge variant={lost ? "destructive" : workflow.overdue ? "destructive" : closed ? "outline" : "secondary"}>
              {stageName}
            </Badge>
            <time className="text-[11px] text-muted-foreground" dateTime={quote.createdAt}>
              {Number.isNaN(submittedDate.getTime()) ? "Fecha pendiente" : submittedDate.toLocaleDateString("es-US", { month: "short", day: "numeric" })}
            </time>
          </div>
        </div>

        <div className="w-full px-4 py-3">
          <div className="flex items-center justify-between gap-3 text-xs">
            <span className="font-medium">Etapa {workflow.stage}: {stageName}</span>
            <span className={`shrink-0 ${workflow.overdue && !lost ? "font-semibold text-destructive" : "text-muted-foreground"}`}>
              {workflow.daysInStage === 0 ? "Hoy" : `${workflow.daysInStage} ${workflow.daysInStage === 1 ? "día" : "días"} en esta etapa`}
            </span>
          </div>
          <div className="mt-2 h-1.5 overflow-hidden bg-secondary" role="progressbar" aria-label="Avance de la cotización" aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress}>
            <div className={`h-full ${workflow.overdue && !lost ? "bg-destructive" : "bg-primary"}`} style={{ width: `${progress}%` }} />
          </div>
          <div className="mt-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-xs">
            {workflow.missingFields.length > 0 ? (
              <span className="font-semibold text-primary">{workflow.missingFields.length} {workflow.missingFields.length === 1 ? "dato pendiente" : "datos pendientes"}</span>
            ) : <span className="text-muted-foreground">Datos listos para revisar</span>}
            {workflow.quoteTotal > 0 && <span className="font-mono font-semibold">{money(workflow.quoteTotal)}</span>}
          </div>
          <div className="mt-3 flex items-start justify-between gap-3 border-t border-dashed border-border pt-3 text-xs">
            <p className="min-w-0 leading-relaxed"><span className="font-medium text-muted-foreground">Siguiente:</span> {nextAction}</p>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={onOpen}
              className="h-auto shrink-0 gap-1 px-2 py-1 text-primary"
              aria-label={`Abrir cotización ${quoteNumber} de ${quote.customerName}, etapa ${workflow.stage}: ${stageName}`}
              data-testid={`button-open-workflow-quote-${quote.id}`}
            >
              Abrir <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

export function QuoteWorkflowDashboard({
  items,
  stageLabels,
  onOpenQuote,
}: {
  items: QuoteWorkflowItem[];
  stageLabels: readonly string[];
  onOpenQuote: (quoteId: number) => void;
}) {
  const [filter, setFilter] = useState<QuoteFilter>("open");
  const [term, setTerm] = useState("");

  const activeItems = useMemo(
    () => items.filter((item) => !isLost(item) && item.workflow.stage < 10),
    [items],
  );
  const overdueCount = activeItems.filter((item) => item.workflow.overdue).length;
  const missingFieldsCount = activeItems.reduce((count, item) => count + item.workflow.missingFields.length, 0);
  const activeTotal = activeItems.reduce((total, item) => total + (item.workflow.quoteTotal || 0), 0);
  const closedCount = items.filter((item) => !isLost(item) && item.workflow.stage >= 10).length;
  const lostCount = items.filter(isLost).length;

  const stageCounts = useMemo(
    () => stageLabels.map((_, stage) => items.filter((item) => !isLost(item) && item.workflow.stage === stage).length),
    [items, stageLabels],
  );

  const filteredItems = useMemo(() => items.filter((item) => {
    const lost = isLost(item);
    const matchesFilter = filter === "all"
      || (filter === "open" && !lost && item.workflow.stage < 10)
      || (filter === "closed" && !lost && item.workflow.stage >= 10)
      || (filter === "lost" && lost)
      || (filter.startsWith("stage:") && !lost && item.workflow.stage === Number(filter.slice("stage:".length)));
    const searchable = [
      item.quote.id,
      item.quote.orderNumber,
      item.workflow.quoteNumber,
      item.workflow.invoiceNumber,
      item.quote.customerName,
      item.quote.customerEmail,
      item.quote.customerPhone,
      item.quote.projectType,
      item.quote.city,
      item.quote.siteAddress,
    ].filter(Boolean).join(" ").toLocaleLowerCase();
    return matchesFilter && searchable.includes(term.trim().toLocaleLowerCase());
  }), [filter, items, term]);

  const filters: Array<{ id: QuoteFilter; label: string; count: number }> = [
    { id: "open", label: "Abiertas", count: activeItems.length },
    { id: "closed", label: "Cerradas", count: closedCount },
    { id: "lost", label: "Perdidas", count: lostCount },
    { id: "all", label: "Todas", count: items.length },
  ];

  return (
    <section className="space-y-5" data-testid="quote-workflow-dashboard">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4" data-testid="quote-workflow-metrics">
        <QuoteMetric label="Cotizaciones abiertas" value={activeItems.length} detail="Oportunidades que siguen en curso" icon={CalendarDays} testId="metric-open-quotes" />
        <QuoteMetric label="Valor registrado" value={activeTotal > 0 ? money(activeTotal) : "Sin importes"} detail="Suma de cotizaciones activas con costos guardados" icon={CircleDollarSign} testId="metric-active-value" />
        <QuoteMetric label="Atrasadas" value={overdueCount} detail="Cotizaciones fuera del tiempo de su etapa" icon={Clock3} testId="metric-overdue-quotes" />
        <QuoteMetric label="Datos pendientes" value={missingFieldsCount} detail="Campos que faltan en la etapa actual" icon={TriangleAlert} testId="metric-missing-fields" />
      </div>

      <div className="relative max-w-2xl">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
        <Input
          aria-label="Buscar cotización"
          placeholder="Buscar por cliente, código, teléfono o proyecto"
          value={term}
          onChange={(event) => setTerm(event.target.value)}
          className="pl-9"
          data-testid="input-search-workflow-quotes"
        />
      </div>

      <section className="space-y-2" aria-label="Filtros de cotizaciones">
        <h2 className="text-sm font-semibold">Bandeja de cotizaciones</h2>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Filtrar por estado general">
          {filters.map((option) => (
            <Button
              key={option.id}
              type="button"
              size="sm"
              variant={filter === option.id ? "default" : "outline"}
              onClick={() => setFilter(option.id)}
              aria-pressed={filter === option.id}
              className="h-auto min-h-9 whitespace-normal"
              data-testid={`button-filter-workflow-${option.id}`}
            >
              {option.label}<span className="ml-1 font-mono">{option.count}</span>
            </Button>
          ))}
        </div>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Filtrar por etapa">
          {stageLabels.map((label, stage) => (
            <Button
              key={stage}
              type="button"
              size="sm"
              variant={filter === `stage:${stage}` ? "secondary" : "outline"}
              onClick={() => setFilter(`stage:${stage}`)}
              aria-pressed={filter === `stage:${stage}`}
              aria-label={`Etapa ${stage}, ${label}, ${stageCounts[stage]} cotizaciones`}
              className="h-auto min-h-9 gap-1.5 whitespace-normal px-2"
              data-testid={`button-filter-workflow-stage-${stage}`}
            >
              <span className="font-mono text-muted-foreground">{stage}</span>
              <span>{label}</span>
              <span className="font-mono text-muted-foreground">{stageCounts[stage]}</span>
            </Button>
          ))}
        </div>
      </section>

      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-2">
        <p className="text-sm text-muted-foreground" data-testid="workflow-result-count">
          Mostrando <strong className="text-foreground">{filteredItems.length}</strong> de {items.length} cotizaciones
        </p>
        <p className="text-xs text-muted-foreground">Abre una tarjeta para revisar datos, historial y avanzar la etapa.</p>
      </div>

      {filteredItems.length === 0 ? (
        <Card data-testid="quote-workflow-filter-empty">
          <CardContent className="space-y-2 p-6 text-center">
            <p className="font-semibold">No hay cotizaciones en esta vista</p>
            <p className="text-sm text-muted-foreground">Cambia la etapa, el estado o la búsqueda para ver otros registros.</p>
            <Button variant="outline" size="sm" onClick={() => { setFilter("all"); setTerm(""); }} data-testid="button-clear-workflow-filters">Mostrar todas</Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-2" data-testid="quote-workflow-cards">
          {filteredItems.map((item) => (
            <QuoteCard key={item.quote.id} item={item} stageLabels={stageLabels} onOpen={() => onOpenQuote(item.quote.id)} />
          ))}
        </div>
      )}
    </section>
  );
}
