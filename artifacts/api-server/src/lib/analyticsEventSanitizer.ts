const QUOTE_FLOW_ID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const SAFE_QUOTE_STAGES = new Set(["project", "contact", "visit", "submission", "submit_error", "unknown"]);
const SAFE_QUOTE_PROJECT_TYPES = new Set([
  "gate",
  "door",
  "rail",
  "railing",
  "fence",
  "balcony",
  "ornament",
  "stairs",
  "stair_railing",
]);
const SAFE_QUOTE_STEPS = new Set([
  "1",
  "2",
  "3",
  "gate_model_recommendation",
  "stair_railing_recommendation",
  "design_recommendation",
]);
const SAFE_QUOTE_METADATA_KEYS = new Set([
  "flow",
  "session_id",
  "quote_flow_id",
  "stage",
  "step",
  "project_type",
  "flow_type",
  "quick_form",
  "appointment_booked",
]);

export function sanitizeQuoteMetadata(
  metadata: Record<string, string | number | boolean | null> | undefined,
): Record<string, string | number | boolean | null> {
  const sanitized: Record<string, string | number | boolean | null> = {};
  for (const [key, value] of Object.entries(metadata ?? {})) {
    if (!SAFE_QUOTE_METADATA_KEYS.has(key)) continue;
    if (key === "session_id" || key === "quote_flow_id") {
      if (typeof value === "string" && QUOTE_FLOW_ID_PATTERN.test(value)) sanitized[key] = value;
      continue;
    }
    if (key === "stage") {
      if (typeof value === "string" && SAFE_QUOTE_STAGES.has(value)) sanitized[key] = value;
      continue;
    }
    if (key === "project_type") {
      if (typeof value !== "string") continue;
      const normalized = value.toLowerCase().trim().replace(/[\s-]+/g, "_");
      if (SAFE_QUOTE_PROJECT_TYPES.has(normalized)) {
        sanitized[key] = normalized === "railing" ? "rail" : normalized === "stairs" ? "stair_railing" : normalized;
      }
      continue;
    }
    if (key === "flow_type") {
      if (typeof value === "string" && ["standard", "direct", "home_quick", "quick_quote"].includes(value)) sanitized[key] = value;
      continue;
    }
    if (key === "step") {
      if ((typeof value === "number" && [1, 2, 3].includes(value)) ||
        (typeof value === "string" && SAFE_QUOTE_STEPS.has(value))) sanitized[key] = value;
      continue;
    }
    if (key === "flow") {
      if (value === "quote") sanitized[key] = value;
      continue;
    }
    if (key === "quick_form" || key === "appointment_booked") {
      if (typeof value === "boolean") sanitized[key] = value;
    }
  }
  return sanitized;
}

export function sanitizeQuotePagePath(pagePath: string | undefined): string | null {
  if (!pagePath) return null;
  const path = pagePath.split("?")[0].split("#")[0].replace(/\/+$/, "") || "/";
  if (path === "/") return "/";
  if (path === "/quote" || path.startsWith("/quote/")) return "/quote";
  if (["/gates", "/stairs", "/fencing", "/iron-doors", "/services"].some((prefix) => path === prefix || path.startsWith(`${prefix}/`))) {
    return "/services";
  }
  return "/other";
}