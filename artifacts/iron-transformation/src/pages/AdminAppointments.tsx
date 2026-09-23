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
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';

const statusLabel: Record<string, string> = {
  pending: 'Pendiente',
  sent: 'Invitación enviada',
  booked: 'Confirmada',
  failed: 'Error',
  cancelled: 'Cancelada',
};

const formatDate = (value: string | null | undefined) =>
  value ? new Intl.DateTimeFormat('es-US', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value)) : '—';

export default function AdminAppointments() {
  const appointments = useListQuoteAppointments();
  const configQuery = useGetQuoteAppointmentConfig();
  const updateConfig = useUpdateQuoteAppointmentConfig();
  const sendInvite = useSendQuoteAppointmentInvite();
  const [config, setConfig] = useState(configQuery.data);
  const [saved, setSaved] = useState(false);
  const [actionError, setActionError] = useState('');

  useEffect(() => {
    if (configQuery.data) setConfig(configQuery.data);
  }, [configQuery.data]);

  const records = appointments.data ?? [];
  const bookedCount = useMemo(() => records.filter((item) => item.status === 'booked').length, [records]);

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
            <p className="mt-2 max-w-2xl text-sm text-muted-foreground">Gestiona disponibilidad, invitaciones y reservas para las cotizaciones.</p>
          </div>
          <div className="flex gap-2 font-mono text-xs text-muted-foreground">
            <span className="border border-border bg-card px-3 py-2"><Users className="mr-2 inline size-4" />{records.length} invitaciones</span>
            <span className="border border-border bg-card px-3 py-2"><Check className="mr-2 inline size-4" />{bookedCount} confirmadas</span>
          </div>
        </header>

        {actionError && <Alert variant="destructive"><AlertTitle>Algo salió mal</AlertTitle><AlertDescription>{actionError}</AlertDescription></Alert>}

        <section className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.35fr)]">
          <Card className="rounded-none border-border bg-card">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg"><Settings2 className="size-5 text-primary" />Configuración de reservas</CardTitle>
              <CardDescription>Estos horarios determinan el calendario privado que recibe cada cliente.</CardDescription>
            </CardHeader>
            <CardContent>
              {configQuery.isLoading ? <div className="space-y-3"><Skeleton className="h-10 w-full" /><Skeleton className="h-10 w-full" /><Skeleton className="h-10 w-full" /></div> :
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
            <CardHeader className="flex-row items-start justify-between">
              <div><CardTitle className="flex items-center gap-2 text-lg"><CalendarDays className="size-5 text-primary" />Invitaciones y reservas</CardTitle><CardDescription>Calendario interno: una visita por la mañana y una por la tarde como máximo cada día.</CardDescription></div>
              <Button variant="outline" size="sm" onClick={() => appointments.refetch()} disabled={appointments.isFetching}><RefreshCw className="size-4" />Actualizar</Button>
            </CardHeader>
            <CardContent>
              {appointments.isLoading ? <div className="space-y-3"><Skeleton className="h-16 w-full" /><Skeleton className="h-16 w-full" /><Skeleton className="h-16 w-full" /></div> :
                appointments.isError ? <div className="py-8 text-center text-sm text-destructive"><p>No se pudieron cargar las citas.</p><Button className="mt-3" variant="outline" onClick={() => appointments.refetch()}>Reintentar</Button></div> :
                records.length === 0 ? <div className="border border-dashed border-border p-10 text-center"><CalendarDays className="mx-auto size-8 text-muted-foreground" /><p className="mt-3 font-medium">Aún no hay invitaciones</p><p className="mt-1 text-sm text-muted-foreground">Las invitaciones de tus cotizaciones aparecerán aquí.</p></div> :
                <div className="space-y-3">{records.map((item) => <article key={item.id} className="border border-border bg-background p-4">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><h3 className="font-semibold">{item.quote.customerName}</h3><Badge variant={item.status === 'booked' ? 'default' : item.status === 'failed' ? 'destructive' : 'secondary'}>{statusLabel[item.status] ?? item.status}</Badge></div><p className="mt-1 text-sm text-muted-foreground">{item.quote.projectType} · {item.quote.city ?? item.quote.siteAddress ?? 'Ubicación pendiente'}</p><div className="mt-3 grid gap-1 text-xs text-muted-foreground sm:grid-cols-2"><span><Mail className="mr-1 inline size-3" />{item.quote.customerEmail ?? 'Sin correo'}</span><span><Clock3 className="mr-1 inline size-3" />{item.appointmentStart ? formatDate(item.appointmentStart) : `Enviada: ${formatDate(item.inviteSentAt)}`}</span></div></div>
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