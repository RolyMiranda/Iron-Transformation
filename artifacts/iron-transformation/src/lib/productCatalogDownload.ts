const BASE = import.meta.env.BASE_URL?.replace(/\/$/, "") || "";

const productCatalogFilename = "iron-transformation-product-catalog-2026-en.pdf";
const designGalleryFilename = "iron-transformation-design-gallery-2026-en.pdf";

export const PRODUCT_CATALOG_DOWNLOADS = [
  {
    id: "product-catalog",
    downloadName: productCatalogFilename,
    href: `${BASE}/downloads/${productCatalogFilename}`,
    pageTranslationPrefix: "catalog.pdf",
    footerTranslationKey: "footer.catalog_download",
  },
  {
    id: "design-gallery",
    downloadName: designGalleryFilename,
    href: `${BASE}/downloads/${designGalleryFilename}`,
    pageTranslationPrefix: "catalog.gallery_pdf",
    footerTranslationKey: "footer.design_gallery_download",
  },
] as const;

export type ProductCatalogDownloadId = typeof PRODUCT_CATALOG_DOWNLOADS[number]["id"];
