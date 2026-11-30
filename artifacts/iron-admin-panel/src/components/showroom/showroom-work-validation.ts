export function portfolioCollectionForCategory(category: string): string {
  const normalized = category.replace(/([a-z])([A-Z])/g, "$1 $2")
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  if (/\blight|lighting\b|\blumin|\blamp|\bilumin/.test(normalized)) return "lighting";
  if (/gate|porton/.test(normalized)) return "gates";
  if (/door|puerta/.test(normalized)) return "iron-doors";
  if (/fenc|cerca|reja/.test(normalized)) return "fencing";
  if (/rail|barandal/.test(normalized)) return "railings";
  if (/stair|escalera/.test(normalized)) return "stairs";
  return "";
}

type SaveCandidate = {
  files: readonly unknown[];
  pinIds: string[];
  collectionSlug: string;
  installationStatus: string;
  city: string;
  titleEn: string;
  titleEs: string;
  descriptionEn: string;
  descriptionEs: string;
  type: string;
  style: string;
  material: string;
};

export function workSaveBlockers(row: SaveCandidate, availablePinIds: ReadonlySet<string>): string[] {
  const missing: string[] = [];
  if (!row.files.length) missing.push("fotos");
  if (!row.pinIds.length) missing.push("pin del showroom");
  else if (row.pinIds.some((id) => !availablePinIds.has(id))) missing.push("corregir pines que ya no existen");
  if (!row.collectionSlug.trim()) missing.push("portfolio");
  if (row.installationStatus !== "planned" && !row.city.trim()) missing.push("ciudad de instalación");
  for (const [key, label] of [
    ["titleEn", "título en inglés"], ["titleEs", "título en español"],
    ["descriptionEn", "descripción en inglés"], ["descriptionEs", "descripción en español"],
    ["type", "tipo"], ["style", "estilo"], ["material", "material"],
  ] as const) {
    if (!row[key].trim()) missing.push(label);
  }
  return missing;
}
