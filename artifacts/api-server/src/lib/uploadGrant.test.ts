import assert from "node:assert/strict";
import test from "node:test";
import { after, before } from "node:test";
import { createUploadGrant, verifyUploadGrant } from "./uploadGrant.ts";

const originalSessionSecret = process.env.SESSION_SECRET;

before(() => {
  process.env.SESSION_SECRET = "test-only-session-secret-for-upload-grants";
});

after(() => {
  if (originalSessionSecret === undefined) delete process.env.SESSION_SECRET;
  else process.env.SESSION_SECRET = originalSessionSecret;
});

test("upload grants bind purpose, path, MIME type, and size", () => {
  const grant = createUploadGrant({
    objectPath: "/objects/private/quote/test.pdf",
    contentType: "application/pdf",
    size: 123,
    purpose: "quote",
  });
  const verified = verifyUploadGrant(grant, "quote");
  assert.ok(verified);
  assert.deepEqual({
    objectPath: "/objects/private/quote/test.pdf",
    contentType: "application/pdf",
    size: 123,
    purpose: "quote",
  }, {
    objectPath: verified.objectPath,
    contentType: verified.contentType,
    size: verified.size,
    purpose: verified.purpose,
  });
  assert.ok(verified.expiresAt > Date.now());
  assert.equal(verifyUploadGrant(grant, "public-site"), null);
  assert.equal(verifyUploadGrant(`${grant.slice(0, -1)}x`, "quote"), null);
});

test("upload grants expire", () => {
  const grant = createUploadGrant({
    objectPath: "/objects/public/site/test.png",
    contentType: "image/png",
    size: 123,
    purpose: "public-site",
  }, -1);
  assert.equal(verifyUploadGrant(grant, "public-site"), null);
});