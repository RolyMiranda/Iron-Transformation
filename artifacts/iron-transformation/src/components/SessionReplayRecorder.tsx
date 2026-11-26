import { useEffect, useRef } from "react";

const BASE = import.meta.env.BASE_URL?.replace(/\/$/, "") || "";
const REPLAY_API = `${BASE}/api/analytics/replay`;
const FLUSH_INTERVAL_MS = 2_000;
const HEARTBEAT_INTERVAL_MS = 15_000;
const MAX_BATCH_BYTES = 220_000;
const MAX_EVENTS_PER_BATCH = 100;

const BLOCKED_PATHS = [
  /^\/admin(?:\/|$)/i,
  /^\/checkout(?:\/|$)/i,
  /^\/cart(?:\/|$)/i,
  /^\/book(?:\/|$)/i,
  /^\/track-order(?:\/|$)/i,
  /^\/order-tracking(?:\/|$)/i,
  /^\/search(?:\/|$)/i,
  /^\/client-uploads?(?:\/|$)/i,
  /^\/project-upload(?:\/|$)/i,
  /^\/schedule(?:\/|$)/i,
  /^\/review(?:\/|$)/i,
  /^\/account(?:\/|$)/i,
  /^\/quote(?:\/|$)/i,
  /^\/ornament-bulk-order(?:\/|$)/i,
  /^\/catalog(?:\/|$)/i,
  /^\/wholesale(?:\/|$)/i,
  /^\/login(?:\/|$)/i,
  /^\/register(?:\/|$)/i,
  /^\/portal(?:\/|$)/i,
];

const URL_ATTRIBUTES = new Set([
  "href",
  "url",
  "currenturl",
  "pageurl",
  "location",
  "from",
  "to",
  "src",
  "srcset",
  "action",
  "formaction",
  "poster",
]);

function cleanPath(value: string): string {
  const path = value.split(/[?#]/, 1)[0] || "/";
  if (!path.startsWith("/") || /\s/.test(path)) return "/";
  return path.slice(0, 300);
}

function isBlockedPath(path: string): boolean {
  const normalized = cleanPath(path).replace(/\/+$/, "") || "/";
  return BLOCKED_PATHS.some((pattern) => pattern.test(normalized));
}

function makeSessionId(): string {
  return crypto.randomUUID();
}

function cleanUrl(value: string): string {
  if (/^(?:data|javascript|mailto|tel):/i.test(value)) return "#";
  try {
    const url = new URL(value, window.location.origin);
    return url.origin === window.location.origin
      ? url.pathname.slice(0, 300) || "/"
      : `${url.origin}${url.pathname}`.slice(0, 600);
  } catch {
    return "#";
  }
}

function sanitizeReplayEvent(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sanitizeReplayEvent);
  if (!value || typeof value !== "object") return value;

  const cleaned: Record<string, unknown> = {};
  for (const [key, child] of Object.entries(value as Record<string, unknown>)) {
    const normalizedKey = key.toLowerCase();
    if (typeof child === "string" && URL_ATTRIBUTES.has(normalizedKey)) {
      cleaned[key] = normalizedKey === "srcset" ? "" : cleanUrl(child);
    } else {
      cleaned[key] = sanitizeReplayEvent(child);
    }
  }
  return cleaned;
}

async function revokeSession(sessionId: string): Promise<void> {
  try {
    await fetch(`${REPLAY_API}/consent-revoked`, {
      method: "POST",
      credentials: "omit",
      keepalive: true,
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ sessionId }),
    });
  } catch {
    // The in-memory server buffer also expires automatically after inactivity.
  }
}

export default function SessionReplayRecorder({
  consented,
  path,
}: {
  consented: boolean;
  path: string;
}) {
  const pathRef = useRef(path);
  pathRef.current = path;
  const blocked = isBlockedPath(path);

  useEffect(() => {
    if (!consented || blocked) return;

    const sessionId = makeSessionId();
    let batchSequence = 0;
    let active = true;
    let stopped = false;
    let stopRecorder: (() => void) | undefined;
    let addCustomEvent: ((tag: string, payload: unknown) => void) | undefined;
    let sendChain: Promise<void> = Promise.resolve();
    let pendingEvents: unknown[] = [];

    let flushTimer: number | undefined;
    let heartbeatTimer: number | undefined;

    const stopAfterFailure = () => {
      if (stopped) return;
      stopped = true;
      stopRecorder?.();
      pendingEvents = [];
      if (flushTimer !== undefined) window.clearInterval(flushTimer);
      if (heartbeatTimer !== undefined) window.clearInterval(heartbeatTimer);
      void sendChain.finally(() => revokeSession(sessionId));
    };

    const enqueueBatch = (events: unknown[]) => {
      if (stopped || events.length === 0) return;
      const batch = {
        sessionId,
        batchSequence: batchSequence++,
        pagePath: cleanPath(pathRef.current),
        events,
      };
      const body = JSON.stringify(batch);

      sendChain = sendChain.then(async () => {
        if (stopped) return;
        let delivered = false;
        for (let attempt = 0; attempt < 3 && !delivered; attempt += 1) {
          try {
            const response = await fetch(`${REPLAY_API}/chunks`, {
              method: "POST",
              credentials: "omit",
              headers: { "content-type": "application/json" },
              body,
            });
            if (response.ok) {
              delivered = true;
            } else if (response.status !== 429 && response.status < 500) {
              break;
            }
          } catch {
            // Retry transient network failures without advancing to a later batch.
          }
          if (!delivered && attempt < 2) {
            await new Promise((resolve) => window.setTimeout(resolve, 500 * (attempt + 1)));
          }
        }
        if (!delivered) stopAfterFailure();
      }).catch(stopAfterFailure);
    };

    const flush = () => {
      if (stopped || pendingEvents.length === 0) return;
      const events = pendingEvents;
      pendingEvents = [];
      let batch: unknown[] = [];
      let batchBytes = 2;

      for (const event of events) {
        const eventJson = JSON.stringify(event);
        if (!eventJson) continue;
        const eventBytes = new TextEncoder().encode(eventJson).byteLength + 1;
        if (eventBytes + 1_024 > MAX_BATCH_BYTES) {
          stopAfterFailure();
          return;
        }
        if (batch.length > 0 && (
          batch.length >= MAX_EVENTS_PER_BATCH ||
          batchBytes + eventBytes + 1_024 > MAX_BATCH_BYTES
        )) {
          enqueueBatch(batch);
          batch = [];
          batchBytes = 2;
        }
        batch.push(event);
        batchBytes += eventBytes;
      }
      if (batch.length > 0) enqueueBatch(batch);
    };

    const startRecording = async () => {
      try {
        const rrweb = await import("rrweb");
        if (!active || stopped) return;
        addCustomEvent = rrweb.record.addCustomEvent;
        stopRecorder = rrweb.record({
          emit: (event) => {
            if (stopped) return;
            if (pendingEvents.length >= 2_000) {
              stopAfterFailure();
              return;
            }
            pendingEvents.push(sanitizeReplayEvent(event));
          },
          blockSelector: "[data-session-replay-block], iframe, video, audio, canvas, [contenteditable]",
          maskAllInputs: true,
          maskTextSelector: "[data-session-replay-mask]",
          inlineImages: false,
          recordCanvas: false,
          recordCrossOriginIframes: false,
          collectFonts: false,
          mousemoveWait: 150,
        });
      } catch {
        return;
      }

      if (!stopRecorder || stopped) return;
      flushTimer = window.setInterval(() => flush(), FLUSH_INTERVAL_MS);
      heartbeatTimer = window.setInterval(() => {
        if (!stopped) addCustomEvent?.("session-replay-heartbeat", {});
      }, HEARTBEAT_INTERVAL_MS);
    };
    void startRecording();

    return () => {
      active = false;
      if (!stopped) {
        stopped = true;
        stopRecorder?.();
        pendingEvents = [];
        if (flushTimer !== undefined) window.clearInterval(flushTimer);
        if (heartbeatTimer !== undefined) window.clearInterval(heartbeatTimer);
        void sendChain.finally(() => revokeSession(sessionId));
      }
    };
  }, [consented, blocked]);

  return null;
}