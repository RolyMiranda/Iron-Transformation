const normalize = (value: string) =>
  value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim();

const TECHNICAL_VALUE_TRANSLATIONS: Record<string, string> = {
  "balaustre con motivo hexagonal alargado": "Elongated Hexagonal-Motif Baluster",
  "balustre con motivo hexagonal alargado": "Elongated Hexagonal-Motif Baluster",
  "balaustre con volutas opuestas en s": "S-Curve Baluster with Opposing Scrolls",
  "balustre con volutas opuestas en s": "S-Curve Baluster with Opposing Scrolls",
  "balustre decorativo en s con volutas forjadas": "Decorative S-Curve Baluster with Forged Scrolls",
  "barrote ornamental de volutas y zarcillos": "Ornamental Bar with Scrolls and Tendrils",
  "panel decorativo de forja con volutas acorazonadas": "Wrought Iron Panel with Heart-Shaped Scrolls",
  "panel ornamental oval con arcos entrelazados y remates en voluta":
    "Oval Ornamental Panel with Interlaced Arches and Scroll Finials",
  "sin acabado (acero en bruto), oxido natural protector, apto para pintura electrostatica, esmalte anticorrosivo o galvanizado":
    "Unfinished (raw steel); protective natural oxidation; suitable for powder coating, anti-corrosion enamel, or galvanizing.",
  "sin acabado (acero en bruto)": "Unfinished (raw steel)",
  "oxido natural protector": "Protective natural oxidation",
  "apto para pintura electrostatica": "Suitable for powder coating",
  "esmalte anticorrosivo o galvanizado": "Anti-corrosion enamel or galvanizing",
  "pintura electrostatica en polvo": "Powder coating",
  "barniz transparente protector de oxido": "Clear rust-protective coating",
  "patina artesanal con cera para forja": "Hand-applied patina with forge wax",
  "esmalte anticorrosivo negro mate": "Matte black anti-corrosion enamel",
  "acero al carbono": "Carbon steel",
  "hierro macizo": "Solid iron",
  "hierro dulce": "Wrought iron",
  "hierro forjado": "Wrought iron",
  "aluminio": "Aluminum",
  "acero inoxidable": "Stainless steel",
  "acero": "Steel",
  "ancho": "Width",
  "alto": "Height",
  "altura": "Height",
  "profundidad": "Depth",
  "diametro": "Diameter",
  "grosor": "Thickness",
  "espesor": "Thickness",
  "longitud": "Length",
  "largo": "Length",
};

export function translateOrnamentDetail(value: string): string {
  const exact = TECHNICAL_VALUE_TRANSLATIONS[normalize(value)];
  if (exact) return exact;

  const phrases: Array<[RegExp, string]> = [
    [/\bvolutas opuestas\b/gi, "opposing scrolls"],
    [/\barcos entrelazados\b/gi, "interlaced arches"],
    [/\bremates en voluta\b/gi, "scroll finials"],
    [/\bvolutas\b/gi, "scrolls"],
    [/\bvoluta\b/gi, "scroll"],
    [/\bzarcillos\b/gi, "tendrils"],
    [/\bacorazonadas\b/gi, "heart-shaped"],
    [/\balargado\b/gi, "elongated"],
    [/\balargada\b/gi, "elongated"],
    [/\bmotivo\b/gi, "motif"],
    [/\bmotivos\b/gi, "motifs"],
    [/\bdecorativo\b/gi, "decorative"],
    [/\bdecorativa\b/gi, "decorative"],
    [/\bforjadas\b/gi, "forged"],
    [/\bforjada\b/gi, "forged"],
    [/\bforjado\b/gi, "forged"],
    [/\bforja\b/gi, "wrought iron"],
    [/\bbalaustre\b/gi, "baluster"],
    [/\bbalustre\b/gi, "baluster"],
    [/\ben s\b/gi, "S-curve"],
    [/\bcon\b/gi, "with"],
    [/\bdel\b/gi, "of the"],
    [/\bde\b/gi, "of"],
    [/\bla\b/gi, "the"],
    [/\blas\b/gi, "the"],
    [/\bel\b/gi, "the"],
    [/\blos\b/gi, "the"],
    [/\by\b/gi, "and"],
    [/\ben\b/gi, "in"],
  ];
  const translatedPhrases = phrases.reduce(
    (translated, [pattern, replacement]) => translated.replace(pattern, replacement),
    value,
  );

  return translatedPhrases.replace(/([^,;·]+)([,;·]?)/g, (segment, text: string, separator: string) => {
    const leadingWhitespace = text.match(/^\s*/)?.[0] ?? "";
    const trailingWhitespace = text.match(/\s*$/)?.[0] ?? "";
    const core = text.trim();
    const translated = TECHNICAL_VALUE_TRANSLATIONS[normalize(core)] ?? core;
    return `${leadingWhitespace}${translated}${trailingWhitespace}${separator}`;
  });
}

export function englishOrnamentName(value: string): string | null {
  const translated = translateOrnamentDetail(value).trim();
  if (!translated || /\b(con|de|del|la|las|el|los|y|para|en)\b/i.test(translated)) return null;
  return translated;
}
