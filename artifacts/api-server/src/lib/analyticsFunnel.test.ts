import test from "node:test";
import assert from "node:assert/strict";
import { aggregateQuoteFunnel, type QuoteFunnelEvent } from "./analyticsFunnel.ts";
import { sanitizeQuoteMetadata } from "./analyticsEventSanitizer.ts";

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

test("counts each quote journey milestone by event and unique consented session", () => {
  const metrics = aggregateQuoteFunnel([
    event("quote_cta_clicked", "session-a", "2026-02-01T10:00:00.000Z"),
    event("quote_form_loaded", "session-a", "2026-02-01T10:00:01.000Z"),
    event("quote_first_response", "session-a", "2026-02-01T10:00:10.000Z"),
    event("quote_submitted", "session-a", "2026-02-01T10:01:00.000Z"),
    event("quote_cta_clicked", "session-b", "2026-02-01T11:00:00.000Z"),
  ]);

  assert.deepEqual(metrics.journey, {
    clicked: { events: 2, sessions: 2 },
    loaded: { events: 1, sessions: 1 },
    responded: { events: 1, sessions: 1 },
    submitted: { events: 1, sessions: 1 },
  });
});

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

test("returns only timed-out unfinished flows with anonymous, non-contact fields", () => {
  const abandonedFlowId = "00000000-0000-4000-8000-000000000001";
  const submittedFlowId = "00000000-0000-4000-8000-000000000002";
  const filteredFlowId = "00000000-0000-4000-8000-000000000003";
  const activeFlowId = "00000000-0000-4000-8000-000000000004";
  const events: QuoteFunnelEvent[] = [
    event("quote_started", "session-abandoned", "2026-01-01T09:00:00.000Z", {
      quote_flow_id: abandonedFlowId,
      stage: "project",
      step: 1,
      project_type: "Gate",
    }),
    {
      ...event("quote_step_viewed", "session-abandoned", "2026-01-01T09:05:00.000Z", {
        quote_flow_id: abandonedFlowId,
        stage: "contact",
        step: 2,
      }),
      pagePath: "/quote?customer=private",
    },
    event("quote_validation_failed", "session-abandoned", "2026-01-01T09:08:00.000Z", {
      quote_flow_id: abandonedFlowId,
      stage: "contact",
      step: "customer_name",
      notes: "must never be returned",
    }),
    event("quote_submit_attempted", "session-abandoned", "2026-01-01T09:10:00.000Z", {
      quote_flow_id: abandonedFlowId,
      stage: "submission",
      step: 3,
    }),
    event("quote_submit_failed", "session-abandoned", "2026-01-01T09:11:00.000Z", {
      quote_flow_id: abandonedFlowId,
      stage: "submit_error",
      step: 3,
      raw_error: "must never be returned",
      customer_email: "private@example.test",
    }),
    event("quote_started", "session-submitted", "2026-01-01T09:00:00.000Z", {
      quote_flow_id: submittedFlowId,
      stage: "project",
    }),
    event("quote_submitted", "session-submitted", "2026-01-01T09:20:00.000Z", {
      quote_flow_id: submittedFlowId,
      stage: "submission",
    }),
    event("quote_started", "session-filtered", "2026-01-01T09:00:00.000Z", {
      quote_flow_id: filteredFlowId,
      stage: "project",
    }),
    event("quote_submission_filtered", "session-filtered", "2026-01-01T09:15:00.000Z", {
      quote_flow_id: filteredFlowId,
      stage: "submission",
    }),
    event("quote_started", "session-active", "2026-01-01T09:50:00.000Z", {
      quote_flow_id: activeFlowId,
      stage: "project",
    }),
  ];

  const metrics = aggregateQuoteFunnel(events, {
    now: Date.parse("2026-01-01T10:00:00.000Z"),
  });

  assert.equal(metrics.abandonment.count, 1);
  assert.deepEqual(metrics.abandonment.byStage, [{ stage: "submit_error", count: 1 }]);
  assert.deepEqual(metrics.abandonment.records[0], {
    anonymousId: metrics.abandonment.records[0].anonymousId,
    stage: "submit_error",
    projectType: "gate",
    source: "quote",
    lastActivityAt: "2026-01-01T09:11:00.000Z",
    validationFailures: 1,
    submitFailures: 1,
    journey: [
      {
        eventName: "quote_started",
        stage: "project",
        step: "1",
        occurredAt: "2026-01-01T09:00:00.000Z",
      },
      {
        eventName: "quote_step_viewed",
        stage: "contact",
        step: "2",
        occurredAt: "2026-01-01T09:05:00.000Z",
      },
      {
        eventName: "quote_validation_failed",
        stage: "contact",
        step: null,
        occurredAt: "2026-01-01T09:08:00.000Z",
      },
      {
        eventName: "quote_submit_attempted",
        stage: "submission",
        step: "3",
        occurredAt: "2026-01-01T09:10:00.000Z",
      },
      {
        eventName: "quote_submit_failed",
        stage: "submit_error",
        step: "3",
        occurredAt: "2026-01-01T09:11:00.000Z",
      },
    ],
    journeyTruncated: false,
  });
  assert.match(metrics.abandonment.records[0].anonymousId, /^Q-[A-F0-9]{10}$/);
  assert.equal("customer_email" in metrics.abandonment.records[0], false);
  assert.equal("raw_error" in metrics.abandonment.records[0], false);
  const serializedRecord = JSON.stringify(metrics.abandonment.records[0]);
  assert.equal(serializedRecord.includes("private@example.test"), false);
  assert.equal(serializedRecord.includes("must never be returned"), false);
  assert.equal(serializedRecord.includes("customer_name"), false);
});

test("stores only allowlisted quote step labels", () => {
  assert.deepEqual(
    sanitizeQuoteMetadata({
      step: "customer_name",
      notes: "private note",
      email: "private@example.test",
    }),
    {},
  );
  assert.deepEqual(
    sanitizeQuoteMetadata({ step: "stair_railing_recommendation" }),
    { step: "stair_railing_recommendation" },
  );
  assert.deepEqual(
    sanitizeQuoteMetadata({ step: "gate_model_recommendation" }),
    { step: "gate_model_recommendation" },
  );
});

test("bounds long journeys while retaining the start and most recent event", () => {
  const quoteFlowId = "00000000-0000-4000-8000-000000000011";
  const events: QuoteFunnelEvent[] = [
    event("quote_started", "session-long", "2026-01-01T08:00:00.000Z", {
      quote_flow_id: quoteFlowId,
      stage: "project",
      step: 1,
    }),
  ];
  for (let index = 1; index <= 45; index += 1) {
    events.push(event("quote_validation_failed", "session-long", `2026-01-01T08:${String(index).padStart(2, "0")}:00.000Z`, {
      quote_flow_id: quoteFlowId,
      stage: "contact",
      step: 2,
    }));
  }

  const metrics = aggregateQuoteFunnel(events, {
    now: Date.parse("2026-01-01T10:00:00.000Z"),
  });
  const [record] = metrics.abandonment.records;

  assert.equal(record.journey.length, 40);
  assert.equal(record.journeyTruncated, true);
  assert.equal(record.journey[0].eventName, "quote_started");
  assert.equal(record.journey.at(-1)?.occurredAt, "2026-01-01T08:45:00.000Z");
});

test("caps recent abandonment records without truncating the total count", () => {
  const events: QuoteFunnelEvent[] = [];
  for (let index = 0; index < 52; index += 1) {
    const quoteFlowId = `00000000-0000-4000-8000-${String(index + 1).padStart(12, "0")}`;
    events.push(
      event("quote_started", "session-many", "2026-01-01T09:00:00.000Z", {
        quote_flow_id: quoteFlowId,
        stage: "project",
      }),
      event("quote_activity", "session-many", "2026-01-01T09:01:00.000Z", {
        quote_flow_id: quoteFlowId,
        stage: "project",
      }),
    );
  }

  const metrics = aggregateQuoteFunnel(events, {
    now: Date.parse("2026-01-01T10:00:00.000Z"),
  });

  assert.equal(metrics.abandonment.count, 52);
  assert.equal(metrics.abandonment.records.length, 50);
  assert.equal(metrics.abandonment.recordLimit, 50);
});