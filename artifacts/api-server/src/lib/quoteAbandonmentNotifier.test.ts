import test from "node:test";
import assert from "node:assert/strict";
import { buildQuoteAbandonmentNotifications } from "./quoteAbandonmentNotification.ts";
import type { QuoteFunnelEvent } from "./analyticsFunnel.ts";

function event(
  eventName: QuoteFunnelEvent["eventName"],
  sessionId: string | undefined,
  quoteFlowId: string,
  createdAt: string,
  extraMetadata: Record<string, unknown> = {},
): QuoteFunnelEvent {
  return {
    eventName,
    createdAt,
    metadata: {
      ...extraMetadata,
      quote_flow_id: quoteFlowId,
      ...(sessionId ? { session_id: sessionId } : {}),
      consentVerified: true,
    },
  };
}

test("creates one deduplicated, privacy-safe alert at the 30-minute idle threshold", () => {
  const quoteFlowId = "00000000-0000-4000-8000-000000000021";
  const events: QuoteFunnelEvent[] = [
    event("quote_started", "session-private", quoteFlowId, "2026-01-01T09:00:00.000Z", {
      stage: "project",
      customer_email: "private@example.test",
      notes: "private note",
    }),
    event("quote_activity", "session-private", quoteFlowId, "2026-01-01T09:10:00.000Z", {
      stage: "contact",
    }),
  ];
  const now = Date.parse("2026-01-01T09:40:00.000Z");

  assert.equal(buildQuoteAbandonmentNotifications(events, now - 1).length, 0);

  const [notification] = buildQuoteAbandonmentNotifications(events, now);
  assert.ok(notification);
  assert.equal(notification.type, "quote_abandoned");
  assert.equal(notification.href, "/admin/analytics");
  assert.equal(notification.severity, "warning");
  assert.equal(notification.dedupeKey, `quote_abandoned:${notification.metadata?.anonymousId}`);
  assert.match(String(notification.metadata?.anonymousId), /^Q-[A-F0-9]{10}$/);

  const serialized = JSON.stringify(notification);
  assert.equal(serialized.includes("session-private"), false);
  assert.equal(serialized.includes(quoteFlowId), false);
  assert.equal(serialized.includes("private@example.test"), false);
  assert.equal(serialized.includes("private note"), false);
  assert.deepEqual(
    buildQuoteAbandonmentNotifications(events, now).map((item) => item.dedupeKey),
    [notification.dedupeKey],
  );
});

test("does not alert for missing-session, active, submitted, or filtered quote flows", () => {
  const missingSessionId = "00000000-0000-4000-8000-000000000022";
  const activeFlowId = "00000000-0000-4000-8000-000000000023";
  const submittedFlowId = "00000000-0000-4000-8000-000000000024";
  const filteredFlowId = "00000000-0000-4000-8000-000000000025";
  const events: QuoteFunnelEvent[] = [
    event("quote_started", undefined, missingSessionId, "2026-01-01T09:00:00.000Z"),
    event("quote_started", "session-active", activeFlowId, "2026-01-01T09:50:01.000Z"),
    event("quote_started", "session-submitted", submittedFlowId, "2026-01-01T09:00:00.000Z"),
    event("quote_submitted", "session-submitted", submittedFlowId, "2026-01-01T09:10:00.000Z"),
    event("quote_started", "session-filtered", filteredFlowId, "2026-01-01T09:00:00.000Z"),
    event("quote_submission_filtered", "session-filtered", filteredFlowId, "2026-01-01T09:10:00.000Z"),
  ];

  assert.deepEqual(
    buildQuoteAbandonmentNotifications(events, Date.parse("2026-01-01T10:00:00.000Z")),
    [],
  );
});

test("does not alert for abandoned flows without a server-verified consent marker", () => {
  const quoteFlowId = "00000000-0000-4000-8000-000000000026";
  const events = [
    event("quote_started", "session-unverified", quoteFlowId, "2026-01-01T09:00:00.000Z"),
    event("quote_activity", "session-unverified", quoteFlowId, "2026-01-01T09:10:00.000Z"),
  ].map((item) => ({
    ...item,
    metadata: { ...item.metadata, consentVerified: false },
  }));

  assert.deepEqual(
    buildQuoteAbandonmentNotifications(events, Date.parse("2026-01-01T09:40:00.000Z")),
    [],
  );
});