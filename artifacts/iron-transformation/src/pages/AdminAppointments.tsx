import { useEffect, useMemo, useState } from 'react';
import { CalendarDays, Check, Clock3, Mail, RefreshCw, Save, Settings2, Users } from 'lucide-react';
import {
  useGetQuoteAppointmentConfig,
  useListQuoteAppointments,
  useSendQuoteAppointmentInvite,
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
  pending: 'Pendiente',
  sent: 'Invitación enviada',
  invited: 'Invitada',
  booked: 'Confirmada',
  failed: 'Error',
  cancelled: 'Cancelada',
};

const formatDate = (value: string | null | undefined) =>
  value ? new Intl.DateTimeFormat('es-US', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value)) : '—';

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

function formatDateKey(value: string, timezone: string) {
  const formatted = new Intl.DateTimeFormat('es-US', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    timeZone: timezone,
  }).format(dateFromKey(value));
  return formatted.charAt(0).toUpperCase() + formatted.slice(1);
}

function formatAppointmentTime(value: string, timezone: string) {
  return new Intl.DateTimeFormat('es-US', {
    hour: 'numeric',
    minute: '2-digit',
    timeZone: timezone,
  }).format(new Date(value));
}

export default function AdminAppointments() {
  const appointments = useListQuoteAppointments();
  const configQuery = useGetQuoteAppointmentConfig();
  const updateConfig = useUpdateQuoteAppointmentConfig();
  const sendInvite = useSendQuoteAppointmentInvite();
  const [config, setConfig] = useState(configQuery.data);
  const [saved, setSaved] = useState(false);
  const [actionError, setActionError] = useState('');
  const [selectedDate, setSelectedDate] = useState<string | null>(null);

  useEffect(() => {
    if (configQuery.data) setConfig(configQuery.data);
  }, [configQuery.data]);

  const records = appointments.data ?? [];
  const timezone = config?.timezone || 'America/New_York';
  const confirmedRecords = useMemo(
    () => records.filter((item) => item.status === 'booked' && item.appointmentStart),
    [records],
  );
  const bookedDateKeys = useMemo(
    () => Array.from(new Set(confirmedRecords.map((item) => dateKeyFromInstant(item.appointmentStart!, timezone)))).sort(),
    [confirmedRecords, timezone],
  );
  const bookedCalendarDates = useMemo(() => bookedDateKeys.map(dateFromKey), [bookedDateKeys]);
  const selectedAppointments = useMemo(
    () => confirmedRecords.filter((item) => selectedDate && dateKeyFromInstant(item.appointmentStart!, timezone) === selectedDate),
    [confirmedRecords, selectedDate, timezone],
  );
  const bookedCount = confirmedRecords.length;

  useEffect(() => {
    if (!selectedDate && appointments.data) {
      setSelectedDate(bookedDateKeys[0] || dateKeyFromDate(new Date()));
    }
  }, [appointments.data, bookedDateKeys, selectedDate]);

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
      },
      onError: (error) => setActionError(error instanceof Error ? error.message : 'No se pudo guardar la configuración.'),
    });
  };

  const invite = (quoteId: number) => {
    setActionError('');
    sendInvite.mutate({ quoteId }, {
      onSuccess: () => appointments.refetch(),
      onError: (error) => setActionError(error instanceof Error ? error.message : 'No se pudo enviar la invitación.'),
    });
  };

  return (
    <div className="admin-dashboard admin-shell min-h-[100dvh] bg-background px-4 py-6 text-foreground sm:px-8 sm:py-10">
      <main className="mx-auto max-w-7xl space-y-6">
        <header className="flex flex-col gap-4 border-b border-border pb-6 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="label-eyebrow text-muted-foreground">Operaciones · Laura</p>
            <h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">Visitas de sitio</h1>
            <p className="mt-2 max-w-2xl text-sm text-muted-foreground">Mira las fechas ocupadas, identifica al cliente y gestiona las invitaciones desde una sola agenda.</p>
          </div>
          <div className="flex flex-wrap gap-2 font-mono text-xs text-muted-foreground">
            <span className="border border-border bg-card px-3 py-2"><Users className="mr-2 inline size-4" />{records.length} invitaciones</span>
            <span className="border border-border bg-card px-3 py-2"><Check className="mr-2 inline size-4" />{bookedCount} confirmadas</span>
          </div>
        </header>

        {actionError && <Alert variant="destructive"><AlertTitle>Algo salió mal</AlertTitle><AlertDescription>{actionError}</AlertDescription></Alert>}

        <Card className="rounded-none border-border bg-card">
          <CardHeader className="flex-col gap-4 border-b border-border sm:flex-row sm:items-start sm:justify-between">
            <div>
              <CardTitle className="flex items-center gap-2 text-lg"><CalendarDays className="size-5 text-primary" />Calendario de visitas</CardTitle>
              <CardDescription>Las fechas resaltadas ya tienen visitas confirmadas. Selecciona un día para ver quién viene.</CardDescription>
            </div>
            <Button variant="outline" size="sm" onClick={() => appointments.refetch()} disabled={appointments.isFetching}><RefreshCw className="size-4" />Actualizar</Button>
          </CardHeader>
          <CardContent className="p-0">
            {appointments.isLoading ? <div className="grid gap-6 p-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(290px,0.85fr)]"><Skeleton className="h-[26rem] w-full" /><Skeleton className="h-[26rem] w-full" /></div> :
              appointments.isError ? <div className="p-10 text-center text-sm text-destructive"><p>No se pudieron cargar las citas.</p><Button className="mt-3" variant="outline" onClick={() => appointments.refetch()}>Reintentar</Button></div> :
                <div className="grid lg:grid-cols-[minmax(0,1.15fr)_minmax(290px,0.85fr)]">
                  <div className="border-b border-border p-4 sm:p-6 lg:border-b-0 lg:border-r">
                    <div className="mb-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-muted-foreground">
                      <span className="inline-flex items-center gap-2"><span className="size-2 rounded-full bg-primary" />Visita confirmada</span>
                      <span>Máximo: una por la mañana y una por la tarde</span>
                    </div>
                    <div className="flex justify-center border border-border bg-background p-2 sm:p-4">
                      <Calendar
                        mode="single"
                        selected={selectedDate ? dateFromKey(selectedDate) : undefined}
                        defaultMonth={selectedDate ? dateFromKey(selectedDate) : undefined}
                        onSelect={(date) => date && setSelectedDate(dateKeyFromDate(date))}
                        modifiers={{ booked: bookedCalendarDates }}
                        modifiersClassNames={{ booked: 'bg-primary/10' }}
                        aria-label="Calendario de visitas confirmadas"
                        className="w-full max-w-xl [--cell-size:clamp(2.6rem,8vw,4rem)] sm:[--cell-size:4rem]"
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
                      <h2 className="mt-2 text-xl font-semibold">{selectedDate ? formatDateKey(selectedDate, timezone) : 'Selecciona una fecha'}</h2>
                      <p className="mt-1 text-sm text-muted-foreground">{selectedAppointments.length} de 2 espacios ocupados</p>
                    </div>
                    {selectedAppointments.length > 0 ? <div className="mt-5 space-y-3">
                      {selectedAppointments.map((item) => <article key={item.id} className="border border-primary/40 bg-primary/5 p-4">
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <p className="flex items-center gap-2 font-semibold"><Clock3 className="size-4 text-primary" />{formatAppointmentTime(item.appointmentStart!, timezone)}</p>
                            <h3 className="mt-3 text-lg">{item.quote.customerName}</h3>
                          </div>
                          <Badge>Confirmada</Badge>
                        </div>
                        <p className="mt-1 text-sm text-muted-foreground">{item.quote.projectType}</p>
                        <p className="mt-3 text-xs text-muted-foreground">{item.quote.city ?? item.quote.siteAddress ?? 'Ubicación pendiente'}</p>
                        {item.quote.customerEmail && <p className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground"><Mail className="size-3" />{item.quote.customerEmail}</p>}
                      </article>)}
                    </div> : <div className="mt-8 border border-dashed border-border p-8 text-center">
                      <CalendarDays className="mx-auto size-8 text-muted-foreground" />
                      <p className="mt-3 font-medium">No hay visitas confirmadas este día</p>
                      <p className="mt-1 text-sm text-muted-foreground">Las fechas con citas aparecen resaltadas en el calendario.</p>
                    </div>}
                  </div>
                </div>}
          </CardContent>
        </Card>

        <section className="grid gap-6 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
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
                      <div><Label htmlFor="duration">Duración (minutos)</Label><Input id="duration" type="number" min="15" step="15" value={config.durationMinutes} onChange={(event) => updateField('durationMinutes', Number(event.target.value))} className="mt-2" /></div>
                      <div><Label htmlFor="morningStart">Mañana · inicio</Label><Input id="morningStart" type="time" value={config.morningStart} onChange={(event) => updateField('morningStart', event.target.value)} className="mt-2" /></div>
                      <div><Label htmlFor="morningEnd">Mañana · cierre</Label><Input id="morningEnd" type="time" value={config.morningEnd} onChange={(event) => updateField('morningEnd', event.target.value)} className="mt-2" /></div>
                      <div><Label htmlFor="afternoonStart">Tarde · inicio</Label><Input id="afternoonStart" type="time" value={config.afternoonStart} onChange={(event) => updateField('afternoonStart', event.target.value)} className="mt-2" /></div>
                      <div><Label htmlFor="afternoonEnd">Tarde · cierre</Label><Input id="afternoonEnd" type="time" value={config.afternoonEnd} onChange={(event) => updateField('afternoonEnd', event.target.value)} className="mt-2" /></div>
                      <div><Label htmlFor="gap">Separación entre visitas (min.)</Label><Input id="gap" type="number" min="0" step="15" value={config.minimumGapMinutes} onChange={(event) => updateField('minimumGapMinutes', Number(event.target.value))} className="mt-2" /></div>
                      <div><Label htmlFor="days">Días ofrecidos</Label><Input id="days" type="number" min="1" max="90" value={config.daysToOffer} onChange={(event) => updateField('daysToOffer', Number(event.target.value))} className="mt-2" /></div>
                    </div>
                    <Button type="submit" disabled={updateConfig.isPending}><Save className="size-4" />{updateConfig.isPending ? 'Guardando…' : saved ? 'Guardado' : 'Guardar configuración'}</Button>
                  </form>}
            </CardContent>
          </Card>

          <Card className="rounded-none border-border bg-card">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg"><Mail className="size-5 text-primary" />Enlaces e invitaciones</CardTitle>
              <CardDescription>Envía o reenvía el enlace privado de cada cotización.</CardDescription>
            </CardHeader>
            <CardContent>
              {records.length === 0 ? <div className="border border-dashed border-border p-10 text-center"><Mail className="mx-auto size-8 text-muted-foreground" /><p className="mt-3 font-medium">Aún no hay invitaciones</p><p className="mt-1 text-sm text-muted-foreground">Las invitaciones de tus cotizaciones aparecerán aquí.</p></div> :
                <div className="space-y-3">{records.map((item) => <article key={item.id} className="border border-border bg-background p-4">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><h3 className="font-semibold">{item.quote.customerName}</h3><Badge variant={item.status === 'booked' ? 'default' : item.status === 'failed' ? 'destructive' : 'secondary'}>{statusLabel[item.status] ?? item.status}</Badge></div><p className="mt-1 text-sm text-muted-foreground">{item.quote.projectType} · {item.quote.city ?? item.quote.siteAddress ?? 'Ubicación pendiente'}</p><div className="mt-3 grid gap-1 text-xs text-muted-foreground sm:grid-cols-2"><span><Mail className="mr-1 inline size-3" />{item.quote.customerEmail ?? 'Sin correo'}</span><span><Clock3 className="mr-1 inline size-3" />{item.appointmentStart ? `${formatDate(item.appointmentStart)}` : `Enviada: ${formatDate(item.inviteSentAt)}`}</span></div></div>
                    <Button size="sm" variant="outline" onClick={() => invite(item.quoteId)} disabled={sendInvite.isPending}><Mail className="size-4" />{item.inviteSentAt ? 'Reenviar' : 'Enviar invitación'}</Button>
                  </div>
                  {item.failureReason && <p className="mt-3 border-t border-border pt-3 text-xs text-destructive">{item.failureReason}</p>}
                </article>)}</div>}
            </CardContent>
          </Card>
        </section>
      </main>
    </div>
  );
}