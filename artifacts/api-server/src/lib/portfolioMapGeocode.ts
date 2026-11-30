export interface PortfolioMapLocationSource {
  city?: string | null;
  mapNeighborhood?: string | null;
  mapPostalCodePartial?: string | null;
  mapAddress?: string | null;
}

const locationFields = ["city", "mapNeighborhood", "mapPostalCodePartial", "mapAddress"] as const;

function normalizeAddress(address: string): string {
  return address.trim().replace(/\s+/g, " ").toLocaleLowerCase("en-US");
}

export function portfolioMapGeocodeAddress(location: PortfolioMapLocationSource): string {
  return location.mapAddress?.trim()
    || [location.mapNeighborhood, location.city, location.mapPostalCodePartial]
      .filter((part): part is string => Boolean(part?.trim()))
      .join(", ");
}

export function didPortfolioMapGeocodeTargetChange(
  existing: PortfolioMapLocationSource,
  update: PortfolioMapLocationSource,
): boolean {
  const next = { ...existing };
  for (const field of locationFields) {
    if (update[field] !== undefined) next[field] = update[field];
  }

  return normalizeAddress(portfolioMapGeocodeAddress(existing))
    !== normalizeAddress(portfolioMapGeocodeAddress(next));
}
