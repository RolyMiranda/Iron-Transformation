import { useState } from "react";
import { CalendarClock, MapPin, Phone } from "lucide-react";
import { useCancelQuoteAppointment, useListQuoteAppointments } from "@workspace/api-client-react";
import { Badge } from "@workspace/iron-transformation-design-system/components/ui/badge";
import { Button } from "@workspace/iron-transformation-design-system/components/ui/button";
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
import { useDelayedFlag, notifyFailed, notifySaved } from "@/lib/adminFeedback";
import { formatShortDate, useInvalidateOperations, useRecordDrawer } from "@/lib/adminOperations";
import DrawerInboxActions from "./DrawerInboxActions";
import DrawerState from "./DrawerState";
import ScheduleVisitDialog from "./ScheduleVisitDialog";

const STATUS: Record<string, string> = {
  booked: "Confirmada", scheduled: "Invitación programada", sent: "Invitación enviada",
  cancelled: "Cancelada", failed: "Error", completed: "Realizada",
};

export default function DrawerAppointmentDetail({ id }: { id: number }) {
  const appointments = useListQuoteAppointments();
  const cancel = useCancelQuoteAppointment();
  const invalidate = useInvalidateOperations();
  const drawer = useRecordDrawer();
  const [rescheduling, setRescheduling] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const showSkeleton = useDelayedFlag(appointments.isLoading);

  if (appointments.isLoading) return showSkeleton ? <DrawerState kind="loading" /> : null;
  if (appointments.isError) return <DrawerState kind="error" onRetry={() => void appointments.refetch()} />;
  const appointment = appointments.data?.find((item) => item.id === id);
  if (!appointment) return <DrawerState kind="missing" label="visita" />;
  const quote = appointment.quote;

  const doCancel = async () => {
    try {
      await cancel.mutateAsync({ appointmentId: appointment.id });
      invalidate();
      setConfirmCancel(false);
      notifySaved("Visita cancelada. El registro se conserva.");
    } catch (error) {
      notifyFailed(error, () => void doCancel());
    }
  };

  return (
    <div className="space-y-5" data-testid={`drawer-appointment-${appointment.id}`}>
      <div className="flex flex-wrap items-center gap-2">
        <Badge variant={appointment.status === "cancelled" ? "destructive" : appointment.status === "booked" ? "default" : "outline"} data-testid="status-drawer-appointment">
          {STATUS[appointment.status] ?? appointment.status}
        </Badge>
        <span className="font-mono text-xs text-muted-foreground">VIS-{appointment.id} · COT-{appointment.quoteId}</span>
      </div>
      <DrawerInboxActions kind="appointment" id={appointment.id} />
      <section className="space-y-2 text-sm">
        <p className="flex items-center gap-2 font-semibold"><CalendarClock className="h-4 w-4 text-primary" aria-hidden="true" />
          {appointment.appointmentStart ? formatShortDate(appointment.appointmentStart) : "Sin fecha confirmada"}
        </p>
        <p>{quote.projectType}</p>
        {quote.customerPhone && <a className="flex items-center gap-2 text-primary underline-offset-4 hover:underline" href={`tel:${quote.customerPhone}`}><Phone className="h-4 w-4" aria-hidden="true" />{quote.customerPhone}</a>}
        {(quote.siteAddress || quote.city) && (
          <a className="flex items-center gap-2 text-muted-foreground underline-offset-4 hover:underline" target="_blank" rel="noreferrer" href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([quote.siteAddress, quote.city].filter(Boolean).join(", "))}`}>
            <MapPin className="h-4 w-4" aria-hidden="true" />{[quote.siteAddress, quote.city].filter(Boolean).join(", ")}
          </a>
        )}
        {appointment.failureReason && <p className="text-xs text-destructive">{appointment.failureReason}</p>}
      </section>
      <div className="flex flex-wrap gap-2">
        <Button size="sm" onClick={() => setRescheduling(true)} disabled={appointment.status === "cancelled"} data-testid="button-drawer-reschedule">Reprogramar</Button>
        <Button size="sm" variant="outline" onClick={() => drawer.open("quote", appointment.quoteId)} data-testid="button-drawer-appointment-quote">Abrir cotización</Button>
        {appointment.status !== "cancelled" && (
          <Button size="sm" variant="destructive" onClick={() => setConfirmCancel(true)} data-testid="button-drawer-cancel-appointment">Cancelar visita</Button>
        )}
      </div>
      <ScheduleVisitDialog open={rescheduling} onOpenChange={setRescheduling} quoteId={appointment.quoteId} customerName={quote.customerName} reschedule />
      <AlertDialog open={confirmCancel} onOpenChange={setConfirmCancel}>
        <AlertDialogContent className="ops-dialog">
          <AlertDialogHeader>
            <AlertDialogTitle>Cancelar visita</AlertDialogTitle>
            <AlertDialogDescription>La visita de {quote.customerName} quedará cancelada. La cotización y su historial se conservan.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Volver</AlertDialogCancel>
            <AlertDialogAction onClick={(event) => { event.preventDefault(); void doCancel(); }} disabled={cancel.isPending} data-testid="button-confirm-cancel-appointment">
              {cancel.isPending ? "Guardando…" : "Cancelar visita"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
