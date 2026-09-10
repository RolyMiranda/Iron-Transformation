import { describe, it } from "node:test";
import assert from "node:assert";
import {
  isFileAllowed,
  isUploadLinkActive,
} from "./clientUploadsValidator.ts";

describe("Client Uploads Validator", () => {
  describe("isUploadLinkActive", () => {
    it("returns true for a future expiry date and not revoked", () => {
      const now = new Date("2024-01-01T12:00:00Z");
      const expiresAt = new Date("2024-01-02T12:00:00Z");
      assert.strictEqual(isUploadLinkActive(false, expiresAt, now), true);
    });

    it("returns false if the link is revoked", () => {
      const now = new Date("2024-01-01T12:00:00Z");
      const expiresAt = new Date("2024-01-02T12:00:00Z");
      assert.strictEqual(isUploadLinkActive(true, expiresAt, now), false);
    });

    it("returns false if the link is expired", () => {
      const now = new Date("2024-01-02T12:00:00Z");
      const expiresAt = new Date("2024-01-01T12:00:00Z");
      assert.strictEqual(isUploadLinkActive(false, expiresAt, now), false);
    });

    it("returns false if expired AND revoked", () => {
      const now = new Date("2024-01-02T12:00:00Z");
      const expiresAt = new Date("2024-01-01T12:00:00Z");
      assert.strictEqual(isUploadLinkActive(true, expiresAt, now), false);
    });
  });

  describe("isFileAllowed", () => {
    it("allows valid images within size limit", () => {
      assert.strictEqual(isFileAllowed("image/jpeg", 5 * 1024 * 1024), true);
      assert.strictEqual(isFileAllowed("image/png", 19 * 1024 * 1024), true);
      assert.strictEqual(isFileAllowed("image/webp", 1 * 1024 * 1024), true);
    });

    it("allows valid PDF within size limit", () => {
      assert.strictEqual(isFileAllowed("application/pdf", 10 * 1024 * 1024), true);
    });

    it("rejects files over the size limit", () => {
      // 20 MB + 1 byte
      assert.strictEqual(isFileAllowed("application/pdf", 20 * 1024 * 1024 + 1), false);
    });

    it("rejects disallowed MIME types", () => {
      assert.strictEqual(isFileAllowed("text/plain", 1 * 1024 * 1024), false);
      assert.strictEqual(isFileAllowed("application/zip", 1 * 1024 * 1024), false);
      assert.strictEqual(isFileAllowed("image/gif", 1 * 1024 * 1024), false);
      assert.strictEqual(isFileAllowed("video/mp4", 5 * 1024 * 1024), false);
    });
  });
});
