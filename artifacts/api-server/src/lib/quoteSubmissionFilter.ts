type QuoteSubmissionForScreening = {
  customerName?: string | null;
  customerEmail?: string | null;
  city?: string | null;
  projectType?: string | null;
  style?: string | null;
  material?: string | null;
  finish?: string | null;
  notes?: string | null;
  pageSource?: string | null;
};

export type QuoteSubmissionScreeningResult = {
  isVendorSolicitation: boolean;
  reason?: "service-pitch" | "vendor-identity";
};

const sellingLanguage = [
  /\b(?:i|we|our|my)\s+(?:offers?|provides?|sell|specialize|help|can help|would like to offer)\b/,
  /\b(?:i|we)\s+can\s+(?:promote|improve|increase|optimize|boost|place|provide|offer|help)\b/,
  /\b(?:offering|provide|providing|selling)\s+(?:our\s+)?(?:services?|solutions?)\b/,
  /\b(?:ofrezco|ofrecemos|ofreciendo|brindamos|prestamos|vendemos)\b/,
  /\b(?:podemos ayudarte|podemos ayudarle|nos especializamos)\b/,
  /\b(?:me gustaría ofrecer|quisiera ofrecer)\b/,
  /\b(?:please\s+)?(?:get|keep|get back|reach)\s+in\s+touch\b/,
  /\b(?:let me know if you want|i look forward to|thanks and regards)\b/,
  /\b(?:book|get|schedule)\s+(?:a\s+)?(?:free\s+)?(?:audit|demo|consultation|call)\b/,
  /\b(?:agenda|agende|programa|programar)\s+(?:una\s+)?(?:demo|consulta|llamada)\b/,
];

const externalServiceLanguage = [
  /\bseo\b/,
  /\b(?:search engine optimization|google rankings?|rank higher|first page)\b/,
  /\b(?:promote|optimize|boost)\s+(?:your|the)\s+(?:website|site|rankings?)\b/,
  /\b(?:natural listings?|search rankings?)\s+(?:on|in)\s+(?:google|yahoo|bing|msn)\b/,
  /\b(?:digital|online|internet)\s+marketing\b/,
  /\b(?:web|website|web site|app|software|saas)\s+(?:design|development|development services?)\b/,
  /\b(?:diseno|desarrollo)\s+(?:web|de sitios|de paginas)\b/,
  /\b(?:marketing|mercadeo)\s+(?:digital|en línea)\b/,
  /\b(?:social media|redes sociales)\s+(?:management|marketing|services?|gestión|manejo)\b/,
  /\b(?:lead generation|generación de leads|link building|backlinks?)\b/,
  /\b(?:google ads|ppc|paid ads|publicidad digital)\b/,
  /\b(?:it|managed services?|cybersecurity|software development|cloud services?)\b/,
  /\b(?:payroll|bookkeeping|accounting|insurance|financing|staffing|recruiting)\b/,
  /\b(?:nomina|contabilidad|seguros?|financiamiento|reclutamiento)\b/,
  /\b(?:cleaning|janitorial|pest control|pressure washing|roofing|solar)\s+services?\b/,
  /\b(?:limpieza|fumigacion|lavado a presion|techado|paneles solares)\b/,
  /\b(?:payment processing|merchant services?|credit card processing)\b/,
  /\b(?:virtual assistant|call center|telecommunications?)\b/,
  /\b(?:construction|preconstruction|project|cost)\s+estimat(?:e|es|ing|ion|ions)\b/,
  /\bestimat(?:e|es|ing|ion|ions)\s+(?:services?|solutions?)\b/,
  /\b(?:labor|labour)\s+and\s+material\s+cost\s+breakdowns?\b/,
  /\b(?:material\s+(?:qty|quantit(?:y|ies))|labor\s+hours?|equipment|taxes?|allowances?)\b.*\b(?:project planning|cost breakdown|estimate|estimating)\b/,
  /\b(?:renovation|restoration|addition|construction)\s+(?:estimating|takeoffs?|costing)\b/,
  /\b(?:servicios?\s+de\s+)?(?:estimacion|presupuestacion|calculo)\s+(?:de\s+)?(?:construccion|costos?|materiales?|obra)\b/,
  /\b(?:desglose|calculo)\s+de\s+(?:mano de obra|materiales?|costos?)\b/,
];

const vendorIdentityLanguage = [
  /\b(?:agency|marketing agency|digital agency|web agency|seo company|software company)\b/,
  /\b(?:marketing manager|online marketing company|search engine optimization team)\b/,
  /\b(?:agencia|agencia digital|empresa de marketing|empresa de seo)\b/,
  /\b(?:free audit|free analysis|case studies|portfolio of clients)\b/,
  /\b(?:auditoria gratis|analisis gratuito|casos de exito)\b/,
];

const realProjectLanguage = [
  /\b(?:gate|gates|iron gate|entry gate|driveway gate|pedestrian gate)\b/,
  /\b(?:porton|portones|puerta de entrada|puerta peatonal|reja)\b/,
  /\b(?:railing|railings|handrail|stair railing|balcony railing)\b/,
  /\b(?:baranda|barandas|pasamanos|escalera|balcon)\b/,
  /\b(?:fence|fencing|perimeter fence)\b/,
  /\b(?:cerca|cercado|cerramiento)\b/,
  /\b(?:iron door|entry door|metal door)\b/,
  /\b(?:puerta de hierro|puerta metalica)\b/,
  /\b(?:wrought iron|ironwork|metalwork|welding|fabrication|installation)\b/,
  /\b(?:herreria|metalurgia|soldadura|fabricacion|instalacion)\b/,
];

function normalize(value: unknown): string {
  return typeof value === "string"
    ? value
      .normalize("NFD")
      .replace(/\p{Diacritic}/gu, "")
      .toLowerCase()
      .replace(/https?:\/\/\S+/g, " url ")
      .replace(/[^\p{L}\p{N}@+.#:/-]+/gu, " ")
      .replace(/\s+/g, " ")
      .trim()
    : "";
}

function matchesAny(text: string, patterns: RegExp[]): boolean {
  return patterns.some((pattern) => pattern.test(text));
}

export function classifyQuoteSubmission(
  input: QuoteSubmissionForScreening,
): QuoteSubmissionScreeningResult {
  const text = [
    input.customerName,
    input.customerEmail,
    input.city,
    input.projectType,
    input.style,
    input.material,
    input.finish,
    input.notes,
    input.pageSource,
  ]
    .map(normalize)
    .filter(Boolean)
    .join(" ");

  const isSelling = matchesAny(text, sellingLanguage);
  const isExternalService = matchesAny(text, externalServiceLanguage);
  const hasVendorIdentity = matchesAny(text, vendorIdentityLanguage);
  const hasRealProjectLanguage = matchesAny(text, realProjectLanguage);

  if (isSelling && isExternalService) {
    return { isVendorSolicitation: true, reason: "service-pitch" };
  }

  if (isSelling && hasVendorIdentity && !hasRealProjectLanguage) {
    return { isVendorSolicitation: true, reason: "vendor-identity" };
  }

  return { isVendorSolicitation: false };
}