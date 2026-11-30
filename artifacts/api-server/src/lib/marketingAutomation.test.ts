import assert from "node:assert/strict";
import test from "node:test";
import {
  calculateNextMarketingAutomationRun,
  getAutomationReadiness,
  selectAutomationContacts,
} from "./marketingAutomationRules.ts";

test("automatic selection only includes active subscribed contacts", () => {
  const contacts = [
    { id: 1, isActive: true, consentStatus: "unknown" },
    { id: 2, isActive: true, consentStatus: "unsubscribed" },
    { id: 3, isActive: false, consentStatus: "subscribed" },
    { id: 4, isActive: true, consentStatus: "subscribed" },
  ];

  const selected = selectAutomationContacts(contacts, new Set(), 10);

  assert.deepEqual(selected.map((contact) => contact.id), [4]);
});

test("automatic selection prefers contacts outside the recent-send rotation", () => {
  const contacts = Array.from({ length: 12 }, (_, index) => ({
    id: index + 1,
    isActive: true,
    consentStatus: "subscribed",
  }));

  const selected = selectAutomationContacts(contacts, new Set([1, 2]), 10);

  assert.equal(selected.length, 10);
  assert.equal(selected.some((contact) => contact.id === 1), false);
  assert.equal(selected.some((contact) => contact.id === 2), false);
});

test("automatic selection falls back to eligible contacts when all are in rotation", () => {
  const contacts = Array.from({ length: 3 }, (_, index) => ({
    id: index + 1,
    isActive: true,
    consentStatus: "subscribed",
  }));

  const selected = selectAutomationContacts(contacts, new Set([1, 2, 3]), 10);

  assert.equal(selected.length, 3);
  assert.deepEqual(new Set(selected.map((contact) => contact.id)), new Set([1, 2, 3]));
});

test("automatic selection never exceeds the ten-contact batch limit", () => {
  const contacts = Array.from({ length: 25 }, (_, index) => ({
    id: index + 1,
    isActive: true,
    consentStatus: "subscribed",
  }));

  assert.equal(selectAutomationContacts(contacts, new Set(), 25).length, 10);
});

test("daily schedules use the configured local timezone", () => {
  const after = new Date("2026-08-26T12:00:00.000Z");
  const next = calculateNextMarketingAutomationRun(after, {
    frequency: "daily",
    hour: 9,
    minute: 0,
    timezone: "America/New_York",
  });

  assert.equal(next.toISOString(), "2026-08-26T13:00:00.000Z");
});

test("every-two-day schedules advance by local calendar days", () => {
  const after = new Date("2026-08-26T15:00:00.000Z");
  const next = calculateNextMarketingAutomationRun(after, {
    frequency: "every_2_days",
    hour: 9,
    minute: 0,
    timezone: "America/New_York",
  });

  assert.equal(next.toISOString(), "2026-08-28T13:00:00.000Z");
});

test("automatic campaigns remain blocked until the provider is ready", () => {
  const readiness = getAutomationReadiness({
    provider: "resend",
    configured: false,
    configIssue: "Falta el remitente autenticado.",
    domainStatus: "pending",
    domainMessage: "El dominio aún no está verificado.",
    testAccepted: false,
    siteUrl: "https://irontransformation.com",
  });

  assert.equal(readiness.ready, false);
  assert.deepEqual(readiness.missing, [
    "Falta el remitente autenticado.",
    "El dominio aún no está verificado.",
    "Send a Resend test email and confirm the provider accepted it; inbox delivery is not verified.",
  ]);
});