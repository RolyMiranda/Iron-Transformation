import { test } from "node:test";
import assert from "node:assert/strict";
import { createHmac, randomUUID } from "node:crypto";

// Explicit opt-in: creates ONLY labelled Stripe test fixtures and restores state.
// Run with WHOLESALE_INTEGRATION_TEST=1 and an already running local API.
test("wholesale checkout: test provider, concurrency, idempotency, expiry, private tracking and legacy isolation",
  {skip:process.env.WHOLESALE_INTEGRATION_TEST!=="1",timeout:240000},async(t)=>{
  const {pool}=await import("@workspace/db");
  const {getUncachableStripeClient,initWholesaleStripe,getStripeSync}=await import("./wholesaleStripe.ts");
  const {GetWholesaleCatalogResponse,EstimateWholesaleCartResponse,CreateWholesaleCheckoutResponse}=await import("@workspace/api-zod");
  const {defaultWholesaleConfig}=await import("./wholesaleRules.ts");
  const {saveWholesaleVariant}=await import("./wholesaleCatalog.ts");
  const {buildWholesaleEstimate,createWholesaleOrder}=await import("./wholesaleOrders.ts");
  await initWholesaleStripe();
  const stripe=await getUncachableStripeClient();
  assert.equal((await stripe.balance.retrieve()).livemode,false);
  const original=(await pool.query("SELECT config,version FROM shop_wholesale_settings WHERE id=1")).rows[0];
  const sku=`TEST-${randomUUID().slice(0,8)}`;
  const refs=[randomUUID(),randomUUID()];
  let productId:string|undefined;
  const before=(await pool.query("SELECT COUNT(*)::int AS n FROM orders WHERE order_type<>'wholesale'")).rows[0].n;
  const token="legacy:master";const sig=createHmac("sha256",process.env.SESSION_SECRET!).update(token).digest("base64").replace(/=+$/,"");
  const cookie=`admin_session=${encodeURIComponent("s:"+token+"."+sig)}`;
  const origin=`https://${process.env.REPLIT_DEV_DOMAIN}`;
  const call=async(path:string,body?:unknown,auth=false)=>{
    const r=await fetch(`${origin}/api${path}`,{method:body?"POST":"GET",headers:{"Content-Type":"application/json",...(auth?{Cookie:cookie}:{})},
      ...(body?{body:JSON.stringify(body)}:{})});
    return {status:r.status,data:await r.json()};
  };
  try {
    await saveWholesaleVariant({id:"",sku,modelKey:sku,name:"TEST ONLY — NOT FOR SALE",nameEs:"SOLO PRUEBA — NO VENDER",
      description:"Temporary automated fixture",descriptionEs:"Prueba temporal",material:"TEST",dimensions:"TEST",weightOz:1,minutesPerUnit:60,
      active:true,images:["/images/test-only.png"],technicalSheetId:null,publicDownloadUrl:"",
      prices:[{id:"",amount:100,packUnits:1,minimumUnits:1}]});
    const catalog=await call("/wholesale");
    const variant=GetWholesaleCatalogResponse.parse(catalog.data).variants.find(v=>v.sku===sku);
    assert.ok(variant);productId=variant.id;
    const config={...defaultWholesaleConfig,enabled:true,dailyMinutes:60,workdays:[0,1,2,3,4,5,6],pickupAddress:"TEST ONLY",
      pickupHours:"TEST ONLY",taxBasisPoints:0,taxApproved:true,policiesApproved:true,policyEn:"TEST ONLY",policyEs:"SOLO PRUEBA",catalogApproved:true};
    await pool.query("UPDATE shop_wholesale_settings SET config=$1,version=version+1 WHERE id=1",[JSON.stringify(config)]);
    const items=[{variantId:productId,packUnits:1,quantity:1}];
    const estimate=await call("/wholesale/estimate",{items});assert.equal(estimate.status,200);
    const payload=(reference:string)=>({items,estimateKey:EstimateWholesaleCartResponse.parse(estimate.data).estimateKey,reference,acceptedPolicy:true,
      name:"TEST ONLY",email:"wholesale-test@example.invalid",phone:"+12025550100"});
    const results=await Promise.all(refs.map(r=>call("/wholesale/checkout",payload(r))));
    assert.deepEqual(results.map(r=>r.status).sort(),[200,409],"competing reservation requires review of changed promise");
    const successIndex=results.findIndex(r=>r.status===200);const paid=CreateWholesaleCheckoutResponse.parse(results[successIndex].data);
    const duplicate=await call("/wholesale/checkout",payload(refs[successIndex]));
    assert.equal(CreateWholesaleCheckoutResponse.parse(duplicate.data).url,paid.url);
    const row=(await pool.query("SELECT * FROM shop_wholesale_orders WHERE reference=$1",[refs[successIndex]])).rows[0];
    assert.equal(row.status,"pending");
    assert.equal((await call("/wholesale/orders/"+paid.token)).status,200);
    assert.equal((await call("/wholesale/orders/"+row.id)).status,404);
    assert.equal((await call("/admin/wholesale")).status,403);
    const blocked=await call("/admin/wholesale/actions",{action:"transition",orderId:row.id,version:row.version,nextStatus:"manufacturing"},true);
    assert.equal(blocked.status,400);
    const legacy=await fetch(`${origin}/api/orders/${row.unified_order_id}/status`,{method:"PATCH",headers:{"Content-Type":"application/json",Cookie:cookie},body:JSON.stringify({status:"installed"})});
    assert.notEqual(legacy.status,200);
    await stripe.checkout.sessions.expire(row.session_id);
    assert.equal((await call("/admin/wholesale/actions",{action:"reconcile"},true)).status,200);
    assert.equal((await pool.query("SELECT status FROM shop_wholesale_orders WHERE id=$1",[row.id])).rows[0].status,"cancelled");
    assert.equal((await pool.query("SELECT COUNT(*)::int AS n FROM orders WHERE order_type<>'wholesale'")).rows[0].n,before);

    const newPayload=async()=>{
      const reference=randomUUID();refs.push(reference);
      const estimate=await buildWholesaleEstimate(items);
      return {...payload(reference),estimateKey:estimate.estimateKey};
    };
    const actualCreate=stripe.checkout.sessions.create.bind(stripe.checkout.sessions);
    const actualListRates=stripe.taxRates.list.bind(stripe.taxRates);
    await t.test("delayed initial creation uses a fresh Stripe-valid lease and exact provider expiry",async()=>{
      const input=await newPayload();
      stripe.taxRates.list=((...args:Parameters<typeof actualListRates>)=>{
        const response=actualListRates(...args);
        return (async()=>{
          await pool.query(`UPDATE shop_wholesale_orders SET created_at=NOW()-INTERVAL '25 minutes',
            expires_at=NOW()+INTERVAL '10 minutes' WHERE reference=$1`,[input.reference]);
          return response;
        })();
      }) as typeof stripe.taxRates.list;
      try {
        const start=Math.floor(Date.now()/1000);
        await createWholesaleOrder(input,origin,stripe);
        const held=(await pool.query("SELECT * FROM shop_wholesale_orders WHERE reference=$1",[input.reference])).rows[0];
        const session=await stripe.checkout.sessions.retrieve(held.session_id);
        assert.ok(session.expires_at-start>=55*60,"expiry must not inherit the old ten-minute hold");
        assert.equal(new Date(held.expires_at).getTime(),session.expires_at*1000);
      } finally {stripe.taxRates.list=actualListRates;}
    });
    await t.test("network failure before Stripe receives request retries with unchanged expiry",async()=>{
      const input=await newPayload();
      stripe.checkout.sessions.create=(async()=>{throw new Error("TEST simulated transport failure before request");}) as typeof actualCreate;
      try {await assert.rejects(createWholesaleOrder(input,origin,stripe),/simulated transport/);}
      finally {stripe.checkout.sessions.create=actualCreate;}
      const first=(await pool.query("SELECT * FROM shop_wholesale_orders WHERE reference=$1",[input.reference])).rows[0];
      assert.equal(first.session_id,null);assert.ok(first.checkout_expires_at);
      await createWholesaleOrder(input,origin,stripe);
      const retry=(await pool.query("SELECT * FROM shop_wholesale_orders WHERE reference=$1",[input.reference])).rows[0];
      const session=await stripe.checkout.sessions.retrieve(retry.session_id);
      assert.equal(session.expires_at*1000,new Date(first.checkout_expires_at).getTime());
      assert.equal(new Date(retry.expires_at).getTime(),session.expires_at*1000);
    });
    await t.test("lost successful response and delayed retry recover the original payable session",async()=>{
      const input=await newPayload();let externalId="";
      stripe.checkout.sessions.create=(async(...args:Parameters<typeof actualCreate>)=>{
        const session=await actualCreate(...args);externalId=session.id;
        throw new Error("TEST simulated response lost after Stripe success");
      }) as typeof actualCreate;
      try {await assert.rejects(createWholesaleOrder(input,origin,stripe),/response lost/);}
      finally {stripe.checkout.sessions.create=actualCreate;}
      assert.ok(externalId);
      await pool.query(`UPDATE shop_wholesale_orders SET created_at=NOW()-INTERVAL '40 minutes',
        checkout_expires_at=NOW()+INTERVAL '20 minutes',expires_at=NOW()+INTERVAL '20 minutes' WHERE reference=$1`,[input.reference]);
      let extraCreates=0;
      stripe.checkout.sessions.create=(async()=>{extraCreates++;throw new Error("must not create another session");}) as typeof actualCreate;
      try {await createWholesaleOrder(input,origin,stripe);}
      finally {stripe.checkout.sessions.create=actualCreate;}
      const recovered=(await pool.query("SELECT * FROM shop_wholesale_orders WHERE reference=$1",[input.reference])).rows[0];
      assert.equal(extraCreates,0);assert.equal(recovered.session_id,externalId);
      const session=await stripe.checkout.sessions.retrieve(externalId);
      assert.equal(new Date(recovered.expires_at).getTime(),session.expires_at*1000);
    });
    await t.test("old uncertain attempt cannot create another session or prematurely free its hold",async()=>{
      const input=await newPayload();
      stripe.checkout.sessions.create=(async()=>{throw new Error("TEST transport failure");}) as typeof actualCreate;
      try {await assert.rejects(createWholesaleOrder(input,origin,stripe),/transport failure/);}
      finally {stripe.checkout.sessions.create=actualCreate;}
      await pool.query(`UPDATE shop_wholesale_orders SET checkout_expires_at=NOW()+INTERVAL '20 minutes',
        expires_at=NOW()+INTERVAL '20 minutes' WHERE reference=$1`,[input.reference]);
      let extraCreates=0;
      stripe.checkout.sessions.create=(async()=>{extraCreates++;throw new Error("unsafe new session");}) as typeof actualCreate;
      try {await assert.rejects(createWholesaleOrder(input,origin,stripe),/debe verificarse/);}
      finally {stripe.checkout.sessions.create=actualCreate;}
      const held=(await pool.query("SELECT * FROM shop_wholesale_orders WHERE reference=$1",[input.reference])).rows[0];
      assert.equal(extraCreates,0);assert.equal(held.session_id,null);assert.equal(held.status,"pending");
      assert.ok(new Date(held.expires_at).getTime()>Date.now());
    });
  } finally {
    await pool.query("UPDATE shop_wholesale_settings SET config=$1,version=$2 WHERE id=1",[JSON.stringify(original.config),original.version]);
    const fixtures=await pool.query("SELECT id,unified_order_id,session_id FROM shop_wholesale_orders WHERE reference=ANY($1)",[refs]);
    const fixtureIds=new Set(fixtures.rows.map(r=>r.id));
    for(const s of await stripe.checkout.sessions.list({limit:100}).autoPagingToArray({limit:10000}))
      if(s.status==="open" && fixtureIds.has(s.metadata?.orderId))await stripe.checkout.sessions.expire(s.id);
    for(const r of fixtures.rows) {
      if(r.session_id)await stripe.checkout.sessions.expire(r.session_id).catch(()=>{});
      await pool.query("DELETE FROM shop_wholesale_mail WHERE order_id=$1",[r.id]);
      await pool.query("DELETE FROM shop_wholesale_orders WHERE id=$1",[r.id]);
      await pool.query("DELETE FROM orders WHERE id=$1 AND order_type='wholesale'",[r.unified_order_id]);
    }
    if(productId) {
      for(const p of (await stripe.prices.list({product:productId,limit:100})).data)await stripe.prices.update(p.id,{active:false});
      await stripe.products.update(productId,{active:false,metadata:{published:"false",line:"iron_wholesale_test_archived"}});
      await (await getStripeSync()).syncSingleEntity(productId);
    }
    await pool.end();
    await (await getStripeSync()).postgresClient.pool.end();
  }
});
