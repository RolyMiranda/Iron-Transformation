import assert from "node:assert/strict";
import test from "node:test";
import {
  REPLAY_MAX_EVENTS_PER_SESSION,
  REPLAY_TTL_MS,
  ReplayChunkError,
  SessionReplayStore,
  normalizeReplayPath,
} from "./sessionReplayStore.ts";

const sessionId = "00000000-0000-4000-8000-000000000001";
const event = { type: 3, data: { source: "masked" } };

test("buffers sequential batches and rejects duplicate or skipped batches", () => {
  const store = new SessionReplayStore();
  store.append({ sessionId, batchSequence: 0, pagePath: "/home?utm=private", events: [event] }, 1_000);
  assert.throws(
    () => store.append({ sessionId, batchSequence: 0, pagePath: "/home", events: [event] }, 1_001),
    (error: unknown) => error instanceof ReplayChunkError && error.code === "sequence",
  );
  assert.throws(
    () => store.append({ sessionId, batchSequence: 2, pagePath: "/home", events: [event] }, 1_001),
    (error: unknown) => error instanceof ReplayChunkError && error.code === "sequence",
  );
  store.append({ sessionId, batchSequence: 1, pagePath: "/quote", events: [event] }, 1_002);
  assert.deepEqual(store.events(sessionId, 0, 1_002).events.map((row) => row.sequence), [1]);
  assert.equal(store.list(1_002)[0]?.currentPath, "/quote");
});

test("normalizes query strings and hashes out of paths before validation", () => {
  assert.equal(normalizeReplayPath("/quote?email=private#form"), "/quote");
  assert.equal(normalizeReplayPath("/quote#form"), "/quote");
  assert.equal(normalizeReplayPath("not-a-path?x=1"), "not-a-path");
});

test("expires sessions after 45 seconds and clears consent-revoked buffers", () => {
  const store = new SessionReplayStore();
  store.append({ sessionId, batchSequence: 0, pagePath: "/home", events: [event] }, 1_000);
  assert.equal(store.events(sessionId, -1, 1_000).active, true);
  assert.equal(store.events(sessionId, -1, 1_000 + REPLAY_TTL_MS + 1).active, false);
  store.append({ sessionId, batchSequence: 0, pagePath: "/home", events: [event] }, 2_000);
  store.delete(sessionId);
  assert.deepEqual(store.list(2_000), []);
});

test("periodic pruning removes idle sessions without an API read", () => {
  const store = new SessionReplayStore();
  store.append({ sessionId, batchSequence: 0, pagePath: "/home", events: [event] }, 1_000);
  store.pruneExpired(1_000 + REPLAY_TTL_MS + 1);
  assert.equal(store.events(sessionId, -1, 1_000 + REPLAY_TTL_MS - 1).active, false);
});

test("caps events per session", () => {
  const store = new SessionReplayStore();
  const events = Array.from({ length: REPLAY_MAX_EVENTS_PER_SESSION }, () => event);
  store.append({ sessionId, batchSequence: 0, pagePath: "/home", events: events.slice(0, 100) }, 1_000);
  let sequence = 1;
  for (let offset = 100; offset < events.length; offset += 100) {
    store.append({ sessionId, batchSequence: sequence++, pagePath: "/home", events: events.slice(offset, offset + 100) }, 1_000 + sequence);
  }
  assert.throws(
    () => store.append({ sessionId, batchSequence: sequence, pagePath: "/home", events: [event] }, 2_000),
    (error: unknown) => error instanceof ReplayChunkError && error.code === "too_large",
  );
});