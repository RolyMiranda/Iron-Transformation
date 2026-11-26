/**
 * Development-only, explicitly labelled fixture for the single end-to-end pass.
 * Never imported by the API. Run with tsx and `setup` / `cleanup`.
 */
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { randomUUID } from "node:crypto";
import { pool } from "@workspace/db";
import { initWholesaleStripe, getStripeSync, getUncachableStripeClient } from "./wholesaleStripe";
import { saveWholesaleVariant } from "./wholesaleCatalog";
import { defaultWholesaleConfig } from "./wholesaleRules";

const location=resolve(import.meta.dirname,"../../../..","generated-artifacts/wholesale-browser-fixture.json");
const stripe=await getUncachableStripeClient();
if((await stripe.balance.retrieve()).livemode)throw new Error("Fixtures require Stripe test mode");
await initWholesaleStripe();
if(process.argv[2]==="setup") {
  // Recover a previous interrupted fixture setup without touching real catalog entries.
  for (const p of (await stripe.products.list({active:true,limit:100})).data) {
    if(p.name==="TEST ONLY — Workshop fixture" && p.metadata.line==="iron_wholesale" && p.metadata.sku?.startsWith("E2E-")) {
      await stripe.products.update(p.id,{active:false,metadata:{published:"false",line:"iron_wholesale_test_archived"}});
      await (await getStripeSync()).syncSingleEntity(p.id);
    }
  }
  const original=(await pool.query("SELECT config,version FROM shop_wholesale_settings WHERE id=1")).rows[0];
  const sku=`E2E-${randomUUID().slice(0,8)}`;
  const productId=await saveWholesaleVariant({id:"",sku,modelKey:sku,name:"TEST ONLY — Workshop fixture",nameEs:"SOLO PRUEBA — Pieza de prueba",
    description:"Temporary test ornament. Not a commercial offering.",descriptionEs:"Pieza temporal de prueba. No es una oferta comercial.",
    material:"TEST fixture",dimensions:"TEST 1 × 1 in",weightOz:1,minutesPerUnit:10,images:["/images/railing-detail-01.jpg"],active:true,
    technicalSheetId:null,publicDownloadUrl:"",prices:[{id:"",amount:100,packUnits:1,minimumUnits:1},{id:"",amount:800,packUnits:10,minimumUnits:10}]});
  const config={...defaultWholesaleConfig,enabled:true,dailyMinutes:120,workdays:[1,2,3,4,5],finishDays:1,safetyDays:1,
    pickupAddress:"TEST ONLY — No actual pickup",pickupHours:"TEST ONLY — No actual hours",taxBasisPoints:700,taxApproved:true,
    policiesApproved:true,policyEn:"TEST ONLY. No real charge or manufacturing. Refund before fabrication. Not a commercial policy.",
    policyEs:"SOLO PRUEBA. Sin cobros reales ni fabricación. Reembolso antes de fabricar. No es una política comercial.",catalogApproved:true};
  await pool.query("UPDATE shop_wholesale_settings SET config=$1,version=version+1 WHERE id=1",[JSON.stringify(config)]);
  await mkdir(resolve(location,".."),{recursive:true});
  await writeFile(location,JSON.stringify({original,productId,sku,createdAt:new Date().toISOString(),fixtureVersion:original.version+1}));
  console.log(JSON.stringify({sku,productId,testMode:true}));
} else if(process.argv[2]==="cleanup") {
  const fixture=JSON.parse(await readFile(location,"utf8"));
  const all=(await pool.query(`SELECT * FROM shop_wholesale_orders WHERE snapshot->'lines' @> $1::jsonb`,
    [JSON.stringify([{variantId:fixture.productId}])])).rows;
  for(const row of all) {
    if(row.session_id)await stripe.checkout.sessions.expire(row.session_id).catch(()=>{});
    // Retain paid test-order history, clearly labelled. Never remove paid orders or real records.
    if(row.status==="pending")await pool.query("UPDATE shop_wholesale_orders SET status='cancelled' WHERE id=$1",[row.id]);
  }
  const restored=await pool.query("UPDATE shop_wholesale_settings SET config=$1,version=version+1 WHERE id=1 AND version=$2",
    [JSON.stringify(fixture.original.config),fixture.fixtureVersion]);
  if(!restored.rowCount)throw new Error("Config changed during testing; not overwriting owner changes. Disable test sales and review manually.");
  for(const p of (await stripe.prices.list({product:fixture.productId,limit:100})).data)await stripe.prices.update(p.id,{active:false});
  await stripe.products.update(fixture.productId,{active:false,metadata:{published:"false",line:"iron_wholesale_test_archived"}});
  const sync=await getStripeSync();await sync.syncSingleEntity(fixture.productId);
  for(const p of (await stripe.products.list({limit:100})).data) {
    if(p.metadata.line==="iron_wholesale" && (
      (p.name==="TEST ONLY — Workshop fixture" && p.metadata.sku?.startsWith("E2E-")) ||
      (p.name==="TEST ONLY — NOT FOR SALE" && p.metadata.sku?.startsWith("TEST-")))) {
      await stripe.products.update(p.id,{active:false,metadata:{published:"false",line:"iron_wholesale_test_archived"}});
      await sync.syncSingleEntity(p.id);
    }
  }
  for(const p of (await stripe.prices.list({product:fixture.productId,limit:100})).data)await sync.syncSingleEntity(p.id);
  console.log("Test fixture paused; original business settings restored; test-order history retained.");
} else throw new Error("Use setup or cleanup");
await pool.end();
await (await getStripeSync()).postgresClient.pool.end();
