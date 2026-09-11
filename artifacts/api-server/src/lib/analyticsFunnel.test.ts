import test from "node:test";
import assert from "node:assert/strict";
import { aggregateQuoteFunnel, type QuoteFunnelEvent } from "./analyticsFunnel.ts";

function event(
  eventName: QuoteFunnelEvent["eventName"],
  sessionId: string | undefined,
  createdAt: string,
  metadata: Record<string, unknown> = {},
): QuoteFunnelEvent {
  return {
    eventName,
    createdAt,
    metadata: sessionId ? { ...metadata, session_id: sessionId } : metadata,
  };
}

test("deduplicates starts per consented session and flow while preserving steps and sends", () => {
  const metrics = aggregateQuoteFunnel([
    event("quote_started", "session-a", "2026-01-01T10:00:00.000Z"),
    event("quote_started", "session-a", "2026-01-01T10:01:00.000Z", { placement: "header" }),
    event("quote_step_completed", "session-a", "2026-01-01T10:02:00.000Z"),
    event("quote_step_completed", "session-a", "2026-01-01T10:03:00.000Z"),
    event("quote_submitted", "session-a", "2026-01-01T10:04:00.000Z"),
    event("quote_started", "session-b", "2026-01-01T11:00:00.000Z", { flow: "service" }),
    event("quote_started", "session-b", "2026-01-01T11:01:00.000Z", { flow: "service" }),
    event("quote_started", "session-b", "2026-01-01T11:02:00.000Z", { flow: "product" }),
    event("quote_submitted", "session-b", "2026-01-01T10:59:00.000Z"),
    event("quote_submitted", "session-b", "2026-01-01T11:03:00.000Z"),
  ]);

  assert.deepEqual(metrics.starts, { events: 5, flows: 3 });
  assert.deepEqual(metrics.sessions, {
    started: 2,
    submitted: 2,
    conversionRatePercent: 100,
  });
  assert.deepEqual(metrics.steps, { events: 2, sessions: 1 });
  assert.deepEqual(metrics.sends, { events: 3, sessions: 2 });
});

test("requires a send strictly after a start and excludes unattributed events from session cohorts", () => {
  const metrics = aggregateQuoteFunnel([
    event("quote_submitted", "session-before", "2026-01-02T09:00:00.000Z"),
    event("quote_started", "session-before", "2026-01-02T09:00:00.000Z"),
    event("quote_started", "session-no-send", "2026-01-02T09:10:00.000Z"),
    event("quote_submitted", undefined, "2026-01-02T09:11:00.000Z"),
    event("quote_step_completed", undefined, "2026-01-02T09:12:00.000Z"),
  ]);

  assert.equal(metrics.sessions.started, 2);
  assert.equal(metrics.sessions.submitted, 0);
  assert.equal(metrics.sessions.conversionRatePercent, 0);
  assert.equal(metrics.sends.events, 2);
  assert.equal(metrics.sends.sessions, 1);
  assert.equal(metrics.steps.events, 1);
  assert.equal(metrics.sampleSize.consentedSessions, 2);
  assert.equal(metrics.sampleSize.startedSessions, 2);
  assert.equal(metrics.sampleSize.eventsWithoutSession, 2);
  assert.equal(metrics.sampleSize.consentedOnly, true);
});