export type ProspectCsvRow = {
  id:number;name:string;license:string|null;city:string;email:string|null;phone:string|null;website:string|null;
  active_works:number;average_score:number;source_url:string;contact_source_url:string|null;
  jurisdiction_ids:string[];jurisdictions:string[];consent_status:string;automation_detail:string;
  latest_permit_at:Date|string|null;contact_checked_at:Date|string|null;
};
export type ProspectFilter={jurisdiction?:string;contact?:string;q?:string;ids?:string};
export function filterRadarProspects<T extends ProspectCsvRow>(rows:T[],filter:ProspectFilter):T[] {
  const ids=filter.ids?new Set(filter.ids.split(",").map(Number)):null;
  const search=filter.q?.trim().toLowerCase()||"";
  return rows.filter(c=>{
    if(c.active_works<1 || ids&&!ids.has(c.id))return false;
    if(filter.jurisdiction && filter.jurisdiction!=="all" && !c.jurisdiction_ids.includes(filter.jurisdiction))return false;
    if(filter.contact==="email"&&!c.email || filter.contact==="phone"&&!c.phone
      || filter.contact==="both"&&!(c.email&&c.phone) || filter.contact==="missing"&&(c.email||c.phone))return false;
    return !search || [c.name,c.license,c.city,c.email,c.phone,...c.jurisdictions].join(" ").toLowerCase().includes(search);
  });
}
/** Protect Excel users against formula injection, including phone numbers with +. */
export function prospectCsvCell(value:unknown):string {
  let text=value==null?"":String(value);
  if(/^[\s\u0000-\u001f]*[=+\-@]/.test(text))text="'"+text;
  return `"${text.replaceAll('"','""')}"`;
}
const date=(value:Date|string|null)=>value?new Date(value).toISOString():"";
export function radarProspectCsv(rows:ProspectCsvRow[]):string {
  const headers=["Empresa","Licencia","Ciudad","Jurisdicciones","Correo empresarial","Teléfono empresarial","Sitio web",
    "Obras compatibles (90 días)","Puntaje medio","Permiso más reciente","Fuente de empresa","Fuente de contacto",
    "Contacto consultado","Consentimiento","Observaciones","Antes de enviar"];
  return "\uFEFF"+[headers,...rows.map(c=>[c.name,c.license,c.city,c.jurisdictions.join("; "),c.email,c.phone,c.website,
    c.active_works,c.average_score,date(c.latest_permit_at),c.source_url,c.contact_source_url,date(c.contact_checked_at),
    c.consent_status,c.automation_detail,"Prospecto público: revisar consentimiento, bajas y entregabilidad; no enviado."])]
    .map(row=>row.map(prospectCsvCell).join(",")).join("\r\n")+"\r\n";
}
