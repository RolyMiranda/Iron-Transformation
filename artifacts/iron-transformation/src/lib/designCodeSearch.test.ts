import assert from "node:assert/strict";
import test from "node:test";
import { designCodeFromTitle, matchingDesignCode, normalizeDesignCode } from "./designCodeSearch.ts";

test("matches existing catalog codes despite case, spaces and dash variants", () => {
  assert.equal(matchingDesignCode("  gate–0012001 ", { code: "Gate 0012001" }), "Gate 0012001");
  assert.equal(matchingDesignCode("fence0012002", { code: "FENCE 0012002" }), "FENCE 0012002");
  assert.equal(matchingDesignCode("it shop vinework rosette", { sku: "IT-SHOP-VINEWORK-ROSETTE" }), "IT-SHOP-VINEWORK-ROSETTE");
});

test("recognizes published import codes in any of the original titles", () => {
  assert.equal(designCodeFromTitle("VJ-261106-31 · Cross Ring Driveway Gate"), "VJ-261106-31");
  assert.equal(matchingDesignCode("ed 01", { titles: ["Leaf Flow Double Entry Door", "ED-01 · Puerta de entrada"] }), "ED-01");
  assert.equal(designCodeFromTitle("Classic Double · Door 01"), undefined);
});

test("never guesses from descriptions, partial codes, or inactive records", () => {
  assert.equal(matchingDesignCode("GATE 12001", { code: "Gate 0012001" }), undefined);
  assert.equal(matchingDesignCode("VJ-261106", { titles: ["VJ-261106-31 · Cross Ring"] }), undefined);
  assert.equal(matchingDesignCode("IT-CAT-000001", { sku: "IT-CAT-000001", isActive: false }), undefined);
  assert.equal(normalizeDesignCode("https://example.com/GATE0012001"), "");
  assert.equal(normalizeDesignCode("   "), "");
});
