import { createHmac, timingSafeEqual } from "node:crypto";
import { pool } from "@workspace/db";
import { logger } from "./logger";

type Channel = "sms" | "mms";
type Outgoing = { id: number; quote_id: number | null; appointment_id: number | null; to_phone: string; channel: Channel; body: string; media_url: string | null };

export function phoneDigits(phone: string) { return phone.replace(/\D/g, ""); }

export function isValidTwilioSignature(url: string, params: Record<string, unknown>, signature: string) {
  const token = process.env.TWILIO_AUTH_TOKEN?.trim();
  if (!token || !signature) return false;
  const canonical = Object.keys(params).sort().reduce((value, key) => {
    const item = params[key];
    return value + key + (Array.isArray(item) ? item.join("") : String(item ?? ""));
  }, url);
  const expected = createHmac("sha1", token).update(canonical, "utf8").digest("base64");
  const a = Buffer.from(expected);
  const b = Buffer.from(signature);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function checkTwilioMessageConsent(phone: string, quoteId: number | null) {
  const digits = phoneDigits(phone);
  if (quoteId == null) return { ok: false, reason: "Selecciona una cotización con consentimiento SMS explícito." };
  const consent = await pool.query<{ transactional_sms_consent_at: Date }>(
    `SELECT transactional_sms_consent_at FROM quotes
     WHERE id = $1 AND transactional_sms_consent = TRUE AND transactional_sms_consent_at IS NOT NULL
       AND regexp_replace(COALESCE(customer_phone, ''), '[^0-9]', '', 'g') = $2 LIMIT 1`,
    [quoteId, digits],
  );
  if (!consent.rows[0]) return { ok: false, reason: "La cotización no registra consentimiento SMS para este teléfono." };

  const optOut = await pool.query<{ opted_out_at: Date }>(
    "SELECT opted_out_at FROM twilio_sms_preferences WHERE phone_digits = $1 LIMIT 1",
    [digits],
  );
  const optOutAt = optOut.rows[0]?.opted_out_at;
  if (optOutAt) {
    if (consent.rows[0].transactional_sms_consent_at <= optOutAt) {
      return { ok: false, reason: "Este número solicitó no recibir mensajes (STOP)." };
    }
    const cleared = await pool.query(
      "DELETE FROM twilio_sms_preferences WHERE phone_digits = $1 AND opted_out_at = $2 RETURNING id",
      [digits, optOutAt],
    );
    if (!cleared.rowCount) return { ok: false, reason: "Este número solicitó no recibir mensajes (STOP)." };
  }
  return { ok: true as const };
}

async function send(row: Outgoing) {
  if (row.appointment_id != null) {
    const appointment = await pool.query(
      "SELECT 1 FROM quote_appointments WHERE id=$1 AND status='booked' AND appointment_start > NOW()",
      [row.appointment_id],
    );
    if (!appointment.rowCount) {
      await pool.query("UPDATE twilio_messages SET status='cancelled', failure_reason='La cita ya no está vigente.' WHERE id=$1", [row.id]);
      return;
    }
  }
  const permission = await checkTwilioMessageConsent(row.to_phone, row.quote_id);
  if (!permission.ok) {
    await pool.query("UPDATE twilio_messages SET status='opted_out', failure_reason=$2 WHERE id=$1", [row.id, permission.reason]);
    return;
  }
  const accountSid = process.env.TWILIO_ACCOUNT_SID?.trim();
  const apiKeySid = process.env.TWILIO_API_KEY_SID?.trim();
  const apiKeySecret = process.env.TWILIO_API_KEY_SECRET?.trim();
  const smsFrom = process.env.TWILIO_FROM_NUMBER?.trim();
  if (!accountSid || !apiKeySid || !apiKeySecret) throw new Error("La conexión de Twilio no está completamente configurada.");
  if (!smsFrom) throw new Error("Configura TWILIO_FROM_NUMBER para SMS/MMS.");
  const params = new URLSearchParams({ To: row.to_phone, From: smsFrom, Body: row.body });
  if (row.channel === "mms" && row.media_url) params.set("MediaUrl", row.media_url);
  const response = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(accountSid)}/Messages.json`, {
    method: "POST",
    headers: { Authorization: `Basic ${Buffer.from(`${apiKeySid}:${apiKeySecret}`).toString("base64")}`, "Content-Type": "application/x-www-form-urlencoded" },
    body: params,
  });
  const result = await response.json().catch(() => ({})) as { sid?: string; message?: string; code?: number };
  if (!response.ok) throw new Error(`Twilio rechazó el envío (${result.code ?? response.status}): ${String(result.message ?? "sin detalle").slice(0, 180)}`);
  await pool.query("UPDATE twilio_messages SET status='sent', sent_at=NOW(), provider_message_id=$2, failure_reason=NULL WHERE id=$1", [row.id, result.sid ?? null]);
}

export async function dispatchTwilioMessage(row: Outgoing) {
  try { await send(row); }
  catch (error) {
    const reason = error instanceof Error ? error.message : "No se pudo enviar el mensaje.";
    await pool.query("UPDATE twilio_messages SET status='failed', failure_reason=$2 WHERE id=$1", [row.id, reason.slice(0, 240)]);
    logger.warn({ messageId: row.id, channel: row.channel }, "Twilio message failed");
  }
}

export async function cancelScheduledAppointmentMessages(appointmentId: number) {
  await pool.query(
    "UPDATE twilio_messages SET status='cancelled' WHERE appointment_id=$1 AND status='queued'",
    [appointmentId],
  );
}

export async function startTwilioMessagePoller() {
  const run = async () => {
    const due = await pool.query<Outgoing>(
      `UPDATE twilio_messages SET status='sending'
       WHERE id IN (SELECT id FROM twilio_messages WHERE status='queued' AND channel IN ('sms','mms') AND scheduled_at <= NOW()
       ORDER BY scheduled_at LIMIT 20 FOR UPDATE SKIP LOCKED) RETURNING *`,
    );
    await Promise.all(due.rows.map(dispatchTwilioMessage));
  };
  await run().catch((err) => logger.warn({ err }, "Twilio reminder poll failed"));
  setInterval(() => void run().catch((err) => logger.warn({ err }, "Twilio reminder poll failed")), 30_000);
}
