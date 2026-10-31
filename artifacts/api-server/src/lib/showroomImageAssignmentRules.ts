export type ShowroomStyle = "modern" | "ornamental" | "ranch";
export type ShowroomFormat = "simple" | "double-leaf" | "panel" | "luminaire" | "staircase";
export type ShowroomStyleFilter = ShowroomStyle | "all";

export const SHOWROOM_AUTO_PUBLISH_CONFIDENCE = 0.7;

export function appendUniqueShowroomPinProducts(existingIds: number[], incomingIds: number[]): number[] {
  return [...new Set([...existingIds, ...incomingIds])];
}

export function showroomStyleMatchesPinFilter(
  style: string | null | undefined,
  styleFilter: ShowroomStyleFilter | string | undefined,
): boolean {
  if (!styleFilter || styleFilter === "all") return true;
  return style?.trim().toLowerCase() === styleFilter.trim().toLowerCase();
}

export function showroomFormatMatchesPin(
  format: ShowroomFormat | null | undefined,
  subcategory: string,
): boolean {
  const normalized = subcategory.trim().toLowerCase().replace(/[^a-z0-9]+/g, " ");
  const isSingleCollection = /\bsingle\b/.test(normalized);
  const isDoubleCollection = /\bdouble\b/.test(normalized);

  if (isSingleCollection) return format === "simple";
  if (isDoubleCollection) return format === "double-leaf";
  return true;
}
