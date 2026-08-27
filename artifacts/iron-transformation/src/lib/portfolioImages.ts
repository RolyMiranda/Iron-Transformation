export type PortfolioImageSource = {
  galleryImages?: readonly string[] | null;
  afterImages?: readonly string[] | null;
  beforeImages?: readonly string[] | null;
};

function firstImage(images: readonly string[] | null | undefined) {
  return images?.find((image) => Boolean(image));
}

/**
 * Returns the image that should represent a portfolio project everywhere a
 * single cover is needed. The main gallery is authoritative; comparison
 * images are intentionally never promoted to a cover.
 */
export function portfolioCoverImage(project: PortfolioImageSource | null | undefined) {
  return firstImage(project?.galleryImages);
}

/**
 * Returns the images used by legacy collection/landing galleries. New
 * projects use their independent main gallery; old projects fall back to the
 * finished images without changing anything in the database.
 */
export function portfolioGalleryImages(project: PortfolioImageSource | null | undefined) {
  const galleryImages = (project?.galleryImages ?? []).filter(Boolean);
  if (galleryImages.length) return galleryImages;
  const afterImages = (project?.afterImages ?? []).filter(Boolean);
  if (afterImages.length) return afterImages;
  return (project?.beforeImages ?? []).filter(Boolean);
}