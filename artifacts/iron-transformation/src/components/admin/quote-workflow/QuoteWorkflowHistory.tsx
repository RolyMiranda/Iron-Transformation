import { useListQuoteWorkflowHistory, getListQuoteWorkflowHistoryQueryKey } from "@workspace/api-client-react";
import { Badge } from "@workspace/iron-transformation-design-system/components/ui/badge";
import { Button } from "@workspace/iron-transformation-design-system/components/ui/button";
import { Skeleton } from "@workspace/iron-transformation-design-system/components/ui/skeleton";
import type { QuoteWorkflowHistory as QuoteWorkflowHistoryRecord } from "@workspace/api-client-react";

const actionLabels: Record<QuoteWorkflowHistoryRecord["action"], string> = {
  legacy_migration: "Migración inicial",
  automatic_mapping: "Mapeo automático",
  advance: "Avance de etapa",
  advance_incomplete: "Avance con datos pendientes",
  lost: "Marcada como perdida",
  reactivate: "Reactivada",
};

const stageLabel = (stage: number | null) => stage == null ? "Inicio" : stage === 10 ? "Cerrada" : `Etapa ${stage}`;

export function QuoteWorkflowHistory({ quoteId }: { quoteId: number }) {
  const history = useListQuoteWorkflowHistory(quoteId, {
    query: { queryKey: getListQuoteWorkflowHistoryQueryKey(quoteId) },
  });

  if (history.isLoading) {
    return (
      <section className="border border-border bg-card p-4" aria-label="Historial de cotización">
        <h2 className="mb-3 text-sm font-semibold">Historial</h2>
        <div className="space-y-3">{[0, 1, 2].map((key) => <Skeleton key={key} className="h-12 w-full" />)}</div>
      </section>
    );
  }
  if (history.isError) {
    return (
      <section className="border border-destructive/50 bg-card p-4" role="alert" data-testid={`workflow-history-error-${quoteId}`}>
        <p className="text-sm font-semibold">No se pudo cargar el historial.</p>
        <Button type="button" variant="link" className="mt-2 h-auto p-0 text-sm" data-testid={`button-retry-history-${quoteId}`} onClick={() => void history.refetch()}>
          Reintentar
        </Button>
      </section>
    );
  }

  const records = history.data ?? [];
  const wasReactivated = records.some((record) => record.action === "reactivate");
  return (
    <section className="border border-border bg-card p-4" data-testid={`workflow-history-${quoteId}`}>
      <div className="mb-3 flex items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-sm font-semibold">Historial de la cotización</h2>
          {wasReactivated && <Badge variant="default" data-testid={`workflow-reactivated-state-${quoteId}`}>Reactivada</Badge>}
        </div>
        <span className="font-mono text-xs text-muted-foreground" data-testid={`workflow-history-count-${quoteId}`}>{records.length} eventos</span>
      </div>
      {records.length === 0 ? (
        <p className="text-sm text-muted-foreground">Todavía no hay eventos de etapa registrados.</p>
      ) : (
        <ol className="space-y-3">
          {records.map((record) => (
            <li key={record.id} className="flex gap-3 border-l border-primary/50 pl-3" data-testid={`workflow-history-event-${record.id}`}>
              <span className="mt-1 h-2 w-2 bg-primary" aria-hidden="true" />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                  <p className="text-sm font-semibold">{actionLabels[record.action]}</p>
                  <time className="text-xs text-muted-foreground" dateTime={record.createdAt}>{new Date(record.createdAt).toLocaleString("es-US")}</time>
                </div>
                <p className="mt-1 text-xs text-muted-foreground">
                  {stageLabel(record.fromStage)} <span aria-hidden="true">→</span> {stageLabel(record.toStage)}
                  {record.actor ? ` · ${record.actor}` : ""}
                </p>
                {record.detail && <p className="mt-1 break-words text-sm">{record.detail}</p>}
              </div>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
