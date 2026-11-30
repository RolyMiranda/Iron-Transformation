import { load } from "cheerio";
import { parse } from "csv-parse/sync";
import { fetchAccelaPermitDetail, fetchClearwaterRawReport } from "./radarPublicReports.ts";

export type PublicBusiness = { name: string; license: string | null; phone: string | null; sourceUrl: string };
const clean = (value: string) => value.replace(/\s+/g, " ").trim();
export const looksLikeBusiness = (name: string) => name.length >= 3 && name.length <= 200 && !/@|https?:\/\//i.test(name) && /\b(llc|l\.?l\.?c\.?|inc\.?|corporation|corp\.?|company|builders?|construction|contracting|homes|fencing|fence|ironworks|enterprises|industries)\b/i.test(name)
  && !/\b(owner builder|owner|homeowner|private|individual|not applicable)\b/i.test(name);

/** Duplicate CSV headers are positional: owner, contractor, applicant. Only the contractor block is inspected. */
export function clearwaterBusinessEvidence(csv: string, sourceUrl: string): Map<string, PublicBusiness> {
  const lines = csv.replace(/^\uFEFF/,"").split(/\r?\n/), start = lines.findIndex(l=>l.startsWith("Case_Num,Project_Title,Property_Address,"));
  if (start < 0) throw new Error("Formato oficial de contratistas no reconocido.");
  const records = parse(lines.slice(start).join("\n"), {skip_empty_lines:true}) as string[][];
  const header = records.shift() || [], role = header.indexOf("CONTRACTOR_TYPE");
  if (role < 0 || header[role+1] !== "B1_OWNER_FULL_NAME" || header[role+2] !== "B1_PHONE")
    throw new Error("El reporte no permite separar el contratista del propietario.");
  const found = new Map<string, PublicBusiness>(), ambiguous = new Set<string>();
  for (const row of records) {
    const id = clean(row[0] || ""), name = clean(row[role+1] || "");
    if (!id || !clean(row[role] || "") || !looksLikeBusiness(name)) continue;
    const license = row[role].match(/\b(?:CGC|CBC|CRC|SCC|SCS|CFC|CCC|EC|ER|CG|CB|CR)\s*-?\s*\d{5,10}\b/i)?.[0].replace(/[\s-]/g,"").toUpperCase() || null;
    const phone = clean(row[role+2] || "");
    const item = {name,license,phone:/^\+?[\d().\s-]{10,30}$/.test(phone) ? phone : null,sourceUrl};
    const prior = found.get(id);
    if (prior && prior.name.toLowerCase() !== name.toLowerCase()) ambiguous.add(id);
    else found.set(id,item);
  }
  for (const id of ambiguous) found.delete(id); // Several companies: do not arbitrarily choose one.
  return found;
}
export function accelaBusinessEvidence(html: string, sourceUrl: string): PublicBusiness | null {
  const $ = load(html), matches: PublicBusiness[] = [];
  // The first professional can be HVAC/plumbing, not the general contractor.
  // Each official card separates qualifier+email, legal business, address, and credential.
  $("#tbl_licensedps").children("tbody").children("tr").each((_i,row)=>{
    const card=$(row).children("td").eq(1);
    const lines=card.contents().filter((_j,e)=>e.type==="text").map((_j,e)=>clean($(e).text())).get().filter(Boolean);
    const name=lines[1], license=lines.slice(2).join(" ").match(/\b(?:CGC|CBC|CRC|RGC|RBC|RRC|SCC|SCS)\s*-?\s*\d{5,10}\b/i)?.[0].replace(/[\s-]/g,"").toUpperCase();
    if(name && looksLikeBusiness(name) && license) {
      const phone=clean(card.find(".ACA_PhoneNumberLTR").first().text());
      matches.push({name,license,phone:/^\+?[\d().\s-]{10,30}$/.test(phone)?phone:null,sourceUrl});
    }
  });
  // This must be a dedicated licensed-professional block, never the page body/applicant/owner.
  $('[id*="LicenseInfo"],[id*="LicensedProfessional"],[id*="divLPInfo"],[id*="licensedpro"],[id*="licenseProfessional"]').each((_i,e)=>{
    const section = $(e), text = clean(section.text());
    const business = section.find('[id*="BusinessName"],[id*="BusiName"],[id*="lblBusiness"]').first().text().trim()
      || text.match(/Business Name\s*:\s*(.{2,200}?)(?=\s+(?:License|Address|Phone|City|State)\b|$)/i)?.[1];
    const license = text.match(/\b(?:CGC|CBC|CRC|RGC|RBC|RRC|SCC|SCS)\s*-?\s*\d{5,10}\b/i)?.[0].replace(/[\s-]/g,"").toUpperCase();
    if (business && looksLikeBusiness(business) && license)
      matches.push({name:clean(business),license,phone:null,sourceUrl});
  });
  const general=matches.filter(m=>/^(CGC|CBC|CRC|RGC|RBC|RRC)\d/.test(m.license!));
  const unique = new Map((general.length?general:matches).map(m=>[m.name.toLowerCase(),m]));
  return unique.size === 1 ? [...unique.values()][0] : null;
}
export async function discoverAccelaBusiness(jurisdiction: string, permit: string) {
  if (!["pinellas","polk"].includes(jurisdiction)) return null;
  const agency = jurisdiction === "polk" ? "POLKCO" : "PINELLAS";
  const detail = await fetchAccelaPermitDetail(`https://aca-prod.accela.com/${agency}/Cap/CapHome.aspx?module=Building&TabName=Building`,permit);
  return accelaBusinessEvidence(detail.html,detail.sourceUrl);
}
export async function discoverClearwaterBusinesses(date: Date) {
  const url="https://apps.myclearwater.com/AccelaReports/MYCLEARWATER/Issued_Constuction_Permit_Search.aspx";
  return clearwaterBusinessEvidence(await fetchClearwaterRawReport(url,date,date),url);
}
