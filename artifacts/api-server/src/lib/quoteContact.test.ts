import assert from "node:assert/strict";
import test from "node:test";
import { isValidQuoteEmail, isValidQuotePhone, normalizeQuoteEmail } from "./quoteContact.ts";

test("accepts common domestic and international quote phone formats", () => {
  assert.equal(isValidQuotePhone("(813) 797-2316"), true);
  assert.equal(isValidQuotePhone("+34 612 345 678"), true);
  assert.equal(isValidQuotePhone("123-45"), false);
  assert.equal(isValidQuotePhone("call me"), false);
});

test("normalizes optional quote email without inventing one", () => {
  assert.equal(normalizeQuoteEmail("  Customer@Example.com "), "customer@example.com");
  assert.equal(normalizeQuoteEmail(""), null);
  assert.equal(normalizeQuoteEmail(undefined), null);
  assert.equal(isValidQuoteEmail("customer@example.com"), true);
  assert.equal(isValidQuoteEmail("not-an-email"), false);
});