/** ArcGIS requests use field allowlists; report exports are reduced to permit fields before persistence. */
export type RadarSource = {
  id: string; name: string; sourceUrl: string; coverage: string; detail: string;
  endpoint?: string; dateField?: string; fields?: string; status?: string;
  connector?: "accela" | "clearwater-report";
};
export const radarSources: RadarSource[] = [
  { id: "tampa", name: "City of Tampa",
    sourceUrl: "https://arcgis.tampagov.net/arcgis/rest/services/Planning/SingleFamilyPermits/FeatureServer/0",
    endpoint: "https://arcgis.tampagov.net/arcgis/rest/services/Planning/SingleFamilyPermits/FeatureServer/0",
    dateField: "OPENED_DATE", fields: "OBJECTID,RECORD_ID,APPLICATION_TYPE,APPLICATION_STATUS,OPENED_DATE,ADDRESS,ZIP",
    coverage: "Viviendas unifamiliares y ampliaciones; no cubre todos los permisos.",
    detail: "Fecha de solicitud, no de emisión. Sin valor ni contratista en esta capa." },
  { id: "hillsborough", name: "Hillsborough County",
    sourceUrl: "https://maps.hillsboroughcounty.org/arcgis1a/rest/services/SDEMapServices/RegulatoryZoning/MapServer/3",
    endpoint: "https://maps.hillsboroughcounty.org/arcgis1a/rest/services/SDEMapServices/RegulatoryZoning/MapServer/3",
    dateField: "Issued", fields: "OBJECTID,PERMIT__,Issued,ADDRESS,CITY_1,VAL_TOTAL,PERMIT_TYPE,JOB_TITLE,STATUS_1",
    coverage: "Capa de permisos del condado; verificar vigencia por registro.",
    detail: "Contiene anomalías de fechas; se excluyen fechas futuras. No incluye contratista." },
  { id: "pinellas", name: "Pinellas County", sourceUrl: "https://aca-prod.accela.com/PINELLAS/Cap/CapHome.aspx?module=Building&TabName=Building",
    endpoint: "https://aca-prod.accela.com/PINELLAS/Cap/CapHome.aspx?module=Building&TabName=Building", connector: "accela",
    coverage: "Solicitudes de construcción del portal del condado; no sustituye los portales municipales.",
    detail: "Exportación pública Accela por fecha de solicitud. Sin valor declarado ni coordenadas; se omiten nombres de proyectos y datos personales. La ciudad postal no determina la autoridad del permiso." },
  { id: "clearwater", name: "City of Clearwater",
    sourceUrl: "https://www.myclearwater.com/My-Government/0-City-Departments/Planning-Development/Create-Your-Own-Report",
    endpoint: "https://apps.myclearwater.com/AccelaReports/MYCLEARWATER/Issued_Constuction_Permit_Search.aspx", connector: "clearwater-report",
    coverage: "Reporte oficial de permisos emitidos con valor de construcción mayor que $0.",
    detail: "Fecha de emisión. El reporte excluye valores nulos/cero; sin coordenadas. Se descartan columnas de propietarios, solicitantes y contactos y se unifican las filas repetidas por permiso." },
  { id: "st-petersburg", name: "City of St. Petersburg",
    sourceUrl: "https://www.pcpao.gov/tools-data/data-downloads/raw-database-files?_format=json",
    coverage: "RP_PERMITS de Property Appraiser incluye permisos actuales de la ciudad; descarga desde el servidor bloqueada (HTTP 403).", status: "unavailable",
    detail: "El portal Click2Gov requiere verificación anti-bot. Se verificó una exportación oficial alternativa por navegador, pero no acceso desde el servidor. Pendiente importar los ZIP RP_PERMITS + RP_ALL_SITE_ADDRESSES o contar con acceso autorizado; nunca se sustituyen por direcciones postales del condado ni por la capa histórica." },
  { id: "polk", name: "Polk County", sourceUrl: "https://aca-prod.accela.com/POLKCO/Cap/CapHome.aspx?module=Building&TabName=Building",
    endpoint: "https://aca-prod.accela.com/POLKCO/Cap/CapHome.aspx?module=Building&TabName=Building", connector: "accela",
    coverage: "Solicitudes de construcción gestionadas por el condado; no todos los municipios.",
    detail: "Exportación pública Accela por fecha de solicitud. Sin valor declarado ni coordenadas; no incluye borradores, búsquedas de permisos ni registros de licencias. No se asigna jurisdicción por ciudad postal." },
  { id: "lakeland", name: "City of Lakeland",
    sourceUrl: "https://www.arcgis.com/apps/dashboards/38c5a484600246c0ad5379d5cea92653",
    endpoint: "https://services1.arcgis.com/mcbQY5xNGGGM1vBX/ArcGIS/rest/services/IMS_Projects_Permits/FeatureServer/6",
    dateField: "APPLIED", fields: "OBJECTID,TYPE,PERMIT_NO,DESCRIPTION,SITE_ADDR,SITE_CITY,APPLIED,APPROVED,ISSUED,JOBVALUE,PERMITORPROJECTTYPE",
    coverage: "Proyectos y permisos del Development Tracker oficial.",
    detail: "Fecha de solicitud. Se omite APPLICANT_NAME porque puede ser un propietario, no una empresa." },
];
export type Permit = {
  permitNumber: string; address: string; city: string; type: string; description: string;
  status: string; issuedAt: Date; value: number | null; lat: number | null; lng: number | null;
};
type Feature = { attributes: Record<string, unknown>; geometry?: { x?: number; y?: number } };
const clean = (v: unknown, limit = 1000) => typeof v === "string" ? v.trim().slice(0, limit) : "";
export function normalizePermit(source: string, f: Feature, now = new Date()): Permit | null {
  const a = f.attributes;
  const dateValue = source === "tampa" ? a.OPENED_DATE : source === "lakeland" ? a.APPLIED : a.Issued;
  if (typeof dateValue !== "number" || !Number.isFinite(dateValue)) return null;
  const issuedAt = new Date(dateValue);
  if (issuedAt.getTime() > now.getTime() + 86400000 || issuedAt.getFullYear() < 1900) return null;
  const permitNumber = clean(source === "tampa" ? a.RECORD_ID : source === "lakeland" ? a.PERMIT_NO : a.PERMIT__, 100);
  const address = clean(source === "lakeland" ? a.SITE_ADDR : a.ADDRESS, 300);
  if (!permitNumber || !address) return null;
  const rawValue = source === "lakeland" ? a.JOBVALUE : a.VAL_TOTAL;
  const numericValue = rawValue == null || rawValue === "" ? NaN : Number(String(rawValue).replace(/[$,]/g, ""));
  const lat = Number(f.geometry?.y), lng = Number(f.geometry?.x);
  const validCoordinates = Number.isFinite(lat) && Number.isFinite(lng) && lat >= 24 && lat <= 32 && lng >= -88 && lng <= -79;
  return {
    permitNumber, address, issuedAt,
    city: source === "tampa" ? "Tampa" : source === "lakeland" ? clean(a.SITE_CITY, 100) || "Lakeland" : clean(a.CITY_1, 100) || "Hillsborough",
    type: clean(source === "tampa" ? a.APPLICATION_TYPE : source === "lakeland" ? a.PERMITORPROJECTTYPE || a.TYPE : a.PERMIT_TYPE, 300),
    description: clean(source === "lakeland" ? a.DESCRIPTION : source === "tampa" ? a.APPLICATION_TYPE : a.JOB_TITLE),
    status: source === "tampa" ? clean(a.APPLICATION_STATUS, 100) : source === "lakeland" ? a.ISSUED ? "Issued" : a.APPROVED ? "Approved" : "Application" : clean(a.STATUS_1, 100),
    value: Number.isFinite(numericValue) && numericValue >= 0 ? numericValue : null,
    lat: validCoordinates ? lat : null, lng: validCoordinates ? lng : null,
  };
}
export async function fetchPermits(source: RadarSource, since: Date): Promise<Permit[]> {
  if (source.endpoint && source.connector) {
    const { fetchAccelaReports, fetchClearwaterReport } = await import("./radarPublicReports");
    return source.connector === "clearwater-report" ? fetchClearwaterReport(source.endpoint, since)
      : fetchAccelaReports(source.id as "pinellas" | "polk", source.endpoint, since);
  }
  if (!source.endpoint || !source.dateField || !source.fields) return [];
  const date = since.toISOString().slice(0, 10);
  const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
  const where = `${source.dateField} >= TIMESTAMP '${date} 00:00:00' AND ${source.dateField} < TIMESTAMP '${tomorrow} 00:00:00'`;
  const results = new Map<string, Permit>();
  let offset = 0;
  for (let page = 0; page < 100; page++) {
    const params = new URLSearchParams({ f: "json", where, outFields: source.fields,
      outSR: "4326", returnGeometry: "true", orderByFields: "OBJECTID ASC",
      resultRecordCount: "500", resultOffset: String(offset) });
    const response = await fetch(`${source.endpoint}/query?${params}`, { signal: AbortSignal.timeout(45000) });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const data = await response.json() as { error?: {message?: string}; features?: Feature[]; exceededTransferLimit?: boolean };
    if (data.error) throw new Error(data.error.message || "Error ArcGIS");
    if (!Array.isArray(data.features)) throw new Error("La fuente no devolvió una lista de permisos.");
    for (const feature of data.features) {
      const normalized = normalizePermit(source.id, feature);
      if (normalized) results.set(normalized.permitNumber, normalized);
    }
    if (!data.exceededTransferLimit) return [...results.values()];
    if (!data.features.length) throw new Error("Paginación incompleta: no se avanzó el cursor.");
    offset += data.features.length;
    await new Promise(resolve => setTimeout(resolve, 250));
  }
  throw new Error("Límite de seguridad de paginación: extracción no confirmada.");
}
export function ruleClassification(permit: Permit, minimumValue: number) {
  const text = `${permit.type} ${permit.description}`.toLowerCase();
  const excluded = /\b(roof|reroof|roofing|hvac|electrical only|plumbing only|demolition|signage)\b/.test(text);
  const belowValue = permit.value !== null && permit.value < minimumValue;
  const category = /new construction|new single|new residence/.test(text) ? "new_home"
    : /addition/.test(text) ? "addition" : /commercial/.test(text) ? "commercial"
    : /remodel|renovat/.test(text) ? "major_remodel" : "other";
  const age = Math.max(0, (Date.now() - permit.issuedAt.getTime()) / 86400000);
  const score = excluded || belowValue ? 0 : Math.max(0, Math.min(100,
    (category === "new_home" ? 65 : category === "commercial" ? 60 : category === "other" ? 30 : 50)
    + (permit.value !== null && permit.value >= 1000000 ? 20 : 0) - Math.floor(age / 15)));
  return { category, score, reason: excluded ? "Tipo de permiso excluido por reglas."
    : belowValue ? "Valor declarado por debajo del mínimo configurado."
    : `Preclasificación por reglas: ${category}. ${permit.value === null ? "Valor no publicado. " : ""}Alcance y contratista por verificar.` };
}
