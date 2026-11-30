import { test } from "node:test";
import assert from "node:assert/strict";
import { normalizePermit, ruleClassification, fetchPermits, radarSources } from "./constructionRadarSources.ts";

const now = new Date("2026-11-25T12:00:00Z");
const feature = {
  attributes: {PERMIT_NO:"TEST-123",SITE_ADDR:"100 MAIN ST",SITE_CITY:"Lakeland",APPLIED:Date.parse("2026-11-20"),
    JOBVALUE:100000,TYPE:"Residential",DESCRIPTION:"New single family residence",APPLICANT_NAME:"PRIVATE OWNER",OWNER_EMAIL:"private@example.com"},
  geometry:{x:-81.95,y:28.04},
};
test("only allowlisted permit fields survive normalization", () => {
  const p=normalizePermit("lakeland",feature,now);
  assert.equal(p?.permitNumber,"TEST-123");
  assert.equal(p?.city,"Lakeland");
  assert.equal(p?.value,100000);
  assert.equal(p?.lat,28.04);
  assert.equal(JSON.stringify(p).includes("PRIVATE OWNER"),false);
  assert.equal(JSON.stringify(p).includes("private@example.com"),false);
});
test("future permit dates are rejected, not presented as fresh data", () => {
  assert.equal(normalizePermit("lakeland",{...feature,attributes:{...feature.attributes,APPLIED:Date.parse("2060-01-01")}},now),null);
});
test("missing permit number/address or invalid date are rejected", () => {
  for(const patch of [{PERMIT_NO:""},{SITE_ADDR:""},{APPLIED:null},{APPLIED:"yesterday"},{APPLIED:NaN}])
    assert.equal(normalizePermit("lakeland",{...feature,attributes:{...feature.attributes,...patch}},now),null);
});
test("missing budget stays unknown and does not fail a minimum-value rule", () => {
  const p=normalizePermit("lakeland",{...feature,attributes:{...feature.attributes,JOBVALUE:null}},now)!;
  assert.equal(p.value,null);
  assert.ok(ruleClassification(p,50000).score>0);
});
test("non-Florida coordinates are not fabricated or displayed", () => {
  const p=normalizePermit("lakeland",{...feature,geometry:{x:0,y:0}},now)!;
  assert.equal(p.lat,null);
  assert.equal(p.lng,null);
});
test("excluded work and low-value jobs score zero", () => {
  const p=normalizePermit("lakeland",feature,now)!;
  assert.equal(ruleClassification({...p,type:"Roofing",description:"roof replacement"},50000).score,0);
  assert.equal(ruleClassification({...p,value:4000},50000).score,0);
});
test("Hillsborough currency normalizes without treating empty string as zero", () => {
  const attributes={PERMIT__:"123",ADDRESS:"100 MAIN",Issued:Date.parse("2026-11-20"),VAL_TOTAL:"$1,250,000"};
  assert.equal(normalizePermit("hillsborough",{attributes},now)?.value,1250000);
  assert.equal(normalizePermit("hillsborough",{attributes:{...attributes,VAL_TOTAL:""}},now)?.value,null);
});
test("blocked St. Petersburg is not mislabeled as an active connector or county postal address", () => {
  assert.equal(radarSources.length,7);
  assert.equal(radarSources.find(s=>s.id==="st-petersburg")?.status,"unavailable");
  assert.match(radarSources.find(s=>s.id==="st-petersburg")?.detail || "", /403|bloqueada|autorizado/);
  assert.equal(radarSources.find(s=>s.id==="st-petersburg")?.endpoint,undefined);
});
test("the three new public report connectors use their actual permitting authority", () => {
  for (const id of ["pinellas", "clearwater", "polk"]) assert.ok(radarSources.find(s=>s.id===id)?.connector);
  assert.match(radarSources.find(s=>s.id==="polk")!.endpoint!, /\/POLKCO\//);
  assert.match(radarSources.find(s=>s.id==="pinellas")!.endpoint!, /\/PINELLAS\//);
  assert.match(radarSources.find(s=>s.id==="clearwater")!.endpoint!, /Issued_Constuction_Permit_Search/);
});
test("pagination deduplicates permits and requests only allowlisted fields", async () => {
  const original=globalThis.fetch;
  let calls=0;
  globalThis.fetch=(async(url: string|URL|Request) => {
    const u=new URL(String(url));
    assert.equal(u.searchParams.get("outFields")?.includes("APPLICANT"),false);
    assert.equal(u.searchParams.get("outSR"),"4326");
    calls++;
    return new Response(JSON.stringify({features:[feature],exceededTransferLimit:calls===1}),{status:200});
  }) as typeof fetch;
  try {
    const result=await fetchPermits(radarSources.find(s=>s.id==="lakeland")!,new Date("2026-11-01"));
    assert.equal(result.length,1); assert.equal(calls,2);
  } finally {globalThis.fetch=original;}
});
test("partial paginations fail rather than silently reporting success", async () => {
  const original=globalThis.fetch;
  globalThis.fetch=(async()=>new Response(JSON.stringify({features:[],exceededTransferLimit:true}))) as typeof fetch;
  try {
    await assert.rejects(()=>fetchPermits(radarSources[0],now),/Paginación incompleta/);
  } finally {globalThis.fetch=original;}
});
