import { useEffect, useMemo, useState } from 'react';
import { CalendarCheck, Check, Clock3, LoaderCircle } from 'lucide-react';
import { useParams } from 'wouter';
import { useTranslation } from 'react-i18next';
import { useBookPublicAppointment, useGetPublicAppointmentAvailability } from '@workspace/api-client-react';
import { Button } from '@/components/ui/button';
import { Calendar } from '@/components/ui/calendar';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';

function dateFromKey(value: string) {
  return new Date(`${value}T12:00:00`);
}

function dateKey(value: Date) {
  return `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, '0')}-${String(value.getDate()).padStart(2, '0')}`;
}

function capitalize(value: string) {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

function safeTimezone(value?: string | null) {
  if (!value) return undefined;
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: value }).format();
    return value;
  } catch {
    return undefined;
  }
}

function safeDate(value: string | Date) {
  const date = typeof value === 'string' ? new Date(value) : value;
  return Number.isNaN(date.getTime()) ? null : date;
}

function displayDate(value: string | Date, locale: string, timezone?: string) {
  const date = safeDate(typeof value === 'string' ? dateFromKey(value) : value);
  if (!date) return '—';
  return capitalize(new Intl.DateTimeFormat(locale, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    ...(safeTimezone(timezone) ? { timeZone: safeTimezone(timezone) } : {}),
  }).format(date));
}

function displayTime(value: string, locale: string, timezone?: string) {
  const date = safeDate(value);
  if (!date) return '—';
  return new Intl.DateTimeFormat(locale, {
    hour: 'numeric',
    minute: '2-digit',
    timeZone: safeTimezone(timezone),
  }).format(date);
}

function displayTimeWithZone(value: string, locale: string, timezone: string) {
  const date = safeDate(value);
  if (!date) return '—';
  const validTimezone = safeTimezone(timezone);
  return new Intl.DateTimeFormat(locale, {
    hour: 'numeric',
    minute: '2-digit',
    timeZone: validTimezone,
    ...(validTimezone ? { timeZoneName: 'short' as const } : {}),
  }).format(date);
}

export default function ScheduleAppointment() {
  const { t, i18n } = useTranslation();
  const params = useParams<{ token: string }>();
  const token = params.token ?? new URLSearchParams(window.location.search).get('token') ?? '';
  const locale = i18n.language?.startsWith('es') ? 'es-US' : 'en-US';
  const availability = useGetPublicAppointmentAvailability(token || 'invalid', {
    query: { enabled: Boolean(token), queryKey: ['public-appointment-availability', token] },
  });
  const booking = useBookPublicAppointment();
  const [selected, setSelected] = useState<{ date: string; startTime: string; label: string } | null>(null);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [booked, setBooked] = useState<Awaited<ReturnType<typeof booking.mutateAsync>> | null>(null);
  const days = availability.data?.days ?? [];
  const availableDates = useMemo(() => new Set(days.map((day) => day.date)), [days]);

  useEffect(() => {
    if (!days.length) {
      setSelectedDate(null);
      setSelected(null);
      return;
    }
    if (!selectedDate || !availableDates.has(selectedDate)) {
      setSelectedDate(days[0].date);
      setSelected(null);
    }
  }, [availableDates, days, selectedDate]);

  const selectedDay = days.find((day) => day.date === selectedDate) ?? null;
  const calendarDate = selectedDate ? dateFromKey(selectedDate) : undefined;

  const submit = () => {
    if (!selected) return;
    booking.mutate({ token, data: { date: selected.date, startTime: selected.startTime } }, {
      onSuccess: (result) => setBooked(result),
    });
  };

  if (!token) return <PublicError title={t('appointment.invalidLinkTitle')} message={t('appointment.invalidLinkMessage')} />;
  if (booked) return <SuccessState booked={booked} />;

  return (
    <div className="min-h-[100dvh] bg-background px-4 py-10 text-foreground sm:px-6 sm:py-16">
      <main className="mx-auto max-w-5xl">
        <header className="mb-8 text-center">
          <div className="mx-auto grid size-12 place-items-center border border-primary bg-card text-primary"><CalendarCheck className="size-6" /></div>
          <p className="label-eyebrow mt-6 text-muted-foreground">{t('appointment.eyebrow')}</p>
          <h1 className="mt-3 text-4xl font-normal sm:text-5xl">{t('appointment.title')}</h1>
          <p className="mx-auto mt-4 max-w-xl text-sm leading-6 text-muted-foreground">
            {t('appointment.greeting', { name: availability.data?.customerName ? `, ${availability.data.customerName}` : '' })}
          </p>
        </header>

        {availability.isLoading && <div className="space-y-4"><Skeleton className="h-24 w-full" /><Skeleton className="h-24 w-full" /><Skeleton className="h-24 w-full" /></div>}
        {availability.isError && <PublicError title={t('appointment.loadErrorTitle')} message={t('appointment.loadErrorMessage')} onRetry={() => availability.refetch()} retryLabel={t('appointment.retry')} />}
        {!availability.isLoading && !availability.isError && availability.data?.status !== 'available' && (
          <PublicError
            title={t('appointment.usedTitle')}
            message={availability.data?.appointmentStart
              ? t('appointment.alreadyScheduled', { time: displayTimeWithZone(availability.data.appointmentStart, locale, availability.data.timezone) })
              : t('appointment.usedMessage')}
          />
        )}
        {!availability.isLoading && !availability.isError && availability.data?.status === 'available' && days.length === 0 && (
          <PublicError title={t('appointment.emptyTitle')} message={t('appointment.emptyMessage')} />
        )}

        {availability.data?.status === 'available' && days.length > 0 && selectedDay && (
          <section className="overflow-hidden border border-border bg-card lg:grid lg:grid-cols-[minmax(0,1.15fr)_minmax(290px,0.85fr)]">
            <div className="border-b border-border p-4 sm:p-6 lg:border-b-0 lg:border-r">
              <div className="mb-4 flex items-center justify-between gap-4">
                <div>
                  <p className="label-eyebrow text-muted-foreground">{t('appointment.calendarLabel')}</p>
                  <p className="mt-1 text-sm text-muted-foreground">{t('appointment.calendarHint')}</p>
                </div>
                <CalendarCheck className="hidden size-5 shrink-0 text-primary sm:block" />
              </div>
              <div className="flex justify-center rounded-none border border-border bg-background p-2 sm:p-4">
                <Calendar
                  mode="single"
                  selected={calendarDate}
                  defaultMonth={calendarDate}
                  onSelect={(date) => {
                    const nextDate = date ? dateKey(date) : null;
                    setSelectedDate(nextDate);
                    setSelected(null);
                  }}
                  disabled={(date) => !availableDates.has(dateKey(date))}
                  aria-label={t('appointment.calendarLabel')}
                  className="w-full max-w-md [--cell-size:clamp(2.5rem,9vw,3.5rem)] sm:[--cell-size:3.5rem]"
                  formatters={{
                    formatCaption: (date) => capitalize(new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric' }).format(date)),
                    formatWeekdayName: (date) => new Intl.DateTimeFormat(locale, { weekday: 'short' }).format(date),
                  }}
                />
              </div>
            </div>

            <div className="flex flex-col p-4 sm:p-6">
              <div className="border-b border-border pb-4">
                <p className="label-eyebrow text-muted-foreground">{t('appointment.availableTimes', { date: displayDate(selectedDay.date, locale) })}</p>
                <p className="mt-2 flex items-center gap-1.5 text-sm text-muted-foreground"><Clock3 className="size-3.5" />{t('appointment.durationLocal', { duration: availability.data.durationMinutes ?? 60 })}</p>
              </div>
              <div className="mt-5 space-y-6">
                {([
                  ['morning', selectedDay.slots.filter((slot) => slot.period === 'morning')],
                  ['afternoon', selectedDay.slots.filter((slot) => slot.period === 'afternoon')],
                ] as const).map(([period, slots]) => (
                  <div key={period}>
                    <p className="label-eyebrow mb-3 text-muted-foreground">{t(`appointment.${period}`)}</p>
                    {slots.length > 0 ? (
                      <div className="grid grid-cols-2 gap-2">
                        {slots.map((slot) => {
                          const active = selected?.date === slot.date && selected.startTime === slot.startTime;
                          return (
                            <button
                              type="button"
                              key={`${slot.date}-${slot.startTime}`}
                              onClick={() => setSelected({
                                date: slot.date,
                                startTime: slot.startTime,
                                label: `${displayDate(slot.date, locale)} · ${displayTime(slot.start, locale, availability.data?.timezone)}`,
                              })}
                              className={`border px-3 py-3 text-sm transition-colors ${active ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-background hover:bg-accent'}`}
                            >
                              {displayTime(slot.start, locale, availability.data?.timezone)}
                            </button>
                          );
                        })}
                      </div>
                    ) : <p className="text-sm text-muted-foreground">{t('appointment.noTimes')}</p>}
                  </div>
                ))}
              </div>
            </div>
          </section>
        )}

        {selected && <Card className="sticky bottom-4 mt-6 rounded-none border-primary bg-card shadow-lg"><CardContent className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between"><div><p className="text-xs text-muted-foreground">{t('appointment.selectedTime')}</p><p className="font-semibold">{selected.label}</p></div><Button onClick={submit} disabled={booking.isPending}>{booking.isPending ? <><LoaderCircle className="size-4 animate-spin" />{t('appointment.confirming')}</> : <><Check className="size-4" />{t('appointment.confirm')}</>}</Button></CardContent></Card>}
        {booking.isError && <Alert className="mt-4" variant="destructive"><AlertTitle>{t('appointment.bookingErrorTitle')}</AlertTitle><AlertDescription>{t('appointment.bookingErrorMessage')}</AlertDescription></Alert>}
        <p className="mt-8 text-center text-xs text-muted-foreground">{t('appointment.help')}</p>
      </main>
    </div>
  );
}

function SuccessState({ booked }: { booked: { customerName: string; projectType: string; appointmentStart: string | null; appointmentEnd: string | null; timezone: string } }) {
  const { t, i18n } = useTranslation();
  const locale = i18n.language?.startsWith('es') ? 'es-US' : 'en-US';
  const customerName = booked.customerName ? `, ${booked.customerName}` : '';
  return (
    <div className="min-h-[100dvh] bg-background px-4 py-16 text-foreground">
      <main className="mx-auto max-w-xl">
        <Card className="rounded-none border-primary bg-card">
          <CardContent className="p-8 text-center sm:p-12">
            <div className="mx-auto grid size-14 place-items-center bg-primary text-primary-foreground"><Check className="size-7" /></div>
            <p className="label-eyebrow mt-6 text-muted-foreground">{t('appointment.confirmedEyebrow')}</p>
            <h1 className="mt-3 text-4xl font-normal">{t('appointment.confirmedTitle', { name: customerName })}</h1>
            <p className="mt-4 text-sm leading-6 text-muted-foreground">{t('appointment.confirmedMessage', { projectType: booked.projectType })}</p>
            {booked.appointmentStart && (
              <p className="mt-6 border-y border-border py-4 font-mono text-sm">
                {displayDate(booked.appointmentStart, locale, booked.timezone)}<br />
                {displayTimeWithZone(booked.appointmentStart, locale, booked.timezone)}
              </p>
            )}
            <p className="mt-5 text-sm text-muted-foreground">{t('appointment.usedLink')}</p>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}

function PublicError({ title, message, onRetry, retryLabel }: { title: string; message: string; onRetry?: () => void; retryLabel?: string }) {
  return (
    <div className="min-h-[100dvh] bg-background px-4 py-10 text-foreground sm:px-6 sm:py-16">
      <main className="mx-auto flex min-h-[70dvh] max-w-xl items-center justify-center">
        <Card className="w-full rounded-none border-primary bg-card">
          <CardContent className="p-8 text-center sm:p-12">
            <div className="mx-auto grid size-14 place-items-center border border-primary text-primary">
              <CalendarCheck className="size-7" />
            </div>
            <p className="label-eyebrow mt-6 text-muted-foreground">Iron Transformation · Private scheduling</p>
            <h1 className="mt-3 text-3xl font-normal sm:text-4xl">{title}</h1>
            <p className="mx-auto mt-4 max-w-md text-sm leading-6 text-muted-foreground">{message}</p>
            {onRetry && <Button variant="outline" className="mt-6" onClick={onRetry}>{retryLabel}</Button>}
          </CardContent>
        </Card>
      </main>
    </div>
  );
}