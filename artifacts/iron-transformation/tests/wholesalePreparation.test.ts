import {test} from "node:test";
import assert from "node:assert/strict";
import {merchantPreparationCsv} from "../src/lib/wholesalePreparation.ts";
const variant={sku:"TEST-1",name:"Test ornament",nameEs:"Ornamento de prueba",description:"Test only",descriptionEs:"Solo prueba",
  material:"Steel",dimensions:"4 in",weightOz:5,images:["/images/test.png"],brand:"Test brand",identifierExists:false,
  prices:[{amount:1299,packUnits:1,minimumUnits:1},{amount:4999,packUnits:5,minimumUnits:5}]};
test("preparation exports real cent-based unit and pack amounts without claiming Google approval or stock",()=>{
  const csv=merchantPreparationCsv([variant]);
  assert.match(csv,/12\.99 USD\/pack/);assert.match(csv,/49\.99 USD\/pack/);
  assert.match(csv,/BORRADOR: no enviado a Google/);
  assert.doesNotMatch(csv,/in_stock|gtin_[0-9]|prod_/);
});
test("preparation CSV escapes quotes, line breaks and spreadsheet formulas",()=>{
  const csv=merchantPreparationCsv([{...variant,name:'  =HYPERLINK("x")',nameEs:"\t+SUM(1)",description:"line 1\nline 2"}]);
  assert.ok(csv.startsWith("\uFEFF"));assert.match(csv,/'  =HYPERLINK\(""x""\)/);
  assert.match(csv,/'\t\+SUM\(1\)/);assert.match(csv,/"line 1\nline 2"/);
});
