import { pool } from "@workspace/db";
import { sendMarketingEmail } from "./emailMarketing";
import { notifyAdmin } from "./adminNotifications";
import { radarSources } from "./constructionRadarSources";
import { logger } from "./logger";

const escape = (text:string) => text.replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]!));
export function radarNewYorkDate(date=new Date()) {
  return new Intl.DateTimeFormat("en-CA",{timeZone:"America/New_York",year:"numeric",month:"2-digit",day:"2-digit"}).format(date);
}
export async function queueRadarFailureAlerts() {
  const {rows:runs}=await pool.query(`SELECT DISTINCT ON ((started_at AT TIME ZONE 'America/New_York')::date)
    id,detail,(started_at AT TIME ZONE 'America/New_York')::date::text AS date
    FROM radar_runs WHERE trigger='nightly' AND status IN ('completed','partial','failed')
    ORDER BY (started_at AT TIME ZONE 'America/New_York')::date DESC,id DESC LIMIT 2`);
  if(runs.length<2) return;
  for(const source of radarSources.filter(s=>s.endpoint)) {
    if(!runs.every(r=>r.detail.includes(`${source.name}:`))) continue;
    const key=`source-failure:${source.id}:${runs[0].date}`;
    await pool.query(`INSERT INTO radar_notices(notice_key,subject,body) VALUES($1,$2,$3) ON CONFLICT DO NOTHING`,
      [key,`Radar de Obras: revisar ${source.name}`,`El conector de ${source.name} falló en las dos últimas noches ejecutadas (${runs[1].date} y ${runs[0].date}). Revisa Fuentes y ajustes en /admin/radar. No se ha sustituido la fuente con datos inventados.`]);
  }
}
export async function queueRadarDailySummary() {
  const date=radarNewYorkDate();
  const {rows:[run]}=await pool.query(`SELECT * FROM radar_runs WHERE trigger='nightly' AND status<>'running'
    AND (started_at AT TIME ZONE 'America/New_York')::date=$1::date ORDER BY id DESC LIMIT 1`,[date]);
  if(!run) return;
  const {rows:sources}=await pool.query("SELECT name,status FROM radar_jurisdictions ORDER BY name");
  const {rows:companies}=await pool.query(`SELECT c.name,COUNT(w.id)::int AS active FROM radar_contractors c
    JOIN radar_works w ON w.contractor_id=c.id WHERE w.feedback<>'irrelevant' AND w.status !~* 'final|closed|complete|expired|cancel'
    GROUP BY c.id ORDER BY COUNT(w.id)*AVG(w.score) DESC LIMIT 10`);
  const body=[`Radar de Obras · ${date}`,`Permisos consultados: ${run.read_count}. Nuevos: ${run.new_count}. Fuentes con error: ${run.error_count}.`,
    "Cobertura:",...sources.map(s=>`${s.name}: ${s.status}`),"Empresas con obras activas:",...companies.map(c=>`${c.name}: ${c.active}`),
    "Consulta /admin/radar para revisar datos, empresas y borradores. Este resumen no envía campañas."].join("\n");
  await pool.query(`INSERT INTO radar_notices(notice_key,subject,body) VALUES($1,$2,$3) ON CONFLICT DO NOTHING`,
    [`daily-summary:${date}`,`Radar de Obras: ${run.new_count} permisos nuevos`,body]);
}
export async function deliverRadarNotices() {
  const client=await pool.connect();
  try {
    const {rows:[lock]}=await client.query("SELECT pg_try_advisory_lock(73294083) AS acquired");
    if(!lock.acquired) return;
    const {rows:notices}=await client.query("SELECT * FROM radar_notices WHERE status<>'sent' AND attempts<3 ORDER BY id LIMIT 10");
    for(const notice of notices) {
      try {
        await client.query("UPDATE radar_notices SET attempts=attempts+1 WHERE id=$1",[notice.id]);
        await notifyAdmin({type:"radar_source_status",title:notice.subject,body:notice.body.slice(0,400),
          href:"/admin/radar",dedupeKey:`radar-notice:${notice.notice_key}`});
        await sendMarketingEmail({to:"sales@irontransformation.com",subject:notice.subject,
          text:notice.body,html:`<pre>${escape(notice.body)}</pre>`,idempotencyKey:`radar-notice:${notice.notice_key}`});
        await client.query("UPDATE radar_notices SET status='sent',sent_at=NOW(),error=NULL WHERE id=$1",[notice.id]);
      } catch {
        await client.query("UPDATE radar_notices SET status='failed',error='No se pudo entregar el aviso interno; revisar configuración de correo.' WHERE id=$1",[notice.id]);
        logger.warn({noticeId:notice.id},"Radar internal notice delivery failed");
      }
    }
  } finally {
    await client.query("SELECT pg_advisory_unlock(73294083)").catch(()=>{});
    client.release();
  }
}
