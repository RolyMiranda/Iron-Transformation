import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { generateStoreSku, mapSheetToProductSpecs } from "./ornamentStoreProductMapper.ts";

describe("Ornament Store Product Mapper", () => {
  it("generates deterministic SKU", () => {
    assert.equal(generateStoreSku("ORN-000123"), "IT-ORN-000123");
    assert.equal(generateStoreSku(null), "IT-UNKNOWN");
  });

  it("maps technical specs preserving physical fields", () => {
    const sheet = {
      units: "cm",
      dimensions: { width: 10, height: 20 },
      weight: 5,
      technicalDescription: "A nice rosette"
    };
    const specs = mapSheetToProductSpecs(sheet);
    assert.equal(specs.units, "cm");
    assert.equal(specs.dimensions?.width, 10);
    assert.equal(specs.weight, 5);
    assert.equal(specs.technicalDescription, "A nice rosette");
  });
});
