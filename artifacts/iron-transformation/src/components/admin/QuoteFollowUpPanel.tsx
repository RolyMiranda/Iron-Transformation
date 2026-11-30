import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  getListQuoteFollowUpUpdatesQueryKey,
  getListQuoteAppointmentsQueryKey,
  useCreateQuoteFollowUpUpdate,
  useListQuoteFollowUpUpdates,
  useListQuoteAppointments,
  type QuoteFollowUpUpdateInput,
  type QuoteFollowUpUpdate,
  type QuoteAppointment,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { redirectToQuoteWorkflowOnConflict } from "@/lib/adminFeedback";
import { Button } from "@workspace/iron-transformation-design-system/components/ui/button";
import { Form } from "@workspace/iron-transformation-design-system/components/ui/form";
import { Input } from "@workspace/iron-transformation-design-system/components/ui/input";
import { Label } from "@workspace/iron-transformation-design-system/components/ui/label";
import { Textarea } from "@workspace/iron-transformation-design-system/components/ui/textarea";
import {
  dateTimeLocalInTimeZoneToIso,
  formatDateTimeInTimeZone,
  quoteFollowUpStatusLabels,
  QUOTE_FOLLOW_UP_STATUSES,
  toDateTimeLocalInTimeZone,
} from "@/lib/quoteFollowUp";

const followUpFormSchema = z.object({
  followUpStatus: z.enum(QUOTE_FOLLOW_UP_STATUSES),
  visitAt: z.string(),
  note: z.string().max(2000, "La nota no puede superar 2,000 caracteres."),
}).superRefine((values, context) => {
  if (values.followUpStatus === "visit_scheduled" && !values.visitAt) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["visitAt"],
      message: "Indica la fecha y hora de la visita.",
    });
  }
});

type FollowUpFormValues = z.infer<typeof followUpFormSchema>;
type QuoteFollowUpStatus = (typeof QUOTE_FOLLOW_UP_STATUSES)[number];

export default function QuoteFollowUpPanel({
  quoteId,
  followUpStatus,
  followUpVisitAt,
  timezone,
}: {
  quoteId: number;
  followUpStatus: QuoteFollowUpStatus;
  followUpVisitAt: string | null;
  timezone: string;
}) {
  const queryClient = useQueryClient();
  const historyQuery = useListQuoteFollowUpUpdates(quoteId, {
    query: { queryKey: getListQuoteFollowUpUpdatesQueryKey(quoteId), refetchOnWindowFocus: true },
  });
  const appointmentsQuery = useListQuoteAppointments({
    query: { queryKey: getListQuoteAppointmentsQueryKey(), refetchOnWindowFocus: true },
  });
  const createUpdate = useCreateQuoteFollowUpUpdate();
  const form = useForm<FollowUpFormValues>({
    resolver: zodResolver(followUpFormSchema),
    defaultValues: {
      followUpStatus,
      visitAt: toDateTimeLocalInTimeZone(followUpVisitAt, timezone),
      note: "",
    },
  });
  const selectedStatus = form.watch("followUpStatus");
  const visitAtValue = form.watch("visitAt");
  const noteValue = form.watch("note");
  const originalVisitAt = toDateTimeLocalInTimeZone(followUpVisitAt, timezone);
  const isUnchanged = selectedStatus === followUpStatus
    && !noteValue.trim()
    && (!visitAtValue || visitAtValue === originalVisitAt);

  useEffect(() => {
    form.reset({
      followUpStatus,
      visitAt: toDateTimeLocalInTimeZone(followUpVisitAt, timezone),
      note: "",
    });
  }, [form, followUpStatus, followUpVisitAt, timezone]);

  const followUpEntries: Array<{ kind: "follow-up"; key: string; createdAt: string; update: QuoteFollowUpUpdate }> =
    (historyQuery.data ?? []).map((update) => ({
      kind: "follow-up",
      key: `follow-up-${update.id}`,
      createdAt: update.createdAt,
      update,
    }));
  const appointmentEntries: Array<{ kind: "appointment"; key: string; createdAt: string; appointment: QuoteAppointment }> =
    (appointmentsQuery.data ?? [])
      .filter((appointment) => appointment.quoteId === quoteId && appointment.appointmentStart)
      .filter((appointment) => !followUpEntries.some(({ update }) =>
        update.visitAt
        && new Date(update.visitAt).getTime() === new Date(appointment.appointmentStart!).getTime(),
      ))
      .map((appointment) => ({
        kind: "appointment",
        key: `appointment-${appointment.id}`,
        createdAt: appointment.bookedAt ?? appointment.updatedAt ?? appointment.createdAt,
        appointment,
      }));
  const timelineEntries = [...followUpEntries, ...appointmentEntries]
    .sort((left, right) => new Date(right.createdAt).getTime() - new Date(left.createdAt).getTime());

  const onSubmit = form.handleSubmit(async (values) => {
    const visitStatus = values.followUpStatus === "visit_scheduled" || values.followUpStatus === "visited";
    const visitAt = visitStatus && values.visitAt
      ? dateTimeLocalInTimeZoneToIso(values.visitAt, timezone)
      : null;
    if (visitStatus && values.visitAt && !visitAt) {
      form.setError("visitAt", {
        type: "validate",
        message: "Esa hora no existe en la zona horaria seleccionada; elige otra.",
      });
      return;
    }

    const data: QuoteFollowUpUpdateInput = {
      followUpStatus: values.followUpStatus,
      visitAt,
      ...(values.note.trim() ? { note: values.note.trim() } : {}),
    };
    try {
      const update = await createUpdate.mutateAsync({ id: quoteId, data });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["/api/quotes"] }),
        queryClient.invalidateQueries({ queryKey: getListQuoteFollowUpUpdatesQueryKey(quoteId) }),
      ]);
      form.reset({
        followUpStatus: update.followUpStatus,
        visitAt: update.followUpStatus === "visit_scheduled" && update.visitAt
          ? toDateTimeLocalInTimeZone(update.visitAt, timezone)
          : "",
        note: "",
      });
      form.clearErrors();
      form.setError("root", { type: "success", message: "Actualización guardada en el historial." });
    } catch (error) {
      if (redirectToQuoteWorkflowOnConflict(error, quoteId)) return;
      form.setError("root", { type: "server", message: "No se pudo guardar la actualización. Inténtalo de nuevo." });
    }
  });

  return (
    <section className="min-w-0 border border-border bg-card p-4 sm:p-5" data-testid={`quote-follow-up-${quoteId}`}>
      <div className="mb-4">
        <p className="text-sm font-bold text-foreground">Qué sigue con esta solicitud</p>
        <p className="mt-1 max-w-3xl text-xs leading-5 text-muted-foreground">
          Aquí actualizas el paso, registras una visita o dejas una nota para el equipo. No envía mensajes al cliente y se guarda sin recargar la página.
        </p>
      </div>

      <Form {...form}>
        <form onSubmit={onSubmit} className="grid min-w-0 gap-4 border border-border bg-background p-4" noValidate>
          <div className="min-w-0">
            <Label htmlFor={`follow-up-status-${quoteId}`}>Paso actual</Label>
            <select
              id={`follow-up-status-${quoteId}`}
              {...form.register("followUpStatus")}
              className="mt-1.5 h-11 w-full border border-border bg-background px-3 text-sm outline-none focus:border-primary"
              data-testid={`select-follow-up-status-${quoteId}`}
            >
              {QUOTE_FOLLOW_UP_STATUSES.map((status) => (
                <option key={status} value={status}>{quoteFollowUpStatusLabels[status]}</option>
              ))}
            </select>
          </div>

          {(selectedStatus === "visit_scheduled" || selectedStatus === "visited") && (
            <div className="min-w-0">
              <Label htmlFor={`follow-up-visit-at-${quoteId}`}>
                {selectedStatus === "visit_scheduled" ? "Fecha y hora de la visita" : "Fecha de la visita"}
              </Label>
              <Input
                id={`follow-up-visit-at-${quoteId}`}
                type="datetime-local"
                {...form.register("visitAt")}
                className="mt-1.5 w-full min-w-0"
                aria-invalid={Boolean(form.formState.errors.visitAt)}
                data-testid={`input-follow-up-visit-at-${quoteId}`}
              />
              <p className="mt-1 text-[10px] text-muted-foreground">
                Zona horaria: {timezone}{selectedStatus === "visited" ? " · si se deja vacío, se registra ahora" : ""}
              </p>
              {form.formState.errors.visitAt && (
                <p className="mt-1 text-xs text-destructive" role="alert">{form.formState.errors.visitAt.message}</p>
              )}
            </div>
          )}

          <div className="min-w-0">
            <Label htmlFor={`follow-up-note-${quoteId}`}>Nota para el equipo (opcional)</Label>
            <Textarea
              id={`follow-up-note-${quoteId}`}
              {...form.register("note")}
              rows={3}
              maxLength={2000}
              placeholder="Ej. Visitamos el sitio; confirmar altura del acceso antes de cerrar el precio."
              className="mt-1.5"
              data-testid={`textarea-follow-up-note-${quoteId}`}
            />
            {form.formState.errors.note && (
              <p className="mt-1 text-xs text-destructive" role="alert">{form.formState.errors.note.message}</p>
            )}
          </div>

          <div className="flex min-w-0 flex-wrap items-center gap-3">
            <Button type="submit" disabled={createUpdate.isPending || isUnchanged} data-testid={`button-save-follow-up-${quoteId}`}>
              {createUpdate.isPending ? "Guardando…" : "Registrar actualización"}
            </Button>
            <span className="min-w-0 break-words text-[10px] text-muted-foreground">
              Cada cambio queda guardado en esta solicitud.
            </span>
          </div>
          {form.formState.errors.root?.message && (
            <p
              className={`break-words text-xs ${form.formState.errors.root.type === "success" ? "text-emerald-600" : "text-destructive"}`}
              role="status"
            >
              {form.formState.errors.root.message}
            </p>
          )}
        </form>
      </Form>

      <div className="mt-5">
        <h3 className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Actividad anterior</h3>
        <p className="mt-1 text-xs text-muted-foreground">Cambios de etapa, visitas y notas guardadas.</p>
        {historyQuery.isLoading && appointmentsQuery.isLoading ? (
          <p className="mt-3 text-sm text-muted-foreground">Cargando historial…</p>
        ) : historyQuery.isError && appointmentsQuery.isError ? (
          <p className="mt-3 text-sm text-destructive" role="alert">No se pudo cargar el historial.</p>
        ) : timelineEntries.length === 0 ? (
          <p className="mt-3 border border-dashed border-border px-4 py-5 text-sm text-muted-foreground">
            Todavía no hay actividad. Después de llamar, anota aquí el resultado; también puedes registrar visitas y cambios de precio.
          </p>
        ) : (
          <ol className="mt-3 min-w-0 space-y-3">
            {timelineEntries.map((entry) => {
              if (entry.kind === "appointment") {
                const { appointment } = entry;
                const normalizedStatus = appointment.status.toLowerCase();
                const appointmentLabel = normalizedStatus === "booked"
                  ? "Visita confirmada"
                  : normalizedStatus.includes("cancel")
                    ? "Visita cancelada"
                    : normalizedStatus.includes("resched")
                      ? "Visita reprogramada"
                      : `Cita · ${appointment.status}`;
                return (
                  <li key={entry.key} className="min-w-0 border-l-2 border-primary/50 bg-secondary/30 px-4 py-3">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <p className="min-w-0 break-words text-sm font-semibold">{appointmentLabel}</p>
                      <time className="max-w-full break-words text-right text-[10px] text-muted-foreground" dateTime={entry.createdAt}>
                        {formatDateTimeInTimeZone(entry.createdAt, timezone)}
                      </time>
                    </div>
                    <p className="mt-2 break-words text-xs font-medium text-primary">
                      Visita: {formatDateTimeInTimeZone(appointment.appointmentStart!, timezone)}
                    </p>
                    {appointment.failureReason && (
                      <p className="mt-2 break-words text-xs text-destructive">{appointment.failureReason}</p>
                    )}
                  </li>
                );
              }
              const { update } = entry;
              return (
                <li key={entry.key} className="min-w-0 border-l-2 border-primary/50 bg-secondary/30 px-4 py-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <p className="min-w-0 break-words text-sm font-semibold">
                      {update.previousFollowUpStatus
                        ? `${quoteFollowUpStatusLabels[update.previousFollowUpStatus as QuoteFollowUpStatus] ?? update.previousFollowUpStatus} → `
                        : ""}
                      {quoteFollowUpStatusLabels[update.followUpStatus as QuoteFollowUpStatus] ?? update.followUpStatus}
                    </p>
                    <time className="max-w-full break-words text-right text-[10px] text-muted-foreground" dateTime={update.createdAt}>
                      {formatDateTimeInTimeZone(update.createdAt, timezone)}
                    </time>
                  </div>
                  {update.recordedBy && <p className="mt-1 break-words text-[10px] text-muted-foreground">Registrado por {update.recordedBy}</p>}
                  {update.visitAt && (
                    <p className="mt-2 break-words text-xs font-medium text-primary">
                      Visita: {formatDateTimeInTimeZone(update.visitAt, timezone)}
                    </p>
                  )}
                  {update.note && <p className="mt-2 break-words whitespace-pre-wrap text-sm leading-6">{update.note}</p>}
                </li>
              );
            })}
          </ol>
        )}
      </div>
    </section>
  );
}