import type { ProductTechnicalDetails } from "./model";

export type ProductPart = {
  id: "frame" | "panel" | "hardware" | "hinges" | "posts" | "rails" | "infill" | "anchors" | "mount" | "light" | "housing" | "covers";
  title: { en: string; es: string };
  description: { en: string; es: string };
  dx: number;
  dy: number;
  mask: "frame" | "panel" | "hardware" | "hinges" | "posts" | "rails" | "infill" | "anchors" | "mount" | "light" | "housing" | "covers";
};

const part = (
  id: ProductPart["id"],
  titleEn: string,
  titleEs: string,
  descriptionEn: string,
  descriptionEs: string,
  dx: number,
  dy: number,
  mask: ProductPart["mask"] = id,
): ProductPart => ({ id, title: { en: titleEn, es: titleEs }, description: { en: descriptionEn, es: descriptionEs }, dx, dy, mask });

export function productParts(category: string): ProductPart[] {
  const normalized = category.trim().toLowerCase();
  if (normalized.includes("lighting") || normalized.includes("luminaire")) return [
    part("mount", "Mounting plate", "Placa de montaje", "Wall connection; final fasteners depend on the support surface.", "Conexión a la pared; los anclajes finales dependen de la superficie.", -100, -14),
    part("light", "Light unit", "Unidad de luz", "Light source and electrical requirements are confirmed for the project.", "La fuente de luz y los requisitos eléctricos se confirman para el proyecto.", -22, 14),
    part("housing", "Housing", "Cuerpo", "Outer body and visible pattern follow the selected catalog design.", "El cuerpo y el patrón visible siguen el diseño seleccionado del catálogo.", 104, 24),
    part("covers", "Covers", "Tapas", "Covers and access details depend on the final fixture.", "Las tapas y el acceso dependen de la luminaria final.", 14, -72),
  ];
  if (normalized.includes("railing") || normalized.includes("barand")) return [
    part("posts", "Posts", "Postes", "Vertical supports carry the panel; section and mounting depend on the span and substrate.", "Los soportes verticales sostienen el panel; la sección y el montaje dependen del tramo y del soporte.", -90, 12),
    part("rails", "Rails & frame", "Travesaños y marco", "Upper and lower rails join the panel; welded connections remain part of the finished design.", "Los travesaños unen el panel; las uniones soldadas forman parte del diseño terminado.", 6, -75),
    part("infill", "Infill", "Relleno", "The selected model determines the pickets, slats, glass, or ornament.", "El modelo determina los barrotes, lamas, vidrio u ornamentos.", 88, 6),
    part("anchors", "Base connections", "Bases y anclajes", "Base plates and anchors are chosen for the installation surface.", "Las placas y los anclajes se eligen según la superficie de instalación.", 3, 80),
  ];
  if (normalized.includes("fenc") || normalized.includes("cerc")) return [
    part("posts", "Posts", "Postes", "Supports carry the fence sections; spacing depends on the project.", "Los soportes reciben los módulos; la separación depende del proyecto.", -90, 10),
    part("rails", "Rails & frame", "Travesaños y marco", "Frame sections connect each fence bay.", "El marco conecta cada módulo de cerca.", 4, -74),
    part("infill", "Fence infill", "Relleno de cerca", "The actual catalog design determines the visible infill.", "El diseño real del catálogo determina el relleno visible.", 90, 12),
    part("anchors", "Base connections", "Bases y anclajes", "Anchors depend on the post and ground conditions.", "Los anclajes dependen de los postes y del terreno.", 0, 80),
  ];
  if (normalized.includes("stair") || normalized.includes("escalera")) return [
    part("posts", "Support structure", "Estructura portante", "Support and connections are defined for the approved project.", "El soporte y las conexiones se definen para el proyecto aprobado.", -102, 22),
    part("rails", "Treads", "Peldaños", "Tread layout and dimensions are confirmed during project review.", "El trazado y las medidas de los peldaños se confirman al revisar el proyecto.", 12, -64),
    part("infill", "Railing", "Baranda", "The railing is shown as a visual group; spacing and attachment require review.", "La baranda se muestra como grupo visual; las separaciones y fijaciones requieren revisión.", 92, -20),
    part("anchors", "Connections", "Conexiones", "Floor and landing connections depend on the actual supporting structure.", "Las conexiones al piso y al descanso dependen de la estructura real.", -6, 80),
  ];
  return [
    part("frame", "Perimeter frame", "Marco perimetral", "The frame supports the selected design; profile and wall thickness must be confirmed before fabrication.", "El marco sostiene el diseño; el perfil y el espesor deben confirmarse antes de fabricar.", -92, -20),
    part("panel", "Design panel", "Panel de diseño", "The catalog image is retained. Welded or fixed elements are separated only to explain the composition.", "Se conserva la imagen del catálogo. Las piezas soldadas o fijas se separan solo para explicar la composición.", 38, -4),
    part("hardware", "Handle & closure", "Manilla y cierre", "Hardware position follows the reference; final selection is confirmed for the installation.", "La posición sigue la referencia; la selección final se confirma para la instalación.", 120, 25),
    part("hinges", "Hinge connections", "Unión de bisagras", "Hinge type and fixing depend on final dimensions and installation.", "El tipo y la fijación dependen de las medidas finales y la instalación.", -112, 50),
  ];
}

export function formatMeasure(value: number | null | undefined, fromUnit: "in" | "mm", toUnit: "in" | "mm", locale: "en" | "es") {
  if (value == null || !Number.isFinite(value) || value <= 0) return locale === "es" ? "A confirmar" : "To confirm";
  const converted = fromUnit === toUnit ? value : fromUnit === "mm" ? value / 25.4 : value * 25.4;
  return `${new Intl.NumberFormat(locale, { maximumFractionDigits: toUnit === "mm" ? 1 : 2 }).format(converted)} ${toUnit === "in" ? (locale === "es" ? "pulg" : "in") : "mm"}`;
}

function formatCatalogMeasure(value: number | null | undefined, fromUnit: string, toUnit: "in" | "mm", locale: "en" | "es") {
  if (fromUnit === "cm") return formatMeasure(value == null ? null : value * 10, "mm", toUnit, locale);
  if (fromUnit === "in" || fromUnit === "mm") return formatMeasure(value, fromUnit, toUnit, locale);
  return locale === "es" ? "A confirmar" : "To confirm";
}

export function technicalFacts(
  product: { material?: string; finish?: string; technicalSpecs?: { materials?: string[]; finishes?: string[]; dimensions?: { width?: number | null; height?: number | null; depth?: number | null; thickness?: number | null }; units?: string } },
  technical: ProductTechnicalDetails | undefined,
  locale: "en" | "es",
  unit: "in" | "mm",
) {
  const dimensions = technical?.dimensions;
  const catalogUnit = product.technicalSpecs?.units ?? "in";
  const material = (locale === "es" ? technical?.material.es : technical?.material.en)
    || product.material
    || product.technicalSpecs?.materials?.[0]
    || (locale === "es" ? "A confirmar" : "To confirm");
  const finish = (locale === "es" ? technical?.finish.es : technical?.finish.en)
    || product.finish
    || product.technicalSpecs?.finishes?.[0]
    || (locale === "es" ? "A confirmar" : "To confirm");
  const profile = (locale === "es" ? technical?.profile.es : technical?.profile.en) || (locale === "es" ? "A confirmar" : "To confirm");
  const thickness = technical?.thickness ?? product.technicalSpecs?.dimensions?.thickness ?? null;
  return [
    { label: locale === "es" ? "Material" : "Material", value: material },
    { label: locale === "es" ? "Acabado" : "Finish", value: finish },
    { label: locale === "es" ? "Ancho" : "Width", value: dimensions?.width != null ? formatMeasure(dimensions.width, dimensions.unit, unit, locale) : formatCatalogMeasure(product.technicalSpecs?.dimensions?.width, catalogUnit, unit, locale) },
    { label: locale === "es" ? "Alto" : "Height", value: dimensions?.height != null ? formatMeasure(dimensions.height, dimensions.unit, unit, locale) : formatCatalogMeasure(product.technicalSpecs?.dimensions?.height, catalogUnit, unit, locale) },
    { label: locale === "es" ? "Fondo" : "Depth", value: dimensions?.depth != null ? formatMeasure(dimensions.depth, dimensions.unit, unit, locale) : formatCatalogMeasure(product.technicalSpecs?.dimensions?.depth, catalogUnit, unit, locale) },
    { label: locale === "es" ? "Espesor" : "Thickness", value: technical?.thickness != null ? formatMeasure(technical.thickness, technical.thicknessUnit, unit, locale) : formatCatalogMeasure(thickness, catalogUnit, unit, locale) },
    { label: locale === "es" ? "Perfil" : "Profile", value: profile },
  ];
}
