/** Only public permit/business fields are requested. Owners/applicants are never persisted. */
export type RadarSource = {
  id: string; name: string; sourceUrl: string; coverage: string; detail: string;
  endpoint?: string; dateField?: string; fields?: string; status?: string;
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
  { id: "pinellas", name: "Pinellas County", sourceUrl: "https://pinellas.gov/pinellas-county-access-portal/",
    coverage: "Pendiente de acceso autorizado para descarga.", status: "unavailable",
    detail: "Portal público localizado; no se ha verificado una API o exportación automatizable." },
  { id: "clearwater", name: "City of Clearwater",
    sourceUrl: "https://www.myclearwater.com/My-Government/0-City-Departments/Planning-Development/Create-Your-Own-Report",
    coverage: "Pendiente de integración del reporte público.", status: "unavailable",
    detail: "El portal permite investigar permisos; descarga automática aún no verificada." },
  { id: "st-petersburg", name: "City of St. Petersburg",
    sourceUrl: "https://egis.stpete.org/arcgis/rest/services/ServicesDSD/PermitsExternal/FeatureServer",
    coverage: "Solo se verificó un servicio histórico 2019–2021.", status: "historical",
    detail: "No se importa como fuente actual. Hace falta una fuente vigente autorizada." },
  { id: "polk", name: "Polk County", sourceUrl: "https://www.polk-county.net/services/building/",
    coverage: "Pendiente de verificación de extracción.", status: "unavailable",
    detail: "No se ha verificado un servicio público de permisos actuales automatizable." },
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
