import assert from "node:assert/strict";
import test from "node:test";
import {
  PRESENCE_TTL_MS,
  VisitorPresenceBody,
  normalizeLocationArea,
  presenceExpiry,
  summarizePresence,
} from "./visitorPresence.ts";

test("visitor presence validation accepts bounded public payloads", () => {
  const result = VisitorPresenceBody.safeParse({
    sessionId: "11111111-1111-4111-8111-111111111111",
    pagePath: "/quote?source=home",
    location: { city: "Tampa", region: "FL", countryCode: "US" },
  });
  assert.equal(result.success, true);
});

test("visitor presence validation rejects invalid sessions and non-paths", () => {
  const result = VisitorPresenceBody.safeParse({
    sessionId: "not-a-uuid",
    pagePath: "quote",
  });
  assert.equal(result.success, false);
});

test("locations are reduced to approximate commercial areas", () => {
  assert.equal(normalizeLocationArea({ city: "Clearwater", region: "Florida", countryCode: "US" }), "Tampa Bay");
  assert.equal(normalizeLocationArea({ city: "Miami", region: "FL", countryCode: "US" }), "Miami / Fort Lauderdale");
  assert.equal(normalizeLocationArea({ city: "Atlanta", region: "GA", countryCode: "US" }), "outside_florida");
  assert.equal(normalizeLocationArea(), "unknown");
});

test("presence expires after the configured inactivity window", () => {
  const now = Date.parse("2026-08-31T12:00:00.000Z");
  assert.equal(presenceExpiry(now).toISOString(), new Date(now - PRESENCE_TTL_MS).toISOString());
});

test("presence aggregation returns counts without session identifiers", () => {
  const result = summarizePresence([
    { currentPath: "/quote", locationArea: "Tampa Bay" },
    { currentPath: "/quote", locationArea: "Tampa Bay" },
    { currentPath: "/", locationArea: "florida_other" },
  ]);
  assert.equal(result.activeVisitors, 3);
  assert.deepEqual(result.pages, [
    { label: "/quote", count: 2 },
    { label: "/", count: 1 },
  ]);
  assert.deepEqual(result.locations, [
    { label: "Tampa Bay", count: 2 },
    { label: "florida_other", count: 1 },
  ]);
});