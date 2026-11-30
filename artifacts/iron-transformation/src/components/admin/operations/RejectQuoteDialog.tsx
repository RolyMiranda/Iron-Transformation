import { useState } from "react";
import { type Quote } from "@workspace/api-client-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@workspace/iron-transformation-design-system/components/ui/alert-dialog";
import { useQuotePatch } from "@/lib/useQuotePatch";

/** Rejecting keeps the record: it only patches status to "rejected". */
export default function RejectQuoteDialog({ quote, onOpenChange }: { quote: Quote | null; onOpenChange: (open: boolean) => void }) {
  const updateQuote = useQuotePatch();
  const [error, setError] = useState("");

  const confirm = async () => {
    if (!quote) return;
    setError("");
    try {
      await updateQuote.mutateAsync({ id: quote.id, data: { status: "rejected" }, previous: { status: quote.status }, label: "Cotización rechazada. El registro se conserva." });
      onOpenChange(false);
    } catch (rejectError) {
      setError(rejectError instanceof Error ? rejectError.message : "No se pudo rechazar la cotización.");
    }
  };

  return (
    <AlertDialog open={quote !== null} onOpenChange={onOpenChange}>
      <AlertDialogContent className="ops-dialog" data-testid="dialog-reject-quote">
        <AlertDialogHeader>
          <AlertDialogTitle>Rechazar cotización</AlertDialogTitle>
          <AlertDialogDescription>
            {quote?.customerName} quedará como rechazada. El registro, su historial y sus archivos se conservan; no se elimina nada.
          </AlertDialogDescription>
        </AlertDialogHeader>
        {error && <p className="text-sm text-destructive" role="alert">{error}</p>}
        <AlertDialogFooter>
          <AlertDialogCancel data-testid="button-cancel-reject">Cancelar</AlertDialogCancel>
          <AlertDialogAction
            onClick={(event) => { event.preventDefault(); void confirm(); }}
            disabled={updateQuote.isPending}
            data-testid="button-confirm-reject"
          >
            {updateQuote.isPending ? "Guardando…" : "Rechazar"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
