import test from "node:test";
import assert from "node:assert/strict";
import { buildCalendarEvent } from "./googleCalendar.ts";
import { projectDossierActionTypeSchema } from "./projectDossierRules.ts";

test("project dossier action type accepts supported values and rejects unknown values", () => {
  assert.equal(projectDossierActionTypeSchema.safeParse("site_visit").success, true);
  assert.equal(projectDossierActionTypeSchema.safeParse("phone_call").success, false);
});

test("calendar event payload uses a stable summary and thirty minute RFC3339 window", () => {
  const start = new Date("2026-04-01T15:00:00.000Z");
  const event = buildCalendarEvent({
    date: start,
    dossier: {
      projectNumber: "PRJ-000123",
      customerName: "Ada Example",
      projectTitle: "Iron gate",
      actionType: "site_visit",
      adminPath: "/admin/project-dossiers/123",
    },
  });
  assert.equal(event.summary, "site visit — PRJ-000123 — Iron gate");
  assert.equal(event.start.dateTime, "2026-04-01T15:00:00.000Z");
  assert.equal(event.end.dateTime, "2026-04-01T15:30:00.000Z");
  assert.match(event.description, /Project: PRJ-000123/);
});