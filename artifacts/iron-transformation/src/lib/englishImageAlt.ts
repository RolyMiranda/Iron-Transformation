type EnglishImageSource = {
  imageAltEn?: string | null;
  descriptionEn?: string | null;
  description?: string | null;
  nameEn?: string | null;
  titleEn?: string | null;
  name?: string | null;
  title?: string | null;
};

/** Product descriptions stay English regardless of the current UI language. */
export function englishImageAlt(source?: EnglishImageSource | null): string {
  return [
    source?.imageAltEn, source?.descriptionEn, source?.description,
    source?.nameEn, source?.titleEn, source?.name, source?.title,
  ].find((value) => value?.trim())?.trim() || "Custom ironwork by Iron Transformation";
}
