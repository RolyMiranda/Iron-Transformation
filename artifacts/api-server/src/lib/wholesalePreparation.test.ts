import {test} from "node:test";
import assert from "node:assert/strict";
import {wholesaleMerchantIssues} from "./wholesaleDrafts.ts";
import {wholesaleStripePaused,getUncachableStripeClient,initWholesaleStripe,wholesaleStripeReady} from "./wholesaleStripe.ts";
import type {WholesaleVariant} from "./wholesaleRules.ts";
const variant:WholesaleVariant={id:"draft_test",modelKey:"TEST",sku:"TEST-1",name:"Test ornament",nameEs:"Ornamento de prueba",
  description:"Test only",descriptionEs:"Solo prueba",material:"Steel",dimensions:"4 in",weightOz:5,minutesPerUnit:0,
  images:["/images/test.png"],active:false,technicalSheetId:null,publicDownloadUrl:"",brand:"Test brand",identifierExists:false,
  prices:[{id:"draftprice_test",amount:1299,packUnits:1,minimumUnits:1},{id:"draftprice_pack",amount:4999,packUnits:5,minimumUnits:5}]};
test("catalog preparation works with handmade identifiers absent and never invents stock or a GTIN",()=>{
  assert.deepEqual(wholesaleMerchantIssues(variant),[]);
  assert.ok(wholesaleMerchantIssues({...variant,brand:"",images:[],prices:[]}).includes("Marca"));
  assert.ok(wholesaleMerchantIssues({...variant,identifierExists:true}).includes("GTIN real o MPN"));
});
test("Stripe pause prevents initialization and any client access before reaching the provider",async()=>{
  assert.equal(wholesaleStripePaused,true,"Run this regression with WHOLESALE_STRIPE_ENABLED=false");
  const original=globalThis.fetch;let requests=0;
  globalThis.fetch=(async()=>{requests++;throw new Error("Provider must never be reached");}) as typeof fetch;
  try {
    await initWholesaleStripe();
    await assert.rejects(getUncachableStripeClient(),/pausado/);
    assert.equal(wholesaleStripeReady,false);assert.equal(requests,0);
  } finally {globalThis.fetch=original;}
});
