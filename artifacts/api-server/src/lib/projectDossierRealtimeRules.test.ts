import assert from "node:assert/strict";
import { test } from "node:test";
import { parseProjectDossierRealtimeEvent } from "./projectDossierRealtimeRules.ts";

test("parses privacy-safe project dossier notification payloads", () => {
  const payload = JSON.stringify({
    dossierId: 42,
    changeType: "call_logged",
    emittedAt: "2026-10-08T15:00:00.000Z",
  });

  assert.deepEqual(parseProjectDossierRealtimeEvent(payload), {
    dossierId: 42,
    changeType: "call_logged",
    emittedAt: "2026-10-08T15:00:00.000Z",
  });
});

test("rejects malformed or incomplete project dossier notification payloads", () => {
  assert.equal(parseProjectDossierRealtimeEvent(undefined), null);
  assert.equal(parseProjectDossierRealtimeEvent("not-json"), null);
  assert.equal(parseProjectDossierRealtimeEvent(JSON.stringify({
    dossierId: 0,
    changeType: "dossier_updated",
    emittedAt: "2026-10-08T15:00:00.000Z",
  })), null);
  assert.equal(parseProjectDossierRealtimeEvent(JSON.stringify({
    dossierId: 42,
    changeType: " ",
    emittedAt: "2026-10-08T15:00:00.000Z",
  })), null);
});
