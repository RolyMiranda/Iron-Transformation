import assert from "node:assert/strict";
import test from "node:test";
import {
  calculateVoiceCallDurationSeconds,
  extractVapiTranscript,
} from "./lauraVoiceArtifacts.ts";

test("extracts Vapi's end-of-call artifact transcript without exposing other artifacts", () => {
  assert.equal(
    extractVapiTranscript({
      type: "end-of-call-report",
      artifact: {
        transcript: "User: I need a gate.\nAssistant: I can help.",
        recordingUrl: "https://example.invalid/private-audio",
      },
    }),
    "User: I need a gate.\nAssistant: I can help.",
  );
});

test("supports transcript nested on the provider call and normalizes message arrays", () => {
  assert.equal(
    extractVapiTranscript({
      call: {
        artifact: {
          messages: [
            { role: "user", message: "I need a quote." },
            { role: "assistant", content: "What kind of project?" },
          ],
        },
      },
    }),
    "Cliente: I need a quote.\nLaura: What kind of project?",
  );
});

test("ignores missing, blank, and malformed transcripts", () => {
  assert.equal(extractVapiTranscript({ artifact: { recordingUrl: "https://example.invalid/audio" } }), null);
  assert.equal(extractVapiTranscript({ artifact: { transcript: "  " } }), null);
  assert.equal(extractVapiTranscript(null), null);
});

test("derives a nonnegative duration from provider timestamps", () => {
  assert.equal(
    calculateVoiceCallDurationSeconds(new Date("2026-09-30T12:00:00Z"), new Date("2026-09-30T12:02:07Z")),
    127,
  );
  assert.equal(calculateVoiceCallDurationSeconds(new Date("invalid"), new Date()), null);
  assert.equal(
    calculateVoiceCallDurationSeconds(new Date("2026-09-30T12:02:00Z"), new Date("2026-09-30T12:00:00Z")),
    null,
  );
});