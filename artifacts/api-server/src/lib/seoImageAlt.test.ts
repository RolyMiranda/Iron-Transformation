import assert from "node:assert/strict";
import test from "node:test";
import { dedupeSeoImageCandidates, isPlaceholderSeoAlt } from "./seoImageAlt.ts";

test("detects UUID placeholders, including filenames copied into alt text", () => {
  const uuid = "cb5da90a-64fa-4309-91b2-9cd888379778";
  assert.equal(isPlaceholderSeoAlt(uuid, `/objects/${uuid}.jpg`), true);
  assert.equal(isPlaceholderSeoAlt("image", "/uploads/door.jpg"), true);
  assert.equal(isPlaceholderSeoAlt("Custom iron entry door with glass", "/uploads/door.jpg"), false);
});

test("preserves meaningful descriptions even when a UUID is present", () => {
  assert.equal(
    isPlaceholderSeoAlt(
      "Ornamental iron entry door with glass panels (cb5da90a-64fa-4309-91b2-9cd888379778)",
      "/objects/cb5da90a-64fa-4309-91b2-9cd888379778.jpg",
    ),
    false,
  );
});

test("deduplicates images by URL while retaining the first context", () => {
  assert.deepEqual(
    dedupeSeoImageCandidates([
      { url: "/images/door.jpg", context: "product" },
      { url: " /images/door.jpg ", context: "portfolio" },
      { url: "/images/gate.jpg", context: "portfolio" },
    ]),
    [
      { url: "/images/door.jpg", context: "product" },
      { url: "/images/gate.jpg", context: "portfolio" },
    ],
  );
});
