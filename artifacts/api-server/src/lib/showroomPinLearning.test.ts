import assert from "node:assert/strict";
import test from "node:test";
import { buildPinCorrectionExamples } from "./showroomPinLearning.ts";

test("pin corrections provide only active, allowed, same-category examples", () => {
  const examples = buildPinCorrectionExamples(
    [
      { productId: 1, pinIds: ["doors:entry", "doors:pedestrian", "unknown"] },
      { productId: 2, pinIds: ["gates:driveway"] },
      { productId: 3, pinIds: ["doors:entry"] },
      { productId: 4, pinIds: [] },
    ],
    [
      { id: 1, name: "Entry Door", category: "Doors", isActive: true },
      { id: 2, name: "Driveway Gate", category: "Gates", isActive: true },
      { id: 3, name: "Archived Door", category: "Doors", isActive: false },
      { id: 4, name: "Unassigned Door", category: "Doors", isActive: true },
    ],
    [
      { id: "doors:entry", label: "Entry Doors" },
      { id: "doors:pedestrian", roomName: "Main Room", subcategory: "Pedestrian Doors" },
      { id: "gates:driveway", label: "Driveway Gates" },
    ],
    undefined,
    "Doors",
  );

  assert.deepEqual(examples, [{
    productName: "Entry Door",
    category: "Doors",
    assignedPins: ["Entry Doors", "Main Room · Pedestrian Doors"],
  }]);
});

test("current product corrections are not repeated as examples", () => {
  const examples = buildPinCorrectionExamples(
    [{ productId: 5, pinIds: ["doors:entry"] }],
    [{ id: 5, name: "Entry Door", category: "Doors", isActive: true }],
    [{ id: "doors:entry", label: "Entry Doors" }],
    5,
  );
  assert.deepEqual(examples, []);
});
