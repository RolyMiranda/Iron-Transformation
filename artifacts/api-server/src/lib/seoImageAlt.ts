const UUID_TOKEN = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}|[0-9a-f]{32}/gi;

function stripImageExtension(value: string): string {
  return value.replace(/\.(?:avif|gif|jpe?g|png|svg|webp)$/i, "");
}

function decodedFilename(imageUrl: string): string {
  const filename = imageUrl.split("?")[0].split("/").pop() ?? "";
  try {
    return decodeURIComponent(filename);
  } catch {
    return filename;
  }
}

export function isPlaceholderSeoAlt(altText: string | null | undefined, imageUrl: string): boolean {
  const alt = stripImageExtension((altText ?? "").trim());
  if (!alt) return true;

  const uuidMatches = alt.match(UUID_TOKEN) ?? [];
  const withoutUuid = alt.replace(UUID_TOKEN, "").replace(/[\s._-]+/g, " ").trim();
  const containsUuid = uuidMatches.length > 0;
  UUID_TOKEN.lastIndex = 0;
  if (containsUuid && withoutUuid.length < 18) return true;

  if (/^(?:image|img|photo|picture|product|portfolio|upload|file)(?:\s*\d*)?$/i.test(alt)) {
    return true;
  }

  const filename = decodedFilename(imageUrl);
  const filenameStem = stripImageExtension(filename).replace(/[\s._-]+/g, " ").trim();
  const normalizedAlt = alt.replace(/[\s._-]+/g, " ").trim();
  return Boolean(
    filenameStem &&
    normalizedAlt.toLowerCase() === filenameStem.toLowerCase() &&
    isUuidOnly(stripImageExtension(filename)),
  );
}

export function seoImageFilename(imageUrl: string): string {
  return decodedFilename(imageUrl).replace(/[-_]/g, " ").replace(/\.[^.]+$/, "");
}

function isUuidOnly(value: string): boolean {
  const normalized = stripImageExtension(value).trim();
  return /^(?:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}|[0-9a-f]{32})$/i.test(normalized);
}

export function dedupeSeoImageCandidates<T extends { url: string }>(images: T[]): T[] {
  const byUrl = new Map<string, T>();
  for (const image of images) {
    const url = image.url.trim();
    if (url && !byUrl.has(url)) byUrl.set(url, { ...image, url });
  }
  return [...byUrl.values()];
}
