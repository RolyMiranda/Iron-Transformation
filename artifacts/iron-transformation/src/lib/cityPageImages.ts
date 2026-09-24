import type { PortfolioProject } from "@workspace/api-client-react";
import { projectPath } from "@/lib/seoPaths";
import { siteText } from "@/lib/siteContent";
import { portfolioGalleryImages } from "@/lib/portfolioImages";

const VERIFIED_GATE_IMAGE = "/images/gate-hero-verified.jpg";
const VERIFIED_FENCE_IMAGE = "/images/fence-hero-verified.jpeg";
const VERIFIED_DOOR_IMAGE = "/images/door-hero-verified.jpg";

export const CITY_FALLBACK_IMAGES = [
  VERIFIED_GATE_IMAGE,
  "/images/railing-exterior-aluminum.jpg",
  "/images/stairs/modern-geometric-stair-01.jpg",
  VERIFIED_DOOR_IMAGE,
] as const;

export const CITY_SERVICE_IMAGE_FALLBACKS = [
  { slug: "gates", fallback: VERIFIED_GATE_IMAGE },
  { slug: "railings", fallback: CITY_FALLBACK_IMAGES[1] },
  { slug: "iron-doors", fallback: VERIFIED_DOOR_IMAGE },
  { slug: "fencing", fallback: VERIFIED_FENCE_IMAGE },
  { slug: "stairs", fallback: CITY_FALLBACK_IMAGES[2] },
] as const;

export type CityGalleryImage = {
  id: string;
  src: string;
  alt: string;
  title: string;
  type: string;
  location?: string;
  href?: string;
  isLocal: boolean;
  isGate: boolean;
};

type CityAssignment = {
  projectId: number;
  isActive: boolean;
  sortOrder: number;
};

function cityHash(value: string) {
  return value.split("").reduce((hash, character) => ((hash << 5) - hash + character.charCodeAt(0)) | 0, 0) >>> 0;
}

function rotate<T>(items: T[], offset: number) {
  if (!items.length) return items;
  const start = offset % items.length;
  return [...items.slice(start), ...items.slice(0, start)];
}

function normalizeCity(value: string) {
  return value
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

export function isProjectLocalToCity(
  project: Pick<PortfolioProject, "city" | "mapNeighborhood" | "mapAddress">,
  cityName: string,
) {
  const target = normalizeCity(cityName);
  if (!target) return false;
  return [project.city, project.mapNeighborhood, project.mapAddress]
    .filter((value): value is string => Boolean(value?.trim()))
    .some((value) => {
      const location = normalizeCity(value);
      return location === target
        || location.startsWith(`${target},`)
        || location.endsWith(` ${target}`);
    });
}

export function isGateProject(project: Pick<PortfolioProject, "collectionSlugs" | "type" | "title">) {
  return Boolean(
    project.collectionSlugs?.includes("gates")
      || /gate|port[oó]n/i.test(`${project.type ?? ""} ${project.title ?? ""}`),
  );
}

export function siteImage(content: Record<string, unknown>, key: string, fallback: string) {
  const value = content[key];
  return typeof value === "string" && value.trim() ? value : fallback;
}

export function resolveCityPageGallery({
  portfolio,
  activeAssignments,
  isConfigured,
  cityName,
  citySlug,
  heroImageIndex,
  savedContent,
  language,
}: {
  portfolio: PortfolioProject[];
  activeAssignments: CityAssignment[];
  isConfigured: boolean;
  cityName: string;
  citySlug: string;
  heroImageIndex: number;
  savedContent: Record<string, unknown>;
  language: "en" | "es";
}): CityGalleryImage[] {
  if (isConfigured) {
    const selectedProjects = activeAssignments
      .filter((assignment) => assignment.isActive)
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .flatMap((assignment) => {
        const project = portfolio.find((candidate) => candidate.id === assignment.projectId);
        return project ? [project] : [];
      });
    const selected = selectedProjects.flatMap((project) => {
      const imageUrls = portfolioGalleryImages(project);
      return imageUrls.map((src, index) => ({
        id: `${project.id}-${index}-${src}`,
        src,
        alt: `${project.title} custom ironwork by Iron Transformation`,
        title: project.title,
        type: project.type,
        location: project.city === "Multiple Florida locations" ? undefined : project.city,
        href: projectPath(project),
        isLocal: isProjectLocalToCity(project, cityName),
        isGate: isGateProject(project),
      }));
    });
    const seen = new Set<string>();
    const unique = selected.filter((image) => {
      if (!image.src || seen.has(image.src)) return false;
      seen.add(image.src);
      return true;
    });
    if (unique.length) return unique.slice(0, 10);
    const managedHero = typeof savedContent.heroImageUrl === "string" ? savedContent.heroImageUrl : "";
    if (managedHero) {
      return [{
        id: `managed-hero-${citySlug}`,
        src: managedHero,
        alt: siteText(savedContent, "heroImageAlt", language, `${cityName} custom ironwork inspiration`),
        title: cityName,
        type: "Studio reference",
        isLocal: false,
        isGate: false,
      }];
    }
    return CITY_FALLBACK_IMAGES.map((src, index) => ({
      id: `managed-fallback-${index}`,
      src: siteImage(savedContent, `cityGalleryFallback:${index}`, src),
      alt: `${cityName} custom ironwork inspiration`,
      title: "Iron Transformation studio",
      type: "Studio reference",
      isLocal: false,
      isGate: index === 0,
    }));
  }

  const orderedProjects = [...portfolio].sort((a, b) => {
    const aLocal = isProjectLocalToCity(a, cityName);
    const bLocal = isProjectLocalToCity(b, cityName);
    if (aLocal !== bLocal) return aLocal ? -1 : 1;
    const aGate = isGateProject(a);
    const bGate = isGateProject(b);
    if (aGate !== bGate) return aGate ? -1 : 1;
    if (a.isAwarded !== b.isAwarded) return a.isAwarded ? -1 : 1;
    return b.id - a.id;
  });
  const allImages = orderedProjects.flatMap((project) => {
    const imageUrls = portfolioGalleryImages(project);
    return imageUrls.map((src, index) => ({
      id: `${project.id}-${index}-${src}`,
      src,
      alt: `${project.title} custom ironwork by Iron Transformation`,
      title: project.title,
      type: project.type,
      location: project.city === "Multiple Florida locations" ? undefined : project.city,
      href: projectPath(project),
      isLocal: isProjectLocalToCity(project, cityName),
      isGate: isGateProject(project),
    }));
  });
  const seen = new Set<string>();
  const unique = allImages.filter((image) => {
    if (!image.src || seen.has(image.src)) return false;
    seen.add(image.src);
    return true;
  });
  const local = unique.filter((image) => image.isLocal);
  const useLocalSource = local.length >= 3;
  const source = useLocalSource ? local : unique;
  const firstPass = useLocalSource ? source : rotate(source, heroImageIndex + (cityHash(citySlug) % Math.max(source.length, 1)));
  const remaining = rotate(
    unique.filter((image) => !firstPass.slice(0, 10).some((selected) => selected.src === image.src)),
    cityHash(`${citySlug}-fill`) % Math.max(unique.length, 1),
  );
  const selected = [...firstPass, ...remaining].slice(0, 10);

  if (selected.length) return selected;
  return CITY_FALLBACK_IMAGES.map((src, index) => ({
    id: `fallback-${index}`,
    src: siteImage(savedContent, `cityGalleryFallback:${index}`, src),
    alt: `${cityName} custom ironwork inspiration`,
    title: "Iron Transformation",
    type: "Custom ironwork",
    isLocal: false,
    isGate: index === 0,
  }));
}