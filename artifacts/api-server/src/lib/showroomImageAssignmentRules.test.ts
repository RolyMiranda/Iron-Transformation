import assert from "node:assert/strict";
import test from "node:test";
import {
  SHOWROOM_AUTO_PUBLISH_CONFIDENCE,
  appendUniqueShowroomPinProducts,
  showroomFormatMatchesPin,
  showroomStyleMatchesPinFilter,
} from "./showroomImageAssignmentRules.ts";

test("uses the requested 70 percent automatic-publication threshold", () => {
  assert.equal(SHOWROOM_AUTO_PUBLISH_CONFIDENCE, 0.7);
});

test("adding a product to another pin preserves its existing pin memberships", () => {
  assert.deepEqual(appendUniqueShowroomPinProducts([42, 7], [42, 99]), [42, 7, 99]);
});

test("keeps image style compatible with the pin style filter", () => {
  assert.equal(showroomStyleMatchesPinFilter("ornamental", "all"), true);
  assert.equal(showroomStyleMatchesPinFilter("ornamental", "ornamental"), true);
  assert.equal(showroomStyleMatchesPinFilter("modern", "ornamental"), false);
  assert.equal(showroomStyleMatchesPinFilter(null, "ranch"), false);
});

test("does not publish double-leaf products into single collections or vice versa", () => {
  assert.equal(showroomFormatMatchesPin("simple", "Single Gates"), true);
  assert.equal(showroomFormatMatchesPin("double-leaf", "Single Gates"), false);
  assert.equal(showroomFormatMatchesPin("double-leaf", "Double Gates"), true);
  assert.equal(showroomFormatMatchesPin("simple", "Double Gates"), false);
  assert.equal(showroomFormatMatchesPin("panel", "Vertical Pickets"), true);
});
