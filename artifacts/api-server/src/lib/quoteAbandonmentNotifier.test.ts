import test from "node:test";
import assert from "node:assert/strict";
import {
  buildQuoteDraftAbandonmentNotification,
  QUOTE_DRAFT_IDLE_MS,
  shouldNotifyQuoteDraft,
} from "./quoteAbandonmentNotification.ts";

test("draft notifications wait until thirty minutes without activity", () => {
  const now = Date.parse("2026-01-01T10:00:00.000Z");
  const updatedAt = new Date(now - QUOTE_DRAFT_IDLE_MS);

  assert.equal(shouldNotifyQuoteDraft(updatedAt, null, now - 1), false);
  assert.equal(shouldNotifyQuoteDraft(updatedAt, null, now), true);
  assert.equal(shouldNotifyQuoteDraft(updatedAt, new Date(now - 1000), now), false);
});

test("draft alerts are generic, deduplicable, and point to quote management", () => {
  const notification = buildQuoteDraftAbandonmentNotification(42);
  assert.equal(notification.type, "quote_abandoned");
  assert.equal(notification.href, "/admin/quote-drafts?draftId=42");
  assert.equal(notification.dedupeKey, "quote_draft_abandoned:42");
  assert.doesNotMatch(JSON.stringify(notification), /phone|email|customerName/i);
});
