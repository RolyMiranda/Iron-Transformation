import { pool } from "@workspace/db";
import { classifyIronOpportunity, IRON_RULE_VERSION } from "./radarOpportunityRules";
import { discoverAccelaBusiness, discoverClearwaterBusinesses, type PublicBusiness } from "./radarBusinessDiscovery";
import { findBusinessContacts } from "./radarContactDiscovery";
import { logger } from "./logger";
import { drainRadarBatches } from "./radarBatchDrain";
async function connectClient(){return pool.connect();}
type PoolClient=Awaited<ReturnType<typeof connectClient>>;

const LOCK=73294083;
let draining=false;
const blockedSources=new Map<string,{until:number;detail:string}>();
export async function radarAutomationIsRunning() {
  return draining || (await pool.query("SELECT EXISTS(SELECT 1 FROM pg_locks WHERE locktype='advisory' AND objid=$1 AND granted) AS running",[LOCK])).rows[0].running as boolean;
}
export async function reclassifyRadarWorks(force=false) {
  const {rows:[settings]}=await pool.query("SELECT minimum_value FROM radar_settings WHERE id=1");
  const {rows}=await pool.query("SELECT id,type,description,status,issued_at,value FROM radar_works WHERE rules_version<>$1 OR $2",[IRON_RULE_VERSION,force]);
  const counts={eligible:0,excluded:0,review:0};
  for(let offset=0;offset<rows.length;offset+=500) {
    const values=rows.slice(offset,offset+500).map(w=>{
      const c=classifyIronOpportunity({...w,issuedAt:new Date(w.issued_at),permitNumber:"",address:"",city:"",lat:null,lng:null},settings?.minimum_value||0);
      counts[c.opportunityStatus]++;
      return {id:w.id,status:c.opportunityStatus,category:c.category,score:c.score,reason:c.reason};
    });
    await pool.query(`UPDATE radar_works w SET
      automation_status=CASE WHEN x.status<>'eligible' THEN 'excluded' WHEN w.opportunity_status<>x.status THEN 'pending' ELSE w.automation_status END,
      automation_detail=CASE WHEN x.status<>'eligible' THEN x.reason WHEN w.opportunity_status<>x.status THEN '' ELSE w.automation_detail END,
      opportunity_status=x.status,category=x.category,score=x.score,reason=x.reason,rules_version=$2,
      classification_method='rules',classification_model=NULL,updated_at=NOW()
      FROM jsonb_to_recordset($1::jsonb) AS x(id int,status text,category text,score int,reason text) WHERE w.id=x.id`,
    [JSON.stringify(values),IRON_RULE_VERSION]);
  }
  return counts;
}
export async function ensureRadarMarketingContact(client:PoolClient,id:number) {
  const {rows:[c]}=await client.query("SELECT * FROM radar_contractors WHERE id=$1 FOR UPDATE",[id]);
  if(!c?.email)throw new Error("La empresa todavía no tiene un correo comercial publicado.");
  const {rows:[contact]}=await client.query(`INSERT INTO marketing_contacts(email,name,company,phone,city,source,source_url,notes,consent_status)
    VALUES($1,$2,$2,$3,$4,'construction_radar',$5,$6,'unknown')
    ON CONFLICT(email) DO UPDATE SET updated_at=marketing_contacts.updated_at RETURNING id`,
  [c.email.trim().toLowerCase(),c.name,c.phone,c.city,c.source_url,
    `Empresa publicada en permiso oficial. Licencia: ${c.license||"no publicada"}. Sin autorización automática de campañas; entregabilidad no verificada.`]);
  await client.query("UPDATE radar_contractors SET crm_lead_id=$2 WHERE id=$1",[id,contact.id]);
  return contact.id as number;
}
export function radarContactDraft(name:string,work:{address:string;permit_number:string;category:string}) {
  const scope=work.category==="new_home"||work.category==="commercial" ? "gates, fencing and exterior railings" : "custom gates, exterior railings and metal structures";
  return {subject:`Ironwork estimate — permit ${work.permit_number}`,
    body:`Hello ${name},\n\nYour company is listed on the public permit ${work.permit_number} for ${work.address}. Iron Transformation fabricates and installs ${scope}.\n\nAre you still accepting proposals for this scope? Who handles subcontractor estimates for this project? We would be happy to review the plans and prepare a quote.\n\nIron Transformation\nPlease let us know if you do not wish to receive further contact.`};
}
const htmlEscape=(s:string)=>s.replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]!));
export async function prepareRadarDraft(client:PoolClient,id:number) {
  // Lock company first: manual CRM/campaign operations use the same row lock.
  const contactId=await ensureRadarMarketingContact(client,id);
  const existing=await client.query("SELECT outreach_campaign_id FROM radar_contractors WHERE id=$1",[id]);
  if(existing.rows[0].outreach_campaign_id) {
    const campaign=await client.query("SELECT id FROM marketing_campaigns WHERE id=$1",[existing.rows[0].outreach_campaign_id]);
    // An explicitly deleted draft is not silently recreated on the next timer tick.
    return campaign.rows[0]?.id as number|undefined || null;
  }
  const {rows:[c]}=await client.query("SELECT name FROM radar_contractors WHERE id=$1",[id]);
  const {rows:[work]}=await client.query(`SELECT address,permit_number,category FROM radar_works
    WHERE contractor_id=$1 AND opportunity_status='eligible' AND feedback<>'irrelevant' ORDER BY score DESC,issued_at DESC LIMIT 1`,[id]);
  if(!work)return null;
  const draft=radarContactDraft(c.name,work);
  const {rows:[campaign]}=await client.query(`INSERT INTO marketing_campaigns(name,subject,html_body,text_body,audience,total_recipients)
    VALUES($1,$2,$3,$4,'selected',1) RETURNING id`,[
    `Radar — ${c.name}`.slice(0,160),draft.subject,draft.body.split("\n\n").map(p=>`<p>${htmlEscape(p).replace(/\n/g,"<br>")}</p>`).join(""),draft.body]);
  await client.query("INSERT INTO marketing_campaign_recipients(campaign_id,contact_id) VALUES($1,$2)",[campaign.id,contactId]);
  await client.query(`INSERT INTO radar_campaign_links(campaign_id,contractor_id,work_ids)
    SELECT $1,$2,jsonb_agg(id) FROM radar_works WHERE contractor_id=$2 AND opportunity_status='eligible' AND feedback<>'irrelevant'`,[campaign.id,id]);
  await client.query("UPDATE radar_contractors SET outreach_campaign_id=$2 WHERE id=$1",[id,campaign.id]);
  return campaign.id as number; // Draft only: never schedules, subscribes, calls or sends.
}
async function saveBusiness(b:PublicBusiness,city:string) {
  const client=await pool.connect();
  try {
    await client.query("BEGIN");
    const {rows:[prior]}=await client.query(`SELECT * FROM radar_contractors WHERE ($1::text IS NOT NULL AND license=$1)
      OR (regexp_replace(lower(name),'[^a-z0-9]','','g')=regexp_replace(lower($2),'[^a-z0-9]','','g')
        AND ($1::text IS NULL OR license IS NULL OR license=$1))
      ORDER BY (license=$1) DESC NULLS LAST,(license IS NOT NULL) DESC,id LIMIT 1 FOR UPDATE`,[b.license,b.name]);
    if(prior && b.license && prior.license===b.license && prior.name.toLowerCase().replace(/\W/g,"")!==b.name.toLowerCase().replace(/\W/g,""))
      throw new Error("La licencia aparece vinculada a otra empresa; requiere revisión.");
    let id=prior?.id;
    if(!id) {
      const {rows:[created]}=await client.query(`INSERT INTO radar_contractors(name,license,phone,city,source_url,status,automation_detail)
        VALUES($1,$2,$3,$4,$5,$6,$7) RETURNING id`,[b.name,b.license,b.phone,city,b.sourceUrl,b.license?"identified":"license_pending",
          b.license?"Empresa identificada en permiso oficial.":"Empresa publicada como contratista; licencia no publicada, pendiente de verificar."]);
      id=created.id;
    } else if(!prior.license && b.license) {
      await client.query("UPDATE radar_contractors SET license=$2,source_url=$3,status='identified' WHERE id=$1",[id,b.license,b.sourceUrl]);
    }
    if(b.phone)await client.query("UPDATE radar_contractors SET phone=COALESCE(NULLIF(phone,''),$2) WHERE id=$1",[id,b.phone]);
    await client.query("COMMIT");return id as number;
  } catch(e){await client.query("ROLLBACK");throw e;}finally{client.release();}
}
export async function runRadarAutomation(force=false,limit=5) {
  const client=await pool.connect();let locked=false;
  try {
    locked=(await client.query("SELECT pg_try_advisory_lock($1) AS locked",[LOCK])).rows[0].locked;
    if(!locked)return {started:false};
    const classified=await reclassifyRadarWorks(force);
    const {rows:queue}=await client.query(`SELECT w.*,c.name AS business_name,c.license,c.phone AS business_phone,c.source_url AS business_source,
      c.email AS business_email,c.website AS business_website FROM radar_works w LEFT JOIN radar_contractors c ON c.id=w.contractor_id
      WHERE w.opportunity_status='eligible' AND w.feedback<>'irrelevant' AND w.issued_at>=NOW()-INTERVAL '90 days'
      AND (w.automation_status<>'draft_ready' OR c.phone IS NULL OR c.email IS NULL)
      AND (w.automation_attempted_at IS NULL OR w.automation_status='pending'
        OR (w.automation_status='searching' AND w.automation_attempted_at<NOW()-INTERVAL '15 minutes')
        OR w.automation_attempted_at<NOW()-INTERVAL '1 day')
      ORDER BY CASE w.jurisdiction_id WHEN 'pinellas' THEN 0 WHEN 'clearwater' THEN 1 WHEN 'polk' THEN 2 ELSE 3 END,
        (w.automation_status='pending') DESC,w.score DESC,w.issued_at DESC,w.id
      LIMIT $1`,[Math.min(20,Math.max(1,limit))]);
    const clearwater=new Map<string,Map<string,PublicBusiness>>();
    let matched=0,drafts=0;
    for(const work of queue) {
      await client.query("UPDATE radar_works SET automation_attempted_at=NOW(),automation_status='searching',automation_detail='Consultando el contratista en la fuente oficial.' WHERE id=$1",[work.id]);
      try {
        let business:PublicBusiness|null=work.contractor_id ? {name:work.business_name,license:work.license,phone:work.business_phone,sourceUrl:work.business_source} : null;
        const blockedSource=blockedSources.get(work.jurisdiction_id);
        if(!business && blockedSource && blockedSource.until>Date.now())throw new Error(blockedSource.detail);
        if(!business && work.jurisdiction_id==="clearwater") {
          const date=new Date(work.issued_at).toISOString().slice(0,10);
          if(!clearwater.has(date))clearwater.set(date,await discoverClearwaterBusinesses(new Date(date)));
          business=clearwater.get(date)!.get(work.permit_number)||null;
        } else if(!business && ["pinellas","polk"].includes(work.jurisdiction_id))
          business=await discoverAccelaBusiness(work.jurisdiction_id,work.permit_number);
        if(!business) {
          await client.query(`UPDATE radar_works SET automation_status='not_found',automation_detail=$2 WHERE id=$1`,
          [work.id,"La fuente pública no identifica inequívocamente una empresa contratista. No se usa el propietario ni se inventan datos."]);
          continue;
        }
        const id=work.contractor_id||await saveBusiness(business,work.city);matched++;
        await client.query("UPDATE radar_works SET contractor_id=$2,automation_status='identified',automation_detail=$3 WHERE id=$1",
          [work.id,id,business.license?"Empresa vinculada desde evidencia oficial.":"Empresa en el permiso; licencia pendiente de verificar."]);
        let detail=business.license?"Licencia publicada; comprueba su vigencia antes de contratar.":"La fuente no publica la licencia; pendiente de verificar.";
        const {rows:[current]}=await client.query("SELECT * FROM radar_contractors WHERE id=$1",[id]);
        const checkedRecently=current.contact_checked_at && Date.now()-new Date(current.contact_checked_at).getTime()<86400000;
        if((!current.email || !current.phone) && !checkedRecently) {
          // Cache failed lookups as well: many permits can belong to the same builder.
          await client.query("UPDATE radar_contractors SET contact_checked_at=NOW() WHERE id=$1",[id]);
          try {
            const contacts=await findBusinessContacts({...business,license:current.license,phone:current.phone},current.website);
            if(contacts) {
              await client.query(`UPDATE radar_contractors SET email=COALESCE(email,$2),phone=COALESCE(phone,$3),
                website=COALESCE(website,$4),contact_source_url=COALESCE(contact_source_url,$5),contact_checked_at=NOW() WHERE id=$1`,
              [id,contacts.email,contacts.phone,contacts.website,contacts.sourceUrl]);
              detail+=contacts.email?" Correo comercial publicado en sitio coincidente; entregabilidad no verificada.":" Sitio coincidente, sin correo comercial verificable.";
              if(contacts.warning)detail+=` ${contacts.warning}`;
            } else detail+=" No se encontró un sitio comercial verificable.";
          } catch(err) {detail+=` Búsqueda de contacto pendiente: ${err instanceof Error?err.message.slice(0,180):"error temporal"}`;}
        } else if(checkedRecently && current.automation_detail) detail=current.automation_detail;
        await client.query("UPDATE radar_contractors SET automation_detail=$2 WHERE id=$1",[id,detail]);
        const {rows:[contractor]}=await client.query("SELECT email FROM radar_contractors WHERE id=$1",[id]);
        let draft:number|null=null;
        if(contractor.email) {
          await client.query("BEGIN");
          try{draft=await prepareRadarDraft(client,id);await client.query("COMMIT");}catch(e){await client.query("ROLLBACK");throw e;}
        }
        if(draft)drafts++;
        await client.query(`UPDATE radar_works SET automation_status=$2,automation_detail=$3 WHERE id=$1`,
          [work.id,draft?"draft_ready":"identified",draft?`Borrador personalizado creado en Marketing por correo. No se envió. ${detail}`:detail]);
      } catch(err) {
        const detail=err instanceof Error?err.message.slice(0,250):"Error de consulta";
        if(!work.contractor_id && /anti.bot|captcha|HTTP\s*(?:403|429)|access denied|too many requests|acceso denegado/i.test(detail))
          blockedSources.set(work.jurisdiction_id,{until:Date.now()+15*60000,detail});
        await client.query("UPDATE radar_works SET automation_status='blocked',automation_detail=$2 WHERE id=$1",[work.id,detail]);
        logger.warn({workId:work.id},"Radar contractor discovery pending");
      }
    }
    return {started:true,classified,checked:queue.length,matched,drafts};
  } finally{if(locked)await client.query("SELECT pg_advisory_unlock($1)",[LOCK]).catch(()=>{});client.release();}
}
let started=false;
export async function drainRadarAutomation(force=false) {
  if(draining)return {started:false};
  draining=true;
  try {
    const checked=await drainRadarBatches(f=>runRadarAutomation(f,20),force);
    return {started:true,checked};
  } finally {draining=false;}
}
export function startRadarAutomationPoller() {
  if(started)return;started=true;
  const tick=()=>void drainRadarAutomation().catch(err=>logger.error({err},"Radar qualification failed"));
  const timer=setInterval(tick,60000);timer.unref();
  const initial=setTimeout(tick,20000);initial.unref();
}
