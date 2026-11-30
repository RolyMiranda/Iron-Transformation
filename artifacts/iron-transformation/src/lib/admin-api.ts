const BASE = import.meta.env.BASE_URL?.replace(/\/$/, "") || "";

export function adminApiUrl(path: string): string {
  return `${BASE}/api${path.startsWith("/") ? path : `/${path}`}`;
}
