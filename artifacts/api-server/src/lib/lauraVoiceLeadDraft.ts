import type { LauraVoiceLeadDraft } from "@workspace/db";

type JsonRecord = Record<string, unknown>;

function asRecord(value: unknown): JsonRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? value as JsonRecord
    : {};
}

function firstString(records: JsonRecord[], keys: string[], maxLength: number): string | undefined {
  for (const record of records) {
    for (const key of keys) {
      const value = record[key];
      if (typeof value === "string" && value.trim()) return value.trim().slice(0, maxLength);
    }
  }
  return undefined;
}

export function normalizeLauraVoiceCustomerName(value: string | null | undefined): string | undefined {
  const name = value?.trim().replace(/[.,;:!?]+$/g, "").replace(/\s+/g, " ");
  if (!name || name.length > 120) return undefined;
  if (!/^[\p{L}][\p{L}'’.-]*(?:\s+[\p{L}][\p{L}'’.-]*){0,3}$/u.test(name)) return undefined;
  if (/\b(?:how\s+can\s+i|how\s+may\s+i|what\s+can\s+i|thanks?\s+for\s+calling|thank\s+you\s+for\s+calling)\b/i.test(name) ||
    /\b(?:this\s+is|soy)\s+(?:m[ií]a|laura)\b/i.test(name)) {
    return undefined;
  }
  if (
    /\b(?:can|could|would)\s+i\s+(?:help|assist)\b/i.test(name) ||
    /^(?:m[ií]a|laura)[\s.,:;-]+\b(?:can|could|would)\s+i\b/i.test(name)
  ) {
    return undefined;
  }
  if (/^(?:how|what|where|when|why|can|could|would|do|does|is|are|i|we|you|looking|calling|the|hello|hi)\b/i.test(name)) {
    return undefined;
  }
  return name;
}

export function extractLauraVoiceLeadDraft(value: unknown): LauraVoiceLeadDraft | null {
  const root = asRecord(value);
  const records = [
    root,
    asRecord(root.lead),
    asRecord(root.customer),
    asRecord(root.project),
  ];
  const address = asRecord(root.address);

  const draft: LauraVoiceLeadDraft = {
    customerName: normalizeLauraVoiceCustomerName(firstString(records, ["customerName", "customer_name", "callerName", "caller_name", "name"], 120)),
    projectType: firstString(records, ["projectType", "project_type", "requestedService", "requested_service", "service"], 160),
    phone: firstString(records, ["customerPhone", "customer_phone", "phoneNumber", "phone_number", "phone"], 40),
    notes: firstString(records, ["projectDetails", "project_details", "whatTheyWant", "what_they_want", "requestDetails", "request_details", "notes", "request"], 4_500),
    siteAddress: firstString(records, ["siteAddress", "site_address", "streetAddress", "street_address", "address"], 300)
      ?? firstString([address], ["streetAddress", "street_address", "line1", "address"], 300),
    city: firstString(records, ["city", "siteCity", "site_city"], 120)
      ?? firstString([address], ["city"], 120),
    siteState: firstString(records, ["siteState", "site_state", "state"], 100)
      ?? firstString([address], ["state"], 100),
    zipCode: firstString(records, ["zipCode", "zip_code", "postalCode", "postal_code", "zip"], 20)
      ?? firstString([address], ["zipCode", "zip_code", "postalCode", "postal_code", "zip"], 20),
  };

  return Object.values(draft).some(Boolean) ? draft : null;
}

function titleCaseFirst(value: string): string {
  const trimmed = value.trim();
  return trimmed ? `${trimmed[0].toLocaleUpperCase()}${trimmed.slice(1)}` : "";
}

function extractNamedValue(text: string, patterns: RegExp[]): string | undefined {
  for (const pattern of patterns) {
    const match = text.match(pattern);
    const value = match?.[1]?.trim().replace(/\s+/g, " ");
    if (value && value.length <= 120) return value;
  }
  return undefined;
}

/**
 * Infer only values explicitly stated in a provider-generated summary/transcript.
 * This is a local fallback for the review form; it does not persist data or use
 * an AI service. Structured Vapi fields remain the source of truth.
 */
export function inferLauraVoiceLeadDraftFromText(text: string): Partial<LauraVoiceLeadDraft> {
  const normalized = text.replace(/\s+/g, " ").trim();
  if (!normalized) return {};

  const customerName = extractNamedValue(normalized, [
    /^([\p{L}][\p{L}'’.-]*(?:\s+[\p{L}][\p{L}'’.-]*){0,3})\s+(?:llam[oó]|called)\s+(?:a\s+)?Iron Transformation\b/iu,
    /\b(?:el usuario|la usuaria|el cliente|la clienta)\s*,?\s*([\p{L}][\p{L}'’.-]*(?:\s+[\p{L}][\p{L}'’.-]*){0,3})\s*,?\s*(?=(?:llam[oó]|solicit[oó]|pidi[oó]|contact[oó])(?:\s|$))/iu,
    /\b(?:the caller|the customer|the user)(?:'s name)?\s+(?:is|:)\s*([\p{L}][\p{L}'’.-]*(?:\s+[\p{L}][\p{L}'’.-]*){0,3})/iu,
    /\b(?:mi nombre es|me llamo|my name is)\s+([\p{L}][\p{L}'’.-]*(?:\s+[\p{L}][\p{L}'’.-]*){0,3})/iu,
  ]);
  const validCustomerName = normalizeLauraVoiceCustomerName(customerName);

  const rawProjectType = extractNamedValue(normalized, [
    /\b(?:presupuesto|cotizaci[oó]n|estimado|estimate|quote)\s+(?:para|de|for)\s+(?:(?:un[oa]?|el|la|los|las|a|an|the)\s+)?([^,.;]{2,120})/i,
  ]);
  const cleanedProjectType = rawProjectType
    ?.split(/\s+(?:con medidas|proporcion[oó]|proporcionando|indic[oó]|indicando|ubicaci[oó]n|location|located|because|due to|at|in)\b/i)[0]
    ?.trim()
    .replace(/^(?:un[oa]?|el|la|los|las|a|an|the)\s+/i, "");
  const fallbackProjectType = normalized.match(
    /\b(barandillas?|pasamanos|railing|railings|handrails?|port[oó]nes?|gates?|cercas?|cercados?|fences?|iron doors?|puertas? de hierro)\b/i,
  )?.[0];
  const projectType = cleanedProjectType
    ? titleCaseFirst(cleanedProjectType.slice(0, 160))
    : fallbackProjectType
      ? titleCaseFirst(fallbackProjectType)
      : undefined;

  const rawCity = extractNamedValue(normalized, [
    /(?:ubicaci[oó]n(?:\s+(?:del|de la)\s+(?:trabajo|proyecto))?|ciudad|city|location(?:\s+(?:of\s+)?(?:the\s+)?(?:work|project))?|project location|job site)\s*(?:es|is|en|in|:|,|-)?\s*([\p{L}][\p{L}'’.-]*(?:\s+[\p{L}][\p{L}'’.-]*){0,2})/iu,
  ]);
  const city = rawCity
    ?.replace(/\s+(?:Florida|FL)$/i, "")
    .trim()
    .replace(/[.,;:]+$/g, "")
    .slice(0, 120);

  const addressSuffix = "(?:street|st\\.?|avenue|ave\\.?|road|rd\\.?|drive|dr\\.?|boulevard|blvd\\.?|lane|ln\\.?|court|ct\\.?|way|parkway|pkwy\\.?|highway|hwy\\.?|calle|avenida)";
  const siteAddress = normalized.match(
    new RegExp(`\\b\\d{1,6}\\s+(?:[\\p{L}0-9.'’-]+\\s+){0,6}${addressSuffix}(?:\\s+(?:apt|unit|suite|#)\\s*[\\w-]+)?`, "iu"),
  )?.[0]?.trim();
  const zipCode = normalized.match(
    /\b(?:zip(?:\s*code)?|postal code|c[oó]digo postal)\s*(?:is|es|:|#)?\s*(\d{5}(?:-\d{4})?)\b/i,
  )?.[1];
  const siteState = normalized.match(
    /\b(?:estado|state)\s*(?:es|is|:)?\s*(Florida|FL|Georgia|GA|Alabama|AL|South Carolina|SC|North Carolina|NC)\b/i,
  )?.[1];

  return {
    ...(validCustomerName ? { customerName: validCustomerName } : {}),
    ...(projectType ? { projectType: projectType.slice(0, 160) } : {}),
    ...(siteAddress ? { siteAddress: siteAddress.slice(0, 300) } : {}),
    ...(city ? { city } : {}),
    ...(siteState ? { siteState } : {}),
    ...(zipCode ? { zipCode } : {}),
  };
}