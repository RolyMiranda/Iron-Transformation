import assert from "node:assert/strict";
import test from "node:test";
import { matchesShowroomPinMembership, productMatchesHotspot } from "./membership.ts";

test("manual pins override stale AI, portfolio metadata and explicit old pin lists", () => {
  const product = { id: 9, category: "Doors", showroomPinIds: ["gates:double"], showroomSubcategory: "Pedestrian doors", showroomManualPinIds: ["doors:entry", "doors:double"] };
  assert.equal(productMatchesHotspot(product, { category: "Gates", productIds: [9], showroomPinId: "gates:double" }), false);
  assert.equal(productMatchesHotspot(product, { category: "Doors", productIds: [], showroomPinId: "doors:entry", subcategory: "Entry Doors" }), true);
  assert.equal(productMatchesHotspot(product, { category: "Doors", productIds: [], showroomPinId: "doors:double" }), true);
  assert.equal(productMatchesHotspot({ ...product, showroomManualPinIds: [] }, { category: "Doors", productIds: [9], showroomPinId: "doors:entry" }), false);
  assert.equal(productMatchesHotspot(product, { category: "Doors", productIds: [] }), true);
});

test("an explicit pin assignment overrides the product's legacy single subcategory", () => {
  assert.equal(matchesShowroomPinMembership(42, [42], "Single Gates", "Double Gates"), true);
});

test("manual correction can move a misclassified gate to entry doors without AI rerun", () => {
  const product = {
    id: 9, category: "Gates",
    showroomPinIds: ["gates:pedestrian"],
    showroomManualPinIds: ["doors:entry", "doors:double"],
  };
  assert.equal(productMatchesHotspot(product, { category: "Doors", productIds: [], showroomPinId: "doors:entry" }), true);
  assert.equal(productMatchesHotspot(product, { category: "Doors", productIds: [], showroomPinId: "doors:double" }), true);
  assert.equal(productMatchesHotspot(product, { category: "Gates", productIds: [9], showroomPinId: "gates:pedestrian" }), false);
});

test("an explicit pin list excludes products not assigned to that pin", () => {
  assert.equal(matchesShowroomPinMembership(42, [7], "Double Gates", "Double Gates"), false);
});

test("legacy subcategory matching remains available for pins without explicit product IDs", () => {
  assert.equal(matchesShowroomPinMembership(42, [], "Single Gates", "Single Gates"), true);
  assert.equal(matchesShowroomPinMembership(42, [], "Single Gates", "Double Gates"), false);
});

test("category browsing includes portfolio products assigned to specific pins across all families", () => {
  for (const category of ["Lighting", "Gates", "Doors", "Railings", "Fencing", "Stairs"]) {
    const product = { id: -2000000105, category, showroomPinId: "room:pin", showroomPinIds: ["room:pin"], showroomSubcategory: "Specific design" };
    assert.equal(productMatchesHotspot(product, { category, productIds: [] }), true, category);
    assert.equal(productMatchesHotspot(product, { category: "Unrelated", productIds: [] }), false);
  }
});

test("synthetic category browsing includes active products even when they have no showroom pin", () => {
  const product = { id: 77, category: "Gates", showroomManualPinIds: [] };
  assert.equal(productMatchesHotspot(product, { category: "Gates", productIds: [] }), true);
  assert.equal(productMatchesHotspot(product, { category: "Fencing", productIds: [] }), false);
});

test("category fix does not leak products into unassigned subcategory pins", () => {
  const product = { id: -2000000105, category: "Lighting", showroomPinId: "luminaires:luminaire-01", showroomPinIds: ["luminaires:luminaire-01", "lobby:lobby-lights"], showroomSubcategory: "Linear Slots" };
  assert.equal(productMatchesHotspot(product, { category: "Lighting", productIds: [], showroomPinId: "luminaires:luminaire-01", subcategory: "Linear Slots" }), true);
  assert.equal(productMatchesHotspot(product, { category: "Lighting", productIds: [], showroomPinId: "luminaires:luminaire-02", subcategory: "Geometry" }), false);
  assert.equal(productMatchesHotspot(product, { category: "Lighting", productIds: [], showroomPinId: "lobby:lobby-lights", subcategory: "Entry Lighting" }), true);
});

test("whole-family catalogs include works from other rooms, not just the lobby's linked list", () => {
  const gates = { category: "Gates", productIds: [1], showroomPinId: "lobby:gates",
    familyPinIds: ["lobby:gates", "gallery:single", "gallery:double", "exterior:driveway"] };
  const product = { id: 55, category: "Gates", showroomPinIds: ["gallery:double"], showroomPinId: "gallery:double" };
  assert.equal(productMatchesHotspot(product, gates), true);
  assert.equal(productMatchesHotspot({ ...product, showroomManualPinIds: ["gallery:single"] }, gates), true);
  assert.equal(productMatchesHotspot({ ...product, showroomManualPinIds: ["lobby:doors"] }, gates), false);
  assert.equal(productMatchesHotspot({ ...product, showroomManualPinIds: [] }, gates), false);
  assert.equal(productMatchesHotspot({ ...product, category: "Lighting" }, gates), false);
  assert.equal(productMatchesHotspot(product, { category: "Gates", productIds: [], showroomPinId: "gallery:single", subcategory: "Single Gates" }), false);
});

test("entrance doors and pedestrian gates remain separate, with explicit multi-assignment allowed", () => {
  const entrance = { category: "Doors", productIds: [], showroomPinId: "lobby:doors",
    familyPinIds: ["lobby:doors", "doors:custom"], excludedFamilyPinIds: ["exterior:pedestrian"] };
  const pedestrian = { id: 8, category: "Doors", showroomPinId: "exterior:pedestrian",
    showroomPinIds: ["exterior:pedestrian"], showroomSubcategory: "Pedestrian Doors" };
  assert.equal(productMatchesHotspot(pedestrian, entrance), false);
  assert.equal(productMatchesHotspot({ id: 9, category: "Doors", showroomSubcategory: "Pedestrian Doors" }, entrance), false);
  assert.equal(productMatchesHotspot({ ...pedestrian, showroomManualPinIds: ["exterior:pedestrian"] }, entrance), false);
  assert.equal(productMatchesHotspot({ ...pedestrian, showroomManualPinIds: ["lobby:doors"] }, entrance), true);
  assert.equal(productMatchesHotspot({ ...pedestrian, showroomManualPinIds: ["lobby:doors", "exterior:pedestrian"] }, entrance), true);
  assert.equal(productMatchesHotspot({ id: 10, category: "Doors" }, entrance), true);
});
