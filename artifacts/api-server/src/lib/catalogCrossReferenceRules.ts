const GENERIC_MATERIALS = new Set([
  "metal",
  "metalwork",
  "mixed",
  "n a",
  "na",
  "none",
  "not specified",
  "other",
  "unspecified",
  "unknown",
  "various",
  "various metals",
]);

export function normalizeCatalogName(value: string | null | undefined): string {
  return (value ?? "")
    .normalize("NFKD")
    .replace(/\p{Diacritic}/gu, "")
    .toLocaleLowerCase("en-US")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

export function normalizedMaterialKeys(value: string | null | undefined): string[] {
  const normalized = normalizeCatalogName(value);
  if (!normalized || GENERIC_MATERIALS.has(normalized)) return [];

  const keys = new Set<string>();
  if (/\b(aluminum|aluminium)\b/.test(normalized)) keys.add("aluminum");
  if (/\biron\b/.test(normalized)) keys.add("iron");
  if (/\bsteel\b/.test(normalized)) keys.add("steel");
  if (/\b(bronze|brass|copper|stainless|glass|wood)\b/.test(normalized)) {
    for (const material of ["bronze", "brass", "copper", "stainless", "glass", "wood"]) {
      if (new RegExp(`\\b${material}\\b`).test(normalized)) keys.add(material);
    }
  }

  return keys.size ? [...keys] : [normalized];
}

export function sharedMaterialKey(
  sourceMaterial: string | null | undefined,
  candidateMaterial: string | null | undefined,
): string | null {
  const sourceKeys = normalizedMaterialKeys(sourceMaterial);
  if (!sourceKeys.length) return null;
  const candidateKeys = new Set(normalizedMaterialKeys(candidateMaterial));
  return sourceKeys.find((key) => candidateKeys.has(key)) ?? null;
}