import { useMemo, useState } from 'react';
import { CalendarCheck, Check, Clock3, LoaderCircle, MapPin } from 'lucide-react';
import { useParams } from 'wouter';
import { useBookPublicAppointment, useGetPublicAppointmentAvailability } from '@workspace/api-client-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';

const dayFormat = new Intl.DateTimeFormat('es-US', { weekday: 'long', day: 'numeric', month: 'long' });

const displayDate = (date: string) => {
  const result = dayFormat.format(new Date(`${date}T12:00:00`));
  return result.charAt(0).toUpperCase() + result.slice(1);
};

const displayTime = (value: string, timezone?: string) => new Intl.DateTimeFormat('es-US', {
  hour: 'numeric',
  minute: '2-digit',
  timeZone: timezone || undefined,
}).format(new Date(value));

export default function ScheduleAppointment() {
  const params = useParams<{ token: string }>();
  const token = params.token ?? new URLSearchParams(window.location.search).get('token') ?? '';
  const availability = useGetPublicAppointmentAvailability(token || 'invalid');
  const booking = useBookPublicAppointment();
  const [selected, setSelected] = useState<{ date: string; startTime: string; label: string } | null>(null);
  const [booked, setBooked] = useState<Awaited<ReturnType<typeof booking.mutateAsync>> | null>(null);
  const days = availability.data?.days ?? [];
  const grouped = useMemo(() => days.map((day) => ({ ...day, morning: day.slots.filter((slot) => slot.period === 'morning'), afternoon: day.slots.filter((slot) => slot.period === 'afternoon') })), [days]);

  const submit = () => {
    if (!selected) return;
    booking.mutate({ token, data: { date: selected.date, startTime: selected.startTime } }, {
      onSuccess: (result) => setBooked(result),
    });
  };

  if (!token) return <PublicError title="Enlace no válido" message="Este enlace privado de reserva no está completo." />;
  if (booked) return <SuccessState booked={booked} />;

  return (
    <div className="min-h-[100dvh] bg-background px-4 py-10 text-foreground sm:px-6 sm:py-16">
      <main className="mx-auto max-w-3xl">
        <header className="mb-8 text-center">
          <div className="mx-auto grid size-12 place-items-center border border-primary bg-card text-primary"><CalendarCheck className="size-6" /></div>
          <p className="label-eyebrow mt-6 text-muted-foreground">Iron Transformation · Agenda privada</p>
          <h1 className="mt-3 text-4xl font-normal sm:text-5xl">Elige tu visita de sitio</h1>
          <p className="mx-auto mt-4 max-w-xl text-sm leading-6 text-muted-foreground">Hola{availability.data?.customerName ? `, ${availability.data.customerName}` : ''}. Elige una hora disponible. Este enlace solo permite confirmar una visita.</p>
        </header>

        {availability.isLoading && <div className="space-y-4"><Skeleton className="h-24 w-full" /><Skeleton className="h-24 w-full" /><Skeleton className="h-24 w-full" /></div>}
        {availability.isError && <PublicError title="No pudimos cargar los horarios" message="El enlace puede haber caducado o estar temporalmente fuera de servicio." onRetry={() => availability.refetch()} />}
         {!availability.isLoading && !availability.isError && availability.data?.status !== 'available' && <PublicError title="Esta reserva ya no está disponible" message={availability.data?.appointmentStart ? `La visita ya está programada para ${displayTime(availability.data.appointmentStart, availability.data.timezone)}.` : 'Pide a Laura un nuevo enlace para elegir otro horario.'} />}
        {!availability.isLoading && !availability.isError && availability.data?.status === 'available' && grouped.length === 0 && <PublicError title="No hay horarios disponibles" message="Laura está preparando nuevas fechas. Escríbenos para coordinar una visita." />}

        {availability.data?.status === 'available' && grouped.length > 0 && <section className="space-y-4">
          {grouped.map((day) => <Card key={day.date} className="rounded-none border-border bg-card">
            <CardHeader className="pb-3"><CardTitle className="text-lg">{displayDate(day.date)}</CardTitle><CardDescription><Clock3 className="mr-1 inline size-3" />{availability.data?.durationMinutes ?? 60} minutos · horario local</CardDescription></CardHeader>
            <CardContent className="grid gap-5 pt-0 sm:grid-cols-2">
               {([['Mañana', day.morning], ['Tarde', day.afternoon]] as const).map(([label, slots]) => <div key={label}><p className="label-eyebrow mb-2 text-muted-foreground">{label}</p>{slots.length > 0 ? <div className="grid grid-cols-2 gap-2">{slots.map((slot) => { const active = selected?.date === slot.date && selected.startTime === slot.startTime; return <button type="button" key={`${slot.date}-${slot.startTime}`} onClick={() => setSelected({ date: slot.date, startTime: slot.startTime, label: `${displayDate(slot.date)} · ${displayTime(slot.start, availability.data?.timezone)}` })} className={`border px-3 py-2 text-sm transition-colors ${active ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-background hover:bg-accent'}`}>{displayTime(slot.start, availability.data?.timezone)}</button>; })}</div> : <p className="text-sm text-muted-foreground">Sin horarios</p>}</div>)}
            </CardContent>
          </Card>)}
        </section>}

        {selected && <Card className="sticky bottom-4 mt-6 rounded-none border-primary bg-card shadow-lg"><CardContent className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between"><div><p className="text-xs text-muted-foreground">Horario seleccionado</p><p className="font-semibold">{selected.label}</p></div><Button onClick={submit} disabled={booking.isPending}>{booking.isPending ? <><LoaderCircle className="size-4 animate-spin" />Confirmando…</> : <><Check className="size-4" />Confirmar visita</>}</Button></CardContent></Card>}
        {booking.isError && <Alert className="mt-4" variant="destructive"><AlertTitle>No se pudo confirmar</AlertTitle><AlertDescription>Ese horario puede haber sido reservado por otra persona. Elige otro e inténtalo de nuevo.</AlertDescription></Alert>}
       <p className="mt-8 text-center text-xs text-muted-foreground">¿Necesitas ayuda? Laura estará pendiente para acompañarte. Esta agenda es privada para tu cotización.</p>
      </main>
    </div>
  );
}

function SuccessState({ booked }: { booked: { customerName: string; projectType: string; appointmentStart: string | null; appointmentEnd: string | null; timezone: string } }) {
  return <div className="min-h-[100dvh] bg-background px-4 py-16 text-foreground"><main className="mx-auto max-w-xl"><Card className="rounded-none border-primary bg-card"><CardContent className="p-8 text-center sm:p-12"><div className="mx-auto grid size-14 place-items-center bg-primary text-primary-foreground"><Check className="size-7" /></div><p className="label-eyebrow mt-6 text-muted-foreground">Visita confirmada</p><h1 className="mt-3 text-4xl font-normal">Nos vemos pronto{booked.customerName ? `, ${booked.customerName}` : ''}</h1><p className="mt-4 text-sm leading-6 text-muted-foreground">Tu visita para {booked.projectType} quedó reservada en el calendario privado de Iron Transformation.</p>{booked.appointmentStart && <p className="mt-6 border-y border-border py-4 font-mono text-sm">{displayDate(booked.appointmentStart.slice(0, 10))}<br />{displayTime(booked.appointmentStart, booked.timezone)} · {booked.timezone}</p>}<p className="mt-5 text-sm text-muted-foreground">Este enlace ya fue utilizado. Si necesitas cambiar la visita, responde al correo de confirmación.</p></CardContent></Card></main></div>;
}

function PublicError({ title, message, onRetry }: { title: string; message: string; onRetry?: () => void }) {
  return <Alert variant="destructive" className="rounded-none"><AlertTitle>{title}</AlertTitle><AlertDescription>{message}{onRetry && <Button variant="outline" className="mt-4" onClick={onRetry}>Reintentar</Button>}</AlertDescription></Alert>;
}