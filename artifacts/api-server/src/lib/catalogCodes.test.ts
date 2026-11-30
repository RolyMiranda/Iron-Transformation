import assert from "node:assert/strict";
import test from "node:test";
import { nextSequentialCatalogCode } from "./catalogCodes.ts";

test("preserves the existing Gate prefix and continues after the highest number", () => {
  assert.equal(
    nextSequentialCatalogCode(
      ["Gate 0012001", "Gate 0012002", "Gate 0012008"],
      { fallbackPrefix: "Gate ", fallbackWidth: 7, prefixPattern: /^Gate\s+$/i },
    ),
    "Gate 0012009",
  );
});

test("does not reuse gaps in a numbered catalog", () => {
  assert.equal(
    nextSequentialCatalogCode(
      ["R-0001", "R-0003"],
      { fallbackPrefix: "Fence-", fallbackWidth: 6 },
    ),
    "R-0004",
  );
});

test("uses a category fallback prefix and skips case-insensitive collisions", () => {
  assert.equal(
    nextSequentialCatalogCode(
      ["IT-SHOP-000001", "it-shop-000002"],
      { fallbackPrefix: "IT-SHOP-", fallbackWidth: 6, prefixPattern: /^IT-SHOP-$/i },
    ),
    "IT-SHOP-000003",
  );
});

test("ignores numbered values outside the configured prefix", () => {
  assert.equal(
    nextSequentialCatalogCode(
      ["Gate 0012008", "Other 9999999"],
      { fallbackPrefix: "Gate ", fallbackWidth: 7, prefixPattern: /^Gate\s+$/i },
    ),
    "Gate 0012009",
  );
});