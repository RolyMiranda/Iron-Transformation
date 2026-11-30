import { test } from "node:test";
import assert from "node:assert/strict";
import { allocateCapacity, assertConfirmedWholesalePayment, assertTransition, configProblems, defaultWholesaleConfig, hasDuplicateTechnicalSheetLink, priceCart, variantProblems,
  type WholesaleVariant } from "./wholesaleRules.ts";

const variant:WholesaleVariant={id:"fixture",sku:"TEST-ONLY",modelKey:"fixture",name:"Test only",nameEs:"Solo prueba",
  description:"Test",descriptionEs:"Prueba",material:"Fixture",dimensions:"Fixture",weightOz:1,minutesPerUnit:4,
  images:["/images/test.png"],active:true,technicalSheetId:null,publicDownloadUrl:"",
  prices:[{id:"unit",amount:1000,packUnits:1,minimumUnits:1},{id:"tier",amount:800,packUnits:1,minimumUnits:10},
    {id:"pack",amount:7000,packUnits:10,minimumUnits:10}]};
test("unit tier selected from actual quantity, not client price",()=>{
  assert.equal(priceCart([{variantId:"fixture",quantity:10,packUnits:1}],[variant]).subtotal,8000);
});
test("identical variant unit rows merge before tier calculation",()=>{
  const result=priceCart([{variantId:"fixture",quantity:5,packUnits:1},{variantId:"fixture",quantity:5,packUnits:1}],[variant]);
  assert.equal(result.lines.length,1);assert.equal(result.subtotal,8000);
});
test("packs use pack price without stacking the unit discount",()=>{
  const result=priceCart([{variantId:"fixture",quantity:2,packUnits:10}],[variant]);
  assert.equal(result.subtotal,14000);assert.equal(result.minutes,80);assert.equal(result.lines[0].units,20);
});
test("mixed cart prices and minutes remain attributable per variant",()=>{
  const second={...variant,id:"second",sku:"SECOND"};
  const result=priceCart([{variantId:"fixture",quantity:1,packUnits:10},{variantId:"second",quantity:2,packUnits:1}],[variant,second]);
  assert.equal(result.subtotal,9000);assert.equal(result.minutes,48);assert.equal(result.lines.length,2);
});
test("drafts, missing data, unknown IDs and fractional quantities cannot sell",()=>{
  for(const input of [
    ()=>priceCart([{variantId:"missing",quantity:1,packUnits:1}],[variant]),
    ()=>priceCart([{variantId:"fixture",quantity:1.5,packUnits:1}],[variant]),
    ()=>priceCart([{variantId:"fixture",quantity:1,packUnits:1}],[{...variant,active:false}]),
    ()=>priceCart([{variantId:"fixture",quantity:1,packUnits:1}],[{...variant,minutesPerUnit:0}]),
  ])assert.throws(input);
  assert.ok(variantProblems({...variant,images:[]}).includes("Imágenes"));
});
test("one technical sheet cannot create duplicate wholesale variants",()=>{
  const linked={...variant,technicalSheetId:42};
  assert.equal(hasDuplicateTechnicalSheetLink(linked,[linked]),false);
  assert.equal(hasDuplicateTechnicalSheetLink({...linked,id:"second"},[linked]),true);
  assert.equal(hasDuplicateTechnicalSheetLink(variant,[variant]),false);
});
test("default configuration invents neither capacity nor tax policy",()=>{
  assert.ok(configProblems(defaultWholesaleConfig).length);
  assert.throws(()=>allocateCapacity(10,defaultWholesaleConfig,{}));
});
test("capacity includes existing holds, skips weekends and holidays, adds finish and safety days",()=>{
  const c={...defaultWholesaleConfig,dailyMinutes:60,workdays:[1,2,3,4,5],holidays:["2026-11-27"],finishDays:1,safetyDays:1};
  const result=allocateCapacity(90,c,{"2026-11-30":30},"2026-11-26");
  assert.deepEqual(result.allocations,{"2026-11-30":30,"2026-12-01":60});
  assert.equal(result.promisedDate,"2026-12-03");
});
test("subsequent reservations do not change a previous promise",()=>{
  const c={...defaultWholesaleConfig,dailyMinutes:60,workdays:[1,2,3,4,5]};
  const first=allocateCapacity(60,c,{},"2026-11-26");
  const second=allocateCapacity(60,c,first.allocations,"2026-11-26");
  assert.equal(first.promisedDate,"2026-11-27");assert.equal(second.promisedDate,"2026-11-30");
});
test("pending/failure/browser returns cannot authorize production or collection",()=>{
  for(const next of ["queued","manufacturing","ready","collected","refunded"])assert.throws(()=>assertTransition("pending",next));
  assertTransition("queued","manufacturing");assertTransition("manufacturing","ready");assertTransition("ready","collected");
});
test("refund only before manufacturing and terminal states cannot repeat work",()=>{
  assertTransition("queued","refund_pending");assertTransition("refund_pending","refunded");
  for(const state of ["manufacturing","ready","collected","refunded","cancelled"])assert.throws(()=>assertTransition(state,"refund_pending"));
  assert.throws(()=>assertTransition("collected","collected"));
});
test("confirmed payment requires matching authenticated event, successful intent and exact amount",()=>{
  const confirmed={sessionId:"cs_fixture",sessionMode:false,sessionStatus:"complete",sessionPayment:"paid",currency:"usd",
    total:107,intentMode:false,intentStatus:"succeeded",received:107,eventId:"evt_fixture",eventSessionId:"cs_fixture",eventMode:false};
  assert.doesNotThrow(()=>assertConfirmedWholesalePayment(confirmed,107));
  for(const patch of [
    {sessionPayment:"unpaid"},{sessionStatus:"open"},{intentStatus:"requires_payment_method"},
    {intentStatus:"processing"},{eventId:""},{eventSessionId:"other"},{total:100},{received:100},
    {sessionMode:true},{intentMode:true},{eventMode:true},{currency:"eur"},
  ])assert.throws(()=>assertConfirmedWholesalePayment({...confirmed,...patch},107));
});
