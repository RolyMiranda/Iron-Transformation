import { createHash } from "node:crypto";

export type QuoteFunnelEventName =
  | "quote_cta_clicked"
  | "quote_form_loaded"
  | "quote_first_response"
  | "quote_started"
  | "quote_step_completed"
  | "quote_submitted"
  | "quote_step_viewed"
  | "quote_activity"
  | "quote_validation_failed"
  | "quote_submit_attempted"
  | "quote_submit_failed"
  | "quote_submission_filtered";

export type QuoteFunnelEvent = {
  eventName: QuoteFunnelEventName;
  metadata: Record<string, unknown> | null | undefined;
  createdAt: Date | string;
  pagePath?: string | null;
};

export type QuoteAbandonmentStage =
  | "project"
  | "contact"
  | "visit"
  | "submission"
  | "submit_error"
  | "unknown";

export type QuoteAbandonmentSource = "home" | "quote" | "service" | "other";

export type QuoteAbandonmentJourneyEventName =
  | "quote_started"
  | "quote_step_viewed"
  | "quote_step_completed"
  | "quote_validation_failed"
  | "quote_submit_attempted"
  | "quote_submit_failed";

export type QuoteAbandonmentJourneyStep =
  | "1"
  | "2"
  | "3"
  | "gate_model_recommendation"
  | "stair_railing_recommendation"
  | "design_recommendation";

export type QuoteAbandonmentJourneyEvent = {
  eventName: QuoteAbandonmentJourneyEventName;
  stage: QuoteAbandonmentStage;
  step: QuoteAbandonmentJourneyStep | null;
  occurredAt: string;
};

export type QuoteAbandonedFlow = {
  anonymousId: string;
  stage: QuoteAbandonmentStage;
  projectType: string | null;
  source: QuoteAbandonmentSource | null;
  lastActivityAt: string;
  validationFailures: number;
  submitFailures: number;
  journey: QuoteAbandonmentJourneyEvent[];
  journeyTruncated: boolean;
};

export type QuoteFunnelMetrics = {
  journey: {
    clicked: { events: number; sessions: number };
    loaded: { events: number; sessions: number };
    responded: { events: number; sessions: number };
    submitted: { events: number; sessions: number };
  };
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
  abandonment: {
    idleThresholdMinutes: number;
    count: number;
    byStage: Array<{ stage: QuoteAbandonmentStage; count: number }>;
    records: QuoteAbandonedFlow[];
    recordLimit: number;
  };
};

const SESSION_ID_KEYS = ["session_id", "sessionId"] as const;
const FLOW_KEYS = ["flow", "quote_flow", "funnel"] as const;
const QUOTE_FLOW_ID_KEYS = ["quote_flow_id", "quoteFlowId"] as const;
const QUOTE_FLOW_ID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const ABANDONMENT_IDLE_MINUTES = 30;
const ABANDONMENT_RECORD_LIMIT = 50;
const ABANDONMENT_JOURNEY_EVENT_LIMIT = 40;
const ABANDONMENT_JOURNEY_EVENTS = new Set<QuoteFunnelEventName>([
  "quote_started",
  "quote_step_viewed",
  "quote_step_completed",
  "quote_validation_failed",
  "quote_submit_attempted",
  "quote_submit_failed",
]);
const SAFE_JOURNEY_STEPS = new Set<QuoteAbandonmentJourneyStep>([
  "1",
  "2",
  "3",
  "gate_model_recommendation",
  "stair_railing_recommendation",
  "design_recommendation",
]);
const ABANDONMENT_STAGES: QuoteAbandonmentStage[] = [
  "project",
  "contact",
  "visit",
  "submission",
  "submit_error",
  "unknown",
];
const SAFE_PROJECT_TYPES = new Set([
  "gate",
  "door",
  "rail",
  "fence",
  "balcony",
  "ornament",
  "stair_railing",
]);

type AbandonmentFlowState = {
  sessionId: string;
  quoteFlowId: string;
  startedAt: number | null;
  lastActivityAt: number;
  stage: QuoteAbandonmentStage;
  projectType: string | null;
  source: QuoteAbandonmentSource | null;
  validationFailures: number;
  submitFailures: number;
  submitted: boolean;
  filtered: boolean;
  journey: QuoteAbandonmentJourneyEvent[];
  journeyTruncated: boolean;
};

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

function quoteFlowIdFor(event: QuoteFunnelEvent): string | null {
  const quoteFlowId = readMetadataValue(event.metadata, QUOTE_FLOW_ID_KEYS);
  return quoteFlowId && QUOTE_FLOW_ID_PATTERN.test(quoteFlowId) ? quoteFlowId : null;
}

function stageFor(event: QuoteFunnelEvent): QuoteAbandonmentStage | null {
  const stage = readMetadataValue(event.metadata, ["stage"]);
  if (stage && ABANDONMENT_STAGES.includes(stage as QuoteAbandonmentStage)) {
    return stage as QuoteAbandonmentStage;
  }

  const rawStep = event.metadata?.step;
  const step = typeof rawStep === "number" ? rawStep : typeof rawStep === "string" ? Number(rawStep) : NaN;
  if (step === 1) return "project";
  if (step === 2) return "contact";
  if (step === 3) return "visit";
  return null;
}

function safeJourneyStepFor(event: QuoteFunnelEvent): QuoteAbandonmentJourneyStep | null {
  const rawStep = event.metadata?.step;
  if (typeof rawStep === "number" && [1, 2, 3].includes(rawStep)) {
    return String(rawStep) as QuoteAbandonmentJourneyStep;
  }
  if (typeof rawStep === "string" && SAFE_JOURNEY_STEPS.has(rawStep as QuoteAbandonmentJourneyStep)) {
    return rawStep as QuoteAbandonmentJourneyStep;
  }
  return null;
}

function projectTypeFor(event: QuoteFunnelEvent): string | null {
  const value = readMetadataValue(event.metadata, ["project_type", "projectType"]);
  if (!value) return null;
  const normalized = value.toLowerCase().trim().replace(/[\s-]+/g, "_");
  if (normalized === "railing" || normalized === "railings") return "rail";
  if (normalized === "stairs" || normalized === "stair_railing") return "stair_railing";
  return SAFE_PROJECT_TYPES.has(normalized) ? normalized : null;
}

function sourceForPagePath(pagePath: string | null | undefined): QuoteAbandonmentSource | null {
  if (!pagePath) return null;
  const path = pagePath.split("?")[0].split("#")[0].replace(/\/+$/, "") || "/";
  if (path === "/") return "home";
  if (path === "/quote" || path.startsWith("/quote/")) return "quote";
  if (["/gates", "/stairs", "/fencing", "/iron-doors", "/services"].some((prefix) => path === prefix || path.startsWith(`${prefix}/`))) {
    return "service";
  }
  return "other";
}

function anonymousFlowId(sessionId: string, quoteFlowId: string): string {
  const digest = createHash("sha256")
    .update(`${sessionId}:${quoteFlowId}`)
    .digest("hex")
    .slice(0, 10)
    .toUpperCase();
  return `Q-${digest}`;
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
export function aggregateQuoteFunnel(
  events: readonly QuoteFunnelEvent[],
  options: { now?: number; idleThresholdMinutes?: number; recordLimit?: number } = {},
): QuoteFunnelMetrics {
  const now = options.now ?? Date.now();
  const idleThresholdMinutes = options.idleThresholdMinutes ?? ABANDONMENT_IDLE_MINUTES;
  const recordLimit = options.recordLimit ?? ABANDONMENT_RECORD_LIMIT;
  const idleCutoff = now - idleThresholdMinutes * 60 * 1000;
  const startedFlows = new Map<string, Map<string, number>>();
  const submittedTimes = new Map<string, number[]>();
  const trackedSessions = new Set<string>();
  const stepSessions = new Set<string>();
  const sendSessions = new Set<string>();
  const abandonmentFlows = new Map<string, AbandonmentFlowState>();

  let startEvents = 0;
  let stepEvents = 0;
  let sendEvents = 0;
  let eventsWithoutSession = 0;
  const journeyEvents = { clicked: 0, loaded: 0, responded: 0, submitted: 0 };
  const journeySessions = {
    clicked: new Set<string>(),
    loaded: new Set<string>(),
    responded: new Set<string>(),
    submitted: new Set<string>(),
  };

  const orderedEvents = [...events].sort((first, second) => {
    const firstTime = eventTime(first) ?? 0;
    const secondTime = eventTime(second) ?? 0;
    return firstTime - secondTime;
  });

  for (const event of orderedEvents) {
    const sessionId = sessionIdFor(event);
    if (sessionId) {
      trackedSessions.add(sessionId);
    } else {
      eventsWithoutSession += 1;
    }

    const timestamp = eventTime(event);
    const milestone = event.eventName === "quote_cta_clicked" ? "clicked"
      : event.eventName === "quote_form_loaded" ? "loaded"
        : event.eventName === "quote_first_response" ? "responded"
          : event.eventName === "quote_submitted" ? "submitted" : null;
    if (milestone) {
      journeyEvents[milestone] += 1;
      if (sessionId) journeySessions[milestone].add(sessionId);
    }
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
    } else if (event.eventName === "quote_step_completed") {
      stepEvents += 1;
      if (sessionId) stepSessions.add(sessionId);
    } else if (event.eventName === "quote_submitted") {
      sendEvents += 1;
    }

    if (event.eventName === "quote_submitted" && sessionId) {
      sendSessions.add(sessionId);
      if (timestamp !== null) {
        const sessionSubmissions = submittedTimes.get(sessionId) ?? [];
        sessionSubmissions.push(timestamp);
        submittedTimes.set(sessionId, sessionSubmissions);
      }
    }

    const quoteFlowId = quoteFlowIdFor(event);
    if (!sessionId || !quoteFlowId || timestamp === null) continue;
    const flowKey = JSON.stringify([sessionId, quoteFlowId]);
    const state = abandonmentFlows.get(flowKey) ?? {
      sessionId,
      quoteFlowId,
      startedAt: null,
      lastActivityAt: timestamp,
      stage: "unknown" as const,
      projectType: null,
      source: null,
      validationFailures: 0,
      submitFailures: 0,
      submitted: false,
      filtered: false,
      journey: [],
      journeyTruncated: false,
    };
    state.lastActivityAt = Math.max(state.lastActivityAt, timestamp);
    const stage = stageFor(event);
    if (stage) state.stage = stage;
    const projectType = projectTypeFor(event);
    if (projectType) state.projectType = projectType;
    const source = sourceForPagePath(event.pagePath);
    if (source) state.source = source;

    if (ABANDONMENT_JOURNEY_EVENTS.has(event.eventName)) {
      const journeyEvent: QuoteAbandonmentJourneyEvent = {
        eventName: event.eventName as QuoteAbandonmentJourneyEventName,
        stage: stage ?? "unknown",
        step: safeJourneyStepFor(event),
        occurredAt: new Date(timestamp).toISOString(),
      };
      if (state.journey.length < ABANDONMENT_JOURNEY_EVENT_LIMIT) {
        state.journey.push(journeyEvent);
      } else {
        state.journeyTruncated = true;
        state.journey = [
          ...state.journey.slice(0, ABANDONMENT_JOURNEY_EVENT_LIMIT - 1),
          journeyEvent,
        ];
      }
    }

    switch (event.eventName) {
      case "quote_started":
        state.startedAt = state.startedAt === null ? timestamp : Math.min(state.startedAt, timestamp);
        break;
      case "quote_validation_failed":
        state.validationFailures += 1;
        break;
      case "quote_submit_attempted":
        state.stage = "submission";
        break;
      case "quote_submit_failed":
        state.submitFailures += 1;
        state.stage = "submit_error";
        break;
      case "quote_submitted":
        if (state.startedAt !== null && timestamp > state.startedAt) state.submitted = true;
        break;
      case "quote_submission_filtered":
        state.filtered = true;
        break;
      default:
        break;
    }
    abandonmentFlows.set(flowKey, state);
  }

  let submittedSessions = 0;
  for (const [sessionId, sessionFlows] of startedFlows) {
    const firstStart = Math.min(...sessionFlows.values());
    const hasSubmissionAfterStart = (submittedTimes.get(sessionId) ?? [])
      .some((submissionTime) => submissionTime > firstStart);
    if (hasSubmissionAfterStart) submittedSessions += 1;
  }

  const startedSessions = startedFlows.size;
  const abandonedFlows = [...abandonmentFlows.values()]
    .filter((flow) =>
      flow.startedAt !== null &&
      flow.startedAt <= idleCutoff &&
      flow.lastActivityAt <= idleCutoff &&
      !flow.submitted &&
      !flow.filtered
    )
    .sort((first, second) => second.lastActivityAt - first.lastActivityAt);
  const stageCounts = new Map<QuoteAbandonmentStage, number>();
  for (const flow of abandonedFlows) {
    stageCounts.set(flow.stage, (stageCounts.get(flow.stage) ?? 0) + 1);
  }
  const abandonmentRecords: QuoteAbandonedFlow[] = abandonedFlows
    .slice(0, recordLimit)
    .map((flow) => ({
      anonymousId: anonymousFlowId(flow.sessionId, flow.quoteFlowId),
      stage: flow.stage,
      projectType: flow.projectType,
      source: flow.source,
      lastActivityAt: new Date(flow.lastActivityAt).toISOString(),
      validationFailures: flow.validationFailures,
      submitFailures: flow.submitFailures,
      journey: flow.journey,
      journeyTruncated: flow.journeyTruncated,
    }));

  return {
    journey: {
      clicked: { events: journeyEvents.clicked, sessions: journeySessions.clicked.size },
      loaded: { events: journeyEvents.loaded, sessions: journeySessions.loaded.size },
      responded: { events: journeyEvents.responded, sessions: journeySessions.responded.size },
      submitted: { events: journeyEvents.submitted, sessions: journeySessions.submitted.size },
    },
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
    abandonment: {
      idleThresholdMinutes,
      count: abandonedFlows.length,
      byStage: ABANDONMENT_STAGES
        .filter((stage) => (stageCounts.get(stage) ?? 0) > 0)
        .map((stage) => ({ stage, count: stageCounts.get(stage) ?? 0 })),
      records: abandonmentRecords,
      recordLimit,
    },
  };
}