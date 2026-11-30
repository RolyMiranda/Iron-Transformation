import { Router } from "express";
import { pool } from "@workspace/db";
import {
  GetConstructionRadarResponse, ReviewConstructionRadarWorkBody, AssignConstructionRadarContractorBody,
  UpdateConstructionRadarContractorBody, UpdateConstructionRadarSettingsBody, CreateConstructionRadarCampaignBody,
  ExportRadarContractorsQueryParams, ExportRadarContractorsResponse,
} from "@workspace/api-zod";
import { adminAuth } from "../middleware/adminAuth";
import { radarIsRunning, runConstructionRadar, seedRadarSources } from "../lib/constructionRadar";
import { logger } from "../lib/logger";
import { radarSources } from "../lib/constructionRadarSources";
import { ensureRadarMarketingContact, radarAutomationIsRunning, drainRadarAutomation } from "../lib/radarAutomation";
import { radarProspects, radarSummary } from "../lib/radarProspects";
import { filterRadarProspects, radarProspectCsv } from "../lib/radarProspectCsv";
async function connectRadarClient() { return pool.connect(); }
type PoolClient = Awaited<ReturnType<typeof connectRadarClient>>;

const router = Router();
router.use("/radar", adminAuth);
const validId = (id: unknown) => typeof id === "string" && /^\d+$/.test(id) && Number.isSafeInteger(Number(id)) && Number(id) > 0;
class RadarError extends Error { constructor(message: string, public status = 400) { super(message); } }
async function transaction<T>(work: (client: PoolClient) => Promise<T>) {
  const client = await pool.connect();
  try { await client.query("BEGIN"); const result = await work(client); await client.query("COMMIT"); return result; }
  catch (err) { await client.query("ROLLBACK"); throw err; }
  finally { client.release(); }
}
const iso = (value: Date | string | null) => value ? new Date(value).toISOString() : null;
router.get("/radar/overview", async (_req, res): Promise<void> => {
  await seedRadarSources();
  const [works, contractors, sources, runs, settings, running, automating] = await Promise.all([
    pool.query(`SELECT w.*,j.name AS jurisdiction,c.name AS contractor_name,
      EXISTS(SELECT 1 FROM marketing_campaigns WHERE id=c.outreach_campaign_id) AS draft_exists FROM radar_works w
      JOIN radar_jurisdictions j ON j.id=w.jurisdiction_id LEFT JOIN radar_contractors c ON c.id=w.contractor_id
      WHERE w.issued_at >= NOW()-INTERVAL '90 days' ORDER BY w.issued_at DESC,w.id DESC`),
    radarProspects().then(rows=>({rows})),
    pool.query(`SELECT j.*,COUNT(w.id)::int AS record_count FROM radar_jurisdictions j
      LEFT JOIN radar_works w ON w.jurisdiction_id=j.id AND w.issued_at>=NOW()-INTERVAL '90 days' GROUP BY j.id ORDER BY j.name`),
    pool.query("SELECT * FROM radar_runs ORDER BY id DESC LIMIT 20"),
    pool.query("SELECT * FROM radar_settings WHERE id=1"),
    radarIsRunning(),
    radarAutomationIsRunning(),
  ]);
  const s = settings.rows[0];
  res.json(GetConstructionRadarResponse.parse({
    works: works.rows.map(w => ({
      id:w.id,jurisdictionId:w.jurisdiction_id,jurisdiction:w.jurisdiction,permitNumber:w.permit_number,
      address:w.address,city:w.city,type:w.type,description:w.description,status:w.status,sourceUrl:w.source_url,
      issuedAt:iso(w.issued_at),value:w.value,lat:w.lat,lng:w.lng,score:w.score,reason:w.reason,category:w.category,
      feedback:w.feedback,classificationMethod:w.classification_method,contractorId:w.contractor_id,contractorName:w.contractor_name,
      opportunityStatus:w.opportunity_status,automationStatus:w.automation_status==="draft_ready"&&!w.draft_exists?"identified":w.automation_status,
      automationDetail:w.automation_status==="draft_ready"&&!w.draft_exists?"El borrador anterior ya no está disponible; no se recrea automáticamente.":w.automation_detail,
      automationAttemptedAt:iso(w.automation_attempted_at),
    })),
    contractors: contractors.rows.map(c => ({
      id:c.id,name:c.name,license:c.license,city:c.city,email:c.email,phone:c.phone,website:c.website,status:c.status,
      activeWorks:c.active_works,averageScore:c.average_score,leadValue:c.active_works*c.average_score,
      sourceUrl:c.source_url,emailVerified:c.email_verified,crmLeadId:c.crm_lead_id,
      contactSourceUrl:c.contact_source_url,automationDetail:c.automation_detail,draftCampaignId:c.draft_campaign_id,
      jurisdictionIds:c.jurisdiction_ids,jurisdictions:c.jurisdictions,contactCheckedAt:iso(c.contact_checked_at),
      consentStatus:c.consent_status,latestPermitAt:iso(c.latest_permit_at),
    })),
    sources:sources.rows.map(j => ({id:j.id,name:j.name,sourceUrl:j.source_url,coverage:j.coverage,status:j.status,
      detail:j.detail,failures:j.failures,lastAttemptAt:iso(j.last_attempt_at),lastSuccessAt:iso(j.last_success_at),
      newestPermitAt:iso(j.newest_permit_at),recordCount:j.record_count})),
    runs:runs.rows.map(r => ({id:r.id,status:r.status,startedAt:iso(r.started_at),finishedAt:iso(r.finished_at),
      readCount:r.read_count,newCount:r.new_count,errorCount:r.error_count,detail:r.detail})),
    settings:{minimumValue:s.minimum_value,minimumScore:s.minimum_score,prompt:s.prompt,promptVersion:s.prompt_version,nightlyEnabled:s.nightly_enabled},
    running,automating,automationSummary:radarSummary(works.rows,contractors.rows),
    limitations:[
      `Conectores configurados: ${radarSources.filter(s => s.endpoint).length} de ${radarSources.length}. ${radarSources.some(s => !s.endpoint) ? `Pendiente de conexión automática: ${radarSources.filter(s => !s.endpoint).map(s => s.name).join(", ")}.` : "Todas las jurisdicciones tienen conector."} Consulta el estado de cada fuente: una consulta exitosa no garantiza permisos recientes.`,
      "Ventana de consulta y reconciliación: últimos 90 días. Tampa, Lakeland, Pinellas y Polk usan fecha de solicitud; Clearwater usa emisión y solo valores de construcción mayores que $0.",
      "Los reportes de Pinellas, Polk y Clearwater no incluyen coordenadas: aparecen en el listado, no como pines inventados. El filtro por mapa o área excluye los permisos sin ubicación.",
      "Selección automática: solo exteriores compatibles con Iron y construcciones nuevas. Piscinas, techos, interiores e instalaciones técnicas quedan fuera. Los casos ambiguos se separan para revisión.",
      "Se busca la empresa en el bloque de contratistas del permiso oficial; nunca se asignan propietarios o solicitantes. Fuentes bloqueadas y licencias no publicadas quedan señaladas, sin inventar datos.",
      "Los contactos se buscan en sitios comerciales con identidad comprobable. Publicado no significa entregabilidad verificada ni permiso para campañas.",
      "La automatización prepara borradores personalizados en el correo integrado, sin enviarlos, hacer llamadas ni cambiar consentimiento o bajas. Los seguimientos automáticos de 4/10 días no están activados.",
      "La tarea nocturna funciona mientras el servidor está activo. Existe comando independiente; un despliegue programado externo aún no está configurado.",
    ],
  }));
});
router.get("/radar/contractors/export",async(req,res):Promise<void>=>{
  const filters=ExportRadarContractorsQueryParams.safeParse(req.query);
  if(!filters.success){res.status(400).json({error:"Revisa los filtros de exportación."});return;}
  const rows=filterRadarProspects(await radarProspects(),filters.data);
  const csv=ExportRadarContractorsResponse.parse(radarProspectCsv(rows));
  res.setHeader("Cache-Control","private, no-store");
  res.setHeader("X-Content-Type-Options","nosniff");
  res.attachment("iron-transformation-contratistas.csv").type("text/csv; charset=utf-8").send(csv);
});
router.post("/radar/automation",async(_req,res):Promise<void>=>{
  if(await radarAutomationIsRunning()){res.status(409).json({error:"La selección y búsqueda de empresas ya está en marcha."});return;}
  void drainRadarAutomation(true).catch(err=>logger.error({err},"Manual Radar qualification failed"));
  res.status(202).json({message:"Extracción completa iniciada: Pinellas primero y después las demás fuentes disponibles. Los lotes continúan hasta revisar todas las obras compatibles pendientes. Los contactos no publicados quedan señalados; no se envían mensajes."});
});
router.post("/radar/sync", async (_req, res): Promise<void> => {
  if (await radarIsRunning()) { res.status(409).json({error:"La recolección ya está en ejecución."}); return; }
  void runConstructionRadar().catch(err => logger.error({err}, "Manual Radar sync failed"));
  res.status(202).json({message:"Consulta iniciada. La cobertura y los contadores se actualizarán al terminar cada fuente."});
});
router.patch("/radar/obras/:id/feedback", async (req, res): Promise<void> => {
  const parsed = ReviewConstructionRadarWorkBody.safeParse(req.body);
  if (!validId(req.params.id) || !parsed.success) {res.status(400).json({error:"Revisión inválida."});return;}
  const result = await pool.query("UPDATE radar_works SET feedback=$2 WHERE id=$1 RETURNING id",[req.params.id,parsed.data.feedback]);
  if (!result.rowCount) {res.status(404).json({error:"Obra no encontrada."});return;}
  res.json({message:"Revisión guardada; se conservará en las sincronizaciones."});
});
function validateBusiness(data: {
  name:string; license:string; sourceUrl:string; businessConfirmed:boolean; email?:string; website?:string;
}) {
  if (!data.businessConfirmed) throw new RadarError("Confirma que son datos públicos de una empresa, no de un propietario o empleado.");
  if (!/^[A-Z]{2,5}\d{5,10}$/i.test(data.license.replace(/[\s-]/g,"")))
    throw new RadarError("Introduce el número de licencia comercial completo; compruébalo en DBPR.");
  for (const link of [data.sourceUrl,data.website].filter(Boolean)) {
    try { if (new URL(link!).protocol !== "https:") throw new Error(); } catch {throw new RadarError("Las fuentes y el sitio deben ser enlaces HTTPS válidos.");}
  }
  if (data.email && !/^(info|office|sales|contact|hello|estimates?|quotes?|service|support|admin|billing|estimating|general|scheduling)([._+-][a-z0-9]+)?@([a-z0-9-]+\.)+[a-z]{2,}$/i.test(data.email)) {
    throw new RadarError("Usa un buzón general de la empresa, como info@ u office@; no guardes correos personales.");
  }
  if (data.email && /@(gmail|yahoo|hotmail|outlook|aol)\./i.test(data.email))
    throw new RadarError("Usa un correo del dominio comercial de la empresa, no un buzón personal.");
}
router.put("/radar/obras/:id/contratista", async (req, res): Promise<void> => {
  const parsed = AssignConstructionRadarContractorBody.safeParse(req.body);
  if (!validId(req.params.id) || !parsed.success) {res.status(400).json({error:"Datos de empresa inválidos."});return;}
  try {
    validateBusiness(parsed.data);
    const d = parsed.data;
    const id = await transaction(async client => {
      const work = await client.query("SELECT id FROM radar_works WHERE id=$1 FOR UPDATE",[req.params.id]);
      if (!work.rowCount) throw new RadarError("Obra no encontrada.",404);
      const license = d.license.replace(/[\s-]/g,"").toUpperCase();
      const existing = await client.query("SELECT * FROM radar_contractors WHERE license=$1 FOR UPDATE",[license]);
      let contractor = existing.rows[0];
      if (contractor && contractor.name.toLowerCase().replace(/\W/g,"") !== d.name.toLowerCase().replace(/\W/g,""))
        throw new RadarError("La licencia ya pertenece a otra ficha. Revisa el nombre antes de unir empresas.",409);
      if (!contractor) {
        const created = await client.query(`INSERT INTO radar_contractors(name,license,email,phone,website,city,source_url)
          VALUES($1,$2,$3,$4,$5,$6,$7) RETURNING id`,
          [d.name.trim(),license,d.email?.trim().toLowerCase() || null,d.phone || null,d.website || null,d.city || "",d.sourceUrl]);
        contractor = created.rows[0];
      }
      await client.query(`UPDATE radar_works SET contractor_id=$2,automation_status='identified',
        automation_detail='Empresa vinculada manualmente; contacto comercial por comprobar.',automation_attempted_at=NULL WHERE id=$1`,[req.params.id,contractor.id]);
      return contractor.id;
    });
    res.json({message:"Empresa vinculada a la obra.",id});
  } catch (err) {
    if (err instanceof RadarError) {res.status(err.status).json({error:err.message});return;} throw err;
  }
});
router.patch("/radar/contratistas/:id", async (req, res): Promise<void> => {
  const parsed = UpdateConstructionRadarContractorBody.safeParse(req.body);
  if (!validId(req.params.id) || !parsed.success) {res.status(400).json({error:"Datos inválidos."});return;}
  try {
    validateBusiness(parsed.data);
    const d=parsed.data;
    const result = await pool.query(`UPDATE radar_contractors SET name=$2,license=$3,email=$4,phone=$5,website=$6,city=$7,
      source_url=$8,email_verified=false,verified_at=NOW(),
      crm_lead_id=CASE WHEN email IS DISTINCT FROM $4 THEN NULL ELSE crm_lead_id END
      WHERE id=$1 RETURNING id`,
      [req.params.id,d.name.trim(),d.license.replace(/[\s-]/g,"").toUpperCase(),d.email?.trim().toLowerCase() || null,d.phone || null,d.website || null,d.city || "",d.sourceUrl]);
    if (!result.rowCount) {res.status(404).json({error:"Contratista no encontrado."});return;}
    res.json({message:"Datos comerciales guardados. La existencia del buzón no ha sido verificada."});
  } catch (err) {
    if (err instanceof RadarError) {res.status(err.status).json({error:err.message});return;}
    if ((err as {code?:string}).code === "23505") {res.status(409).json({error:"Esa licencia ya pertenece a otra empresa."});return;}
    throw err;
  }
});
async function transferToCrm(client: PoolClient,id:number) {
  try{return await ensureRadarMarketingContact(client,id);}catch(err){throw new RadarError(err instanceof Error?err.message:"Empresa inválida.");}
}
router.post("/radar/contratistas/:id/crm",async(req,res):Promise<void>=>{
  if (!validId(req.params.id)) {res.status(400).json({error:"Contratista inválido."});return;}
  try {
    const id=await transaction(client=>transferToCrm(client,Number(req.params.id)));
    res.json({id,message:"Contacto enlazado en marketing. Su consentimiento y sus bajas se conservan."});
  } catch(err) {if(err instanceof RadarError){res.status(err.status).json({error:err.message});return;}throw err;}
});
router.patch("/radar/settings",async(req,res):Promise<void>=>{
  const parsed=UpdateConstructionRadarSettingsBody.safeParse(req.body);
  if (!parsed.success) {res.status(400).json({error:"Revisa los límites y el prompt."});return;}
  const d=parsed.data;
  await pool.query(`UPDATE radar_settings SET minimum_value=$1,minimum_score=$2,prompt_version=CASE WHEN prompt<>$3 OR minimum_value<>$1
    THEN prompt_version+1 ELSE prompt_version END,prompt=$3,nightly_enabled=$4 WHERE id=1`,
    [d.minimumValue,d.minimumScore,d.prompt,d.nightlyEnabled]);
  await pool.query("UPDATE radar_works SET rules_version=''");
  res.json({message:"Configuración guardada. Se aplicará en la siguiente recolección."});
});
router.post("/radar/campaigns",async(req,res):Promise<void>=>{
  const parsed=CreateConstructionRadarCampaignBody.safeParse(req.body);
  if (!parsed.success || parsed.data.contractorIds.some(id=>!Number.isSafeInteger(id)||id<=0)) {res.status(400).json({error:"Selecciona empresas y un nombre de campaña."});return;}
  try {
    const campaignId=await transaction(async client=>{
      const ids=[...new Set(parsed.data.contractorIds)].sort((a,b)=>a-b);
      const contacts=[];
      for(const id of ids) contacts.push({contractorId:id,contactId:await transferToCrm(client,id)});
      const {rows:[campaign]}=await client.query(`INSERT INTO marketing_campaigns(name,subject,html_body,text_body,audience,total_recipients)
        VALUES($1,'Custom ironwork for your upcoming projects',$2,$3,'selected',$4) RETURNING id`,
        [parsed.data.name.trim(),"<p>Hello,</p><p>Iron Transformation fabricates custom gates, doors, railings and stairs for Florida construction projects.</p><p>We would welcome the opportunity to review your plans and prepare a quote.</p>",
          "Hello,\nIron Transformation fabricates custom gates, doors, railings and stairs for Florida construction projects. We would welcome the opportunity to review your plans and prepare a quote.",
          new Set(contacts.map(c=>c.contactId)).size]);
      for(const c of contacts){
        await client.query(`INSERT INTO marketing_campaign_recipients(campaign_id,contact_id)
          VALUES($1,$2) ON CONFLICT(campaign_id,contact_id) DO NOTHING`,[campaign.id,c.contactId]);
        await client.query(`INSERT INTO radar_campaign_links(campaign_id,contractor_id,work_ids)
          SELECT $1,$2,COALESCE(jsonb_agg(id),'[]'::jsonb) FROM radar_works WHERE contractor_id=$2`,[campaign.id,c.contractorId]);
      }
      return campaign.id;
    });
    res.status(201).json({id:campaignId,message:"Borrador creado en Marketing por correo. Revisa contenido, permisos y destinatarios antes de enviarlo."});
  } catch(err) {if(err instanceof RadarError){res.status(err.status).json({error:err.message});return;}throw err;}
});
export default router;
