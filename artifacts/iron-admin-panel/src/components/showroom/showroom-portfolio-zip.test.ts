import assert from "node:assert/strict";
import test from "node:test";
import { parseShowroomPinProposalCsv } from "./showroom-portfolio-zip.ts";

test("parses repeated image rows into one product with all proposed pins", () => {
  const csv = [
    "producto,nombre,categoria_web,pin_principal_id,pines_adicionales_ids,todos_los_pines_ids",
    'MF-01,"Horizon, Modern",Fencing,exterior:exterior-fence,,exterior:exterior-fence',
    "mf-01,Horizon,Fencing,exterior:exterior-fence,fencing:fence-privacy,exterior:exterior-fence | fencing:fence-privacy",
  ].join("\r\n");

  const proposals = parseShowroomPinProposalCsv(csv);

  assert.deepEqual(proposals?.get("MF-01"), {
    category: "Fencing",
    pinIds: ["exterior:exterior-fence", "fencing:fence-privacy"],
  });
});

test("ignores unrelated CSVs and rejects conflicting product categories", () => {
  assert.equal(parseShowroomPinProposalCsv("id,name\nMF-01,Horizon"), null);
  assert.throws(
    () => parseShowroomPinProposalCsv([
      "producto,categoria_web,pin_principal_id",
      "MF-01,Fencing,exterior:exterior-fence",
      "MF-01,Lighting,lighting:entry-lighting",
    ].join("\n")),
    /categorías web distintas/,
  );
});
