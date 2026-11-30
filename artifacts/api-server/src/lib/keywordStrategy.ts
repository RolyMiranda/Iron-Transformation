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
  { keyword: "custom ironwork Florida", language: "en", intent: "commercial", pageSlug: "home", priority: "high" },
  { keyword: "custom metalwork Florida", language: "en", intent: "commercial", pageSlug: "home", priority: "high" },
  { keyword: "iron fabrication Florida", language: "en", intent: "commercial", pageSlug: "home", priority: "high" },
  { keyword: "architectural ironwork Florida", language: "en", intent: "commercial", pageSlug: "home", priority: "medium" },
  { keyword: "ornamental metalwork Florida", language: "en", intent: "commercial", pageSlug: "home", priority: "medium" },
  { keyword: "residential ironwork Florida", language: "en", intent: "commercial", pageSlug: "home", priority: "medium" },
  { keyword: "commercial ironwork Florida", language: "en", intent: "commercial", pageSlug: "home", priority: "medium" },
  { keyword: "custom gates and railings Florida", language: "en", intent: "commercial", pageSlug: "home", priority: "high" },
  { keyword: "custom iron doors and gates", language: "en", intent: "commercial", pageSlug: "home", priority: "medium" },
  { keyword: "ironwork design fabrication installation", language: "en", intent: "informational", pageSlug: "home", priority: "medium" },
  { keyword: "herrería personalizada en Florida", language: "es", intent: "commercial", pageSlug: "home", priority: "high" },
  { keyword: "fabricación de hierro en Florida", language: "es", intent: "commercial", pageSlug: "home", priority: "high" },
  { keyword: "puertas portones y rejas de hierro", language: "es", intent: "commercial", pageSlug: "home", priority: "medium" },
  { keyword: "barandas de hierro en Florida", language: "es", intent: "commercial", pageSlug: "home", priority: "medium" },
  { keyword: "escaleras de hierro en Florida", language: "es", intent: "commercial", pageSlug: "home", priority: "medium" },

  { keyword: "custom iron doors", language: "en", intent: "commercial", serviceSlug: "iron-doors", pageSlug: "iron-doors", priority: "high" },
  { keyword: "wrought iron doors Florida", language: "en", intent: "commercial", serviceSlug: "iron-doors", pageSlug: "iron-doors", priority: "high" },
  { keyword: "custom iron entry doors", language: "en", intent: "commercial", serviceSlug: "iron-doors", pageSlug: "iron-doors", priority: "medium" },
  { keyword: "custom iron front doors", language: "en", intent: "commercial", serviceSlug: "iron-doors", pageSlug: "iron-doors", priority: "high" },
  { keyword: "modern iron entry doors", language: "en", intent: "commercial", serviceSlug: "iron-doors", pageSlug: "iron-doors", priority: "medium" },
  { keyword: "decorative iron doors", language: "en", intent: "commercial", serviceSlug: "iron-doors", pageSlug: "iron-doors", priority: "medium" },
  { keyword: "iron door fabrication Florida", language: "en", intent: "commercial", serviceSlug: "iron-doors", pageSlug: "iron-doors", priority: "medium" },
  { keyword: "iron door installation Florida", language: "en", intent: "commercial", serviceSlug: "iron-doors", pageSlug: "iron-doors", priority: "medium" },
  { keyword: "puertas de hierro", language: "es", intent: "commercial", serviceSlug: "iron-doors", pageSlug: "iron-doors", priority: "high" },
  { keyword: "puertas de hierro forjado", language: "es", intent: "commercial", serviceSlug: "iron-doors", pageSlug: "iron-doors", priority: "medium" },
  { keyword: "puertas de entrada de hierro", language: "es", intent: "commercial", serviceSlug: "iron-doors", pageSlug: "iron-doors", priority: "high" },
  { keyword: "puertas metálicas personalizadas", language: "es", intent: "commercial", serviceSlug: "iron-doors", pageSlug: "iron-doors", priority: "medium" },
  { keyword: "puertas de hierro para casa", language: "es", intent: "commercial", serviceSlug: "iron-doors", pageSlug: "iron-doors", priority: "medium" },

  { keyword: "custom iron gates", language: "en", intent: "commercial", serviceSlug: "gates", pageSlug: "gates", priority: "high" },
  { keyword: "wrought iron driveway gates", language: "en", intent: "commercial", serviceSlug: "gates", pageSlug: "gates", priority: "high" },
  { keyword: "custom pedestrian gates", language: "en", intent: "commercial", serviceSlug: "gates", pageSlug: "gates", priority: "medium" },
  { keyword: "wrought iron entry gates", language: "en", intent: "commercial", serviceSlug: "gates", pageSlug: "gates", priority: "high" },
  { keyword: "iron driveway gates Florida", language: "en", intent: "commercial", serviceSlug: "gates", pageSlug: "gates", priority: "high" },
  { keyword: "custom residential iron gates", language: "en", intent: "commercial", serviceSlug: "gates", pageSlug: "gates", priority: "medium" },
  { keyword: "custom commercial iron gates", language: "en", intent: "commercial", serviceSlug: "gates", pageSlug: "gates", priority: "medium" },
  { keyword: "iron gate fabrication Florida", language: "en", intent: "commercial", serviceSlug: "gates", pageSlug: "gates", priority: "medium" },
  { keyword: "garden iron gates", language: "en", intent: "commercial", serviceSlug: "gates", pageSlug: "gates", priority: "medium" },
  { keyword: "portones de hierro", language: "es", intent: "commercial", serviceSlug: "gates", pageSlug: "gates", priority: "high" },
  { keyword: "portones ornamentales", language: "es", intent: "commercial", serviceSlug: "gates", pageSlug: "gates", priority: "medium" },
  { keyword: "portones para entrada", language: "es", intent: "commercial", serviceSlug: "gates", pageSlug: "gates", priority: "high" },
  { keyword: "portones residenciales de hierro", language: "es", intent: "commercial", serviceSlug: "gates", pageSlug: "gates", priority: "medium" },
  { keyword: "rejas para entradas", language: "es", intent: "commercial", serviceSlug: "gates", pageSlug: "gates", priority: "medium" },

  { keyword: "ornamental iron fencing", language: "en", intent: "commercial", serviceSlug: "fencing", pageSlug: "fencing", priority: "high" },
  { keyword: "custom iron fence", language: "en", intent: "commercial", serviceSlug: "fencing", pageSlug: "fencing", priority: "high" },
  { keyword: "security iron fencing", language: "en", intent: "commercial", serviceSlug: "fencing", pageSlug: "fencing", priority: "medium" },
  { keyword: "wrought iron fence Florida", language: "en", intent: "commercial", serviceSlug: "fencing", pageSlug: "fencing", priority: "high" },
  { keyword: "decorative iron fencing", language: "en", intent: "commercial", serviceSlug: "fencing", pageSlug: "fencing", priority: "medium" },
  { keyword: "residential iron fence", language: "en", intent: "commercial", serviceSlug: "fencing", pageSlug: "fencing", priority: "medium" },
  { keyword: "commercial iron fence", language: "en", intent: "commercial", serviceSlug: "fencing", pageSlug: "fencing", priority: "medium" },
  { keyword: "custom fence design and fabrication", language: "en", intent: "commercial", serviceSlug: "fencing", pageSlug: "fencing", priority: "medium" },
  { keyword: "rejas de hierro", language: "es", intent: "commercial", serviceSlug: "fencing", pageSlug: "fencing", priority: "high" },
  { keyword: "rejas ornamentales", language: "es", intent: "commercial", serviceSlug: "fencing", pageSlug: "fencing", priority: "medium" },
  { keyword: "cercas de hierro", language: "es", intent: "commercial", serviceSlug: "fencing", pageSlug: "fencing", priority: "high" },
  { keyword: "rejas de seguridad", language: "es", intent: "commercial", serviceSlug: "fencing", pageSlug: "fencing", priority: "medium" },
  { keyword: "cercas metálicas personalizadas", language: "es", intent: "commercial", serviceSlug: "fencing", pageSlug: "fencing", priority: "medium" },

  { keyword: "custom iron railings", language: "en", intent: "commercial", serviceSlug: "railings", pageSlug: "railings", priority: "high" },
  { keyword: "iron stair railings", language: "en", intent: "commercial", serviceSlug: "railings", pageSlug: "railings", priority: "high" },
  { keyword: "wrought iron balcony railings", language: "en", intent: "commercial", serviceSlug: "railings", pageSlug: "railings", priority: "medium" },
  { keyword: "custom iron handrails", language: "en", intent: "commercial", serviceSlug: "railings", pageSlug: "railings", priority: "high" },
  { keyword: "interior iron railings", language: "en", intent: "commercial", serviceSlug: "railings", pageSlug: "railings", priority: "medium" },
  { keyword: "exterior iron railings", language: "en", intent: "commercial", serviceSlug: "railings", pageSlug: "railings", priority: "medium" },
  { keyword: "iron porch railings", language: "en", intent: "commercial", serviceSlug: "railings", pageSlug: "railings", priority: "medium" },
  { keyword: "iron railing installation Florida", language: "en", intent: "commercial", serviceSlug: "railings", pageSlug: "railings", priority: "medium" },
  { keyword: "barandas de hierro", language: "es", intent: "commercial", serviceSlug: "railings", pageSlug: "railings", priority: "high" },
  { keyword: "barandas para escaleras", language: "es", intent: "commercial", serviceSlug: "railings", pageSlug: "railings", priority: "medium" },
  { keyword: "barandas interiores de hierro", language: "es", intent: "commercial", serviceSlug: "railings", pageSlug: "railings", priority: "medium" },
  { keyword: "barandas exteriores de hierro", language: "es", intent: "commercial", serviceSlug: "railings", pageSlug: "railings", priority: "medium" },
  { keyword: "pasamanos de hierro", language: "es", intent: "commercial", serviceSlug: "railings", pageSlug: "railings", priority: "high" },

  { keyword: "custom iron staircases", language: "en", intent: "commercial", serviceSlug: "stairs", pageSlug: "stairs", priority: "high" },
  { keyword: "iron staircase railing", language: "en", intent: "commercial", serviceSlug: "stairs", pageSlug: "stairs", priority: "high" },
  { keyword: "spiral iron staircase", language: "en", intent: "commercial", serviceSlug: "stairs", pageSlug: "stairs", priority: "medium" },
  { keyword: "custom metal staircases", language: "en", intent: "commercial", serviceSlug: "stairs", pageSlug: "stairs", priority: "high" },
  { keyword: "interior iron stairs", language: "en", intent: "commercial", serviceSlug: "stairs", pageSlug: "stairs", priority: "medium" },
  { keyword: "exterior iron stairs", language: "en", intent: "commercial", serviceSlug: "stairs", pageSlug: "stairs", priority: "medium" },
  { keyword: "iron staircase fabrication Florida", language: "en", intent: "commercial", serviceSlug: "stairs", pageSlug: "stairs", priority: "medium" },
  { keyword: "staircase design and installation", language: "en", intent: "commercial", serviceSlug: "stairs", pageSlug: "stairs", priority: "medium" },
  { keyword: "escaleras de hierro", language: "es", intent: "commercial", serviceSlug: "stairs", pageSlug: "stairs", priority: "high" },
  { keyword: "escaleras metálicas", language: "es", intent: "commercial", serviceSlug: "stairs", pageSlug: "stairs", priority: "medium" },
  { keyword: "escaleras interiores de hierro", language: "es", intent: "commercial", serviceSlug: "stairs", pageSlug: "stairs", priority: "medium" },
  { keyword: "escaleras exteriores de hierro", language: "es", intent: "commercial", serviceSlug: "stairs", pageSlug: "stairs", priority: "medium" },
  { keyword: "diseño de escaleras metálicas", language: "es", intent: "commercial", serviceSlug: "stairs", pageSlug: "stairs", priority: "medium" },

  { keyword: "custom ironwork Clearwater", language: "en", intent: "local", city: "Clearwater", pageSlug: "services/clearwater", priority: "high" },
  { keyword: "iron gates Clearwater FL", language: "en", intent: "local", serviceSlug: "gates", city: "Clearwater", pageSlug: "services/clearwater", priority: "high" },
  { keyword: "custom iron railings Clearwater", language: "en", intent: "local", serviceSlug: "railings", city: "Clearwater", pageSlug: "services/clearwater", priority: "medium" },
  { keyword: "iron doors Clearwater FL", language: "en", intent: "local", serviceSlug: "iron-doors", city: "Clearwater", pageSlug: "services/clearwater", priority: "medium" },
  { keyword: "iron fencing Clearwater FL", language: "en", intent: "local", serviceSlug: "fencing", city: "Clearwater", pageSlug: "services/clearwater", priority: "medium" },
  { keyword: "iron stairs Clearwater FL", language: "en", intent: "local", serviceSlug: "stairs", city: "Clearwater", pageSlug: "services/clearwater", priority: "medium" },
  { keyword: "custom metal gates Clearwater", language: "en", intent: "local", serviceSlug: "gates", city: "Clearwater", pageSlug: "services/clearwater", priority: "medium" },
  { keyword: "custom ironwork Tampa", language: "en", intent: "local", city: "Tampa", pageSlug: "services/tampa", priority: "high" },
  { keyword: "iron gates Tampa Bay", language: "en", intent: "local", serviceSlug: "gates", city: "Tampa", pageSlug: "services/tampa", priority: "high" },
  { keyword: "iron railings Tampa Bay", language: "en", intent: "local", serviceSlug: "railings", city: "Tampa", pageSlug: "services/tampa", priority: "medium" },
  { keyword: "iron doors Tampa FL", language: "en", intent: "local", serviceSlug: "iron-doors", city: "Tampa", pageSlug: "services/tampa", priority: "medium" },
  { keyword: "iron fencing Tampa FL", language: "en", intent: "local", serviceSlug: "fencing", city: "Tampa", pageSlug: "services/tampa", priority: "medium" },
  { keyword: "iron stairs Tampa FL", language: "en", intent: "local", serviceSlug: "stairs", city: "Tampa", pageSlug: "services/tampa", priority: "medium" },
  { keyword: "custom metal gates Tampa", language: "en", intent: "local", serviceSlug: "gates", city: "Tampa", pageSlug: "services/tampa", priority: "medium" },
  { keyword: "herrería en Clearwater", language: "es", intent: "local", city: "Clearwater", pageSlug: "services/clearwater", priority: "high" },
  { keyword: "puertas de hierro en Clearwater", language: "es", intent: "local", serviceSlug: "iron-doors", city: "Clearwater", pageSlug: "services/clearwater", priority: "medium" },
  { keyword: "portones de hierro en Clearwater", language: "es", intent: "local", serviceSlug: "gates", city: "Clearwater", pageSlug: "services/clearwater", priority: "high" },
  { keyword: "barandas de hierro en Clearwater", language: "es", intent: "local", serviceSlug: "railings", city: "Clearwater", pageSlug: "services/clearwater", priority: "medium" },
  { keyword: "herrería en Tampa", language: "es", intent: "local", city: "Tampa", pageSlug: "services/tampa", priority: "high" },
  { keyword: "puertas de hierro en Tampa", language: "es", intent: "local", serviceSlug: "iron-doors", city: "Tampa", pageSlug: "services/tampa", priority: "medium" },
  { keyword: "portones de hierro en Tampa", language: "es", intent: "local", serviceSlug: "gates", city: "Tampa", pageSlug: "services/tampa", priority: "high" },
  { keyword: "barandas de hierro en Tampa", language: "es", intent: "local", serviceSlug: "railings", city: "Tampa", pageSlug: "services/tampa", priority: "medium" },
  { keyword: "ironwork St. Petersburg FL", language: "en", intent: "local", city: "St. Petersburg", pageSlug: "services/st-petersburg", priority: "medium" },
  { keyword: "herrería en St. Petersburg", language: "es", intent: "local", city: "St. Petersburg", pageSlug: "services/st-petersburg", priority: "medium" },
  { keyword: "iron gates St. Petersburg FL", language: "en", intent: "local", serviceSlug: "gates", city: "St. Petersburg", pageSlug: "services/st-petersburg", priority: "high" },
  { keyword: "iron railings St. Petersburg FL", language: "en", intent: "local", serviceSlug: "railings", city: "St. Petersburg", pageSlug: "services/st-petersburg", priority: "medium" },
  { keyword: "iron doors St. Petersburg FL", language: "en", intent: "local", serviceSlug: "iron-doors", city: "St. Petersburg", pageSlug: "services/st-petersburg", priority: "medium" },
  { keyword: "portones de hierro en St. Petersburg", language: "es", intent: "local", serviceSlug: "gates", city: "St. Petersburg", pageSlug: "services/st-petersburg", priority: "medium" },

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