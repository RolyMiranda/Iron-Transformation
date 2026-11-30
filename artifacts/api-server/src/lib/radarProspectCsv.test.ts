import {test} from "node:test";
import assert from "node:assert/strict";
import {filterRadarProspects,radarProspectCsv,prospectCsvCell,type ProspectCsvRow} from "./radarProspectCsv.ts";
import {drainRadarBatches} from "./radarBatchDrain.ts";
const company=(changes:Partial<ProspectCsvRow>={}):ProspectCsvRow=>({
  id:1,name:"Example Builder LLC",license:"CGC0000000",city:"Clearwater",email:"office@example.test",
  phone:"+12025550100",website:"https://example.test",active_works:3,average_score:80,
  source_url:"https://permits.example.test/1",contact_source_url:"https://example.test/contact",
  jurisdiction_ids:["pinellas"],jurisdictions:["Pinellas County"],consent_status:"unknown",
  automation_detail:"Public contact, not sent",latest_permit_at:"2026-11-20T00:00:00Z",contact_checked_at:null,...changes,
});
test("campaign list includes only compatible active works, not every saved company",()=>{
  assert.equal(filterRadarProspects([company(),company({id:2,active_works:0})],{}).length,1);
});
test("jurisdiction follows permit evidence, not postal city",()=>{
  const rows=[company({city:"Tampa"}),company({id:2,city:"Clearwater",jurisdiction_ids:["polk"],jurisdictions:["Polk County"]})];
  assert.deepEqual(filterRadarProspects(rows,{jurisdiction:"pinellas"}).map(c=>c.id),[1]);
});
test("contact and company filters match the downloaded selection",()=>{
  const rows=[company(),company({id:2,email:null}),company({id:3,phone:null}),company({id:4,email:null,phone:null})];
  assert.deepEqual(filterRadarProspects(rows,{contact:"both"}).map(c=>c.id),[1]);
  assert.deepEqual(filterRadarProspects(rows,{contact:"email",ids:"2,3"}).map(c=>c.id),[3]);
  assert.deepEqual(filterRadarProspects(rows,{contact:"missing"}).map(c=>c.id),[4]);
  assert.equal(filterRadarProspects(rows,{q:"CGC0000000"}).length,4);
  assert.equal(filterRadarProspects(rows,{q:"does not exist"}).length,0);
});
test("CSV preserves quotes, accents, evidence, phone text and explicit unknown consent",()=>{
  const csv=radarProspectCsv([company({name:'Construcción "A", LLC'})]);
  assert.ok(csv.startsWith("\uFEFF"));
  assert.ok(csv.includes('"Construcción ""A"", LLC"'));
  assert.ok(csv.includes(`"'+12025550100"`));
  assert.ok(csv.includes('"unknown"'));
  assert.ok(csv.includes("https://example.test/contact"));
  assert.ok(csv.includes("no enviado"));
});
test("spreadsheet formulas cannot execute from public business content",()=>{
  for(const value of ["=1+2","+cmd","-2+3","@SUM(A1)","\t=HYPERLINK(\"https://example.test\")"])
    assert.ok(prospectCsvCell(value).startsWith(`"'`));
  assert.equal(prospectCsvCell(null),'""');
});
test("automation drains all pending batches instead of stopping after the first batch",async()=>{
  const calls:boolean[]=[];const counts=[20,20,7,0];let pauses=0;
  const checked=await drainRadarBatches(async force=>{calls.push(force);return {started:true,checked:counts.shift()};},true,async()=>{pauses++;});
  assert.equal(checked,47);assert.deepEqual(calls,[true,false,false,false]);assert.equal(pauses,3);
});
test("automation respects another process's lock and can resume after a temporary failure",async()=>{
  let calls=0;
  assert.equal(await drainRadarBatches(async()=>{calls++;return {started:false};},false,async()=>{}),0);
  assert.equal(calls,1);
  await assert.rejects(drainRadarBatches(async()=>{throw new Error("temporary");},false,async()=>{}),/temporary/);
  const counts=[4,0];
  assert.equal(await drainRadarBatches(async()=>({started:true,checked:counts.shift()}),false,async()=>{}),4);
});
