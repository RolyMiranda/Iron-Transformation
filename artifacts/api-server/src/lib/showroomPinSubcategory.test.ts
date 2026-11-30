import assert from "node:assert/strict";
import test from "node:test";
import { inferShowroomPinSubcategory } from "./showroomPinSubcategory.ts";

test("infers a subcategory from an existing secondary-room pin label", () => {
  assert.equal(
    inferShowroomPinSubcategory(
      { id: "gate-collection" },
      { label: "Explore Single Gates", category: "Gates" },
    ),
    "Single Gates",
  );
  assert.equal(
    inferShowroomPinSubcategory(
      { id: "stairs" },
      { label: "03 · Spiral Stairs", category: "Railings" },
    ),
    "Spiral Stairs",
  );
  assert.equal(
    inferShowroomPinSubcategory(
      { id: "exterior" },
      { label: "Pedestrian Doors", category: "Doors" },
    ),
    "Pedestrian Doors",
  );
  assert.equal(
    inferShowroomPinSubcategory(
      { id: "fencing" },
      { label: "Privacy Fencing", category: "Fencing" },
    ),
    "Privacy Fencing",
  );
  assert.equal(
    inferShowroomPinSubcategory(
      { id: "luminaires" },
      { label: "03 · Tropical Leaf", category: "Lighting" },
    ),
    "Tropical Leaf",
  );
  assert.equal(
    inferShowroomPinSubcategory(
      { id: "gate-collection" },
      { label: "03 · Double Gates", category: "Gates" },
    ),
    "Double Gates",
  );
});

test("does not infer category-level labels or main-showroom pins", () => {
  assert.equal(
    inferShowroomPinSubcategory(
      { id: "gate-collection" },
      { label: "Explore Gates", category: "Gates" },
    ),
    "",
  );
  assert.equal(
    inferShowroomPinSubcategory(
      { id: "decorative-room" },
      { label: "Explore Decorative", category: "Decorative" },
    ),
    "",
  );
  assert.equal(
    inferShowroomPinSubcategory(
      { id: "lobby" },
      { label: "Explore Single Gates", category: "Gates" },
    ),
    "",
  );
  assert.equal(
    inferShowroomPinSubcategory(
      { id: "lobby" },
      { label: "Explore Gates", category: "Gates", subcategory: "Specialty Gates" },
    ),
    "Specialty Gates",
  );
});
