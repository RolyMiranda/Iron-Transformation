import assert from "node:assert/strict";
import test from "node:test";
import {
  getMarketingProviderEventKind,
  isRecentMarketingSend,
  normalizeReplyAddress,
} from "./marketingProviderEventRules.ts";

test("recognizes Resend delivery, safety, failure, and inbound reply events", () => {
  assert.equal(getMarketingProviderEventKind("email.bounced"), "bounced");
  assert.equal(getMarketingProviderEventKind("email.complained"), "complained");
  assert.equal(getMarketingProviderEventKind("email.delivered"), "delivered");
  assert.equal(getMarketingProviderEventKind("email.failed"), "failed");
  assert.equal(getMarketingProviderEventKind("email.received"), "replied");
  assert.equal(getMarketingProviderEventKind("email.opened"), null);
});

test("normalizes only valid reply sender email addresses", () => {
  assert.equal(normalizeReplyAddress("Sales Contact <Builder@Example.com>"), "builder@example.com");
  assert.equal(normalizeReplyAddress(" builder@example.com "), "builder@example.com");
  assert.equal(normalizeReplyAddress("not-an-email"), null);
  assert.equal(normalizeReplyAddress(undefined), null);
});

test("limits inbound replies to identifiable recent marketing sends", () => {
  const now = new Date("2026-11-25T12:00:00.000Z");
  assert.equal(isRecentMarketingSend(new Date("2026-11-01T12:00:00.000Z"), now), true);
  assert.equal(isRecentMarketingSend(new Date("2026-05-01T12:00:00.000Z"), now), false);
  assert.equal(isRecentMarketingSend(new Date("2026-12-01T12:00:00.000Z"), now), false);
  assert.equal(isRecentMarketingSend(null, now), false);
});
