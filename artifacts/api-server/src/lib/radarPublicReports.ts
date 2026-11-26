import { load } from "cheerio";
import { parse } from "csv-parse/sync";
import type { Permit } from "./constructionRadarSources";

const DAY = 86400000;
const nextRequestAt = new Map<string, number>();
async function paceReportRequest(origin: string) {
  const at = Math.max(Date.now(), nextRequestAt.get(origin) || 0);
  nextRequestAt.set(origin, at + 3000);
  if (at > Date.now()) await new Promise(resolve => setTimeout(resolve, at - Date.now()));
}
const text = (v: unknown, max = 1000) => typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "";
/** Calendar dates in these US reports are not instants; never use Date's locale parser. */
export function reportDate(value: string): Date | null {
  const match = value.trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s+.*)?$/);
  if (!match) return null;
  const [, m, d, y] = match, date = new Date(Date.UTC(+y, +m - 1, +d));
  return date.getUTCFullYear() === +y && date.getUTCMonth() === +m - 1 && date.getUTCDate() === +d ? date : null;
}
export function normalizeReportPermit(row: Record<string, string>, source: "pinellas" | "polk" | "clearwater", now = new Date()): Permit | null {
  const clearwater = source === "clearwater";
  const permitNumber = text(clearwater ? row.Case_Num : row["Record Number"], 100);
  const address = text(clearwater ? row.Property_Address : row.Address, 300);
  const dateText = clearwater ? (row.textbox6 || "").replace(/^ISSUED DATE:\s*/i, "") : row.Date;
  const issuedAt = reportDate(dateText || "");
  const type = text(clearwater ? `${row.Fee_Type || ""} ${row.Type_of_Permit || ""}` : row["Record Type"], 300);
  // License registrations, searches and incomplete applications are not construction permits.
  if (!permitNumber || !address || !issuedAt || issuedAt.getTime() > now.getTime() + DAY || issuedAt.getUTCFullYear() < 1900
    || /\b(search request|contractor verification|license registration)\b/i.test(type)
    || /TMP-/.test(permitNumber)) return null;
  const rawValue = clearwater ? row.Project_Value?.replace(/[$,]/g, "") : undefined;
  const value = rawValue?.trim() ? Number(rawValue) : NaN;
  const city = clearwater ? "Clearwater" : text(address.match(/,\s*(?:#[^,]+,\s*)?([^,]+?)\s+FL\s+\d{5}/i)?.[1], 100) || (source === "polk" ? "Polk County" : "Pinellas County");
  return {
    permitNumber, address, city, issuedAt, type,
    description: text(clearwater ? row.Project_Description : row.Description),
    status: clearwater ? "Issued" : text(row.Status, 100),
    value: Number.isFinite(value) && value >= 0 ? value : null,
    lat: null, lng: null,
  };
}

/** Session cookies/ASP.NET state only live in memory for this public report request. */
export class PublicReportSession {
  private cookies = new Map<string, string>();
  lastUrl: string | undefined;
  private readonly url: string;
  constructor(url: string) { this.url = url; }
  async request(target = this.url, body?: URLSearchParams, redirects=0): Promise<string> {
    if (new URL(target).origin !== new URL(this.url).origin) throw new Error("El reporte intentó salir del portal oficial.");
    const origin = new URL(this.url).origin;
    await paceReportRequest(origin);
    let r = await fetch(target, {
      method: body ? "POST" : "GET", body, redirect: "manual",
      headers: { Referer: this.url, Origin: new URL(this.url).origin,
        Cookie: [...this.cookies].map(([k, v]) => `${k}=${v}`).join("; "),
        ...(body ? { "Content-Type": "application/x-www-form-urlencoded" } : {}) },
      signal: AbortSignal.timeout(120000),
    });
    // Honor server rate limits; public reports are read-only even when submitted by POST.
    // One delayed retry only. Never change identity, proxies or headers to evade a limit.
    if (r.status === 429) {
      const retry = r.headers.get("Retry-After"), seconds = retry && /^\d+$/.test(retry) ? Number(retry)
        : retry ? (Date.parse(retry) - Date.now()) / 1000 : 90;
      const wait = Number.isFinite(seconds) ? Math.max(90, seconds) : 90;
      await r.body?.cancel();
      nextRequestAt.set(origin, Date.now() + wait * 1000);
      if (wait > 180) throw new Error(`Portal limitado: reintentar después de ${Math.ceil(wait)} segundos.`);
      await paceReportRequest(origin);
      r = await fetch(target, {
        method: body ? "POST" : "GET", body, redirect: "manual",
        headers: { Referer: this.url, Origin: origin,
          Cookie: [...this.cookies].map(([k, v]) => `${k}=${v}`).join("; "),
          ...(body ? { "Content-Type": "application/x-www-form-urlencoded" } : {}) },
        signal: AbortSignal.timeout(120000),
      });
    }
    for (const cookie of r.headers.getSetCookie()) {
      const [name, ...value] = cookie.split(";")[0].split("=");
      if (this.cookies.size < 100) this.cookies.set(name, value.join("="));
    }
    if([301,302,303,307,308].includes(r.status)) {
      const location=r.headers.get("Location");
      await r.body?.cancel();
      if(!location || redirects>=3)throw new Error("Redirección inesperada del portal oficial.");
      const next=new URL(location,target);
      if(next.origin!==new URL(this.url).origin)throw new Error("El reporte intentó salir del portal oficial.");
      return this.request(next.href,[307,308].includes(r.status)?body:undefined,redirects+1);
    }
    if (!r.ok) throw new Error(`Reporte oficial HTTP ${r.status}`);
    this.lastUrl=target;
    const reader = r.body?.getReader();
    if (!reader) throw new Error("Reporte vacío.");
    const chunks: Uint8Array[] = [];
    let size = 0;
    try {
      for (;;) {
        const chunk = await reader.read();
        if (chunk.done) break;
        size += chunk.value.byteLength;
        if (size > 20 * 1024 * 1024) throw new Error("El reporte supera el límite seguro de descarga.");
        chunks.push(chunk.value);
      }
    } finally { await reader.cancel().catch(() => {}); }
    const result = Buffer.concat(chunks).toString("utf8");
    if (/Please enable JavaScript to view the page content|What code is in the image\?|g-recaptcha|h-captcha/i.test(result))
      throw new Error("El portal requiere verificación anti-bot; no se intenta eludirla.");
    return result;
  }
}
export function reportForm(html: string) {
  const $ = load(html), form = new URLSearchParams();
  $("input[name]").each((_i, e) => {
    const el = $(e), type = el.attr("type") || "text";
    if (!["submit", "image", "button", "checkbox", "radio"].includes(type) || el.attr("checked") !== undefined)
      form.append(el.attr("name")!, String(el.val() || ""));
  });
  $("select[name]").each((_i, e) => form.set($(e).attr("name")!, String($(e).val() || "")));
  return form;
}
const usDate = (d: Date) => `${d.getUTCMonth() + 1}/${d.getUTCDate()}/${d.getUTCFullYear()}`;
/** Opens only the exact matching public permit. Never treats a search applicant as a contractor. */
export async function fetchAccelaPermitDetail(url: string, permitNumber: string) {
  const session = new PublicReportSession(url), form = reportForm(await session.request());
  const prefix = "ctl00$PlaceHolderMain$generalSearchForm$";
  if (!form.has(prefix + "txtGSPermitNumber")) throw new Error("El portal no ofrece búsqueda pública por número de permiso.");
  form.set(prefix + "txtGSPermitNumber", permitNumber);
  form.set(prefix + "txtGSStartDate", ""); form.set(prefix + "txtGSEndDate", "");
  form.set("__EVENTTARGET", "ctl00$PlaceHolderMain$btnNewSearch"); form.set("__EVENTARGUMENT", "");
  const html = await session.request(url, form), $ = load(html);
  // Accela redirects directly to details when an exact search has only one record.
  if(session.lastUrl && /\/CapDetail\.aspx/i.test(new URL(session.lastUrl).pathname)
    && new RegExp(`\\b${permitNumber.replace(/[.*+?^${}()|[\]\\]/g,"\\$&")}\\b`,"i").test($("body").text()))
    return {html,sourceUrl:session.lastUrl};
  const href = $("a[href]").filter((_i, e) => $(e).text().trim().toUpperCase() === permitNumber.toUpperCase())
    .map((_i, e) => $(e).attr("href")).get().find(h => /CapDetail\.aspx/i.test(h));
  if (!href) throw new Error("El buscador no entregó un enlace al permiso exacto; no se asigna otra obra.");
  const sourceUrl = new URL(href, url).href;
  return {html: await session.request(sourceUrl), sourceUrl};
}
export function parseAccelaExport(csv: string): Record<string, string>[] {
  const records = parse(csv, { bom: true, columns: true, skip_empty_lines: true }) as Record<string, string>[];
  if (records.length && !["Record Number", "Record Type", "Address", "Date"].every(k => k in records[0]))
    throw new Error("Cambió el formato del CSV oficial de permisos.");
  if (!records.length && !/Record Number/.test(csv)) throw new Error("No se recibió el CSV oficial de permisos.");
  return records;
}
async function accelaWindow(url: string, from: Date, to: Date): Promise<Record<string, string>[]> {
  const session = new PublicReportSession(url);
  const form = reportForm(await session.request());
  const prefix = "ctl00$PlaceHolderMain$generalSearchForm$";
  if (!form.has(prefix + "txtGSStartDate") || !form.has("__VIEWSTATE"))
    throw new Error("El portal no mostró el buscador público esperado.");
  form.set(prefix + "txtGSStartDate", usDate(from));
  form.set(prefix + "txtGSEndDate", usDate(to));
  form.set("__EVENTTARGET", "ctl00$PlaceHolderMain$btnNewSearch");
  form.set("__EVENTARGUMENT", "");
  const html = await session.request(url, form), $ = load(html);
  const table = $('table[id$="_dgvPermitList_gdvPermitList"]');
  if (!table.length) {
    if (/No records found|No results found|Your search returned no results/i.test($("body").text())) return [];
    throw new Error("La búsqueda oficial falló o cambió de formato; no se confirma una lista vacía.");
  }
  const href = table.find('a[href*="4btnExport"]').first().attr("href");
  const target = href?.match(/__doPostBack\('([^']+)'/)?.[1];
  if (!target) throw new Error("La fuente no permite exportar la consulta completa.");
  const exportForm = reportForm(html);
  exportForm.set("__EVENTTARGET", target); exportForm.set("__EVENTARGUMENT", "");
  await session.request(url, exportForm);
  // Published in the portal's ACCELAGRIDVIEW_JS.js ExportCSV handler.
  const csvUrl = new URL("../Export2CSV.ashx", url).href;
  const records = parseAccelaExport(await session.request(csvUrl));
  for (const row of records) {
    const date = reportDate(row.Date || "");
    if (!date || date < from || date > to) throw new Error("La exportación no respetó el rango de fechas solicitado.");
  }
  // Do not trust a potentially capped export. Split ranges until comfortably below common 1000-row caps.
  if (records.length >= 500) {
    if (from.getTime() === to.getTime()) throw new Error("La exportación diaria puede estar truncada; se requiere revisar el límite del portal.");
    const mid = new Date(Math.floor((from.getTime() + to.getTime()) / 2 / DAY) * DAY);
    return [...await accelaWindow(url, from, mid), ...await accelaWindow(url, new Date(mid.getTime() + DAY), to)];
  }
  return records;
}
export async function fetchAccelaReports(source: "pinellas" | "polk", url: string, since: Date): Promise<Permit[]> {
  const today = new Date(new Date().toISOString().slice(0, 10));
  const start = new Date(since.toISOString().slice(0, 10)), permits = new Map<string, Permit>();
  for (let d = start; d <= today; d = new Date(d.getTime() + 7 * DAY)) {
    const end = new Date(Math.min(today.getTime(), d.getTime() + 6 * DAY));
    for (const row of await accelaWindow(url, d, end)) {
      const p = normalizeReportPermit(row, source);
      if (p) permits.set(p.permitNumber, p);
    }
    await new Promise(resolve => setTimeout(resolve, 750));
  }
  return [...permits.values()];
}
export function parseClearwaterExport(csv: string): Record<string, string>[] {
  // SSRS prepends a summary block, then emits duplicate owner/contractor headers.
  // Skip to the documented permit columns and immediately discard all identity columns.
  const lines = csv.replace(/^\uFEFF/, "").split(/\r?\n/);
  const index = lines.findIndex(line => line.startsWith("Case_Num,Project_Title,Property_Address,"));
  if (index < 0) throw new Error("Cambió el formato del reporte oficial de Clearwater.");
  const columns = ["Case_Num", "Property_Address", "Fee_Type", "Type_of_Permit", "Project_Value", "textbox6", "Project_Description"];
  return parse(lines.slice(index).join("\n"), { columns: true, skip_empty_lines: true }) // Duplicate private columns are never returned.
    .map((row: Record<string, string>) => Object.fromEntries(columns.map(k => [k, row[k] || ""])));
}
export async function fetchClearwaterRawReport(url: string, since: Date, until: Date): Promise<string> {
  const session = new PublicReportSession(url), initial = await session.request();
  const form = reportForm(initial);
  if (!form.has("ReportViewer1$ctl08$ctl03$txtValue")) throw new Error("No se encontraron parámetros del reporte de Clearwater.");
  form.set("ReportViewer1$ctl08$ctl03$txtValue", usDate(since));
  form.set("ReportViewer1$ctl08$ctl05$txtValue", usDate(until));
  form.set("ReportViewer1$ctl08$ctl07$txtValue", "0");
  form.set("ReportViewer1$ctl08$ctl00", "View Report");
  form.set("__EVENTTARGET", ""); form.set("__EVENTARGUMENT", "");
  const html = await session.request(url, form);
  const match = html.match(/"ExportUrlBase":("(?:\\.|[^"\\])*")/);
  if (!match) throw new Error("El reporte oficial no entregó un enlace de exportación.");
  const exportUrl = new URL(JSON.parse(match[1]) + "CSV", url);
  if (!exportUrl.pathname.endsWith("/Reserved.ReportViewerWebControl.axd") || exportUrl.searchParams.get("OpType") !== "Export")
    throw new Error("Enlace de reporte inesperado.");
  return session.request(exportUrl.href);
}
export async function fetchClearwaterWindow(url: string, since: Date, until: Date): Promise<Permit[]> {
  const rows = parseClearwaterExport(await fetchClearwaterRawReport(url, since, until));
  const permits = new Map<string, Permit>(), earliest = new Date(since.toISOString().slice(0, 10));
  for (const row of rows) {
    const permit = normalizeReportPermit(row, "clearwater");
    if (permit) {
      // The official SSRS report includes midnight of the following day.
      // Exclude that single documented boundary; the next window imports it.
      if (permit.issuedAt.getTime() === until.getTime() + DAY) continue;
      if (permit.issuedAt < earliest || permit.issuedAt > until)
        throw new Error(`El reporte de Clearwater no respetó el rango solicitado (${earliest.toISOString().slice(0,10)} a ${until.toISOString().slice(0,10)}; fecha recibida ${permit.issuedAt.toISOString().slice(0,10)}).`);
      permits.set(permit.permitNumber, permit); // SSRS repeats each permit for owner, contractor and applicant.
    }
  }
  return [...permits.values()];
}
export async function fetchClearwaterReport(url: string, since: Date): Promise<Permit[]> {
  const today = new Date(new Date().toISOString().slice(0, 10));
  const start = new Date(since.toISOString().slice(0, 10)), permits = new Map<string, Permit>();
  for (let d = start; d <= today; d = new Date(d.getTime() + 7 * DAY)) {
    const end = new Date(Math.min(today.getTime(), d.getTime() + 6 * DAY));
    for (const permit of await fetchClearwaterWindow(url, d, end)) permits.set(permit.permitNumber, permit);
  }
  return [...permits.values()];
}
