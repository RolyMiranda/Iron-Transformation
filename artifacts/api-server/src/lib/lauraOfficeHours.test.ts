import assert from "node:assert/strict";
import test from "node:test";
import { afterHoursReply, isLauraOfficeHours } from "./lauraOfficeHours.ts";

test("Laura office hours are weekdays in the Florida Eastern timezone, 8:15–5", () => {
  assert.equal(isLauraOfficeHours(new Date("2026-01-15T13:14:00.000Z")), false);
  assert.equal(isLauraOfficeHours(new Date("2026-01-15T13:15:00.000Z")), true);
  assert.equal(isLauraOfficeHours(new Date("2026-01-15T21:59:00.000Z")), true);
  assert.equal(isLauraOfficeHours(new Date("2026-01-15T22:00:00.000Z")), false);
  assert.equal(isLauraOfficeHours(new Date("2026-01-17T15:00:00.000Z")), false);
  assert.equal(isLauraOfficeHours(new Date("2026-01-18T15:00:00.000Z")), false);
});

test("after-hours replies ask for both name and phone in the visitor's language", () => {
  assert.match(afterHoursReply("es"), /nombre y número de teléfono/i);
  assert.match(afterHoursReply("en"), /name and phone number/i);
});