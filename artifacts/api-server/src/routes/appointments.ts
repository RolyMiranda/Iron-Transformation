import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db, quoteAppointmentsTable, quotesTable } from "@workspace/db";
import { adminAuth } from "../middleware/adminAuth";
import { cancelScheduledAppointmentMessages } from "../lib/twilioMessaging";
import {
  bookPublicAppointment,
  getQuoteAppointmentAvailability,
  getQuoteAppointmentConfig,
  listQuoteAppointments,
  loadPublicAppointment,
  resendQuoteAppointmentInvite,
  rescheduleQuoteAppointment,
  cancelQuoteAppointment,
  permanentlyDeleteCancelledQuoteAppointment,
  saveQuoteAppointmentConfig,
  serializeAppointment,
  verifyBookingToken,
} from "../lib/quoteAppointments";
import {
  listGoogleCalendarEvents,
  listWritableGoogleCalendars,
  localDateBoundaryToUtc,
  syncBookedQuoteAppointments,
} from "../lib/googleCalendar";

const router: IRouter = Router();
const configSchema = z.object({
  enabled: z.boolean(),
  timezone: z.string().min(1).max(80),
  durationMinutes: z.number().int().min(30).max(240),
  morningStart: z.string().regex(/^\d{2}:[0-5]\d$/),
  morningEnd: z.string().regex(/^\d{2}:[0-5]\d$/),
  afternoonStart: z.string().regex(/^\d{2}:[0-5]\d$/),
  afternoonEnd: z.string().regex(/^\d{2}:[0-5]\d$/),
  minimumGapMinutes: z.number().int().min(0).max(480),
  daysToOffer: z.number().int().min(7).max(60),
  googleCalendarSyncEnabled: z.boolean(),
  googleCalendarId: z.string().min(1).max(255),
});
const bookingSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  startTime: z.string().regex(/^\d{2}:[0-5]\d$/),
});
const scheduleSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  startTime: z.string().regex(/^\d{2}:[0-5]\d$/),
});
const googleCalendarRangeSchema = z.object({
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
}).refine((range) => range.endDate > range.startDate, "El final del rango debe ser posterior al inicio.");

router.get("/appointments/availability", async (req, res): Promise<void> => {
  try {
    const config = await getQuoteAppointmentConfig();
    if (!config.enabled) {
      res.status(503).json({ error: "La agenda no está disponible en este momento." });
      return;
    }
    const availability = await getQuoteAppointmentAvailability();
    res.json(availability);
  } catch (error) {
    req.log.error({ err: error }, "Public quote appointment availability failed");
    res.status(502).json({ error: "No pudimos consultar los horarios. Intenta de nuevo." });
  }
});

router.get("/appointments/:token/availability", async (req, res): Promise<void> => {
  const token = String(req.params.token);
  const loaded = await loadPublicAppointment(token);
  if (!loaded) {
    res.status(404).json({ error: "Este enlace de agenda no es válido o ya no está disponible." });
    return;
  }
  if (loaded.appointment.status === "booked") {
    res.json({
      status: "booked",
      customerName: loaded.quote.customerName,
      projectType: loaded.quote.projectType,
      appointmentStart: loaded.appointment.appointmentStart?.toISOString() ?? null,
      appointmentEnd: loaded.appointment.appointmentEnd?.toISOString() ?? null,
      timezone: loaded.appointment.timezone,
    });
    return;
  }
  try {
    const config = await getQuoteAppointmentConfig();
    if (!config.enabled) {
      res.status(503).json({ error: "La agenda no está disponible en este momento." });
      return;
    }
    const availability = await getQuoteAppointmentAvailability();
    res.json({
      status: "available",
      customerName: loaded.quote.customerName,
      projectType: loaded.quote.projectType,
      timezone: availability.timezone,
      durationMinutes: availability.durationMinutes,
      days: availability.days,
    });
  } catch (error) {
    req.log.error({ err: error }, "Public appointment availability failed");
    res.status(502).json({ error: "No pudimos consultar la disponibilidad del calendario. Intenta de nuevo." });
  }
});

router.post("/appointments/:token/book", async (req, res): Promise<void> => {
  const parsed = bookingSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Selecciona una fecha y una hora válidas." });
    return;
  }
  try {
    const result = await bookPublicAppointment(String(req.params.token), parsed.data.date, parsed.data.startTime);
    res.status(201).json({
      status: "booked",
      customerName: result.quote.customerName,
      projectType: result.quote.projectType,
      appointmentStart: result.appointment.appointmentStart?.toISOString() ?? null,
      appointmentEnd: result.appointment.appointmentEnd?.toISOString() ?? null,
      timezone: result.appointment.timezone,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "No pudimos reservar ese horario.";
    const status = /enlace|válido|disponible|ocupada|reservada|confirmada|horario|separación|fuera/i.test(message) ? 409 : 502;
    res.status(status).json({ error: message });
  }
});

router.get("/admin/appointments", adminAuth, async (_req, res): Promise<void> => {
  const rows = await listQuoteAppointments();
  res.json(rows.map(serializeAppointment));
});

router.get("/admin/appointments/calendars", adminAuth, async (req, res): Promise<void> => {
  try {
    res.json(await listWritableGoogleCalendars());
  } catch (error) {
    req.log.error({ err: error }, "Could not list Google appointment calendars");
    res.status(502).json({ error: error instanceof Error ? error.message : "No se pudieron consultar los calendarios." });
  }
});

router.get("/admin/appointments/google-events", adminAuth, async (req, res): Promise<void> => {
  const parsed = googleCalendarRangeSchema.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: "Selecciona un rango de fechas válido." });
    return;
  }
  try {
    const config = await getQuoteAppointmentConfig();
    const start = localDateBoundaryToUtc(parsed.data.startDate, config.timezone);
    const end = localDateBoundaryToUtc(parsed.data.endDate, config.timezone);
    if (!start || !end) {
      res.status(400).json({ error: "Las fechas solicitadas no son válidas." });
      return;
    }
    res.json(await listGoogleCalendarEvents(config.googleCalendarId, start, end));
  } catch (error) {
    req.log.error({ err: error }, "Could not load Google Calendar events for appointments");
    res.status(502).json({ error: error instanceof Error ? error.message : "No se pudieron cargar los eventos de Google Calendar." });
  }
});

router.post("/admin/appointments/sync", adminAuth, async (req, res): Promise<void> => {
  try {
    res.json(await syncBookedQuoteAppointments());
  } catch (error) {
    const message = error instanceof Error ? error.message : "No se pudieron sincronizar las citas.";
    res.status(/activa la sincronización/i.test(message) ? 400 : 502).json({ error: message });
  }
});

router.get("/admin/appointments/config", adminAuth, async (_req, res): Promise<void> => {
  res.json(await getQuoteAppointmentConfig());
});

router.put("/admin/appointments/config", adminAuth, async (req, res): Promise<void> => {
  const parsed = configSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  try {
    res.json(await saveQuoteAppointmentConfig(parsed.data));
  } catch (error) {
    res.status(400).json({ error: error instanceof Error ? error.message : "No se pudo guardar la configuración." });
  }
});

router.post("/admin/appointments/invite/:quoteId", adminAuth, async (req, res): Promise<void> => {
  const quoteId = Number(req.params.quoteId);
  if (!Number.isInteger(quoteId) || quoteId <= 0) {
    res.status(400).json({ error: "Cotización inválida." });
    return;
  }
  const [quote] = await db.select({ id: quotesTable.id, customerEmail: quotesTable.customerEmail })
    .from(quotesTable).where(eq(quotesTable.id, quoteId));
  if (!quote) {
    res.status(404).json({ error: "Cotización no encontrada." });
    return;
  }
  if (!quote.customerEmail) {
    res.status(400).json({ error: "La cotización no tiene correo electrónico." });
    return;
  }
  try {
    const appointment = await resendQuoteAppointmentInvite(quoteId);
    if (!appointment) {
      res.status(500).json({ error: "No se pudo preparar la invitación." });
      return;
    }
    const [withQuote] = await listQuoteAppointments().then((rows) => rows.filter((row) => row.appointment.id === appointment.id));
    res.status(202).json(withQuote ? serializeAppointment(withQuote) : { id: appointment.id, quoteId: appointment.quoteId, status: appointment.status });
  } catch (error) {
    res.status(409).json({ error: error instanceof Error ? error.message : "No se pudo preparar la invitación." });
  }
});

router.patch("/admin/appointments/:appointmentId", adminAuth, async (req, res): Promise<void> => {
  const appointmentId = Number(req.params.appointmentId);
  if (!Number.isSafeInteger(appointmentId) || appointmentId <= 0) {
    res.status(400).json({ error: "Cita inválida." });
    return;
  }
  const parsed = scheduleSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Selecciona una fecha y una hora válidas." });
    return;
  }
  try {
    await rescheduleQuoteAppointment(appointmentId, parsed.data.date, parsed.data.startTime);
    await cancelScheduledAppointmentMessages(appointmentId);
    const row = (await listQuoteAppointments()).find((item) => item.appointment.id === appointmentId);
    if (!row) {
      res.status(404).json({ error: "La cita ya no está disponible." });
      return;
    }
    res.json(serializeAppointment(row));
  } catch (error) {
    const message = error instanceof Error ? error.message : "No se pudo cambiar el horario.";
    const status = /no existe/i.test(message) ? 404
      : /horario|cita cambió|confirmadas|válidas|coincide|ocupada|separación|fuera|invitación se está enviando/i.test(message) ? 409
        : 502;
    res.status(status).json({ error: message });
  }
});

router.delete("/admin/appointments/:appointmentId", adminAuth, async (req, res): Promise<void> => {
  const appointmentId = Number(req.params.appointmentId);
  if (!Number.isSafeInteger(appointmentId) || appointmentId <= 0) {
    res.status(400).json({ error: "Cita inválida." });
    return;
  }
  try {
    const row = await cancelQuoteAppointment(appointmentId);
    await cancelScheduledAppointmentMessages(appointmentId);
    res.json(serializeAppointment(row));
  } catch (error) {
    const message = error instanceof Error ? error.message : "No se pudo cancelar la cita.";
    res.status(/no existe/i.test(message) ? 404 : /invitación se está enviando/i.test(message) ? 409 : 502).json({ error: message });
  }
});

router.delete("/admin/appointments/:appointmentId/permanent", adminAuth, async (req, res): Promise<void> => {
  const appointmentId = Number(req.params.appointmentId);
  if (!Number.isSafeInteger(appointmentId) || appointmentId <= 0) {
    res.status(400).json({ error: "Cita inválida." });
    return;
  }
  try {
    await permanentlyDeleteCancelledQuoteAppointment(appointmentId);
    res.status(204).end();
  } catch (error) {
    const message = error instanceof Error ? error.message : "No se pudo borrar permanentemente la cita.";
    const status = /no existe/i.test(message) ? 404
      : /solo se pueden borrar|cambió mientras se eliminaba/i.test(message) ? 409
        : 502;
    res.status(status).json({ error: message });
  }
});

export default router;