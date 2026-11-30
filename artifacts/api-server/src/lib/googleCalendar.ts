import { ReplitConnectors } from "@replit/connectors-sdk";
import { and, eq, or } from "drizzle-orm";
import {
  db,
  quoteAppointmentsTable,
  quotesTable,
  systemSettingsTable,
} from "@workspace/db";
import { logger } from "./logger";

const connectors = new ReplitConnectors();
const ENABLED_KEY = "quote_appointment_google_calendar_enabled";
const CALENDAR_ID_KEY = "quote_appointment_google_calendar_id";

export type GoogleCalendarSyncSettings = {
  googleCalendarSyncEnabled: boolean;
  googleCalendarId: string;
};

type CalendarEvent = {
  id?: string;
  htmlLink?: string;
  summary?: string;
  location?: string;
  status?: string;
  transparency?: string;
  start?: { dateTime?: string; date?: string };
  end?: { dateTime?: string; date?: string };
};

type BusyInterval = { start: Date; end: Date };
const calendarTimeZoneCache = new Map<string, { timeZone: string; expiresAt: number }>();

class GoogleCalendarRequestError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

async function calendarRequest(path: string, init?: Parameters<typeof connectors.proxy>[2]) {
  const response = await connectors.proxy("google-calendar", path, init);
  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    throw new GoogleCalendarRequestError(
      detail || `Google Calendar respondió con el estado ${response.status}.`,
      response.status,
    );
  }
  return response;
}

export async function getGoogleCalendarSyncSettings(): Promise<GoogleCalendarSyncSettings> {
  const rows = await db
    .select({ key: systemSettingsTable.key, value: systemSettingsTable.value })
    .from(systemSettingsTable)
    .where(or(
      eq(systemSettingsTable.key, ENABLED_KEY),
      eq(systemSettingsTable.key, CALENDAR_ID_KEY),
    ));
  const values = new Map(rows.map((row) => [row.key, row.value ?? ""]));
  return {
    googleCalendarSyncEnabled: values.get(ENABLED_KEY) !== "false",
    googleCalendarId: values.get(CALENDAR_ID_KEY) || "primary",
  };
}

export async function listWritableGoogleCalendars() {
  const response = await calendarRequest(
    "/calendar/v3/users/me/calendarList?maxResults=250",
    { method: "GET" },
  );
  const data = await response.json() as {
    items?: Array<{
      id: string;
      summary?: string;
      primary?: boolean;
      accessRole?: string;
      timeZone?: string;
    }>;
  };
  return (data.items ?? [])
    .filter((calendar) => calendar.accessRole === "owner" || calendar.accessRole === "writer")
    .map((calendar) => ({
      id: calendar.id,
      summary: calendar.summary || (calendar.primary ? "Mi calendario principal" : "Calendario"),
      primary: calendar.primary ?? false,
      accessRole: calendar.accessRole || "reader",
      timeZone: calendar.timeZone || "UTC",
    }));
}

export function localDateBoundaryToUtc(value: string, timeZone: string) {
  const match = value.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return null;
  const parts = { year: Number(match[1]), month: Number(match[2]), day: Number(match[3]) };
  const desiredUtcMs = Date.UTC(parts.year, parts.month - 1, parts.day);
  const actualParts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(desiredUtcMs));
  const actual = Object.fromEntries(actualParts
    .filter((part) => part.type !== "literal")
    .map((part) => [part.type, Number(part.value)]));
  const actualAsUtcMs = Date.UTC(actual.year, actual.month - 1, actual.day, actual.hour, actual.minute, actual.second);
  return new Date(desiredUtcMs + (desiredUtcMs - actualAsUtcMs));
}

async function getCalendarTimeZone(calendarId: string) {
  const cached = calendarTimeZoneCache.get(calendarId);
  if (cached && cached.expiresAt > Date.now()) return cached.timeZone;
  const response = await calendarRequest(
    `/calendar/v3/calendars/${encodeURIComponent(calendarId)}?fields=timeZone`,
    { method: "GET" },
  );
  const data = await response.json() as { timeZone?: string };
  const timeZone = data.timeZone || "UTC";
  calendarTimeZoneCache.set(calendarId, { timeZone, expiresAt: Date.now() + 15 * 60_000 });
  return timeZone;
}

function eventDate(value: string | undefined, calendarTimeZone: string) {
  if (!value) return null;
  if (value.length === 10) return localDateBoundaryToUtc(value, calendarTimeZone);
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

async function readCalendarEvents(calendarId: string, start: Date, end: Date) {
  const calendarTimeZone = await getCalendarTimeZone(calendarId);
  const baseParams = new URLSearchParams({
    timeMin: start.toISOString(),
    timeMax: end.toISOString(),
    singleEvents: "true",
    orderBy: "startTime",
    showDeleted: "false",
    maxResults: "2500",
    fields: "nextPageToken,items(id,summary,location,htmlLink,status,transparency,start,end)",
  });
  const events: CalendarEvent[] = [];
  let pageToken: string | undefined;
  let pageCount = 0;

  do {
    const params = new URLSearchParams(baseParams);
    if (pageToken) params.set("pageToken", pageToken);
    const response = await calendarRequest(
      `/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events?${params.toString()}`,
      { method: "GET" },
    );
    const page = await response.json() as { items?: CalendarEvent[]; nextPageToken?: string };
    events.push(...(page.items ?? []));
    pageToken = page.nextPageToken;
    pageCount += 1;
  } while (pageToken && pageCount < 5);

  if (pageToken) {
    throw new Error("El calendario contiene demasiados eventos para consultar este periodo.");
  }
  return { calendarTimeZone, events };
}

export async function listGoogleCalendarEvents(
  calendarId: string,
  start: Date,
  end: Date,
 ) {
  const { calendarTimeZone, events } = await readCalendarEvents(calendarId, start, end);
  return events.flatMap((event) => {
    if (event.status === "cancelled" || event.transparency === "transparent" || !event.id) return [];
    const eventStart = eventDate(event.start?.dateTime ?? event.start?.date, calendarTimeZone);
    const eventEnd = eventDate(event.end?.dateTime ?? event.end?.date, calendarTimeZone);
    if (!eventStart || !eventEnd || eventEnd <= eventStart) return [];
    return [{
      id: event.id,
      summary: event.summary?.trim() || "Evento ocupado",
      start: eventStart.toISOString(),
      end: eventEnd.toISOString(),
      allDay: Boolean(event.start?.date && !event.start.dateTime),
      location: event.location ?? null,
      htmlLink: event.htmlLink ?? null,
    }];
  });
}

export async function getGoogleCalendarBusyIntervals(
  calendarId: string,
  start: Date,
  end: Date,
  ignoreEventId?: string | null,
): Promise<BusyInterval[]> {
  const events = await listGoogleCalendarEvents(calendarId, start, end);
  return events
    .filter((event) => event.id !== ignoreEventId)
    .map((event) => ({ start: new Date(event.start), end: new Date(event.end) }));
}

export function overlapsGoogleCalendarBusyTime(
  start: Date,
  end: Date,
  intervals: BusyInterval[],
) {
  return intervals.some((interval) => start < interval.end && end > interval.start);
}

async function deleteCalendarEvent(calendarId: string, eventId: string) {
  try {
    await calendarRequest(
      `/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events/${encodeURIComponent(eventId)}?sendUpdates=none`,
      { method: "DELETE" },
    );
  } catch (error) {
    if (error instanceof GoogleCalendarRequestError && error.status === 404) return;
    throw error;
  }
}

export async function removeGoogleCalendarEvent(calendarId: string, eventId: string) {
  await deleteCalendarEvent(calendarId, eventId);
}

export async function syncBookedAppointmentToGoogleCalendar(
  appointment: typeof quoteAppointmentsTable.$inferSelect,
  quote: typeof quotesTable.$inferSelect,
  settings?: GoogleCalendarSyncSettings,
) {
  const calendarSettings = settings ?? await getGoogleCalendarSyncSettings();
  if (!calendarSettings.googleCalendarSyncEnabled || appointment.status !== "booked" ||
      !appointment.appointmentStart || !appointment.appointmentEnd) {
    return { synced: false };
  }

  const calendarId = calendarSettings.googleCalendarId || "primary";
  let eventId = appointment.calendarEventId;
  const oldCalendarId = appointment.calendarId || "primary";

  try {
    if (eventId && oldCalendarId !== calendarId) {
      await deleteCalendarEvent(oldCalendarId, eventId);
      eventId = null;
    }

    const event = {
      summary: `Visita de sitio · ${quote.customerName} · ${quote.projectType}`,
      description: `Iron Transformation · Cotización #${quote.id}`,
      location: [quote.siteAddress, quote.city].filter(Boolean).join(", ") || undefined,
      start: {
        dateTime: appointment.appointmentStart.toISOString(),
        timeZone: appointment.timezone,
      },
      end: {
        dateTime: appointment.appointmentEnd.toISOString(),
        timeZone: appointment.timezone,
      },
      extendedProperties: {
        private: { ironTransformationQuoteId: String(quote.id) },
      },
    };
    const path = `/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events`;
    let response: Response;
    if (eventId) {
      try {
        response = await calendarRequest(
          `${path}/${encodeURIComponent(eventId)}?sendUpdates=none`,
          { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(event) },
        );
      } catch (error) {
        if (!(error instanceof GoogleCalendarRequestError) || error.status !== 404) throw error;
        eventId = null;
        response = await calendarRequest(
          `${path}?sendUpdates=none`,
          { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(event) },
        );
      }
    } else {
      response = await calendarRequest(
        `${path}?sendUpdates=none`,
        { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(event) },
      );
    }
    const createdOrUpdated = await response.json() as { id?: string; htmlLink?: string };
    if (!createdOrUpdated.id) throw new Error("Google Calendar no devolvió el identificador del evento.");
    const [saved] = await db.update(quoteAppointmentsTable).set({
      calendarId,
      calendarEventId: createdOrUpdated.id,
      calendarEventUrl: createdOrUpdated.htmlLink ?? null,
      failureReason: null,
      updatedAt: new Date(),
    }).where(eq(quoteAppointmentsTable.id, appointment.id)).returning({ id: quoteAppointmentsTable.id });
    return { synced: Boolean(saved) };
  } catch (error) {
    const message = error instanceof Error ? error.message : "No se pudo sincronizar con Google Calendar.";
    logger.error({ err: error, appointmentId: appointment.id }, "Google Calendar appointment sync failed");
    await db.update(quoteAppointmentsTable).set({
      failureReason: `Google Calendar: ${message}`,
      updatedAt: new Date(),
    }).where(and(
      eq(quoteAppointmentsTable.id, appointment.id),
      eq(quoteAppointmentsTable.status, "booked"),
    ));
    return { synced: false, error: message };
  }
}

export async function syncBookedQuoteAppointments() {
  const settings = await getGoogleCalendarSyncSettings();
  if (!settings.googleCalendarSyncEnabled) {
    throw new Error("Activa la sincronización con Google Calendar antes de sincronizar las citas.");
  }
  const rows = await db.select({
    appointment: quoteAppointmentsTable,
    quote: quotesTable,
  }).from(quoteAppointmentsTable)
    .innerJoin(quotesTable, eq(quotesTable.id, quoteAppointmentsTable.quoteId))
    .where(eq(quoteAppointmentsTable.status, "booked"));

  let synced = 0;
  let failed = 0;
  for (const row of rows) {
    const result = await syncBookedAppointmentToGoogleCalendar(row.appointment, row.quote, settings);
    if (result.synced) synced += 1;
    else failed += 1;
  }
  return { synced, failed };
}