import assert from "node:assert/strict";
import test from "node:test";
import {
  buildQuoteNotificationRows,
  parseShowroomQuoteEmailDetails,
} from "./showroomQuoteEmail.ts";

test("quote notification rows omit blank fields and generic showroom placeholders", () => {
  assert.deepEqual(buildQuoteNotificationRows({
    quoteId: 82,
    customerName: "Ana",
    customerEmail: "",
    customerPhone: "8135550100",
    location: "",
    isShowroom: true,
    showroomCategory: "Gates",
    showroomModelCount: 1,
    projectType: "Virtual showroom selection",
    style: "",
    material: "",
    finish: "",
    dimensions: "",
    submittedAt: "Oct 29, 2026, 10:00 AM",
  }), [
    ["Quote", "#82"],
    ["Name", "Ana"],
    ["Phone", "8135550100"],
    ["Submitted", "Oct 29, 2026, 10:00 AM"],
  ]);
});

test("quote notification includes a category when no model is selected", () => {
  const rows = buildQuoteNotificationRows({
    customerName: "Ana",
    isShowroom: true,
    showroomCategory: "Stair railings",
    showroomModelCount: 0,
    projectType: "Virtual showroom category inquiry",
    submittedAt: "Oct 29, 2026, 10:00 AM",
  });
  assert.ok(rows.some(([label, value]) => label === "Product or category" && value === "Stair railings"));
  assert.ok(!rows.some(([label]) => label === "Project type"));
});

test("extracts only showroom model names, quantities, images, category, and customer notes", () => {
  assert.deepEqual(parseShowroomQuoteEmailDetails([
    "Virtual showroom selection:",
    "1. Current (gate ID 18) | Catalog: /gates/current | Qty: 2 | Finish: not specified | Width (in): not specified",
    "Image URLs:",
    "/api/storage/objects/uploads/current-main.jpg",
    "Customer notes: Please call after 3 pm.",
    "Product or category of interest: Gates",
    "Customer photos:",
    "/api/storage/objects/uploads/site.jpg",
  ].join("\n")), {
    category: "Gates",
    models: [{
      name: "Current",
      quantity: 2,
      imageUrl: "/api/storage/objects/uploads/current-main.jpg",
    }],
    customerNotes: "Please call after 3 pm.",
  });
});

test("associates per-model images and ignores empty or unspecified values", () => {
  assert.deepEqual(parseShowroomQuoteEmailDetails([
    "Virtual showroom selection:",
    "1. Model: Arched Entry | Qty: 1 | Image URL: /images/arched-entry.jpg",
    "2. Model: Spear Gate | Qty: 1 | Image URL: not specified",
  ].join("\n")).models, [
    { name: "Arched Entry", quantity: 1, imageUrl: "/images/arched-entry.jpg" },
    { name: "Spear Gate", quantity: 1, imageUrl: null },
  ]);
});

test("keeps category and notes when the visitor does not choose a model", () => {
  assert.deepEqual(parseShowroomQuoteEmailDetails([
    "Product or category of interest: Stair railings",
    "Customer notes: I want a railing for an indoor staircase.",
  ].join("\n")), {
    category: "Stair railings",
    models: [],
    customerNotes: "I want a railing for an indoor staircase.",
  });
});
