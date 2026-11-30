import { useState } from "react";
import {
  getListQuoteFollowUpUpdatesQueryKey,
  useCreateQuoteFollowUpUpdate,
  type Quote,
  type QuoteFollowUpUpdateInput,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { notifyFailed, notifySaved, redirectToQuoteWorkflowOnConflict } from "@/lib/adminFeedback";
import { ADMIN_INBOX_QUERY_KEY } from "@/lib/adminOperations";
import { Button } from "@workspace/iron-transformation-design-system/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@workspace/iron-transformation-design-system/components/ui/dialog";
import { Input } from "@workspace/iron-transformation-design-system/components/ui/input";
import { Label } from "@workspace/iron-transformation-design-system/components/ui/label";
import {
  dateTimeLocalInTimeZoneToIso,
  getQuoteCommercialStage,
  quoteCommercialStageLabels,
  QUOTE_COMMERCIAL_STAGES,
  toDateTimeLocalInTimeZone,
  type QuoteCommercialStage,
} from "@/lib/quoteFollowUp";

type QuoteDecision = "accepted" | "rejected";

type QuoteCommercialStageControlProps = {
  quote: Quote;
  timezone: string;
  onDecisionChange: (quote: Quote, status: QuoteDecision) => void;
};

export default function QuoteCommercialStageControl({
  quote,
  timezone,
  onDecisionChange,
}: QuoteCommercialStageControlProps) {
  const queryClient = useQueryClient();
  const createUpdate = useCreateQuoteFollowUpUpdate({mutation:{networkMode:"always"}});
  const [scheduledVisitDialogOpen, setScheduledVisitDialogOpen] = useState(false);
  const [scheduledVisitAt, setScheduledVisitAt] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  const stage = getQuoteCommercialStage(quote.status, quote.followUpStatus);
  const isTerminal = stage === "accepted" || stage === "rejected";

  const persistStage = async (
    followUpStatus: Exclude<QuoteCommercialStage, QuoteDecision>,
    visitAt: string | null = null,
    undo = false,
  ) => {
    setError("");
    setNotice("");
    setIsSaving(true);
    const data: QuoteFollowUpUpdateInput = { followUpStatus, visitAt };
    await queryClient.cancelQueries({queryKey:["/api/quotes"]});
    const snapshots = queryClient.getQueriesData<Quote[]>({queryKey:["/api/quotes"]});
    queryClient.setQueriesData<Quote[]>({queryKey:["/api/quotes"]}, old => Array.isArray(old) ? old.map(q => q.id === quote.id ? {...q,followUpStatus,followUpVisitAt:visitAt} : q) : old);
    try {
      await createUpdate.mutateAsync({ id: quote.id, data });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["/api/quotes"] }),
        queryClient.invalidateQueries({
          queryKey: getListQuoteFollowUpUpdatesQueryKey(quote.id),
        }),
        queryClient.invalidateQueries({queryKey:ADMIN_INBOX_QUERY_KEY}),
      ]);
      setNotice("Etapa guardada.");
      notifySaved(undo ? "Cambio deshecho." : "Etapa guardada.", undo ? undefined : () => void persistStage((quote.followUpStatus || "needs_review") as Exclude<QuoteCommercialStage, QuoteDecision>,quote.followUpVisitAt || null,true));
      setScheduledVisitDialogOpen(false);
    } catch (error) {
      for(const [key,value] of snapshots) queryClient.setQueryData(key,value);
      if (redirectToQuoteWorkflowOnConflict(error, quote.id)) return;
      setError("No se pudo guardar la etapa. Inténtalo de nuevo.");
      notifyFailed(error,() => void persistStage(followUpStatus,visitAt,undo));
    } finally {
      setIsSaving(false);
    }
  };

  const handleStageChange = (value: string) => {
    if (value === "accepted" || value === "rejected") {
      onDecisionChange(quote, value);
      return;
    }

    if (!QUOTE_COMMERCIAL_STAGES.includes(value as QuoteCommercialStage)) return;
    const nextStage = value as Exclude<QuoteCommercialStage, QuoteDecision>;
    setError("");
    setNotice("");

    if (nextStage === "visit_scheduled") {
      setScheduledVisitAt(toDateTimeLocalInTimeZone(quote.followUpVisitAt, timezone));
      setScheduledVisitDialogOpen(true);
      return;
    }

    void persistStage(nextStage);
  };

  const saveScheduledVisit = () => {
    const visitAt = dateTimeLocalInTimeZoneToIso(scheduledVisitAt, timezone);
    if (!visitAt) {
      setError("Elige una fecha y hora válidas para la visita.");
      return;
    }
    void persistStage("visit_scheduled", visitAt);
  };

  return (
    <div className="min-w-44 space-y-1.5">
      <label className="block text-[9px] font-bold uppercase tracking-[0.14em] text-muted-foreground">
        Avance de la solicitud
        <select
          value={stage}
          onChange={(event) => handleStageChange(event.target.value)}
          disabled={isSaving || isTerminal}
          aria-label={`Etapa comercial de la cotización de ${quote.customerName}`}
          aria-describedby={`quote-stage-help-${quote.id}`}
          className="mt-1.5 h-10 w-full border border-border bg-background px-2 text-xs font-semibold text-foreground outline-none focus:border-primary disabled:cursor-not-allowed disabled:opacity-60"
          data-testid={`select-quote-commercial-stage-${quote.id}`}
        >
          {QUOTE_COMMERCIAL_STAGES.map((value) => (
            <option key={value} value={value}>{quoteCommercialStageLabels[value]}</option>
          ))}
        </select>
      </label>
      <p id={`quote-stage-help-${quote.id}`} className="text-[10px] leading-4 text-muted-foreground">
        Indica el paso actual: contactar, visitar, preparar el precio o esperar respuesta.
      </p>
      <p className="text-[10px] leading-4 text-muted-foreground">
        Al rechazar se pide confirmación; el historial se conserva.
      </p>
      {isTerminal && (
        <p className="text-[10px] leading-4 text-muted-foreground">
          Resultado final registrado.
        </p>
      )}
      {notice && <p className="text-[10px] text-emerald-600" role="status">{notice}</p>}
      {error && <p className="text-[10px] text-destructive" role="alert">{error}</p>}

      <Dialog
        open={scheduledVisitDialogOpen}
        onOpenChange={(open) => {
          if (!isSaving) {
            setScheduledVisitDialogOpen(open);
            if (!open) setError("");
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Programar visita</DialogTitle>
            <DialogDescription>
              Elige la fecha y hora para guardar esta etapa en la cotización de {quote.customerName}.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor={`quote-stage-visit-at-${quote.id}`}>Fecha y hora</Label>
            <Input
              id={`quote-stage-visit-at-${quote.id}`}
              type="datetime-local"
              value={scheduledVisitAt}
              onChange={(event) => setScheduledVisitAt(event.target.value)}
              aria-invalid={Boolean(error)}
              data-testid={`input-quote-stage-visit-at-${quote.id}`}
            />
            <p className="text-xs text-muted-foreground">Zona horaria: {timezone}</p>
            {error && <p className="text-sm text-destructive" role="alert">{error}</p>}
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setScheduledVisitDialogOpen(false)}
              disabled={isSaving}
            >
              Cancelar
            </Button>
            <Button
              type="button"
              onClick={saveScheduledVisit}
              disabled={isSaving}
              data-testid={`button-save-quote-stage-visit-${quote.id}`}
            >
              {isSaving ? "Guardando…" : "Guardar visita"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
