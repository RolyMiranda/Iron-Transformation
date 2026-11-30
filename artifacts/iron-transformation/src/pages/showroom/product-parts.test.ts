import { test } from "node:test";
import assert from "node:assert/strict";
import { formatMeasure, productParts, technicalFacts } from "./product-parts.ts";

test("exploded views provide four labeled groups for live showroom categories", () => {
  for (const category of ["Doors", "Gates", "Railings", "Fencing", "Lighting"]) {
    const parts = productParts(category);
    assert.equal(parts.length, 4, category);
    assert.equal(new Set(parts.map((part) => part.id)).size, 4, category);
    assert.ok(parts.every((part) => part.title.en && part.title.es), category);
  }
  assert.equal(productParts("Stair Railings")[0].title.en, "Posts");
});

test("measurement conversion uses exact inch-millimeter ratio", () => {
  assert.equal(formatMeasure(25.4, "mm", "in", "en"), "1 in");
  assert.equal(formatMeasure(1, "in", "mm", "es"), "25,4 mm");
});

test("missing technical measurements remain explicitly unconfirmed", () => {
  const facts = technicalFacts({}, undefined, "es", "in");
  assert.equal(facts.find((fact) => fact.label === "Ancho")?.value, "A confirmar");
  assert.equal(facts.find((fact) => fact.label === "Alto")?.value, "A confirmar");
  assert.equal(facts.find((fact) => fact.label === "Espesor")?.value, "A confirmar");
});
