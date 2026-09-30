import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { and, asc, eq, gte, lt, or, sql } from "drizzle-orm";
import {
  db,
  quoteAppointmentsTable,
  quotesTable,
  systemSettingsTable,
} from "@workspace/db";
import { logger } from "./logger";
import {
  getConfiguredSiteUrl,
  sendQuoteAppointmentCancellationEmail,
  sendQuoteAppointmentConfirmationEmail,
  sendQuoteAppointmentInvitationEmail,
} from "./emailMarketing";
import {
  getGoogleCalendarBusyIntervals,
  overlapsGoogleCalendarBusyTime,
  removeGoogleCalendarEvent,
  syncBookedAppointmentToGoogleCalendar,
} from "./googleCalendar";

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
  daysToOffer: 21,
  googleCalendarSyncEnabled: true,
  googleCalendarId: "primary",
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
  ["days_to_offer", "Quote appointment booking horizon", String(DEFAULT_CONFIG.daysToOffer)],
  ["google_calendar_enabled", "Sync booked appointments to Google Calendar", String(DEFAULT_CONFIG.googleCalendarSyncEnabled)],
  ["google_calendar_id", "Google Calendar destination", DEFAULT_CONFIG.googleCalendarId],
] as const;

export type AppointmentConfig = typeof DEFAULT_CONFIG;
type LocalParts = { year: number; month: number; day: number; hour: number; minute: number; second: number };
export type AppointmentSlot = { date: string; startTime: string; start: string; end: string; period: "morning" | "afternoon" };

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
    daysToOffer: parseInteger(values.get(settingKey("days_to_offer")), DEFAULT_CONFIG.daysToOffer, 7, 60),
    googleCalendarSyncEnabled: values.get(settingKey("google_calendar_enabled")) !== "false",
    googleCalendarId: values.get(settingKey("google_calendar_id")) || DEFAULT_CONFIG.googleCalendarId,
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
    daysToOffer: parseInteger(String(input.daysToOffer ?? current.daysToOffer), current.daysToOffer, 7, 60),
    googleCalendarSyncEnabled: input.googleCalendarSyncEnabled ?? current.googleCalendarSyncEnabled,
    googleCalendarId: input.googleCalendarId?.trim() || current.googleCalendarId,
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
                     : suffix === "days_to_offer" ? String(next.daysToOffer)
                       : suffix === "google_calendar_enabled" ? String(next.googleCalendarSyncEnabled)
                         : next.googleCalendarId;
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

export function createBookingTokenHash(token: string) {
  return tokenHash(token);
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
  const parts = { year: Number(match[1]), month: Number(match[2]), day: Number(match[3]) };
  const date = new Date(Date.UTC(parts.year, parts.month - 1, parts.day));
  if (date.getUTCFullYear() !== parts.year || date.getUTCMonth() + 1 !== parts.month || date.getUTCDate() !== parts.day) return null;
  return parts;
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

function appointmentPeriod(start: Date, timezone: string, config: AppointmentConfig): "morning" | "afternoon" | null {
  const local = getLocalParts(start, timezone);
  const minutes = local.hour * 60 + local.minute;
  if (minutes >= toMinutes(config.morningStart) && minutes < toMinutes(config.morningEnd)) return "morning";
  if (minutes >= toMinutes(config.afternoonStart) && minutes < toMinutes(config.afternoonEnd)) return "afternoon";
  return null;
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

export function getAppointmentDateBounds(date: string, timezone: string) {
  const parts = parseDateKey(date);
  if (!parts) return null;
  return {
    start: localPartsToUtc({ ...parts, hour: 0, minute: 0 }, timezone),
    end: localPartsToUtc({ ...addDays(parts, 1), hour: 0, minute: 0 }, timezone),
  };
}

export function findAvailableAppointmentSlot(
  date: string,
  startTime: string,
  booked: Array<typeof quoteAppointmentsTable.$inferSelect>,
  config: AppointmentConfig,
  now = new Date(),
) {
  const parts = parseDateKey(date);
  if (!parts || !/^\d{2}:[0-5]\d$/.test(startTime)) return null;
  const firstDate = addDays(getLocalParts(now, config.timezone), 1);
  const lastDate = addDays(firstDate, config.daysToOffer);
  const requested = dateKey(parts);
  if (requested < dateKey(firstDate) || requested > dateKey(lastDate)) return null;
  return slotsForDate(requested, config, booked, now).find((slot) => slot.startTime === startTime) ?? null;
}

async function getAvailability(config: AppointmentConfig, from = new Date()) {
  const localNow = getLocalParts(from, config.timezone);
  const firstDate = addDays(localNow, 1);
  const lastDate = addDays(firstDate, config.daysToOffer);
  const windowStart = localPartsToUtc({ ...firstDate, hour: 0, minute: 0 }, config.timezone);
  const windowEnd = localPartsToUtc({ ...lastDate, hour: 23, minute: 59 }, config.timezone);
  const booked = await getBookedAppointments(windowStart, windowEnd);
  const days: Array<{ date: string; slots: AppointmentSlot[] }> = [];
  let cursor = firstDate;
  for (let index = 0; index <= config.daysToOffer; index += 1) {
    const date = dateKey(cursor);
    const slots = slotsForDate(date, config, booked, from);
    if (slots.length) days.push({ date, slots });
    cursor = addDays(cursor, 1);
  }
  if (!config.googleCalendarSyncEnabled) {
    return { days, timezone: config.timezone, durationMinutes: config.durationMinutes };
  }
  const calendarBusy = await getGoogleCalendarBusyIntervals(
    config.googleCalendarId,
    windowStart,
    localPartsToUtc({ ...addDays(lastDate, 1), hour: 0, minute: 0 }, config.timezone),
  );
  const availableDays = days
    .map((day) => ({
      ...day,
      slots: day.slots.filter((slot) => !overlapsGoogleCalendarBusyTime(
        new Date(slot.start),
        new Date(slot.end),
        calendarBusy,
      )),
    }))
    .filter((day) => day.slots.length > 0);
  return { days: availableDays, timezone: config.timezone, durationMinutes: config.durationMinutes };
}

export async function getQuoteAppointmentAvailability() {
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
    calendarId: "internal",
    status: "queued",
  }).onConflictDoNothing({ target: quoteAppointmentsTable.quoteId }).returning();
  return appointment ?? null;
}

export async function prepareQuoteAppointmentForVoice(quoteId: number) {
  const config = await getQuoteAppointmentConfig();
  const token = createBookingToken(quoteId);
  const [appointment] = await db.insert(quoteAppointmentsTable).values({
    quoteId,
    bookingTokenHash: tokenHash(token),
    inviteScheduledAt: new Date(),
    timezone: config.timezone,
    durationMinutes: config.durationMinutes,
    calendarId: "internal",
    status: "skipped",
    failureReason: "Voice scheduling is available; no email invitation was sent.",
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
      finish: quote.finish,
      finishColorHex: quote.finishColorHex,
      bookingUrl: `${siteUrl}/book?token=${encodeURIComponent(createBookingToken(quote.id))}`,
      quoteId: quote.id,
      idempotencyKey: `quote:${quote.id}:appointment-invitation:internal-booking-v2`,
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
  const bounds = getAppointmentDateBounds(date, config.timezone);
  if (!bounds || !/^\d{2}:[0-5]\d$/.test(startTime)) {
    throw new Error("Selecciona un horario válido.");
  }
  const calendarBusy = config.googleCalendarSyncEnabled
    ? await getGoogleCalendarBusyIntervals(config.googleCalendarId, bounds.start, bounds.end)
    : [];

  return db.transaction(async (tx) => {
    await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext(${date}))`);
    const booked = await tx.select().from(quoteAppointmentsTable).where(and(
      eq(quoteAppointmentsTable.status, "booked"),
      gte(quoteAppointmentsTable.appointmentStart, bounds.start),
      lt(quoteAppointmentsTable.appointmentStart, bounds.end),
    ));
    const slot = findAvailableAppointmentSlot(date, startTime, booked, config);
    if (!slot) throw new Error("Ese horario ya no está disponible. Elige otra hora.");
    const start = new Date(slot.start);
    const end = new Date(slot.end);
    if (overlapsGoogleCalendarBusyTime(start, end, calendarBusy)) {
      throw new Error("Ese horario coincide con un evento de Google Calendar. Elige otra hora.");
    }
    const [updated] = await tx.update(quoteAppointmentsTable).set({
      status: "booked",
      timezone: config.timezone,
      durationMinutes: config.durationMinutes,
      appointmentStart: start,
      appointmentEnd: end,
      calendarEventId: null,
      calendarEventUrl: null,
      bookedAt: new Date(),
      failureReason: null,
      updatedAt: new Date(),
    }).where(and(
      eq(quoteAppointmentsTable.id, loaded.appointment.id),
      eq(quoteAppointmentsTable.status, loaded.appointment.status),
    )).returning();
    if (!updated) throw new Error("La cotización ya fue reservada por otra persona.");
    return { appointment: updated, quote: loaded.quote };
  }).then(async (result) => {
    await syncBookedAppointmentToGoogleCalendar(result.appointment, result.quote, config);
    if (result.quote.customerEmail) {
      try {
        await sendQuoteAppointmentConfirmationEmail({
          customerName: result.quote.customerName,
          customerEmail: result.quote.customerEmail,
          projectType: result.quote.projectType,
          finish: result.quote.finish,
          finishColorHex: result.quote.finishColorHex,
          start: result.appointment.appointmentStart!,
          end: result.appointment.appointmentEnd!,
          timezone: result.appointment.timezone,
          idempotencyKey: `quote:${result.quote.id}:appointment-confirmation:${result.appointment.id}`,
        });
      } catch (error) {
        logger.error({ err: error, quoteId: result.quote.id }, "Quote appointment confirmation failed");
      }
    }
    return result;
  });
}

export async function bookQuoteAppointmentByVoice(quoteId: number, date: string, startTime: string) {
  return bookPublicAppointment(createBookingToken(quoteId), date, startTime);
}

export async function resendQuoteAppointmentInvite(quoteId: number) {
  const [existing] = await db.select().from(quoteAppointmentsTable).where(eq(quoteAppointmentsTable.quoteId, quoteId));
  if (!existing) return queueQuoteAppointment(quoteId);
  if (existing.status === "booked") {
    throw new Error("La cita ya está confirmada y no necesita una nueva invitación.");
  }
  await db.update(quoteAppointmentsTable).set({
    bookingTokenHash: tokenHash(createBookingToken(quoteId)),
    status: "queued",
    inviteScheduledAt: new Date(),
    failureReason: null,
    updatedAt: new Date(),
  }).where(eq(quoteAppointmentsTable.id, existing.id));
  return db.select().from(quoteAppointmentsTable).where(eq(quoteAppointmentsTable.id, existing.id)).then(([row]) => row ?? null);
}

export async function rescheduleQuoteAppointment(appointmentId: number, date: string, startTime: string) {
  const config = await getQuoteAppointmentConfig();
  const bounds = getAppointmentDateBounds(date, config.timezone);
  if (!bounds || !/^\d{2}:[0-5]\d$/.test(startTime)) {
    throw new Error("Selecciona una fecha y una hora válidas.");
  }
  const [loaded] = await db.select({
    appointment: quoteAppointmentsTable,
    quote: quotesTable,
  }).from(quoteAppointmentsTable)
    .innerJoin(quotesTable, eq(quotesTable.id, quoteAppointmentsTable.quoteId))
    .where(eq(quoteAppointmentsTable.id, appointmentId));
  if (!loaded) throw new Error("La cita no existe.");
  if (loaded.appointment.status !== "booked" || !loaded.appointment.appointmentStart) {
    throw new Error("Solo se pueden cambiar las citas confirmadas.");
  }

  const calendarBusy = config.googleCalendarSyncEnabled
    ? await getGoogleCalendarBusyIntervals(
      config.googleCalendarId,
      bounds.start,
      bounds.end,
      loaded.appointment.calendarEventId,
    )
    : [];
  const sourceDate = dateKey(getLocalParts(loaded.appointment.appointmentStart, config.timezone));
  const lockDates = Array.from(new Set([sourceDate, date])).sort();

  const updated = await db.transaction(async (tx) => {
    for (const lockDate of lockDates) {
      await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext(${lockDate}))`);
    }
    const [current] = await tx.select().from(quoteAppointmentsTable)
      .where(eq(quoteAppointmentsTable.id, appointmentId));
    if (!current || current.status !== "booked" || !current.appointmentStart) {
      throw new Error("La cita cambió mientras la editabas. Actualiza la agenda e inténtalo de nuevo.");
    }
    const booked = await tx.select().from(quoteAppointmentsTable).where(and(
      eq(quoteAppointmentsTable.status, "booked"),
      gte(quoteAppointmentsTable.appointmentStart, bounds.start),
      lt(quoteAppointmentsTable.appointmentStart, bounds.end),
    ));
    const slot = findAvailableAppointmentSlot(date, startTime, booked.filter((item) => item.id !== appointmentId), config);
    if (!slot) throw new Error("Ese horario ya no está disponible. Elige otra hora.");
    const start = new Date(slot.start);
    const end = new Date(slot.end);
    if (overlapsGoogleCalendarBusyTime(start, end, calendarBusy)) {
      throw new Error("Ese horario coincide con un evento de Google Calendar. Elige otra hora.");
    }
    const [saved] = await tx.update(quoteAppointmentsTable).set({
      timezone: config.timezone,
      durationMinutes: config.durationMinutes,
      appointmentStart: start,
      appointmentEnd: end,
      failureReason: null,
      updatedAt: new Date(),
    }).where(and(
      eq(quoteAppointmentsTable.id, appointmentId),
      eq(quoteAppointmentsTable.status, "booked"),
      eq(quoteAppointmentsTable.appointmentStart, current.appointmentStart),
    )).returning();
    if (!saved) throw new Error("La cita cambió mientras la editabas. Actualiza la agenda e inténtalo de nuevo.");
    return saved;
  });

  await syncBookedAppointmentToGoogleCalendar(updated, loaded.quote, config);
  if (loaded.quote.customerEmail) {
    try {
      await sendQuoteAppointmentConfirmationEmail({
        customerName: loaded.quote.customerName,
        customerEmail: loaded.quote.customerEmail,
        projectType: loaded.quote.projectType,
        finish: loaded.quote.finish,
        finishColorHex: loaded.quote.finishColorHex,
        start: updated.appointmentStart!,
        end: updated.appointmentEnd!,
        timezone: updated.timezone,
        idempotencyKey: `quote:${loaded.quote.id}:appointment-rescheduled:${updated.updatedAt.toISOString()}`,
      });
    } catch (error) {
      logger.error({ err: error, quoteId: loaded.quote.id }, "Appointment reschedule email failed");
    }
  }
  return { appointment: updated, quote: loaded.quote };
}

export async function cancelQuoteAppointment(appointmentId: number) {
  const config = await getQuoteAppointmentConfig();
  const [loaded] = await db.select({
    appointment: quoteAppointmentsTable,
    quote: quotesTable,
  }).from(quoteAppointmentsTable)
    .innerJoin(quotesTable, eq(quotesTable.id, quoteAppointmentsTable.quoteId))
    .where(eq(quoteAppointmentsTable.id, appointmentId));
  if (!loaded) throw new Error("La cita no existe.");

  const result = await db.transaction(async (tx) => {
    const [before] = await tx.select().from(quoteAppointmentsTable)
      .where(eq(quoteAppointmentsTable.id, appointmentId));
    if (!before) throw new Error("La cita no existe.");
    if (before.appointmentStart) {
      const localDate = dateKey(getLocalParts(before.appointmentStart, config.timezone));
      await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext(${localDate}))`);
    }
    const [current] = await tx.select().from(quoteAppointmentsTable)
      .where(eq(quoteAppointmentsTable.id, appointmentId));
    if (!current) throw new Error("La cita no existe.");
    if (current.status === "cancelled") return { appointment: current, wasBooked: false };
    if (current.status === "sending") {
      throw new Error("La invitación se está enviando. Actualiza el registro e inténtalo de nuevo.");
    }
    const [cancelled] = await tx.update(quoteAppointmentsTable).set({
      status: "cancelled",
      bookingTokenHash: tokenHash(randomBytes(32).toString("hex")),
      updatedAt: new Date(),
    }).where(eq(quoteAppointmentsTable.id, appointmentId)).returning();
    if (!cancelled) throw new Error("No se pudo cancelar la cita.");
    return { appointment: cancelled, wasBooked: current.status === "booked" };
  });

  if (result.wasBooked && loaded.quote.customerEmail && result.appointment.appointmentStart) {
    try {
      await sendQuoteAppointmentCancellationEmail({
        customerName: loaded.quote.customerName,
        customerEmail: loaded.quote.customerEmail,
        projectType: loaded.quote.projectType,
        finish: loaded.quote.finish,
        finishColorHex: loaded.quote.finishColorHex,
        start: result.appointment.appointmentStart,
        timezone: result.appointment.timezone,
        idempotencyKey: `quote:${loaded.quote.id}:appointment-cancelled:${result.appointment.updatedAt.toISOString()}`,
      });
    } catch (error) {
      logger.error({ err: error, quoteId: loaded.quote.id }, "Appointment cancellation email failed");
    }
  }

  if (result.appointment.calendarEventId && result.appointment.calendarId !== "internal") {
    try {
      await removeGoogleCalendarEvent(result.appointment.calendarId, result.appointment.calendarEventId);
      await db.update(quoteAppointmentsTable).set({
        calendarEventId: null,
        calendarEventUrl: null,
        failureReason: null,
        updatedAt: new Date(),
      }).where(eq(quoteAppointmentsTable.id, appointmentId));
    } catch (error) {
      const message = error instanceof Error ? error.message : "No se pudo quitar el evento de Google Calendar.";
      logger.error({ err: error, appointmentId }, "Google Calendar cancellation failed");
      await db.update(quoteAppointmentsTable).set({
        failureReason: `Google Calendar: ${message}`,
        updatedAt: new Date(),
      }).where(eq(quoteAppointmentsTable.id, appointmentId));
    }
  }

  const [finalRow] = await db.select({
    appointment: quoteAppointmentsTable,
    quote: quotesTable,
  }).from(quoteAppointmentsTable)
    .innerJoin(quotesTable, eq(quotesTable.id, quoteAppointmentsTable.quoteId))
    .where(eq(quoteAppointmentsTable.id, appointmentId));
  if (!finalRow) throw new Error("La cita ya no está disponible.");
  return finalRow;
}

export async function permanentlyDeleteCancelledQuoteAppointment(appointmentId: number) {
  const [appointment] = await db.select().from(quoteAppointmentsTable)
    .where(eq(quoteAppointmentsTable.id, appointmentId));
  if (!appointment) throw new Error("La cita no existe.");
  if (appointment.status !== "cancelled") {
    throw new Error("Solo se pueden borrar permanentemente citas canceladas.");
  }

  if (appointment.calendarEventId && appointment.calendarId !== "internal") {
    try {
      await removeGoogleCalendarEvent(appointment.calendarId, appointment.calendarEventId);
    } catch (error) {
      const message = error instanceof Error ? error.message : "No se pudo quitar el evento de Google Calendar.";
      logger.error({ err: error, appointmentId }, "Could not remove Google Calendar event before permanent appointment deletion");
      await db.update(quoteAppointmentsTable).set({
        failureReason: `Google Calendar: ${message}`,
        updatedAt: new Date(),
      }).where(and(
        eq(quoteAppointmentsTable.id, appointmentId),
        eq(quoteAppointmentsTable.status, "cancelled"),
      ));
      throw new Error(`No se pudo quitar el evento de Google Calendar; la cita se conservó. ${message}`);
    }
  }

  const [deleted] = await db.delete(quoteAppointmentsTable).where(and(
    eq(quoteAppointmentsTable.id, appointmentId),
    eq(quoteAppointmentsTable.status, "cancelled"),
  )).returning({ id: quoteAppointmentsTable.id });
  if (!deleted) {
    throw new Error("La cita cambió mientras se eliminaba y se conservó. Actualiza la lista e inténtalo de nuevo.");
  }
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