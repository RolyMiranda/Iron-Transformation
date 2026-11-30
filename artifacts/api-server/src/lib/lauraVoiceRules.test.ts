import assert from "node:assert/strict";
import test from "node:test";
import {
  hasValidVoiceCallConsent,
  normalizeVapiPhone,
  verifyVapiWebhookAuthorization,
} from "./lauraVoiceRules.ts";

test("normalizes valid US and international E.164 phone numbers", () => {
  assert.equal(normalizeVapiPhone("(727) 555-0184"), "+17275550184");
  assert.equal(normalizeVapiPhone("1-727-555-0184"), "+17275550184");
  assert.equal(normalizeVapiPhone("+44 20 7946 0958"), "+442079460958");
});

test("rejects malformed phone numbers instead of guessing", () => {
  assert.equal(normalizeVapiPhone("555-0184"), null);
  assert.equal(normalizeVapiPhone("012-555-0184"), null);
  assert.equal(normalizeVapiPhone("+00000000000"), null);
  assert.equal(normalizeVapiPhone("+123"), null);
});

test("accepts only the exact configured Bearer webhook secret", () => {
  assert.equal(verifyVapiWebhookAuthorization("Bearer test-secret", "test-secret"), true);
  assert.equal(verifyVapiWebhookAuthorization("Bearer wrong-secret", "test-secret"), false);
  assert.equal(verifyVapiWebhookAuthorization("Basic test-secret", "test-secret"), false);
  assert.equal(verifyVapiWebhookAuthorization(undefined, "test-secret"), false);
  assert.equal(verifyVapiWebhookAuthorization("Bearer test-secret", ""), false);
});

test("requires explicit call consent and a valid consent timestamp", () => {
  assert.equal(hasValidVoiceCallConsent(true, new Date("2026-09-30T12:00:00Z")), true);
  assert.equal(hasValidVoiceCallConsent(false, new Date()), false);
  assert.equal(hasValidVoiceCallConsent(null, new Date()), false);
  assert.equal(hasValidVoiceCallConsent(true, null), false);
  assert.equal(hasValidVoiceCallConsent(true, new Date("invalid")), false);
});