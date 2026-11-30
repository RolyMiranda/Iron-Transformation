import assert from "node:assert/strict";
import test from "node:test";
import { quoteDraftPrefill } from "./quoteDraftPrefill.ts";

test("copies contact, notes, location and catalog references into the reviewed form", () => {
  const data = quoteDraftPrefill({ projectId: "gate", formData: {
    customerName: " Sample Customer ", customerPhone: " +1 813 555 0100 ",
    customerEmail: " sample@example.test ", projectType: "Iron Gate",
    city: "Bradenton", zipCode: "34205", notes: "Double gate with an automatic opener.",
    customerType: "contractor", gateCatalogCode: "Gate 0012008", width: "12 ft",
  } });
  assert.deepEqual(data, {
    customerName: "Sample Customer", customerPhone: "+1 813 555 0100", customerEmail: "sample@example.test",
    projectType: "Portón",
    notes: "Double gate with an automatic opener.\n\nCiudad: Bradenton\nCódigo postal: 34205\nTipo de cliente: Contratista / constructor\nCódigo de portón: Gate 0012008\nAncho: 12 ft",
  });
});

test("preserves specific project names and leaves missing contact fields blank", () => {
  const data = quoteDraftPrefill({ projectId: "ornament", formData: {
    projectType: "Wall lighting", customerEmail: "sample@example.test", requestedModel: "LT-02 · Geometry",
    fileUrl: "/objects/private/quote/private-file.jpg",
  } });
  assert.equal(data.projectType, "Wall lighting");
  assert.equal(data.customerName, "");
  assert.equal(data.customerPhone, "");
  assert.equal(data.notes, "Diseño solicitado: LT-02 · Geometry");
  assert.equal(quoteDraftPrefill({ projectId: "rail", formData: {} }).projectType, "Barandal");
});

test("keeps the normal new-quote form blank without a source draft", () => {
  assert.deepEqual(quoteDraftPrefill(), { customerName: "", customerPhone: "", customerEmail: "", projectType: "", notes: "" });
});
