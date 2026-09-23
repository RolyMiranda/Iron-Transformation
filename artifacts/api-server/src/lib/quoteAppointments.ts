import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { and, asc, eq, gte, lt, or, sql } from "drizzle-orm";
import { ReplitConnectors } from "@replit/connectors-sdk";
import {
  db,
  quoteAppointmentsTable,
  quotesTable,
  systemSettingsTable,
} from "@workspace/db";
import { logger } from "./logger";
import {
  getConfiguredSiteUrl,
  sendQuoteAppointmentConfirmationEmail,
  sendQuoteAppointmentInvitationEmail,
} from "./emailMarketing";

const TIMEZONE = "America/New_York";
const SLOT_INCREMENT_MINUTES = 30;
const DEFAULT_CONFIG = {
  enabled: true,
  timezone: TIMEZONE,
  durationMinutes: 90,
  morningStart: "09:00",
  morningEnd: "12:00",
  afternoonStart: "13:00",
  afternoonEnd: "17:00",
  minimumGapMinutes: 120,
  calendarId: "primary",
  daysToOffer: 21,
};
const SETTING_PREFIX = "quote_appointment_";
const settingDefinitions = [
  ["enabled", "Enable quote appointment invitations", String(DEFAULT_CONFIG.enabled)],
  ["timezone", "Quote appointment timezone", DEFAULT_CONFIG.timezone],
  ["duration_minutes", "Quote appointment duration in minutes", String(DEFAULT_CONFIG.durationMinutes)],
  ["morning_start", "Quote appointment morning start", DEFAULT_CONFIG.morningStart],
  ["morning_end", "Quote appointment morning end", DEFAULT_CONFIG.morningEnd],
  ["afternoon_start", "Quote appointment afternoon start", DEFAULT_CONFIG.afternoonStart],
  ["afternoon_end", "Quote appointment afternoon end", DEFAULT_CONFIG.afternoonEnd],
  ["minimum_gap_minutes", "Quote appointment minimum gap", String(DEFAULT_CONFIG.minimumGapMinutes)],
  ["calendar_id", "Google Calendar used for quote appointments", DEFAULT_CONFIG.calendarId],
  ["days_to_offer", "Quote appointment booking horizon", String(DEFAULT_CONFIG.daysToOffer)],
] as const;

type AppointmentConfig = typeof DEFAULT_CONFIG;
type LocalParts = { year: number; month: number; day: number; hour: number; minute: number; second: number };
type BusyInterval = { start: Date; end: Date; summary?: string | null; htmlLink?: string | null };
type AppointmentSlot = { date: string; startTime: string; start: string; end: string; period: "morning" | "afternoon" };

const connectors = new ReplitConnectors();

function settingKey(suffix: string) {
  return `${SETTING_PREFIX}${suffix}`;
}

async function readSettings() {
  const rows = await db
    .select({ key: systemSettingsTable.key, value: systemSettingsTable.value })
    .from(systemSettingsTable)
    .where(or(...settingDefinitions.map(([suffix]) => eq(systemSettingsTable.key, settingKey(suffix)))));
  return new Map(rows.map((row) => [row.key, row.value ?? ""]));
}

function parseInteger(value: string | undefined, fallback: number, min: number, max: number) {
  const parsed = Number(value);
  return Number.isInteger(parsed) ? Math.min(max, Math.max(min, parsed)) : fallback;
}

function validTime(value: string | undefined, fallback: string) {
  return /^\d{2}:[0-5]\d$/.test(value ?? "") ? value! : fallback;
}

function validTimezone(value: string | undefined, fallback: string) {
  if (!value) return fallback;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: value }).format();
    return value;
  } catch {
    return fallback;
  }
}

export async function getQuoteAppointmentConfig(): Promise<AppointmentConfig> {
  const values = await readSettings();
  return {
    enabled: values.get(settingKey("enabled")) !== "false",
    timezone: validTimezone(values.get(settingKey("timezone")), DEFAULT_CONFIG.timezone),
    durationMinutes: parseInteger(values.get(settingKey("duration_minutes")), DEFAULT_CONFIG.durationMinutes, 30, 240),
    morningStart: validTime(values.get(settingKey("morning_start")), DEFAULT_CONFIG.morningStart),
    morningEnd: validTime(values.get(settingKey("morning_end")), DEFAULT_CONFIG.morningEnd),
    afternoonStart: validTime(values.get(settingKey("afternoon_start")), DEFAULT_CONFIG.afternoonStart),
    afternoonEnd: validTime(values.get(settingKey("afternoon_end")), DEFAULT_CONFIG.afternoonEnd),
    minimumGapMinutes: parseInteger(values.get(settingKey("minimum_gap_minutes")), DEFAULT_CONFIG.minimumGapMinutes, 0, 480),
    calendarId: values.get(settingKey("calendar_id"))?.trim() || DEFAULT_CONFIG.calendarId,
    daysToOffer: parseInteger(values.get(settingKey("days_to_offer")), DEFAULT_CONFIG.daysToOffer, 7, 60),
  };
}

export async function saveQuoteAppointmentConfig(input: Partial<AppointmentConfig>) {
  const current = await getQuoteAppointmentConfig();
  const next: AppointmentConfig = {
    enabled: input.enabled ?? current.enabled,
    timezone: validTimezone(input.timezone, current.timezone),
    durationMinutes: parseInteger(String(input.durationMinutes ?? current.durationMinutes), current.durationMinutes, 30, 240),
    morningStart: validTime(input.morningStart, current.morningStart),
    morningEnd: validTime(input.morningEnd, current.morningEnd),
    afternoonStart: validTime(input.afternoonStart, current.afternoonStart),
    afternoonEnd: validTime(input.afternoonEnd, current.afternoonEnd),
    minimumGapMinutes: parseInteger(String(input.minimumGapMinutes ?? current.minimumGapMinutes), current.minimumGapMinutes, 0, 480),
    calendarId: input.calendarId?.trim() || current.calendarId,
    daysToOffer: parseInteger(String(input.daysToOffer ?? current.daysToOffer), current.daysToOffer, 7, 60),
  };
  if (toMinutes(next.morningStart) >= toMinutes(next.morningEnd)) throw new Error("El horario de mañana no es válido.");
  if (toMinutes(next.afternoonStart) >= toMinutes(next.afternoonEnd)) throw new Error("El horario de tarde no es válido.");
  for (const [suffix, label] of settingDefinitions) {
    const value = suffix === "enabled" ? String(next.enabled)
      : suffix === "timezone" ? next.timezone
        : suffix === "duration_minutes" ? String(next.durationMinutes)
          : suffix === "morning_start" ? next.morningStart
            : suffix === "morning_end" ? next.morningEnd
              : suffix === "afternoon_start" ? next.afternoonStart
                : suffix === "afternoon_end" ? next.afternoonEnd
                  : suffix === "minimum_gap_minutes" ? String(next.minimumGapMinutes)
                    : suffix === "calendar_id" ? next.calendarId
                      : String(next.daysToOffer);
    await db.insert(systemSettingsTable).values({
      key: settingKey(suffix),
      value,
      label,
      category: "calendar",
      isSecret: false,
    }).onConflictDoUpdate({
      target: systemSettingsTable.key,
      set: { value, updatedAt: new Date() },
    });
  }
  return next;
}

function secret() {
  return process.env.SESSION_SECRET?.trim() || "iron-transformation-appointment-token";
}

export function createBookingToken(quoteId: number) {
  const signature = createHmac("sha256", secret()).update(`quote:${quoteId}`).digest("base64url");
  return `${quoteId}.${signature}`;
}

function tokenHash(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export function verifyBookingToken(token: string) {
  const match = token.match(/^(\d+)\.([A-Za-z0-9_-]+)$/);
  if (!match) return null;
  const quoteId = Number(match[1]);
  if (!Number.isSafeInteger(quoteId) || quoteId <= 0) return null;
  const expected = createBookingToken(quoteId);
  const actualBuffer = Buffer.from(token);
  const expectedBuffer = Buffer.from(expected);
  return actualBuffer.length === expectedBuffer.length && timingSafeEqual(actualBuffer, expectedBuffer)
    ? { quoteId, tokenHash: tokenHash(token) }
    : null;
}

function getLocalParts(date: Date, timezone: string): LocalParts {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const values = Object.fromEntries(parts.filter((part) => part.type !== "literal").map((part) => [part.type, Number(part.value)]));
  return { year: values.year, month: values.month, day: values.day, hour: values.hour, minute: values.minute, second: values.second };
}

function localPartsToUtc(parts: Omit<LocalParts, "second"> & { second?: number }, timezone: string) {
  const desiredUtcMs = Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second ?? 0);
  const actual = getLocalParts(new Date(desiredUtcMs), timezone);
  const actualAsUtcMs = Date.UTC(actual.year, actual.month - 1, actual.day, actual.hour, actual.minute, actual.second);
  return new Date(desiredUtcMs + (desiredUtcMs - actualAsUtcMs));
}

function addDays(parts: Pick<LocalParts, "year" | "month" | "day">, days: number) {
  const date = new Date(Date.UTC(parts.year, parts.month - 1, parts.day + days));
  return { year: date.getUTCFullYear(), month: date.getUTCMonth() + 1, day: date.getUTCDate() };
}

function dateKey(parts: Pick<LocalParts, "year" | "month" | "day">) {
  return `${parts.year.toString().padStart(4, "0")}-${parts.month.toString().padStart(2, "0")}-${parts.day.toString().padStart(2, "0")}`;
}

function parseDateKey(value: string) {
  const match = value.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return null;
  return { year: Number(match[1]), month: Number(match[2]), day: Number(match[3]) };
}

function toMinutes(value: string) {
  const [hour, minute] = value.split(":").map(Number);
  return hour * 60 + minute;
}

function minutesToTime(value: number) {
  return `${Math.floor(value / 60).toString().padStart(2, "0")}:${(value % 60).toString().padStart(2, "0")}`;
}

function isWeekday(parts: Pick<LocalParts, "year" | "month" | "day">) {
  const day = new Date(Date.UTC(parts.year, parts.month - 1, parts.day)).getUTCDay();
  return day !== 0 && day !== 6;
}

function intervalOverlaps(start: Date, end: Date, busy: BusyInterval) {
  return start < busy.end && end > busy.start;
}

function appointmentPeriod(start: Date, timezone: string, config: AppointmentConfig): "morning" | "afternoon" | null {
  const local = getLocalParts(start, timezone);
  const minutes = local.hour * 60 + local.minute;
  if (minutes >= toMinutes(config.morningStart) && minutes < toMinutes(config.morningEnd)) return "morning";
  if (minutes >= toMinutes(config.afternoonStart) && minutes < toMinutes(config.afternoonEnd)) return "afternoon";
  return null;
}

function getCalendarPath(calendarId: string, resource: string) {
  return `/calendar/v3/calendars/${encodeURIComponent(calendarId)}/${resource}`;
}

type CalendarRequestInit = {
  method?: string;
  headers?: Record<string, string>;
  body?: string;
};

async function calendarRequest<T>(path: string, init?: CalendarRequestInit): Promise<T> {
  const response = await connectors.proxy("google-calendar", path, init);
  const payload = await response.json().catch(() => ({})) as { error?: { message?: unknown } };
  if (!response.ok) {
    throw new Error(`Google Calendar respondió ${response.status}: ${typeof payload.error?.message === "string" ? payload.error.message : "solicitud rechazada"}`);
  }
  return payload as T;
}

async function getCalendarBusyIntervals(start: Date, end: Date, config: AppointmentConfig): Promise<BusyInterval[]> {
  const busy: BusyInterval[] = [];
  let pageToken: string | undefined;
  for (let page = 0; page < 5; page += 1) {
    const params = new URLSearchParams({
      timeMin: start.toISOString(),
      timeMax: end.toISOString(),
      timeZone: config.timezone,
      singleEvents: "true",
      orderBy: "startTime",
      showDeleted: "false",
      maxResults: "2500",
      fields: "nextPageToken,items(id,status,summary,start,end,transparency,htmlLink)",
    });
    if (pageToken) params.set("pageToken", pageToken);
    const payload = await calendarRequest<{
      nextPageToken?: string;
      items?: Array<{
        id?: string;
        status?: string;
        summary?: string;
        transparency?: string;
        htmlLink?: string;
        start?: { dateTime?: string; date?: string };
        end?: { dateTime?: string; date?: string };
      }>;
    }>(`${getCalendarPath(config.calendarId, "events")}?${params.toString()}`);
    for (const event of payload.items ?? []) {
      if (event.status === "cancelled" || event.transparency === "transparent") continue;
      const eventStart = event.start?.dateTime ? new Date(event.start.dateTime) : event.start?.date ? new Date(`${event.start.date}T00:00:00Z`) : null;
      const eventEnd = event.end?.dateTime ? new Date(event.end.dateTime) : event.end?.date ? new Date(`${event.end.date}T00:00:00Z`) : null;
      if (eventStart && eventEnd && !Number.isNaN(eventStart.getTime()) && !Number.isNaN(eventEnd.getTime())) {
        busy.push({ start: eventStart, end: eventEnd, summary: event.summary, htmlLink: event.htmlLink });
      }
    }
    pageToken = payload.nextPageToken;
    if (!pageToken) break;
  }
  return busy;
}

async function getBookedAppointments(start: Date, end: Date) {
  return db.select().from(quoteAppointmentsTable).where(and(
    eq(quoteAppointmentsTable.status, "booked"),
    gte(quoteAppointmentsTable.appointmentStart, start),
    lt(quoteAppointmentsTable.appointmentStart, end),
  )).orderBy(asc(quoteAppointmentsTable.appointmentStart));
}

function slotsForDate(
  date: string,
  config: AppointmentConfig,
  busy: BusyInterval[],
  booked: Array<typeof quoteAppointmentsTable.$inferSelect>,
  now = new Date(),
): AppointmentSlot[] {
  const parts = parseDateKey(date);
  if (!parts || !isWeekday(parts)) return [];
  const localBooked = booked
    .filter((appointment) => appointment.appointmentStart)
    .map((appointment) => ({
      appointment,
      local: getLocalParts(appointment.appointmentStart!, config.timezone),
      period: appointmentPeriod(appointment.appointmentStart!, config.timezone, config),
    }))
    .filter((item) => dateKey(item.local) === date);
  const usedPeriods = new Set(localBooked.map((item) => item.period).filter(Boolean));
  const windows: Array<{ period: "morning" | "afternoon"; start: string; end: string }> = [
    { period: "morning", start: config.morningStart, end: config.morningEnd },
    { period: "afternoon", start: config.afternoonStart, end: config.afternoonEnd },
  ];
  const result: AppointmentSlot[] = [];
  for (const window of windows) {
    if (usedPeriods.has(window.period)) continue;
    for (let minutes = toMinutes(window.start); minutes + config.durationMinutes <= toMinutes(window.end); minutes += SLOT_INCREMENT_MINUTES) {
      const start = localPartsToUtc({ ...parts, hour: Math.floor(minutes / 60), minute: minutes % 60 }, config.timezone);
      const end = new Date(start.getTime() + config.durationMinutes * 60_000);
      if (start <= now) continue;
      if (busy.some((interval) => intervalOverlaps(start, end, interval))) continue;
      const opposite = localBooked.find((item) => item.period && item.period !== window.period);
      if (opposite?.appointment.appointmentStart && opposite.appointment.appointmentEnd) {
        const gap = window.period === "morning"
          ? opposite.appointment.appointmentStart.getTime() - end.getTime()
          : start.getTime() - opposite.appointment.appointmentEnd.getTime();
        if (gap < config.minimumGapMinutes * 60_000) continue;
      }
      result.push({
        date,
        startTime: minutesToTime(minutes),
        start: start.toISOString(),
        end: end.toISOString(),
        period: window.period,
      });
    }
  }
  return result;
}

async function getAvailability(config: AppointmentConfig, from = new Date()) {
  const localNow = getLocalParts(from, config.timezone);
  const firstDate = addDays(localNow, 1);
  const lastDate = addDays(firstDate, config.daysToOffer);
  const windowStart = localPartsToUtc({ ...firstDate, hour: 0, minute: 0 }, config.timezone);
  const windowEnd = localPartsToUtc({ ...lastDate, hour: 23, minute: 59 }, config.timezone);
  const [busy, booked] = await Promise.all([
    getCalendarBusyIntervals(windowStart, windowEnd, config),
    getBookedAppointments(windowStart, windowEnd),
  ]);
  const days: Array<{ date: string; slots: AppointmentSlot[] }> = [];
  let cursor = firstDate;
  for (let index = 0; index <= config.daysToOffer; index += 1) {
    const date = dateKey(cursor);
    const slots = slotsForDate(date, config, busy, booked, from);
    if (slots.length) days.push({ date, slots });
    cursor = addDays(cursor, 1);
  }
  return { days, timezone: config.timezone, durationMinutes: config.durationMinutes };
}

export async function getQuoteAppointmentAvailability(quoteId: number) {
  const config = await getQuoteAppointmentConfig();
  return getAvailability(config);
}

export async function queueQuoteAppointment(quoteId: number) {
  const config = await getQuoteAppointmentConfig();
  const token = createBookingToken(quoteId);
  const [appointment] = await db.insert(quoteAppointmentsTable).values({
    quoteId,
    bookingTokenHash: tokenHash(token),
    inviteScheduledAt: new Date(Date.now() + (5 * 60_000) + Math.floor(Math.random() * (5 * 60_000))),
    timezone: config.timezone,
    durationMinutes: config.durationMinutes,
    calendarId: config.calendarId,
    status: "queued",
  }).onConflictDoNothing({ target: quoteAppointmentsTable.quoteId }).returning();
  return appointment ?? null;
}

async function sendPendingAppointmentInvite(appointment: typeof quoteAppointmentsTable.$inferSelect) {
  const [quote] = await db.select().from(quotesTable).where(eq(quotesTable.id, appointment.quoteId));
  if (!quote?.customerEmail) {
    await db.update(quoteAppointmentsTable).set({
      status: "skipped",
      failureReason: "La cotización no tiene correo electrónico.",
      updatedAt: new Date(),
    }).where(eq(quoteAppointmentsTable.id, appointment.id));
    return;
  }
  try {
    const siteUrl = await getConfiguredSiteUrl();
    const result = await sendQuoteAppointmentInvitationEmail({
      customerName: quote.customerName,
      customerEmail: quote.customerEmail,
      projectType: quote.projectType,
      bookingUrl: `${siteUrl}/schedule/${createBookingToken(quote.id)}`,
      quoteId: quote.id,
      idempotencyKey: `quote:${quote.id}:appointment-invitation`,
    });
    await db.update(quoteAppointmentsTable).set({
      status: "invited",
      inviteSentAt: new Date(),
      inviteMessageId: result.messageId,
      failureReason: null,
      updatedAt: new Date(),
    }).where(eq(quoteAppointmentsTable.id, appointment.id));
  } catch (error) {
    logger.error({ err: error, quoteId: quote.id }, "Quote appointment invitation failed");
    await db.update(quoteAppointmentsTable).set({
      status: "queued",
      inviteScheduledAt: new Date(Date.now() + 5 * 60_000),
      failureReason: error instanceof Error ? error.message : "No se pudo enviar la invitación.",
      updatedAt: new Date(),
    }).where(eq(quoteAppointmentsTable.id, appointment.id));
  }
}

export async function processQuoteAppointmentInvites(now = new Date()) {
  const config = await getQuoteAppointmentConfig();
  if (!config.enabled) return 0;
  const pending = await db.select().from(quoteAppointmentsTable).where(and(
    eq(quoteAppointmentsTable.status, "queued"),
    lt(quoteAppointmentsTable.inviteScheduledAt, now),
  )).orderBy(asc(quoteAppointmentsTable.inviteScheduledAt)).limit(20);
  let processed = 0;
  for (const candidate of pending) {
    const [claimed] = await db.update(quoteAppointmentsTable).set({
      status: "sending",
      updatedAt: new Date(),
    }).where(and(
      eq(quoteAppointmentsTable.id, candidate.id),
      eq(quoteAppointmentsTable.status, "queued"),
    )).returning();
    if (!claimed) continue;
    processed += 1;
    await sendPendingAppointmentInvite(claimed);
  }
  return processed;
}

export function startQuoteAppointmentPoller() {
  const run = () => processQuoteAppointmentInvites().catch((error) => {
    logger.error({ err: error }, "Quote appointment poller failed");
  });
  void run();
  setInterval(run, 30_000);
}

export async function loadPublicAppointment(token: string) {
  const verified = verifyBookingToken(token);
  if (!verified) return null;
  const [appointment] = await db.select({
    appointment: quoteAppointmentsTable,
    quote: quotesTable,
  }).from(quoteAppointmentsTable)
    .innerJoin(quotesTable, eq(quotesTable.id, quoteAppointmentsTable.quoteId))
    .where(and(
      eq(quoteAppointmentsTable.quoteId, verified.quoteId),
      eq(quoteAppointmentsTable.bookingTokenHash, verified.tokenHash),
    ));
  return appointment ?? null;
}

export async function bookPublicAppointment(token: string, date: string, startTime: string) {
  const loaded = await loadPublicAppointment(token);
  if (!loaded) throw new Error("El enlace de agenda no es válido.");
  if (loaded.appointment.status === "booked") throw new Error("Esta cotización ya tiene una cita confirmada.");
  const config = await getQuoteAppointmentConfig();
  if (!config.enabled) throw new Error("La agenda no está disponible en este momento.");
  const parts = parseDateKey(date);
  if (!parts || !isWeekday(parts) || !/^\d{2}:[0-5]\d$/.test(startTime)) {
    throw new Error("Selecciona un horario válido.");
  }
  const start = localPartsToUtc({ ...parts, hour: Number(startTime.slice(0, 2)), minute: Number(startTime.slice(3)) }, config.timezone);
  const end = new Date(start.getTime() + config.durationMinutes * 60_000);
  const dayStart = localPartsToUtc({ ...parts, hour: 0, minute: 0 }, config.timezone);
  const dayEnd = localPartsToUtc({ ...addDays(parts, 1), hour: 0, minute: 0 }, config.timezone);
  const period = appointmentPeriod(start, config.timezone, config);
  if (!period) throw new Error("Ese horario está fuera de la ventana de visitas.");

  return db.transaction(async (tx) => {
    await tx.execute(sql`SELECT pg_advisory_xact_lock(${loaded.appointment.quoteId})`);
    const booked = await tx.select().from(quoteAppointmentsTable).where(and(
      eq(quoteAppointmentsTable.status, "booked"),
      gte(quoteAppointmentsTable.appointmentStart, dayStart),
      lt(quoteAppointmentsTable.appointmentStart, dayEnd),
    ));
    if (booked.some((appointment) => appointment.appointmentStart && appointmentPeriod(appointment.appointmentStart, config.timezone, config) === period)) {
      throw new Error(`La ventana de ${period === "morning" ? "mañana" : "tarde"} ya fue ocupada.`);
    }
    const opposite = booked.find((appointment) => appointment.appointmentStart && appointmentPeriod(appointment.appointmentStart, config.timezone, config) !== period);
    if (opposite?.appointmentStart && opposite.appointmentEnd) {
      const gap = period === "morning"
        ? opposite.appointmentStart.getTime() - end.getTime()
        : start.getTime() - opposite.appointmentEnd.getTime();
      if (gap < config.minimumGapMinutes * 60_000) throw new Error("Ese horario no deja la separación mínima entre visitas.");
    }
    const busy = await getCalendarBusyIntervals(dayStart, dayEnd, config);
    if (busy.some((interval) => intervalOverlaps(start, end, interval))) {
      throw new Error("Ese horario dejó de estar disponible. Elige otro.");
    }
    const calendarEvent = await calendarRequest<{ id?: string; htmlLink?: string }>(
      `${getCalendarPath(config.calendarId, "events")}?sendUpdates=all`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          summary: `Visita de proyecto · ${loaded.quote.customerName}`,
          description: `Visita de cotización #${loaded.quote.id} para ${loaded.quote.projectType}. Reserva creada desde el enlace público de Iron Transformation.`,
          location: [loaded.quote.siteAddress, loaded.quote.city, loaded.quote.siteState, loaded.quote.zipCode].filter(Boolean).join(", ") || undefined,
          start: { dateTime: start.toISOString(), timeZone: config.timezone },
          end: { dateTime: end.toISOString(), timeZone: config.timezone },
          attendees: loaded.quote.customerEmail ? [{ email: loaded.quote.customerEmail, displayName: loaded.quote.customerName }] : [],
        }),
      },
    );
    if (!calendarEvent.id) throw new Error("Google Calendar no devolvió el evento creado.");
    const [updated] = await tx.update(quoteAppointmentsTable).set({
      status: "booked",
      timezone: config.timezone,
      durationMinutes: config.durationMinutes,
      appointmentStart: start,
      appointmentEnd: end,
      calendarEventId: calendarEvent.id,
      calendarEventUrl: calendarEvent.htmlLink ?? null,
      bookedAt: new Date(),
      failureReason: null,
      updatedAt: new Date(),
    }).where(and(
      eq(quoteAppointmentsTable.id, loaded.appointment.id),
      eq(quoteAppointmentsTable.status, loaded.appointment.status),
    )).returning();
    if (!updated) throw new Error("La cotización ya fue reservada por otra persona.");
    return { appointment: updated, quote: loaded.quote, calendarEventUrl: calendarEvent.htmlLink ?? null };
  }).then(async (result) => {
    try {
      await sendQuoteAppointmentConfirmationEmail({
        customerName: result.quote.customerName,
        customerEmail: result.quote.customerEmail!,
        projectType: result.quote.projectType,
        start: result.appointment.appointmentStart!,
        end: result.appointment.appointmentEnd!,
        timezone: result.appointment.timezone,
        calendarEventUrl: result.calendarEventUrl,
        idempotencyKey: `quote:${result.quote.id}:appointment-confirmation:${result.appointment.id}`,
      });
    } catch (error) {
      logger.error({ err: error, quoteId: result.quote.id }, "Quote appointment confirmation failed");
    }
    return result;
  });
}

export async function resendQuoteAppointmentInvite(quoteId: number) {
  const [existing] = await db.select().from(quoteAppointmentsTable).where(eq(quoteAppointmentsTable.quoteId, quoteId));
  if (!existing) return queueQuoteAppointment(quoteId);
  if (existing.status === "booked") {
    throw new Error("La cita ya está confirmada y no necesita una nueva invitación.");
  }
  await db.update(quoteAppointmentsTable).set({
    status: "queued",
    inviteScheduledAt: new Date(),
    failureReason: null,
    updatedAt: new Date(),
  }).where(eq(quoteAppointmentsTable.id, existing.id));
  return db.select().from(quoteAppointmentsTable).where(eq(quoteAppointmentsTable.id, existing.id)).then(([row]) => row ?? null);
}

export async function listQuoteAppointments() {
  const rows = await db.select({
    appointment: quoteAppointmentsTable,
    quote: quotesTable,
  }).from(quoteAppointmentsTable)
    .innerJoin(quotesTable, eq(quotesTable.id, quoteAppointmentsTable.quoteId))
    .orderBy(asc(quoteAppointmentsTable.inviteScheduledAt));
  return rows;
}

export function serializeAppointment(row: { appointment: typeof quoteAppointmentsTable.$inferSelect; quote: typeof quotesTable.$inferSelect }) {
  const { bookingTokenHash: _bookingTokenHash, ...safeAppointment } = row.appointment;
  return {
    ...safeAppointment,
    createdAt: safeAppointment.createdAt.toISOString(),
    updatedAt: safeAppointment.updatedAt.toISOString(),
    inviteScheduledAt: safeAppointment.inviteScheduledAt.toISOString(),
    inviteSentAt: safeAppointment.inviteSentAt?.toISOString() ?? null,
    appointmentStart: safeAppointment.appointmentStart?.toISOString() ?? null,
    appointmentEnd: safeAppointment.appointmentEnd?.toISOString() ?? null,
    bookedAt: safeAppointment.bookedAt?.toISOString() ?? null,
    quote: {
      id: row.quote.id,
      customerName: row.quote.customerName,
      customerEmail: row.quote.customerEmail,
      customerPhone: row.quote.customerPhone,
      projectType: row.quote.projectType,
      siteAddress: row.quote.siteAddress,
      city: row.quote.city,
    },
  };
}