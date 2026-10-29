import assert from "node:assert/strict";
import test from "node:test";
import { inferShowroomPinSubcategory } from "./showroomPinSubcategory.ts";

test("infers a subcategory from an existing secondary-room pin label", () => {
  assert.equal(
    inferShowroomPinSubcategory(
      { id: "gate-collection" },
      { label: "Explore Single Gates" },
    ),
    "Single Gates",
  );
  assert.equal(
    inferShowroomPinSubcategory(
      { id: "gate-collection" },
      { label: "03 · Double Gates" },
    ),
    "Double Gates",
  );
});

test("does not infer category-level labels or main-showroom pins", () => {
  assert.equal(
    inferShowroomPinSubcategory(
      { id: "gate-collection" },
      { label: "Explore Gates" },
    ),
    "",
  );
  assert.equal(
    inferShowroomPinSubcategory(
      { id: "lobby" },
      { label: "Explore Single Gates" },
    ),
    "",
  );
  assert.equal(
    inferShowroomPinSubcategory(
      { id: "lobby" },
      { label: "Explore Gates", subcategory: "Specialty Gates" },
    ),
    "Specialty Gates",
  );
});
