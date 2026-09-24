export interface HomePageGalleryImage {
  id: number;
  imageUrl: string;
  altText: string;
  sortOrder: number;
}

export const FALLBACK_HERO = "/images/gate-entrance-01.jpg";
export const FEATURED_PORTON_IMAGE = "/api/storage/objects/uploads/a3cded32-635f-4429-aedd-da77ed01811b";
export const FALLBACK_RAILING = "/images/railing-exterior-aluminum.jpg";
export const FALLBACK_STAIRS = "/images/stairs/modern-geometric-stair-01.jpg";
export const FALLBACK_ORNAMENT = "/images/railing-ornamental-01.jpg";

export const HOME_SERVICE_IMAGE_CONFIGS = [
  {
    slug: "gates",
    projectSlug: "snell-isle-custom-double-driveway-gate",
    collectionSlug: "gates",
    fallback: FEATURED_PORTON_IMAGE,
  },
  {
    slug: "railings",
    projectSlug: "tampa-bay-front-porch-railings",
    collectionSlug: "railings",
    fallback: FALLBACK_RAILING,
  },
  {
    slug: "iron-doors",
    projectSlug: "tampa-bay-classic-ornamental-double-entry-doors",
    collectionSlug: "iron-doors",
    fallback: FALLBACK_ORNAMENT,
  },
  {
    slug: "stairs",
    projectSlug: "tampa-bay-curved-ornamental-staircase",
    collectionSlug: "stairs",
    fallback: FALLBACK_STAIRS,
  },
] as const;

export const FALLBACK_GALLERY: HomePageGalleryImage[] = [
  { id: 9001, imageUrl: "/images/gate-entrance-01.jpg", altText: "Custom iron gate entrance in Florida", sortOrder: 90 },
  { id: 9002, imageUrl: "/images/railing-exterior-aluminum.jpg", altText: "Custom exterior iron railing in Florida", sortOrder: 91 },
  { id: 9003, imageUrl: "/images/stairs/modern-geometric-stair-01.jpg", altText: "Custom iron staircase railing in Florida", sortOrder: 92 },
  { id: 9004, imageUrl: "/images/railing-ornamental-01.jpg", altText: "Ornamental ironwork detail in Florida", sortOrder: 93 },
  { id: 9005, imageUrl: "/images/railing-classic-01.webp", altText: "Classic custom iron railing in Florida", sortOrder: 94 },
  { id: 9006, imageUrl: "/images/railing-detail-01.jpg", altText: "Hand-finished iron railing detail", sortOrder: 95 },
  { id: 9007, imageUrl: "/images/railing-interior-01.jpg", altText: "Interior custom iron railing in Florida", sortOrder: 96 },
];