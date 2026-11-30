import test from "node:test";
import assert from "node:assert/strict";
import { campaignGroupInput, campaignOrganizationInput, dedupeCampaignImport } from "./marketingCampaignOrganizationRules.ts";

test("a campaign can be created with just a meaningful name", () => {
  assert.deepEqual(campaignGroupInput.parse({ name: "  Miércoles  " }), { name: "Miércoles" });
  assert.equal(campaignGroupInput.safeParse({ name: " " }).success, false);
});
test("sixty contacts are accepted as one batch and normalized", () => {
  const result = campaignOrganizationInput.parse({
    contacts: Array.from({ length: 60 }, (_, index) => ({ email: `Person${index}@Example.com` })),
  });
  assert.equal(result.contacts?.length, 60);
  assert.equal(result.contacts?.[0].email, "person0@example.com");
  assert.equal(result.newContactsSubscribed, undefined);
});
test("assignments require valid ids and cannot add and remove the same contact", () => {
  for (const addContactIds of [[0], [-1], [1.5]]) {
    assert.equal(campaignOrganizationInput.safeParse({ addContactIds }).success, false);
  }
  assert.equal(campaignOrganizationInput.safeParse({ addContactIds: [1], removeContactIds: [1] }).success, false);
  assert.equal(campaignOrganizationInput.safeParse({ addContactIds: [1], removeContactIds: [2] }).success, true);
});
test("import validation rejects invalid addresses and excessive batches atomically", () => {
  assert.equal(campaignOrganizationInput.safeParse({ contacts: [{ email: "invalid" }] }).success, false);
  assert.equal(campaignOrganizationInput.safeParse({ contacts: Array.from({ length: 1001 }, () => ({ email: "a@example.com" })) }).success, false);
});
test("duplicate emails are one contact without mutating input", () => {
  const contacts = [{ email: " A@example.com ", name: "A" }, { email: "a@EXAMPLE.com", name: "Updated" }];
  assert.deepEqual(dedupeCampaignImport(contacts), [{ email: "a@example.com", name: "Updated" }]);
  assert.equal(contacts[0].email, " A@example.com ");
});
