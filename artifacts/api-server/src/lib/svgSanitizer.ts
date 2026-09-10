export function sanitizeSvgPath(path: string | null | undefined): string | null {
  if (!path || typeof path !== "string") return null;
  const trimmed = path.trim();
  if (trimmed.length === 0 || trimmed.length > 5000) return null;
  // Allow only M/L/H/V/C/S/Q/T/A/Z (both cases), digits, space, comma, dot, plus/minus
  const validRegex = /^[mlhvcsqtaz0-9\s,\.\+\-]+$/i;
  if (!validRegex.test(trimmed)) return null;
  return trimmed;
}