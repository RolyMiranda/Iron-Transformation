import assert from "node:assert/strict";
import test from "node:test";
import {
  canDispatchQuoteFollowUp,
  CHAT_LEAD_FOLLOW_UP_KEY_PREFIX,
  detectMissedCallCallbackConsent,
  detectMissedCallCallbackRefusal,
  hasCapturedLauraVoiceLeadDetails,
  hasMinimumLauraVoiceLeadDetails,
  MISSED_CALL_CONSENT_PROMPT,
  MISSED_CALL_CALLBACK_DELAY_MS,
  QUOTE_REQUEST_FOLLOW_UP_DELAY_MS,
  QUOTE_REQUEST_FOLLOW_UP_FIRST_MESSAGE,
  QUOTE_REQUEST_FOLLOW_UP_KEY_PREFIX,
  missedCallCallbackIdempotencyKey,
} from "./lauraVoiceCallback.ts";

test("quote follow-up uses a five-minute delay and an explicit Mía qualification greeting", () => {
  assert.equal(QUOTE_REQUEST_FOLLOW_UP_DELAY_MS, 5 * 60_000);
  assert.match(QUOTE_REQUEST_FOLLOW_UP_FIRST_MESSAGE, /Mía/);
  assert.match(QUOTE_REQUEST_FOLLOW_UP_FIRST_MESSAGE, /automated assistant/i);
  assert.match(QUOTE_REQUEST_FOLLOW_UP_FIRST_MESSAGE, /quote request/i);
  assert.match(QUOTE_REQUEST_FOLLOW_UP_FIRST_MESSAGE, /quick questions/i);
});

test("quote requests trigger one follow-up without a separate checkbox; chat leads need consent", () => {
  assert.equal(QUOTE_REQUEST_FOLLOW_UP_KEY_PREFIX, "quote:");
  assert.equal(CHAT_LEAD_FOLLOW_UP_KEY_PREFIX, "chat-lead:");
  assert.equal(canDispatchQuoteFollowUp("quote-request", false), true);
  assert.equal(canDispatchQuoteFollowUp("quote-request", true), true);
  assert.equal(canDispatchQuoteFollowUp("chat-lead", false), false);
  assert.equal(canDispatchQuoteFollowUp("chat-lead", true), true);
});

test("recognizes an explicit yes immediately after the required transcript-and-callback prompt", () => {
  assert.equal(
    detectMissedCallCallbackConsent({
      artifact: {
        messages: [
          { role: "assistant", content: MISSED_CALL_CONSENT_PROMPT },
          { role: "user", content: "Yes, please." },
        ],
      },
    }),
    "en",
  );
});

test("missed-call callbacks are scheduled ten seconds after the inbound call ends", () => {
  assert.equal(MISSED_CALL_CALLBACK_DELAY_MS, 10_000);
});

test("does not treat an absent prompt, a no, or an ambiguous answer as consent", () => {
  const answer = (assistant: string, user: string) => detectMissedCallCallbackConsent({
    messages: [
      { role: "assistant", content: assistant },
      { role: "user", content: user },
    ],
  });

  assert.equal(answer("Hi, how can I help?", "Yes"), null);
  assert.equal(answer(MISSED_CALL_CONSENT_PROMPT, "No"), null);
  assert.equal(answer(MISSED_CALL_CONSENT_PROMPT, "Maybe"), null);
});

test("detects a direct refusal so a callback is not placed", () => {
  for (const response of ["No", "No thanks.", "No gracias.", "No me llames."]) {
    assert.equal(detectMissedCallCallbackRefusal({
      messages: [
        { role: "assistant", content: MISSED_CALL_CONSENT_PROMPT },
        { role: "user", content: response },
      ],
    }), true);
  }
  assert.equal(detectMissedCallCallbackRefusal({
    messages: [{ role: "user", content: "Please do not call me back." }],
  }), true);
  assert.equal(detectMissedCallCallbackRefusal({
    messages: [{ role: "user", content: "I need help with a gate." }],
  }), false);
});

test("does not schedule a callback after the caller provides project details", () => {
  assert.equal(
    detectMissedCallCallbackConsent({
      artifact: {
        transcript: [
          `Assistant: ${MISSED_CALL_CONSENT_PROMPT}`,
          "User: Yes",
          "Assistant: How can I help with your project?",
          "User: I need a new gate.",
        ].join("\n"),
      },
    }),
    null,
  );
});

test("does not consider a consent-only response to be captured lead information", () => {
  assert.equal(hasCapturedLauraVoiceLeadDetails(null), false);
  assert.equal(hasCapturedLauraVoiceLeadDetails({}), false);
  assert.equal(hasCapturedLauraVoiceLeadDetails({ phone: " " }), false);
  assert.equal(hasCapturedLauraVoiceLeadDetails({ projectType: "gate" }), true);
});

test("a missed-call callback is only suppressed when the minimum lead details were captured", () => {
  assert.equal(hasMinimumLauraVoiceLeadDetails(null), false);
  assert.equal(hasMinimumLauraVoiceLeadDetails({ customerName: "Ada" }), false);
  assert.equal(hasMinimumLauraVoiceLeadDetails({ projectType: "gate" }), false);
  assert.equal(hasMinimumLauraVoiceLeadDetails({ customerName: "Ada", projectType: "gate" }), true);
});

test("creates a deterministic per-inbound-call idempotency key", () => {
  assert.equal(missedCallCallbackIdempotencyKey("call-123"), "missed-call-callback:call-123");
});
