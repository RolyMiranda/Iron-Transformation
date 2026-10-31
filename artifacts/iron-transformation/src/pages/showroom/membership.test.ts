import assert from "node:assert/strict";
import test from "node:test";
import { matchesShowroomPinMembership } from "./membership.ts";

test("an explicit pin assignment overrides the product's legacy single subcategory", () => {
  assert.equal(matchesShowroomPinMembership(42, [42], "Single Gates", "Double Gates"), true);
});

test("an explicit pin list excludes products not assigned to that pin", () => {
  assert.equal(matchesShowroomPinMembership(42, [7], "Double Gates", "Double Gates"), false);
});

test("legacy subcategory matching remains available for pins without explicit product IDs", () => {
  assert.equal(matchesShowroomPinMembership(42, [], "Single Gates", "Single Gates"), true);
  assert.equal(matchesShowroomPinMembership(42, [], "Single Gates", "Double Gates"), false);
});
