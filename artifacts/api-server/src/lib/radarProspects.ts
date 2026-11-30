import { pool } from "@workspace/db";

/** Only public business records. Never join owners, applicants or personal contacts. */
export async function radarProspects() {
  const {rows}=await pool.query(`SELECT c.*,
    COUNT(w.id) FILTER (WHERE w.opportunity_status='eligible' AND w.feedback<>'irrelevant')::int AS active_works,
    COALESCE(ROUND(AVG(w.score) FILTER (WHERE w.opportunity_status='eligible' AND w.feedback<>'irrelevant')),0)::int AS average_score,
    COALESCE(array_agg(DISTINCT w.jurisdiction_id) FILTER (WHERE w.opportunity_status='eligible' AND w.feedback<>'irrelevant'),'{}') AS jurisdiction_ids,
    COALESCE(array_agg(DISTINCT j.name) FILTER (WHERE w.opportunity_status='eligible' AND w.feedback<>'irrelevant'),'{}') AS jurisdictions,
    MAX(w.issued_at) FILTER (WHERE w.opportunity_status='eligible' AND w.feedback<>'irrelevant') AS latest_permit_at,
    COALESCE(m.consent_status,'unknown') AS consent_status,
    (SELECT id FROM marketing_campaigns WHERE id=c.outreach_campaign_id) AS draft_campaign_id
    FROM radar_contractors c
    LEFT JOIN radar_works w ON w.contractor_id=c.id AND w.issued_at>=NOW()-INTERVAL '90 days'
    LEFT JOIN radar_jurisdictions j ON j.id=w.jurisdiction_id
    LEFT JOIN marketing_contacts m ON m.id=c.crm_lead_id
    GROUP BY c.id,m.consent_status
    ORDER BY COUNT(w.id) FILTER (WHERE w.opportunity_status='eligible' AND w.feedback<>'irrelevant') DESC,c.id`);
  return rows;
}

export function radarSummary(works:{opportunity_status:string;feedback:string;automation_status:string;contractor_id:number|null}[],
  contractors:{active_works:number;email:string|null;phone:string|null}[]) {
  const eligible=works.filter(w=>w.opportunity_status==="eligible"&&w.feedback!=="irrelevant");
  const prospects=contractors.filter(c=>c.active_works>0);
  const pending=eligible.filter(w=>w.automation_status==="pending").length;
  const searching=eligible.filter(w=>w.automation_status==="searching").length;
  return {eligible:eligible.length,pending,searching,processed:eligible.length-pending-searching,
    linked:eligible.filter(w=>w.contractor_id!=null).length,
    notFound:eligible.filter(w=>w.automation_status==="not_found").length,
    blocked:eligible.filter(w=>w.automation_status==="blocked").length,
    companies:prospects.length,withEmail:prospects.filter(c=>Boolean(c.email)).length,
    withPhone:prospects.filter(c=>Boolean(c.phone)).length,withBoth:prospects.filter(c=>Boolean(c.email&&c.phone)).length};
}
