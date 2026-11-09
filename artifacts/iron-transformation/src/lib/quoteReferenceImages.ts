/** Public catalog references are separate from authenticated visitor uploads. */
export function quoteReferenceImageUrl(value: string): string | null {
  const path = value.trim();
  if (/^https:\/\//i.test(path)) return path;
  if (path.startsWith("/api/storage/objects/") || path.startsWith("/images/")) return path;
  if (path.startsWith("/objects/")) return `/api/storage${path}`;
  if (path.startsWith("images/")) return `/${path}`;
  return null;
}

/** Read the existing notes format, including previously submitted showroom quotes. */
export function quoteReferenceImages(notes?: string | null): string[] {
  const images: string[] = [];
  let legacyImageSection = false;
  for (const rawLine of (notes ?? "").split(/\r?\n/)) {
    const line = rawLine.trim();
    if (/^Image URLs:\s*$/i.test(line)) {
      legacyImageSection = true;
      continue;
    }
    const catalog = line.match(/^Catalog image references:\s*(.*)$/i);
    const model = line.match(/(?:^|\|\s*)(?:Model )?Image(?: URL)?:\s*([^|]+)/i);
    const legacy = legacyImageSection ? quoteReferenceImageUrl(line) : null;
    if (line && !legacy) legacyImageSection = false;
    const values = catalog ? catalog[1].split(/,\s*/) : model ? [model[1]] : legacy ? [legacy] : [];
    for (const value of values) {
      const url = quoteReferenceImageUrl(value);
      if (url && !images.includes(url)) images.push(url);
    }
  }
  return images;
}
