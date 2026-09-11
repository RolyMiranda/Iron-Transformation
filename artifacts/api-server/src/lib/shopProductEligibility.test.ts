import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { hasUpcomingProduct } from "./shopProductEligibility.ts";

describe("shop product eligibility", () => {
  it("recognizes an upcoming product in an order snapshot", () => {
    assert.equal(
      hasUpcomingProduct(
        [{ productId: 12 }, { productId: 34 }],
        new Set([34]),
      ),
      true,
    );
  });

  it("does not reject non-product or unrelated order lines", () => {
    assert.equal(
      hasUpcomingProduct(
        [{ name: "legacy line" } as { productId?: number }, { productId: 12 }],
        new Set([34]),
      ),
      false,
    );
  });
});