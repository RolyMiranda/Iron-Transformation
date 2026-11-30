import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowUpRight, Image as ImageIcon, Loader2 } from "lucide-react";
import { Link } from "wouter";
import {
  useListMarketingPosts,
  useListPortfolio,
  useListPublishedMapProjects,
  type MarketingPost,
  type PortfolioProject,
  type Product,
  type SitePageProjectInput,
} from "@workspace/api-client-react";
import { Button } from "@workspace/iron-transformation-design-system/components/ui/button";
import {
  CITY_FALLBACK_IMAGES,
  CITY_SERVICE_IMAGE_FALLBACKS,
  resolveCityPageGallery,
  siteImage,
} from "@/lib/cityPageImages";
import {
  FALLBACK_GALLERY,
  FALLBACK_HERO,
  FALLBACK_STAIRS,
  FEATURED_PORTON_IMAGE,
  HOME_SERVICE_IMAGE_CONFIGS,
} from "@/lib/homePageImages";
import { portfolioCoverImage, portfolioGalleryImages } from "@/lib/portfolioImages";
import { newestPortfolioFirst } from "@/lib/portfolioOrdering";
import { CITY_DATA, DEFAULT_CITY_DATA } from "@/lib/cityLandingData";

type PageType = "home" | "service" | "city";
type Assignment = SitePageProjectInput & { projectId: number };
type ContentRecord = Record<string, unknown>;

type ImageEntry = {
  id: string;
  src: string;
  title: string;
  isGate?: boolean;
  detail?: string;
  alt?: string;
  editHref?: string;
  fieldId?: string;
};

type HeroSlide = {
  id?: number | string;
  imageUrl?: string | null;
  mediaType?: string | null;
  sortOrder?: number;
  isActive?: boolean;
};

type HomeGalleryImage = {
  id: number;
  imageUrl: string;
  altText?: string | null;
  sortOrder?: number;
};

type HomeReel = {
  id: number;
  posterUrl?: string | null;
  language?: string | null;
  isActive?: boolean;
};

type PublicSettings = {
  shopEnabled?: boolean;
  showShopOnHome?: boolean;
};

type GateCatalogItem = {
  id: number;
  code: string;
  name?: string;
  nameEn?: string | null;
  nameEs?: string | null;
  imageUrl: string;
};

type FenceCatalogDesign = {
  id: number;
  name?: string;
  nameEn?: string | null;
  nameEs?: string | null;
  code?: string | null;
  imageUrl: string;
};

type DoorModel = {
  id: number;
  name: string;
  doorType: string;
  imageUrls: string[];
};

const BASE = import.meta.env.BASE_URL?.replace(/\/$/, "") || "";
const HERO_FALLBACK_SLIDES: HeroSlide[] = [
  { id: "fallback-hero", imageUrl: FEATURED_PORTON_IMAGE },
  { id: "fallback-entrance", imageUrl: FALLBACK_HERO },
  { id: "fallback-stairs", imageUrl: FALLBACK_STAIRS },
] satisfies HeroSlide[];

function readContentImage(content: ContentRecord, key: string) {
  const value = content[key];
  return typeof value === "string" && value.trim() ? value : "";
}

function useApiArray<T>(path: string, enabled: boolean) {
  return useQuery<T[]>({
    queryKey: [path],
    enabled,
    staleTime: 60_000,
    queryFn: async () => {
      const response = await fetch(`${BASE}${path}`, { credentials: "include" });
      if (!response.ok) throw new Error(`No se pudo cargar ${path}`);
      const payload: unknown = await response.json();
      if (!Array.isArray(payload)) throw new Error(`La respuesta de ${path} no es una lista`);
      return payload as T[];
    },
  });
}

function useApiObject<T>(path: string, enabled: boolean) {
  return useQuery<T>({
    queryKey: [path],
    enabled,
    staleTime: 60_000,
    queryFn: async () => {
      const response = await fetch(`${BASE}${path}`, { credentials: "include" });
      if (!response.ok) throw new Error(`No se pudo cargar ${path}`);
      return response.json();
    },
  });
}

function projectImages(project: PortfolioProject): string[] {
  const gallery = [
    ...(project.galleryImages ?? []),
    ...(project.beforeImages ?? []),
    ...(project.afterImages ?? []),
  ].filter((src): src is string => typeof src === "string" && Boolean(src.trim()));
  return [...new Set(gallery)];
}

function projectImageEntries(
  projects: PortfolioProject[],
  prefix: string,
): ImageEntry[] {
  return projects.flatMap((project) =>
    projectImages(project).map((src, index) => ({
      id: `${prefix}-project-${project.id}-image-${index}`,
      src,
      title: `${project.title} · foto ${index + 1}`,
      detail: [project.city, project.type].filter(Boolean).join(" · "),
      alt: project.title,
      editHref: "/admin/portfolio",
    })),
  );
}

function getAssignments(
  assignments: Assignment[],
  projects: PortfolioProject[],
): PortfolioProject[] {
  return assignments
    .filter((assignment) => assignment.isActive)
    .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0))
    .flatMap((assignment) => {
      const project = projects.find((candidate) => candidate.id === assignment.projectId);
      return project ? [project] : [];
    });
}

function homeWorkProjects(
  projects: PortfolioProject[],
  assignments: Assignment[],
  configured: boolean,
) {
  if (configured) {
    return getAssignments(assignments, projects).filter(
      (project) => project.installationStatus === "completed" && portfolioCoverImage(project),
    );
  }
  return [...projects]
    .filter(
      (project) =>
        project.installationStatus === "completed"
        && portfolioCoverImage(project)
        && project.collectionSlugs?.length,
    )
    .sort((a, b) => {
      if (a.slug === "snell-isle-custom-double-driveway-gate") return -1;
      if (b.slug === "snell-isle-custom-double-driveway-gate") return 1;
      if (a.isAwarded !== b.isAwarded) return a.isAwarded ? -1 : 1;
      return b.id - a.id;
    })
    .slice(0, 3);
}

function servicePortfolioCover(project: PortfolioProject, slug: string) {
  const defaultCover = portfolioCoverImage(project);
  if (slug !== "gates") return defaultCover;
  const gallery = project.galleryImages ?? [];
  return gallery.find((image, index) =>
    index > 0 && Boolean(image) && !/(detail|marketing|\.png(?:$|\?))/i.test(image),
  ) ?? gallery.find((image) =>
    Boolean(image) && !/(detail|marketing|\.png(?:$|\?))/i.test(image),
  ) ?? defaultCover;
}

function serviceProjects(
  slug: string,
  projects: PortfolioProject[],
  assignments: Assignment[],
  configured: boolean,
) {
  if (configured) return getAssignments(assignments, projects);
  const matches = projects.filter((project) => project.collectionSlugs?.includes(slug));
  if (slug === "stairs") return newestPortfolioFirst(matches);
  return matches.sort((a, b) => {
    if (a.isAwarded !== b.isAwarded) return a.isAwarded ? -1 : 1;
    return b.id - a.id;
  });
}

function FieldEditButton({ fieldId }: { fieldId: string }) {
  const jumpToField = () => {
    const target = document.getElementById(fieldId);
    if (!target) return;
    target.scrollIntoView({ behavior: "smooth", block: "center" });
    target.querySelector<HTMLInputElement>("input")?.focus();
  };
  return (
    <Button type="button" variant="outline" size="sm" onClick={jumpToField} className="h-8 rounded-none px-2 text-[10px] uppercase tracking-wider">
      Cambiar aquí
    </Button>
  );
}

function ImageTile({ image }: { image: ImageEntry }) {
  const [unavailable, setUnavailable] = useState(false);
  return (
    <article className="min-w-0 border border-border bg-background">
      <div className="aspect-[4/3] overflow-hidden border-b border-border bg-secondary/40">
        {unavailable ? (
          <div className="flex h-full flex-col items-center justify-center gap-2 text-muted-foreground">
            <ImageIcon className="h-5 w-5" />
            <span className="px-2 text-center text-[10px]">Vista previa no disponible</span>
          </div>
        ) : (
          <img
            src={image.src}
            alt={image.alt ?? image.title}
            loading="lazy"
            decoding="async"
            onError={() => setUnavailable(true)}
            className="h-full w-full object-cover"
          />
        )}
      </div>
      <div className="space-y-2 p-3">
        <h4 className="line-clamp-2 text-xs font-semibold leading-5">{image.title}</h4>
        {image.detail && <p className="line-clamp-2 text-[10px] leading-4 text-muted-foreground">{image.detail}</p>}
        <div className="flex flex-wrap gap-2 pt-1">
          {image.fieldId && <FieldEditButton fieldId={image.fieldId} />}
          {image.editHref && (
            <Link href={image.editHref} className="inline-flex h-8 items-center gap-1 border border-border px-2 text-[10px] font-bold uppercase tracking-wider text-muted-foreground hover:border-primary hover:text-primary">
              Editar origen <ArrowUpRight className="h-3 w-3" />
            </Link>
          )}
        </div>
      </div>
    </article>
  );
}

function ImageGroup({
  title,
  description,
  images,
  loading,
  error,
  emptyMessage,
  editHref,
}: {
  title: string;
  description?: string;
  images: ImageEntry[];
  loading?: boolean;
  error?: boolean;
  emptyMessage?: string;
  editHref?: string;
}) {
  return (
    <section className="space-y-3 border-t border-border pt-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h3 className="text-xs font-bold uppercase tracking-[0.15em]">{title}</h3>
          {description && <p className="mt-1 max-w-3xl text-xs leading-5 text-muted-foreground">{description}</p>}
        </div>
        {editHref && (
          <Link href={editHref} className="inline-flex shrink-0 items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-primary hover:underline">
            Abrir editor <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        )}
      </div>
      {loading ? (
        <div className="flex items-center gap-2 border border-border p-4 text-xs text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" /> Cargando imágenes…
        </div>
      ) : error ? (
        <div className="border border-destructive/30 bg-destructive/5 p-4 text-xs text-destructive">
          No se pudo consultar esta fuente. Intenta recargar la página.
        </div>
      ) : images.length ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
          {images.map((image) => <ImageTile key={image.id} image={image} />)}
        </div>
      ) : (
        <div className="border border-dashed border-border p-4 text-xs text-muted-foreground">
          {emptyMessage ?? "No hay imágenes publicadas en esta sección."}
        </div>
      )}
    </section>
  );
}

function HomePageImages({
  content,
  assignments,
  configured,
}: {
  content: ContentRecord;
  assignments: Assignment[];
  configured: boolean;
}) {
  const { data: portfolio = [], isLoading: portfolioLoading, isError: portfolioError } = useListPortfolio();
  const { data: marketingPosts = [], isLoading: postsLoading, isError: postsError } = useListMarketingPosts();
  const heroQuery = useApiArray<HeroSlide>("/api/hero-slides", true);
  const galleryQuery = useApiArray<HomeGalleryImage>("/api/home-gallery", true);
  const reelsQuery = useApiArray<HomeReel>("/api/home-reels", true);
  const gateCatalogQuery = useApiObject<{ gates?: GateCatalogItem[] }>("/api/gate-catalog", true);
  const fenceCatalogQuery = useApiObject<{ designs?: FenceCatalogDesign[] }>("/api/fence-catalog", true);
  const doorCatalogQuery = useApiObject<{ doors?: DoorModel[] }>("/api/door-catalog", true);
  const settingsQuery = useQuery<PublicSettings>({
    queryKey: ["/api/seo/public-settings"],
    staleTime: 60_000,
    queryFn: async () => {
      const response = await fetch(`${BASE}/api/seo/public-settings`, { credentials: "include" });
      if (!response.ok) throw new Error("No se pudieron cargar los ajustes públicos");
      return response.json();
    },
  });
  const shopVisible = settingsQuery.data?.shopEnabled === true && settingsQuery.data.showShopOnHome !== false;
  const productsQuery = useApiArray<Product>("/api/products/home-shop", shopVisible);

  const workProjects = useMemo(
    () => homeWorkProjects(portfolio, assignments, configured),
    [portfolio, assignments, configured],
  );
  const assignedWorkEntries: ImageEntry[] = workProjects.map((project, index) => ({
    id: `home-selected-work-${project.id}-${index}`,
    src: portfolioCoverImage(project) ?? FEATURED_PORTON_IMAGE,
    title: project.title,
    detail: [project.city, project.type].filter(Boolean).join(" · "),
    alt: project.title,
    editHref: "/admin/portfolio",
  }));
  const workForGallery = assignedWorkEntries.length
    ? assignedWorkEntries
    : [{
        id: "home-fallback-work",
        src: FEATURED_PORTON_IMAGE,
        title: "Trabajo destacado de respaldo",
        editHref: "/admin/site-content",
        fieldId: "image-home-hero",
      }];

  const heroOverride = readContentImage(content, "heroImageUrl");
  const heroSlides = (heroQuery.data ?? (heroQuery.isError ? HERO_FALLBACK_SLIDES : []))
    .filter((slide) => slide.isActive !== false)
    .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
  const heroImages = heroSlides
    .flatMap((slide, index): ImageEntry[] => {
      if (slide.mediaType === "video") return [];
      const src = heroOverride || (index === 0 ? FEATURED_PORTON_IMAGE : slide.imageUrl || FALLBACK_HERO);
      return src ? [{
        id: `home-hero-${String(slide.id ?? index)}-${src}`,
        src,
        title: heroOverride ? "Imagen que sustituye los slides de imagen" : `Hero · slide ${index + 1}`,
        detail: heroOverride ? "Override guardado en la página Home" : "Imagen publicada en la rotación del hero",
        fieldId: "image-home-hero",
        editHref: heroOverride ? undefined : "/admin/hero",
      }] : [];
    })
    .filter((image, index, list) => list.findIndex((candidate) => candidate.src === image.src) === index);

  const serviceCardImages: ImageEntry[] = HOME_SERVICE_IMAGE_CONFIGS.map((config) => {
    const override = readContentImage(content, `serviceCard:${config.slug}:imageUrl`);
    const project = portfolio.find(
      (candidate) => candidate.slug === config.projectSlug && candidate.collectionSlugs?.includes(config.collectionSlug),
    );
    const src = override || (project ? portfolioCoverImage(project) : undefined) || config.fallback;
    return {
      id: `home-service-card-${config.slug}`,
      src,
      title: `Tarjeta de servicio · ${config.slug}`,
      detail: override ? "Imagen configurada en Home" : project ? `Portada del proyecto ${project.title}` : "Fallback de la tarjeta",
      fieldId: `image-home-service-${config.slug}`,
      editHref: override ? undefined : project ? "/admin/portfolio" : undefined,
    };
  });

  const fallbackGallery = FALLBACK_GALLERY.map((image, index) => ({
    ...image,
    imageUrl: readContentImage(content, `homeGalleryFallback:${index}`) || image.imageUrl,
  }));
  const publicGallery = galleryQuery.data ?? [];
  const gallerySource = publicGallery.length
    ? [...publicGallery, ...fallbackGallery]
    : [
        ...workForGallery.map((item, index) => ({
          id: index,
          imageUrl: item.src,
          altText: item.title,
          sortOrder: index,
        })),
        ...fallbackGallery,
      ];
  const galleryImages = gallerySource
    .filter((image, index, images) =>
      images.findIndex((candidate) => candidate.imageUrl === image.imageUrl) === index,
    )
    .slice(0, 8)
    .map((image) => {
      const fallbackIndex = fallbackGallery.findIndex((fallback) => fallback.imageUrl === image.imageUrl);
      const managedImage = publicGallery.find((managed) => managed.imageUrl === image.imageUrl);
      const workImage = workForGallery.find((work) => work.src === image.imageUrl);
      return {
        id: `home-gallery-${image.id}`,
        src: image.imageUrl,
        title: image.altText || "Galería de inicio",
        alt: image.altText || "Galería de inicio",
        detail: managedImage ? "Foto activa en Galería de inicio" : workImage ? "Portada de Selected Work" : "Imagen de respaldo",
        editHref: managedImage ? "/admin/home-gallery" : workImage?.editHref,
        fieldId: fallbackIndex >= 0 ? `image-home-gallery-fallback-${fallbackIndex}` : workImage?.fieldId,
      } satisfies ImageEntry;
    });

  const allWorkImages = projectImageEntries(workProjects, "home-work");
  const reelCandidates = (reelsQuery.data ?? [])
    .filter((reel) => reel.isActive !== false && reel.posterUrl);
  const visibleReelIds = new Set([
    ...reelCandidates.filter((reel) => reel.language === "both" || reel.language === "en").slice(0, 8),
    ...reelCandidates.filter((reel) => reel.language === "both" || reel.language === "es").slice(0, 8),
  ].map((reel) => reel.id));
  const reels = reelCandidates
    .filter((reel) => visibleReelIds.has(reel.id))
    .map((reel) => ({
      id: `home-reel-poster-${reel.id}`,
      src: reel.posterUrl!,
      title: `Poster del reel ${reel.id}`,
      detail: reel.language ? `Idioma: ${reel.language}` : "Trabajo / Reel",
      editHref: "/admin/reels",
    }));
  const postCandidates = marketingPosts.filter((post) => post.isActive && post.imageUrl);
  const visiblePostIds = new Set([
    ...postCandidates.filter((post) => post.language === "both" || post.language === "en").slice(0, 3),
    ...postCandidates.filter((post) => post.language === "both" || post.language === "es").slice(0, 3),
  ].map((post) => post.id));
  const posts = postCandidates
    .filter((post) => visiblePostIds.has(post.id))
    .map((post: MarketingPost) => ({
      id: `home-marketing-post-${post.id}`,
      src: post.imageUrl,
      title: post.titleEs || post.titleEn || post.labelEs || post.labelEn || `Publicación ${post.id}`,
      detail: post.language === "both" ? "Publicada en ambos idiomas" : `Idioma: ${post.language}`,
      alt: post.altText,
      editHref: "/admin/marketing-posts",
    }));
  const readyProducts = (productsQuery.data ?? []).filter((product) => {
    const hasImages = Array.isArray(product.imageUrls) && product.imageUrls.length > 0;
    if (product.isUpcoming) return hasImages;
    const hasPrice = (typeof product.price === "number" && product.price > 0)
      || (typeof product.pricePerFt === "number" && product.pricePerFt > 0);
    if (product.pickupOnly) {
      return hasPrice && hasImages && typeof product.inventoryQuantity === "number" && product.inventoryQuantity > 0;
    }
    return hasPrice && hasImages;
  });
  const homeShopPreviewProducts = [
    ...readyProducts.filter((product) => product.isUpcoming),
    ...readyProducts.filter((product) => !product.isUpcoming && !product.pickupOnly),
  ].slice(0, 3);
  const shopImages = homeShopPreviewProducts.flatMap((product) => {
    const src = product.imageUrls[0];
    return src ? [{
      id: `home-shop-${product.id}`,
      src,
      title: `${product.name} · portada`,
      detail: "Imagen que aparece en la tarjeta de Home",
      alt: product.name,
      editHref: "/admin/products",
    }] : [];
  });
  const gateCatalogImages = (gateCatalogQuery.data?.gates ?? [])
    .slice(0, 3)
    .filter((gate) => Boolean(gate.imageUrl))
    .map((gate) => ({
      id: `home-gate-catalog-${gate.id}`,
      src: gate.imageUrl,
      title: gate.nameEs || gate.nameEn || gate.name || gate.code,
      detail: gate.code,
      editHref: "/admin/gate-catalog",
    }));
  const fenceCatalogImages = (fenceCatalogQuery.data?.designs ?? [])
    .slice(0, 4)
    .filter((design) => Boolean(design.imageUrl))
    .map((design) => ({
      id: `home-fence-catalog-${design.id}`,
      src: design.imageUrl,
      title: design.nameEs || design.nameEn || design.name || design.code || `Diseño ${design.id}`,
      detail: design.code || "Diseño de cerca publicado",
      editHref: "/admin/fence-catalog",
    }));
  const doorCatalogImages = (doorCatalogQuery.data?.doors ?? [])
    .flatMap((door) => door.imageUrls.map((src, index) => ({
      id: `home-door-catalog-${door.id}-${index}`,
      src,
      title: `${door.name} · foto ${index + 1}`,
      detail: door.doorType,
      editHref: "/admin/door-catalog",
    })));

  return (
    <div className="space-y-5">
      <div className="border border-primary/25 bg-primary/5 p-4 text-xs leading-5 text-muted-foreground">
        Estas vistas usan los mismos proyectos, slides y galerías públicas que Home. Las fotos gestionadas en otros módulos se editan desde su origen; los fallbacks de Home se pueden reemplazar desde los campos de esta página.
      </div>
      <ImageGroup title="Hero rotativo" description="Se muestran todas las imágenes activas de la rotación. Si hay una imagen alternativa guardada en Home, reemplaza todas las fotos de los slides." images={heroImages} loading={heroQuery.isLoading} error={heroQuery.isError} editHref="/admin/hero" />
      <ImageGroup title="Tarjetas de servicios" images={serviceCardImages} loading={portfolioLoading} error={portfolioError} />
      <ImageGroup title="Selected Work · portadas visibles" images={assignedWorkEntries} loading={portfolioLoading} error={portfolioError} emptyMessage="No hay proyectos asignados; Home muestra su imagen destacada de respaldo." editHref="/admin/portfolio" />
      <ImageGroup title="Galería de inicio · imágenes que aparecen en Home" description="Respeta el orden publicado, elimina rutas repetidas y aplica el límite de ocho imágenes." images={galleryImages} loading={galleryQuery.isLoading || portfolioLoading} error={galleryQuery.isError || portfolioError} editHref="/admin/home-gallery" />
      <ImageGroup title="Fotos completas de los proyectos de Home" description="Incluye las imágenes de galería y las fotos de antes/después de los proyectos seleccionados." images={allWorkImages} loading={portfolioLoading} error={portfolioError} emptyMessage="No hay galerías de proyectos asignados en Home." editHref="/admin/portfolio" />
      <ImageGroup title="Posters de reels" description="Incluye hasta ocho posters por idioma visible en Home." images={reels} loading={reelsQuery.isLoading} error={reelsQuery.isError} emptyMessage="No hay reels publicados con poster." editHref="/admin/reels" />
      <ImageGroup title="Publicaciones visuales" description="Incluye las primeras tres publicaciones visibles en inglés y español." images={posts} loading={postsLoading} error={postsError} emptyMessage="No hay publicaciones visuales activas." editHref="/admin/marketing-posts" />
      {shopVisible && (
        <ImageGroup title="Portadas de productos mostrados en Home" images={shopImages} loading={productsQuery.isLoading || settingsQuery.isLoading} error={productsQuery.isError || settingsQuery.isError} emptyMessage="No hay productos listos para mostrar en Home." editHref="/admin/products" />
      )}
      <ImageGroup title="Catálogo de portones visible en Home" description="Home muestra los primeros tres diseños activos del catálogo." images={gateCatalogImages} loading={gateCatalogQuery.isLoading} error={gateCatalogQuery.isError} emptyMessage="No hay diseños de portón publicados." editHref="/admin/gate-catalog" />
      <ImageGroup title="Catálogo de cercas visible en Home" description="Home muestra los primeros cuatro diseños activos del catálogo." images={fenceCatalogImages} loading={fenceCatalogQuery.isLoading} error={fenceCatalogQuery.isError} emptyMessage="No hay diseños de cerca publicados." editHref="/admin/fence-catalog" />
      <ImageGroup title="Fotos del configurador de puertas" description="Incluye las imágenes y miniaturas que se pueden seleccionar en el configurador de Home y en la landing de puertas." images={doorCatalogImages} loading={doorCatalogQuery.isLoading} error={doorCatalogQuery.isError} emptyMessage="No hay imágenes de modelos de puerta publicados." editHref="/admin/door-catalog" />
    </div>
  );
}

function LandingPageImages({
  pageType,
  slug,
  pageName,
  content,
  assignments,
  configured,
}: {
  pageType: Exclude<PageType, "home">;
  slug: string;
  pageName: string;
  content: ContentRecord;
  assignments: Assignment[];
  configured: boolean;
}) {
  const { data: portfolio = [], isLoading: portfolioLoading, isError: portfolioError } = useListPortfolio();
  const { data: mapProjects = [], isLoading: mapLoading, isError: mapError } = useListPublishedMapProjects();

  if (pageType === "city") {
    const city = CITY_DATA[slug.toLowerCase()] ?? { ...DEFAULT_CITY_DATA, name: pageName };
    const gallery = resolveCityPageGallery({
      portfolio: mapProjects,
      activeAssignments: assignments.map((assignment) => ({
        projectId: assignment.projectId,
        isActive: assignment.isActive === true,
        sortOrder: assignment.sortOrder ?? 0,
      })),
      isConfigured: configured,
      cityName: city.name,
      citySlug: slug,
      heroImageIndex: city.heroImageIndex,
      savedContent: content,
      language: "es",
    });
    const cityGalleryImages: ImageEntry[] = gallery.map((image, index) => {
      const fallbackIndex = image.id.startsWith("fallback-") || image.id.startsWith("managed-fallback-")
        ? Number(image.id.split("-").at(-1))
        : -1;
      const managedHero = image.id.startsWith("managed-hero-");
      return {
        id: `city-gallery-${slug}-${image.id}`,
        src: image.src,
        title: image.title || `Imagen ${index + 1}`,
        detail: [image.location, image.type, image.isLocal ? "Local" : undefined].filter(Boolean).join(" · "),
        alt: image.alt,
        isGate: image.isGate,
        fieldId: fallbackIndex >= 0
          ? `image-city-gallery-fallback-${fallbackIndex}`
          : managedHero ? "image-city-hero" : undefined,
        editHref: fallbackIndex >= 0 || managedHero ? undefined : "/admin/portfolio",
      };
    });
    const serviceCards = CITY_SERVICE_IMAGE_FALLBACKS.map(({ slug: serviceSlug, fallback }) => {
      const project = mapProjects.find(
        (candidate) => candidate.collectionSlugs?.includes(serviceSlug) && portfolioGalleryImages(candidate)[0],
      );
      const projectImage = project ? portfolioGalleryImages(project)[0] : "";
      const override = readContentImage(content, `serviceCard:${serviceSlug}:imageUrl`);
      return {
        id: `city-service-card-${serviceSlug}`,
        src: siteImage(content, `serviceCard:${serviceSlug}:imageUrl`, projectImage || fallback),
        title: `Tarjeta de servicio · ${serviceSlug}`,
        detail: override ? "Imagen configurada para esta landing" : project ? `Portada de ${project.title}` : "Fallback de tarjeta",
        fieldId: `image-city-service-card-${serviceSlug}`,
        editHref: override ? undefined : project ? "/admin/portfolio" : undefined,
      };
    });
    const assignedProjects = getAssignments(assignments, mapProjects);
    const automaticProjectIds = new Set(
      gallery.flatMap((image) => {
        const match = /^(\d+)-/.exec(image.id);
        return match ? [Number(match[1])] : [];
      }),
    );
    const visibleCityProjects = configured
      ? assignedProjects
      : mapProjects.filter((project) => automaticProjectIds.has(project.id));
    const fullProjectImages = projectImageEntries(visibleCityProjects, `city-${slug}`);
    const publishedHeroImage = cityGalleryImages.find((image) => image.isGate) ?? cityGalleryImages[0];
    return (
      <div className="space-y-5">
        <div className="border border-primary/25 bg-primary/5 p-4 text-xs leading-5 text-muted-foreground">
          La galería coincide con la selección pública de esta ciudad: proyectos asignados o selección automática del mapa, con su orden y límite actual.
        </div>
        <ImageGroup title="Imagen destacada publicada" images={publishedHeroImage ? [publishedHeroImage] : []} loading={mapLoading} error={mapError} />
        <ImageGroup title="Galería visible de la ciudad" images={cityGalleryImages} loading={mapLoading} error={mapError} editHref={configured ? "/admin/site-content" : "/admin/completed-projects"} />
        <ImageGroup title="Tarjetas de servicios" images={serviceCards} loading={mapLoading} error={mapError} />
        <ImageGroup title="Galerías completas de proyectos asignados" description="Incluye todas las fotos de proyecto vinculadas a esta página, aunque la galería pública muestre un máximo de diez." images={fullProjectImages} loading={mapLoading} error={mapError} editHref="/admin/portfolio" />
        <ImageGroup
          title="Imágenes fallback de la galería"
          description="Solo aparecen cuando la página configurada no tiene proyectos ni una imagen hero alternativa."
          images={CITY_FALLBACK_IMAGES.map((src, index) => ({
            id: `city-fallback-${index}`,
            src: readContentImage(content, `cityGalleryFallback:${index}`) || src,
            title: `Fallback de ciudad ${index + 1}`,
            detail: "Se puede reemplazar en esta página",
            fieldId: `image-city-gallery-fallback-${index}`,
          }))}
        />
      </div>
    );
  }

  const candidates = serviceProjects(slug, portfolio, assignments, configured);
  const activeAssignment = assignments
    .filter((assignment) => assignment.isActive)
    .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0))
    .find((assignment) => assignment.isFeatured);
  const assignedFeatured = activeAssignment
    ? candidates.find((project) => project.id === activeAssignment.projectId)
    : undefined;
  const featuredDefault = slug === "gates"
    ? candidates.find((project) => project.slug === "snell-isle-custom-double-driveway-gate")
    : undefined;
  const heroProject = assignedFeatured
    ?? featuredDefault
    ?? candidates[0];
  const heroOverride = readContentImage(content, "heroImageUrl");
  const heroImageUrl = heroOverride
    || (heroProject ? servicePortfolioCover(heroProject, slug) : slug === "gates" ? "/images/gates-red-steel-driveway.jpg" : "");
  const heroImages: ImageEntry[] = heroImageUrl ? [{
    id: `service-hero-${slug}`,
    src: heroImageUrl,
    title: "Imagen destacada publicada",
    detail: heroOverride ? "Override guardado en el contenido de la página" : heroProject ? `Portada de ${heroProject.title}` : "Fallback de Gates",
    fieldId: "image-service-hero",
    editHref: heroOverride ? undefined : heroProject ? "/admin/portfolio" : undefined,
  }] : [];
  const projectCovers = candidates.slice(0, 4).flatMap((project, index) => {
    const src = index === 0 && heroOverride ? heroOverride : servicePortfolioCover(project, slug);
    return src ? [{
      id: `service-cover-${slug}-${project.id}`,
      src,
      title: project.title,
      detail: [project.city, project.type].filter(Boolean).join(" · "),
      alt: project.title,
      editHref: "/admin/portfolio",
    }] : [];
  });
  const allProjectImages = projectImageEntries(candidates, `service-${slug}`);
  const gatesGalleryOverride = readContentImage(content, "gateGalleryImageUrl");
  const gatesGallery = slug === "gates"
    ? [
        ...(gatesGalleryOverride ? [{
          id: "gates-gallery-override",
          src: gatesGalleryOverride,
          title: "Imagen principal de la galería de Gates",
          detail: "Override guardado en el contenido de la página",
          fieldId: "image-gates-gallery",
        }] : candidates.slice(1, 4).map((project, index) => ({
          id: `gates-gallery-${project.id}-${index}`,
          src: servicePortfolioCover(project, slug) ?? "",
          title: project.title,
          detail: [project.city, project.type].filter(Boolean).join(" · "),
          alt: project.title,
          editHref: "/admin/portfolio",
        })).filter((image) => Boolean(image.src))),
      ]
    : [];

  return (
    <div className="space-y-5">
      <div className="border border-primary/25 bg-primary/5 p-4 text-xs leading-5 text-muted-foreground">
        Las fotos de proyectos se editan en Portafolio. La imagen principal y, en Gates, la galería destacada también se pueden cambiar directamente desde los campos de esta página.
      </div>
      <ImageGroup title="Hero publicado" images={heroImages} loading={portfolioLoading} error={portfolioError} />
      <ImageGroup title={slug === "gates" ? "Imágenes visibles en el bloque de trabajos de Gates" : "Portadas de proyectos visibles en la landing"} images={projectCovers} loading={portfolioLoading} error={portfolioError} editHref="/admin/portfolio" />
      {slug === "gates" && (
        <ImageGroup title="Imagen principal de la galería de Gates" images={gatesGallery} loading={portfolioLoading} error={portfolioError} />
      )}
      <ImageGroup title="Fotos completas de los proyectos de esta landing" description="Incluye las galerías y las imágenes de antes/después guardadas en cada proyecto." images={allProjectImages} loading={portfolioLoading} error={portfolioError} emptyMessage="No hay proyectos con fotos asignados a esta landing." editHref="/admin/portfolio" />
    </div>
  );
}

export function PublishedPageImages({
  pageType,
  slug,
  pageName,
  canonicalPath,
  content,
  assignments,
  configured,
}: {
  pageType: PageType;
  slug: string;
  pageName: string;
  canonicalPath: string;
  content: ContentRecord;
  assignments: Assignment[];
  configured: boolean;
}) {
  return (
    <section className="space-y-4 border border-border bg-card p-4 sm:p-5" data-testid="published-page-images">
      <div className="flex flex-col gap-3 border-b border-border pb-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-primary">Contenido publicado</p>
          <h2 className="mt-1 text-lg font-bold uppercase">Imágenes de esta página</h2>
          <p className="mt-1 max-w-3xl text-xs leading-5 text-muted-foreground">
            {pageName} · Las vistas previas muestran los recursos publicados ahora. Usa “Cambiar aquí” para reemplazar fallbacks o abre el editor de origen para las fotos administradas en otra sección.
          </p>
        </div>
        <Link href={canonicalPath || (slug === "home" ? "/" : `/${slug}`)} target="_blank" rel="noreferrer" className="inline-flex shrink-0 items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-primary hover:underline">
          Ver página pública <ArrowUpRight className="h-3.5 w-3.5" />
        </Link>
      </div>
      {pageType === "home" ? (
        <HomePageImages content={content} assignments={assignments} configured={configured} />
      ) : (
        <LandingPageImages pageType={pageType} slug={slug} pageName={pageName} content={content} assignments={assignments} configured={configured} />
      )}
    </section>
  );
}