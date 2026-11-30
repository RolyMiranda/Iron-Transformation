import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { formatOrnamentCode } from "./ornamentCode.ts";

describe("consecutive ornament codes", () => {
  it("starts with the first code", () => {
    assert.equal(formatOrnamentCode(1), "ORN-000001");
  });

  it("formats later sequence values with the same fixed pattern", () => {
    assert.equal(formatOrnamentCode(10), "ORN-000010");
    assert.equal(formatOrnamentCode(1250n), "ORN-001250");
  });
});