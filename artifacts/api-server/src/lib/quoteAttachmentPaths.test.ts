import test from "node:test";
import assert from "node:assert/strict";
import { quoteAttachmentPaths } from "./quoteAttachmentPaths.ts";

const first = "/objects/private/quote/aaaaaaaa-1111-2222-3333-bbbbbbbbbbbb.jpg";
const second = "/objects/private/quote/cccccccc-1111-2222-3333-dddddddddddd.png";

test("recovers an existing quote with empty attachments and a customer photo in its notes", () => {
  assert.deepEqual(quoteAttachmentPaths({
    imageUrls: [],
    notes: `Approximate dimensions: 3'x9'\n\nCustomer photos:\n${first}`,
  }), [first]);
});

test("supports null attachment fields, multiple photos, whitespace and CRLF", () => {
  assert.deepEqual(quoteAttachmentPaths({
    imageUrls: null,
    notes: `Customer photos:\r\n ${first} \r\n\r\n/api/storage${second}\r\n`,
  }), [first, second]);
});

test("keeps explicit indices stable and deduplicates normalized historical paths", () => {
  assert.deepEqual(quoteAttachmentPaths({
    imageUrls: ["/images/design.jpg", `/api/storage${first}`],
    notes: `Customer photos:\n${first}\n${second}\n${second}`,
  }), ["/images/design.jpg", `/api/storage${first}`, second]);
});

test("does not expose arbitrary storage paths or URLs supplied in notes", () => {
  for (const path of [
    "/objects/private/other/file.jpg",
    "/objects/private/quote/../secret.jpg",
    "/objects/uploads/file.jpg",
    "https://example.com/image.jpg",
    "javascript:alert(1)",
    "/objects/private/quote/not-a-uuid.jpg",
  ]) {
    assert.deepEqual(quoteAttachmentPaths({ notes: `Customer photos:\n${path}` }), []);
  }
  assert.deepEqual(quoteAttachmentPaths({ notes: `A path mentioned outside the section:\n${first}` }), []);
});

test("stops at later customer text and preserves quotes without images", () => {
  assert.deepEqual(quoteAttachmentPaths({ notes: `Customer photos:\n${first}\nOther notes:\n${second}` }), [first]);
  assert.deepEqual(quoteAttachmentPaths({}), []);
});
