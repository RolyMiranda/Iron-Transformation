import test from "node:test";
import assert from "node:assert/strict";
import { quoteDisplayNotes, quoteReferenceImages, quoteReferenceImageUrl } from "./quoteReferenceImages.ts";

test("shows historical showroom per-model images without treating product page links as photos", () => {
  assert.deepEqual(quoteReferenceImages([
    "Virtual showroom selection:",
    "1. Model (gate ID 1) | Catalog: /gates/model | Qty: 1 | Model image: /images/gate.jpg | Finish: black",
    "2. Model: Entry | Qty: 1 | Image URL: /api/storage/objects/uploads/door.jpg",
    "Customer notes: /images/not-a-selection.jpg",
  ].join("\n")), ["/images/gate.jpg", "/api/storage/objects/uploads/door.jpg"]);
});

test("reads multiple catalog images and deduplicates while keeping selection order", () => {
  assert.deepEqual(quoteReferenceImages("Catalog image references: /images/a.jpg, https://example.com/b.png\nCatalog image references: /images/a.jpg"), [
    "/images/a.jpg", "https://example.com/b.png",
  ]);
});

test("supports legacy image sections without including later customer text", () => {
  assert.deepEqual(quoteReferenceImages("Image URLs:\n/images/old.jpg\n/objects/uploads/old.png\nCustomer notes: text\n/images/not-a-selection.jpg"), [
    "/images/old.jpg", "/api/storage/objects/uploads/old.png",
  ]);
});

test("rejects executable, local, and protocol-relative URLs and normalizes stored paths", () => {
  for (const url of ["javascript:alert(1)", "//evil.test/a.jpg", "data:text/html,hello", "file:///a", "http://insecure.test/a"]) {
    assert.equal(quoteReferenceImageUrl(url), null);
  }
  assert.equal(quoteReferenceImageUrl("/objects/uploads/a.jpg"), "/api/storage/objects/uploads/a.jpg");
  assert.equal(quoteReferenceImageUrl("images/a.jpg"), "/images/a.jpg");
  assert.deepEqual(quoteReferenceImages(null), []);
});

test("old quote customer-photo paths disappear from displayed notes only when attachments represent them", () => {
  const notes = "Please call.\nProduct or category of interest: Gates\nCustomer photos:\n/objects/private/quote/a.jpg\n/objects/private/quote/b.jpg";
  assert.equal(quoteDisplayNotes(notes, ["/objects/private/quote/a.jpg", "/api/storage/objects/private/quote/b.jpg"]), "Please call.\nProduct or category of interest: Gates");
  assert.equal(quoteDisplayNotes(notes), notes);
  assert.ok(quoteDisplayNotes(notes, ["/objects/private/quote/a.jpg"]).includes("/objects/private/quote/b.jpg"));
});

test("display keeps model and customer details but removes rendered catalog image URL segments", () => {
  assert.equal(quoteDisplayNotes("1. Entry | Qty: 1 | Model image: /images/door.jpg | Finish: black\nCatalog image references: /images/door.jpg\nCustomer notes: Call me"), "1. Entry | Qty: 1 | Finish: black\n\nCustomer notes: Call me");
});
