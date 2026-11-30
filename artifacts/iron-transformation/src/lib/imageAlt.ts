type PublicImageAlt = {
  imageUrl: string;
  altText: string;
};

const BASE = import.meta.env.BASE_URL?.replace(/\/$/, "") || "";
let imageAltsPromise: Promise<Map<string, string>> | null = null;

function loadImageAlts(): Promise<Map<string, string>> {
  if (!imageAltsPromise) {
    imageAltsPromise = fetch(`${BASE}/api/seo/image-alts/public`)
      .then(async (response) => {
        if (!response.ok) return new Map<string, string>();
        const rows = (await response.json()) as PublicImageAlt[];
        return new Map(
          rows
            .filter((row) => row.imageUrl && row.altText)
            .map((row) => [row.imageUrl, row.altText]),
        );
      })
      .catch(() => new Map<string, string>());
  }
  return imageAltsPromise;
}

export async function getManagedImageAlt(imageUrl: string): Promise<string | null> {
  const alts = await loadImageAlts();
  return alts.get(imageUrl) ?? null;
}

export async function getManagedImageAlts(imageUrls: string[]): Promise<Record<string, string>> {
  const alts = await loadImageAlts();
  return Object.fromEntries(
    imageUrls
      .filter((url) => alts.has(url))
      .map((url) => [url, alts.get(url)!]),
  );
}

export function invalidateManagedImageAlts(): void {
  imageAltsPromise = null;
}