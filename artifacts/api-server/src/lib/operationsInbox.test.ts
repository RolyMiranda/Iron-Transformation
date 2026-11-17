import test from "node:test";
import assert from "node:assert/strict";
import { buildOperationsInbox, normalizedPhone, operationsSource, type InboxRecord } from "./operationsInbox.ts";

const now = Date.parse("2026-11-17T15:00:00Z");
const record = (overrides: Partial<InboxRecord> = {}): InboxRecord => ({
  key: "quote-1", kind: "quote", entityId: 1, quoteId: 1,
  customerName: "Test customer", phone: "+1 (813) 555-1234", email: null,
  title: "Gate", summary: "", source: "Formulario web", status: "pending",
  date: "2026-11-16T15:00:00Z", dueAt: "2026-11-18T15:00:00Z", updatedAt: "2026-11-16T15:00:00Z",
  ...overrides,
});

test("normalizes US phone variants without matching missing contacts", () => {
  assert.equal(normalizedPhone("+1 (813) 555-1234"), normalizedPhone("813-555-1234"));
  assert.equal(buildOperationsInbox([record({ phone: null }), record({ key: "quote-2", quoteId: 2, phone: null })], {}, now).length, 2);
});

test("combines linked quote, callback and visit as one client without losing sources", () => {
  const records = [record(), record({ key: "call-1", kind: "call", entityId: 1, dueAt: "2026-11-17T10:00:00Z" }), record({ key: "appointment-1", kind: "appointment", entityId: 1 })];
  const [group] = buildOperationsInbox(records, {}, now);
  assert.equal(group.kind, "call");
  assert.equal(group.overdue, true);
  assert.equal(group.relatedKeys.length, 3);
  assert.deepEqual(new Set(group.relatedKinds), new Set(["quote", "call", "appointment"]));
  assert.equal(records.length, 3);
});

test("groups transitively by phone and email, never by name alone", () => {
  const grouped = buildOperationsInbox([
    record({ email: "TEST@EXAMPLE.COM" }),
    record({ key: "call-2", quoteId: null, phone: "8135551234", email: "other@example.com" }),
    record({ key: "quote-3", quoteId: 3, phone: null, email: "OTHER@example.com" }),
    record({ key: "quote-4", quoteId: 4, phone: null }),
  ], {}, now);
  assert.equal(grouped.length, 2);
  assert.equal(grouped[0].relatedKeys.length, 3);
});

test("completed action persists for unchanged sources and reopens on a new source update", () => {
  const records = [record()];
  const [initial] = buildOperationsInbox(records, {}, now);
  const actions = { "quote-1": { action: "done" as const, sourceVersion: initial.sourceVersion, recordedAt: new Date(now).toISOString() } };
  assert.equal(buildOperationsInbox(records, actions, now)[0].actionState, "done");
  assert.equal(buildOperationsInbox([record({ updatedAt: "2026-11-17T15:01:00Z" })], actions, now)[0].actionState, "open");
});

test("snooze expires and a new related lead reopens the group", () => {
  const [initial] = buildOperationsInbox([record()], {}, now);
  const actions = { "quote-1": { action: "snooze" as const, sourceVersion: initial.sourceVersion, recordedAt: new Date(now).toISOString(), snoozedUntil: new Date(now + 3600000).toISOString() } };
  assert.equal(buildOperationsInbox([record()], actions, now)[0].actionState, "snoozed");
  assert.equal(buildOperationsInbox([record()], actions, now + 3600001)[0].actionState, "open");
  assert.equal(buildOperationsInbox([record(), record({ key: "quote-2", quoteId: 2 })], actions, now)[0].actionState, "open");
});

test("shows Mía consistently without altering stored legacy sources", () => {
  assert.equal(operationsSource("laura-vapi-call"), "Llamada · Mía");
  assert.equal(operationsSource("laura-chat"), "Chat · Mía");
});
