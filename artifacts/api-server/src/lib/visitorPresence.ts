import { z } from "zod";

export const PRESENCE_TTL_MS = 90_000;

export const VisitorLocationBody = z.object({
  city: z.string().trim().max(100).optional(),
  region: z.string().trim().max(100).optional(),
  countryCode: z.string().trim().length(2).optional(),
});

export const VisitorPresenceBody = z.object({
  sessionId: z.string().uuid(),
  pagePath: z.string().trim().min(1).max(300).regex(/^\/[^\s]*$/),
  location: VisitorLocationBody.optional(),
});

const FLORIDA_AREA_CITIES: Record<string, string[]> = {
  "Tampa Bay": [
    "tampa",
    "clearwater",
    "st. petersburg",
    "saint petersburg",
    "largo",
    "brandon",
    "riverview",
    "wesley chapel",
    "new port richey",
    "trinity",
    "holiday",
    "palm harbor",
  ],
  Orlando: ["orlando", "kissimmee", "sanford", "winter park", "apopka", "ocoee", "clermont"],
  "Miami / Fort Lauderdale": [
    "miami",
    "fort lauderdale",
    "hollywood",
    "hialeah",
    "coral gables",
    "boca raton",
    "pembroke pines",
    "west palm beach",
  ],
  Jacksonville: ["jacksonville", "st. augustine", "saint augustine", "orange park", "ponte vedra"],
  Sarasota: ["sarasota", "bradenton", "venice", "north port"],
  "Southwest Florida": ["naples", "fort myers", "cape coral", "bonita springs", "estero"],
  Tallahassee: ["tallahassee", "panama city", "gainesville", "pensacola"],
};

export function normalizeLocationArea(location?: z.infer<typeof VisitorLocationBody>): string {
  if (!location) return "unknown";
  const countryCode = location.countryCode?.toUpperCase();
  if (countryCode && countryCode !== "US") return "outside_florida";

  const region = location.region?.toLowerCase().trim();
  const isFlorida = !region || region === "fl" || region === "florida";
  if (!isFlorida) return "outside_florida";

  const city = location.city?.toLowerCase().replace(/\s+/g, " ").trim();
  if (!city) return "florida_other";

  const matchingArea = Object.entries(FLORIDA_AREA_CITIES).find(([, cities]) =>
    cities.some((knownCity) => city === knownCity || city.startsWith(`${knownCity},`)),
  );
  return matchingArea?.[0] ?? "florida_other";
}

export function presenceExpiry(now = Date.now()): Date {
  return new Date(now - PRESENCE_TTL_MS);
}

export interface PresenceSummaryRow {
  currentPath: string;
  locationArea: string;
}

export interface PresenceCount {
  label: string;
  count: number;
}

export function summarizePresence(rows: PresenceSummaryRow[]): {
  activeVisitors: number;
  pages: PresenceCount[];
  locations: PresenceCount[];
} {
  const pageCounts = new Map<string, number>();
  const locationCounts = new Map<string, number>();
  for (const row of rows) {
    pageCounts.set(row.currentPath, (pageCounts.get(row.currentPath) ?? 0) + 1);
    locationCounts.set(row.locationArea, (locationCounts.get(row.locationArea) ?? 0) + 1);
  }

  const sortCounts = (counts: Map<string, number>) =>
    [...counts.entries()]
      .map(([label, count]) => ({ label, count }))
      .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));

  return {
    activeVisitors: rows.length,
    pages: sortCounts(pageCounts),
    locations: sortCounts(locationCounts),
  };
}