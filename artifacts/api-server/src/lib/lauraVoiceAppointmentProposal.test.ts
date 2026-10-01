import assert from "node:assert/strict";
import { test } from "node:test";
import {
  extractLauraVoiceAppointmentProposal,
  normalizeLauraVoiceAppointmentProposal,
} from "./lauraVoiceAppointmentProposal.ts";

test("extracts a structured appointment proposal and normalizes its time", () => {
  assert.deepEqual(
    extractLauraVoiceAppointmentProposal({
      proposed_appointment_date: "2026-10-05",
      proposed_appointment_time: "2:30 PM",
      timezone: "America/New_York",
    }),
    {
      date: "2026-10-05",
      startTime: "14:30",
      timezone: "America/New_York",
    },
  );
});

test("extracts date and time from a nested appointment object", () => {
  assert.deepEqual(
    extractLauraVoiceAppointmentProposal({
      appointment: { date: "2026-10-06", startTime: "09:15" },
    }),
    { date: "2026-10-06", startTime: "09:15", timezone: null },
  );
});

test("does not infer a proposal from unrelated date and time fields", () => {
  assert.equal(extractLauraVoiceAppointmentProposal({ date: "2026-10-05", time: "14:00" }), null);
});

test("rejects impossible dates and invalid 24-hour times", () => {
  assert.equal(
    normalizeLauraVoiceAppointmentProposal({ date: "2026-02-30", startTime: "14:00" }),
    null,
  );
  assert.deepEqual(
    normalizeLauraVoiceAppointmentProposal({ date: "2026-10-05", startTime: "25:90" }),
    { date: "2026-10-05", startTime: null, timezone: null },
  );
});