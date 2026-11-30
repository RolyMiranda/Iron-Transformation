import assert from "node:assert/strict";
import test from "node:test";
import { hasPositiveSalePrice, normalizeUpcomingProduct } from "./productState.ts";

test("normalizes upcoming products without retaining commercial pricing or stock", () => {
  const normalized = normalizeUpcomingProduct({
    isUpcoming: true,
    isShopItem: false,
    inventoryQuantity: 18,
    price: 725,
    pricePerFt: 42,
  });

  assert.deepEqual(normalized, {
    isUpcoming: true,
    isShopItem: true,
    inventoryQuantity: 0,
    price: null,
    pricePerFt: null,
  });
});

test("requires a strictly positive price for sale products but not previews", () => {
  assert.equal(hasPositiveSalePrice({ isUpcoming: false, price: 0 }), false);
  assert.equal(hasPositiveSalePrice({ isUpcoming: false, price: null }), false);
  assert.equal(hasPositiveSalePrice({ isUpcoming: false, price: 0.01 }), true);
  assert.equal(hasPositiveSalePrice({ isUpcoming: true, price: null }), true);
});