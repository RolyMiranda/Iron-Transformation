import assert from "node:assert/strict";
import test from "node:test";
import { portfolioCollectionForCategory, workSaveBlockers } from "./showroom-work-validation.ts";

test("all combined ZIP families resolve to their own portfolio", () => {
  for (const [category, slug] of [
    ["EntryLighting", "lighting"], ["DrivewayGates", "gates"],
    ["PedestrianDoors", "iron-doors"], ["MatchingFencing", "fencing"],
    ["ModernAluminumRailings", "railings"], ["IronStaircases", "stairs"],
    ["Iluminación", "lighting"], ["Barandales", "railings"],
  ]) assert.equal(portfolioCollectionForCategory(category), slug, category);
  assert.equal(portfolioCollectionForCategory("unknown"), "");
});

const ready = {
  files: [{}], pinIds: ["luminaires:luminaire-01"], collectionSlug: "lighting",
  installationStatus: "planned", city: "", titleEn: "Light", titleEs: "Luz",
  descriptionEn: "Wall light", descriptionEs: "Luz de pared",
  type: "EntryLighting", style: "Modern", material: "Not visually confirmed",
};
const pins = new Set(ready.pinIds);
test("analyzed catalog entry can save without city and with multiple pins", () => {
  assert.deepEqual(workSaveBlockers(ready, pins), []);
  assert.deepEqual(workSaveBlockers({ ...ready, pinIds: [...ready.pinIds, "lobby:lights"] }, new Set([...pins, "lobby:lights"])), []);
});
test("every blocking requirement has a visible reason", () => {
  assert.deepEqual(workSaveBlockers({ ...ready, collectionSlug: "", material: "" }, pins), ["portfolio", "material"]);
  assert.deepEqual(workSaveBlockers({ ...ready, installationStatus: "completed" }, pins), ["ciudad de instalación"]);
  assert.deepEqual(workSaveBlockers(ready, new Set()), ["corregir pines que ya no existen"]);
});
