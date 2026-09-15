import { ReplitConnectors } from "@replit/connectors-sdk";

export type CalendarActionType = "call" | "site_visit" | "meeting" | "estimate" | "other";
export type CalendarDossier = {
  projectNumber: string;
  customerName?: string | null;
  projectTitle?: string | null;
  actionType?: CalendarActionType | string | null;
  adminPath?: string;
};

export function buildCalendarEvent(input: {
  date: Date;
  dossier: CalendarDossier;
  durationMinutes?: number;
  detail?: string | null;
}) {
  const end = new Date(input.date.getTime() + (input.durationMinutes ?? 30) * 60_000);
  const type = input.dossier.actionType || "call";
  const title = input.dossier.projectTitle?.trim() || "Project follow-up";
  return {
    summary: `${type.replace("_", " ")} — ${input.dossier.projectNumber} — ${title}`,
    description: [
      `Project: ${input.dossier.projectNumber}`,
      `Customer: ${input.dossier.customerName?.trim() || "Unknown"}`,
      `Title: ${title}`,
      `Action: ${type}`,
      input.detail?.trim() || "",
      input.dossier.adminPath ? `Admin: ${input.dossier.adminPath}` : "",
    ].filter(Boolean).join("\n"),
    start: { dateTime: input.date.toISOString() },
    end: { dateTime: end.toISOString() },
  };
}

async function request(path: string, init: { method: string; body?: unknown }): Promise<Record<string, unknown>> {
  const response = await new ReplitConnectors().proxy("google-calendar", path, {
    method: init.method,
    headers: { "Content-Type": "application/json" },
    ...(init.body === undefined ? {} : { body: JSON.stringify(init.body) }),
  });
  const body = await response.json().catch(() => ({})) as Record<string, unknown>;
  if (!response.ok) {
    const reason = typeof body.error === "object" && body.error
      ? JSON.stringify(body.error)
      : String(body.error || body.message || response.statusText);
    throw new Error(`Google Calendar ${init.method} failed (${response.status}): ${reason}`);
  }
  return body;
}

export async function createCalendarEvent(event: ReturnType<typeof buildCalendarEvent>): Promise<string> {
  const result = await request("/calendar/v3/calendars/primary/events?sendUpdates=none", { method: "POST", body: event });
  if (typeof result.id !== "string" || !result.id) throw new Error("Google Calendar returned no event ID");
  return result.id;
}
export async function updateCalendarEvent(id: string, event: ReturnType<typeof buildCalendarEvent>): Promise<void> {
  await request(`/calendar/v3/calendars/primary/events/${encodeURIComponent(id)}?sendUpdates=none`, { method: "PATCH", body: event });
}
export async function deleteCalendarEvent(id: string): Promise<void> {
  await request(`/calendar/v3/calendars/primary/events/${encodeURIComponent(id)}?sendUpdates=none`, { method: "DELETE" });
}
export function calendarStatus() {
  return { configured: Boolean(process.env.REPLIT_CONNECTORS_HOSTNAME), connector: "google-calendar" as const };
}