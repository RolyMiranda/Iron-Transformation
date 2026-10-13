import { Router, type IRouter } from "express";
import { pool } from "@workspace/db";
import { z } from "zod";
import { adminAuth } from "../middleware/adminAuth";
import { checkTwilioMessageConsent, dispatchTwilioMessage, isValidTwilioSignature, phoneDigits } from "../lib/twilioMessaging";

const router: IRouter = Router();
const messageBody = z.object({
  quoteId: z.number().int().positive(),
  appointmentId: z.number().int().positive().nullable().optional(),
  channel: z.enum(["sms", "mms", "whatsapp"]),
  body: z.string().trim().min(1).max(1400),
  mediaUrl: z.string().url().optional().nullable(),
  scheduledAt: z.string().datetime().optional().nullable(),
});

router.get("/admin/twilio-messages", adminAuth, async (_req, res): Promise<void> => {
  const result = await pool.query(
    `SELECT id, quote_id AS "quoteId", appointment_id AS "appointmentId", to_phone AS "toPhone",
      channel, body, media_url AS "mediaUrl", status, scheduled_at AS "scheduledAt",
      sent_at AS "sentAt", failure_reason AS "failureReason", created_at AS "createdAt"
     FROM twilio_messages ORDER BY created_at DESC LIMIT 100`,
  );
  res.json(result.rows);
});

router.post("/admin/twilio-messages", adminAuth, async (req, res): Promise<void> => {
  const parsed = messageBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }
  const input = parsed.data;
  if (input.channel === "mms" && !input.mediaUrl) { res.status(400).json({ error: "MMS requiere una URL pública HTTPS de imagen." }); return; }
  if (input.mediaUrl && (!input.mediaUrl.startsWith("https://") || input.channel !== "mms")) { res.status(400).json({ error: "La imagen solo se admite en MMS y debe usar HTTPS." }); return; }
  const quote = await pool.query<{ customer_phone: string | null }>(
    "SELECT customer_phone, transactional_sms_consent FROM quotes WHERE id=$1", [input.quoteId],
  );
  const row = quote.rows[0];
  if (!row?.customer_phone) { res.status(404).json({ error: "La cotización no tiene un teléfono de contacto." }); return; }
  const consent = await checkTwilioMessageConsent(row.customer_phone, input.quoteId);
  if (!consent.ok) { res.status(403).json({ error: consent.reason }); return; }
  const scheduledAt = input.scheduledAt ? new Date(input.scheduledAt) : null;
  if (scheduledAt && scheduledAt <= new Date()) { res.status(400).json({ error: "La hora programada debe ser futura." }); return; }
  if (scheduledAt && !input.appointmentId) { res.status(400).json({ error: "Selecciona una cita confirmada para programar un recordatorio." }); return; }
  const appointmentId = input.appointmentId ?? null;
  if (appointmentId) {
    const appointment = await pool.query<{ appointment_start: Date }>(
      "SELECT appointment_start FROM quote_appointments WHERE id=$1 AND quote_id=$2 AND status='booked' AND appointment_start > NOW()",
      [appointmentId, input.quoteId],
    );
    if (!appointment.rows[0]) { res.status(400).json({ error: "El recordatorio requiere una cita futura confirmada de esta cotización." }); return; }
    if (scheduledAt && scheduledAt >= appointment.rows[0].appointment_start) { res.status(400).json({ error: "Programa el recordatorio antes de la hora de la cita." }); return; }
  }
  const digits = phoneDigits(row.customer_phone);
  const normalizedPhone = row.customer_phone.startsWith("+") ? row.customer_phone : `+1${digits.slice(-10)}`;
  const inserted = await pool.query<{ id: number }>(
    `INSERT INTO twilio_messages (quote_id, appointment_id, to_phone, channel, body, media_url, status, scheduled_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id`,
    [input.quoteId, appointmentId, normalizedPhone, input.channel, input.body, input.mediaUrl ?? null, scheduledAt ? "queued" : "sending", scheduledAt ?? new Date()],
  );
  const id = inserted.rows[0]!.id;
  if (!scheduledAt) void dispatchTwilioMessage({ id, quote_id: input.quoteId, appointment_id: appointmentId, to_phone: normalizedPhone, channel: input.channel, body: input.body, media_url: input.mediaUrl ?? null });
  res.status(202).json({ id, status: scheduledAt ? "queued" : "sending" });
});

router.delete("/admin/twilio-messages/:id", adminAuth, async (req, res): Promise<void> => {
  const id = Number(req.params.id);
  if (!Number.isSafeInteger(id) || id < 1) { res.status(400).json({ error: "Id inválido." }); return; }
  const result = await pool.query("UPDATE twilio_messages SET status='cancelled' WHERE id=$1 AND status='queued' RETURNING id", [id]);
  if (!result.rowCount) { res.status(409).json({ error: "El mensaje ya empezó o no está pendiente." }); return; }
  res.json({ cancelled: true });
});

router.post("/twilio/inbound", async (req, res): Promise<void> => {
  const proto = String(req.get("x-forwarded-proto") || req.protocol).split(",")[0]!.trim();
  const host = String(req.get("x-forwarded-host") || req.get("host") || "").split(",")[0]!.trim();
  const url = `${proto}://${host}${req.originalUrl}`;
  if (!isValidTwilioSignature(url, req.body as Record<string, unknown>, req.get("x-twilio-signature") || "")) {
    res.status(403).send("Forbidden"); return;
  }
  const body = String(req.body?.Body ?? "").trim().toUpperCase();
  const digits = phoneDigits(String(req.body?.From ?? ""));
  if (digits.length >= 10 && /^(STOP|STOPALL|UNSUBSCRIBE|CANCEL|END|QUIT)$/.test(body)) {
    await pool.query(
      `INSERT INTO twilio_sms_preferences (phone_digits,opted_out_at,source,updated_at)
       VALUES ($1,NOW(),'twilio_inbound',NOW())
       ON CONFLICT (phone_digits) DO UPDATE SET opted_out_at=NOW(),source='twilio_inbound',updated_at=NOW()`,
      [digits],
    );
  }
  res.type("text/xml").send("<Response/>");
});

export default router;
