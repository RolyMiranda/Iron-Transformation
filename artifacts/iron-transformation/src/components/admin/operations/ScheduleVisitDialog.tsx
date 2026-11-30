import { useEffect, useState, type FormEvent } from "react";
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
import { useScheduleOperationsAppointment } from "@/lib/adminOperations";
import { clearDraft, errorMessage, isSessionExpired, notifySaved, readDraft, redirectToLogin, useDraftPersistence } from "@/lib/adminFeedback";

function todayKey() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

export default function ScheduleVisitDialog({
  open,
  onOpenChange,
  quoteId,
  customerName,
  reschedule = false,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  quoteId: number;
  customerName: string;
  reschedule?: boolean;
}) {
  const schedule = useScheduleOperationsAppointment();
  const [date, setDate] = useState("");
  const [startTime, setStartTime] = useState("09:00");
  const [error, setError] = useState("");

  const draftKey = `visit-${quoteId}`;
  useEffect(() => {
    if (!open) return;
    const draft = readDraft<{ date: string; startTime: string }>(draftKey);
    setDate(draft?.date ?? "");
    setStartTime(draft?.startTime ?? "09:00");
    setError("");
  }, [open, draftKey]);
  useDraftPersistence(draftKey, { date, startTime }, open);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return setError("Elige una fecha.");
    if (date < todayKey()) return setError("La fecha no puede ser anterior a hoy.");
    if (!/^\d{2}:\d{2}$/.test(startTime)) return setError("Elige una hora.");
    setError("");
    try {
      await schedule.mutateAsync({ quoteId, date, startTime });
      clearDraft(draftKey);
      onOpenChange(false);
      notifySaved(reschedule ? "Visita reprogramada." : "Visita agendada.");
    } catch (submitError) {
      if (isSessionExpired(submitError)) return redirectToLogin();
      setError(errorMessage(submitError, "No se pudo guardar la visita."));
    }
  };

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!next) clearDraft(draftKey); onOpenChange(next); }}>
      <DialogContent className="ops-dialog max-w-md" data-testid="dialog-schedule-visit">
        <DialogHeader>
          <DialogTitle>{reschedule ? "Reprogramar visita" : "Agendar visita"}</DialogTitle>
          <DialogDescription>{customerName}. Se aplican las reglas de horario y disponibilidad del calendario.</DialogDescription>
        </DialogHeader>
        <form className="space-y-4" onSubmit={submit} noValidate>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="visit-date">Fecha</Label>
              <Input id="visit-date" type="date" min={todayKey()} value={date} onChange={(e) => setDate(e.target.value)} data-testid="input-visit-date" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="visit-time">Hora</Label>
              <Input id="visit-time" type="time" step={900} value={startTime} onChange={(e) => setStartTime(e.target.value)} data-testid="input-visit-time" />
            </div>
          </div>
          {error && <p className="text-sm text-destructive" role="alert" data-testid="text-visit-error">{error}</p>}
          <DialogFooter className="gap-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
            <Button type="submit" disabled={schedule.isPending} data-testid="button-submit-visit">
              {schedule.isPending ? "Guardando…" : reschedule ? "Reprogramar" : "Agendar"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
