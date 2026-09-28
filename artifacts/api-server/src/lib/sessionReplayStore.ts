import { z } from "zod";

export const REPLAY_TTL_MS = 45_000;
export const REPLAY_MAX_SESSIONS = 100;
export const REPLAY_MAX_EVENTS_PER_SESSION = 5_000;
export const REPLAY_MAX_BYTES_PER_SESSION = 2 * 1024 * 1024;
export const REPLAY_MAX_BYTES_TOTAL = 10 * 1024 * 1024;

export const replayPath = z.string().trim().min(1).max(300).regex(/^\/[^?#\s]*$/);
export const replayEvent = z.record(z.string(), z.unknown());
export const replayChunk = z.object({
  sessionId: z.string().uuid(),
  batchSequence: z.number().int().min(0),
  pagePath: replayPath,
  events: z.array(replayEvent).min(1).max(100),
});
export const replayConsentRevoked = z.object({ sessionId: z.string().uuid() });

export function normalizeReplayPath(value: unknown): unknown {
  if (typeof value !== "string") return value;
  return value.split(/[?#]/, 1)[0];
}

export type ReplayEvent = z.infer<typeof replayEvent>;
export type ReplayChunk = z.infer<typeof replayChunk>;
export type ReplaySessionView = {
  sessionId: string;
  currentPath: string;
  startedAt: string;
  lastSeenAt: string;
  eventCount: number;
  active: boolean;
};
export type ReplayEventRow = { sequence: number; event: ReplayEvent };

type ReplaySession = ReplaySessionView & {
  events: ReplayEventRow[];
  receivedBatches: Set<number>;
  bytes: number;
};

export class ReplayChunkError extends Error {
  readonly code: "sequence" | "too_large" | "capacity";

  constructor(code: "sequence" | "too_large" | "capacity") {
    super(code);
    this.code = code;
  }
}

function serializedBytes(value: unknown): number {
  return Buffer.byteLength(JSON.stringify(value), "utf8");
}

export class SessionReplayStore {
  private readonly sessions = new Map<string, ReplaySession>();
  private totalBytes = 0;

  private expire(now: number): void {
    for (const [sessionId, session] of this.sessions) {
      if (now - Date.parse(session.lastSeenAt) > REPLAY_TTL_MS) {
        this.delete(sessionId);
      }
    }
  }

  pruneExpired(now = Date.now()): void {
    this.expire(now);
  }

  delete(sessionId: string): void {
    const session = this.sessions.get(sessionId);
    if (!session) return;
    this.totalBytes -= session.bytes;
    this.sessions.delete(sessionId);
  }

  clear(): void {
    this.sessions.clear();
    this.totalBytes = 0;
  }

  append(chunk: ReplayChunk, now = Date.now()): void {
    this.expire(now);
    const batchBytes = serializedBytes(chunk.events);
    if (batchBytes > REPLAY_MAX_BYTES_PER_SESSION) throw new ReplayChunkError("too_large");

    let session = this.sessions.get(chunk.sessionId);
    let created = false;
    if (!session) {
      if (this.sessions.size >= REPLAY_MAX_SESSIONS) throw new ReplayChunkError("capacity");
      session = {
        sessionId: chunk.sessionId,
        currentPath: chunk.pagePath,
        startedAt: new Date(now).toISOString(),
        lastSeenAt: new Date(now).toISOString(),
        eventCount: 0,
        active: true,
        events: [],
        receivedBatches: new Set(),
        bytes: 0,
      };
      this.sessions.set(chunk.sessionId, session);
      created = true;
    }

    const expected = session.receivedBatches.size;
    if (chunk.batchSequence !== expected) throw new ReplayChunkError("sequence");
    if (
      session.eventCount + chunk.events.length > REPLAY_MAX_EVENTS_PER_SESSION ||
      session.bytes + batchBytes > REPLAY_MAX_BYTES_PER_SESSION ||
      this.totalBytes + batchBytes > REPLAY_MAX_BYTES_TOTAL
    ) {
      if (created) this.sessions.delete(chunk.sessionId);
      throw new ReplayChunkError("too_large");
    }

    const firstSequence = session.eventCount;
    session.events.push(...chunk.events.map((event, index) => ({
      sequence: firstSequence + index,
      event: JSON.parse(JSON.stringify(event)) as ReplayEvent,
    })));
    session.receivedBatches.add(chunk.batchSequence);
    session.eventCount += chunk.events.length;
    session.currentPath = chunk.pagePath;
    session.lastSeenAt = new Date(now).toISOString();
    session.bytes += batchBytes;
    this.totalBytes += batchBytes;
  }

  list(now = Date.now()): ReplaySessionView[] {
    this.expire(now);
    return [...this.sessions.values()].map(({ events: _events, receivedBatches: _batches, bytes: _bytes, ...view }) => ({ ...view }));
  }

  events(sessionId: string, afterSequence = -1, now = Date.now()): {
    sessionId: string;
    active: boolean;
    events: ReplayEventRow[];
  } {
    this.expire(now);
    const session = this.sessions.get(sessionId);
    if (!session) return { sessionId, active: false, events: [] };
    return {
      sessionId,
      active: true,
      events: session.events
        .filter((row) => row.sequence > afterSequence)
        .map((row) => ({ sequence: row.sequence, event: JSON.parse(JSON.stringify(row.event)) as ReplayEvent })),
    };
  }
}
