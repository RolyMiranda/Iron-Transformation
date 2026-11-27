const normalize = (value: string) =>
  value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim();

const TECHNICAL_VALUE_TRANSLATIONS: Record<string, string> = {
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

  return value.replace(/([^,;·]+)([,;·]?)/g, (segment, text: string, separator: string) => {
    const translated = TECHNICAL_VALUE_TRANSLATIONS[normalize(text)] ?? text;
    return `${translated}${separator}`;
  });
}
