import assert from "node:assert/strict";
import test from "node:test";
import {
  calculateVoiceCallDurationSeconds,
  extractVapiConversationMessages,
  extractVapiTranscript,
  hasUsefulVapiCallData,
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

test("extracts transcript text from the Vapi call-list record without using recording links", () => {
  assert.equal(
    extractVapiTranscript({
      type: "end-of-call-report",
      call: {
        id: "vapi-call-123",
        artifact: {
          transcript: "Customer: I need an estimate.\nAssistant: I can help.",
          recordingUrl: "https://example.invalid/recording",
          stereoRecordingUrl: "https://example.invalid/stereo-recording",
        },
      },
    }),
    "Customer: I need an estimate.\nAssistant: I can help.",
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

test("reads conversation messages directly from the Vapi end-of-call payload", () => {
  assert.deepEqual(
    extractVapiConversationMessages({
      messages: [
        { role: "assistant", content: "This call may be transcribed." },
        { role: "user", message: "Yes." },
      ],
    }),
    [
      { role: "assistant", content: "This call may be transcribed." },
      { role: "user", content: "Yes." },
    ],
  );
});

test("does not treat Mía's introduction, a greeting, or a brief acknowledgment as caller data", () => {
  assert.equal(hasUsefulVapiCallData([
    { role: "assistant", content: "Hola, soy Mía de Iron Transformation." },
    { role: "user", content: "Hola." },
    { role: "assistant", content: "¿En qué puedo ayudarte?" },
    { role: "user", content: "Sí." },
  ]), false);
});

test("keeps a call when the customer provides a project request", () => {
  assert.equal(hasUsefulVapiCallData([
    { role: "assistant", content: "Hola, soy Mía." },
    { role: "user", content: "Necesito cotizar un portón doble." },
  ]), true);
});

test("keeps structured lead details but ignores the caller phone by itself", () => {
  assert.equal(hasUsefulVapiCallData([], { customerName: "Ana" }), true);
  assert.equal(hasUsefulVapiCallData([], { phone: "+15551234567" }), false);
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