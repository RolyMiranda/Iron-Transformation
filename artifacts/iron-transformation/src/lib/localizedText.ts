type Language = "en" | "es";

/**
 * Reads legacy portfolio copy that was saved as "EN: ... ES: ...", while
 * also accepting a future JSON-shaped value with en/es keys.
 */
export function localizedText(value: string | null | undefined, language: Language): string {
  if (!value?.trim()) return "";
  const text = value.trim();

  try {
    const parsed = JSON.parse(text) as { en?: unknown; es?: unknown };
    if (parsed && typeof parsed === "object") {
      const selected = parsed[language];
      const fallback = parsed[language === "en" ? "es" : "en"];
      if (typeof selected === "string" && selected.trim()) return selected.trim();
      if (typeof fallback === "string" && fallback.trim()) return fallback.trim();
    }
  } catch {
    // Existing records are plain text, not JSON.
  }

  const enMatch = text.match(/(?:^|\s)EN:\s*([\s\S]*?)(?=\s+ES:\s*|$)/i);
  const esMatch = text.match(/(?:^|\s)ES:\s*([\s\S]*?)$/i);
  const english = enMatch?.[1]?.trim();
  const spanish = esMatch?.[1]?.trim();

  if (language === "es" && spanish) return spanish;
  if (language === "en" && english) return english;
  return english || spanish || text;
}