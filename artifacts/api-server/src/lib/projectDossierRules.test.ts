import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  manualProjectDossierInputSchema,
  canCreateProjectDossier,
  nextProjectNumber,
  normalizeCustomerEmail,
  normalizeCustomerPhone,
} from "./projectDossierRules.ts";

describe("manual project dossier input", () => {
  it("requires a customer name and phone while allowing the other phone intake fields", () => {
    const result = manualProjectDossierInputSchema.safeParse({
      source: "phone",
      customerName: "Ana Pérez",
      customerPhone: "(813) 555-0100",
      projectTitle: "Front gate",
      projectDescription: "Double swing gate",
      status: "contacting",
    });
    assert.equal(result.success, true);
    assert.equal(manualProjectDossierInputSchema.safeParse({
      source: "phone",
      customerName: "",
      customerPhone: "813",
    }).success, false);
  });
});

describe("project dossier numbers", () => {
  it("keeps the PRJ six-digit format and ignores unrelated numbers", () => {
    assert.equal(nextProjectNumber(["PRJ-000009", "PRJ-000120", "ORD-999999"]), "PRJ-000121");
    assert.equal(nextProjectNumber([]), "PRJ-000001");
  });
});

describe("quote-to-project promotion", () => {
  it("creates operational dossiers only after quote acceptance", () => {
    for (const status of ["pending", "chat-lead", "reviewed", "rejected"]) {
      assert.equal(canCreateProjectDossier(status), false, `${status} must remain a lead`);
    }
    assert.equal(canCreateProjectDossier("accepted"), true);
  });
});

describe("customer matching normalization", () => {
  it("normalizes identifiers without changing stored values", () => {
    assert.equal(normalizeCustomerEmail("  USER@Example.COM "), "user@example.com");
    assert.equal(normalizeCustomerPhone("+1 (813) 555-0100"), "18135550100");
    assert.equal(normalizeCustomerEmail(" "), null);
  });
});