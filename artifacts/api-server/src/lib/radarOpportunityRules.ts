import type { Permit } from "./constructionRadarSources";

export const IRON_RULE_VERSION = "iron-exteriors-1";
const normalize = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[_/()-]/g, " ").replace(/\s+/g, " ").trim();
export function classifyIronOpportunity(permit: Permit, minimumValue = 0, now = new Date()) {
  // Some county type names list *examples*, including pools. Those are not the work's actual scope.
  const type = normalize(permit.type.split(/\b(?:ex:|example:|e\.g\.)/i)[0]);
  const description = normalize(permit.description);
  const text = `${type} ${description}`;
  const result = (opportunityStatus: "eligible" | "excluded" | "review", category: string, score: number, reason: string) =>
    ({ opportunityStatus, category, score, reason });
  const excluded = (reason: string) => result("excluded", "other", 0, reason);
  if (/\b(finaled|finalized|completed?|closed|expired|cancell?ed|denied|withdrawn)\b/i.test(permit.status))
    return excluded("Permiso terminado, vencido, cancelado o rechazado; no se prioriza como obra en curso.");
  if (/\b(pool|pools|spa|spas|piscina|piscinas|roof|roofing|reroof|techo|techos|mechanical|hvac|electric|electrical|plumbing|demolition|sign|signage|solar|septic)\b/.test(type))
    return excluded("Fuera del alcance de Iron: piscina, techo, instalación técnica, demolición o señalización.");
  const wholeBuilding = /\bnew (?:single family|sfr|residen(?:ce|tial)|house|home|duplex|townhom|multi family|multifamily|commercial (?:building|construction)|building|shell)\b|\b(?:construccion|vivienda|casa|edificio) nuev[ao]\b/.test(text)
    || /\bnew construction\b/.test(type) && !/\baccessory\b/.test(type);
  if (!wholeBuilding && /\b(pool|pools|spa|spas|piscina|piscinas|re roof|reroof|roofing|roof replacement|replace roof|reemplazo de techo|hvac|air conditioning|water heater|plumbing|demolition|septic|solar panel)\b/.test(description))
    return excluded("Trabajo específico de piscina, techo o instalaciones: no es una oportunidad de exteriores para Iron.");
  if (!wholeBuilding && /\b(kitchen|bathroom|interior|cocina|bano|flooring|drywall|cabinet|countertop|window replacement|replace windows)\b/.test(description))
    return excluded("Remodelación interior o sustitución de ventanas, fuera de la prospección de exteriores.");
  if (!wholeBuilding && /\b(vinyl|pvc|wood|wooden|madera|fiberglass|seawall|shed)\b/.test(text)
    && !/\b(iron|steel|metal|alumin(?:um|io)|hierro|acero)\b/.test(description))
    return excluded("El alcance publicado especifica materiales o estructuras distintos del trabajo de hierro a medida.");
  let category = wholeBuilding ? (/\bcommercial|comercial\b/.test(type) ? "commercial" : "new_home") : "other";
  let base = wholeBuilding ? 78 : 0;
  let why = "Construcción nueva de un edificio o vivienda: posible necesidad de portones, cercas o barandales; alcance por confirmar.";
  if (!wholeBuilding) {
    if (/\b(gate|gates|porton|portones|railing|railings|handrail|handrails|guardrail|guardrails|barandal|barandales|balcony|balconies|balcon|balcones|exterior stair|outdoor stair)\b/.test(text)) {
      base = 94; category = "exterior_metal";
      why = "El permiso menciona portones, barandales, balcones o escaleras exteriores compatibles con Iron.";
    } else if (/\b(fence|fences|fencing|cerca|cercas|pergola|pergolas|carport|patio cover|exterior door|entry gate|structural steel|metal structure)\b/.test(text)) {
      base = 82; category = "exterior_structure";
      why = "Trabajo exterior compatible: revisar medidas, material y disponibilidad del contratista.";
    } else return result("review", "other", 0, "El permiso no demuestra una construcción nueva ni un exterior compatible. No se contacta automáticamente.");
  }
  // Total building valuation is not the ironwork budget. Small explicit ironwork jobs remain useful.
  if (wholeBuilding && permit.value !== null && permit.value < minimumValue)
    return excluded("La construcción nueva está por debajo del valor mínimo configurado.");
  const age = Math.max(0, (now.getTime() - permit.issuedAt.getTime()) / 86400000);
  const score = Math.max(1, Math.min(100, base + (permit.value !== null && permit.value >= 1000000 ? 5 : 0) - Math.floor(age / 15)));
  return result("eligible", category, score, `${why}${permit.value === null ? " Valor no publicado; no se descarta por ese motivo." : ""}`);
}
