export type QuoteFunnelEventName =
  | "quote_started"
  | "quote_step_completed"
  | "quote_submitted";

export type QuoteFunnelEvent = {
  eventName: QuoteFunnelEventName;
  metadata: Record<string, unknown> | null | undefined;
  createdAt: Date | string;
};

export type QuoteFunnelMetrics = {
  starts: {
    events: number;
    flows: number;
  };
  sessions: {
    started: number;
    submitted: number;
    conversionRatePercent: number | null;
  };
  steps: {
    events: number;
    sessions: number;
  };
  sends: {
    events: number;
    sessions: number;
  };
  sampleSize: {
    consentedSessions: number;
    startedSessions: number;
    eventsWithoutSession: number;
    consentedOnly: true;
    caveat: string;
  };
};

const SESSION_ID_KEYS = ["session_id", "sessionId"] as const;
const FLOW_KEYS = ["flow", "quote_flow", "funnel"] as const;

function readMetadataValue(metadata: Record<string, unknown> | null | undefined, keys: readonly string[]): string | null {
  if (!metadata) return null;
  for (const key of keys) {
    const value = metadata[key];
    if (typeof value === "string" || typeof value === "number") {
      const normalized = String(value).trim();
      if (normalized) return normalized.slice(0, 120);
    }
  }
  return null;
}

function sessionIdFor(event: QuoteFunnelEvent): string | null {
  return readMetadataValue(event.metadata, SESSION_ID_KEYS);
}

/**
 * Existing public tracking calls do not need to provide a flow identifier:
 * quote is the safe default. Explicit flows still stay separate so a future
 * form can be measured independently without deduplicating its starts away.
 */
function flowFor(event: QuoteFunnelEvent): string {
  return readMetadataValue(event.metadata, FLOW_KEYS) ?? "quote";
}

function eventTime(event: QuoteFunnelEvent): number | null {
  const timestamp = event.createdAt instanceof Date
    ? event.createdAt.getTime()
    : new Date(event.createdAt).getTime();
  return Number.isFinite(timestamp) ? timestamp : null;
}

/**
 * Builds a quote funnel from consent-gated event rows.
 *
 * Starts are deduplicated by session and flow (keeping the first start), but
 * step and send events remain raw counts. A session only converts when a send
 * happened strictly after that session's first start, which avoids counting a
 * pre-existing send or an event with the same timestamp as a conversion.
 */
export function aggregateQuoteFunnel(events: readonly QuoteFunnelEvent[]): QuoteFunnelMetrics {
  const startedFlows = new Map<string, Map<string, number>>();
  const submittedTimes = new Map<string, number[]>();
  const trackedSessions = new Set<string>();
  const stepSessions = new Set<string>();
  const sendSessions = new Set<string>();

  let startEvents = 0;
  let stepEvents = 0;
  let sendEvents = 0;
  let eventsWithoutSession = 0;

  for (const event of events) {
    const sessionId = sessionIdFor(event);
    if (sessionId) {
      trackedSessions.add(sessionId);
    } else {
      eventsWithoutSession += 1;
    }

    const timestamp = eventTime(event);
    if (event.eventName === "quote_started") {
      startEvents += 1;
      if (!sessionId || timestamp === null) continue;
      const sessionFlows = startedFlows.get(sessionId) ?? new Map<string, number>();
      const flow = flowFor(event);
      const existingStart = sessionFlows.get(flow);
      if (existingStart === undefined || timestamp < existingStart) {
        sessionFlows.set(flow, timestamp);
      }
      startedFlows.set(sessionId, sessionFlows);
      continue;
    }

    if (event.eventName === "quote_step_completed") {
      stepEvents += 1;
      if (sessionId) stepSessions.add(sessionId);
      continue;
    }

    sendEvents += 1;
    if (sessionId) {
      sendSessions.add(sessionId);
      if (timestamp !== null) {
        const sessionSubmissions = submittedTimes.get(sessionId) ?? [];
        sessionSubmissions.push(timestamp);
        submittedTimes.set(sessionId, sessionSubmissions);
      }
    }
  }

  let submittedSessions = 0;
  for (const [sessionId, sessionFlows] of startedFlows) {
    const firstStart = Math.min(...sessionFlows.values());
    const hasSubmissionAfterStart = (submittedTimes.get(sessionId) ?? [])
      .some((submissionTime) => submissionTime > firstStart);
    if (hasSubmissionAfterStart) submittedSessions += 1;
  }

  const startedSessions = startedFlows.size;
  return {
    starts: {
      events: startEvents,
      flows: [...startedFlows.values()].reduce((count, flows) => count + flows.size, 0),
    },
    sessions: {
      started: startedSessions,
      submitted: submittedSessions,
      conversionRatePercent: startedSessions > 0
        ? Math.round((submittedSessions / startedSessions) * 100)
        : null,
    },
    steps: {
      events: stepEvents,
      sessions: stepSessions.size,
    },
    sends: {
      events: sendEvents,
      sessions: sendSessions.size,
    },
    sampleSize: {
      consentedSessions: trackedSessions.size,
      startedSessions,
      eventsWithoutSession,
      consentedOnly: true,
      caveat: "Solo incluye sesiones con consentimiento de analítica; no representa a todos los visitantes ni leads.",
    },
  };
}