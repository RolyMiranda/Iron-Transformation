import test from "node:test";
import assert from "node:assert/strict";
import { parseCampaignContactImport } from "./campaignContactImport.ts";

test("imports sixty contacts as one batch", () => {
  const result = parseCampaignContactImport("name,email\n" + Array.from({ length: 60 }, (_, index) => `Person ${index},person${index}@example.com`).join("\n"));
  assert.equal(result.length, 60);
  assert.deepEqual(result[0], { name: "Person 0", email: "person0@example.com" });
});
test("handles Spanish CSV headers, BOM, semicolons, quoted names and escaped quotes", () => {
  assert.deepEqual(parseCampaignContactImport('\uFEFFnombre;email;empresa;ciudad\r\n"Smith, ""Alex""";ALEX@example.com;Metal;Bradenton'), [
    { name: 'Smith, "Alex"', email: "alex@example.com", company: "Metal", city: "Bradenton" },
  ]);
});
test("accepts Excel tab-separated data and email-only lists", () => {
  assert.deepEqual(parseCampaignContactImport("Nombre\tCorreo\nAlex\talex@example.com"), [{ name: "Alex", email: "alex@example.com" }]);
  assert.deepEqual(parseCampaignContactImport("a@example.com\nb@example.com"), [{ email: "a@example.com" }, { email: "b@example.com" }]);
});
test("deduplicates normalized emails and rejects invalid rows without partial imports", () => {
  assert.equal(parseCampaignContactImport("A@example.com\na@EXAMPLE.com").length, 1);
  assert.throws(() => parseCampaignContactImport("a@example.com\ninvalid"), /fila 2/);
  assert.throws(() => parseCampaignContactImport('"Alex,a@example.com'), /comillas/);
  assert.throws(() => parseCampaignContactImport("name,email"), /entre 1/);
});
