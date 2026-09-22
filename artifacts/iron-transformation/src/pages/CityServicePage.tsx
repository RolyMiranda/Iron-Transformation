import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "wouter";
import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  Check,
  Layers3,
  MapPin,
  Phone,
  Ruler,
  ShieldCheck,
  Sparkles,
  Star,
} from "lucide-react";
import { useGetSiteContentPage, useListPublishedMapProjects } from "@workspace/api-client-react";
import { useSEO } from "@/hooks/useSEO";
import { useTranslation } from "react-i18next";
import { projectPath } from "@/lib/seoPaths";
import { trackEvent } from "@/lib/analytics";
import {
  CITY_DATA,
  DEFAULT_CITY_DATA,
  type CityLandingData,
  type CityLandingVariant,
} from "@/lib/cityLandingData";
import { siteText } from "@/lib/siteContent";
import { portfolioGalleryImages } from "@/lib/portfolioImages";

const BASE = import.meta.env.BASE_URL?.replace(/\/$/, "") || "";

const VERIFIED_GATE_IMAGE = "/images/gate-hero-verified.jpg";
const VERIFIED_FENCE_IMAGE = "/images/fence-hero-verified.jpeg";
const VERIFIED_DOOR_IMAGE = "/images/door-hero-verified.jpg";

const FALLBACK_IMAGES = [
  VERIFIED_GATE_IMAGE,
  "/images/railing-exterior-aluminum.jpg",
  "/images/stairs/modern-geometric-stair-01.jpg",
  VERIFIED_DOOR_IMAGE,
];

type GalleryImage = {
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

const SERVICE_CARDS = [
  {
    number: "01",
    title: "Custom Iron Gates",
    titleEs: "Portones de Hierro a Medida",
    detail: "Driveway, pedestrian, and garden entrances",
    detailEs: "Entradas vehiculares, peatonales y de jardín",
    href: "/gates",
    collection: "gates",
    fallback: VERIFIED_GATE_IMAGE,
  },
  {
    number: "02",
    title: "Custom Iron Railings",
    titleEs: "Barandas de Hierro a Medida",
    detail: "Hand-finished stairs, balconies, and porches",
    detailEs: "Escaleras, balcones y porches trabajados a mano",
    href: "/railings",
    collection: "railings",
    fallback: FALLBACK_IMAGES[1],
  },
  {
    number: "03",
    title: "Custom Iron Entry Doors",
    titleEs: "Puertas de Entrada de Hierro",
    detail: "Statement doors designed around the opening",
    detailEs: "Puertas protagonistas diseñadas para tu abertura",
    href: "/iron-doors",
    collection: "iron-doors",
    fallback: VERIFIED_DOOR_IMAGE,
  },
  {
    number: "04",
    title: "Custom Iron Fencing",
    titleEs: "Cercas de Hierro a Medida",
    detail: "Perimeter systems with architectural rhythm",
    detailEs: "Sistemas perimetrales con ritmo arquitectónico",
    href: "/fencing",
    collection: "fencing",
    fallback: VERIFIED_FENCE_IMAGE,
  },
  {
    number: "05",
    title: "Custom Stair Railings & Ironwork",
    titleEs: "Barandas y Hierro para Escaleras",
    detail: "Measured handrails and architectural detail",
    detailEs: "Barandas medidas y detalles arquitectónicos",
    href: "/stairs",
    collection: "stairs",
    fallback: FALLBACK_IMAGES[2],
  },
];

const VARIANT_STYLES: Record<
  CityLandingVariant,
  {
    background: string;
    ink: string;
    muted: string;
    line: string;
    accent: string;
    soft: string;
    dark: boolean;
  }
> = {
  coastal: {
    background: "#e9efeb",
    ink: "#183c40",
    muted: "#607477",
    line: "#c7d6d2",
    accent: "#c8794c",
    soft: "#d9e5df",
    dark: false,
  },
  urban: {
    background: "#292a26",
    ink: "#f4eee3",
    muted: "#b8b3a8",
    line: "#4d4d46",
    accent: "#dc8b4e",
    soft: "#353630",
    dark: true,
  },
  estate: {
    background: "#efe9dd",
    ink: "#302b25",
    muted: "#777066",
    line: "#d5c9b7",
    accent: "#a97840",
    soft: "#e5dccd",
    dark: false,
  },
  heritage: {
    background: "#f1e9dc",
    ink: "#392d28",
    muted: "#806f65",
    line: "#d7c8b8",
    accent: "#a6553e",
    soft: "#e8dbcb",
    dark: false,
  },
  modern: {
    background: "#e8e7e1",
    ink: "#202a2a",
    muted: "#647070",
    line: "#c9d0cd",
    accent: "#b96543",
    soft: "#d9dfdc",
    dark: false,
  },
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

function isProjectLocalToCity(
  project: { city?: string | null; mapNeighborhood?: string | null; mapAddress?: string | null },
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

function isGateProject(project: { collectionSlugs?: string[]; type?: string; title?: string }) {
  return Boolean(
    project.collectionSlugs?.includes("gates")
      || /gate|port[oó]n/i.test(`${project.type ?? ""} ${project.title ?? ""}`),
  );
}

function copyFor(city: CityLandingData, isSpanish: boolean) {
  return {
    intro: isSpanish ? city.introEs : city.intro,
    headline: isSpanish ? city.headlineEs : city.headline,
    accent: isSpanish ? city.accentEs : city.accent,
    context: isSpanish ? city.contextEs : city.context,
    localLabel: isSpanish ? `Trabajo instalado en ${city.name}` : `Installed work in ${city.name}`,
    galleryLabel: isSpanish ? "Galería del estudio" : "Studio gallery",
    galleryFallback: isSpanish
      ? `Todavía no hay proyectos completados y publicados en el mapa con etiqueta de ${city.name}. Estas imágenes son referencias del estudio, no instalaciones locales.`
      : `There are not yet completed, map-published projects tagged to ${city.name}. These images are studio references, not local installations.`,
  };
}

function CityServicePage() {
  const { city: citySlug = "tampa" } = useParams<{ city: string }>();
  const baseCity = CITY_DATA[citySlug.toLowerCase()] ?? {
    ...DEFAULT_CITY_DATA,
    name: citySlug.replace(/-/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase()),
  };
  const { i18n } = useTranslation();
  // Local landing galleries use the same public source of truth as the map:
  // completed, explicitly published, and geocoded projects only.
  const { data: portfolio = [], isLoading } = useListPublishedMapProjects();
  const { data: savedPage } = useGetSiteContentPage(citySlug.toLowerCase());
  const [businessPhone, setBusinessPhone] = useState("+1 813 797 2316");
  const isSpanish = i18n.language?.startsWith("es") ?? false;
  const language = isSpanish ? "es" : "en";
  const savedContent = (savedPage?.page?.content ?? {}) as Record<string, unknown>;
  const isConfigured = savedPage?.configured === true;
  const city = useMemo<CityLandingData>(
    () => ({
      ...baseCity,
      name: siteText(savedContent, "cityName", language, baseCity.name),
      county: siteText(savedContent, "county", language, baseCity.county),
      intro: siteText(savedContent, "intro", language, baseCity.intro),
      introEs: siteText(savedContent, "intro", "es", baseCity.introEs),
      headline: siteText(savedContent, "headline", language, baseCity.headline),
      headlineEs: siteText(savedContent, "headline", "es", baseCity.headlineEs),
      accent: siteText(savedContent, "accent", language, baseCity.accent),
      accentEs: siteText(savedContent, "accent", "es", baseCity.accentEs),
      context: siteText(savedContent, "context", language, baseCity.context),
      contextEs: siteText(savedContent, "context", "es", baseCity.contextEs),
      variant: (typeof savedContent.variant === "string" && savedContent.variant in VARIANT_STYLES
        ? savedContent.variant
        : baseCity.variant) as CityLandingVariant,
    }),
    [baseCity, language, savedContent],
  );
  const styles = VARIANT_STYLES[city.variant];
  const copy = copyFor(city, isSpanish);
  const activeAssignments = savedPage?.assignments?.filter((assignment) => assignment.isActive).sort((a, b) => a.sortOrder - b.sortOrder) ?? [];

  useEffect(() => {
    fetch(`${BASE}/api/seo/business-profile`)
      .then((response) => (response.ok ? response.json() : null))
      .then((profile) => {
        if (profile?.businessPhone) setBusinessPhone(profile.businessPhone);
      })
      .catch(() => undefined);
  }, []);

  const phoneHref = `tel:${businessPhone.replace(/[^\d+]/g, "")}`;

  const gallery = useMemo<GalleryImage[]>(() => {
    if (isConfigured) {
      const selectedProjects = activeAssignments.flatMap((assignment) => {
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
          isLocal: isProjectLocalToCity(project, city.name),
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
          alt: siteText(savedContent, "heroImageAlt", language, `${city.name} custom ironwork inspiration`),
          title: city.name,
          type: "Studio reference",
          isLocal: false,
          isGate: false,
        }];
      }
      return FALLBACK_IMAGES.map((src, index) => ({
        id: `managed-fallback-${index}`,
        src,
        alt: `${city.name} custom ironwork inspiration`,
        title: "Iron Transformation studio",
        type: "Studio reference",
        isLocal: false,
        isGate: index === 0,
      }));
    }
    const orderedProjects = [...portfolio].sort((a, b) => {
      const aLocal = isProjectLocalToCity(a, city.name);
      const bLocal = isProjectLocalToCity(b, city.name);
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
        isLocal: isProjectLocalToCity(project, city.name),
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
    const firstPass = useLocalSource ? source : rotate(source, city.heroImageIndex + (cityHash(citySlug) % Math.max(source.length, 1)));
    const remaining = rotate(
      unique.filter((image) => !firstPass.slice(0, 10).some((selected) => selected.src === image.src)),
      cityHash(`${citySlug}-fill`) % Math.max(unique.length, 1),
    );
    const selected = [...firstPass, ...remaining].slice(0, 10);

    if (selected.length) return selected;
    return FALLBACK_IMAGES.map((src, index) => ({
      id: `fallback-${index}`,
      src,
      alt: `${city.name} custom ironwork inspiration`,
      title: "Iron Transformation",
      type: "Custom ironwork",
      isLocal: false,
      isGate: index === 0,
    }));
  }, [activeAssignments, city, city.name, city.heroImageIndex, citySlug, isConfigured, language, portfolio, savedContent]);

  const localProjectCount = useMemo(
    () => isConfigured
      ? gallery.filter((image) => image.isLocal).length
       : portfolio.filter((project) => isProjectLocalToCity(project, city.name)).length,
    [city.name, gallery, isConfigured, portfolio],
  );
  const hasLocalProjects = localProjectCount > 0;

  const serviceCards = useMemo(
    () => SERVICE_CARDS.map((service) => {
      const project = portfolio.find(
        (candidate) => candidate.collectionSlugs?.includes(service.collection) && portfolioGalleryImages(candidate)[0],
      );
      return {
        ...service,
        image: portfolioGalleryImages(project)[0] ?? service.fallback,
        featured: service.collection === "gates",
      };
    }),
    [portfolio],
  );

  const handlePhoneClick = () => trackEvent("phone_click", { page_source: `services/${citySlug}`, city: city.name });

  useSEO({
    title: (isSpanish ? savedPage?.page?.seoTitleEs : savedPage?.page?.seoTitleEn) || `Custom Ironwork in ${city.name}, FL — ${city.headline}`,
    description: (isSpanish ? savedPage?.page?.seoDescriptionEs : savedPage?.page?.seoDescriptionEn) || `${city.intro} ${city.context}`,
    seoSlug: `services/${citySlug}`,
    language,
  });

  const callLabel = isSpanish ? "Llamar por cotización gratis" : "Call for a free estimate";
  const quoteLabel = isSpanish ? "Iniciar cotización" : "Start a project";
  const servicesLabel = isSpanish ? "Lo que hacemos" : "What we make";
  const gatesLabel = isSpanish ? "Portones · especialidad del estudio" : "Gates · the studio specialty";
  const processLabel = isSpanish ? "Cómo trabajamos" : "How the studio works";
  const process = isSpanish
    ? [
        ["01", "Visita y medidas", "Revisamos la abertura, el uso diario y el carácter de tu propiedad."],
        ["02", "Diseño y cotización", "Convertimos la idea en un alcance claro, con materiales y acabado."],
        ["03", "Fabricación e instalación", "Un mismo equipo lleva la pieza desde el taller hasta tu propiedad."],
      ]
    : [
        ["01", "Visit and measure", "We review the opening, daily use, and character of your property."],
        ["02", "Design and estimate", "We turn the idea into a clear scope with the right material and finish."],
        ["03", "Fabricate and install", "One accountable team carries the piece from the shop to your property."],
      ];

  const heroImage = gallery.find((image) => image.isGate) ?? gallery[0];
  const heroSecondary = gallery.filter((image) => image.id !== heroImage?.id).slice(0, 4);
  const isDedicatedLocalSelection = isConfigured && gallery.length > 0 && gallery.every((image) => image.isLocal);
  const studioSelectionLabel = isSpanish ? "Selección del estudio" : "Studio selection";
  const heroWorkLabel = isDedicatedLocalSelection ? copy.localLabel : studioSelectionLabel;
  const galleryLabel = hasLocalProjects
    ? (isSpanish ? "Trabajo completado publicado en el mapa" : "Map-published completed work")
    : copy.galleryLabel;
  const galleryHeading = isDedicatedLocalSelection
    ? (isSpanish ? `Trabajo para ${city.name}` : `Work for ${city.name}`)
    : isConfigured
      ? (isSpanish ? `Selección para ${city.name}` : `Selected work for ${city.name}`)
      : (isSpanish ? `Inspiración para ${city.name}` : `Studio selection for ${city.name}`);
  const heroImageAlt = heroImage
    ? `${heroImage.title} custom ironwork ${isDedicatedLocalSelection ? `installed in ${city.name}` : `selected as ${city.name} studio inspiration`}`
    : "";

  return (
    <main
      className="min-h-screen overflow-hidden pb-16"
      style={{ background: styles.background, color: styles.ink }}
      data-testid={`city-landing-${citySlug}`}
    >
      <div className="mx-auto max-w-[1480px] px-5 pt-8 sm:px-10 lg:px-16">
        <Link
          href="/gates"
          className="group inline-flex items-center gap-3 border px-4 py-3 text-[10px] font-bold uppercase tracking-[0.2em] transition-colors hover:text-white"
          style={{ borderColor: styles.accent, color: styles.accent }}
        >
          <span className="h-1.5 w-1.5 rounded-full" style={{ background: styles.accent }} aria-hidden="true" />
          {gatesLabel}
          <ArrowUpRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
        </Link>
      </div>
      {/* The hero changes composition by city archetype instead of repeating one template. */}
      {city.variant === "urban" ? (
        <section className="relative min-h-[calc(100vh-80px)] px-5 pb-10 pt-28 sm:px-10 lg:px-16" data-testid="section-city-hero">
          <div className="mx-auto grid max-w-[1480px] gap-8 lg:grid-cols-[0.8fr_1.2fr] lg:items-end">
            <div className="relative z-10 pb-4 lg:pb-16" style={{ color: styles.ink }}>
              <div className="mb-8 flex items-center gap-3 text-[10px] font-bold uppercase tracking-[0.24em]" style={{ color: styles.accent }}>
                <span className="h-px w-10" style={{ background: styles.accent }} />
                {city.county} · Florida
              </div>
              <h1 className="max-w-3xl font-semibold uppercase leading-[0.83] tracking-[-0.075em]" style={{ color: styles.ink, fontSize: "clamp(54px, 8vw, 132px)" }}>
                {city.name}
                <br />
                <span style={{ color: styles.accent }}>{isSpanish ? "en hierro." : "in iron."}</span>
              </h1>
              <p className="mt-8 max-w-md text-lg leading-relaxed" style={{ color: styles.muted }}>{copy.intro}</p>
              <div className="mt-8 flex flex-wrap gap-3">
                <a href={phoneHref} onClick={handlePhoneClick} className="inline-flex min-h-14 items-center gap-3 px-6 text-[10px] font-bold uppercase tracking-[0.18em]" style={{ background: styles.accent, color: "#fff" }}>
                  <Phone className="h-4 w-4" /> {callLabel}
                </a>
                <Link href={`/quote?city=${encodeURIComponent(city.name)}`} className="inline-flex min-h-14 items-center gap-3 border px-6 text-[10px] font-bold uppercase tracking-[0.18em]" style={{ borderColor: styles.line }}>
                  {quoteLabel} <ArrowUpRight className="h-4 w-4" />
                </Link>
              </div>
            </div>
            <div className="relative grid grid-cols-[1.35fr_0.65fr] gap-2 lg:min-h-[680px]">
              <div className="relative min-h-[500px] overflow-hidden" style={{ background: styles.soft }}>
                 {heroImage && <img src={heroImage.src} alt={`${heroImage.title} custom ironwork installed in ${city.name}`} className="h-full w-full object-contain grayscale-[8%]" width={1400} height={1000} decoding="async" fetchPriority="high" />}
                <div className="absolute bottom-0 left-0 p-5 text-[10px] font-bold uppercase tracking-[0.18em] text-white" style={{ textShadow: "0 1px 12px #000" }}>{heroImage?.title}</div>
              </div>
              <div className="grid gap-2">
                {heroSecondary.slice(0, 3).map((image) => (
                  <div key={image.id} className="relative min-h-[150px] overflow-hidden" style={{ background: styles.soft }}>
                     <img src={image.src} alt={image.alt} className="h-full w-full object-contain" width={800} height={1000} loading="lazy" decoding="async" />
                  </div>
                ))}
              </div>
            </div>
          </div>
          <div className="mx-auto mt-10 flex max-w-[1480px] items-center justify-between border-t pt-5 text-[10px] font-bold uppercase tracking-[0.18em]" style={{ borderColor: styles.line, color: styles.muted }}>
            <span>{copy.accent}</span>
            <ArrowDownRight className="h-5 w-5" style={{ color: styles.accent }} />
          </div>
        </section>
      ) : city.variant === "heritage" ? (
        <section className="relative px-5 pb-14 pt-28 sm:px-10 lg:px-16" data-testid="section-city-hero">
          <div className="mx-auto max-w-[1380px] lg:grid lg:grid-cols-[80px_0.9fr_1.1fr] lg:gap-12">
            <div className="hidden items-start justify-center border-r pt-2 lg:flex" style={{ borderColor: styles.line }}>
              <span className="text-[10px] font-bold uppercase tracking-[0.3em]" style={{ color: styles.accent, writingMode: "vertical-rl" }}>{city.name} / {city.county}</span>
            </div>
            <div className="flex flex-col justify-center pb-10 lg:pb-16" style={{ color: styles.ink }}>
              <div className="mb-7 text-[10px] font-bold uppercase tracking-[0.22em]" style={{ color: styles.muted }}>Iron Transformation · Florida</div>
              <h1 className="max-w-2xl font-semibold leading-[0.84] tracking-[-0.07em]" style={{ color: styles.ink, fontFamily: "Georgia, 'Times New Roman', serif", fontSize: "clamp(54px, 7vw, 112px)" }}>
                {copy.headline}
                <br />
                <em style={{ color: styles.accent }}>{city.name}</em>
              </h1>
              <p className="mt-8 max-w-lg text-lg leading-relaxed" style={{ color: styles.muted }}>{copy.intro}</p>
              <div className="mt-8 flex flex-wrap items-center gap-5">
                <a href={phoneHref} onClick={handlePhoneClick} className="inline-flex min-h-14 items-center gap-3 px-7 text-[10px] font-bold uppercase tracking-[0.2em]" style={{ background: styles.ink, color: styles.background }}>
                  <Phone className="h-4 w-4" /> {callLabel}
                </a>
                <Link href="#city-gallery" className="text-[10px] font-bold uppercase tracking-[0.2em]" style={{ color: styles.accent }}>
                  {isSpanish ? "Ver el trabajo" : "See the work"} <ArrowRight className="ml-2 inline h-4 w-4" />
                </Link>
              </div>
            </div>
             <div className="relative grid grid-cols-[1.3fr_0.7fr] gap-3">
               <Link href={heroImage?.href ?? "/portfolio"} className="group relative block min-h-[550px] overflow-hidden border-[10px] border-double" style={{ borderColor: styles.accent, background: styles.soft }}>
                  {heroImage && <img src={heroImage.src} alt={heroImageAlt} className="h-full w-full object-contain transition-transform duration-700 group-hover:scale-[1.01]" width={1400} height={1000} decoding="async" fetchPriority="high" />}
                 {heroImage && (
                   <div className="absolute inset-x-0 bottom-0 p-5 text-white" style={{ background: "linear-gradient(transparent, rgba(20,20,18,.86))" }}>
                      <div className="text-[9px] font-bold uppercase tracking-[0.18em]" style={{ color: styles.accent }}>{heroWorkLabel}</div>
                     <div className="mt-1 text-sm font-semibold uppercase tracking-[0.08em]">{heroImage.title}</div>
                   </div>
                 )}
               </Link>
              <div className="flex flex-col justify-end gap-3 pb-8">
                {heroSecondary.slice(0, 2).map((image) => (
                  <div key={image.id} className="aspect-[3/4] overflow-hidden" style={{ background: styles.soft }}>
                     <img src={image.src} alt={image.alt} className="h-full w-full object-contain" width={800} height={1000} loading="lazy" decoding="async" />
                  </div>
                ))}
                <span className="text-[10px] font-bold uppercase tracking-[0.18em]" style={{ color: styles.muted }}>{copy.accent}</span>
              </div>
            </div>
          </div>
        </section>
      ) : (
        <section className={`relative px-5 pb-14 pt-28 sm:px-10 lg:px-16 ${city.variant === "coastal" ? "lg:pt-32" : ""}`} data-testid="section-city-hero">
          <div className="mx-auto max-w-[1480px]">
            <div className={`grid gap-8 ${city.variant === "coastal" ? "lg:grid-cols-[0.72fr_1.28fr] lg:items-center" : "lg:grid-cols-[1fr_1fr] lg:items-end"}`}>
              <div className="relative z-10 max-w-3xl" style={{ color: styles.ink }}>
                <div className="mb-8 flex flex-wrap items-center gap-3 text-[10px] font-bold uppercase tracking-[0.23em]" style={{ color: styles.accent }}>
                  <MapPin className="h-4 w-4" /> {city.name} · {city.county}
                </div>
                <h1 className={`${city.variant === "coastal" ? "max-w-xl" : "max-w-2xl"} font-semibold uppercase leading-[0.84] tracking-[-0.075em]`} style={{ color: styles.ink, fontSize: "clamp(55px, 8vw, 126px)" }}>
                  {city.variant === "coastal" ? (
                    <>
                      {isSpanish ? "Herrería" : "Ironwork"}<br />
                      <span style={{ color: styles.accent }}>{isSpanish ? "junto al mar." : "by the water."}</span>
                    </>
                  ) : (
                    <>
                      {city.name}<br />
                      <span style={{ color: styles.accent }}>{isSpanish ? "hecho a medida." : "made to measure."}</span>
                    </>
                  )}
                </h1>
                <p className="mt-8 max-w-lg text-lg leading-relaxed" style={{ color: styles.muted }}>{copy.intro}</p>
                <div className="mt-8 flex flex-wrap gap-3">
                  <a href={phoneHref} onClick={handlePhoneClick} className="inline-flex min-h-14 items-center gap-3 px-7 text-[10px] font-bold uppercase tracking-[0.18em]" style={{ background: styles.accent, color: "#fff" }}>
                    <Phone className="h-4 w-4" /> {callLabel}
                  </a>
                  <Link href={`/quote?city=${encodeURIComponent(city.name)}`} className="inline-flex min-h-14 items-center gap-3 border px-7 text-[10px] font-bold uppercase tracking-[0.18em]" style={{ borderColor: styles.line }}>
                    {quoteLabel} <ArrowRight className="h-4 w-4" />
                  </Link>
                </div>
              </div>
              <div className={`relative ${city.variant === "coastal" ? "lg:pl-10" : "lg:pb-2"}`}>
                <div className={`grid gap-2 ${city.variant === "coastal" ? "grid-cols-[1.5fr_0.8fr]" : "grid-cols-[1.15fr_0.85fr]"}`}>
                  <Link href={heroImage?.href ?? "/portfolio"} className="group relative block min-h-[500px] overflow-hidden" style={{ background: styles.soft }}>
                  {heroImage && <img src={heroImage.src} alt={heroImageAlt} className="h-full w-full object-contain transition-transform duration-700 group-hover:scale-[1.01]" width={1400} height={1000} decoding="async" fetchPriority="high" />}
                    {heroImage && (
                      <div className="absolute inset-x-0 bottom-0 p-5 text-white" style={{ background: "linear-gradient(transparent, rgba(20,20,18,.86))" }}>
                        <div className="text-[9px] font-bold uppercase tracking-[0.18em]" style={{ color: styles.accent }}>{heroWorkLabel}</div>
                        <div className="mt-1 text-sm font-semibold uppercase tracking-[0.08em]">{heroImage.title}</div>
                      </div>
                    )}
                  </Link>
                  <div className="grid gap-2">
                    {heroSecondary.slice(0, 2).map((image) => (
                      <div key={image.id} className="min-h-[245px] overflow-hidden" style={{ background: styles.soft }}>
                        <img src={image.src} alt={image.alt} className="h-full w-full object-cover" width={800} height={1000} loading="lazy" decoding="async" />
                      </div>
                    ))}
                    <div className="flex items-center justify-center p-5 text-center text-[10px] font-bold uppercase tracking-[0.18em]" style={{ background: styles.accent, color: "#fff" }}>
                      {copy.accent}
                    </div>
                  </div>
                </div>
              </div>
            </div>
            <div className="mt-10 flex flex-wrap items-center justify-between gap-4 border-t pt-5 text-[10px] font-bold uppercase tracking-[0.18em]" style={{ borderColor: styles.line, color: styles.muted }}>
              <span>{isSpanish ? "Diseño · Fabricación · Instalación" : "Design · Fabrication · Installation"}</span>
              <span className="flex items-center gap-2"><Check className="h-4 w-4" style={{ color: styles.accent }} /> {isSpanish ? "Cotización gratis" : "Free quote"}</span>
            </div>
          </div>
        </section>
      )}

      {/* Unique city statement */}
      <section className="border-y px-5 py-16 sm:px-10 lg:px-16" style={{ borderColor: styles.line, background: styles.soft }} data-testid="section-city-context">
        <div className="mx-auto grid max-w-[1200px] gap-8 md:grid-cols-[0.35fr_1fr] md:items-start">
          <div className="text-[10px] font-bold uppercase tracking-[0.22em]" style={{ color: styles.accent }}>
            {city.name}<br />{city.county}
          </div>
          <div>
            <p className="max-w-4xl text-[clamp(26px,4vw,55px)] leading-[1.02] tracking-[-0.04em]" style={{ fontFamily: "Georgia, 'Times New Roman', serif" }}>{copy.context}</p>
            <div className="mt-7 flex flex-wrap gap-x-6 gap-y-3 text-[10px] font-bold uppercase tracking-[0.16em]" style={{ color: styles.muted }}>
              <span className="inline-flex items-center gap-2"><Ruler className="h-4 w-4" style={{ color: styles.accent }} /> {isSpanish ? "Medido para tu propiedad" : "Measured for your property"}</span>
              <span className="inline-flex items-center gap-2"><ShieldCheck className="h-4 w-4" style={{ color: styles.accent }} /> {isSpanish ? "Acabado para Florida" : "Finished for Florida"}</span>
              <span className="inline-flex items-center gap-2"><Layers3 className="h-4 w-4" style={{ color: styles.accent }} /> {isSpanish ? "Un estudio responsable" : "One accountable studio"}</span>
            </div>
          </div>
        </div>
      </section>

      {/* Gallery: local work where available, otherwise transparent studio inspiration. */}
      <section id="city-gallery" className="scroll-mt-24 px-5 py-20 sm:px-10 lg:px-16" data-testid="section-city-gallery">
        <div className="mx-auto max-w-[1480px]">
          <div className="mb-10 flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
            <div>
              <div className="mb-3 text-[10px] font-bold uppercase tracking-[0.22em]" style={{ color: styles.accent }}>{galleryLabel}</div>
              <h2 className="text-[clamp(40px,6vw,84px)] font-semibold uppercase leading-[0.86] tracking-[-0.07em]">
                {galleryHeading}
              </h2>
            </div>
            <div className="max-w-sm text-sm leading-relaxed" style={{ color: styles.muted }}>
              {isLoading
                ? (isSpanish ? "Cargando fotografías del estudio…" : "Loading studio photography…")
                : hasLocalProjects
                  ? `${localProjectCount} ${isSpanish ? "proyecto(s) etiquetado(s) en esta ciudad." : "project(s) tagged in this city."}`
                   : isConfigured
                  ? (isSpanish
                      ? `Una selección del estudio para mostrar posibilidades de diseño; no representa instalaciones locales de ${city.name}.`
                      : `A studio selection showing design possibilities; it is not presented as local installation work in ${city.name}.`)
                     : copy.galleryFallback}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 md:grid-cols-4" data-testid="city-gallery-grid">
            {gallery.map((image, index) => (
              <Link
                key={image.id}
                href={image.href ?? "/portfolio"}
                className={`group relative overflow-hidden ${index === 0 ? "col-span-2 row-span-2 aspect-square md:col-span-2 md:aspect-auto" : "aspect-[4/5]"}`}
                style={{ background: styles.soft }}
                data-testid={`city-gallery-image-${index}`}
              >
                <img
                  src={image.src}
                  alt={`${image.alt} in ${city.name}`}
                   className="h-full w-full object-contain transition duration-700 group-hover:scale-105"
                  loading={index < 4 ? "eager" : "lazy"}
                  decoding="async"
                  width={900}
                  height={900}
                />
                <div className="absolute inset-x-0 bottom-0 translate-y-full p-4 transition-transform duration-300 group-hover:translate-y-0" style={{ background: "linear-gradient(transparent, rgba(20,20,18,.92))" }}>
                  <div className="pt-6 text-[9px] font-bold uppercase tracking-[0.18em] text-white">{image.title}</div>
                  <div className="mt-1 text-[9px] uppercase tracking-[0.14em] text-white/60">{image.location ?? image.type}</div>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Same service family as Home, localized to this city's intent. */}
      <section className="border-y px-5 py-20 sm:px-10 lg:px-16" style={{ borderColor: styles.line, background: styles.soft }} data-testid="section-city-services">
        <div className="mx-auto max-w-[1480px]">
          <div className="mb-10 flex items-end justify-between gap-6">
            <div>
              <div className="mb-3 text-[10px] font-bold uppercase tracking-[0.22em]" style={{ color: styles.accent }}>{servicesLabel}</div>
              <h2 className="max-w-3xl text-[clamp(38px,6vw,78px)] font-semibold uppercase leading-[0.86] tracking-[-0.07em]">
                {isSpanish ? `Piezas para ${city.name}` : `Pieces for ${city.name}`}
              </h2>
            </div>
            <ArrowDownRight className="hidden h-10 w-10 md:block" style={{ color: styles.accent }} />
          </div>
           <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-5">
            {serviceCards.map((service) => (
              <Link key={service.number} href={service.href} className={`group relative overflow-hidden ${service.featured ? "min-h-[430px] sm:col-span-2 lg:col-span-2" : "min-h-[330px]"}`} style={{ background: styles.ink }} data-testid={`city-service-card-${service.collection}`}>
                <img src={service.image} alt={`${isSpanish ? service.titleEs : service.title} for ${city.name} properties`} className="absolute inset-0 h-full w-full object-cover opacity-70 grayscale-[28%] transition duration-700 group-hover:scale-105 group-hover:opacity-95 group-hover:grayscale-0" width={800} height={1000} loading="lazy" decoding="async" />
                <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/10 to-black/10" />
                <div className="absolute left-4 right-4 top-4 flex items-center justify-between text-[10px] font-bold uppercase tracking-[0.2em] text-white">
                  <span>{service.number}{service.featured ? ` / ${isSpanish ? "Firma" : "Signature"}` : ""}</span><ArrowUpRight className="h-4 w-4" style={{ color: styles.accent }} />
                </div>
                <div className="absolute bottom-5 left-4 right-4 text-white">
                  <div className={`${service.featured ? "text-[34px] sm:text-[42px]" : "text-[25px]"} font-semibold leading-[0.95] tracking-[-0.04em]`} style={{ fontFamily: "Georgia, 'Times New Roman', serif" }}>{isSpanish ? service.titleEs : service.title}</div>
                  <div className="mt-2 text-[10px] leading-relaxed text-white/70">{isSpanish ? service.detailEs : service.detail}</div>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Process and local CTA */}
      <section className="px-5 py-20 sm:px-10 lg:px-16" data-testid="section-city-process">
        <div className="mx-auto grid max-w-[1200px] gap-12 lg:grid-cols-[0.7fr_1.3fr]">
          <div>
            <div className="mb-3 text-[10px] font-bold uppercase tracking-[0.22em]" style={{ color: styles.accent }}>{processLabel}</div>
            <h2 className="max-w-md text-[clamp(40px,5vw,72px)] font-semibold uppercase leading-[0.86] tracking-[-0.07em]">
              {isSpanish ? "Del primer mensaje a la última unión." : "From first message to final weld."}
            </h2>
            <p className="mt-6 max-w-sm text-sm leading-relaxed" style={{ color: styles.muted }}>
              {isSpanish ? "Un proceso claro, con una conversación directa en cada etapa." : "A clear process, with a direct conversation at every stage."}
            </p>
          </div>
          <div className="border-t" style={{ borderColor: styles.line }}>
            {process.map(([number, title, description]) => (
              <div key={number} className="grid gap-4 border-b py-7 sm:grid-cols-[70px_0.7fr_1fr] sm:items-start" style={{ borderColor: styles.line }}>
                <span className="text-3xl italic" style={{ color: styles.accent, fontFamily: "Georgia, serif" }}>{number}</span>
                <h3 className="text-sm font-bold uppercase tracking-[0.12em]">{title}</h3>
                <p className="text-sm leading-relaxed" style={{ color: styles.muted }}>{description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-5 flex flex-col gap-8 px-6 py-12 sm:mx-10 sm:px-10 lg:mx-16 lg:flex-row lg:items-center lg:justify-between" style={{ background: styles.accent, color: "#fff" }} data-testid="section-city-final-call">
        <div>
          <div className="mb-3 text-[10px] font-bold uppercase tracking-[0.22em] text-white/70">{city.county} · Florida</div>
          <h2 className="max-w-3xl text-[clamp(34px,5vw,70px)] leading-[0.9] tracking-[-0.06em]" style={{ fontFamily: "Georgia, 'Times New Roman', serif" }}>
            {isSpanish ? `¿Listo para mejorar tu propiedad en ${city.name}?` : `Ready to improve your ${city.name} property?`}
          </h2>
        </div>
        <div className="flex shrink-0 flex-wrap gap-3">
          <a href={phoneHref} onClick={handlePhoneClick} className="inline-flex min-h-14 items-center gap-3 bg-white px-6 text-[10px] font-bold uppercase tracking-[0.17em]" style={{ color: styles.ink }} data-testid="link-city-final-call">
            <Phone className="h-4 w-4" /> {callLabel}
          </a>
        </div>
      </section>

    </main>
  );
}

export default CityServicePage;