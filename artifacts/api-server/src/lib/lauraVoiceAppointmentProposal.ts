export type LauraVoiceAppointmentProposal = {
  date: string;
  startTime: string | null;
  timezone: string | null;
};

type JsonRecord = Record<string, unknown>;

const APPOINTMENT_DATE_KEYS = [
  "proposedAppointmentDate",
  "proposed_appointment_date",
  "requestedAppointmentDate",
  "requested_appointment_date",
  "preferredAppointmentDate",
  "preferred_appointment_date",
  "appointmentDate",
  "appointment_date",
  "visitDate",
  "visit_date",
  "proposedDate",
  "proposed_date",
];

const APPOINTMENT_TIME_KEYS = [
  "proposedAppointmentStartTime",
  "proposed_appointment_start_time",
  "proposedAppointmentTime",
  "proposed_appointment_time",
  "requestedAppointmentStartTime",
  "requested_appointment_start_time",
  "preferredAppointmentStartTime",
  "preferred_appointment_start_time",
  "appointmentStartTime",
  "appointment_start_time",
  "appointmentTime",
  "appointment_time",
  "visitTime",
  "visit_time",
  "proposedTime",
  "proposed_time",
];

function asRecord(value: unknown): JsonRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? value as JsonRecord
    : {};
}

function firstString(records: JsonRecord[], keys: string[]): string | null {
  for (const record of records) {
    for (const key of keys) {
      const value = record[key];
      if (typeof value === "string" && value.trim()) return value.trim().slice(0, 120);
    }
  }
  return null;
}

function normalizeDate(value: unknown): string | null {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value
    ? value
    : null;
}

function normalizeTime(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  const twentyFourHour = /^(?:([01]\d|2[0-3])):([0-5]\d)(?::[0-5]\d)?$/.exec(trimmed);
  if (twentyFourHour) return `${twentyFourHour[1]}:${twentyFourHour[2]}`;

  const twelveHour = /^(1[0-2]|0?[1-9])(?::([0-5]\d))?\s*(a\.?m\.?|p\.?m\.?)$/i.exec(trimmed);
  if (!twelveHour) return null;
  const hour = Number(twelveHour[1]) % 12 + (/^p/i.test(twelveHour[3]) ? 12 : 0);
  return `${String(hour).padStart(2, "0")}:${twelveHour[2] ?? "00"}`;
}

export function normalizeLauraVoiceAppointmentProposal(
  value: unknown,
): LauraVoiceAppointmentProposal | null {
  const record = asRecord(value);
  const date = normalizeDate(record.date);
  if (!date) return null;

  const timezone = typeof record.timezone === "string" && record.timezone.trim()
    ? record.timezone.trim().slice(0, 80)
    : null;
  return {
    date,
    startTime: record.startTime == null || record.startTime === ""
      ? null
      : normalizeTime(record.startTime),
    timezone,
  };
}

export function extractLauraVoiceAppointmentProposal(
  value: unknown,
): LauraVoiceAppointmentProposal | null {
  const root = asRecord(value);
  const nested = [
    root.proposedAppointment,
    root.requestedAppointment,
    root.preferredAppointment,
    root.appointment,
    root.visit,
  ].map(asRecord);

  const date = firstString([root], APPOINTMENT_DATE_KEYS)
    ?? firstString(nested, [...APPOINTMENT_DATE_KEYS, "date"]);
  if (!date) return null;

  const startTime = firstString([root], APPOINTMENT_TIME_KEYS)
    ?? firstString(nested, [...APPOINTMENT_TIME_KEYS, "startTime", "start_time", "time"]);
  const timezone = firstString(
    [root, ...nested],
    ["proposedAppointmentTimezone", "proposed_appointment_timezone", "appointmentTimezone", "appointment_timezone", "timezone", "timeZone", "time_zone"],
  );

  return normalizeLauraVoiceAppointmentProposal({ date, startTime, timezone });
}