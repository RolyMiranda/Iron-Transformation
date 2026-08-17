export type KeywordLanguage = "en" | "es";
export type KeywordIntent = "commercial" | "local" | "informational" | "brand";
export type KeywordPriority = "high" | "medium";

export type KeywordTarget = {
  keyword: string;
  language: KeywordLanguage;
  intent: KeywordIntent;
  serviceSlug?: string;
  city?: string;
  pageSlug: string;
  priority: KeywordPriority;
};

/**
 * The keyword map is an editorial plan, not a promise of rankings. Every
 * target points to one canonical page so service pages do not compete with
 * portfolio pages or each other.
 */
export const KEYWORD_TARGETS: KeywordTarget[] = [
  { keyword: "custom iron doors", language: "en", intent: "commercial", serviceSlug: "iron-doors", pageSlug: "iron-doors", priority: "high" },
  { keyword: "wrought iron doors Florida", language: "en", intent: "commercial", serviceSlug: "iron-doors", pageSlug: "iron-doors", priority: "high" },
  { keyword: "custom iron entry doors", language: "en", intent: "commercial", serviceSlug: "iron-doors", pageSlug: "iron-doors", priority: "medium" },
  { keyword: "puertas de hierro", language: "es", intent: "commercial", serviceSlug: "iron-doors", pageSlug: "iron-doors", priority: "high" },
  { keyword: "puertas de hierro forjado", language: "es", intent: "commercial", serviceSlug: "iron-doors", pageSlug: "iron-doors", priority: "medium" },

  { keyword: "custom iron gates", language: "en", intent: "commercial", serviceSlug: "gates", pageSlug: "gates", priority: "high" },
  { keyword: "wrought iron driveway gates", language: "en", intent: "commercial", serviceSlug: "gates", pageSlug: "gates", priority: "high" },
  { keyword: "custom pedestrian gates", language: "en", intent: "commercial", serviceSlug: "gates", pageSlug: "gates", priority: "medium" },
  { keyword: "portones de hierro", language: "es", intent: "commercial", serviceSlug: "gates", pageSlug: "gates", priority: "high" },
  { keyword: "portones ornamentales", language: "es", intent: "commercial", serviceSlug: "gates", pageSlug: "gates", priority: "medium" },

  { keyword: "ornamental iron fencing", language: "en", intent: "commercial", serviceSlug: "fencing", pageSlug: "fencing", priority: "high" },
  { keyword: "custom iron fence", language: "en", intent: "commercial", serviceSlug: "fencing", pageSlug: "fencing", priority: "high" },
  { keyword: "security iron fencing", language: "en", intent: "commercial", serviceSlug: "fencing", pageSlug: "fencing", priority: "medium" },
  { keyword: "rejas de hierro", language: "es", intent: "commercial", serviceSlug: "fencing", pageSlug: "fencing", priority: "high" },
  { keyword: "rejas ornamentales", language: "es", intent: "commercial", serviceSlug: "fencing", pageSlug: "fencing", priority: "medium" },

  { keyword: "custom iron railings", language: "en", intent: "commercial", serviceSlug: "railings", pageSlug: "railings", priority: "high" },
  { keyword: "iron stair railings", language: "en", intent: "commercial", serviceSlug: "railings", pageSlug: "railings", priority: "high" },
  { keyword: "wrought iron balcony railings", language: "en", intent: "commercial", serviceSlug: "railings", pageSlug: "railings", priority: "medium" },
  { keyword: "barandas de hierro", language: "es", intent: "commercial", serviceSlug: "railings", pageSlug: "railings", priority: "high" },
  { keyword: "barandas para escaleras", language: "es", intent: "commercial", serviceSlug: "railings", pageSlug: "railings", priority: "medium" },

  { keyword: "custom iron staircases", language: "en", intent: "commercial", serviceSlug: "stairs", pageSlug: "stairs", priority: "high" },
  { keyword: "iron staircase railing", language: "en", intent: "commercial", serviceSlug: "stairs", pageSlug: "stairs", priority: "high" },
  { keyword: "spiral iron staircase", language: "en", intent: "commercial", serviceSlug: "stairs", pageSlug: "stairs", priority: "medium" },
  { keyword: "escaleras de hierro", language: "es", intent: "commercial", serviceSlug: "stairs", pageSlug: "stairs", priority: "high" },
  { keyword: "escaleras metálicas", language: "es", intent: "commercial", serviceSlug: "stairs", pageSlug: "stairs", priority: "medium" },

  { keyword: "custom ironwork Clearwater", language: "en", intent: "local", city: "Clearwater", pageSlug: "services/clearwater", priority: "high" },
  { keyword: "iron gates Clearwater FL", language: "en", intent: "local", serviceSlug: "gates", city: "Clearwater", pageSlug: "services/clearwater", priority: "high" },
  { keyword: "custom iron railings Clearwater", language: "en", intent: "local", serviceSlug: "railings", city: "Clearwater", pageSlug: "services/clearwater", priority: "medium" },
  { keyword: "custom ironwork Tampa", language: "en", intent: "local", city: "Tampa", pageSlug: "services/tampa", priority: "high" },
  { keyword: "iron gates Tampa Bay", language: "en", intent: "local", serviceSlug: "gates", city: "Tampa", pageSlug: "services/tampa", priority: "high" },
  { keyword: "iron railings Tampa Bay", language: "en", intent: "local", serviceSlug: "railings", city: "Tampa", pageSlug: "services/tampa", priority: "medium" },
  { keyword: "herrería en Clearwater", language: "es", intent: "local", city: "Clearwater", pageSlug: "services/clearwater", priority: "high" },
  { keyword: "herrería en Tampa", language: "es", intent: "local", city: "Tampa", pageSlug: "services/tampa", priority: "high" },
  { keyword: "ironwork St. Petersburg FL", language: "en", intent: "local", city: "St. Petersburg", pageSlug: "services/st-petersburg", priority: "medium" },
  { keyword: "herrería en St. Petersburg", language: "es", intent: "local", city: "St. Petersburg", pageSlug: "services/st-petersburg", priority: "medium" },

  { keyword: "custom ironwork portfolio", language: "en", intent: "brand", pageSlug: "portfolio", priority: "medium" },
  { keyword: "proyectos de hierro en Florida", language: "es", intent: "brand", pageSlug: "portfolio", priority: "medium" },
  { keyword: "custom ironwork estimate", language: "en", intent: "commercial", pageSlug: "quote", priority: "medium" },
  { keyword: "cotización puerta de hierro", language: "es", intent: "commercial", pageSlug: "quote", priority: "medium" },
];

export const DEFAULT_AGENT_KEYWORDS = KEYWORD_TARGETS
  .filter((target) => target.priority === "high")
  .map((target) => target.keyword);

export const DEFAULT_PRIMARY_KEYWORDS = KEYWORD_TARGETS
  .filter((target) => target.priority === "high")
  .map((target) => target.keyword)
  .join(", ");

export function keywordsForPage(pageSlug: string): KeywordTarget[] {
  return KEYWORD_TARGETS.filter((target) => target.pageSlug === pageSlug);
}

export function keywordStringsForPage(pageSlug: string): string[] {
  return keywordsForPage(pageSlug).map((target) => target.keyword);
}