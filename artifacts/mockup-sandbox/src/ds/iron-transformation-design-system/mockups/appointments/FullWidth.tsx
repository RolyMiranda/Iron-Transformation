import { Badge } from '@workspace/iron-transformation-design-system/components/ui/badge';
import { Button } from '@workspace/iron-transformation-design-system/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@workspace/iron-transformation-design-system/components/ui/card';
import { Clock3, ExternalLink, Mail, RefreshCw, Trash2 } from 'lucide-react';

type AppointmentRecord = {
  id: string;
  quoteId: string;
  status: 'pending' | 'booked' | 'failed' | 'cancelled' | 'sending';
  appointmentStart: string | null;
  inviteSentAt: string;
  calendarEventId?: string | null;
  calendarEventUrl?: string | null;
  failureReason?: string | null;
  quote: {
    customerName: string;
    projectType: string;
    city: string | null;
    customerEmail: string | null;
    customerPhone?: string | null;
  };
};

const records: AppointmentRecord[] = [
  {
    id: 'invite-01',
    quoteId: 'quote-01',
    status: 'pending',
    appointmentStart: null,
    inviteSentAt: '2026-09-22T14:15:00-04:00',
    quote: {
      customerName: 'Elena Ruiz',
      projectType: 'Portón abatible',
      city: 'Scarsdale, NY',
      customerEmail: 'elena.ruiz@example.com',
      customerPhone: '(914) 555-0148',
    },
  },
  {
    id: 'invite-02',
    quoteId: 'quote-02',
    status: 'booked',
    appointmentStart: '2026-09-25T10:30:00-04:00',
    inviteSentAt: '2026-09-18T09:00:00-04:00',
    calendarEventId: 'event-02',
    calendarEventUrl: 'https://calendar.google.com/',
    quote: {
      customerName: 'Marcus Chen',
      projectType: 'Puerta de entrada',
      city: 'White Plains, NY',
      customerEmail: 'marcus.chen@example.com',
      customerPhone: '(914) 555-0182',
    },
  },
  {
    id: 'invite-03',
    quoteId: 'quote-03',
    status: 'failed',
    appointmentStart: null,
    inviteSentAt: '2026-09-21T16:40:00-04:00',
    failureReason: 'No se pudo entregar el correo. Confirma la dirección antes de volver a invitar.',
    quote: {
      customerName: 'Avery Johnson',
      projectType: 'Portón corredizo',
      city: 'New Rochelle, NY',
      customerEmail: 'avery.johnson@example.com',
      customerPhone: '(914) 555-0197',
    },
  },
];

const statusLabel: Record<AppointmentRecord['status'], string> = {
  pending: 'Pendiente',
  booked: 'Reservada',
  failed: 'Fallida',
  cancelled: 'Cancelada',
  sending: 'Enviando',
};

function formatDate(value: string) {
  return new Intl.DateTimeFormat('es-US', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'America/New_York',
  }).format(new Date(value));
}

export function FullWidth() {
  return (
    <main className="min-h-screen bg-background p-5 text-foreground sm:p-7">
      <Card className="rounded-none border-border bg-card">
        <CardHeader>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <CardTitle className="flex items-center gap-2 text-lg">
                <Mail className="size-5 text-primary" />
                Invitaciones y clientes
              </CardTitle>
              <CardDescription>
                Datos y acciones separados para revisar cada cita rápidamente.
              </CardDescription>
            </div>
            <span className="border border-border bg-background px-3 py-2 font-mono text-xs text-muted-foreground">
              {records.length} de {records.length}
            </span>
          </div>
        </CardHeader>
        <CardContent>
          <div className="min-w-0 space-y-3">
            {records.map((item) => (
              <article
                key={item.id}
                className="grid min-w-0 gap-4 border border-border bg-background p-4 sm:p-5 xl:grid-cols-[minmax(13rem,0.85fr)_minmax(0,1.55fr)_minmax(14rem,auto)] xl:items-center"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="break-words font-semibold">
                      {item.quote.customerName}
                    </h3>
                    <Badge
                      variant={
                        item.status === 'booked'
                          ? 'default'
                          : item.status === 'failed'
                            ? 'destructive'
                            : item.status === 'cancelled'
                              ? 'outline'
                              : 'secondary'
                      }
                    >
                      {statusLabel[item.status]}
                    </Badge>
                  </div>
                  <p className="mt-2 break-words text-sm text-muted-foreground">
                    {item.quote.projectType} · {item.quote.city ?? 'Ubicación pendiente'}
                  </p>
                </div>
                <div className="grid min-w-0 gap-x-6 gap-y-3 text-xs sm:grid-cols-2">
                  <div className="min-w-0">
                    <span className="mb-1 block font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                      Correo
                    </span>
                    <span className="flex min-w-0 items-start gap-1.5 break-all text-foreground">
                      <Mail className="mt-0.5 size-3 shrink-0 text-muted-foreground" />
                      {item.quote.customerEmail ?? 'Sin correo'}
                    </span>
                  </div>
                  <div className="min-w-0">
                    <span className="mb-1 block font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                      {item.appointmentStart ? 'Visita programada' : 'Invitación enviada'}
                    </span>
                    <span className="flex items-start gap-1.5 text-foreground">
                      <Clock3 className="mt-0.5 size-3 shrink-0 text-muted-foreground" />
                      {item.appointmentStart
                        ? formatDate(item.appointmentStart)
                        : formatDate(item.inviteSentAt)}
                    </span>
                  </div>
                  {item.quote.customerPhone && (
                    <div className="min-w-0">
                      <span className="mb-1 block font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                        Teléfono
                      </span>
                      <span className="break-words text-foreground">
                        {item.quote.customerPhone}
                      </span>
                    </div>
                  )}
                  {item.calendarEventUrl && (
                    <Button asChild variant="link" className="h-auto min-h-8 justify-start px-0">
                      <a
                        className="inline-flex items-center gap-1.5 text-xs"
                        href={item.calendarEventUrl}
                        target="_blank"
                        rel="noreferrer"
                      >
                        <ExternalLink className="size-3.5" />
                        Ver en Google Calendar
                      </a>
                    </Button>
                  )}
                  {item.failureReason && (
                    <p className="break-words border-t border-border pt-3 text-xs text-destructive sm:col-span-2">
                      {item.failureReason}
                    </p>
                  )}
                </div>
                <div className="flex min-w-0 flex-wrap gap-2 xl:flex-col xl:items-stretch">
                  {item.status !== 'booked' && item.status !== 'sending' && (
                    <Button size="sm" variant="outline" className="justify-start">
                      <Mail className="size-4" />
                      {item.status === 'cancelled'
                        ? 'Volver a invitar'
                        : item.inviteSentAt
                          ? 'Reenviar'
                          : 'Enviar invitación'}
                    </Button>
                  )}
                  {item.status !== 'cancelled' && item.status !== 'sending' && (
                    <Button size="sm" variant="destructive" className="justify-start">
                      <Trash2 className="size-4" />
                      {item.status === 'booked' ? 'Cancelar cita' : 'Quitar invitación'}
                    </Button>
                  )}
                  {item.status === 'cancelled' && item.calendarEventId && (
                    <Button size="sm" variant="outline" className="justify-start">
                      <RefreshCw className="size-4" />
                      Reintentar Calendar
                    </Button>
                  )}
                  {item.status === 'cancelled' && (
                    <Button size="sm" variant="destructive" className="justify-start">
                      <Trash2 className="size-4" />
                      Eliminar definitivamente
                    </Button>
                  )}
                </div>
              </article>
            ))}
          </div>
        </CardContent>
      </Card>
    </main>
  );
}