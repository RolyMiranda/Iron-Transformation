import test from "node:test";
import assert from "node:assert/strict";
import { assignedProductPins, replaceProductPins } from "./product-pin-membership.ts";

const original = {
  title: "Showroom",
  productPresentations: [{ productId: 1, subcategory: "Pedestrian doors", nameI18n: { en: "Entry door", es: "Puerta" } }],
  scenes: [
    { id: "gates", title: "Gates", hotspots: [{ id: "double", productIds: [1, 2], visible: true }] },
    { id: "doors", title: "Doors", hotspots: [{ id: "entry", productIds: [3], visible: true }, { id: "double", productIds: [], visible: true }] },
  ],
};

test("manual reassignment replaces AI pins without losing other products or copy", () => {
  const next = replaceProductPins(original, 1, ["doors:entry", "doors:double", "doors:entry"]);
  assert.deepEqual(next.scenes[0].hotspots[0].productIds, [2]);
  assert.deepEqual(next.scenes[1].hotspots[0].productIds, [3, 1]);
  assert.deepEqual(next.scenes[1].hotspots[1].productIds, [1]);
  assert.deepEqual(next.productPresentations[0].nameI18n, original.productPresentations[0].nameI18n);
  assert.equal(next.scenes[0].title, "Gates");
  assert.deepEqual(original.scenes[0].hotspots[0].productIds, [1, 2]);
  assert.deepEqual(assignedProductPins(next, { id: 1, showroomPinIds: ["gates:double"] }), ["doors:entry", "doors:double"]);
});

test("removing every assignment persists explicit empty override across JSON reload", () => {
  const next = JSON.parse(JSON.stringify(replaceProductPins(original, 1, [])));
  assert.deepEqual(assignedProductPins(next, { id: 1, showroomPinId: "gates:double" }), []);
  assert.equal(next.productPresentations[0].subcategory, undefined);
  assert.deepEqual(next.scenes[0].hotspots[0].productIds, [2]);
});

test("before manual correction, assignments combine source metadata and actual pins", () => {
  assert.deepEqual(assignedProductPins(original, { id: 1, showroomPinIds: ["doors:entry"] }), ["doors:entry", "gates:double"]);
});
