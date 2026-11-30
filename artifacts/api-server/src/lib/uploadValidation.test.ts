import assert from "node:assert/strict";
import test from "node:test";
import {
  normalizeMimeType,
  sniffMimeType,
  validateStoredUpload,
} from "./uploadValidationCore.ts";

test("upload validation detects common image and document signatures", () => {
  assert.equal(sniffMimeType(Buffer.from([0xff, 0xd8, 0xff, 0x00])), "image/jpeg");
  assert.equal(
    sniffMimeType(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
    "image/png",
  );
  assert.equal(sniffMimeType(Buffer.from("%PDF-1.7")), "application/pdf");
  assert.equal(sniffMimeType(Buffer.from("PK\u0003\u0004")), "application/zip");
  assert.equal(sniffMimeType(Buffer.from("<html>no</html>")), "text/plain");
  assert.equal(normalizeMimeType("application/vnd.openxmlformats-officedocument.wordprocessingml.document"), "application/zip");
});

test("stored upload validation enforces detected type, exact size, and maximum size", () => {
  const validPng = {
    size: 8,
    storedMimeType: "image/png",
    detectedMimeType: "image/png",
  };
  assert.equal(validateStoredUpload(validPng, {
    expectedSize: 8,
    expectedMimeType: "image/png",
    allowedTypes: ["image/png"],
    maxBytes: 10,
  }), true);
  assert.equal(validateStoredUpload(validPng, {
    expectedSize: 9,
    allowedTypes: ["image/png"],
    maxBytes: 10,
  }), false);
  assert.equal(validateStoredUpload(validPng, {
    allowedTypes: ["image/jpeg"],
    maxBytes: 10,
  }), false);
  assert.equal(validateStoredUpload({
    ...validPng,
    storedMimeType: "text/html",
  }, {
    allowedTypes: ["image/png"],
    maxBytes: 10,
  }), false);
});
