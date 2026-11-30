type DraftSource = {
  projectId: string;
  formData: Record<string, string | boolean>;
};

const projectAliases: Record<string, string> = {
  gate: "Portón", gates: "Portón", "iron gate": "Portón", "iron gates": "Portón", porton: "Portón",
  fence: "Cerca", fencing: "Cerca", cerca: "Cerca",
  rail: "Barandal", railing: "Barandal", railings: "Barandal", barandal: "Barandal", baranda: "Barandal",
  door: "Puerta de hierro", doors: "Puerta de hierro", "iron door": "Puerta de hierro", "iron doors": "Puerta de hierro", puerta: "Puerta de hierro",
  stair: "Escalera", stairs: "Escalera", staircase: "Escalera", escalera: "Escalera",
  balcony: "Balcón", balcon: "Balcón", ornament: "Ornamento",
};

const details: ReadonlyArray<readonly [string, string]> = [
  ["siteAddress", "Dirección"], ["city", "Ciudad"], ["siteState", "Estado"], ["zipCode", "Código postal"],
  ["customerType", "Tipo de cliente"], ["requestedModel", "Diseño solicitado"],
  ["gateCatalogCode", "Código de portón"], ["gateCatalogName", "Diseño de portón"],
  ["fenceCatalogCode", "Código de cerca"], ["fenceCatalogName", "Diseño de cerca"],
  ["stairRailingCatalogCode", "Código de barandal"], ["stairRailingCatalogName", "Diseño de barandal"],
  ["width", "Ancho"], ["height", "Alto"], ["sections", "Secciones"],
  ["style", "Estilo"], ["material", "Material"], ["finish", "Acabado"], ["fulfillmentOption", "Entrega o instalación"],
];

const customerTypes: Record<string, string> = {
  homeowner: "Propietario", contractor: "Contratista / constructor",
  designer: "Diseñador / arquitecto", business: "Empresa / HOA",
};

/** Reuse the reviewed manual-quote form. Copy known project details, never browser tokens or file paths. */
export function quoteDraftPrefill(draft?: DraftSource | null) {
  const text = (key: string) => {
    const value = draft?.formData[key];
    return typeof value === "string" ? value.trim() : "";
  };
  const requestedType = text("quickProjectType") || text("projectType") || draft?.projectId.trim() || "";
  const typeKey = requestedType.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
  const projectType = Object.hasOwn(projectAliases, typeKey) ? projectAliases[typeKey] : requestedType;
  const capturedDetails = details.flatMap(([key, label]) => {
    const value = text(key);
    return value ? [`${label}: ${key === "customerType" && Object.hasOwn(customerTypes, value) ? customerTypes[value] : value}`] : [];
  });
  return {
    customerName: text("customerName"), customerPhone: text("customerPhone"), customerEmail: text("customerEmail"),
    projectType,
    notes: [text("notes"), capturedDetails.join("\n")].filter(Boolean).join("\n\n"),
  };
}
