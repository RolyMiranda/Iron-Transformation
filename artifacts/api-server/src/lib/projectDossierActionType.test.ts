import test from "node:test";
import assert from "node:assert/strict";
import { projectDossierActionTypeSchema } from "./projectDossierRules.ts";

test("project dossier action type accepts supported values and rejects unknown values", () => {
  assert.equal(projectDossierActionTypeSchema.safeParse("site_visit").success, true);
  assert.equal(projectDossierActionTypeSchema.safeParse("phone_call").success, false);
});