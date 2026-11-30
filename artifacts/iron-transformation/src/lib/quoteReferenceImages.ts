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

/** Hide only technical references already represented by the visible galleries.
 * Stored notes are never changed; unmatched paths remain visible for diagnosis.
 */
export function quoteDisplayNotes(notes: string | null | undefined, attachments: string[] = []): string {
  const normalize = (value: string) => value.trim().replace(/^\/api\/storage(?=\/objects\/)/, "");
  const rendered = new Set([...attachments, ...quoteReferenceImages(notes)].map(normalize));
  const lines = (notes ?? "").split(/\r?\n/);
  return lines.map((line, index) => {
    if (/^\s*(?:Customer photos|Image URLs):\s*$/i.test(line)) {
      const following = lines.slice(index + 1).filter((value) => value.trim());
      if (following.length && rendered.has(normalize(following[0]))) return "";
    }
    if (rendered.has(normalize(line))) return "";
    const catalog = line.match(/^\s*Catalog image references:\s*(.*)$/i);
    if (catalog && catalog[1].split(/,\s*/).every((value) => rendered.has(normalize(value)))) return "";
    return line.replace(/\s*\|\s*(?:Model )?Image(?: URL)?:\s*([^|]+)/gi, (segment, value: string) => (
      rendered.has(normalize(value)) ? " " : segment
    )).trimEnd();
  }).join("\n").replace(/\n{3,}/g, "\n\n").trim();
}
