import assert from "node:assert/strict";
import test from "node:test";
import { getQuoteNotificationRetentionCutoff } from "./adminNotificationRetention.ts";

test("keeps today and yesterday's quote notifications in New York time", () => {
  const now = new Date("2026-10-21T16:00:00.000Z");
  assert.equal(
    getQuoteNotificationRetentionCutoff(now).toISOString(),
    "2026-10-20T04:00:00.000Z",
  );
});

test("uses the daylight-saving offset for yesterday's midnight", () => {
  const now = new Date("2026-03-09T16:00:00.000Z");
  assert.equal(
    getQuoteNotificationRetentionCutoff(now).toISOString(),
    "2026-03-08T05:00:00.000Z",
  );
});
