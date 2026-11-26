import { pool } from "@workspace/db";
import { getUncachableStripeClient, wholesaleStripeReady } from "./wholesaleStripe";
import { changeWholesaleState, trackingToken, withWholesaleLock, type ShopRow, type WholesaleClient } from "./wholesaleOrders";
import { sendMarketingEmail } from "./emailMarketing";
import { logger } from "./logger";
import { assertTransition, assertConfirmedWholesalePayment } from "./wholesaleRules";

async function linkWholesaleCustomer(c:WholesaleClient,row:ShopRow,stripeCustomerId:string|null) {
  const buyer=row.snapshot.buyer!;
  const found=await c.query("SELECT id FROM customers WHERE lower(email)=$1 ORDER BY id LIMIT 1",[buyer.email]);
  let id=found.rows[0]?.id;
  if(!id) {
    const created=await c.query(`INSERT INTO customers(name,email,phone,stripe_customer_id,source,is_lead)
      VALUES($1,$2,$3,$4,'wholesale',false) RETURNING id`,[buyer.name,buyer.email,buyer.phone,stripeCustomerId]);
    id=created.rows[0].id;
  }
  await c.query("UPDATE shop_wholesale_orders SET customer_id=$1,stripe_customer_id=$2 WHERE id=$3",[id,stripeCustomerId,row.id]);
}

export async function requestWholesaleRefund(id:string,version:number,actor:string) {
  await withWholesaleLock(async c=>{
    const {rows}=await c.query<ShopRow>("SELECT * FROM shop_wholesale_orders WHERE id=$1 FOR UPDATE",[id]);const row=rows[0];
    if(!row || row.version!==version)throw new Error("El pedido cambió; recarga antes de cancelar");
    assertTransition(row.status,"refund_pending");
    if(!row.payment_intent_id)throw new Error("No hay pago confirmado para reembolsar");
    // Persist intent BEFORE the network call. Production cannot start after refund was requested.
    await changeWholesaleState(c,row,"refund_pending",actor);
  });
  await reconcileWholesale();
}

let reconciling=false;
export async function reconcileWholesale() {
  if(reconciling||!wholesaleStripeReady)return;reconciling=true;
  try {
    const stripe=await getUncachableStripeClient();
    if((await stripe.balance.retrieve()).livemode)throw new Error("Live Stripe operations are not permitted");
    const {rows}=await pool.query<ShopRow>("SELECT * FROM shop_wholesale_orders WHERE status IN ('pending','refund_pending') ORDER BY created_at LIMIT 100");
    for(const original of rows) {
      try {
        if(original.status==="refund_pending") {
          const refund=await stripe.refunds.create({payment_intent:original.payment_intent_id!,reason:"requested_by_customer"},
            {idempotencyKey:`wholesale-refund-${original.id}`});
          await withWholesaleLock(async c=>{
            const result=await c.query<ShopRow>("SELECT * FROM shop_wholesale_orders WHERE id=$1 FOR UPDATE",[original.id]);const row=result.rows[0];
            if(row.status!=="refund_pending")return;
            await c.query("UPDATE shop_wholesale_orders SET refund_id=$1 WHERE id=$2",[refund.id,row.id]);
            const current=await stripe.refunds.retrieve(refund.id);
            if(current.status==="succeeded")await changeWholesaleState(c,row,"refunded","Stripe · devolución confirmada");
          });
          continue;
        }
        let sessionId=original.session_id;
        if(!sessionId) {
          const recent=await stripe.checkout.sessions.list({created:{gte:Math.floor(new Date(original.created_at).getTime()/1000)-5},limit:100}).autoPagingToArray({limit:10000});
          sessionId=recent.find(s=>s.metadata?.orderId===original.id)?.id||null;
          if(sessionId) {
            const recovered=recent.find(s=>s.id===sessionId)!;
            await pool.query("UPDATE shop_wholesale_orders SET session_id=$1,expires_at=to_timestamp($2) WHERE id=$3 AND session_id IS NULL",
              [sessionId,recovered.expires_at,original.id]);
          }
          else if(recent.length<10000 && new Date(original.expires_at).getTime()<Date.now()) {
            await withWholesaleLock(async c=>{
              const r=await c.query<ShopRow>("SELECT * FROM shop_wholesale_orders WHERE id=$1 FOR UPDATE",[original.id]);
              const latest=r.rows[0];
              // Recheck under the same creation lock: a concurrent request may
              // have claimed a later lease since this worker listed sessions.
              // An uncertain provider call retains capacity through its fixed
              // expiration plus a reconciliation margin.
              const grace=latest.checkout_expires_at?5*60000:0;
              if(latest.status==="pending"&&!latest.session_id && new Date(latest.expires_at).getTime()+grace<Date.now())
                await changeWholesaleState(c,latest,"cancelled","Intento de pago no iniciado");
            });
          }
        }
        if(!sessionId)continue;
        const session=await stripe.checkout.sessions.retrieve(sessionId,{expand:["invoice"]});
        if(session.livemode || session.metadata?.orderId!==original.id || session.metadata?.line!=="iron_wholesale")
          throw new Error("Stripe order identity or mode mismatch");
        if(session.payment_status==="paid" && session.status==="complete") {
          // Only authenticated provider events authorize production. A return URL or manually
          // updated local order never does. Polling also recovers a delayed/missed webhook.
          const events=await stripe.events.list({type:"checkout.session.completed",created:{gte:Math.floor(new Date(original.created_at).getTime()/1000)-5},limit:100}).autoPagingToArray({limit:10000});
          const event=events.find(e=>"id" in e.data.object && e.data.object.id===session.id && !e.livemode);
          if(!event)continue;
          const paymentId=typeof session.payment_intent==="string"?session.payment_intent:session.payment_intent?.id;
          if(!paymentId)throw new Error("Missing confirmed payment");
          const payment=await stripe.paymentIntents.retrieve(paymentId);
          assertConfirmedWholesalePayment({sessionId:session.id,sessionMode:session.livemode,sessionStatus:session.status,
            sessionPayment:session.payment_status,currency:session.currency,total:session.amount_total,
            intentMode:payment.livemode,intentStatus:payment.status,received:payment.amount_received,eventId:event.id,
            eventSessionId:"id" in event.data.object?String(event.data.object.id):"",eventMode:event.livemode},original.snapshot.total);
          await withWholesaleLock(async c=>{
            const r=await c.query<ShopRow>("SELECT * FROM shop_wholesale_orders WHERE id=$1 FOR UPDATE",[original.id]);const row=r.rows[0];
            if(row.status!=="pending")return;
            const invoice=typeof session.invoice==="object"?session.invoice:null;
            await c.query("UPDATE shop_wholesale_orders SET payment_intent_id=$1,invoice_url=$2 WHERE id=$3",
              [paymentId,invoice?.hosted_invoice_url||null,row.id]);
            await c.query("UPDATE orders SET stripe_payment_intent_id=$1 WHERE id=$2 AND order_type='wholesale'",[paymentId,row.unified_order_id]);
            await linkWholesaleCustomer(c,row,typeof session.customer==="string"?session.customer:session.customer?.id||null);
            await changeWholesaleState(c,row,"queued",`Stripe · ${event.type}`);
          });
        } else if(session.status==="expired") {
          await withWholesaleLock(async c=>{
            const r=await c.query<ShopRow>("SELECT * FROM shop_wholesale_orders WHERE id=$1 FOR UPDATE",[original.id]);
            if(r.rows[0].status==="pending")await changeWholesaleState(c,r.rows[0],"cancelled","Stripe · sesión expirada");
          });
        }
      } catch(e) {
        logger.warn({orderId:original.id,err:e},"Wholesale order reconciliation requires retry");
      }
    }
    // Invoice creation can finish after checkout confirmation. Backfill only the
    // missing link without changing fulfillment, the accepted promise or history.
    const missing=await pool.query<ShopRow>(`SELECT * FROM shop_wholesale_orders
      WHERE invoice_url IS NULL AND payment_intent_id IS NOT NULL AND session_id IS NOT NULL
      AND status IN ('queued','manufacturing','ready','collected','refund_pending','refunded') LIMIT 20`);
    for(const row of missing.rows) {
      try {
        const session=await stripe.checkout.sessions.retrieve(row.session_id!,{expand:["invoice"]});
        const invoice=typeof session.invoice==="object"?session.invoice:null;
        if(!session.livemode && session.metadata?.orderId===row.id && invoice?.hosted_invoice_url)
          await pool.query("UPDATE shop_wholesale_orders SET invoice_url=$1 WHERE id=$2 AND invoice_url IS NULL",[invoice.hosted_invoice_url,row.id]);
      } catch(err){logger.warn({orderId:row.id,err},"Wholesale invoice link retry deferred");}
    }
  } finally {reconciling=false;}
}

const labels:Record<string,string>={queued:"Pago de prueba confirmado / Test payment confirmed",manufacturing:"En fabricación / In production",ready:"Listo para recoger / Ready for pickup",collected:"Recogido / Collected",cancelled:"Intento cancelado / Checkout cancelled",refund_pending:"Cancelación solicitada / Cancellation requested",refunded:"Reembolso de prueba confirmado / Test refund confirmed"};
export async function deliverWholesaleMail() {
  // A DB advisory lock spans send+ack so multiple workers cannot send the same message.
  const c=await pool.connect();
  try {
    const lock=await c.query("SELECT pg_try_advisory_lock(7429344) AS acquired");if(!lock.rows[0].acquired)return;
    const {rows}=await c.query(`SELECT m.*,w.snapshot,w.reference,o.order_number FROM shop_wholesale_mail m
      JOIN shop_wholesale_orders w ON w.id=m.order_id JOIN orders o ON o.id=w.unified_order_id
      WHERE m.state='pending' AND m.next_at<=NOW() AND m.attempts<6 ORDER BY m.id LIMIT 10`);
    for(const m of rows) {
      try {
        // Test orders must never contact real buyers. Delivery becomes available only in a
        // separately approved live rollout; outbox remains auditable and retryable meanwhile.
        if(m.snapshot.testMode) {
          await c.query("UPDATE shop_wholesale_mail SET state='test_suppressed',last_error=NULL WHERE id=$1",[m.id]);
          continue;
        }
        const subject=`Iron Transformation ${m.order_number} · ${labels[m.status]||m.status}`;
        if(!m.snapshot.siteOrigin)throw new Error("Missing buyer tracking origin");
        const link=`${m.snapshot.siteOrigin}/wholesale/order/${trackingToken(m.reference)}`;
        const text=`${subject}\n${m.snapshot.promisedDate}\n${m.snapshot.pickupAddress}\n${m.snapshot.pickupHours}\n${link}`;
        await sendMarketingEmail({to:m.snapshot.buyer.email,subject,html:`<p>${escapeHtml(text).replaceAll("\n","<br>")}</p>`,text,
          idempotencyKey:`wholesale-${m.order_id}-${m.status}`});
        await c.query("UPDATE shop_wholesale_mail SET state='sent',last_error=NULL WHERE id=$1",[m.id]);
      } catch {
        await c.query(`UPDATE shop_wholesale_mail SET attempts=attempts+1,last_error='No se pudo enviar el aviso; revisa el correo integrado',
          next_at=NOW()+INTERVAL '10 minutes' WHERE id=$1`,[m.id]);
      }
    }
  } finally {await c.query("SELECT pg_advisory_unlock(7429344)");c.release();}
}
function escapeHtml(text:string){return text.replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]!));}
export function startWholesaleWorker() {
  const run=async()=>{try{await reconcileWholesale();await deliverWholesaleMail();}catch(err){logger.warn({err},"Wholesale worker retry deferred");}};
  void run();setInterval(()=>void run(),30000).unref();
}
