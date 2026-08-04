/**
 * Creates readable, lowercase URL segments for public content.
 * Stored slugs are generated once and remain the public identifier.
 */
export function slugify(value: string): string {
  const normalized = value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

  return normalized || "item";
}

export function isLegacyNumericSlug(value: string): boolean {
  return /^\d+$/.test(value);
}