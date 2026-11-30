import assert from "node:assert/strict";
import test from "node:test";
import {
  normalizeCatalogName,
  normalizedMaterialKeys,
  sharedMaterialKey,
} from "./catalogCrossReferenceRules.ts";

test("normalizes equivalent iron and aluminum labels without merging iron with steel", () => {
  assert.equal(sharedMaterialKey("Solid Iron", "Wrought iron"), "iron");
  assert.equal(sharedMaterialKey("Aluminium", "Aluminum"), "aluminum");
  assert.equal(sharedMaterialKey("Iron", "Steel"), null);
});

test("supports explicit mixed-material overlap", () => {
  assert.equal(sharedMaterialKey("Steel and glass", "Aluminum / glass"), "glass");
});

test("does not create references from blank or generic material labels", () => {
  assert.deepEqual(normalizedMaterialKeys("Metal"), []);
  assert.deepEqual(normalizedMaterialKeys("N/A"), []);
  assert.deepEqual(normalizedMaterialKeys("None"), []);
  assert.equal(sharedMaterialKey(null, "Iron"), null);
  assert.equal(sharedMaterialKey("Various metals", "Steel"), null);
});

test("normalizes names for exact ornament-option matching", () => {
  assert.equal(normalizeCatalogName("Roseta de Hierro!"), "roseta de hierro");
  assert.equal(normalizeCatalogName("  Lily  "), "lily");
  assert.notEqual(normalizeCatalogName("Lily"), normalizeCatalogName("Lily scroll"));
});