export type SiteLocalized = { en: string; es: string };

export type PublicSiteContent = Record<string, unknown>;

export function siteText(
  content: PublicSiteContent | null | undefined,
  key: string,
  language: "en" | "es",
  fallback: string,
): string {
  const value = content?.[key];
  if (!value || typeof value !== "object") return fallback;
  const record = value as Record<string, unknown>;
  const selected = record[language];
  const alternate = record[language === "en" ? "es" : "en"];
  return typeof selected === "string" && selected.trim()
    ? selected
    : typeof alternate === "string" && alternate.trim()
      ? alternate
      : fallback;
}

export function siteTextList(
  content: PublicSiteContent | null | undefined,
  key: string,
  language: "en" | "es",
): Array<{ title: string; description: string }> {
  const value = content?.[key];
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) => {
    if (!item || typeof item !== "object") return [];
    const record = item as Record<string, unknown>;
    const read = (field: string) => {
      const localized = record[field];
      if (!localized || typeof localized !== "object") return "";
      const localizedRecord = localized as Record<string, unknown>;
      const selected = localizedRecord[language];
      const alternate = localizedRecord[language === "en" ? "es" : "en"];
      return typeof selected === "string" && selected.trim()
        ? selected
        : typeof alternate === "string"
          ? alternate
          : "";
    };
    const title = read("title");
    const description = read("description");
    return title || description ? [{ title, description }] : [];
  });
}