import { test } from "node:test";
import assert from "node:assert/strict";
import { removeShowroomProduct, showroomProductSource } from "./removeShowroomProduct.ts";

test("resolves original IDs across every showroom source and rejects malformed IDs", () => {
  for (const [input, type, id] of [
    [9, "product", 9], [-91, "door", 9], [-92, "gate", 9],
    [-93, "stair-railing", 9], [-94, "fence", 9], [-2_000_000_009, "portfolio", 9],
  ] as const) assert.deepEqual(showroomProductSource(input), { type, id });
  for (const invalid of [0, -1, -95, 1.5, NaN, Infinity]) assert.equal(showroomProductSource(invalid), null);
});

test("clears all bindings without mutating snapshots or unrelated content", () => {
  const config = {
    title: "Keep me", defaultDoorProductId: 7, interactivePilot: { productId: 7 },
    familyAnimations: [{ productId: 7 }, { productId: 8 }],
    productTechnicalDetails: [{ productId: 7 }, { productId: 8 }],
    productPresentations: [{ productId: 7 }, { productId: 8 }],
    scenes: [{ title: "Lights", hotspots: [{ productIds: [7, 8, 7] }, { productIds: [7] }] }],
  };
  const snapshot = structuredClone(config);
  const cleaned = removeShowroomProduct(config, 7);
  assert.equal(cleaned.title, "Keep me");
  assert.equal(cleaned.defaultDoorProductId, null);
  assert.equal(cleaned.interactivePilot, undefined);
  assert.deepEqual(cleaned.familyAnimations, [{ productId: 8 }]);
  assert.deepEqual(cleaned.productTechnicalDetails, [{ productId: 8 }]);
  assert.deepEqual(cleaned.productPresentations, [{ productId: 8 }]);
  assert.deepEqual(cleaned.scenes[0].hotspots.map((pin) => pin.productIds), [[8], []]);
  assert.deepEqual(config, snapshot);
  assert.deepEqual(removeShowroomProduct(cleaned, 7), cleaned);
});
