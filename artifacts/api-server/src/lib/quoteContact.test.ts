import assert from "node:assert/strict";
import { hasUsableQuoteDraftContact } from "./quoteContact.ts";

test("abandoned leads require at least one usable contact regardless of preference", () => {
  for (const form of [{}, { customerName: "Test" }, { contactPreference: "call" },
    { customerPhone: "123", customerEmail: "not-an-email" },
    { customerPhone: "phone pending" }, { customerEmail: true }]) {
    assert.equal(hasUsableQuoteDraftContact(form), false);
  }
  assert.equal(hasUsableQuoteDraftContact({ customerPhone: "(813) 555-0100" }), true);
  assert.equal(hasUsableQuoteDraftContact({ customerEmail: " qa@example.com " }), true);
  assert.equal(hasUsableQuoteDraftContact({ contactPreference: "call", customerEmail: "qa@example.com" }), true);
});
import test from "node:test";
import {
  getMissingQuoteLocationFields,
  getQuoteContactChannel,
  isValidQuoteContactEmail,
  isValidQuoteContactSelection,
  isValidQuoteEmail,
  isValidQuotePhone,
  normalizeQuoteEmail,
} from "./quoteContact.ts";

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

test("requires a valid email only when email reply is selected", () => {
  assert.equal(isValidQuoteContactEmail("", false), true);
  assert.equal(isValidQuoteContactEmail(undefined, false), true);
  assert.equal(isValidQuoteContactEmail("customer@example.com", false), true);
  assert.equal(isValidQuoteContactEmail("not-an-email", false), false);
  assert.equal(isValidQuoteContactEmail("", true), false);
  assert.equal(isValidQuoteContactEmail("customer@example.com", true), true);
});

test("uses the selected quote contact channel and infers email for legacy email-only requests", () => {
  assert.equal(getQuoteContactChannel({ contactPreference: "email", customerPhone: "(813) 555-0100" }), "email");
  assert.equal(getQuoteContactChannel({ contactPreference: "call", customerEmail: "customer@example.com" }), "phone");
  assert.equal(getQuoteContactChannel({ customerEmail: "customer@example.com" }), "email");
  assert.equal(getQuoteContactChannel({ customerPhone: "(813) 555-0100", customerEmail: "customer@example.com" }), "phone");
});

test("requires the selected contact method to be valid", () => {
  assert.equal(isValidQuoteContactSelection({ contactPreference: "email", customerEmail: "customer@example.com" }), true);
  assert.equal(isValidQuoteContactSelection({ contactPreference: "email", customerEmail: "" }), false);
  assert.equal(isValidQuoteContactSelection({ contactPreference: "call", customerEmail: "customer@example.com" }), false);
  assert.equal(isValidQuoteContactSelection({ customerEmail: "customer@example.com" }), true);
  assert.equal(isValidQuoteContactSelection({ contactPreference: "phone", customerPhone: "(813) 555-0100" }), true);
});

test("allows the home quick-quote form to omit a full site address", () => {
  assert.deepEqual(
    getMissingQuoteLocationFields({ city: "Lakeland" }, true),
    [],
  );
  assert.deepEqual(
    getMissingQuoteLocationFields({}, true),
    [],
  );
});

test("requires a city but accepts a quote without street address, state, or ZIP", () => {
  assert.deepEqual(
    getMissingQuoteLocationFields({ city: "Lakeland" }),
    [],
  );
  assert.deepEqual(
    getMissingQuoteLocationFields({}),
    ["city"],
  );
});

test("allows service landing quote requests without a city", () => {
  for (const pageSource of [
    "gates",
    "/fencing/",
    "railings",
    "stairs",
    "iron-doors",
    "regional-landing/custom-iron-gates-clearwater-belleair",
  ]) {
    assert.deepEqual(
      getMissingQuoteLocationFields({ pageSource }),
      [],
      `${pageSource} should allow a quote without a city`,
    );
  }
});

test("preserves location compatibility for legacy quotes with project details", () => {
  assert.deepEqual(
    getMissingQuoteLocationFields({
      style: "Modern",
      material: "Steel",
      finish: "Black",
    }),
    [],
  );
  assert.deepEqual(
    getMissingQuoteLocationFields({
      pageSource: "quote-configurator",
      style: "Not sure",
      material: "Steel",
      finish: "Black",
    }),
    ["city"],
  );
});