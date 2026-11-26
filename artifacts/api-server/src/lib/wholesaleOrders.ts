import { createHash, createHmac, randomUUID } from "node:crypto";
import { pool } from "@workspace/db";
import { CreateWholesaleCheckoutBody } from "@workspace/api-zod";
import type { z } from "zod";
import { wholesaleConfig, wholesaleCatalog } from "./wholesaleCatalog";
import { allocateCapacity, configProblems, priceCart, workshopDate, type WholesaleLine } from "./wholesaleRules";
import { getUncachableStripeClient, wholesaleStripeReady } from "./wholesaleStripe";

export const wholesaleLock = 7429343;
export type WholesaleClient = Pick<typeof pool, "query">;
type WholesaleCheckoutInput = z.infer<typeof CreateWholesaleCheckoutBody>;
export function digest(value: string) { return createHash("sha256").update(value).digest("hex"); }
export function trackingToken(reference: string) {
  if (!process.env.SESSION_SECRET) throw new Error("SESSION_SECRET required");
  return createHmac("sha256", process.env.SESSION_SECRET).update(`wholesale:${reference}`).digest("hex");
}
export type Snapshot = {
  lines: WholesaleLine[]; subtotal: number; tax: number; total: number; minutes: number;
  promisedDate: string; allocations: Record<string, number>; estimateKey: string;
  pickupAddress: string; pickupHours: string; policyEn: string; policyEs: string;
  taxBasisPoints: number; testMode: boolean; buyer?: { name: string; email: string; phone: string };
  requestDigest?: string; siteOrigin?: string;
};
export type ShopRow = {
  id: string; unified_order_id: number; reference: string; session_id: string | null;
  payment_intent_id: string | null; stripe_customer_id: string | null; refund_id: string | null;
  invoice_url: string | null; status: string; snapshot: Snapshot; version: number;
  created_at: Date; expires_at: Date; checkout_expires_at: Date | null; recipient_name: string | null; signature_path: string | null;
  history: { status: string; at: string; actor: string }[];
};
export async function withWholesaleLock<T>(fn: (client: WholesaleClient) => Promise<T>): Promise<T> {
  const c = await pool.connect();
  try { await c.query("BEGIN"); await c.query("SELECT pg_advisory_xact_lock($1)", [wholesaleLock]);
    const result = await fn(c); await c.query("COMMIT"); return result;
  } catch (e) { await c.query("ROLLBACK"); throw e; } finally { c.release(); }
}
export class WholesaleError extends Error {
  constructor(message: string, public status = 400) { super(message); }
}
export async function buildWholesaleEstimate(items: { variantId: string; quantity: number; packUnits: number }[], c: Pick<typeof pool, "query"> = pool): Promise<Snapshot> {
  const {config} = await wholesaleConfig(c);
  const blockers = configProblems(config);
  if (!wholesaleStripeReady || !config.enabled || blockers.length) throw new WholesaleError("Venta de prueba no disponible. " + blockers.join(", "), 503);
  const priced = priceCart(items, await wholesaleCatalog());
  const { rows } = await c.query<{ snapshot: Snapshot; status: string }>(`SELECT snapshot,status FROM shop_wholesale_orders
    WHERE status IN ('pending','queued','manufacturing','ready','refund_pending')`);
  const used: Record<string, number> = {};
  let overdueMinutes = 0;
  const today = workshopDate();
  for (const r of rows) for (const [day, minutes] of Object.entries(r.snapshot.allocations)) {
    if (day <= today && ["queued","manufacturing"].includes(r.status)) overdueMinutes += minutes;
    else used[day] = (used[day] || 0) + minutes;
  }
  // Unfinished overdue work still occupies capacity. Its original promise remains
  // immutable, but new buyers cannot receive a date that ignores the backlog.
  if (overdueMinutes > 0) {
    const carry = allocateCapacity(overdueMinutes, config, used, today);
    for (const [day,minutes] of Object.entries(carry.allocations)) used[day] = (used[day] || 0) + minutes;
  }
  const plan = allocateCapacity(priced.minutes, config, used);
  const tax = priced.lines.reduce((s,l)=>s + Math.round(l.amount * config.taxBasisPoints! / 10000),0);
  const snapshot = { ...priced, ...plan, tax, total: priced.subtotal + tax, taxBasisPoints: config.taxBasisPoints!,
    pickupAddress: config.pickupAddress, pickupHours: config.pickupHours, policyEn: config.policyEn, policyEs: config.policyEs, testMode: true };
  // Capacity allocations aren't part of acceptance; promised calendar date and all commercial terms are.
  return { ...snapshot, estimateKey: digest(JSON.stringify({ ...snapshot, allocations: undefined })) };
}

export async function createWholesaleOrder(input: WholesaleCheckoutInput, origin: string,
  providedStripe?: Awaited<ReturnType<typeof getUncachableStripeClient>>) {
  if (!input.acceptedPolicy || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.email)
    || input.phone.replace(/\D/g,"").length < 7 || !input.name.trim()) throw new WholesaleError("Revisa nombre, correo, teléfono y aceptación de políticas");
  const buyer = { name: input.name.trim(), email: input.email.trim().toLowerCase(), phone: input.phone.trim() };
  const requestDigest = digest(JSON.stringify({ items: input.items, buyer, estimateKey: input.estimateKey }));
  const token = trackingToken(input.reference);
  const row = await withWholesaleLock(async c => {
    const old = await c.query<ShopRow>("SELECT * FROM shop_wholesale_orders WHERE reference=$1", [input.reference]);
    if (old.rows[0]) {
      if (old.rows[0].snapshot.requestDigest !== requestDigest) throw new WholesaleError("Referencia ya utilizada; inicia una compra nueva",409);
      if (old.rows[0].status !== "pending") throw new WholesaleError("El intento ya finalizó; consulta el seguimiento",409);
      return old.rows[0];
    }
    const snapshot = await buildWholesaleEstimate(input.items,c);
    if (snapshot.estimateKey !== input.estimateKey) throw new WholesaleError("El precio o la fecha cambiaron. Revisa de nuevo el resumen antes de pagar.",409);
    const id = randomUUID();
    const orderNumber = `WH-${id.slice(0,8).toUpperCase()}-${id.slice(9,13).toUpperCase()}`;
    const order = await c.query(`INSERT INTO orders(order_number,customer_name,customer_email,customer_phone,
      total,subtotal,tax,balance_due,status,payment_status,order_type,fulfillment_method,items,checkout_reference)
      VALUES($1,$2,$3,$4,$5,$6,$7,$5,'pending-payment','pending','wholesale','pickup',$8,$9) RETURNING id`,
      [orderNumber,buyer.name,buyer.email,buyer.phone,snapshot.total/100,snapshot.subtotal/100,snapshot.tax/100,
        JSON.stringify(snapshot.lines.map(l=>({name:`${l.name} (${l.sku})${l.packUnits>1 ? ` pack ${l.packUnits}` : ""}`,quantity:l.quantity,unitPrice:l.unitAmount/100}))),
        `wholesale:${input.reference}`]);
    const saved = await c.query<ShopRow>(`INSERT INTO shop_wholesale_orders(id,unified_order_id,reference,token_hash,snapshot,expires_at,history)
      VALUES($1,$2,$3,$4,$5,NOW()+INTERVAL '35 minutes',$6) RETURNING *`,
      [id,order.rows[0].id,input.reference,digest(token),JSON.stringify({...snapshot,buyer,requestDigest,siteOrigin:origin}),
        JSON.stringify([{status:"pending",at:new Date().toISOString(),actor:"Checkout"}])]);
    return saved.rows[0];
  });
  const stripe = providedStripe || await getUncachableStripeClient();
  if ((await stripe.balance.retrieve()).livemode) throw new WholesaleError("Solo se permiten pagos de prueba",503);
  let session;
  if (row.session_id) session = await stripe.checkout.sessions.retrieve(row.session_id);
  else {
    // Capacity is committed BEFORE the external call. A timeout cannot leave an
    // unreserved payable session. Retrying the same reference reuses Stripe's idempotency key.
    const rates = await stripe.taxRates.list({ active:true,limit:100 });
    let rate = rates.data.find(t=>t.metadata?.line==="iron_wholesale" && Number(t.metadata?.basisPoints)===row.snapshot.taxBasisPoints);
    if (!rate && row.snapshot.taxBasisPoints > 0) rate = await stripe.taxRates.create({
      display_name:"Sales tax",percentage:row.snapshot.taxBasisPoints/100,inclusive:false,
      metadata:{line:"iron_wholesale",basisPoints:String(row.snapshot.taxBasisPoints)},
    },{idempotencyKey:`wholesale-tax-${row.snapshot.taxBasisPoints}`});
    // A lost response may hide an already-payable session. Recover it before
    // considering a new provider request, including when this attempt is old.
    if(row.checkout_expires_at) {
      const previous=await stripe.checkout.sessions.list({
        created:{gte:Math.floor(new Date(row.created_at).getTime()/1000)-5},limit:100,
      }).autoPagingToArray({limit:10000});
      const recovered=previous.find(s=>s.metadata?.orderId===row.id && s.metadata?.line==="iron_wholesale" && !s.livemode);
      if(recovered)session=await stripe.checkout.sessions.retrieve(recovered.id);
    }
    if(!session) {
      const lease=await withWholesaleLock(async c=>{
        const latest=(await c.query<ShopRow>("SELECT * FROM shop_wholesale_orders WHERE id=$1 FOR UPDATE",[row.id])).rows[0];
        if(latest.status!=="pending")throw new WholesaleError("El intento ya finalizó; consulta el seguimiento",409);
        if(latest.session_id)return {sessionId:latest.session_id,expires:0};
        if(!latest.checkout_expires_at) {
          if(new Date(latest.expires_at).getTime()<=Date.now())
            throw new WholesaleError("El intento es demasiado antiguo; vuelve a calcular antes de pagar",409);
          // Persist immutable provider parameters BEFORE the request. One hour
          // leaves substantial margin above Stripe's 30-minute minimum.
          const expires=Math.floor(Date.now()/1000)+60*60;
          await c.query("UPDATE shop_wholesale_orders SET checkout_expires_at=to_timestamp($1),expires_at=to_timestamp($1) WHERE id=$2",
            [expires,row.id]);
          return {sessionId:null,expires};
        }
        const expires=Math.floor(new Date(latest.checkout_expires_at).getTime()/1000);
        if(expires-Math.floor(Date.now()/1000)<35*60)
          throw new WholesaleError("El pago anterior aún debe verificarse. Consulta el seguimiento; no se creará otra sesión con la misma referencia.",409);
        return {sessionId:null,expires};
      });
      if(lease.sessionId)session=await stripe.checkout.sessions.retrieve(lease.sessionId);
      else session = await stripe.checkout.sessions.create({
      mode:"payment",payment_method_types:["card"],customer_email:buyer.email,
      line_items:row.snapshot.lines.map(l=>({price:l.priceId,quantity:l.quantity,...(rate?{tax_rates:[rate.id]}:{})})),
      success_url:`${row.snapshot.siteOrigin}/wholesale/order/${token}`,cancel_url:`${row.snapshot.siteOrigin}/wholesale/order/${token}`,
      expires_at:lease.expires,
      client_reference_id:row.id,metadata:{line:"iron_wholesale",orderId:row.id},
      payment_intent_data:{metadata:{line:"iron_wholesale",orderId:row.id}},
      invoice_creation:{enabled:true,invoice_data:{metadata:{line:"iron_wholesale",orderId:row.id}}},
    },{idempotencyKey:`wholesale-checkout-${row.id}`});
    }
    await pool.query(`UPDATE shop_wholesale_orders SET session_id=$1,expires_at=to_timestamp($2)
      WHERE id=$3 AND status='pending' AND (session_id IS NULL OR session_id=$1)`,[session.id,session.expires_at,row.id]);
  }
  if (session.status !== "open" || !session.url) throw new WholesaleError("El intento ya no admite pagos. Abre el seguimiento o inicia otra compra.",409);
  const { rows } = await pool.query("SELECT order_number FROM orders WHERE id=$1",[row.unified_order_id]);
  return {url:session.url,token,orderNumber:rows[0].order_number};
}

export async function changeWholesaleState(c: WholesaleClient,row:ShopRow,next:string,actor:string,extras: {recipientName?:string;signaturePath?:string} = {}) {
  const history = [...row.history,{status:next,actor,at:new Date().toISOString()}];
  await c.query(`UPDATE shop_wholesale_orders SET status=$1,history=$2,version=version+1,
    recipient_name=COALESCE($3,recipient_name),signature_path=COALESCE($4,signature_path) WHERE id=$5`,
    [next,JSON.stringify(history),extras.recipientName||null,extras.signaturePath||null,row.id]);
  const paymentStatus = ["queued","manufacturing","ready","collected","refund_pending"].includes(next) ? "paid" : next==="refunded" ? "refunded" : "pending";
  const statuses:Record<string,string> = {pending:"pending-payment",queued:"in-production",manufacturing:"in-production",ready:"ready-for-pickup",collected:"completed",cancelled:"cancelled",refund_pending:"refund-pending",refunded:"cancelled"};
  const status = statuses[next] || next;
  await c.query("UPDATE orders SET status=$1,payment_status=$2,balance_due=$3,pickup_expires_at=NULL,updated_at=NOW() WHERE id=$4 AND order_type='wholesale'",
    [status,paymentStatus,paymentStatus==="pending"?row.snapshot.total/100:0,row.unified_order_id]);
  await c.query("INSERT INTO shop_wholesale_mail(order_id,status) VALUES($1,$2) ON CONFLICT DO NOTHING",[row.id,next]);
}

export async function serializeWholesaleOrder(row:ShopRow,admin=false) {
  const r = await pool.query("SELECT order_number,customer_name,customer_email,customer_phone FROM orders WHERE id=$1",[row.unified_order_id]);
  const o=r.rows[0];
  const publicData={orderNumber:o.order_number,status:row.status,promisedDate:row.snapshot.promisedDate,total:row.snapshot.total,
    lines:row.snapshot.lines,pickupAddress:row.snapshot.pickupAddress,pickupHours:row.snapshot.pickupHours,
    invoiceUrl:row.invoice_url,history:row.history.map(h=>({...h,actor:admin?h.actor:"Iron Transformation"}))};
  if(!admin)return publicData;
  const errors=await pool.query("SELECT last_error FROM shop_wholesale_mail WHERE order_id=$1 AND last_error IS NOT NULL",[row.id]);
  return {...publicData,id:row.id,unifiedOrderId:row.unified_order_id,name:o.customer_name,email:o.customer_email,
    phone:o.customer_phone,createdAt:new Date(row.created_at).toISOString(),recipientName:row.recipient_name,
    signaturePath:row.signature_path?`/api/admin/wholesale/orders/${row.id}/signature`:null,emailErrors:errors.rows.map(x=>x.last_error),version:row.version};
}
