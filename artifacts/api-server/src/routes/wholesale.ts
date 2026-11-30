import { Router, type IRouter } from "express";
import rateLimit from "express-rate-limit";
import { z } from "zod";
import { pool } from "@workspace/db";
import { CreateWholesaleCheckoutBody, CreateWholesaleCheckoutResponse, EstimateWholesaleCartBody,
  EstimateWholesaleCartResponse, GetWholesaleAdminResponse, GetWholesaleCatalogResponse,
  GetWholesaleVariantForTechnicalSheetResponse,
  GetWholesaleTrackingParams, GetWholesaleTrackingResponse, ManageWholesaleBody, ManageWholesaleResponse } from "@workspace/api-zod";
import { fullAdminAuth, getAdminSession } from "../middleware/adminAuth";
import { wholesaleCatalog, wholesaleConfig, saveWholesaleVariant, validateWholesaleConfig } from "../lib/wholesaleCatalog";
import { configProblems, variantProblems, assertTransition } from "../lib/wholesaleRules";
import { wholesaleStripeReady, wholesaleStripeError, wholesaleStripePaused, stripePauseMessage, getUncachableStripeClient } from "../lib/wholesaleStripe";
import { buildWholesaleEstimate, createWholesaleOrder, serializeWholesaleOrder, withWholesaleLock,
  WholesaleError, digest, changeWholesaleState, type ShopRow } from "../lib/wholesaleOrders";
import { reconcileWholesale, requestWholesaleRefund, deliverWholesaleMail } from "../lib/wholesaleWorker";
import { ObjectStorageService, objectStorageClient } from "../lib/objectStorage";
import { requestSocketIpKey } from "../lib/requestIp";

const router:IRouter=Router();
const publicLimit=rateLimit({windowMs:60000,limit:90,standardHeaders:"draft-8",legacyHeaders:false,
  keyGenerator:requestSocketIpKey,validate:{xForwardedForHeader:false}});
const checkoutLimit=rateLimit({windowMs:15*60000,limit:15,standardHeaders:"draft-8",legacyHeaders:false,
  keyGenerator:requestSocketIpKey,validate:{xForwardedForHeader:false}});
router.use("/wholesale",publicLimit,(_req,res,next)=>{res.setHeader("Cache-Control","no-store");res.setHeader("X-Robots-Tag","noindex");next();});
router.get("/wholesale",async(_req,res):Promise<void>=>{
  const {config}=await wholesaleConfig();
  const variants=(await wholesaleCatalog()).filter(v=>v.active);
  const blockers=[...configProblems(config),...(!wholesaleStripeReady?[wholesaleStripePaused?"Compras en línea desactivadas":"Stripe de prueba no disponible"]:[]),
    ...(!variants.length?["No hay modelos aprobados"]:[])];
  res.json(GetWholesaleCatalogResponse.parse({variants,purchasable:config.enabled&&!blockers.length,testMode:true,blockers,
    pickupAddress:config.pickupAddress,pickupHours:config.pickupHours,policyEn:config.policyEn,policyEs:config.policyEs}));
});
router.post("/wholesale/estimate",async(req,res):Promise<void>=>{
  const input=EstimateWholesaleCartBody.safeParse(req.body);
  if(!input.success){res.status(400).json({error:"Carrito inválido"});return;}
  try{res.json(EstimateWholesaleCartResponse.parse(await withWholesaleLock(c=>buildWholesaleEstimate(input.data.items,c))));}
  catch(e){res.status(e instanceof WholesaleError?e.status:400).json({error:e instanceof Error?e.message:"No se pudo estimar"});}
});
router.post("/wholesale/checkout",checkoutLimit,async(req,res):Promise<void>=>{
  const input=CreateWholesaleCheckoutBody.safeParse(req.body);
  if(!input.success){res.status(400).json({error:"Revisa los datos de compra"});return;}
  const origins=[...(process.env.ALLOWED_ORIGINS||"").split(","),...(process.env.REPLIT_DOMAINS||"").split(",").filter(Boolean).map(d=>`https://${d}`),
    ...(process.env.REPLIT_DEV_DOMAIN?[`https://${process.env.REPLIT_DEV_DOMAIN}`]:[])].map(x=>x.trim()).filter(Boolean);
  const requestOrigin=req.get("origin");
  const origin=requestOrigin&&origins.includes(requestOrigin)?requestOrigin:origins[0];
  if(!origin){res.status(503).json({error:"Configura el dominio seguro de pago"});return;}
  try{res.json(CreateWholesaleCheckoutResponse.parse(await createWholesaleOrder(input.data,origin)));}
  catch(e){req.log.warn({err:e},"Wholesale checkout deferred");
    res.status(e instanceof WholesaleError?e.status:400).json({error:e instanceof WholesaleError?e.message:"No se pudo abrir el pago; tu capacidad está reservada temporalmente. Reintenta el mismo intento."});}
});
router.get("/wholesale/orders/:token",async(req,res):Promise<void>=>{
  const input=GetWholesaleTrackingParams.safeParse(req.params);
  if(!input.success||!/^[a-f0-9]{64}$/.test(input.data.token)){res.status(404).json({error:"Pedido no encontrado"});return;}
  const {rows}=await pool.query<ShopRow>("SELECT * FROM shop_wholesale_orders WHERE token_hash=$1",[digest(input.data.token)]);
  if(!rows[0]){res.status(404).json({error:"Pedido no encontrado"});return;}
  res.json(GetWholesaleTrackingResponse.parse(await serializeWholesaleOrder(rows[0])));
});
router.get("/admin/wholesale",fullAdminAuth,async(_req,res):Promise<void>=>{
  const {config,version}=await wholesaleConfig();
  const variants=await wholesaleCatalog();
  const {rows}=await pool.query<ShopRow>("SELECT * FROM shop_wholesale_orders ORDER BY created_at DESC LIMIT 500");
  const orders=await Promise.all(rows.map(r=>serializeWholesaleOrder(r,true)));
  const active=(await pool.query<ShopRow>("SELECT * FROM shop_wholesale_orders WHERE status IN ('queued','manufacturing') ORDER BY created_at")).rows;
  const batches=new Map<string,{sku:string;name:string;units:number;minutes:number;orders:string[]}>();
  for(const o of active) {
    const n=await pool.query("SELECT order_number FROM orders WHERE id=$1",[o.unified_order_id]);
    for(const l of o.snapshot.lines) {
      const batch=batches.get(l.sku)||{sku:l.sku,name:l.name,units:0,minutes:0,orders:[]};
      batch.units+=l.units;batch.minutes+=l.minutes;batch.orders.push(`${n.rows[0].order_number} · ${l.units} piezas`);
      batches.set(l.sku,batch);
    }
  }
  const sheets=await pool.query("SELECT id,internal_code AS code,name FROM ornament_technical_sheets WHERE is_active=true ORDER BY id");
  const blockers=[...configProblems(config),...(!wholesaleStripeReady?[wholesaleStripePaused?stripePauseMessage:"Stripe de prueba no disponible"]:[]),
    ...(!variants.some(v=>v.active)?["No hay modelos aprobados"]:[]),
    ...variants.filter(v=>v.active).flatMap(v=>variantProblems(v).map(p=>`${v.sku}: ${p}`))];
  res.json(GetWholesaleAdminResponse.parse({config,configVersion:version,variants,orders,batches:[...batches.values()],
    blockers,stripeReady:wholesaleStripeReady,stripePaused:wholesaleStripePaused,stripeError:wholesaleStripeError,sheets:sheets.rows}));
});

router.get("/admin/wholesale/technical-sheets/:id",fullAdminAuth,async(req,res):Promise<void>=>{
  const params=z.object({id:z.coerce.number().int().positive()}).safeParse(req.params);
  if(!params.success){res.status(400).json({error:"Ficha técnica inválida"});return;}
  const variant=(await wholesaleCatalog()).find(item=>item.technicalSheetId===params.data.id)??null;
  res.json(GetWholesaleVariantForTechnicalSheetResponse.parse({variant}));
});

router.post("/admin/wholesale/actions",fullAdminAuth,async(req,res):Promise<void>=>{
  const input=ManageWholesaleBody.safeParse(req.body);
  if(!input.success){res.status(400).json({error:"Datos inválidos"});return;}
  const data=input.data;
  const session=await getAdminSession(req);
  const actor=session?.kind==="admin"?`Admin ${session.account.id}`:"Administrador general";
  try {
    if(wholesaleStripePaused&&(data.action==="refund"||data.action==="reconcile"
      ||data.action==="transition"&&data.nextStatus==="cancelled"))throw new WholesaleError(stripePauseMessage,503);
    if(data.action==="save_config") {
      if(!data.config||!Number.isInteger(data.configVersion))throw new WholesaleError("Falta configuración y versión");
      validateWholesaleConfig(data.config);
      await withWholesaleLock(async c=>{
        if(data.config!.enabled) {
          const problems=configProblems(data.config!);
          if(problems.length || !wholesaleStripeReady || !(await wholesaleCatalog()).some(v=>v.active&&!variantProblems(v).length))
            throw new WholesaleError("Completa catálogo, Stripe y requisitos reales antes de habilitar compras de prueba");
        }
        const result=await c.query("UPDATE shop_wholesale_settings SET config=$1,version=version+1 WHERE id=1 AND version=$2 RETURNING id",[JSON.stringify(data.config),data.configVersion]);
        if(!result.rowCount)throw new WholesaleError("La configuración cambió. Recarga antes de guardar.",409);
      });
    } else if(data.action==="save_variant") {
      if(!data.variant)throw new WholesaleError("Falta variante");
      await withWholesaleLock(async()=>{await saveWholesaleVariant(data.variant!);});
    } else if(data.action==="delete_variant") {
      const v=data.variant;
      if(!v?.id.startsWith("draft_")||!Number.isInteger(v.version))throw new WholesaleError("Solo se pueden eliminar borradores con versión válida");
      await withWholesaleLock(async c=>{
        const result=await c.query("DELETE FROM wholesale_catalog_drafts WHERE id=$1 AND version=$2 RETURNING id",[v.id,v.version]);
        if(!result.rowCount)throw new WholesaleError("El borrador cambió; recarga antes de eliminarlo",409);
      });
    } else if(data.action==="reconcile") {
      await reconcileWholesale();await deliverWholesaleMail();
    } else if(data.action==="retry_email") {
      if(!data.orderId)throw new WholesaleError("Falta pedido");
      await pool.query("UPDATE shop_wholesale_mail SET state='pending',attempts=0,next_at=NOW() WHERE order_id=$1 AND state<>'sent'",[data.orderId]);
      await deliverWholesaleMail();
    } else {
      if(!data.orderId||!Number.isInteger(data.version))throw new WholesaleError("Falta pedido o versión");
      if(data.action==="refund")await requestWholesaleRefund(data.orderId,data.version!,actor);
      else if(data.action==="transition") {
        if(!data.nextStatus)throw new WholesaleError("Falta estado");
        const current=await pool.query<ShopRow>("SELECT * FROM shop_wholesale_orders WHERE id=$1",[data.orderId]);
        if(!current.rows[0])throw new WholesaleError("Pedido no encontrado",404);
        if(current.rows[0].version!==data.version)throw new WholesaleError("El pedido cambió; recarga antes de guardar",409);
        if(current.rows[0].status==="queued"&&data.nextStatus==="cancelled") {
          await requestWholesaleRefund(data.orderId,data.version!,actor);
        } else await withWholesaleLock(async c=>{
          const result=await c.query<ShopRow>("SELECT * FROM shop_wholesale_orders WHERE id=$1 FOR UPDATE",[data.orderId]);const row=result.rows[0];
          if(row.version!==data.version)throw new WholesaleError("El pedido cambió; recarga antes de guardar",409);
          assertTransition(row.status,data.nextStatus!);
          let signaturePath:string|undefined;
          if(data.nextStatus==="cancelled") {
            if(!row.session_id)throw new WholesaleError("El pago aún se está abriendo. Espera la reconciliación antes de cancelar.",409);
            const stripe=await getUncachableStripeClient();
            const s=await stripe.checkout.sessions.retrieve(row.session_id);
            if(s.status==="open")await stripe.checkout.sessions.expire(s.id);
            else if(s.status!=="expired")throw new WholesaleError("El pago cambió. Reconcilia antes de cancelar.",409);
          }
          if(data.nextStatus==="collected") {
            if(!data.recipientName?.trim()||!data.signature||data.signature.length<2
              ||new Set(data.signature.map(p=>`${p.x}:${p.y}`)).size<2)throw new WholesaleError("La recogida requiere responsable y firma manuscrita");
            const points=data.signature.map(p=>`${p.x},${p.y}`).join(" ");
            const svg=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 200"><polyline points="${points}" fill="none" stroke="black" stroke-width="2"/></svg>`;
            const service=new ObjectStorageService();const dir=service.getPrivateObjectDir().replace(/\/$/,"");
            const path=`${dir}/private/wholesale/${row.id}/signature.svg`.replace(/^\/+/,"");
            const slash=path.indexOf("/");
            await objectStorageClient.bucket(path.slice(0,slash)).file(path.slice(slash+1)).save(Buffer.from(svg),{resumable:false,metadata:{contentType:"image/svg+xml"}});
            signaturePath=`/objects/private/wholesale/${row.id}/signature.svg`;
          }
          await changeWholesaleState(c,row,data.nextStatus!,actor,{recipientName:data.recipientName,signaturePath});
        });
      } else throw new WholesaleError("Acción no permitida");
    }
    res.json(ManageWholesaleResponse.parse({ok:true,message:"Cambios guardados. Los pagos y reembolsos siguen exclusivamente en modo de prueba."}));
  } catch(e) {
    const message=e instanceof Error?e.message:"No se pudo completar la acción";
    const conflict=/cambió|recarga/i.test(message);
    res.status(e instanceof WholesaleError?e.status:conflict?409:400).json({error:message});
  }
});

router.get("/admin/wholesale/orders/:id/signature",fullAdminAuth,async(req,res):Promise<void>=>{
  const {rows}=await pool.query<ShopRow>("SELECT signature_path FROM shop_wholesale_orders WHERE id=$1",[req.params.id]);
  if(!rows[0]?.signature_path){res.status(404).json({error:"Firma no encontrada"});return;}
  const service=new ObjectStorageService();const file=await service.getObjectEntityFile(rows[0].signature_path);
  const [bytes]=await file.download();
  res.setHeader("Content-Disposition",'attachment; filename="pickup-signature.svg"');
  res.type("image/svg+xml").send(bytes);
});
export default router;
