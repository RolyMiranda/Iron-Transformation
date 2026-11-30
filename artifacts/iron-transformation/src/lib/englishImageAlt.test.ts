import assert from "node:assert/strict";
import test from "node:test";
import { englishImageAlt } from "./englishImageAlt.ts";

test("English description takes priority over titles and legacy localized copy", () => {
  assert.equal(englishImageAlt({
    descriptionEn: "Black steel entry door with glass panels.",
    description: "Puerta de entrada.",
    name: "Puerta doble",
  }), "Black steel entry door with glass panels.");
});

test("showroom keeps its English presentation alt after localizing visible copy", () => {
  assert.equal(englishImageAlt({
    imageAltEn: "Double entry door with ornamental scrollwork.",
    descriptionEn: "Original English catalog copy",
    description: "Descripción en español",
    name: "Puerta",
  }), "Double entry door with ornamental scrollwork.");
});

test("legacy descriptions and English names are used when English copy is missing", () => {
  assert.equal(englishImageAlt({ descriptionEn: "  ", description: "Legacy iron gate description" }), "Legacy iron gate description");
  assert.equal(englishImageAlt({ nameEn: "Entry door", name: "Puerta" }), "Entry door");
  assert.equal(englishImageAlt({ titleEn: "Modern railing", title: "Barandal" }), "Modern railing");
  assert.equal(englishImageAlt(null), "Custom ironwork by Iron Transformation");
});

test("stored description is not truncated or keyword-stuffed", () => {
  const description = 'Steel & glass "entry door", with a $500 option. ' + "Detailed original copy. ".repeat(20);
  assert.equal(englishImageAlt({ descriptionEn: description, name: "Door" }), description.trim());
});
