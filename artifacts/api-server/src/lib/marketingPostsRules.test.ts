import assert from "node:assert/strict";
import test from "node:test";
import {
  getMarketingPostId,
  marketingPostBodySchema,
  marketingPostOrderSchema,
  marketingPostUpdateSchema,
} from "./marketingPostsRules.ts";

test("marketing posts require a usable image and alt text", () => {
  const valid = marketingPostBodySchema.safeParse({
    imageUrl: "/api/storage/objects/uploads/post.png",
    altText: "A graphic about custom ironwork",
  });

  assert.equal(valid.success, true);
  if (valid.success) {
    assert.equal(valid.data.language, "both");
    assert.equal(valid.data.isActive, true);
  }

  assert.equal(marketingPostBodySchema.safeParse({ imageUrl: "post.png", altText: "Graphic" }).success, false);
  assert.equal(marketingPostBodySchema.safeParse({ imageUrl: "https://example.com/post.png", altText: " " }).success, false);
});

test("empty CTA links become null while malformed links are rejected", () => {
  const emptyLink = marketingPostBodySchema.safeParse({
    imageUrl: "https://example.com/post.png",
    altText: "Graphic",
    href: "",
  });
  assert.equal(emptyLink.success, true);
  if (emptyLink.success) assert.equal(emptyLink.data.href, null);

  assert.equal(marketingPostUpdateSchema.safeParse({ isActive: false }).success, true);
  assert.equal(marketingPostUpdateSchema.safeParse({ href: "example.com/post" }).success, false);
});

test("marketing post ordering only accepts positive ids and nonnegative positions", () => {
  assert.equal(marketingPostOrderSchema.safeParse([{ id: 4, sortOrder: 0 }, { id: 8, sortOrder: 1 }]).success, true);
  assert.equal(marketingPostOrderSchema.safeParse([{ id: 0, sortOrder: 0 }]).success, false);
  assert.equal(marketingPostOrderSchema.safeParse([{ id: 4, sortOrder: -1 }]).success, false);
});

test("marketing post ids reject invalid route parameters", () => {
  assert.equal(getMarketingPostId("12"), 12);
  assert.equal(getMarketingPostId(["9"]), 9);
  assert.equal(getMarketingPostId("0"), null);
  assert.equal(getMarketingPostId("not-a-number"), null);
});