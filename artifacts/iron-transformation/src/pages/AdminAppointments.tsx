import { useEffect, useMemo, useState } from 'react';
import { CalendarDays, Check, Clock3, ExternalLink, Mail, Pencil, RefreshCw, Save, Settings2, Trash2, Users, X } from 'lucide-react';
import {
  useCancelQuoteAppointment,
  useGetQuoteAppointmentConfig,
  useListGoogleAppointmentCalendars,
  useListGoogleAppointmentEvents,
  useListQuoteAppointments,
  usePermanentlyDeleteCancelledQuoteAppointment,
  useRescheduleQuoteAppointment,
  useSendQuoteAppointmentInvite,
  useSyncGoogleAppointmentCalendar,
  useUpdateQuoteAppointmentConfig,
} from '@workspace/api-client-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Calendar } from '@/components/ui/calendar';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';

const statusLabel: Record<string, string> = {
  queued: 'En cola',
  sending: 'Enviando invitación',
  pending: 'Pendiente',
  sent: 'Invitación enviada',
  invited: 'Invitada',
  booked: 'Confirmada',
  failed: 'Error',
  skipped: 'Omitida',
  cancelled: 'Cancelada',
};

const formatDate = (value: string | null | undefined, timezone?: string) =>
  value ? new Intl.DateTimeFormat('es-US', {
    dateStyle: 'medium',
    timeStyle: 'short',
    ...(timezone ? { timeZone: timezone } : {}),
  }).format(new Date(value)) : '—';

function dateKeyFromInstant(value: string, timezone: string) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date(value));
  const values = Object.fromEntries(parts.filter((part) => part.type !== 'literal').map((part) => [part.type, part.value]));
  return `${values.year}-${values.month}-${values.day}`;
}

function dateKeyFromDate(value: Date) {
  return `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, '0')}-${String(value.getDate()).padStart(2, '0')}`;
}

function dateFromKey(value: string) {
  return new Date(`${value}T12:00:00`);
}

function formatDateKey(value: string) {
  const formatted = new Intl.DateTimeFormat('es-US', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    timeZone: 'UTC',
  }).format(new Date(`${value}T12:00:00Z`));
  return formatted.charAt(0).toUpperCase() + formatted.slice(1);
}

function formatAppointmentTime(value: string, timezone: string) {
  return new Intl.DateTimeFormat('es-US', {
    hour: 'numeric',
    minute: '2-digit',
    timeZone: timezone,
  }).format(new Date(value));
}

function timeInputFromInstant(value: string, timezone: string) {
  const parts = new Intl.DateTimeFormat('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
    timeZone: timezone,
  }).formatToParts(new Date(value));
  const values = Object.fromEntries(parts.filter((part) => part.type !== 'literal').map((part) => [part.type, part.value]));
  return `${values.hour}:${values.minute}`;
}

export default function AdminAppointments() {
  const rawRequestedQuoteId = Number(new URLSearchParams(window.location.search).get('quoteId'));
  const requestedQuoteId = Number.isSafeInteger(rawRequestedQuoteId) && rawRequestedQuoteId > 0
    ? rawRequestedQuoteId
    : null;
  const appointments = useListQuoteAppointments();
  const configQuery = useGetQuoteAppointmentConfig();
  const calendarsQuery = useListGoogleAppointmentCalendars();
  const updateConfig = useUpdateQuoteAppointmentConfig();
  const sendInvite = useSendQuoteAppointmentInvite();
  const rescheduleAppointment = useRescheduleQuoteAppointment();
  const cancelAppointment = useCancelQuoteAppointment();
  const deleteCancelledAppointment = usePermanentlyDeleteCancelledQuoteAppointment();
  const syncCalendar = useSyncGoogleAppointmentCalendar();
  const [config, setConfig] = useState(configQuery.data);
  const [saved, setSaved] = useState(false);
  const [actionError, setActionError] = useState('');
  const [syncMessage, setSyncMessage] = useState('');
  const [searchTerm, setSearchTerm] = useState(() => requestedQuoteId === null ? '' : `#${requestedQuoteId}`);
  const [editing, setEditing] = useState<{ id: number; date: string; startTime: string } | null>(null);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [calendarMonth, setCalendarMonth] = useState(() => new Date());
  const calendarQueryRange = useMemo(() => ({
    startDate: dateKeyFromDate(new Date(calendarMonth.getFullYear(), calendarMonth.getMonth(), 1)),
    endDate: dateKeyFromDate(new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() + 1, 1)),
  }), [calendarMonth]);
  const calendarEventsQuery = useListGoogleAppointmentEvents(calendarQueryRange, {
    query: {
      queryKey: ['/api/admin/appointments/google-events', calendarQueryRange],
      enabled: Boolean(config?.googleCalendarSyncEnabled),
      staleTime: 0,
    },
  });

  useEffect(() => {
    if (configQuery.data) {
      setConfig(configQuery.data);
      setSaved(true);
    }
  }, [configQuery.data]);

  const records = appointments.data ?? [];
  const timezone = config?.timezone || 'America/New_York';
  const knownCalendarEventIds = useMemo(
    () => new Set((appointments.data ?? []).map((item) => item.calendarEventId).filter((id): id is string => Boolean(id))),
    [appointments.data],
  );
  const googleCalendarRecords = config?.googleCalendarSyncEnabled
    ? (calendarEventsQuery.data ?? []).filter((event) => !knownCalendarEventIds.has(event.id))
    : [];
  const confirmedRecords = useMemo(
    () => records.filter((item) => item.status === 'booked' && item.appointmentStart),
    [records],
  );
  const bookedDateKeys = useMemo(
    () => Array.from(new Set(confirmedRecords.map((item) => dateKeyFromInstant(item.appointmentStart!, timezone)))).sort(),
    [confirmedRecords, timezone],
  );
  const externalDateKeys = useMemo(
    () => Array.from(new Set(googleCalendarRecords.map((event) => dateKeyFromInstant(event.start, timezone)))).sort(),
    [googleCalendarRecords, timezone],
  );
  const bookedCalendarDates = useMemo(
    () => bookedDateKeys.map(dateFromKey),
    [bookedDateKeys],
  );
  const externalCalendarDates = useMemo(
    () => externalDateKeys.map(dateFromKey),
    [externalDateKeys],
  );
  const selectedAppointments = useMemo(
    () => confirmedRecords.filter((item) => selectedDate && dateKeyFromInstant(item.appointmentStart!, timezone) === selectedDate),
    [confirmedRecords, selectedDate, timezone],
  );
  const selectedGoogleEvents = useMemo(
    () => googleCalendarRecords.filter((event) => selectedDate && dateKeyFromInstant(event.start, timezone) === selectedDate),
    [googleCalendarRecords, selectedDate, timezone],
  );
  const bookedCount = confirmedRecords.length;
  const visibleRecords = useMemo(() => {
    const query = searchTerm.trim().toLocaleLowerCase();
    if (!query) return records;
    if (requestedQuoteId !== null && query === `#${requestedQuoteId}`) {
      return records.filter((item) => item.quoteId === requestedQuoteId);
    }
    return records.filter((item) => [
      item.quote.customerName,
      item.quote.customerEmail ?? '',
      item.quote.projectType,
      item.quote.city ?? '',
      item.quote.siteAddress ?? '',
      `#${item.quoteId}`,
      statusLabel[item.status] ?? item.status,
    ].some((value) => value.toLocaleLowerCase().includes(query)));
  }, [records, requestedQuoteId, searchTerm]);

  useEffect(() => {
    if (!selectedDate && appointments.data) {
      const initialDate = bookedDateKeys[0] || dateKeyFromDate(new Date());
      setSelectedDate(initialDate);
      setCalendarMonth(dateFromKey(initialDate));
    }
  }, [appointments.data, bookedDateKeys, selectedDate]);

  useEffect(() => {
    if (requestedQuoteId === null || !appointments.data) return;
    const appointment = appointments.data.find((item) => item.quoteId === requestedQuoteId);
    if (!appointment?.appointmentStart) return;
    const requestedDate = dateKeyFromInstant(appointment.appointmentStart, timezone);
    setSelectedDate(requestedDate);
    setCalendarMonth(dateFromKey(requestedDate));
  }, [appointments.data, requestedQuoteId, timezone]);

  const updateField = (field: keyof NonNullable<typeof config>, value: string | boolean | number) => {
    setConfig((current) => current ? { ...current, [field]: value } : current);
    setSaved(false);
  };

  const saveConfig = (event: React.FormEvent) => {
    event.preventDefault();
    if (!config) return;
    setActionError('');
    updateConfig.mutate({ data: config }, {
      onSuccess: (next) => {
        setConfig(next);
        setSaved(true);
        void calendarEventsQuery.refetch();
      },
      onError: (error) => setActionError(error instanceof Error ? error.message : 'No se pudo guardar la configuración.'),
    });
  };

  const invite = (quoteId: number) => {
    setActionError('');
    setSyncMessage('');
    sendInvite.mutate({ quoteId }, {
      onSuccess: () => appointments.refetch(),
      onError: (error) => setActionError(error instanceof Error ? error.message : 'No se pudo enviar la invitación.'),
    });
  };

  const submitReschedule = (event: React.FormEvent) => {
    event.preventDefault();
    if (!editing) return;
    setActionError('');
    setSyncMessage('');
    rescheduleAppointment.mutate({
      appointmentId: editing.id,
      data: { date: editing.date, startTime: editing.startTime },
    }, {
      onSuccess: async (updated) => {
        setEditing(null);
        if (updated.failureReason) setActionError(updated.failureReason);
        await Promise.all([appointments.refetch(), calendarEventsQuery.refetch()]);
      },
      onError: (error) => setActionError(error instanceof Error ? error.message : 'No se pudo cambiar el horario.'),
    });
  };

  const removeAppointment = (id: number, customerName: string, alreadyCancelled = false, isBooked = true) => {
    const confirmation = isBooked
      ? `¿Cancelar la visita de ${customerName}? La cita se quitará del calendario y el historial se conservará.`
      : `¿Quitar la invitación de ${customerName}? El enlace de reserva dejará de funcionar.`;
    if (!alreadyCancelled && !window.confirm(confirmation)) return;
    setActionError('');
    setSyncMessage('');
    cancelAppointment.mutate({ appointmentId: id }, {
      onSuccess: async (updated) => {
        setEditing(null);
        if (updated.failureReason) setActionError(updated.failureReason);
        await Promise.all([appointments.refetch(), calendarEventsQuery.refetch()]);
      },
      onError: (error) => setActionError(error instanceof Error ? error.message : 'No se pudo cancelar la cita.'),
    });
  };

  const permanentlyDeleteAppointment = (id: number, customerName: string) => {
    const confirmation = `¿Eliminar definitivamente el registro cancelado de ${customerName}? Esta acción no se puede deshacer.`;
    if (!window.confirm(confirmation)) return;
    setActionError('');
    setSyncMessage('');
    deleteCancelledAppointment.mutate({ appointmentId: id }, {
      onSuccess: async () => {
        setSyncMessage(`Se eliminó definitivamente el registro de ${customerName}.`);
        await Promise.all([appointments.refetch(), calendarEventsQuery.refetch()]);
      },
      onError: (error) => setActionError(error instanceof Error ? error.message : 'No se pudo borrar permanentemente la cita.'),
    });
  };

  const synchronizeCalendar = () => {
    setActionError('');
    setSyncMessage('');
    syncCalendar.mutate(undefined, {
      onSuccess: async (result) => {
        setSyncMessage(`${result.synced} citas sincronizadas · ${result.failed} con error.`);
        await Promise.all([appointments.refetch(), calendarEventsQuery.refetch()]);
      },
      onError: (error) => setActionError(error instanceof Error ? error.message : 'No se pudo sincronizar Google Calendar.'),
    });
  };

  const refreshSchedule = () => {
    void Promise.all([appointments.refetch(), calendarEventsQuery.refetch()]);
  };

  return (
    <div className="admin-dashboard admin-shell min-h-[100dvh] w-full min-w-0 bg-background px-4 py-6 text-foreground sm:px-8 sm:py-10">
      <main className="mx-auto w-full max-w-none min-w-0 space-y-6">
        <header className="flex flex-col gap-4 border-b border-border pb-6 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="label-eyebrow text-muted-foreground">Operaciones · Laura</p>
            <h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">Visitas de sitio</h1>
            <p className="mt-2 max-w-3xl text-sm text-muted-foreground">Agenda, clientes e invitaciones en un solo espacio. Los cambios se reflejan en la reserva y en Google Calendar.</p>
          </div>
          <div className="flex flex-wrap gap-2 font-mono text-xs text-muted-foreground">
            <span className="border border-border bg-card px-3 py-2"><Users className="mr-2 inline size-4" />{records.length} registros</span>
            <span className="border border-border bg-card px-3 py-2"><Check className="mr-2 inline size-4" />{bookedCount} confirmadas</span>
          </div>
        </header>

        {actionError && <Alert variant="destructive"><AlertTitle>{actionError.startsWith('Google Calendar:') ? 'Cita actualizada; Google Calendar requiere atención' : 'Algo salió mal'}</AlertTitle><AlertDescription>{actionError}</AlertDescription></Alert>}
        {syncMessage && <Alert><AlertTitle>Operación completada</AlertTitle><AlertDescription>{syncMessage}</AlertDescription></Alert>}

        <Card className="rounded-none border-border bg-card">
          <CardHeader className="flex-col gap-4 border-b border-border sm:flex-row sm:items-start sm:justify-between">
            <div>
              <CardTitle className="flex items-center gap-2 text-lg"><CalendarDays className="size-5 text-primary" />Calendario de visitas</CardTitle>
              <CardDescription>Consulta reservas del sitio y eventos de tu calendario de Google.</CardDescription>
            </div>
            <Button variant="outline" size="sm" onClick={refreshSchedule} disabled={appointments.isFetching || calendarEventsQuery.isFetching}>
              <RefreshCw className={`size-4 ${calendarEventsQuery.isFetching ? 'animate-spin' : ''}`} />Actualizar
            </Button>
          </CardHeader>
          <CardContent className="p-0">
            {appointments.isLoading ? <div className="grid gap-6 p-6 lg:grid-cols-[minmax(320px,0.85fr)_minmax(0,1.15fr)]"><Skeleton className="h-[26rem] w-full" /><Skeleton className="h-[26rem] w-full" /></div> :
              appointments.isError ? <div className="p-10 text-center text-sm text-destructive"><p>No se pudieron cargar las citas.</p><Button className="mt-3" variant="outline" onClick={() => appointments.refetch()}>Reintentar</Button></div> :
                <div className="grid min-w-0 lg:grid-cols-[minmax(320px,0.85fr)_minmax(0,1.15fr)]">
                  <div className="border-b border-border p-4 sm:p-6 lg:border-b-0 lg:border-r">
                    <div className="mb-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-muted-foreground">
                      <span className="inline-flex items-center gap-2"><span className="size-2 rounded-full bg-primary" />Visita confirmada</span>
                      <span className="inline-flex items-center gap-2"><span className="size-2 rounded-full bg-amber-500" />Evento de Google Calendar</span>
                      <span>Máximo: una por la mañana y una por la tarde</span>
                    </div>
                    {calendarEventsQuery.isError && <Alert className="mb-4" variant="destructive">
                      <AlertTitle>No se pudieron cargar los eventos de Google Calendar</AlertTitle>
                      <AlertDescription>Revisa la conexión de Google y el calendario seleccionado, y pulsa Actualizar para intentarlo de nuevo.</AlertDescription>
                    </Alert>}
                    {!config?.googleCalendarSyncEnabled && <p className="mb-4 border border-border bg-muted/40 p-3 text-xs text-muted-foreground">La consulta de Google Calendar está desactivada en la configuración.</p>}
                    <div className="flex min-w-0 justify-center overflow-x-auto border border-border bg-background p-2 sm:p-4">
                      <Calendar
                        mode="single"
                        month={calendarMonth}
                        onMonthChange={setCalendarMonth}
                        selected={selectedDate ? dateFromKey(selectedDate) : undefined}
                        onSelect={(date) => {
                          if (!date) return;
                          setSelectedDate(dateKeyFromDate(date));
                          setCalendarMonth(new Date(date.getFullYear(), date.getMonth(), 1));
                        }}
                        modifiers={{ booked: bookedCalendarDates, external: externalCalendarDates }}
                        modifiersClassNames={{ booked: 'bg-primary/10', external: 'border border-amber-500/60 bg-amber-500/10' }}
                        aria-label="Calendario de visitas confirmadas"
                        className="w-full max-w-xl [--cell-size:clamp(2.55rem,4vw,4rem)]"
                        formatters={{
                          formatCaption: (date) => {
                            const value = new Intl.DateTimeFormat('es-US', { month: 'long', year: 'numeric' }).format(date);
                            return value.charAt(0).toUpperCase() + value.slice(1);
                          },
                          formatWeekdayName: (date) => new Intl.DateTimeFormat('es-US', { weekday: 'short' }).format(date),
                        }}
                      />
                    </div>
                  </div>
                  <div className="p-4 sm:p-6">
                    <div className="border-b border-border pb-4">
                      <p className="label-eyebrow text-muted-foreground">Agenda del día</p>
                      <h2 className="mt-2 text-xl font-semibold">{selectedDate ? formatDateKey(selectedDate) : 'Selecciona una fecha'}</h2>
                      <p className="mt-1 text-sm text-muted-foreground">{selectedAppointments.length} reservas · {selectedGoogleEvents.length} eventos externos</p>
                    </div>
                    {selectedAppointments.length > 0 || selectedGoogleEvents.length > 0 ? <div className="mt-5 space-y-3">
                      {selectedAppointments.map((item) => <article key={item.id} className="min-w-0 border border-primary/40 bg-primary/5 p-4">
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="min-w-0">
                            <p className="flex items-center gap-2 font-semibold"><Clock3 className="size-4 shrink-0 text-primary" />{formatAppointmentTime(item.appointmentStart!, timezone)}</p>
                            <h3 className="mt-3 break-words text-lg">{item.quote.customerName}</h3>
                          </div>
                          <Badge>Confirmada</Badge>
                        </div>
                        <p className="mt-1 text-sm text-muted-foreground">{item.quote.projectType}</p>
                        <p className="mt-3 break-words text-xs text-muted-foreground">{item.quote.siteAddress ?? item.quote.city ?? 'Ubicación pendiente'}</p>
                        {item.quote.customerEmail && <p className="mt-1 flex items-center gap-1.5 break-all text-xs text-muted-foreground"><Mail className="size-3 shrink-0" />{item.quote.customerEmail}</p>}
                        <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-border/70 pt-3">
                          <Button size="sm" variant="outline" onClick={() => setEditing({
                            id: item.id,
                            date: dateKeyFromInstant(item.appointmentStart!, timezone),
                            startTime: timeInputFromInstant(item.appointmentStart!, timezone),
                          })}><Pencil className="size-4" />Cambiar horario</Button>
                          <Button size="sm" variant="destructive" onClick={() => removeAppointment(item.id, item.quote.customerName)} disabled={cancelAppointment.isPending}>
                            <Trash2 className="size-4" />Cancelar cita
                          </Button>
                          {item.calendarEventUrl && <a className="inline-flex min-h-9 items-center gap-1.5 px-2 text-xs font-medium text-primary underline-offset-4 hover:underline" href={item.calendarEventUrl} target="_blank" rel="noreferrer">
                            <ExternalLink className="size-3.5" />Abrir Calendar
                          </a>}
                          {!item.calendarEventId && config?.googleCalendarSyncEnabled && <span className="text-xs text-muted-foreground">Pendiente de sincronizar</span>}
                        </div>
                        {editing?.id === item.id && <form className="mt-4 grid gap-3 border-t border-border/70 pt-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]" onSubmit={submitReschedule}>
                          <div><Label htmlFor={`appointment-date-${item.id}`}>Nueva fecha</Label><Input id={`appointment-date-${item.id}`} type="date" required value={editing.date} onChange={(event) => setEditing({ ...editing, date: event.target.value })} className="mt-1.5" /></div>
                          <div><Label htmlFor={`appointment-time-${item.id}`}>Hora · {timezone}</Label><Input id={`appointment-time-${item.id}`} type="time" required value={editing.startTime} onChange={(event) => setEditing({ ...editing, startTime: event.target.value })} className="mt-1.5" /></div>
                          <div className="flex items-end gap-2">
                            <Button type="submit" size="sm" disabled={rescheduleAppointment.isPending}>
                              <Save className="size-4" />{rescheduleAppointment.isPending ? 'Guardando…' : 'Guardar'}
                            </Button>
                            <Button type="button" size="icon" variant="ghost" aria-label="Cerrar edición" onClick={() => setEditing(null)}><X className="size-4" /></Button>
                          </div>
                        </form>}
                        {item.failureReason && <p className="mt-3 break-words border-t border-border/70 pt-3 text-xs text-destructive">{item.failureReason}</p>}
                      </article>)}
                      {selectedGoogleEvents.map((event) => <article key={`google-${event.id}`} className="min-w-0 border border-amber-500/50 bg-amber-500/5 p-4">
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="min-w-0">
                            <p className="flex items-center gap-2 font-semibold">
                              <Clock3 className="size-4 shrink-0 text-amber-600" />
                              {event.allDay ? 'Todo el día' : `${formatAppointmentTime(event.start, timezone)} – ${formatAppointmentTime(event.end, timezone)}`}
                            </p>
                            <h3 className="mt-3 break-words text-lg">{event.summary}</h3>
                          </div>
                          <Badge variant="outline">Google Calendar</Badge>
                        </div>
                        {event.location && <p className="mt-3 break-words text-xs text-muted-foreground">{event.location}</p>}
                        {event.htmlLink && <a className="mt-3 inline-flex min-h-9 items-center gap-1.5 text-xs font-medium text-primary underline-offset-4 hover:underline" href={event.htmlLink} target="_blank" rel="noreferrer">
                          <ExternalLink className="size-3.5" />Abrir en Google Calendar
                        </a>}
                      </article>)}
                    </div> : <div className="mt-8 border border-dashed border-border p-8 text-center">
                      <CalendarDays className="mx-auto size-8 text-muted-foreground" />
                      <p className="mt-3 font-medium">No hay visitas ni eventos este día</p>
                      <p className="mt-1 text-sm text-muted-foreground">Las fechas ocupadas se resaltan según el tipo de evento.</p>
                    </div>}
                  </div>
                </div>}
          </CardContent>
        </Card>

        <section className="grid min-w-0 gap-6">
          <Card className="rounded-none border-border bg-card">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg"><Settings2 className="size-5 text-primary" />Configuración de reservas</CardTitle>
              <CardDescription>Estos horarios determinan las opciones que reciben los clientes.</CardDescription>
            </CardHeader>
            <CardContent>
              {configQuery.isLoading ? <div className="space-y-3"><Skeleton className="h-10 w-full" /><Skeleton className="h-10 w-full" /><Skeleton className="h-10 w-full" /> </div> :
                configQuery.isError ? <div className="space-y-3 text-sm text-destructive"><p>No se pudo cargar la configuración.</p><Button variant="outline" onClick={() => configQuery.refetch()}><RefreshCw className="size-4" />Reintentar</Button></div> :
                  config && <form className="space-y-4" onSubmit={saveConfig}>
                    <label className="flex items-center justify-between border border-border bg-background p-3 text-sm"><span><strong className="block">Reservas activas</strong><span className="text-xs text-muted-foreground">Permitir que los clientes elijan una hora.</span></span><input type="checkbox" checked={config.enabled} onChange={(event) => updateField('enabled', event.target.checked)} className="size-4 accent-[hsl(var(--primary))]" /></label>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div><Label htmlFor="timezone">Zona horaria</Label><Input id="timezone" value={config.timezone} onChange={(event) => updateField('timezone', event.target.value)} className="mt-2" /></div>
                      <div><Label htmlFor="duration">Duración (minutos)</Label><Input id="duration" type="number" min="30" max="240" step="15" value={config.durationMinutes} onChange={(event) => updateField('durationMinutes', Number(event.target.value))} className="mt-2" /></div>
                      <div><Label htmlFor="morningStart">Mañana · inicio</Label><Input id="morningStart" type="time" value={config.morningStart} onChange={(event) => updateField('morningStart', event.target.value)} className="mt-2" /></div>
                      <div><Label htmlFor="morningEnd">Mañana · cierre</Label><Input id="morningEnd" type="time" value={config.morningEnd} onChange={(event) => updateField('morningEnd', event.target.value)} className="mt-2" /></div>
                      <div><Label htmlFor="afternoonStart">Tarde · inicio</Label><Input id="afternoonStart" type="time" value={config.afternoonStart} onChange={(event) => updateField('afternoonStart', event.target.value)} className="mt-2" /></div>
                      <div><Label htmlFor="afternoonEnd">Tarde · cierre</Label><Input id="afternoonEnd" type="time" value={config.afternoonEnd} onChange={(event) => updateField('afternoonEnd', event.target.value)} className="mt-2" /></div>
                      <div><Label htmlFor="gap">Separación entre visitas (min.)</Label><Input id="gap" type="number" min="0" step="15" value={config.minimumGapMinutes} onChange={(event) => updateField('minimumGapMinutes', Number(event.target.value))} className="mt-2" /></div>
                      <div><Label htmlFor="days">Días ofrecidos</Label><Input id="days" type="number" min="1" max="90" value={config.daysToOffer} onChange={(event) => updateField('daysToOffer', Number(event.target.value))} className="mt-2" /></div>
                    </div>
                    <div className="space-y-4 border border-border bg-background p-4">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <h3 className="font-semibold">Google Calendar</h3>
                          <p className="mt-1 text-xs text-muted-foreground">Bloquea eventos ocupados y sincroniza las citas confirmadas.</p>
                        </div>
                        <Badge variant={config.googleCalendarSyncEnabled ? 'default' : 'secondary'}>{config.googleCalendarSyncEnabled ? 'Sincronización activa' : 'Desactivada'}</Badge>
                      </div>
                      <label className="flex items-center justify-between gap-4 border border-border p-3 text-sm">
                        <span><strong className="block">Sincronizar citas</strong><span className="text-xs text-muted-foreground">Las reservas nuevas y los cambios se reflejan en Calendar.</span></span>
                        <input type="checkbox" checked={config.googleCalendarSyncEnabled} onChange={(event) => updateField('googleCalendarSyncEnabled', event.target.checked)} className="size-4 shrink-0 accent-[hsl(var(--primary))]" />
                      </label>
                      <div>
                        <Label htmlFor="google-calendar">Calendario de destino</Label>
                        <select id="google-calendar" value={config.googleCalendarId} onChange={(event) => updateField('googleCalendarId', event.target.value)} className="mt-2 h-10 w-full border border-input bg-background px-3 text-sm">
                          {!calendarsQuery.data?.some((calendar) => calendar.id === config.googleCalendarId) && <option value={config.googleCalendarId}>{config.googleCalendarId === 'primary' ? 'Mi calendario principal' : config.googleCalendarId}</option>}
                          {(calendarsQuery.data ?? []).map((calendar) => <option key={calendar.id} value={calendar.id}>{calendar.summary}{calendar.primary ? ' · Principal' : ''}</option>)}
                        </select>
                        {calendarsQuery.isLoading && <p className="mt-1 text-xs text-muted-foreground">Consultando calendarios conectados…</p>}
                        {calendarsQuery.isError && <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-destructive">
                          <span>No se pudieron cargar los calendarios.</span>
                          <Button type="button" size="sm" variant="outline" onClick={() => calendarsQuery.refetch()} disabled={calendarsQuery.isFetching}><RefreshCw className="size-3.5" />Reintentar</Button>
                        </div>}
                      </div>
                      {config.googleCalendarSyncEnabled && <Button type="button" variant="outline" size="sm" onClick={synchronizeCalendar} disabled={syncCalendar.isPending || bookedCount === 0 || !saved}>
                        <RefreshCw className={`size-4 ${syncCalendar.isPending ? 'animate-spin' : ''}`} />{syncCalendar.isPending ? 'Sincronizando…' : 'Sincronizar citas confirmadas'}
                      </Button>}
                      {config.googleCalendarSyncEnabled && !saved && <p className="text-xs text-muted-foreground">Guarda la configuración antes de sincronizar en el calendario seleccionado.</p>}
                    </div>
                    <div className="flex flex-wrap items-center gap-3">
                      <Button type="submit" disabled={updateConfig.isPending}><Save className="size-4" />{updateConfig.isPending ? 'Guardando…' : saved ? 'Guardado' : 'Guardar configuración'}</Button>
                      {!saved && <span className="text-xs text-muted-foreground">Hay cambios sin guardar.</span>}
                    </div>
                  </form>}
            </CardContent>
          </Card>

          <Card className="rounded-none border-border bg-card">
            <CardHeader>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <CardTitle className="flex items-center gap-2 text-lg"><Mail className="size-5 text-primary" />Invitaciones y clientes</CardTitle>
                  <CardDescription>Reenvía enlaces de reserva y revisa el estado de cada cita.</CardDescription>
                </div>
                <span className="border border-border bg-background px-3 py-2 font-mono text-xs text-muted-foreground">{visibleRecords.length} de {records.length}</span>
              </div>
            </CardHeader>
            <CardContent>
              {records.length > 0 && <div className="mb-4">
                <Label htmlFor="appointment-search">Buscar por cliente, servicio o estado</Label>
                <Input id="appointment-search" type="search" value={searchTerm} onChange={(event) => setSearchTerm(event.target.value)} placeholder="Nombre, correo, ciudad…" className="mt-2" />
              </div>}
              {records.length === 0 ? <div className="border border-dashed border-border p-10 text-center"><Mail className="mx-auto size-8 text-muted-foreground" /><p className="mt-3 font-medium">Aún no hay invitaciones</p><p className="mt-1 text-sm text-muted-foreground">Las invitaciones de tus cotizaciones aparecerán aquí.</p></div> :
                visibleRecords.length === 0 ? <div className="border border-dashed border-border p-8 text-center text-sm text-muted-foreground">No hay registros que coincidan con la búsqueda.</div> :
                  <div className="min-w-0 space-y-3">{visibleRecords.map((item) => <article key={item.id} data-testid={`card-appointment-${item.id}`} className="grid min-w-0 gap-4 border border-border bg-background p-4 sm:p-5 xl:grid-cols-[minmax(13rem,0.85fr)_minmax(0,1.55fr)_minmax(14rem,auto)] xl:items-center">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 data-testid={`text-appointment-customer-${item.id}`} className="break-words font-semibold">{item.quote.customerName}</h3>
                        <Badge variant={item.status === 'booked' ? 'default' : item.status === 'failed' ? 'destructive' : item.status === 'cancelled' ? 'outline' : 'secondary'}>{statusLabel[item.status] ?? item.status}</Badge>
                      </div>
                      <p className="mt-2 break-words text-sm text-muted-foreground">{item.quote.projectType} · {item.quote.city ?? item.quote.siteAddress ?? 'Ubicación pendiente'}</p>
                    </div>
                    <div className="grid min-w-0 gap-x-6 gap-y-3 text-xs sm:grid-cols-2">
                      <div className="min-w-0">
                        <span className="mb-1 block font-mono text-[10px] uppercase tracking-wider text-muted-foreground">Correo</span>
                        <span className="flex min-w-0 items-start gap-1.5 break-all text-foreground"><Mail className="mt-0.5 size-3 shrink-0 text-muted-foreground" />{item.quote.customerEmail ?? 'Sin correo'}</span>
                      </div>
                      <div className="min-w-0">
                        <span className="mb-1 block font-mono text-[10px] uppercase tracking-wider text-muted-foreground">{item.appointmentStart ? 'Visita programada' : 'Invitación enviada'}</span>
                        <span className="flex items-start gap-1.5 text-foreground"><Clock3 className="mt-0.5 size-3 shrink-0 text-muted-foreground" />{item.appointmentStart ? formatDate(item.appointmentStart, timezone) : formatDate(item.inviteSentAt, timezone)}</span>
                      </div>
                      {item.quote.customerPhone && <div className="min-w-0">
                        <span className="mb-1 block font-mono text-[10px] uppercase tracking-wider text-muted-foreground">Teléfono</span>
                        <span className="break-words text-foreground">{item.quote.customerPhone}</span>
                      </div>}
                      {item.calendarEventUrl && <a className="inline-flex min-h-8 items-center gap-1.5 text-xs font-medium text-primary underline-offset-4 hover:underline" href={item.calendarEventUrl} target="_blank" rel="noreferrer"><ExternalLink className="size-3.5 shrink-0" />Ver en Google Calendar</a>}
                      {item.failureReason && <p className="break-words border-t border-border pt-3 text-xs text-destructive sm:col-span-2">{item.failureReason}</p>}
                    </div>
                    <div className="flex min-w-0 flex-wrap gap-2 xl:flex-col xl:items-stretch">
                      {item.status !== 'booked' && item.status !== 'sending' && <Button data-testid={`button-send-invite-${item.id}`} size="sm" variant="outline" className="justify-start" onClick={() => invite(item.quoteId)} disabled={sendInvite.isPending}>
                        <Mail className="size-4" />{item.status === 'cancelled' ? 'Volver a invitar' : item.inviteSentAt ? 'Reenviar' : 'Enviar invitación'}
                      </Button>}
                      {item.status !== 'cancelled' && item.status !== 'sending' && <Button data-testid={`button-remove-appointment-${item.id}`} size="sm" variant="destructive" className="justify-start" onClick={() => removeAppointment(item.id, item.quote.customerName, false, item.status === 'booked')} disabled={cancelAppointment.isPending}>
                        <Trash2 className="size-4" />{item.status === 'booked' ? 'Cancelar cita' : 'Quitar invitación'}
                      </Button>}
                      {item.status === 'cancelled' && item.calendarEventId && <Button data-testid={`button-retry-calendar-${item.id}`} size="sm" variant="outline" className="justify-start" onClick={() => removeAppointment(item.id, item.quote.customerName, true)} disabled={cancelAppointment.isPending}><RefreshCw className="size-4" />Reintentar Calendar</Button>}
                      {item.status === 'cancelled' && <Button data-testid={`button-delete-cancelled-appointment-${item.id}`} size="sm" variant="destructive" className="justify-start" onClick={() => permanentlyDeleteAppointment(item.id, item.quote.customerName)} disabled={deleteCancelledAppointment.isPending}>
                        <Trash2 className="size-4" />Eliminar definitivamente
                      </Button>}
                    </div>
                  </article>)}</div>}
            </CardContent>
          </Card>
        </section>
      </main>
    </div>
  );
}