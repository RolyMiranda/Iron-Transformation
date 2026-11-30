import { useLocation } from "wouter";
import { toDrawerLocation } from "@/lib/adminOperations";
import { CalendarClock, ClipboardList, FolderKanban, Package, RefreshCw } from "lucide-react";
import { getGetCustomerTimelineQueryKey, useGetCustomerTimeline } from "@workspace/api-client-react";
import { Badge } from "@workspace/iron-transformation-design-system/components/ui/badge";
import { Button } from "@workspace/iron-transformation-design-system/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@workspace/iron-transformation-design-system/components/ui/dialog";

type Props = {
  open: boolean;
  customerId: number | null;
  customerName: string;
  onOpenChange: (open: boolean) => void;
};

const typeLabels = {
  quote: "Cotización",
  order: "Orden",
  dossier: "Expediente",
  appointment: "Visita",
} as const;

const typeIcons = {
  quote: ClipboardList,
  order: Package,
  dossier: FolderKanban,
  appointment: CalendarClock,
} as const;

export default function CustomerTimelinePanel({ open, customerId, customerName, onOpenChange }: Props) {
  const [location, setLocation] = useLocation();
  const timeline = useGetCustomerTimeline(customerId ?? 0, {
    query: {
      enabled: open && customerId !== null,
      queryKey: getGetCustomerTimelineQueryKey(customerId ?? 0),
    },
  });

  const openRelatedRecord = (href: string) => {
    onOpenChange(false);
    setLocation(toDrawerLocation(href,location));
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85dvh] max-w-2xl overflow-y-auto border-border bg-background" data-testid="dialog-customer-timeline">
        <DialogHeader>
          <DialogTitle className="font-display text-xl">Historial de {customerName}</DialogTitle>
          <DialogDescription>
            Cotizaciones, órdenes, expedientes y visitas relacionados con este contacto.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="border border-border bg-secondary/40 p-3 text-xs leading-5 text-muted-foreground" data-testid="customer-timeline-linking-policy">
            Los registros no se combinan ni modifican. Solo se muestran vínculos guardados o coincidencias únicas por correo o teléfono.
          </div>

          {timeline.isLoading ? (
            <div className="flex items-center gap-2 border border-border p-5 text-sm text-muted-foreground" role="status" data-testid="state-customer-timeline-loading">
              <RefreshCw className="h-4 w-4 animate-spin" aria-hidden="true" />
              Cargando historial…
            </div>
          ) : timeline.isError ? (
            <div className="space-y-3 border border-destructive/40 bg-destructive/5 p-5" role="alert" data-testid="state-customer-timeline-error">
              <p className="text-sm text-destructive">No se pudo cargar el historial.</p>
              <Button type="button" size="sm" variant="outline" onClick={() => void timeline.refetch()} data-testid="button-retry-customer-timeline">
                Reintentar
              </Button>
            </div>
          ) : (
            <>
              {(timeline.data?.matchingNotes ?? []).filter((note) => !note.startsWith("Los registros no se unen")).map((note) => (
                <p key={note} className="text-xs leading-5 text-muted-foreground" data-testid="text-customer-timeline-match-note">{note}</p>
              ))}
              {(timeline.data?.items ?? []).length === 0 ? (
                <div className="border border-border bg-card p-6 text-sm text-muted-foreground" data-testid="state-customer-timeline-empty">
                  Todavía no hay cotizaciones, órdenes, expedientes ni visitas vinculados a este contacto.
                </div>
              ) : (
                <ol className="space-y-2" data-testid="list-customer-timeline">
                  {timeline.data?.items.map((item) => {
                    const Icon = typeIcons[item.kind];
                    return (
                      <li key={`${item.kind}-${item.id}`}>
                        <button
                          type="button"
                          onClick={() => openRelatedRecord(item.href)}
                          className="flex w-full items-start gap-3 border border-border bg-card p-4 text-left transition-colors hover:border-primary/50 hover:bg-secondary/40"
                          data-testid={`link-customer-timeline-${item.kind}-${item.id}`}
                        >
                          <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center bg-secondary text-primary">
                            <Icon className="h-4 w-4" aria-hidden="true" />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="flex flex-wrap items-center gap-2">
                              <span className="font-semibold text-foreground">{item.title}</span>
                              <Badge variant="outline" className="rounded-none text-[9px] uppercase tracking-wide">
                                {typeLabels[item.kind]}
                              </Badge>
                            </span>
                            <span className="mt-1 block text-xs text-muted-foreground">
                              {item.status} · {item.relationship}
                            </span>
                            <time className="mt-1 block text-[11px] text-muted-foreground" dateTime={item.occurredAt}>
                              {new Date(item.occurredAt).toLocaleString("es-US", { dateStyle: "medium", timeStyle: "short" })}
                            </time>
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ol>
              )}
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
