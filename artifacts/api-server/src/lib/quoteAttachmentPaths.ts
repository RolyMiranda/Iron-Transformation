type QuoteAttachmentRecord = {
  imageUrls?: string[] | null;
  notes?: string | null;
};

const normalizePath = (value: string) => value.trim().replace(/^\/api\/storage(?=\/objects\/)/, "");
// Only the historical quote-upload namespace is allowed as a notes fallback.
// Never turn arbitrary paths or URLs written in customer notes into file access.
const legacyQuoteUpload = /^\/objects\/private\/quote\/[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}\.(?:jpe?g|png|webp|gif|avif|pdf)$/i;

/** Keep explicit attachment indices stable; append previously notes-only uploads. */
export function quoteAttachmentPaths(quote: QuoteAttachmentRecord): string[] {
  const paths = [...(quote.imageUrls ?? [])];
  const seen = new Set(paths.map(normalizePath));
  let customerPhotos = false;
  for (const rawLine of (quote.notes ?? "").split(/\r?\n/)) {
    const line = rawLine.trim();
    if (/^Customer photos:\s*$/i.test(line)) {
      customerPhotos = true;
      continue;
    }
    if (!customerPhotos || !line) continue;
    const path = normalizePath(line);
    if (!legacyQuoteUpload.test(path)) {
      customerPhotos = false;
      continue;
    }
    if (!seen.has(path)) {
      paths.push(path);
      seen.add(path);
    }
  }
  return paths;
}
