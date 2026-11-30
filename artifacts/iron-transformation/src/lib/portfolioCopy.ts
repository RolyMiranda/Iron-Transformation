import { localizedText } from "@/lib/localizedText";

type PortfolioCopy = {
  title?: string | null;
  titleEn?: string | null;
  titleEs?: string | null;
  description?: string | null;
  descriptionEn?: string | null;
  descriptionEs?: string | null;
};

export function portfolioTitle(project: PortfolioCopy, language: "en" | "es", legacySpanishTitle?: string) {
  const localized = language === "es" ? project.titleEs : project.titleEn;
  return localized?.trim() || (language === "es" ? legacySpanishTitle?.trim() : "") || project.title?.trim() || "";
}

export function portfolioDescription(project: PortfolioCopy, language: "en" | "es") {
  const localized = language === "es" ? project.descriptionEs : project.descriptionEn;
  return localized?.trim() || localizedText(project.description, language);
}
