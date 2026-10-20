import assert from "node:assert/strict";
import test from "node:test";
import { getAdminNotificationCategory } from "./adminNotificationCategories.ts";

test("distinguishes phone leads from form quotes and anonymous quote attempts", () => {
  assert.equal(getAdminNotificationCategory("voice_call_lead"), "calls");
  assert.equal(getAdminNotificationCategory("chat_lead", { source: "laura-vapi-call" }), "calls");
  assert.equal(getAdminNotificationCategory("quote_created"), "quotes");
  assert.equal(getAdminNotificationCategory("quote_abandoned"), "quotes");
});

test("keeps web chat leads with Laura conversations", () => {
  assert.equal(getAdminNotificationCategory("chat_lead", { source: "sofia-chat" }), "laura");
});
