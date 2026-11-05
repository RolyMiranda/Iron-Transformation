import test from "node:test";
import assert from "node:assert/strict";
import { leadContactKey } from "./leadContact.ts";

test("configuration gates require usable contact, not name, preference or partial digits", () => {
  assert.equal(leadContactKey({ customerName: "Test", contactPreference: "call" }), "");
  assert.equal(leadContactKey({ customerPhone: "123", customerEmail: "bad@" }), "");
  assert.notEqual(leadContactKey({ customerPhone: "(813) 555-0100" }), "");
  assert.notEqual(leadContactKey({ customerEmail: "qa@example.com" }), "");
});

test("saved contact keys ignore project edits but revoke when contact changes", () => {
  const saved = leadContactKey({ customerPhone: "(813) 555-0100", projectType: "gate" });
  assert.equal(saved, leadContactKey({ customerPhone: "(813) 555-0100", projectType: "fence" }));
  assert.notEqual(saved, leadContactKey({ customerPhone: "(813) 555-0199" }));
  assert.equal(leadContactKey({ customerPhone: "" }), "");
  assert.equal(leadContactKey({ customerEmail: " QA@Example.com " }), leadContactKey({ customerEmail: "qa@example.com" }));
});
