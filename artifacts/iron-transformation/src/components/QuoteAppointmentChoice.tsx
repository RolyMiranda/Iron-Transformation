import { useEffect, useId, useMemo } from "react";
import {
  getGetPublicQuoteAppointmentAvailabilityQueryKey,
  useGetPublicQuoteAppointmentAvailability,
} from "@workspace/api-client-react";
import { CalendarCheck, CalendarDays, Loader2 } from "lucide-react";
import { useTranslation } from "react-i18next";

export type QuoteAppointmentSelection = {
  appointmentPreference: "book" | "coordinate";
  appointmentDate?: string;
  appointmentStartTime?: string;
  appointmentStart?: string;
  timezone?: string;
};

export const DEFAULT_QUOTE_APPOINTMENT_SELECTION: QuoteAppointmentSelection = {
  appointmentPreference: "coordinate",
};

export function isQuoteAppointmentSelectionReady(selection: QuoteAppointmentSelection) {
  return selection.appointmentPreference === "coordinate" ||
    Boolean(selection.appointmentDate && selection.appointmentStartTime);
}

export function quoteAppointmentPayload(selection: QuoteAppointmentSelection) {
  return {
    appointmentPreference: selection.appointmentPreference,
    appointmentDate: selection.appointmentPreference === "book" ? selection.appointmentDate : undefined,
    appointmentStartTime: selection.appointmentPreference === "book" ? selection.appointmentStartTime : undefined,
  };
}

function dateFromKey(value: string) {
  return new Date(`${value}T12:00:00`);
}

function dateLabel(value: string, locale: string) {
  return new Intl.DateTimeFormat(locale, {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  }).format(dateFromKey(value));
}

function dayLabel(value: string, locale: string) {
  return new Intl.DateTimeFormat(locale, {
    weekday: "short",
    month: "short",
    day: "numeric",
  }).format(dateFromKey(value));
}

function timeLabel(value: string, timezone: string, locale: string) {
  return new Intl.DateTimeFormat(locale, {
    hour: "numeric",
    minute: "2-digit",
    timeZone: timezone,
  }).format(new Date(value));
}

export function QuoteAppointmentChoice({
  selection,
  onChange,
  compact = false,
}: {
  selection: QuoteAppointmentSelection;
  onChange: (selection: QuoteAppointmentSelection) => void;
  compact?: boolean;
}) {
  const titleId = useId();
  const { i18n } = useTranslation();
  const isSpanish = i18n.language.toLowerCase().startsWith("es");
  const locale = isSpanish ? "es-US" : "en-US";
  const availability = useGetPublicQuoteAppointmentAvailability({
    query: {
      queryKey: getGetPublicQuoteAppointmentAvailabilityQueryKey(),
      enabled: selection.appointmentPreference === "book",
      refetchOnWindowFocus: true,
      staleTime: 0,
    },
  });
  const availableDays = useMemo(() => availability.data?.days ?? [], [availability.data?.days]);
  const selectedDay = availableDays.find((day) => day.date === selection.appointmentDate) ?? null;
  const selectedSlot = selectedDay?.slots.find((slot) => slot.startTime === selection.appointmentStartTime) ?? null;
  const timezone = availability.data?.timezone ?? selection.timezone ?? "America/New_York";

  useEffect(() => {
    if (selection.appointmentPreference !== "book" || availability.isLoading || availability.isError) return;
    if (!selection.appointmentDate) return;
    const day = availableDays.find((item) => item.date === selection.appointmentDate);
    if (!day) {
      onChange({ appointmentPreference: "book" });
      return;
    }
    if (selection.appointmentStartTime && !day.slots.some((slot) => slot.startTime === selection.appointmentStartTime)) {
      onChange({ appointmentPreference: "book", appointmentDate: day.date });
    }
  }, [
    availability.isError,
    availability.isLoading,
    availableDays,
    onChange,
    selection.appointmentDate,
    selection.appointmentPreference,
    selection.appointmentStartTime,
  ]);

  const choosePreference = (appointmentPreference: "book" | "coordinate") => {
    if (selection.appointmentPreference === appointmentPreference) return;
    onChange({ appointmentPreference });
  };

  return (
    <section
      aria-labelledby={titleId}
      className={`border border-border bg-card ${compact ? "p-4" : "p-5 sm:p-6"}`}
      data-testid="quote-appointment-choice"
    >
      <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.16em] text-primary">
        <CalendarDays className="h-4 w-4" />
        <h3 id={titleId}>{isSpanish ? "Visita al lugar" : "Site visit"}</h3>
      </div>
      <p className="mt-3 text-xs leading-5 text-muted-foreground">
        {isSpanish
          ? "Nuestro equipo te llamará dentro de las próximas 24 horas hábiles para coordinar o confirmar la visita, de lunes a viernes, de 8:15 a. m. a 5:00 p. m., hora del Este. Puedes proponer un horario abajo; quedará apartado hasta que lo confirmemos por teléfono. No hacemos llamadas los fines de semana."
          : "Our team will call within the next 24 business hours to coordinate or confirm your site visit, Monday–Friday, 8:15 AM–5:00 PM Eastern. You can propose a time below; we’ll hold it until we confirm by phone. We do not call on weekends."}
      </p>

      <div className="mt-4">
        {selection.appointmentPreference === "book" ? (
          <button
            type="button"
            aria-expanded="true"
            aria-controls={`${titleId}-calendar`}
            onClick={() => choosePreference("coordinate")}
            className="min-h-10 border border-border bg-background px-3 py-2 text-xs font-semibold text-foreground transition-colors hover:border-primary"
          >
            {isSpanish ? "Quitar el horario propuesto" : "Remove proposed time"}
          </button>
        ) : (
          <button
            type="button"
            aria-expanded="false"
            aria-controls={`${titleId}-calendar`}
            onClick={() => choosePreference("book")}
            className="min-h-10 border border-border bg-background px-3 py-2 text-xs font-semibold text-foreground transition-colors hover:border-primary"
          >
            {isSpanish ? "Proponer un horario de visita (opcional)" : "Propose a site-visit time (optional)"}
          </button>
        )}
      </div>

      {selection.appointmentPreference === "book" && (
        <div id={`${titleId}-calendar`} className="mt-4 border-t border-border pt-4">
          {availability.isLoading && (
            <div className="flex items-center gap-2 py-4 text-sm text-muted-foreground" role="status">
              <Loader2 className="h-4 w-4 animate-spin text-primary" />
              {isSpanish ? "Consultando horarios disponibles…" : "Checking available times…"}
            </div>
          )}
          {availability.isError && (
            <p className="py-2 text-sm leading-5 text-muted-foreground" role="status">
              {isSpanish
                ? "No pudimos cargar el calendario. Puedes enviar la cotización sin proponer un horario; nuestro equipo te llamará para coordinar la visita."
                : "We could not load the calendar. You can submit without proposing a time; our team will call to coordinate the visit."}
            </p>
          )}
          {!availability.isLoading && !availability.isError && availableDays.length === 0 && (
            <p className="py-2 text-sm leading-5 text-muted-foreground" role="status">
              {isSpanish
                ? "No hay horarios abiertos ahora. Quita la propuesta para enviar la cotización; nuestro equipo te llamará para coordinar la visita."
                : "There are no open times right now. Remove the proposal to submit; our team will call to coordinate the visit."}
            </p>
          )}
          {!availability.isLoading && !availability.isError && availableDays.length > 0 && (
            <div className="grid gap-5 md:grid-cols-2">
              <div>
                <div className="mb-2 text-[10px] font-bold uppercase tracking-[0.14em] text-muted-foreground">
                  {isSpanish ? "1. Selecciona un día" : "1. Choose a day"}
                </div>
                <div className="flex flex-wrap gap-2">
                  {availableDays.map((day) => (
                    <button
                      key={day.date}
                      type="button"
                      aria-pressed={selection.appointmentDate === day.date}
                      onClick={() => onChange({ appointmentPreference: "book", appointmentDate: day.date })}
                      className={`min-h-10 border px-3 py-2 text-xs font-semibold capitalize transition-colors ${
                        selection.appointmentDate === day.date
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-border bg-background text-foreground hover:border-primary"
                      }`}
                    >
                      {dayLabel(day.date, locale)}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <div className="mb-2 text-[10px] font-bold uppercase tracking-[0.14em] text-muted-foreground">
                  {isSpanish ? "2. Selecciona una hora" : "2. Choose a time"}
                </div>
                {selectedDay?.slots.length ? (
                  <div className="grid grid-cols-2 gap-2">
                    {selectedDay.slots.map((slot) => (
                      <button
                        key={`${slot.date}-${slot.startTime}`}
                        type="button"
                        aria-pressed={selection.appointmentStartTime === slot.startTime}
                        onClick={() => onChange({
                          appointmentPreference: "book",
                          appointmentDate: slot.date,
                          appointmentStartTime: slot.startTime,
                          appointmentStart: slot.start,
                          timezone,
                        })}
                        className={`min-h-10 border px-3 py-2 text-sm font-semibold transition-colors ${
                          selection.appointmentStartTime === slot.startTime
                            ? "border-primary bg-primary text-primary-foreground"
                            : "border-border bg-background text-foreground hover:border-primary"
                        }`}
                      >
                        {timeLabel(slot.start, timezone, locale)}
                      </button>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm leading-5 text-muted-foreground">
                    {isSpanish ? "Selecciona un día para ver las horas." : "Choose a day to see available times."}
                  </p>
                )}
              </div>
            </div>
          )}
          {selectedSlot && selection.appointmentDate && selection.appointmentStart && (
            <div className="mt-4 flex items-start gap-3 border border-primary/40 bg-primary/5 p-3 text-sm" role="status">
              <CalendarCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
              <div>
                <div className="font-semibold">{isSpanish ? "Horario propuesto" : "Proposed visit time"}</div>
                <div className="mt-1 text-muted-foreground">
                  {dateLabel(selection.appointmentDate, locale)} · {timeLabel(selection.appointmentStart, timezone, locale)}
                </div>
              </div>
            </div>
          )}
          {selection.appointmentPreference === "book" && !selection.appointmentStartTime &&
            !availability.isLoading && !availability.isError && availableDays.length > 0 && (
              <p className="mt-3 text-xs font-semibold text-muted-foreground" role="status">
                {isSpanish
                  ? "Elige un día y una hora, o quita la propuesta para enviar sin horario."
                  : "Choose a day and time, or remove the proposal to submit without a preferred time."}
              </p>
            )}
        </div>
      )}
    </section>
  );
}

export function QuoteAppointmentFollowUp({
  selection,
  className = "",
}: {
  selection: QuoteAppointmentSelection;
  className?: string;
}) {
  const { i18n } = useTranslation();
  const isSpanish = i18n.language.toLowerCase().startsWith("es");
  const locale = isSpanish ? "es-US" : "en-US";
  const requestedTime = selection.appointmentPreference === "book" &&
    selection.appointmentDate &&
    selection.appointmentStart &&
    selection.timezone;

  return (
    <div className={`border border-border bg-card p-4 text-left ${className}`} role="status" aria-live="polite">
      {requestedTime ? (
        <>
          <div className="text-[10px] font-bold uppercase tracking-[0.15em] text-primary">
            {isSpanish ? "Solicitud de visita recibida" : "Visit request received"}
          </div>
          <div className="mt-2 text-sm font-semibold text-foreground">
            {dateLabel(selection.appointmentDate!, locale)} · {timeLabel(selection.appointmentStart!, selection.timezone!, locale)}
          </div>
          <p className="mt-2 text-xs leading-5 text-muted-foreground">
            {isSpanish
              ? "Apartamos este horario. Nuestro equipo te llamará dentro de las próximas 24 horas hábiles para confirmarlo, de lunes a viernes, de 8:15 a. m. a 5:00 p. m., hora del Este. No hacemos llamadas los fines de semana."
              : "We’ve held this time. Our team will call within the next 24 business hours to confirm it, Monday–Friday, 8:15 AM–5:00 PM Eastern. We do not call on weekends."}
          </p>
        </>
      ) : (
        <>
          <div className="text-[10px] font-bold uppercase tracking-[0.15em] text-primary">
            {isSpanish ? "Siguiente paso" : "Next step"}
          </div>
          <p className="mt-2 text-xs leading-5 text-muted-foreground">
            {isSpanish
              ? "Nuestro equipo te llamará dentro de las próximas 24 horas hábiles, de lunes a viernes, de 8:15 a. m. a 5:00 p. m., hora del Este, para coordinar la visita. No hacemos llamadas los fines de semana."
              : "Our team will call within the next 24 business hours, Monday–Friday, 8:15 AM–5:00 PM Eastern, to coordinate your visit. We do not call on weekends."}
          </p>
        </>
      )}
    </div>
  );
}