import { useLeadDraft } from "@/hooks/useLeadDraft";
import { useEffect, useState, useRef, useMemo, type ChangeEvent, type FormEvent, type MouseEvent } from "react";
import { Link } from "wouter";
import {
  ArrowUpRight,
  Check,
  Mail,
  MapPin,
  Phone,
  Star,
} from "lucide-react";
import { Button } from "@workspace/iron-transformation-design-system/components/ui/button";
import { Input } from "@workspace/iron-transformation-design-system/components/ui/input";
import { Skeleton } from "@workspace/iron-transformation-design-system/components/ui/skeleton";
import { useUpload } from "@workspace/object-storage-web";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@workspace/iron-transformation-design-system/components/ui/select";
import {
  getListTestimonialsQueryKey,
  getListShowroomProductsQueryKey,
  useCreateQuote,
  getGetShowroomQueryKey,
  useGetSiteContentPage,
  useGetShowroom,
  useGetPublicMapSettings,
  useListShowroomProducts,
  useListPortfolio,
  useListPublishedMapProjects,
  useListTestimonials,
  type Product,
} from "@workspace/api-client-react";
import {
  DEFAULT_QUOTE_APPOINTMENT_SELECTION,
  quoteAppointmentPayload,
  type QuoteAppointmentSelection,
} from "@/components/QuoteAppointmentChoice";
import { QuoteSubmissionSummary } from "@/components/QuoteSubmissionSummary";
import CompletedProjectsMap from "@/components/CompletedProjectsMap";
import { useSEO } from "@/hooks/useSEO";
import { englishImageAlt } from "@/lib/englishImageAlt";
import { englishOrnamentName } from "@/lib/ornamentEnglish";
import { useTranslation } from "react-i18next";
import { createAnalyticsFlowId, trackEvent, type AnalyticsEventName } from "@/lib/analytics";
import { hasAnalyticsConsent } from "@/lib/cookieConsent";
import { wasQuoteSubmissionFiltered } from "@/lib/quoteSubmission";
import { siteText } from "@/lib/siteContent";
import type { ShowroomData, ShowroomScene } from "./showroom/model";
import { SERVICE_AREA_SUMMARY_EN, SERVICE_AREA_SUMMARY_ES } from "@workspace/service-area";
import "./Home.css";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");
const isGateProject = (type: string, collections: readonly string[] = []) =>
  /gate|port[oó]n/i.test(type) || collections.some((slug) => /(^|[-_])gates?($|[-_])|port[oó]n/i.test(slug));

function completedNewestFirst<T extends { id: number; completedAt?: string | null }>(projects: T[]) {
  return [...projects].sort((a, b) => {
    const dateDifference = Date.parse(b.completedAt || "") - Date.parse(a.completedAt || "");
    return (Number.isFinite(dateDifference) ? dateDifference : 0) || b.id - a.id;
  });
}

type HomeProjectFilter = "all" | "Gates" | "Stairs" | "Railings";

function homeProjectCategory(type: string, collectionSlugs: readonly string[] = []): Exclude<HomeProjectFilter, "all"> | null {
  const searchable = `${type} ${collectionSlugs.join(" ")}`.toLowerCase();
  if (/stair|escal/.test(searchable)) return "Stairs";
  if (/rail|barand|balustr/.test(searchable)) return "Railings";
  if (isGateProject(type, collectionSlugs)) return "Gates";
  return null;
}

function gateProjectCover(project: { galleryImages?: readonly string[] | null; afterImages?: readonly string[] | null } | null | undefined) {
  if (!project) return undefined;
  const gallery = project.galleryImages ?? [];
  const photographic = gallery.find(
    (image, index) => index > 0 && Boolean(image) && !/(detail|marketing|\.png(?:$|\?))/i.test(image),
  );
  return photographic
    ?? gallery.find((image) => Boolean(image) && !/(detail|marketing|\.png(?:$|\?))/i.test(image))
    ?? gallery.find(Boolean)
    ?? project.afterImages?.find(Boolean);
}

type HomePinFilter = "all" | "gates" | "doors" | "railings" | "fencing" | "lighting" | "stairs" | "other";
type HomeCatalogProduct = Product & {
  nameEn?: string;
  nameEs?: string;
  showroomSubcategory?: string;
  showroomPinId?: string;
  showroomPinIds?: string[];
};
type HomePinProductChoice = {
  imageUrl: string;
  displayName: string;
  imageAlt: string;
  exact: boolean;
};

const HOME_PIN_FILTERS: { key: HomePinFilter; en: string; es: string }[] = [
  { key: "all", en: "All pins", es: "Todos" },
  { key: "gates", en: "Gates", es: "Portones" },
  { key: "doors", en: "Doors", es: "Puertas" },
  { key: "railings", en: "Railings", es: "Barandales" },
  { key: "fencing", en: "Fencing", es: "Cercas" },
  { key: "lighting", en: "Lighting", es: "Iluminación" },
  { key: "stairs", en: "Stairs", es: "Escaleras" },
  { key: "other", en: "Other", es: "Otros" },
];

function homePinCategory(scene: ShowroomScene, hotspot: ShowroomScene["hotspots"][number]): HomePinFilter {
  const specific = `${hotspot.label} ${hotspot.subcategory ?? ""}`.toLowerCase();
  const searchable = `${hotspot.category} ${scene.primaryCategory ?? ""}`.toLowerCase();
  if (/light|lumin|ilumin|luz/.test(`${specific} ${searchable}`)) return "lighting";
  if (/stair|escal/.test(specific)) return "stairs";
  if (/door|puerta|entrance|entry|pedestrian/.test(`${specific} ${searchable}`)) return "doors";
  if (/fenc|cerc/.test(`${specific} ${searchable}`)) return "fencing";
  if (/gate|port[oó]n/.test(`${specific} ${searchable}`)) return "gates";
  if (/railing|rail|barand|balustr/.test(`${specific} ${searchable}`)) return "railings";
  return "other";
}

function homePinLabel(scene: ShowroomScene, hotspot: ShowroomScene["hotspots"][number], isEs: boolean) {
  const localized = (isEs ? hotspot.labelI18n?.es : hotspot.labelI18n?.en)?.trim() || hotspot.label.trim();
  const genericDoorPin = /^(?:(?:explore|explorar)\s+)?(?:doors?|puertas?)$/i.test(localized);
  if (homePinCategory(scene, hotspot) === "doors" && !hotspot.subcategory?.trim() && genericDoorPin) {
    return isEs ? "Puertas de entrada" : "Entrance Doors";
  }
  return localized;
}

function homeSceneName(scene: ShowroomScene, isEs: boolean) {
  return (isEs ? scene.nameI18n?.es : scene.nameI18n?.en)?.trim()
    || (isEs ? scene.titleI18n?.es : scene.titleI18n?.en)?.trim()
    || scene.title;
}

function normalizeHomeProductText(value: string) {
  return value.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
}

function homeProductFitsPinCategory(category: HomePinFilter, product: HomeCatalogProduct) {
  const productCategory = normalizeHomeProductText(product.category);
  const productName = normalizeHomeProductText(product.name);
  switch (category) {
    case "gates":
      return productCategory === "gates" || /\bgate\b/.test(productName);
    case "doors":
      return productCategory === "doors" || /\bdoor\b/.test(productName);
    case "railings":
      return productCategory === "railings"
        || ((productCategory === "fencing" || productCategory === "fences") && /railing|balustrade/.test(productName));
    case "fencing":
      return productCategory === "fencing" || productCategory === "fences"
        ? !/railing|balustrade/.test(productName)
        : /\bfence\b/.test(productName);
    case "stairs":
      return /stair|step/.test(productName) && (productCategory === "railings" || /railing|balustrade/.test(productName));
    case "lighting":
      return /light|luminaire|lighting/.test(`${productCategory} ${productName}`);
    case "other":
      return productCategory === "decorative";
    default:
      return false;
  }
}

function homeProductRelevance(pinLabel: string, subcategory: string | undefined, product: HomeCatalogProduct) {
  const stopWords = new Set([
    "explore", "explorar", "the", "and", "for", "with", "product", "custom", "iron", "metal",
    "gate", "gates", "door", "doors", "railing", "railings", "fence", "fencing", "stair",
    "stairs", "panel", "panels", "rail", "rails",
  ]);
  const requested = normalizeHomeProductText(`${pinLabel} ${subcategory ?? ""}`)
    .split(" ")
    .filter((word) => word.length > 2 && !stopWords.has(word));
  const productName = normalizeHomeProductText(product.name);
  const productDescription = normalizeHomeProductText(`${product.descriptionEn ?? ""} ${product.description ?? ""} ${product.category}`);
  const normalizedSubcategory = normalizeHomeProductText(subcategory ?? "");
  return requested.reduce((score, word) => score + (productName.includes(word) ? 8 : productDescription.includes(word) ? 2 : 0), 0)
    + (normalizedSubcategory && productName.includes(normalizedSubcategory) ? 18 : 0);
}

function homeProductImageUrl(value: string | undefined) {
  const imageUrl = value?.trim();
  if (!imageUrl) return undefined;
  if (/^(?:https?:|data:|blob:)/i.test(imageUrl) || imageUrl.startsWith("/")) return imageUrl;
  return `/${imageUrl.replace(/^\.?\//, "")}`;
}

const SERVICE_AREA_COPY_MARKERS = [
  /\bwe serve(?: all of)?\b/i,
  /\bwe work (?:across|throughout|all over)\b/i,
  /\bwe cover\b/i,
  /\bserving\s+(?:(?:our|the)\s+)?(?:(?:approved|selected)\s+)?(?:Florida\s+)?service area\b/i,
  /\b(?:our|the)\s+(?:approved\s+)?(?:Florida\s+)?service area\b/i,
  /\bservice area\b/i,
  /\bservice coverage\b/i,
  /\bacross (?:the )?(?:entire )?Florida\b/i,
  /\bthroughout Florida\b/i,
  /\ball of Florida\b/i,
  /\bstatewide\b/i,
  /\bserving (?:all of )?(?:Pinellas|Hillsborough|Pasco|Hernando|Manatee)\b/i,
  /\bofrecemos cobertura\b/i,
  /\bservimos\b/i,
  /\batendemos\b/i,
  /\bcubrimos\b/i,
  /\bcobertura en\b/i,
  /\btrabajamos en toda\b/i,
  /\btrabajamos en todo el estado\b/i,
  /\btoda la Florida\b/i,
  /\bpor toda Florida\b/i,
  /\ben toda Florida\b/i,
  /\ben todo el estado(?: de Florida)?\b/i,
];

function removeServiceAreaClaim(value: string) {
  const markerIndex = SERVICE_AREA_COPY_MARKERS
    .map((marker) => value.search(marker))
    .filter((index) => index >= 0)
    .reduce((first, index) => Math.min(first, index), value.length);
  if (markerIndex === value.length) return value.trim();
  return value.slice(0, markerIndex).replace(/[\s·|—–,:;-]+$/, "").trim();
}

interface QuickQuoteForm {
  name: string;
  email: string;
  phone: string;
  zipCode: string;
  customerType: "" | "homeowner" | "contractor" | "designer" | "business";
  project: "Gate" | "Railing" | "Iron Door" | "Fence" | "Stair Railing" | "Other";
  projectDetails: string;
  dimensions: string;
}

const CUSTOMER_TYPE_OPTIONS = [
  { value: "homeowner", contentKey: "homeownerOption", labelEn: "Homeowner", labelEs: "Propietario" },
  { value: "contractor", contentKey: "contractorOption", labelEn: "Contractor / builder", labelEs: "Contratista / constructor" },
  { value: "designer", contentKey: "designerOption", labelEn: "Designer / architect", labelEs: "Diseñador / arquitecto" },
  { value: "business", contentKey: "businessOption", labelEn: "Business / HOA", labelEs: "Empresa / HOA" },
] as const;

type HomeHeroSlide = {
  id: number;
  imageUrl: string;
  mediaType: "image" | "video";
  sloganEn?: string | null;
  sloganEs?: string | null;
  isActive?: boolean;
  sortOrder?: number;
};

function homeHeroAssetUrl(path: string) {
  if (/^(?:https?:|data:|blob:)/i.test(path)) return path;
  return `${BASE}${path.startsWith("/") ? path : `/${path}`}`;
}

export default function Home() {
  const { t, i18n } = useTranslation();
  const isEs = i18n.language.startsWith("es");
  const { data: savedHomePage } = useGetSiteContentPage("home");
  const portfolioQuery = useListPortfolio();
  const showroomQuery = useGetShowroom({
    query: {
      queryKey: getGetShowroomQueryKey(),
      refetchInterval: 60_000,
      refetchOnWindowFocus: true,
      staleTime: 30_000,
    },
  });
  const showroomProductsQuery = useListShowroomProducts({
    query: {
      queryKey: getListShowroomProductsQueryKey(),
      refetchInterval: 60_000,
      refetchOnWindowFocus: true,
      staleTime: 30_000,
    },
  });
  const { data: publicMapSettings } = useGetPublicMapSettings();
  const { data: publishedMapProjects } = useListPublishedMapProjects();
  const testimonialsQuery = useListTestimonials({ query: { queryKey: getListTestimonialsQueryKey() } });
  const [unavailableHomeProjectIds, setUnavailableHomeProjectIds] = useState<number[]>([]);
  const [activePinFilter, setActivePinFilter] = useState<HomePinFilter>("all");
  const [activeProjectFilter, setActiveProjectFilter] = useState<HomeProjectFilter>("all");
  const heroVideoRef = useRef<HTMLVideoElement>(null);
  const [heroAutoplayEnabled, setHeroAutoplayEnabled] = useState(false);
  const [homeHeroSlides, setHomeHeroSlides] = useState<HomeHeroSlide[]>([]);
  const [homeHeroSlidesLoaded, setHomeHeroSlidesLoaded] = useState(false);
  const [homeHeroSlidesError, setHomeHeroSlidesError] = useState(false);
  const [activeHeroSlideIndex, setActiveHeroSlideIndex] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    fetch(`${BASE}/api/hero-slides`, { signal: controller.signal, cache: "no-store" })
      .then((response) => response.ok
        ? response.json() as Promise<HomeHeroSlide[]>
        : Promise.reject(new Error("Hero slides unavailable")))
      .then((slides) => setHomeHeroSlides(
        (Array.isArray(slides) ? slides : [])
          .filter((slide) => slide.isActive !== false && typeof slide.imageUrl === "string" && slide.imageUrl.trim())
          .sort((a, b) => (a.sortOrder ?? a.id) - (b.sortOrder ?? b.id)),
      ))
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === "AbortError") return;
        setHomeHeroSlidesError(true);
      })
      .finally(() => {
        if (!controller.signal.aborted) setHomeHeroSlidesLoaded(true);
      });
    return () => controller.abort();
  }, []);

  const heroSlideCount = homeHeroSlides.length + 1;
  const activeAdminHeroSlide = activeHeroSlideIndex > 0
    ? homeHeroSlides[activeHeroSlideIndex - 1]
    : undefined;
  const activeHeroMediaType = activeAdminHeroSlide?.mediaType ?? "video";
  const activeHeroMediaUrl = activeAdminHeroSlide?.imageUrl
    ? homeHeroAssetUrl(activeAdminHeroSlide.imageUrl)
    : `${BASE}/videos/home-hero-reel.mp4`;
  const activeHeroSlogan = isEs
    ? activeAdminHeroSlide?.sloganEs?.trim()
    : activeAdminHeroSlide?.sloganEn?.trim();
  useEffect(() => {
    if (!heroAutoplayEnabled || activeHeroSlideIndex === 0 || !activeAdminHeroSlide || activeHeroMediaType === "video") return;
    const timer = window.setTimeout(
      () => setActiveHeroSlideIndex((current) => (current + 1) % heroSlideCount),
      6_500,
    );
    return () => window.clearTimeout(timer);
  }, [activeAdminHeroSlide, activeHeroMediaType, activeHeroSlideIndex, heroAutoplayEnabled, heroSlideCount]);
  const completedGateProjects = completedNewestFirst(
    (portfolioQuery.data ?? []).filter((project) =>
      project.installationStatus === "completed"
      && isGateProject(project.type, project.collectionSlugs)
      && Boolean(project.galleryImages?.some(Boolean) || project.afterImages?.some(Boolean)),
    ),
  );
  const seenGateCovers = new Set<string>();
  const uniqueCompletedGateProjects = completedGateProjects.filter((project) => {
    const cover = gateProjectCover(project);
    if (!cover || seenGateCovers.has(cover)) return false;
    seenGateCovers.add(cover);
    return true;
  });
  const visibleGateProjects = uniqueCompletedGateProjects
    .filter((project) => !unavailableHomeProjectIds.includes(project.id))
    .slice(0, 8);
  const completedProjects = completedNewestFirst(
    (portfolioQuery.data ?? []).filter((project) =>
      project.installationStatus === "completed"
      && Boolean(project.galleryImages?.some(Boolean) || project.afterImages?.some(Boolean)),
    ),
  );
  const seenCompletedProjectCovers = new Set<string>();
  const visibleCompletedProjects = completedProjects.filter((project) => {
    const cover = gateProjectCover(project);
    if (!cover || seenCompletedProjectCovers.has(cover)) return false;
    seenCompletedProjectCovers.add(cover);
    return !unavailableHomeProjectIds.includes(project.id);
  }).slice(0, 6);
  const filteredCompletedProjects = activeProjectFilter === "all"
    ? visibleCompletedProjects
    : visibleCompletedProjects.filter((project) => homeProjectCategory(project.type, project.collectionSlugs) === activeProjectFilter);
  const showroom = showroomQuery.data as unknown as ShowroomData | undefined;
  const homePins = useMemo(() => (showroom?.scenes ?? []).flatMap((scene) =>
    scene.hotspots.filter((hotspot) => hotspot.visible).map((hotspot) => ({
      scene,
      hotspot,
      category: homePinCategory(scene, hotspot),
      key: `${scene.id}:${hotspot.id}`,
    })),
  ), [showroom]);
  const homePinProductChoices = useMemo(() => {
    const presentations = new Map((showroom?.productPresentations ?? []).map((presentation) => [presentation.productId, presentation]));
    const products = (showroomProductsQuery.data ?? []).filter((product) => product.isActive !== false && product.imageUrls?.length).map((product) => {
      const source = product as HomeCatalogProduct;
      const presentation = presentations.get(product.id);
      const imageCandidates = [...(presentation?.imageUrls ?? []), ...product.imageUrls];
      const imageUrl = imageCandidates.map(homeProductImageUrl).find(Boolean);
      return imageUrl ? { product: source, presentation, imageUrl } : undefined;
    }).filter((product): product is NonNullable<typeof product> => Boolean(product));
    const choices = new Map<string, HomePinProductChoice>();
    const usedRepresentativeIds = new Set<number>();
    const sortByRelevance = (pin: (typeof homePins)[number], a: (typeof products)[number], b: (typeof products)[number]) =>
      homeProductRelevance(homePinLabel(pin.scene, pin.hotspot, false), pin.hotspot.subcategory, b.product)
        - homeProductRelevance(homePinLabel(pin.scene, pin.hotspot, false), pin.hotspot.subcategory, a.product)
        || a.product.name.localeCompare(b.product.name);

    for (const pin of homePins) {
      const exactProducts = products.filter(({ product, presentation }) =>
        pin.hotspot.productIds.includes(product.id)
        || Boolean(presentation?.pinIds?.includes(pin.key))
        || product.showroomPinId === pin.key
        || Boolean(product.showroomPinIds?.includes(pin.key)),
      ).sort((a, b) => sortByRelevance(pin, a, b));
      const exactProduct = exactProducts[0];
      const representativeProducts = products
        .filter(({ product }) => homeProductFitsPinCategory(pin.category, product))
        .sort((a, b) => sortByRelevance(pin, a, b));
      const representative = exactProduct
        ?? representativeProducts.find(({ product }) => !usedRepresentativeIds.has(product.id))
        ?? representativeProducts[0];
      if (!representative) continue;

      usedRepresentativeIds.add(representative.product.id);
      const presentationName = pin && (i18n.language.startsWith("es")
        ? representative.presentation?.nameI18n?.es
        : representative.presentation?.nameI18n?.en);
      const localizedProduct = representative.product as HomeCatalogProduct;
      const productName = presentationName?.trim()
        || (i18n.language.startsWith("es") ? localizedProduct.nameEs?.trim() : localizedProduct.nameEn?.trim())
        || representative.product.name;
      choices.set(pin.key, {
        imageUrl: representative.imageUrl,
        displayName: productName,
        imageAlt: englishImageAlt({
          imageAltEn: (localizedProduct as HomeCatalogProduct & { imageAltEn?: string }).imageAltEn,
          descriptionEn: representative.presentation?.descriptionI18n?.en || localizedProduct.descriptionEn,
          description: representative.product.description,
          nameEn: localizedProduct.nameEn,
          name: representative.product.name,
        }),
        exact: Boolean(exactProduct),
      });
    }
    return choices;
  }, [homePins, i18n.language, showroom?.productPresentations, showroomProductsQuery.data]);
  const visibleHomePins = activePinFilter === "all"
    ? homePins
    : homePins.filter((pin) => pin.category === activePinFilter);
  const heroGateProject = visibleGateProjects[0] ?? completedGateProjects[0];
  const heroPoster = gateProjectCover(heroGateProject) ?? `${BASE}/images/showroom-gate-gallery-example.webp`;
  const heroDescription = heroGateProject?.descriptionEn?.trim()
    || `${heroGateProject?.titleEn?.trim() || heroGateProject?.title || "Completed gate installation"} — completed gate installation`;
  const publicTestimonials = (testimonialsQuery.data ?? []).slice(0, 3);
  const homeContent = (savedHomePage?.page?.content ?? {}) as Record<string, unknown>;
  const homeCopy = (key: string, fallbackEn: string, fallbackEs: string) =>
    siteText(homeContent, key, isEs ? "es" : "en", isEs ? fallbackEs : fallbackEn);
  const getCustomerTypeLabel = (customerType: Exclude<QuickQuoteForm["customerType"], "">) => {
    const option = CUSTOMER_TYPE_OPTIONS.find((item) => item.value === customerType);
    return option
      ? homeCopy(option.contentKey, option.labelEn, option.labelEs)
      : customerType;
  };
  const customerTypeEnabled = homeContent.customerTypeEnabled !== false;
  const fallbackSeoTitle = isEs
    ? "Portones y cercas a medida en Clearwater, FL | Iron Transformation"
    : "Custom Gates & Fencing in Clearwater, FL | Iron Transformation";
  const fallbackSeoDescription = isEs
    ? "Diseñamos portones, cercas y barandas de hierro en Clearwater y Tampa Bay. Cuéntanos tu idea y solicita una cotización sin compromiso."
    : "Custom gates, fences, and railings designed and fabricated for Clearwater and Tampa Bay properties. Tell us about your project and request a free estimate.";
  const configuredSeoTitle = siteText(homeContent, "seoTitle", isEs ? "es" : "en", fallbackSeoTitle).trim();
  const seoTitle = /^iron transformation$/i.test(configuredSeoTitle)
    ? fallbackSeoTitle
    : removeServiceAreaClaim(configuredSeoTitle) || fallbackSeoTitle;
  const seoDescription = removeServiceAreaClaim(
    siteText(homeContent, "seoDescription", isEs ? "es" : "en", fallbackSeoDescription),
  ) || fallbackSeoDescription;
  const [businessPhone, setBusinessPhone] = useState("+1 813 797 2316");
  const [quickQuote, setQuickQuote] = useState<QuickQuoteForm>({
    name: "",
    email: "",
    phone: "",
    zipCode: "",
    customerType: "",
    project: "Gate",
    projectDetails: "",
    dimensions: "",
  });
  const [quickQuoteStep, setQuickQuoteStep] = useState<1 | 2 | 3>(1);
  const [uploadedPhotos, setUploadedPhotos] = useState<{ name: string; url: string }[]>([]);
  const [photoError, setPhotoError] = useState("");
  const photoInputRef = useRef<HTMLInputElement>(null);
  const storageBase = `${BASE}/api/storage`;
  const { uploadFile, isUploading, progress: uploadProgress } = useUpload({ basePath: storageBase });
  const [quickQuoteSent, setQuickQuoteSent] = useState(false);
  useLeadDraft({
    name: quickQuote.name, phone: quickQuote.phone, email: quickQuote.email,
    zipCode: quickQuote.zipCode, project: quickQuote.project, customerType: quickQuote.customerType, source: "home",
    contactPreference: quickQuote.email.trim() ? "email" : quickQuote.phone.trim() ? "call" : undefined,
    notes: [
      quickQuote.projectDetails.trim(),
      quickQuote.dimensions.trim() ? `${isEs ? "Medidas aproximadas" : "Approximate dimensions"}: ${quickQuote.dimensions.trim()}` : "",
    ].filter(Boolean).join("\n\n"),
    step: quickQuoteStep,
    uploadedPhotos,
  }, quickQuoteSent);
  const [quickQuoteError, setQuickQuoteError] = useState("");
  const appointmentSelection: QuoteAppointmentSelection = DEFAULT_QUOTE_APPOINTMENT_SELECTION;
  const createQuote = useCreateQuote();

  const handleHomePhotoUpload = async (event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.currentTarget.files ?? []);
    event.currentTarget.value = "";
    if (!files.length) return;
    setPhotoError("");
    const remainingSlots = Math.max(0, 6 - uploadedPhotos.length);
    if (files.length > remainingSlots) {
      setPhotoError(isEs ? "Puedes adjuntar hasta 6 fotos." : "You can attach up to 6 photos.");
    }

    const acceptedTypes = new Set(["image/jpeg", "image/png", "image/webp", "image/gif", "image/heic", "image/heif"]);
    for (const file of files.slice(0, remainingSlots)) {
      if (!acceptedTypes.has(file.type.toLowerCase())) {
        setPhotoError(isEs
          ? "Usa fotos JPG, PNG, WebP, GIF o HEIC."
          : "Use JPG, PNG, WebP, GIF, or HEIC photos.");
        continue;
      }
      if (file.size > 20 * 1024 * 1024) {
        setPhotoError(isEs ? "Cada foto debe pesar 20 MB o menos." : "Each photo must be 20 MB or smaller.");
        continue;
      }
      const result = await uploadFile(file);
      if (!result) {
        setPhotoError(isEs
          ? "No se pudo subir una de las fotos. Revisa tu conexión e inténtalo de nuevo."
          : "One photo could not be uploaded. Check your connection and try again.");
        continue;
      }
      setUploadedPhotos((previous) => [...previous, { name: file.name, url: result.objectPath }]);
    }
  };

  const removeHomePhoto = (index: number) => {
    setUploadedPhotos((previous) => previous.filter((_, photoIndex) => photoIndex !== index));
  };

  const hasValidQuickQuoteContact = () => {
    const email = quickQuote.email.trim();
    const phone = quickQuote.phone.trim();
    const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
    const phoneDigits = phone.replace(/\D/g, "");
    const validPhone = phoneDigits.length >= 7 && /^\+?[0-9().\-\s]+$/.test(phone);
    const valid = Boolean(email || phone) && (!email || validEmail) && (!phone || validPhone);
    if (!valid) {
      setQuickQuoteError(isEs
        ? "Ingresa un correo electrónico válido o un número de teléfono válido. Puedes proporcionar ambos."
        : "Enter a valid email address or phone number. You may provide both.");
      trackQuickQuoteEvent("quote_validation_failed", { stage: "contact", step: 1 });
    }
    return valid;
  };

  const advanceQuickQuote = (event: MouseEvent<HTMLButtonElement>, nextStep: 2 | 3) => {
    event.preventDefault();
    if (quickQuoteStep === 1 && !event.currentTarget.form?.reportValidity()) return;
    if (quickQuoteStep === 1 && !hasValidQuickQuoteContact()) return;
    setQuickQuoteError("");
    trackQuickQuoteEvent("quote_step_completed", {
      stage: quickQuoteStep === 1 ? "contact" : "project",
      step: quickQuoteStep,
    });
    setQuickQuoteStep(nextStep);
    trackQuickQuoteEvent("quote_step_viewed", {
      stage: nextStep === 2 ? "project" : "review",
      step: nextStep,
    });
  };

  useEffect(() => {
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const reveals = Array.from(document.querySelectorAll<HTMLElement>("[data-home-reveal]"));
    if (!reducedMotion.matches && "IntersectionObserver" in window) {
      const observer = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("home-is-visible");
            observer.unobserve(entry.target);
          }
        });
      }, { threshold: 0.08, rootMargin: "0px 0px -24px 0px" });
      reveals.forEach((element) => observer.observe(element));
      return () => observer.disconnect();
    }
    reveals.forEach((element) => element.classList.add("home-is-visible"));
    return undefined;
  }, []);

  useEffect(() => {
    const video = heroVideoRef.current;
    if (!video) return;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const syncPlayback = () => {
      const shouldPlay = !reducedMotion.matches;
      setHeroAutoplayEnabled(shouldPlay);
      if (!shouldPlay) {
        video.pause();
        return;
      }
      void video.play().catch(() => undefined);
    };
    syncPlayback();
    reducedMotion.addEventListener("change", syncPlayback);
    return () => reducedMotion.removeEventListener("change", syncPlayback);
  }, []);

  useEffect(() => {
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const scenes = Array.from(document.querySelectorAll<HTMLElement>("[data-home-parallax]"));
    let queued = false;
    const updateParallax = () => {
      queued = false;
      const enabled = !reducedMotion.matches && window.innerWidth > 680;
      scenes.forEach((scene) => {
        const rect = scene.getBoundingClientRect();
        const offset = enabled
          ? Math.max(-8, Math.min(8, (window.innerHeight / 2 - rect.top - rect.height / 2) * 0.018))
          : 0;
        scene.style.setProperty("--home-parallax-offset", `${offset.toFixed(2)}px`);
      });
    };
    const schedule = () => {
      if (queued) return;
      queued = true;
      window.requestAnimationFrame(updateParallax);
    };
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    reducedMotion.addEventListener("change", schedule);
    updateParallax();
    return () => {
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      reducedMotion.removeEventListener("change", schedule);
    };
  }, []);

  useSEO({
    title: seoTitle,
    description: seoDescription,
    canonical: savedHomePage?.page?.canonicalPath && savedHomePage.page.canonicalPath !== "/"
      ? savedHomePage.page.canonicalPath
      : "https://irontransformation.com/",
  });

  useEffect(() => {
    fetch(`${BASE}/api/seo/business-profile`)
      .then((response) => (response.ok ? response.json() : null))
      .then((profile) => {
        if (profile?.businessPhone) setBusinessPhone(profile.businessPhone);
      })
      .catch(() => undefined);
  }, []);

  const phoneHref = `tel:${businessPhone.replace(/[^\d+]/g, "")}`;
  const draftProjectLabel = isEs
    ? ({
        Gate: "Portón",
        Railing: "Barandal",
        "Iron door": "Puerta de hierro",
        "Iron Door": "Puerta de hierro",
        Fence: "Cerca",
        "Stair Railing": "Barandal de escalera",
        Other: "Otro proyecto",
      } as Record<string, string>)[quickQuote.project] ?? quickQuote.project
    : quickQuote.project;
  const mailDraftBody = [
    isEs ? "Solicitud de cotización desde la página principal" : "Quote request from the home page",
    "",
    `${isEs ? "Nombre" : "Name"}: ${quickQuote.name.trim() || (isEs ? "Pendiente" : "Not provided")}`,
    ...(quickQuote.email.trim() ? [`${isEs ? "Correo" : "Email"}: ${quickQuote.email.trim()}`] : []),
    ...(quickQuote.phone.trim() ? [`${isEs ? "Teléfono" : "Phone"}: ${quickQuote.phone.trim()}`] : []),
    ...(quickQuote.zipCode.trim() ? [`ZIP code: ${quickQuote.zipCode.trim()}`] : []),
    `${isEs ? "Proyecto" : "Project"}: ${draftProjectLabel}`,
    ...(quickQuote.projectDetails.trim() ? [`${isEs ? "Detalles" : "Details"}: ${quickQuote.projectDetails.trim()}`] : []),
    ...(quickQuote.dimensions.trim() ? [`${isEs ? "Medidas aproximadas" : "Approximate dimensions"}: ${quickQuote.dimensions.trim()}`] : []),
    ...(uploadedPhotos.length
      ? [`${isEs ? "Fotos seleccionadas" : "Photos selected"}: ${uploadedPhotos.length} — ${isEs ? "adjúntalas a este correo antes de enviarlo" : "attach them to this email before sending"}`]
      : []),
  ].join("\n");
  const mailDraftHref = `mailto:sales@irontransformation.com?subject=${encodeURIComponent(isEs ? `Cotización de ${draftProjectLabel}` : `${draftProjectLabel} estimate`)}&body=${encodeURIComponent(mailDraftBody)}`;

  const quoteFlowIdRef = useRef<string | null>(null);
  if (!quoteFlowIdRef.current) quoteFlowIdRef.current = createAnalyticsFlowId();
  const quoteFlowId = quoteFlowIdRef.current;
  const formInteracted = useRef(false);
  const quoteStartedTracked = useRef(false);
  const lastQuoteActivityAt = useRef(0);
  const lastNativeValidationAt = useRef(0);
  const trackQuickQuoteEvent = (
    eventName: AnalyticsEventName,
    metadata: Record<string, string | number | boolean> = {},
    conversionContact?: Parameters<typeof trackEvent>[2],
  ) => {
    const eventMetadata = {
      quote_flow_id: quoteFlowId,
      flow_type: "home_quick",
      stage: "contact",
      project_type: quickQuote.project,
      ...metadata,
    };
    if (eventName === "quote_started") {
      if (hasAnalyticsConsent()) quoteStartedTracked.current = true;
    } else if (!quoteStartedTracked.current && hasAnalyticsConsent()) {
      quoteStartedTracked.current = true;
      trackEvent("quote_started", {
        ...eventMetadata,
        stage: typeof metadata.stage === "string" ? metadata.stage : "contact",
      });
    }
    trackEvent(eventName, eventMetadata, conversionContact);
  };
  const handleFormInteraction = () => {
    if (formInteracted.current) return;
    formInteracted.current = true;
    lastQuoteActivityAt.current = Date.now();
    trackQuickQuoteEvent("quote_started", { stage: "contact", step: 1 });
    trackQuickQuoteEvent("quote_step_viewed", { stage: "contact", step: 1 });
  };
  const handleQuickQuoteActivity = () => {
    if (!formInteracted.current) return;
    const now = Date.now();
    if (now - lastQuoteActivityAt.current < 30_000) return;
    lastQuoteActivityAt.current = now;
    trackQuickQuoteEvent("quote_activity", {
      stage: quickQuoteStep === 1 ? "contact" : quickQuoteStep === 2 ? "project" : "review",
      step: quickQuoteStep,
    });
  };
  const handleNativeQuoteValidation = () => {
    const now = Date.now();
    if (now - lastNativeValidationAt.current < 3_000) return;
    lastNativeValidationAt.current = now;
    handleFormInteraction();
    trackQuickQuoteEvent("quote_validation_failed", { stage: "contact", step: 1 });
  };

  const handleQuickQuote = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setQuickQuoteError("");
    if (quickQuoteStep < 3) {
      if (quickQuoteStep === 1 && !event.currentTarget.reportValidity()) return;
      if (quickQuoteStep === 1 && !hasValidQuickQuoteContact()) return;
      const nextStep = (quickQuoteStep + 1) as 2 | 3;
      trackQuickQuoteEvent("quote_step_completed", {
        stage: quickQuoteStep === 1 ? "contact" : "project",
        step: quickQuoteStep,
      });
      setQuickQuoteStep(nextStep);
      trackQuickQuoteEvent("quote_step_viewed", {
        stage: nextStep === 2 ? "project" : "review",
        step: nextStep,
      });
      return;
    }
    const email = quickQuote.email.trim();
    const phone = quickQuote.phone.trim();
    const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
    const phoneDigits = quickQuote.phone.replace(/\D/g, "");
    const validPhone = phoneDigits.length >= 7 && /^\+?[0-9().\-\s]+$/.test(phone);
    const hasReachableContact = Boolean(email || phone);
    const validZip = /^[0-9]{5}(?:-[0-9]{4})?$/.test(quickQuote.zipCode.trim());
    if (
      quickQuote.name.trim().length < 2
      || (customerTypeEnabled && !quickQuote.customerType)
      || !hasReachableContact
      || (email && !validEmail)
      || (phone && !validPhone)
      || !validZip
    ) {
      setQuickQuoteStep(1);
      setQuickQuoteError(isEs
        ? "Revisa tu nombre, el tipo de cliente, un correo electrónico o teléfono válido y el código postal."
        : "Check your name, customer type, a valid email address or phone number, and ZIP code.");
      trackQuickQuoteEvent("quote_validation_failed", { stage: "contact", step: 1 });
      return;
    }
    if (isUploading) {
      setQuickQuoteStep(2);
      setPhotoError(isEs ? "Espera a que terminen de subir las fotos." : "Wait for the photos to finish uploading.");
      return;
    }
    trackQuickQuoteEvent("quote_submit_attempted", { stage: "submission", step: 3 });
    createQuote.mutate(
      {
        data: {
          customerName: quickQuote.name.trim(),
          customerEmail: email || undefined,
          customerPhone: phone || undefined,
          zipCode: quickQuote.zipCode.trim() || undefined,
          projectType: quickQuote.project,
          ...(customerTypeEnabled && quickQuote.customerType ? { customerType: quickQuote.customerType } : {}),
          notes: [
            quickQuote.projectDetails.trim(),
            quickQuote.dimensions.trim()
              ? `${isEs ? "Medidas aproximadas" : "Approximate dimensions"}: ${quickQuote.dimensions.trim()}`
              : "",
            uploadedPhotos.length
              ? `${isEs ? "Fotos del cliente" : "Customer photos"}:\n${uploadedPhotos.map((photo) => photo.url).join("\n")}`
              : "",
          ].filter(Boolean).join("\n\n") || undefined,
          contactPreference: email ? "email" : "phone",
          pageSource: "home-studio",
          ...quoteAppointmentPayload(appointmentSelection),
        },
      },
      {
        onSuccess: (response) => {
          if (wasQuoteSubmissionFiltered(response)) {
            trackQuickQuoteEvent("quote_submission_filtered", { stage: "submission", step: 3 });
          } else {
            trackQuickQuoteEvent("quote_submitted", { stage: "submission", step: 3, quick_form: true }, {
              email: email || undefined,
              phone: phone || undefined, transactionId: "id" in response ? response.id : undefined,
            });
          }
          setQuickQuoteSent(true);
        },
        onError: () => {
          trackQuickQuoteEvent("quote_submit_failed", { stage: "submit_error", step: 3 });
          setQuickQuoteError(t("studio_home.quick_quote_error"));
        },
      },
    );
  };

  return (
    <main className="home-editorial-page" data-testid="home-content">
      <section className="home-editorial-hero" aria-labelledby="home-editorial-title">
        <div className="home-editorial-container home-editorial-hero-grid">
          <div className="home-editorial-hero-copy" data-home-reveal>
            <p className="home-editorial-eyebrow">{isEs ? "Portones, cercas y barandas · Clearwater, Florida" : "Gates, fences & railings · Clearwater, Florida"}</p>
            <h1 id="home-editorial-title" data-testid="heading-home-hero">
              {isEs
                ? <>Portones, cercas y barandas<br />de hierro a medida en <em>Clearwater, FL.</em></>
                : <>Custom iron gates, fences &amp;<br />railings in <em>Clearwater, FL.</em></>}
            </h1>
            <p className="home-editorial-hero-description">
              {isEs
                 ? "Diseño, fabricación e instalación de un solo equipo en Clearwater para hogares, constructores y diseñadores de Tampa Bay."
                 : "Designed, fabricated and installed by one team in Clearwater for homeowners, builders and designers across Tampa Bay."}
            </p>
            <a className="home-editorial-button" href="#quote" data-testid="link-home-hero-quote">
              {isEs ? "Solicitar cotización" : "Request a quote"} <ArrowUpRight aria-hidden="true" />
            </a>
            <Link className="home-editorial-secondary-link" href="/virtual-showroom" data-testid="link-home-hero-showroom">
              {isEs ? "Ver el showroom" : "Explore the showroom"} <ArrowUpRight aria-hidden="true" />
            </Link>
            <a className="home-editorial-phone" href={phoneHref} data-testid="link-home-hero-phone">
              <Phone aria-hidden="true" /> {isEs ? "Llama" : "Call"} {businessPhone}
            </a>
            <p className="home-editorial-note">{isEs ? "Hierro arquitectónico para entradas, límites y espacios interiores." : "Architectural ironwork for entrances, boundaries and interior spaces."}</p>
          </div>
          <div className="home-editorial-hero-photo" data-home-parallax data-home-reveal>
            {activeHeroMediaType === "video" ? (
              <video
                key={activeAdminHeroSlide?.id ?? "home-hero-reel"}
                ref={heroVideoRef}
                src={activeHeroMediaUrl}
                poster={heroPoster}
                autoPlay={heroAutoplayEnabled}
                muted
                playsInline
                preload="metadata"
                onEnded={() => setActiveHeroSlideIndex((current) => (current + 1) % heroSlideCount)}
                onError={() => setHomeHeroSlidesError(true)}
                role="img"
                aria-label={activeHeroSlogan || (heroGateProject ? heroDescription : "Custom ironwork in Clearwater, Florida")}
                width={1024}
                height={576}
                data-testid="img-home-hero-gate"
              />
            ) : (
              <img
                key={activeAdminHeroSlide?.id}
                src={activeHeroMediaUrl}
                alt={activeHeroSlogan || (isEs ? "Portón de hierro personalizado en Clearwater, Florida" : "Custom iron gate in Clearwater, Florida")}
                width={1024}
                height={576}
                loading={activeHeroSlideIndex === 1 ? "eager" : "lazy"}
                fetchPriority={activeHeroSlideIndex === 1 ? "high" : "auto"}
                decoding="async"
                onError={() => {
                  setHomeHeroSlidesError(true);
                  setActiveHeroSlideIndex(0);
                }}
                data-testid="img-home-hero-gate"
              />
            )}
            {activeHeroSlogan && <p className="home-editorial-hero-slogan">{activeHeroSlogan}</p>}
            {homeHeroSlides.length > 0 && (
              <div className="home-editorial-hero-controls" aria-label={isEs ? "Diapositivas del inicio" : "Homepage slides"}>
                {Array.from({ length: heroSlideCount }, (_, index) => (
                  <button
                    key={index === 0 ? "video" : homeHeroSlides[index - 1]?.id}
                    type="button"
                    aria-label={index === 0
                      ? (isEs ? "Mostrar video del inicio" : "Show homepage video")
                      : `${isEs ? "Mostrar diapositiva" : "Show slide"} ${index}`}
                    aria-pressed={activeHeroSlideIndex === index}
                    onClick={() => setActiveHeroSlideIndex(index)}
                  />
                ))}
              </div>
            )}
            {homeHeroSlidesLoaded && (homeHeroSlidesError || homeHeroSlides.length === 0) && (
              <p className="home-editorial-hero-status" role="status">
                {isEs
                  ? homeHeroSlidesError ? "No se pudieron cargar las imágenes del inicio; mostramos el video." : "No hay imágenes activas; mostramos el video."
                  : homeHeroSlidesError ? "Homepage images could not load; showing the video." : "No active homepage images; showing the video."}
              </p>
            )}
          </div>
        </div>
      </section>

      <section className="home-editorial-trust" aria-label={isEs ? "Experiencia de Iron Transformation" : "Iron Transformation experience"}>
        <div className="home-editorial-container home-editorial-trust-list">
          <a href="https://www.bbb.org/us/fl/clearwater/profile/metal-fabrication/iron-transformation-llc-0653-90377330" target="_blank" rel="noopener noreferrer">
            <span aria-hidden="true">01</span><strong>{homeCopy("trustItem1", "BBB Accredited Business", "Empresa acreditada por BBB")}</strong>
          </a>
          <div><span aria-hidden="true">02</span><strong>{homeCopy("trustItem2", "Award-winning ironwork · 2018, 2023 & 2024", "Herrería reconocida en 2018, 2023 y 2024")}</strong></div>
          <div><span aria-hidden="true">03</span><strong>{homeCopy("trustItem3", "Design, fabrication and installation", "Diseño, fabricación e instalación")}</strong></div>
          {publicMapSettings?.enabled && publishedMapProjects?.length ? (
            <div><span aria-hidden="true">04</span><strong>{isEs ? `${publishedMapProjects.length} instalaciones en el mapa` : `${publishedMapProjects.length} completed installations on the map`}</strong></div>
          ) : null}
        </div>
      </section>

      <section id="quote" className="home-editorial-container home-editorial-estimate" aria-labelledby="home-estimate-title" data-home-reveal>
        <form
          className="home-editorial-estimate-card"
          onSubmit={handleQuickQuote}
          onFocusCapture={handleQuickQuoteActivity}
          onChangeCapture={handleQuickQuoteActivity}
          onInvalidCapture={handleNativeQuoteValidation}
          data-testid="form-home-quick-quote"
        >
          <div className="home-editorial-estimate-heading">
            <div>
              <h2 id="home-estimate-title" data-testid="heading-home-estimate">{homeCopy("quoteTitle", "Tell us about your project.", "Cuéntanos sobre tu proyecto.")}</h2>
              <p>{homeCopy("quoteIntro", "No design selected? We can help.", "¿Aún no tienes un diseño? Te podemos ayudar.")}</p>
            </div>
            <span>{isEs ? "Solicitud sin compromiso" : "No-obligation request"}</span>
          </div>
          {!quickQuoteSent && (
            <div className="home-editorial-stepper" aria-label={isEs ? `Paso ${quickQuoteStep} de 3` : `Step ${quickQuoteStep} of 3`}>
              <div className="home-editorial-stepper-heading">
                <span>{isEs ? `Paso ${quickQuoteStep} de 3` : `Step ${quickQuoteStep} of 3`}</span>
                <span>{quickQuoteStep === 1
                  ? (isEs ? "Contacto y proyecto" : "Contact and project")
                  : quickQuoteStep === 2
                    ? (isEs ? "Detalles y fotos" : "Details and photos")
                    : (isEs ? "Revisar y enviar" : "Review and send")}</span>
              </div>
              <div
                className="home-editorial-stepper-track"
                role="progressbar"
                aria-valuemin={1}
                aria-valuemax={3}
                aria-valuenow={quickQuoteStep}
                aria-label={isEs ? "Progreso de la cotización" : "Quote progress"}
              >
                <span style={{ width: `${(quickQuoteStep / 3) * 100}%` }} />
              </div>
            </div>
          )}
          {quickQuoteSent ? (
            <div className="home-editorial-success" role="status" data-testid="status-home-quote-success">
              <Check aria-hidden="true" />
              <div>
                <strong>{isEs ? "Solicitud recibida" : "Request received"}</strong>
                <p>{isEs ? "Recibimos tu solicitud. Nuestro equipo te contactará para revisar los detalles." : "We received your request. Our team will contact you to review the details."}</p>
              </div>
              <QuoteSubmissionSummary
                appointmentSelection={appointmentSelection}
                items={[
                  { label: isEs ? "Nombre" : "Name", value: quickQuote.name },
                  { label: isEs ? "Correo" : "Email", value: quickQuote.email },
                  { label: isEs ? "Teléfono" : "Phone", value: quickQuote.phone },
                  { label: isEs ? "Proyecto" : "Project", value: draftProjectLabel },
                  { label: isEs ? "Código postal" : "ZIP code", value: quickQuote.zipCode },
                  { label: isEs ? "Fotos de referencia" : "Reference photos", value: uploadedPhotos.length ? String(uploadedPhotos.length) : "" },
                ]}
              />
            </div>
          ) : (
            <>
              {quickQuoteStep === 1 && (
                <div className="home-editorial-form-grid">
                {customerTypeEnabled && (
                  <fieldset className="home-editorial-customer-fieldset">
                    <legend>{homeCopy("customerTypeLabel", "I am a", "Soy")}</legend>
                    <div className="home-editorial-customer-types" role="radiogroup" aria-label={homeCopy("customerTypeLabel", "I am a", "Soy")}>
                      {CUSTOMER_TYPE_OPTIONS.map((option) => (
                        <label
                          key={option.value}
                          className={quickQuote.customerType === option.value ? "is-selected" : ""}
                        >
                          <input
                            type="radio"
                            name="home-quote-customer-type"
                            value={option.value}
                            required
                            checked={quickQuote.customerType === option.value}
                            onFocus={handleFormInteraction}
                            onChange={(event) => setQuickQuote({
                              ...quickQuote,
                              customerType: event.target.value as Exclude<QuickQuoteForm["customerType"], "">,
                            })}
                            data-testid={`radio-home-quote-customer-type-${option.value}`}
                          />
                          <span>{homeCopy(option.contentKey, option.labelEn, option.labelEs)}</span>
                        </label>
                      ))}
                    </div>
                  </fieldset>
                )}
                <label>
                  <span>{isEs ? "Nombre completo *" : "Full name *"}</span>
                      <Input id="home-quote-name" required minLength={2} maxLength={160} type="text" autoComplete="name" value={quickQuote.name} onFocus={handleFormInteraction} onChange={(event) => setQuickQuote({ ...quickQuote, name: event.target.value })} data-testid="input-home-quote-name" />
                </label>
                <label>
                  <span>{isEs ? "Correo electrónico (opcional)" : "Email address (optional)"}</span>
                  <Input id="home-quote-email" type="email" autoComplete="email" inputMode="email" aria-describedby="home-quote-contact-hint" value={quickQuote.email} onFocus={handleFormInteraction} onChange={(event) => setQuickQuote({ ...quickQuote, email: event.target.value })} data-testid="input-home-quote-email" />
                </label>
                <label>
                  <span>{isEs ? "Teléfono (opcional)" : "Phone number (optional)"}</span>
                  <Input id="home-quote-phone" minLength={7} maxLength={40} type="tel" autoComplete="tel" inputMode="tel" aria-describedby="home-quote-contact-hint" value={quickQuote.phone} onFocus={handleFormInteraction} onChange={(event) => setQuickQuote({ ...quickQuote, phone: event.target.value })} data-testid="input-home-quote-phone" />
                </label>
                <p id="home-quote-contact-hint" className="home-editorial-contact-hint">{isEs
                  ? "Proporciona un correo electrónico o un teléfono válido. Puedes compartir ambos."
                  : "Provide a valid email address or phone number. You may include both."}</p>
                <label>
                  <span>{isEs ? "Código postal *" : "ZIP code *"}</span>
                  <Input
                    id="home-quote-zip"
                    required
                    type="text"
                    autoComplete="postal-code"
                    inputMode="numeric"
                    pattern="[0-9]{5}(-[0-9]{4})?"
                    maxLength={10}
                    value={quickQuote.zipCode}
                    onFocus={handleFormInteraction}
                    onChange={(event) => setQuickQuote({ ...quickQuote, zipCode: event.target.value })}
                    data-testid="input-home-quote-zip"
                  />
                </label>
                <label className="home-editorial-project-type">
                  <span>{isEs ? "Tipo de proyecto *" : "Project type *"}</span>
                  <Select
                    value={quickQuote.project}
                    onValueChange={(value) => setQuickQuote({ ...quickQuote, project: value as QuickQuoteForm["project"] })}
                  >
                    <SelectTrigger
                      id="home-quote-project"
                      className="home-editorial-select"
                      onFocus={handleFormInteraction}
                      aria-label={isEs ? "Tipo de proyecto" : "Project type"}
                      data-testid="select-home-quote-project"
                    >
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Gate">{isEs ? "Portón" : "Gate"}</SelectItem>
                      <SelectItem value="Railing">{isEs ? "Barandal" : "Railing"}</SelectItem>
                      <SelectItem value="Iron Door">{isEs ? "Puerta de hierro" : "Iron door"}</SelectItem>
                      <SelectItem value="Fence">{isEs ? "Cerca" : "Fence"}</SelectItem>
                      <SelectItem value="Stair Railing">{isEs ? "Barandal de escalera" : "Stair railing"}</SelectItem>
                      <SelectItem value="Other">{isEs ? "Otro proyecto" : "Other project"}</SelectItem>
                    </SelectContent>
                  </Select>
                </label>
                </div>
              )}
              {quickQuoteStep === 2 && (
                <>
                  <div className="home-editorial-form-grid home-editorial-project-step">
                    <label className="home-editorial-details">
                      <span>{isEs ? "Cuéntanos un poco más (opcional)" : "Tell us a little more (optional)"}</span>
                      <textarea
                        value={quickQuote.projectDetails}
                        maxLength={3000}
                        onFocus={handleFormInteraction}
                        onChange={(event) => setQuickQuote({ ...quickQuote, projectDetails: event.target.value })}
                        placeholder={isEs ? "Estilo, uso o algo que te gustaría cambiar…" : "Style, use, or something you want to change…"}
                        data-testid="textarea-home-quote-details"
                      />
                    </label>
                    <label className="home-editorial-details">
                      <span>{isEs ? "Medidas aproximadas (opcional)" : "Approximate dimensions (optional)"}</span>
                      <Input
                        value={quickQuote.dimensions}
                        maxLength={120}
                        onChange={(event) => setQuickQuote({ ...quickQuote, dimensions: event.target.value })}
                        placeholder={isEs ? "Por ejemplo: 12 pies de ancho" : "For example: 12 feet wide"}
                        data-testid="input-home-quote-dimensions"
                      />
                    </label>
                  </div>
                  <div className="home-editorial-photo-upload">
                    <div>
                      <strong>{isEs ? "Fotos de referencia (opcional)" : "Reference photos (optional)"}</strong>
                      <p>{isEs ? "JPG, PNG, WebP, GIF o HEIC · hasta 6 fotos de 20 MB." : "JPG, PNG, WebP, GIF, or HEIC · up to 6 photos, 20 MB each."}</p>
                    </div>
                    <input
                      ref={photoInputRef}
                      type="file"
                      multiple
                      accept=".jpg,.jpeg,.png,.webp,.gif,.heic,.heif"
                      className="sr-only"
                      onChange={handleHomePhotoUpload}
                      disabled={isUploading || uploadedPhotos.length >= 6}
                      data-testid="input-home-quote-photos"
                    />
                    <Button
                      type="button"
                      variant="outline"
                      disabled={isUploading || uploadedPhotos.length >= 6}
                      onClick={() => photoInputRef.current?.click()}
                      data-testid="button-home-quote-add-photos"
                    >
                      {isUploading
                        ? (isEs ? `Subiendo ${uploadProgress}%` : `Uploading ${uploadProgress}%`)
                        : (isEs ? `Añadir fotos (${uploadedPhotos.length}/6)` : `Add photos (${uploadedPhotos.length}/6)`)}
                    </Button>
                    {uploadedPhotos.length > 0 && (
                      <ul className="home-editorial-uploaded-photos">
                        {uploadedPhotos.map((photo, index) => (
                          <li key={`${photo.url}-${index}`}>
                            <img src={`${storageBase}${photo.url}`} alt="" loading="lazy" />
                            <span>{photo.name}</span>
                            <Button type="button" variant="outline" onClick={() => removeHomePhoto(index)} aria-label={isEs ? `Quitar ${photo.name}` : `Remove ${photo.name}`}>
                              {isEs ? "Quitar" : "Remove"}
                            </Button>
                          </li>
                        ))}
                      </ul>
                    )}
                    {photoError && <p className="home-editorial-error" role="alert" data-testid="status-home-photo-error">{photoError}</p>}
                  </div>
                </>
              )}
              {quickQuoteStep === 3 && (
                <>
                  <dl className="home-editorial-request-review" data-testid="home-quote-review">
                    <div><dt>{isEs ? "Nombre" : "Name"}</dt><dd>{quickQuote.name}</dd></div>
                    {quickQuote.email.trim() && <div><dt>{isEs ? "Correo" : "Email"}</dt><dd>{quickQuote.email}</dd></div>}
                    {quickQuote.phone.trim() && <div><dt>{isEs ? "Teléfono" : "Phone"}</dt><dd>{quickQuote.phone}</dd></div>}
                    <div><dt>{isEs ? "Proyecto" : "Project"}</dt><dd>{draftProjectLabel}</dd></div>
                    {quickQuote.customerType && <div><dt>{isEs ? "Tipo de cliente" : "Customer type"}</dt><dd>{getCustomerTypeLabel(quickQuote.customerType)}</dd></div>}
                    <div><dt>{isEs ? "Código postal" : "ZIP code"}</dt><dd>{quickQuote.zipCode}</dd></div>
                    {quickQuote.projectDetails.trim() && <div><dt>{isEs ? "Detalles" : "Details"}</dt><dd>{quickQuote.projectDetails}</dd></div>}
                    {quickQuote.dimensions.trim() && <div><dt>{isEs ? "Medidas aproximadas" : "Approximate dimensions"}</dt><dd>{quickQuote.dimensions}</dd></div>}
                    <div><dt>{isEs ? "Fotos de referencia" : "Reference photos"}</dt><dd>{uploadedPhotos.length}</dd></div>
                  </dl>
                </>
              )}
              {quickQuoteError && <p className="home-editorial-error" role="alert" data-testid="status-home-quote-error">{quickQuoteError}</p>}
              <div className="home-editorial-form-submit">
                {quickQuoteStep === 3 && (
                  <>
                    <Button type="button" variant="outline" onClick={() => setQuickQuoteStep(2)} data-testid="button-home-quote-back-details">
                      {isEs ? "Atrás" : "Back"}
                    </Button>
                    <Button type="submit" disabled={createQuote.isPending || isUploading} data-testid="button-home-quote-submit">
                      {createQuote.isPending ? (isEs ? "Enviando..." : "Sending...") : (isEs ? "Enviar solicitud" : "Send quote request")}
                      {!createQuote.isPending && <ArrowUpRight aria-hidden="true" />}
                    </Button>
                    <p>{isEs ? "Nuestro equipo revisará tu proyecto y se pondrá en contacto contigo para conversar sobre los detalles." : "Our team will review your project and get in touch to discuss the details."}</p>
                  </>
                )}
                {quickQuoteStep === 2 && (
                  <Button type="button" variant="outline" onClick={() => setQuickQuoteStep(1)} data-testid="button-home-quote-back-contact">
                    {isEs ? "Atrás" : "Back"}
                  </Button>
                )}
                {quickQuoteStep < 3 && (
                  <Button type="button" onClick={(event) => advanceQuickQuote(event, (quickQuoteStep + 1) as 2 | 3)} data-testid={quickQuoteStep === 1 ? "button-home-quote-next-contact" : "button-home-quote-next-details"}>
                    {quickQuoteStep === 1
                      ? (isEs ? "Continuar a los detalles" : "Continue to details")
                      : (isEs ? "Revisar solicitud" : "Review request")}
                    <ArrowUpRight aria-hidden="true" />
                  </Button>
                )}
              </div>
              {quickQuoteStep === 3 && <div className="home-editorial-mail-link">
                <a href={mailDraftHref} data-testid="link-home-prepare-email">
                  <Mail aria-hidden="true" /> {isEs ? "O prepara un correo con estos datos" : "Or prepare an email with these details"}
                </a>
                <p>{isEs ? "Se abrirá tu aplicación de correo; pulsa Enviar para entregar la solicitud." : "Your email app will open; press Send to deliver the request."}</p>
              </div>}
            </>
          )}
        </form>
      </section>

      <section id="trade" className="home-editorial-trade" aria-labelledby="home-trade-title">
        <div className="home-editorial-container">
          <div className="home-editorial-trade-heading" data-home-reveal>
            <div>
              <p className="home-editorial-eyebrow">{homeCopy("tradeEyebrow", "For contractors, builders & designers", "Para contratistas, constructores y diseñadores")}</p>
              <h2 id="home-trade-title">{homeCopy("tradeTitle", "Your ironwork partner, on schedule.", "Tu aliado para herrería, a tiempo.")}</h2>
            </div>
            <p>{homeCopy("tradeIntro", "Residential and commercial projects across Tampa Bay. Tell us what the space needs and we’ll help with the next step.", "Proyectos residenciales y comerciales en Tampa Bay. Cuéntanos qué espacio quieres resolver y te ayudamos con el siguiente paso.")}</p>
          </div>
          <div className="home-editorial-trade-grid">
            {[
              {
                number: "01",
                title: homeCopy("tradeCard1Title", "Scope agreed first", "Alcance aprobado primero"),
                text: homeCopy("tradeCard1Body", "We review the design and scope together before fabrication begins.", "Revisamos el diseño y los detalles antes de comenzar la fabricación."),
              },
              {
                number: "02",
                title: homeCopy("tradeCard2Title", "One team from start to finish", "Un equipo de principio a fin"),
                text: homeCopy("tradeCard2Body", "The same team coordinates design, fabrication and installation.", "El mismo equipo coordina el diseño, la fabricación y la instalación."),
              },
              {
                number: "03",
                title: homeCopy("tradeCard3Title", "Designs to explore", "Diseños para especificar"),
                text: homeCopy("tradeCard3Body", "Explore real options in the live showroom collection and share your favorites.", "Explora opciones reales en la colección del showroom y comparte tus favoritas."),
              },
            ].map((item) => (
              <article className="home-editorial-trade-card" key={item.number} data-home-reveal>
                <span>{item.number}</span><h3>{item.title}</h3><p>{item.text}</p>
              </article>
            ))}
          </div>
          <div className="home-editorial-trade-actions" data-home-reveal>
            <a href="#quote" className="home-editorial-button">{isEs ? "Cuéntanos tu proyecto" : "Tell us about your project"} <ArrowUpRight aria-hidden="true" /></a>
            <Link href="/virtual-showroom">{isEs ? "Explorar diseños" : "Explore designs"} <ArrowUpRight aria-hidden="true" /></Link>
          </div>
        </div>
      </section>

      <section id="gates" className="home-editorial-pins" aria-labelledby="home-showroom-pins-title">
        <div className="home-editorial-container">
          <div className="home-editorial-section-heading" data-home-reveal>
            <div>
              <p className="home-editorial-eyebrow">{homeCopy("showroomEyebrow", "The live showroom collection", "Colección actual del showroom")}</p>
              <h2 id="home-showroom-pins-title" data-testid="heading-home-showroom-pins">
                {homeCopy("showroomTitle", "Start with a pin. Find your direction.", "Empieza con un pin. Encuentra tu estilo.")}
              </h2>
              <p>{homeCopy("showroomIntro", "Browse the designs currently pinned in the virtual showroom.", "Estos diseños corresponden a los pines visibles ahora mismo en el showroom.")}</p>
            </div>
            <Link href="/virtual-showroom" className="home-editorial-all-work" data-testid="link-home-showroom-all-pins">
              {isEs ? "Abrir showroom" : "Open showroom"} <ArrowUpRight aria-hidden="true" />
            </Link>
          </div>
          {showroomQuery.isLoading || showroomProductsQuery.isLoading ? (
            <div className="home-editorial-pin-grid" aria-label={isEs ? "Cargando pines del showroom" : "Loading showroom pins"} data-testid="loading-home-showroom-pins">
              {[0, 1, 2, 3].map((item) => <Skeleton key={item} className="aspect-[4/3] w-full" />)}
            </div>
          ) : showroomQuery.isError ? (
            <div className="home-editorial-work-error" role="alert" data-testid="error-home-showroom-pins">
              <p>{isEs ? "No se pudieron cargar los pines publicados del showroom." : "Published showroom pins could not be loaded."}</p>
              <Button type="button" variant="outline" onClick={() => void showroomQuery.refetch()} data-testid="button-retry-home-showroom-pins">
                {isEs ? "Reintentar" : "Try again"}
              </Button>
            </div>
          ) : homePins.length ? (
            <>
              {showroomProductsQuery.isError && (
                <div className="home-editorial-work-error" role="alert" data-testid="error-home-showroom-products">
                  <p>{isEs ? "No se pudieron cargar las fotos de productos." : "Product photos could not be loaded."}</p>
                  <Button type="button" variant="outline" onClick={() => void showroomProductsQuery.refetch()} data-testid="button-retry-home-showroom-products">
                    {isEs ? "Reintentar" : "Try again"}
                  </Button>
                </div>
              )}
              <div className="home-editorial-pin-filters" aria-label={isEs ? "Filtrar pines por categoría" : "Filter pins by category"} data-testid="filters-home-showroom-pins">
                {HOME_PIN_FILTERS
                  .filter((filter) => filter.key === "all" || homePins.some((pin) => pin.category === filter.key))
                  .map((filter) => {
                    const count = filter.key === "all" ? homePins.length : homePins.filter((pin) => pin.category === filter.key).length;
                    return (
                      <button
                        key={filter.key}
                        type="button"
                        aria-pressed={activePinFilter === filter.key}
                        className="home-editorial-pin-filter"
                        onClick={() => setActivePinFilter(filter.key)}
                        data-testid={`button-home-pin-filter-${filter.key}`}
                      >
                        <span>{isEs ? filter.es : filter.en}</span><small>{count}</small>
                      </button>
                    );
                  })}
              </div>
              <p className="home-editorial-pin-count" aria-live="polite" data-testid="count-home-showroom-pins">
                {isEs
                  ? `${visibleHomePins.length} de ${homePins.length} pines`
                  : `${visibleHomePins.length} of ${homePins.length} pins`}
              </p>
              {visibleHomePins.length ? (
                <div className="home-editorial-pin-grid" data-testid="grid-home-showroom-pins">
                  {visibleHomePins.map(({ scene, hotspot, category, key }, index) => {
                    const label = homePinLabel(scene, hotspot, isEs);
                    const roomName = homeSceneName(scene, isEs);
                    const categoryName = HOME_PIN_FILTERS.find((filter) => filter.key === category);
                    const productChoice = homePinProductChoices.get(key);
                    const pinTestId = key.replace(/[^a-zA-Z0-9-]/g, "-");
                    return (
                      <article className="home-editorial-pin-card" key={key} data-testid={`card-home-showroom-pin-${key.replace(/[^a-zA-Z0-9-]/g, "-")}`}>
                        <Link href="/virtual-showroom" className="home-editorial-pin-card-link" aria-label={isEs ? `Explorar ${label} en el showroom` : `Explore ${label} in the showroom`}>
                          <div className="home-editorial-pin-image">
                            {productChoice ? (
                              <img
                                src={productChoice.imageUrl}
                                alt={productChoice.imageAlt}
                                loading={index < 8 ? "eager" : "lazy"}
                                decoding="async"
                                data-testid={`img-home-showroom-product-${pinTestId}`}
                              />
                            ) : (
                              <div
                                className="home-editorial-pin-no-image"
                                role="img"
                                aria-label={category === "lighting"
                                  ? (isEs ? "No hay productos de iluminación en el catálogo" : "No lighting products are in the catalog")
                                  : (isEs ? "No hay un producto representativo disponible" : "No representative product is available")}
                                data-testid={`empty-home-showroom-product-${pinTestId}`}
                              >
                                {category === "lighting"
                                  ? (isEs ? "Añade productos de iluminación al catálogo" : "Add lighting products to the catalog")
                                  : (isEs ? "No hay un producto de esta categoría" : "No product in this category")}
                              </div>
                            )}
                            <span>{String(index + 1).padStart(2, "0")}</span>
                          </div>
                          <div className="home-editorial-pin-copy">
                            <p>{isEs ? categoryName?.es : categoryName?.en}<span aria-hidden="true"> · </span>{roomName}</p>
                            <h3>{label}</h3>
                            <div className="home-editorial-pin-product" data-testid={`text-home-showroom-product-${pinTestId}`}>
                              <span className={productChoice?.exact ? "is-linked" : ""}>
                                {productChoice
                                  ? productChoice.exact
                                    ? (isEs ? "Producto vinculado" : "Linked product")
                                    : (isEs ? "Producto representativo" : "Representative product")
                                  : (isEs ? "Producto pendiente" : "Product photo pending")}
                              </span>
                              {productChoice && <strong>{productChoice.displayName}</strong>}
                            </div>
                            <span className="home-editorial-pin-cta">{isEs ? "Ver en el showroom" : "Explore in showroom"} <ArrowUpRight aria-hidden="true" /></span>
                          </div>
                        </Link>
                      </article>
                    );
                  })}
                </div>
              ) : (
                <p className="home-editorial-work-empty" data-testid="empty-home-showroom-pin-filter">
                  {isEs ? "No hay pines publicados en esta categoría." : "There are no published pins in this category."}
                </p>
              )}
            </>
          ) : (
            <div className="home-editorial-work-empty" data-testid="empty-home-showroom-pins">
              <p>{isEs ? "No hay pines visibles publicados en el showroom." : "There are no visible published showroom pins."}</p>
            </div>
          )}
        </div>
      </section>

      {publicMapSettings?.enabled && publicMapSettings.widgetEnabled && publishedMapProjects?.length ? (
        <section className="home-editorial-map" aria-labelledby="home-map-title">
          <div className="home-editorial-container">
            <div className="home-editorial-map-heading">
              <div>
                <p className="home-editorial-eyebrow">{homeCopy("mapEyebrow", "08 / Completed installations", "08 / Instalaciones terminadas")}</p>
                <h2 id="home-map-title">{homeCopy("mapTitle", "Completed installations.", "Instalaciones completadas.")}</h2>
                <p>{homeCopy("mapIntro", "Explore selected completed projects. Send us your project details to get started.", "Explora proyectos seleccionados. Envíanos los detalles de tu proyecto para comenzar.")}</p>
              </div>
              <div className="home-editorial-map-actions">
                <span><MapPin aria-hidden="true" />{t("portfolio.projects_count", { count: publishedMapProjects.length })}</span>
                <Link href="/portfolio" data-testid="link-home-map-portfolio">
                  {homeCopy("mapCta", "View the portfolio", "Ver el portfolio")} <ArrowUpRight aria-hidden="true" />
                </Link>
              </div>
            </div>
            <CompletedProjectsMap projects={publishedMapProjects} compact />
          </div>
        </section>
      ) : null}

      <section id="process" className="home-editorial-container home-editorial-process" aria-labelledby="home-process-title">
        <div className="home-editorial-process-photo" data-home-parallax data-home-reveal>
          <img
            src={typeof homeContent.processImageUrl === "string" && homeContent.processImageUrl
              ? homeContent.processImageUrl
              : `${BASE}/images/showroom-stair-railings-oct-2026.webp`}
            alt={homeCopy("processImageAlt", "Iron Transformation team member reviewing custom iron gates and stair railings in the workshop showroom", "Integrante del equipo de Iron Transformation revisando portones de hierro y barandales en el showroom")}
            loading="lazy"
            decoding="async"
          />
        </div>
        <div className="home-editorial-process-copy" data-home-reveal>
          <p className="home-editorial-eyebrow">{homeCopy("processEyebrow", "Made with purpose", "Hecho con intención")}</p>
          <h2 id="home-process-title">{homeCopy("processTitle", "From your idea to installation.", "De tu idea a la instalación.")}</h2>
          <p>{homeCopy("processIntro", "One team for design, fabrication and installation.", "Un equipo para el diseño, la fabricación y la instalación.")}</p>
          <ol>
            {[
              [homeCopy("processStep1Title", "Share your idea", "Comparte tu idea"), homeCopy("processStep1Body", "Tell us what you need and include reference photos if you have them.", "Cuéntanos qué necesitas; puedes incluir fotos de referencia.")],
              [homeCopy("processStep2Title", "Review the space", "Revisamos el espacio"), homeCopy("processStep2Body", "We confirm dimensions, materials and installation details.", "Confirmamos medidas, materiales y detalles de instalación.")],
              [homeCopy("processStep3Title", "Design and approval", "Diseño y aprobación"), homeCopy("processStep3Body", "We agree on the design and scope before fabrication.", "Acordamos el diseño y el alcance antes de fabricar.")],
              [homeCopy("processStep4Title", "Fabrication and installation", "Fabricación e instalación"), homeCopy("processStep4Body", "We fabricate the piece and coordinate its installation.", "Fabricamos la pieza y coordinamos su instalación.")],
            ].map(([title, description], index) => (
              <li key={title} data-testid={`step-home-process-${index + 1}`}>
                <span>0{index + 1}</span>
                <div><h3>{title}</h3><p>{description}</p></div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="home-editorial-container home-editorial-estimate-factors" aria-labelledby="home-estimate-factors-title" data-home-reveal>
        <div>
          <p className="home-editorial-eyebrow">{homeCopy("estimateEyebrow", "What shapes an estimate", "Qué influye en la cotización")}</p>
          <h2 id="home-estimate-factors-title">{homeCopy("estimateTitle", "Every project has its own dimensions.", "Cada proyecto tiene sus propias medidas.")}</h2>
          <p>{homeCopy("estimateIntro", "Scope and cost depend on your property conditions and design choices. We do not publish generic prices because each piece is made to measure.", "El alcance y el costo dependen de las condiciones de tu propiedad y de las decisiones de diseño. No publicamos precios genéricos porque cada pieza se fabrica a medida.")}</p>
        </div>
        <ul>
          <li>{homeCopy("estimateFactor1", "Opening width, height, grade and mounting conditions", "Ancho, altura, pendiente y condiciones de montaje")}</li>
          <li>{homeCopy("estimateFactor2", "Material, finish and level of detail", "Material, acabado y nivel de detalle")}</li>
          <li>{homeCopy("estimateFactor3", "Hardware, automation and access requirements", "Herrajes, automatización y requisitos de acceso")}</li>
          <li>{homeCopy("estimateFactor4", "Site preparation and installation scope", "Preparación del sitio y alcance de instalación")}</li>
        </ul>
        <a href="#quote" className="home-editorial-inline-cta">{isEs ? "Cuéntanos qué necesitas" : "Tell us what you need"} <ArrowUpRight aria-hidden="true" /></a>
      </section>

      {(publicTestimonials.length > 0 || testimonialsQuery.isLoading || testimonialsQuery.isError) && (
        <section className="home-editorial-testimonials" aria-labelledby="home-testimonials-title" data-home-reveal>
          <div className="home-editorial-container">
          <p className="home-editorial-eyebrow">{homeCopy("testimonialsEyebrow", "Customer words", "Opiniones de clientes")}</p>
            <h2 id="home-testimonials-title">{homeCopy("testimonialsTitle", "A customer’s experience, in their own words.", "Una experiencia contada por quienes ya nos contactaron.")}</h2>
            {testimonialsQuery.isLoading ? (
              <div className="home-editorial-testimonial-grid" aria-label={isEs ? "Cargando opiniones" : "Loading testimonials"}>
                {[0, 1].map((item) => <Skeleton key={item} className="h-40 w-full" />)}
              </div>
            ) : testimonialsQuery.isError ? (
              <div className="home-editorial-work-error" role="alert">
                <p>{isEs ? "No se pudieron cargar las opiniones." : "Testimonials could not be loaded."}</p>
                <Button type="button" variant="outline" onClick={() => void testimonialsQuery.refetch()} data-testid="button-retry-home-testimonials">{isEs ? "Reintentar" : "Try again"}</Button>
              </div>
            ) : (
              <div className="home-editorial-testimonial-grid">
                {publicTestimonials.map((testimonial) => (
                  <figure className="home-editorial-testimonial" key={testimonial.id} data-testid={`card-home-testimonial-${testimonial.id}`}>
                    <div className="home-editorial-rating" aria-label={`${testimonial.rating} / 5`}>
                      {Array.from({ length: Math.max(0, Math.min(5, testimonial.rating)) }, (_, index) => <Star key={index} aria-hidden="true" />)}
                      <span>{testimonial.rating} / 5</span>
                    </div>
                    <blockquote>“{testimonial.reviewText}”</blockquote>
                    <figcaption>{testimonial.customerName}</figcaption>
                  </figure>
                ))}
              </div>
            )}
          </div>
        </section>
      )}

      <section id="services" className="home-editorial-container home-editorial-section home-editorial-services" aria-labelledby="home-services-title">
        <div className="home-editorial-section-heading" data-home-reveal>
          <div>
            <p className="home-editorial-eyebrow">{homeCopy("servicesEyebrow", "A complete approach", "Un enfoque completo")}</p>
            <h2 id="home-services-title">{homeCopy("servicesTitle", "Complete the look of your property.", "Completa el estilo de tu propiedad.")}</h2>
          </div>
          {homeCopy("servicesSub", "", "").trim() && <p>{homeCopy("servicesSub", "", "")}</p>}
        </div>
        <div className="home-editorial-service-grid">
          {[
            { key: "gates", titleEn: "Gates", titleEs: "Portones", image: `${BASE}/images/gate-hero-verified.jpg`, alt: "Custom iron driveway gate at a Clearwater-area property" },
            { key: "fencing", titleEn: "Fencing", titleEs: "Cercas", image: `${BASE}/images/showroom-v5/scenes/fencing.webp`, alt: "Custom iron perimeter fencing and matching walkway fence at a Florida property" },
            { key: "railings", titleEn: "Railings", titleEs: "Barandales", image: `${BASE}/images/railing-staircase-01.jpg`, alt: "Installed custom iron stair railing with decorative scrollwork" },
            { key: "iron-doors", titleEn: "Entry doors", titleEs: "Puertas de entrada", image: `${BASE}/images/door-hero-verified.jpg`, alt: "Installed custom iron double entry door with glass and scrollwork" },
            { key: "stairs", titleEn: "Staircases", titleEs: "Escaleras", image: `${BASE}/images/stairs/modern-geometric-stair-01.jpg`, alt: "Modern interior staircase with custom iron geometric railings" },
          ].map((service) => (
            <Link href={`/${service.key}`} className="home-editorial-service-card" key={service.key} data-home-reveal data-testid={`link-home-service-${service.key}`}>
              <img
                src={typeof homeContent[`serviceCard:${service.key}:imageUrl`] === "string" && homeContent[`serviceCard:${service.key}:imageUrl`]
                  ? homeContent[`serviceCard:${service.key}:imageUrl`] as string
                  : service.image}
                alt={homeCopy(`serviceCard:${service.key}:alt`, service.alt, service.alt)}
                loading="lazy"
                decoding="async"
              />
              <h3>{homeCopy(`serviceCard:${service.key}:title`, service.titleEn, service.titleEs)}<ArrowUpRight aria-hidden="true" /></h3>
              {homeCopy(`serviceCard:${service.key}:detail`, "", "").trim() && (
                <p>{homeCopy(`serviceCard:${service.key}:detail`, "", "")}</p>
              )}
            </Link>
          ))}
        </div>
      </section>

      <section id="areas" className="home-editorial-areas" aria-labelledby="home-areas-title">
        <div className="home-editorial-container home-editorial-areas-grid">
          <div data-home-reveal>
            <p className="home-editorial-eyebrow">{homeCopy("areasEyebrow", "Where we work", "Dónde trabajamos")}</p>
            <h2 id="home-areas-title">{homeCopy("areasTitle", "Built in Clearwater. Installed across Tampa Bay.", "Hecho en Clearwater. Instalado en Tampa Bay.")}</h2>
            <p>{homeCopy("areasIntro", SERVICE_AREA_SUMMARY_EN, SERVICE_AREA_SUMMARY_ES)}</p>
            <Link href="/services" className="home-editorial-areas-link">{homeCopy("areasCta", "See service areas", "Ver áreas de servicio")} <ArrowUpRight aria-hidden="true" /></Link>
          </div>
          <div className="home-editorial-areas-photo" data-home-reveal data-home-parallax>
            <img
              src={typeof homeContent.areasImageUrl === "string" && homeContent.areasImageUrl
                ? homeContent.areasImageUrl
                : `${BASE}/images/gate-entrance-01.jpg`}
              alt={homeCopy("areasImageAlt", "Custom iron entrance gate installed at a Tampa Bay property", "Portón de entrada de hierro instalado en una propiedad de Tampa Bay")}
              loading="lazy"
              decoding="async"
            />
          </div>
        </div>
      </section>

      <section id="showroom" className="home-editorial-container home-editorial-showroom" aria-labelledby="home-showroom-title">
        <div className="home-editorial-showroom-card" data-home-reveal>
          <img src={`${BASE}/images/showroom-reference/showroom-clean.png`} alt="Iron Transformation virtual showroom featuring custom gates, entry doors and stair railings" loading="lazy" decoding="async" />
          <div>
            <p className="home-editorial-eyebrow">{isEs ? "Explora a tu ritmo" : "Explore at your own pace"}</p>
            <h2 id="home-showroom-title">{isEs ? <>¿Buscas inspiración?<br /><em>Explora nuestro showroom.</em></> : <>Need inspiration?<br /><em>Explore our showroom.</em></>}</h2>
            <p>{isEs ? "Descubre diseños modernos y ornamentales. Guarda tus ideas y cuéntanos qué tienes en mente." : "Browse modern and ornamental designs. Save your ideas, then tell us what you have in mind."}</p>
            <Link href="/virtual-showroom" data-testid="link-home-virtual-showroom">
              {isEs ? "Explorar el showroom" : "Explore the showroom"} <ArrowUpRight aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>

      <section className="home-editorial-closing" data-home-reveal>
        <div className="home-editorial-container home-editorial-closing-inner">
          <div>
            <h2>{homeCopy("closingTitle", "Let’s build your entrance.", "Construyamos tu entrada.")}</h2>
            <p>{homeCopy("closingIntro", "Tell us what you have in mind. We’ll help with the next step.", "Cuéntanos qué tienes en mente. Te ayudaremos con el siguiente paso.")}</p>
          </div>
          <div>
            <a className="home-editorial-button" href="#quote" data-testid="link-home-closing-quote">{homeCopy("closingQuoteCta", "Request a quote", "Solicitar cotización")} <ArrowUpRight aria-hidden="true" /></a>
            <a href={phoneHref} data-testid="link-home-closing-phone">{homeCopy("closingPhoneCta", "Call", "Llama")} {businessPhone}</a>
          </div>
        </div>
      </section>

      <section id="completed-work" className="home-editorial-container home-editorial-section" aria-labelledby="home-completed-work-title">
        <div className="home-editorial-section-heading" data-home-reveal>
          <div>
            <p className="home-editorial-eyebrow">{homeCopy("completedEyebrow", "Completed installations", "Instalaciones completadas")}</p>
            <h2 id="home-completed-work-title" data-testid="heading-home-completed-work">{homeCopy("completedTitle", "Real work, on real properties.", "Trabajo real, en propiedades reales.")}</h2>
            <p>{homeCopy("completedIntro", "Recent projects completed by our team.", "Proyectos recientes terminados por nuestro equipo.")}</p>
          </div>
          <Link href="/portfolio" className="home-editorial-all-work" data-testid="link-home-all-work">
            {homeCopy("completedCta", "View all completed work", "Ver todos los trabajos")} <ArrowUpRight aria-hidden="true" />
          </Link>
        </div>
        {portfolioQuery.isLoading ? (
          <div className="home-editorial-gate-grid" aria-label={isEs ? "Cargando instalaciones" : "Loading installations"}>
            {[0, 1, 2].map((item) => <Skeleton key={item} className="aspect-[4/3] w-full" />)}
          </div>
        ) : portfolioQuery.isError ? (
          <div className="home-editorial-work-error" role="alert">
            <p>{isEs ? "No se pudieron cargar las instalaciones." : "Completed work could not be loaded."}</p>
            <Button type="button" variant="outline" onClick={() => void portfolioQuery.refetch()} data-testid="button-retry-home-work">
              {isEs ? "Reintentar" : "Try again"}
            </Button>
          </div>
        ) : visibleCompletedProjects.length ? (
          <>
            <div className="home-editorial-project-filters" role="group" aria-label={isEs ? "Filtrar instalaciones" : "Filter completed projects"} data-testid="filters-home-completed-work">
              {([
                { key: "all", en: "All", es: "Todos" },
                { key: "Gates", en: "Gates", es: "Portones" },
                { key: "Stairs", en: "Stairs", es: "Escaleras" },
                { key: "Railings", en: "Railings", es: "Barandales" },
              ] as const)
                .filter((filter) => filter.key === "all"
                  || visibleCompletedProjects.some((project) => homeProjectCategory(project.type, project.collectionSlugs) === filter.key))
                .map((filter) => (
                <button
                  key={filter.key}
                  type="button"
                  aria-pressed={activeProjectFilter === filter.key}
                  className="home-editorial-project-filter"
                  onClick={() => setActiveProjectFilter(filter.key)}
                  data-testid={`button-home-project-filter-${String(filter.key).toLowerCase()}`}
                >
                  {isEs ? filter.es : filter.en}
                  <small>{filter.key === "all"
                    ? visibleCompletedProjects.length
                    : visibleCompletedProjects.filter((project) => homeProjectCategory(project.type, project.collectionSlugs) === filter.key).length}</small>
                </button>
              ))}
            </div>
            {filteredCompletedProjects.length ? (
              <div className="home-editorial-gate-grid" data-testid="grid-home-completed-work">
                {filteredCompletedProjects.map((project, index) => {
              const title = (isEs ? project.titleEs : project.titleEn)?.trim() || project.title;
              const englishAlt = project.descriptionEn?.trim() || `${project.titleEn?.trim() || project.title} — completed ${project.type || "ironwork"} installation`;
              const cover = gateProjectCover(project);
              const before = project.beforeImages?.find(Boolean);
              const after = project.afterImages?.find(Boolean);
              const metadata = [project.type?.trim(), project.material?.trim(), project.style?.trim()].filter(Boolean);
              return (
                <article className="home-editorial-gate-card" key={project.id} data-testid={`card-home-completed-project-${project.id}`}>
                  <Link href={project.slug ? `/portfolio/${project.slug}` : "/portfolio"} className="home-editorial-project-image-link" data-testid={`link-home-completed-project-${project.id}`}>
                    <img
                      src={cover}
                      alt={englishAlt}
                      loading={index < 3 ? "eager" : "lazy"}
                      decoding="async"
                      onError={() => setUnavailableHomeProjectIds((previous) =>
                        previous.includes(project.id) ? previous : [...previous, project.id],
                      )}
                    />
                  </Link>
                  <div>
                    <p className="home-editorial-card-index">{isEs ? "Instalación completada" : "Completed installation"}</p>
                    <h3>{title}</h3>
                    {project.city?.trim() && <p className="home-editorial-project-city">{project.city}</p>}
                    {metadata.length > 0 && <p className="home-editorial-project-meta">{metadata.join(" · ")}</p>}
                    {(before || after) && (
                      <div className="home-editorial-before-after" aria-label={isEs ? "Imágenes del proyecto" : "Project images"}>
                        {before && <figure><img src={before} alt={`${englishAlt} — before`} loading="lazy" decoding="async" /><figcaption>{isEs ? "Antes" : "Before"}</figcaption></figure>}
                        {after && <figure><img src={after} alt={`${englishAlt} — after`} loading="lazy" decoding="async" /><figcaption>{isEs ? "Después" : "After"}</figcaption></figure>}
                      </div>
                    )}
                  </div>
                </article>
              );
            })}
              </div>
            ) : (
              <div className="home-editorial-work-empty" data-testid="empty-home-completed-work-filter">
                <p>{isEs ? "No hay instalaciones en esta categoría entre los trabajos recientes." : "There are no recent installations in this category."}</p>
              </div>
            )}
          </>
        ) : (
          <div className="home-editorial-work-empty" data-testid="empty-home-completed-work">
            <p>{isEs ? "Estamos preparando las fotos de instalaciones completadas para esta galería." : "Completed installation photography is being prepared for this gallery."}</p>
            <Link href="/portfolio">{isEs ? "Visitar el portfolio" : "Visit the portfolio"} <ArrowUpRight aria-hidden="true" /></Link>
          </div>
        )}
      </section>

    </main>
  );

  /*
  return (
    <div className="home-page w-full bg-background pb-[calc(4.5rem+env(safe-area-inset-bottom))] text-foreground xl:pb-0">
      <section id="top" className="home-hero scroll-mt-20 border-b border-border bg-background">
        <div className="home-hero-grid mx-auto grid max-w-7xl grid-cols-1 xl:grid-cols-[0.92fr_1.08fr]">
           <div className="home-hero-content flex min-h-0 flex-col justify-center px-6 py-10 sm:px-8 lg:px-12 xl:py-16">
            <div className="home-hero-flow flex flex-col">
              <div className="home-hero-copy" data-home-reveal>
              <div className="flex items-center gap-3 text-[10px] font-bold uppercase tracking-[0.23em] text-[#a27250]">
                <span className="h-px w-8 bg-[#c87c3e]" />
                {heroEyebrow}
              </div>
              <h1 className="mt-4 max-w-[700px] text-5xl font-normal leading-[0.94] tracking-tight text-foreground sm:text-6xl xl:text-7xl">
                {heroTitle1}
                {" "}
                <em className="font-normal text-primary">{heroTitleAccent}</em>
                {" "}
                {heroTitle2}
              </h1>
              <p className="mt-6 max-w-[410px] text-base leading-7 text-muted-foreground">{heroSub}</p>
              <p className="mt-3 max-w-[440px] text-sm leading-6 text-muted-foreground">
                {isEs
                  ? "Fabricamos e instalamos portones y barandales a medida."
                  : "We fabricate and install custom gates and railings."}
                {" "}
                {isEs ? SERVICE_AREA_SUMMARY_ES : SERVICE_AREA_SUMMARY_EN}
              </p>
                <Link
                 href="/gates"
                   className="mt-7 inline-flex min-h-12 items-center justify-center gap-3 bg-foreground px-5 text-xs font-bold uppercase tracking-widest text-background transition-colors hover:bg-foreground/90"
                 data-testid="link-home-hero-gates"
               >
                   {isEs ? "Explorar nuestros portones" : "Explore our gates"} <ArrowUpRight className="h-4 w-4 text-primary" />
               </Link>
                <a
                  href="#quote"
                   className="mt-2 inline-flex min-h-12 items-center justify-center gap-2 border border-primary bg-primary px-5 text-xs font-bold uppercase tracking-widest text-primary-foreground transition-colors hover:bg-primary/90"
                  data-testid="link-home-hero-quote"
                >
                  {isEs ? "Solicitar cotización" : "Request a quote"}
                  <ArrowRight className="h-3.5 w-3.5" />
                </a>
                {publicSettings?.googleReviewsUrl && publicSettings.googleReviewsRating && publicSettings.googleReviewsCount && (
                  <a
                    href={publicSettings.googleReviewsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-4 inline-flex min-h-10 items-center gap-2 text-xs font-semibold text-foreground underline decoration-primary/60 underline-offset-4 hover:text-primary"
                  >
                    {isEs ? "Opiniones de Google" : "Google reviews"} · {publicSettings.googleReviewsRating}/5 · {publicSettings.googleReviewsCount}
                  </a>
                )}
              </div>
              <div id="quote" className="home-quote scroll-mt-28" data-home-reveal>
                  <form
                    onSubmit={handleQuickQuote}
                    onFocusCapture={handleQuickQuoteActivity}
                    onChangeCapture={handleQuickQuoteActivity}
                    onInvalidCapture={handleNativeQuoteValidation}
                    className="relative border border-border bg-card p-5 pt-7 shadow-sm sm:p-6 sm:pt-8"
                  >
                  <div className="mb-5 flex items-start gap-3 border-b border-border pb-4">
                    <span className="mt-1 h-8 w-1 shrink-0 bg-primary" aria-hidden="true" />
                    <h2 className="font-serif text-2xl leading-tight text-foreground sm:text-3xl">
                      {isEs ? "Cuéntanos tu proyecto" : "Tell us about your project"}
                    </h2>
                  </div>
                  {quickQuoteSent ? (
                    <div className="text-center py-6">
                      <Check className="mx-auto h-10 w-10 text-[#c87c3e] mb-3" />
                      <p className="text-sm font-bold text-[#292a26] uppercase tracking-widest">
                        {isEs ? "Solicitud recibida" : "Request received"}
                      </p>
                      <p className="mt-2 text-xs text-[#68645d]">
                          {isEs ? "Recibimos tu solicitud. Las fotos, medidas y una visita son opcionales; nuestro equipo te indicará cómo compartirlas." : "We received your request. Photos, measurements, and a site visit are optional; our team will let you know how to share them."}
                      </p>
                      <QuoteSubmissionSummary
                        className="mt-4"
                        appointmentSelection={appointmentSelection}
                        items={[
                          { label: isEs ? "Nombre" : "Name", value: quickQuote.name },
                          { label: isEs ? "Correo electrónico" : "Email", value: quickQuote.email },
                          { label: isEs ? "Teléfono" : "Phone", value: quickQuote.phone },
                          {
                            label: isEs ? "Proyecto" : "Project",
                            value: isEs
                              ? (({
                                  Gate: "Portón",
                                  Railing: "Barandal",
                                  "Iron door": "Puerta de hierro",
                                  "Iron Door": "Puerta de hierro",
                                } as Record<string, string>)[quickQuote.project] ?? quickQuote.project)
                              : quickQuote.project,
                          },
                          { label: isEs ? "Ciudad del proyecto" : "Project city", value: quickQuote.city },
                        ]}
                      />
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <label className="block">
                          <span className="mb-1.5 block text-xs font-semibold text-muted-foreground">{isEs ? "Nombre *" : "Full name *"}</span>
                          <Input id="home-quote-name" required type="text" autoComplete="name" value={quickQuote.name} onFocus={handleFormInteraction} onChange={e => setQuickQuote({...quickQuote, name: e.target.value})} className="h-12 w-full" />
                        </label>
                        <label className="block">
                          <span className="mb-1.5 block text-xs font-semibold text-muted-foreground">{isEs ? "Correo electrónico" : "Email address"}</span>
                          <Input id="home-quote-email" type="email" autoComplete="email" inputMode="email" value={quickQuote.email} onFocus={handleFormInteraction} onChange={e => setQuickQuote({...quickQuote, email: e.target.value})} className="h-12 w-full" />
                        </label>
                        <label className="block">
                          <span className="mb-1.5 block text-xs font-semibold text-muted-foreground">{isEs ? "Teléfono" : "Phone number"}</span>
                          <Input id="home-quote-phone" minLength={7} maxLength={40} type="tel" autoComplete="tel" inputMode="tel" value={quickQuote.phone} onFocus={handleFormInteraction} onChange={e => setQuickQuote({...quickQuote, phone: e.target.value})} className="h-12 w-full" />
                        </label>
                      </div>
                      <div className="grid grid-cols-1 gap-3">
                        <label className="block">
                            <span className="mb-1.5 block text-xs font-semibold text-muted-foreground">{isEs ? "Ciudad *" : "City *"}</span>
                            <Input id="home-quote-city" required type="text" autoComplete="address-level2" value={quickQuote.city} onFocus={handleFormInteraction} onChange={e => setQuickQuote({...quickQuote, city: e.target.value})} className="h-12 w-full" />
                        </label>
                        <div className="block">
                          <span className="mb-1.5 block text-xs font-semibold text-muted-foreground">{isEs ? "Tipo de proyecto *" : "Project type *"}</span>
                          <div className="grid grid-cols-3 gap-2">
                            {[
                              { value: "Gate", label: isEs ? "Portón" : "Gate" },
                              { value: "Railing", label: isEs ? "Barandal" : "Railing" },
                              { value: "Iron Door", label: isEs ? "Puerta de hierro" : "Iron door" },
                              { value: "Fence", label: isEs ? "Cerca" : "Fence" },
                              { value: "Stair Railing", label: isEs ? "Barandal de escalera" : "Stair railing" },
                              { value: "Other", label: isEs ? "Otro proyecto" : "Other project" },
                            ].map((option) => {
                              const selected = quickQuote.project === option.value;
                              return (
                                <Button
                                  key={option.value}
                                  type="button"
                                  onFocus={handleFormInteraction}
                                  onClick={() => {
                                    handleFormInteraction();
                                    setQuickQuote({ ...quickQuote, project: option.value as QuickQuoteForm["project"] });
                                  }}
                                  aria-pressed={selected}
                                  variant={selected ? "secondary" : "outline"}
                                  className="h-auto min-h-12 w-full whitespace-normal px-2 py-2"
                                >
                                  <span className="min-w-0 break-words leading-tight">{option.label}</span>
                                  {selected && <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
                                </Button>
                              );
                            })}
                          </div>
                        </div>
                      </div>
                      {quickQuote.project === "Other" && (
                        <label className="block">
                          <span className="mb-1.5 block text-xs font-semibold text-muted-foreground">{isEs ? "¿Qué proyecto tienes en mente? (opcional)" : "What project do you have in mind? (optional)"}</span>
                          <Input
                            id="home-quote-other-project"
                            value={quickQuote.projectDetails}
                            onFocus={handleFormInteraction}
                            onChange={(event) => setQuickQuote({ ...quickQuote, projectDetails: event.target.value })}
                            className="h-12 w-full"
                          />
                        </label>
                      )}

                      {quickQuoteError && <p className="text-[11px] text-red-600 font-bold">{quickQuoteError}</p>}
                      
                      <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(150px,0.82fr)] sm:items-stretch">
                        <Button type="submit" disabled={createQuote.isPending} size="lg" className="h-full min-h-12 w-full justify-between">
                          {createQuote.isPending ? (isEs ? "Enviando..." : "Sending...") : (isEs ? "Solicitar cotización" : "Request a quote")}
                          {!createQuote.isPending && <ArrowRight className="h-4 w-4 shrink-0" />}
                        </Button>
                      </div>
                      <div className="space-y-1 border-t border-border pt-3">
                        <a
                          href={mailDraftHref}
                          className="inline-flex min-h-10 items-center gap-2 text-xs font-semibold text-foreground underline decoration-primary/60 underline-offset-4 transition-colors hover:text-primary"
                          data-testid="link-home-prepare-email"
                        >
                          <Mail className="h-4 w-4 text-primary" aria-hidden="true" />
                          {isEs ? "O prepara un correo con estos datos" : "Or prepare an email with these details"}
                        </a>
                        <p className="text-[11px] leading-5 text-muted-foreground">
                          {isEs ? "Se abrirá tu aplicación de correo; pulsa Enviar para entregar la solicitud." : "Your email app will open; press Send to deliver the request."}
                        </p>
                      </div>
                    </div>
                  )}
                 </form>

                <div className="mt-5 grid grid-cols-3 gap-4 border-t border-[#d7d0c4] pt-4">
                  <div>
                    <div className="text-[10px] font-bold text-[#c87c3e]">01</div>
                    <div className="text-[9px] font-bold uppercase tracking-widest text-[#292a26] mt-1">{isEs ? "Solicitud Breve" : "Quick Request"}</div>
                  </div>
                  <div>
                    <div className="text-[10px] font-bold text-[#c87c3e]">02</div>
                    <div className="text-[9px] font-bold uppercase tracking-widest text-[#292a26] mt-1">{isEs ? "Trabajo real" : "Completed work"}</div>
                  </div>
                  <div>
                    <div className="text-[10px] font-bold text-[#c87c3e]">03</div>
                    <div className="text-[9px] font-bold uppercase tracking-widest text-[#292a26] mt-1">{isEs ? "Cotización Firme" : "Firm Quote"}</div>
                  </div>
              </div>
              </div>
              <div className="home-proof-stack" data-home-reveal>

              {publishedTestimonials?.[0] && (
                <div className="mt-6 pt-6 border-t border-[#d7d0c4] max-w-[500px]">
                  <div className="flex gap-1 mb-2">
                    {Array.from({ length: publishedTestimonials[0].rating }).map((_, index) => (
                      <Star key={index} className="h-3.5 w-3.5 fill-[#c87c3e] text-[#c87c3e]" />
                    ))}
                  </div>
                  <blockquote className="text-sm leading-6 text-[#68645d] italic">
                    “{publishedTestimonials[0].reviewText}”
                  </blockquote>
                  <div className="mt-3 text-[10px] font-bold uppercase tracking-widest text-[#292a26]">
                    — {publishedTestimonials[0].customerName}
                  </div>
                </div>
              )}
              {portfolioCoverImage(activeRealProject) && (
                <Link
                  href="/portfolio"
                  className="gate-signature mt-5 flex max-w-[390px] items-center gap-3 transition-colors hover:text-[#c87c3e]"
                  data-testid="link-home-real-proof"
                >
                  <img
                    src={portfolioCoverImage(activeRealProject)!}
                    alt={activeRealProject.title}
                    width={72}
                    height={56}
                    loading="eager"
                    decoding="async"
                    className="h-14 w-[72px] object-cover"
                  />
                  <span className="min-w-0">
                    <span className="block text-[9px] font-bold uppercase tracking-[0.16em] text-[#a27250]">
                       {t("studio_home.hero_proof_label")}
                    </span>
                    <span className="mt-1 block truncate text-xs font-bold uppercase tracking-[0.08em]">
                      {activeRealProject.title}
                    </span>
                    <span className="mt-1 block text-[10px] text-[#68645d]">
                      {activeRealProject.city ?? "Florida"}
                    </span>
                  </span>
                </Link>
              )}
            </div>
          </div>
          </div>
             <div data-home-parallax className="home-hero-image relative min-h-[390px] overflow-hidden border-t border-border bg-muted sm:min-h-[480px] xl:min-h-0 xl:border-l xl:border-t-0">
             {currentSlide && isVideoSlide ? (
               <video
                 key={currentSlide.id}
                 src={currentSlide.imageUrl}
                  autoPlay={!reducedMotion}
                 muted
                 playsInline
                 onEnded={advanceHeroSlide}
                 aria-label={t("studio_home.hero_image_alt")}
                 className="absolute inset-0 h-full w-full bg-[#e8e1d7] object-cover transition-opacity duration-500"
                 style={{ opacity: slideVisible ? 1 : 0 }}
               />
              ) : currentSlide ? (
               <img src={currentImage} alt={t("studio_home.hero_image_alt")} width={1122} height={1402} decoding="async" fetchPriority="high" className="absolute inset-0 h-full w-full bg-[#e8e1d7] object-contain grayscale-[18%] contrast-[1.06] transition-opacity duration-500" style={{ opacity: slideVisible ? 1 : 0 }} />
              ) : null}
            <div className="absolute inset-0 bg-gradient-to-t from-[#292a26]/80 via-transparent to-[#292a26]/10" />
            <div className="absolute left-6 top-6 border border-[#eee8dd]/45 px-3 py-2 text-[9px] font-bold uppercase tracking-[0.19em] text-[#f2eee6] sm:left-10 sm:top-10">{t("studio_home.hero_image_label")}</div>
            <div className="absolute bottom-6 left-5 right-5 flex items-end justify-between gap-4 sm:bottom-10 sm:left-10 sm:right-10">
              <div className="max-w-[280px] text-[#f2eee6]">
                <div className="mb-2 flex items-center gap-2 text-[9px] font-bold uppercase tracking-[0.2em] text-[#e5a05e]"><MapPin className="h-3.5 w-3.5" /> {t("studio_home.hero_location")}</div>
                {heroSlideSlogan && <div className="text-[27px] font-semibold leading-none tracking-[-0.04em]" style={{ fontFamily: "Georgia, serif" }}>{heroSlideSlogan}</div>}
              </div>
              <div className="border border-[#eee8dd]/45 bg-[#292a26]/70 px-3 py-2 text-right text-[#f2eee6] sm:px-4 sm:py-3"><div className="text-[22px] font-semibold text-[#e5a05e]" style={{ fontFamily: "Georgia, serif" }}>01</div><div className="mt-1 text-[8px] uppercase tracking-[0.16em] text-[#d7d0c4]">{t("studio_home.hero_image_badge")}</div></div>
            </div>
          </div>
        </div>
        </section>

      <GateSystemsSection />
      <GateCatalogPromoSection />
      <FenceCatalogPromoSection />
      <StairRailingCatalogPromoSection />

      <section id="services" data-home-reveal className="scroll-mt-20 border-b border-border bg-background">
        <div className="mx-auto max-w-[1480px] px-5 py-14 sm:px-8 lg:px-12 lg:py-20">
          <div className="flex flex-col justify-between gap-5 border-b border-[#d7d0c4] pb-8 sm:flex-row sm:items-end">
            <div>
              <div className="text-[10px] font-bold uppercase tracking-[0.22em] text-[#a27250]">{homeText("servicesLabel", t("studio_home.services_label"))}</div>
              <h2 className="mt-4 text-[46px] font-semibold leading-none tracking-[-0.07em] sm:text-[60px]" style={{ fontFamily: "Georgia, serif" }}>
                {isEs ? "Elige tu " : "Choose your "}<em className="font-normal text-[#c87c3e]">{isEs ? "proyecto." : "project."}</em>
              </h2>
              <p className="mt-4 max-w-xl text-[13px] leading-6 text-[#777067]">{homeText("servicesSub", t("studio_home.services_sub"))}</p>
            </div>
            <Link href="/portfolio" className="inline-flex shrink-0 items-center gap-2 text-[10px] font-bold uppercase tracking-[0.16em] text-[#c87c3e]">
              {t("studio_home.services_all")} <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
            {services.map((service) => (
              <Link href={service.href} key={service.number} className={`group relative overflow-hidden bg-[#c4bdb1] ${service.slug === "gates" ? "gate-signature min-h-[540px] md:col-span-2 xl:row-span-2" : "min-h-[300px] xl:min-h-[260px]"}`}>
                <img src={service.image} alt={`${service.title} custom ironwork service`} width={900} height={1200} loading="lazy" decoding="async" className={`absolute inset-0 h-full w-full object-cover grayscale-[35%] transition-transform duration-700 group-hover:scale-105 group-hover:grayscale-0 ${service.slug === "gates" ? "object-center" : ""}`} />
                <div className="absolute inset-0 bg-gradient-to-t from-[#292a26]/90 via-[#292a26]/10 to-transparent" />
                <div className="absolute left-5 right-5 top-5 flex items-center justify-between text-[10px] font-bold uppercase tracking-[0.2em] text-[#f2eee6]">
                  <span>{service.number}{service.slug === "gates" ? ` / ${isEs ? "Firma del estudio" : "Studio signature"}` : ""}</span>
                  <ArrowUpRight className="h-4 w-4 text-[#e5a05e]" />
                </div>
                <div className="absolute bottom-6 left-5 right-5 text-[#f2eee6]">
                  <div className={`${service.slug === "gates" ? "text-[42px] sm:text-[54px]" : "text-[29px]"} font-semibold leading-none tracking-[-0.04em]`} style={{ fontFamily: "Georgia, serif" }}>{service.title}</div>
                  <div className="mt-2 max-w-sm text-[11px] text-[#ddd5c8]">{service.detail}</div>
                  {service.slug === "gates" && <div className="mt-5 inline-flex items-center gap-2 bg-[#e5a05e] px-4 py-3 text-[9px] font-bold uppercase tracking-[0.17em] text-[#292a26]">{isEs ? "Explorar especialidad" : "Explore the specialty"} <ArrowRight className="h-3.5 w-3.5" /></div>}
              {service.slug === "fencing" && <span className="mt-3 inline-flex bg-background/90 px-2 py-1 text-[9px] font-bold uppercase tracking-widest text-foreground">{isEs ? "Concepto visual" : "Visual concept"}</span>}
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="home-showroom-section border-b border-border bg-card" data-home-reveal>
        <div className="mx-auto grid max-w-7xl items-center gap-8 px-5 py-12 sm:px-8 lg:grid-cols-2 lg:gap-12 lg:px-12 lg:py-16">
          <div
            className="home-showroom-visual"
            style={{ backgroundImage: `linear-gradient(90deg, hsl(var(--foreground) / 0.04), hsl(var(--foreground) / 0.18)), url("${BASE}/images/home-reference/design-reference.png")` }}
            role="img"
            aria-label={isEs ? "Concepto de inspiración para showroom virtual" : "Virtual showroom inspiration concept"}
          >
            <span>{isEs ? "Concepto visual" : "Visual concept"}</span>
          </div>
          <div>
            <div className="text-xs font-bold uppercase tracking-widest text-muted-foreground">{isEs ? "Inspiración a tu manera" : "Inspiration, your way"}</div>
            <h2 className="mt-4 max-w-xl text-4xl font-normal leading-tight text-foreground sm:text-5xl">
              {isEs ? <>¿Necesitas inspiración?<br /><em className="text-primary">Explora el showroom.</em></> : <>Need inspiration?<br /><em className="text-primary">Explore the showroom.</em></>}
            </h2>
            <p className="mt-4 max-w-lg text-sm leading-6 text-muted-foreground">
              {isEs ? "Explora estilos modernos y ornamentales para encontrar una dirección para tu espacio." : "Browse modern and ornamental styles to find a direction for your space."}
            </p>
            <Link href="/virtual-showroom" className="mt-6 inline-flex min-h-12 items-center gap-3 border border-foreground px-5 text-xs font-bold uppercase tracking-widest text-foreground transition-colors hover:bg-foreground hover:text-background" data-testid="link-home-virtual-showroom">
              {isEs ? "Explorar el showroom virtual" : "Explore the virtual showroom"} <ArrowUpRight className="h-4 w-4 text-primary" />
            </Link>
          </div>
        </div>
      </section>

      <DoorConfiguratorSection compact />

      {publicSettings?.hiringBannerEnabled ? (
        <div className="border-b border-[#d7d0c4] bg-[#f2eee6] text-[#68645d]" data-testid="home-hiring-announcement">
          <div className="mx-auto flex max-w-[1480px] flex-col gap-4 px-5 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-8 lg:px-12">
            <div className="flex items-center gap-3">
              <HardHat className="h-4 w-4 shrink-0 text-[#a27250]" />
              <p className="text-xs leading-5">
                <span className="font-bold uppercase tracking-[0.16em] text-[#a27250]">{isEs ? "Estamos contratando · Tampa Bay" : "Now hiring · Tampa Bay"}</span>
                <span className="mx-2 text-[#b7aea1]">/</span>
                {isEs ? "Buscamos soldadores con experiencia." : "Experienced welders: join our workshop."}
              </p>
            </div>
            <Link href="/careers/welders" className="inline-flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.16em] text-[#a27250] transition-colors hover:text-[#c87c3e]" data-testid="link-home-hiring-announcement">
              {isEs ? "Ver vacante" : "View opening"} <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      ) : null}
      {publicSettings?.seasonalPromoEnabled && (
        <section id="seasonal-promo" className="border-b border-[#b7783e] bg-[#e5a05e] text-[#292a26]" data-testid="section-home-seasonal-promo">
          <div className="mx-auto flex max-w-[1480px] flex-col gap-7 px-5 py-9 sm:px-8 lg:flex-row lg:items-center lg:justify-between lg:px-12 lg:py-11">
            <div className="max-w-3xl">
              <div className="flex items-center gap-3 text-[10px] font-bold uppercase tracking-[0.2em] opacity-70">
                <span className="h-px w-7 bg-[#292a26]" />{isEs ? publicSettings.seasonalPromoLabelEs : publicSettings.seasonalPromoLabelEn}
              </div>
              <p className="mt-3 max-w-2xl text-[30px] font-semibold leading-[0.96] tracking-[-0.05em] sm:text-[42px]" style={{ fontFamily: "Georgia, serif" }}>
                {isEs ? publicSettings.seasonalPromoTextEs : publicSettings.seasonalPromoTextEn}
              </p>
            </div>
            <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
              <Link href="/quote" onClick={() => trackEvent("quote_started", { page_source: "home-studio", placement: "seasonal-promo" })} className="inline-flex min-h-12 items-center justify-center gap-3 bg-[#292a26] px-5 text-[10px] font-bold uppercase tracking-[0.16em] text-[#f2eee6]">
                {isEs ? publicSettings.seasonalPromoCtaEs : publicSettings.seasonalPromoCtaEn} <ArrowRight className="h-4 w-4 text-[#e5a05e]" />
              </Link>
              <a href={phoneHref} onClick={() => trackEvent("phone_click", { page_source: "home-studio", placement: "seasonal-promo" })} className="inline-flex min-h-12 items-center justify-center gap-2 px-5 text-[10px] font-bold uppercase tracking-[0.16em] text-[#5e432d]">
                <Phone className="h-3.5 w-3.5" /> {isEs ? "Llamar" : "Call"}
              </a>
            </div>
          </div>
        </section>
      )}

      <section id="approach" data-home-reveal className="scroll-mt-20 border-b border-[#d7d0c4] bg-[#e8e1d7]">
        <div className="mx-auto grid max-w-[1480px] grid-cols-1 lg:grid-cols-[0.9fr_1.1fr]">
          <div className="border-b border-[#d0c7b9] px-5 py-14 sm:px-8 lg:border-b-0 lg:border-r lg:px-12 lg:py-20">
             <div className="text-[10px] font-bold uppercase tracking-[0.22em] text-[#a27250]">{homeText("approachLabel", t("studio_home.approach_label"))}</div>
             <h2 className="mt-6 max-w-[500px] text-[48px] font-semibold leading-[0.94] tracking-[-0.07em] sm:text-[64px]" style={{ fontFamily: "Georgia, serif" }}>{homeText("approachTitle", t("studio_home.approach_title_1"))}{" "}<br /><em className="font-normal text-[#c87c3e]">{t("studio_home.approach_title_2")}</em></h2>
             <p className="mt-7 max-w-[410px] text-[15px] leading-7 text-[#6e685f]">{homeText("approachBody", t("studio_home.approach_body"))}</p>
            <a href="#quote" className="mt-8 inline-flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.18em] text-[#292a26] hover:text-[#c87c3e]">{t("studio_home.approach_cta")} <ArrowRight className="h-4 w-4 text-[#c87c3e]" /></a>
          </div>
          <div className="grid grid-cols-1 divide-y divide-[#d0c7b9] sm:grid-cols-2 sm:divide-x sm:divide-y-0">
            {[
              { icon: Ruler, title: t("studio_home.approach_measured_title"), detail: t("studio_home.approach_measured_detail") },
              { icon: ShieldCheck, title: t("studio_home.approach_florida_title"), detail: t("studio_home.approach_florida_detail") },
              { icon: Check, title: t("studio_home.approach_studio_title"), detail: t("studio_home.approach_studio_detail") },
              { icon: Phone, title: t("studio_home.approach_human_title"), detail: t("studio_home.approach_human_detail") },
            ].map(({ icon: Icon, title, detail }) => (
              <div key={title} className="group p-7 sm:p-9 lg:p-12"><div className="flex h-10 w-10 items-center justify-center bg-[#292a26] text-[#e5a05e] transition-transform group-hover:-translate-y-1"><Icon className="h-4 w-4" /></div><h3 className="mt-8 text-[19px] font-semibold tracking-[-0.03em]" style={{ fontFamily: "Georgia, serif" }}>{title}</h3><p className="mt-3 text-[12px] leading-5 text-[#777067]">{detail}</p></div>
            ))}
          </div>
        </div>
      </section>

      <section id="work" data-home-reveal className="scroll-mt-20 bg-[#292a26] text-[#f2eee6]">
        <div className="mx-auto grid max-w-[1480px] grid-cols-1 lg:grid-cols-[0.54fr_1.46fr]">
          <div className="flex flex-col justify-between px-5 py-14 sm:px-8 lg:px-12 lg:py-20">
            <div><div className="text-[10px] font-bold uppercase tracking-[0.22em] text-[#e5a05e]">{t("studio_home.work_label")}</div><h2 className="mt-6 text-[48px] font-semibold leading-[0.93] tracking-[-0.07em] sm:text-[62px]" style={{ fontFamily: "Georgia, serif" }}>{t("studio_home.work_title_1")}<br /><em className="font-normal text-[#e5a05e]">{t("studio_home.work_title_2")}</em></h2><p className="mt-7 max-w-[310px] text-[13px] leading-6 text-[#ada99e]">{activeProject.note}</p></div>
              <div className="mt-12"><div className="flex items-center gap-3 text-[10px] font-bold uppercase tracking-[0.17em] text-[#aaa69b]"><span className="font-mono text-[#e5a05e]">0{activeWork + 1}</span> / 0{work.length}<span className="h-px w-12 bg-[#5d5f56]" />{activeProject.location}</div><div className="mt-5 flex gap-2"><Button type="button" variant="outline" size="icon" onClick={() => setActiveWork((index) => (index - 1 + work.length) % work.length)} className="h-11 w-11 border-[#5d5f56] text-background hover:border-primary hover:text-primary" aria-label={t("studio_home.work_previous")} data-testid="button-home-work-previous"><ChevronLeft className="h-4 w-4" /></Button><Button type="button" variant="outline" size="icon" onClick={() => setActiveWork((index) => (index + 1) % work.length)} className="h-11 w-11 border-[#5d5f56] text-background hover:border-primary hover:text-primary" aria-label={t("studio_home.work_next")} data-testid="button-home-work-next"><ChevronRight className="h-4 w-4" /></Button></div><Link href="/gates" className="mt-6 inline-flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.17em] text-[#e5a05e] hover:text-[#f1b477]">{isEs ? "Ver todos los portones" : "See all gate work"} <ArrowRight className="h-3.5 w-3.5" /></Link></div>
          </div>
            <div className="relative min-h-[430px] overflow-hidden bg-[#e8e1d7] lg:min-h-[620px]"><img key={activeProject.image} src={activeProject.image} alt={managedImageAlts[activeProject.image] ?? activeProject.title} width={1400} height={1000} loading="lazy" decoding="async" className="absolute inset-0 h-full w-full object-contain transition-opacity duration-500" /><div className="absolute inset-0 bg-gradient-to-t from-[#292a26]/90 via-transparent to-transparent" /><div className="absolute bottom-7 left-6 right-6 flex items-end justify-between gap-5 sm:bottom-10 sm:left-10 sm:right-10"><div><div className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#e5a05e]">{activeProject.type}</div><div className="mt-2 text-[31px] font-semibold leading-none tracking-[-0.04em]" style={{ fontFamily: "Georgia, serif" }}>{activeProject.title}</div></div><Link href={activeProject.href} className="hidden h-12 w-12 items-center justify-center bg-[#e5a05e] text-[#292a26] transition-colors hover:bg-[#f1b477] sm:flex" aria-label={t("studio_home.work_view")}><ArrowUpRight className="h-5 w-5" /></Link></div></div>
        </div>
      </section>

      <section id="ornament-orders" className="border-b border-[#d7d0c4] bg-[#e5ded2]" data-testid="section-home-ornament-orders">
        <div className="mx-auto grid max-w-[1480px] grid-cols-1 lg:grid-cols-[0.92fr_1.08fr]">
          <figure className="relative min-h-[390px] overflow-hidden border-b border-[#d0c7b9] bg-[#c4bdb1] lg:min-h-[560px] lg:border-b-0 lg:border-r">
            <img
              src={BULK_ORNAMENT_REFERENCE}
              alt={isEs ? "Ornamento de hierro con espiral y medallón floral para repetir por cantidad" : "Iron scroll and floral medallion ornament available for quantity fabrication"}
              width={900}
              height={1200}
              loading="lazy"
              decoding="async"
              className="h-full w-full object-contain p-8 sm:p-12"
            />
            <figcaption className="absolute bottom-5 left-5 bg-[#292a26]/90 px-3 py-2 text-[9px] font-bold uppercase tracking-[0.16em] text-[#f2eee6] sm:bottom-8 sm:left-8">
              <span className="text-[#e5a05e]">01 /</span>{" "}
              {isEs ? "Referencia visual · ornamento" : "Visual reference · ornament"}
            </figcaption>
          </figure>
          <div className="flex flex-col justify-between px-5 py-14 sm:px-8 lg:px-12 lg:py-20">
            <div>
              <div className="flex items-center gap-3 text-[10px] font-bold uppercase tracking-[0.22em] text-[#a27250]">
                <span className="h-px w-8 bg-[#c87c3e]" />
                {isEs ? "Detalle arquitectónico · por cantidad" : "Architectural detail · quantity orders"}
              </div>
              <h2 className="mt-6 max-w-xl text-[48px] font-semibold leading-[0.92] tracking-[-0.07em] sm:text-[70px]" style={{ fontFamily: "Georgia, serif" }}>
                {isEs ? <>Repite el <em className="font-normal text-[#c87c3e]">detalle.</em></> : <>Repeat the <em className="font-normal text-[#c87c3e]">detail.</em></>}
              </h2>
              <p className="mt-7 max-w-lg text-[14px] leading-7 text-[#68645d]">
                {isEs
                  ? "Cuando una cerca, un portón, un balcón o una baranda necesita el mismo ornamento varias veces, comienza con una referencia y una cantidad. El taller prepara una cotización de fabricación, no un checkout."
                  : "When a fence, gate, balcony or railing needs the same ornament repeated, start with a reference and a quantity. The studio prepares a fabrication quote, not a checkout."}
              </p>
              <div className="mt-9 grid max-w-lg grid-cols-1 gap-3 border-y border-[#cfc6b8] py-5 sm:grid-cols-3">
                {[
                  [isEs ? "Elige" : "Choose", isEs ? "una referencia" : "a reference"],
                  [isEs ? "Calcula" : "Calculate", isEs ? "la cantidad" : "the quantity"],
                  [isEs ? "Recibe" : "Receive", isEs ? "una cotización" : "a fabrication quote"],
                ].map(([title, detail], index) => (
                  <div key={title} className="flex gap-3 sm:block">
                    <span className="font-mono text-[10px] font-bold text-[#c87c3e]">0{index + 1}</span>
                    <span className="block">
                      <strong className="block text-[10px] font-bold uppercase tracking-[0.14em] text-[#292a26]">{title}</strong>
                      <span className="mt-1 block text-[11px] leading-4 text-[#777067]">{detail}</span>
                    </span>
                  </div>
                ))}
              </div>
            </div>
            <div className="mt-10 flex flex-col items-start gap-4 sm:flex-row sm:items-center">
              <Link
                href="/ornament-bulk-order"
                onClick={() => trackEvent("quote_started", { page_source: "home-studio", placement: "bulk-ornament-section" })}
                className="inline-flex min-h-14 items-center justify-center gap-3 bg-[#292a26] px-6 text-[10px] font-bold uppercase tracking-[0.16em] text-[#f2eee6] transition-colors hover:bg-[#41423c]"
                data-testid="link-home-ornament-bulk-order"
              >
                {isEs ? "Cotizar ornamentos por cantidad" : "Request a quantity quote"}
                <ArrowRight className="h-4 w-4 text-[#e5a05e]" />
              </Link>
              <Link href="/shop" className="inline-flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.16em] text-[#a27250] transition-colors hover:text-[#c87c3e]">
                {isEs ? "Ver piezas de tienda" : "See shop pieces"} <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {recentWorkProjects.length > 0 && (
        <section id="recent-work" data-home-reveal className="border-b border-[#d7d0c4] bg-[#f2eee6]">
          <div className="mx-auto max-w-[1480px] px-5 py-14 sm:px-8 lg:px-12 lg:py-20">
            <div className="flex flex-col justify-between gap-6 border-b border-[#cfc6b8] pb-8 sm:flex-row sm:items-end">
              <div>
                <div className="flex items-center gap-3 text-[10px] font-bold uppercase tracking-[0.22em] text-[#a27250]">
                  <span className="h-px w-8 bg-[#c87c3e]" />
                  {isEs ? "05 / Del estudio" : "05 / From the studio"}
                </div>
                <h2 className="mt-4 max-w-2xl text-[44px] font-semibold leading-[0.95] tracking-[-0.07em] text-[#292a26] sm:text-[62px]" style={{ fontFamily: "Georgia, serif" }}>
                  {isEs ? <>Últimos <em className="font-normal text-[#c87c3e]">trabajos.</em></> : <>Recent <em className="font-normal text-[#c87c3e]">work.</em></>}
                </h2>
              </div>
              <Link href="/portfolio" className="inline-flex shrink-0 items-center gap-2 text-[10px] font-bold uppercase tracking-[0.16em] text-[#c87c3e]">
                {isEs ? "Portafolio completo" : "Full portfolio"} <ArrowUpRight className="h-4 w-4" />
              </Link>
            </div>
            <div className="mt-5 grid grid-cols-2 gap-2 md:gap-3 lg:grid-cols-4">
              {recentWorkProjects.map((project) => {
                const image = projectCoverImage(project);
                if (!image) return null;
                return (
                    <Link key={project.id} href={projectPath(project)} className="group relative aspect-[1.35] overflow-hidden bg-[#d7d0c4]" data-testid={`link-home-recent-project-${project.id}`}>
                    <img src={image} alt={managedImageAlts[image] ?? project.title} width={1200} height={900} loading="lazy" decoding="async" className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105" />
                     <div className="absolute inset-0 bg-gradient-to-t from-[#292a26]/85 via-transparent to-transparent opacity-100 transition-opacity duration-300 md:opacity-0 md:group-hover:opacity-100" />
                     <div className="absolute inset-x-4 bottom-4 flex items-end justify-between gap-3 text-[#f2eee6] opacity-100 transition-opacity duration-300 md:opacity-0 md:group-hover:opacity-100">
                      <div className="min-w-0">
                        <div className="text-[9px] font-bold uppercase tracking-[0.16em] text-[#e5a05e]">{project.type}</div>
                        <h3 className="mt-1 truncate text-sm font-semibold" style={{ fontFamily: "Georgia, serif" }}>{project.title}</h3>
                        <div className="mt-1 flex items-center gap-1 text-[10px] text-[#ddd5c8]"><MapPin className="h-3 w-3 text-[#e5a05e]" />{project.city || "Florida"}</div>
                      </div>
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center bg-[#e5a05e] text-[#292a26]"><ArrowUpRight className="h-4 w-4" /></span>
                    </div>
                  </Link>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {visibleMarketingPosts.length > 0 && (
        <section id="marketing" className="border-b border-[#c5bbae] bg-[#e8e1d7] text-[#292a26]" data-testid="section-home-marketing-posts">
          <div className="mx-auto max-w-[1480px] px-5 py-14 sm:px-8 lg:px-12 lg:py-20">
            <div className="flex flex-col justify-between gap-6 border-b border-[#c5bbae] pb-8 sm:flex-row sm:items-end">
              <div>
                <div className="flex items-center gap-3 text-[10px] font-bold uppercase tracking-[0.22em] text-[#a27250]">
                  <span className="h-px w-8 bg-[#c87c3e]" />
                  {isEs ? "06 / Ideas del estudio" : "06 / Studio notes"}
                </div>
                <h2 className="mt-4 max-w-2xl text-[44px] font-semibold leading-[0.95] tracking-[-0.07em] sm:text-[62px]" style={{ fontFamily: "Georgia, serif" }}>
                  {isEs ? <>Diseño que <em className="font-normal text-[#c87c3e]">dice más.</em></> : <>Design that <em className="font-normal text-[#c87c3e]">says more.</em></>}
                </h2>
              </div>
              <p className="max-w-xs text-[12px] leading-5 text-[#aaa69b]">
                {isEs ? "Ideas, datos y detalles para imaginar una transformación a medida." : "Ideas, facts and details to imagine a transformation made for you."}
              </p>
            </div>
            <div className="mt-8 space-y-6">
              {visibleMarketingPosts.map((post, index) => {
                const label = marketingCopy(post, "label", isEs ? "es" : "en");
                const title = marketingCopy(post, "title", isEs ? "es" : "en");
                const description = marketingCopy(post, "description", isEs ? "es" : "en");
                const cta = marketingCopy(post, "cta", isEs ? "es" : "en");
                const content = (
                  <article className="group overflow-hidden border border-[#4f5149] bg-[#292a26] text-[#f2eee6]" data-testid={`card-home-marketing-${post.id}`}>
                    <div className="grid lg:grid-cols-[0.34fr_0.66fr]">
                      <div className="flex min-h-[250px] flex-col justify-between p-6 sm:p-8 lg:min-h-[390px] lg:p-10">
                        <div>
                          <div className="flex items-center gap-3 text-[9px] font-bold uppercase tracking-[0.2em] text-[#e5a05e]">
                            <span className="h-px w-6 bg-[#c87c3e]" />
                            {label || (isEs ? "Publicación del estudio" : "Studio note")}
                          </div>
                          {title && <h3 className="mt-6 max-w-sm text-[30px] font-semibold leading-[0.95] tracking-[-0.05em] sm:text-[38px]" style={{ fontFamily: "Georgia, serif" }}>{title}</h3>}
                          {description && <p className="mt-5 max-w-xs text-[12px] leading-5 text-[#b9b5aa]">{description}</p>}
                          {cta && <span className="mt-6 inline-flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.16em] text-[#e5a05e]">{cta} <ArrowUpRight className="h-3.5 w-3.5" /></span>}
                        </div>
                        <div className="mt-10 flex items-center gap-3 text-[9px] font-bold uppercase tracking-[0.18em] text-[#8e8b82]">
                          <span className="font-mono text-[#e5a05e]">0{index + 1}</span>
                          <span>/ 0{visibleMarketingPosts.length}</span>
                          <span className="h-px w-8 bg-[#5d5f56]" />
                          {isEs ? "Inspiración visual" : "Visual inspiration"}
                        </div>
                      </div>
                      <div className="flex min-h-[260px] items-center justify-center overflow-hidden bg-[#e8e1d7] p-3 sm:min-h-[360px] lg:min-h-[390px] lg:p-5">
                        <img src={post.imageUrl} alt={post.altText} width={1000} height={1250} loading="lazy" decoding="async" className="max-h-[620px] max-w-full object-contain transition-transform duration-700 group-hover:scale-[1.015]" data-testid={`img-home-marketing-${post.id}`} />
                      </div>
                    </div>
                  </article>
                );
                return post.href ? (
                  <a key={post.id} href={post.href} className="block" data-testid={`link-home-marketing-${post.id}`}>{content}</a>
                ) : (
                  <div key={post.id}>{content}</div>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {visibleHomeReels.length > 0 && (
        <section id="reels" className="border-b border-[#d7d0c4] bg-[#292a26] text-[#f2eee6]" data-testid="section-home-reels">
          <div className="mx-auto max-w-[1480px] px-5 py-14 sm:px-8 lg:px-12 lg:py-20">
            <div className="flex flex-col justify-between gap-6 border-b border-[#4f5149] pb-8 sm:flex-row sm:items-end">
              <div>
                <h2 className="flex items-center gap-3 text-[20px] font-semibold uppercase tracking-[0.12em] text-[#e5a05e] sm:text-[24px]">
                  <span className="h-px w-8 bg-[#c87c3e]" />
                  Trabajo / Reel
                </h2>
              </div>
              <Film className="h-8 w-8 text-[#e5a05e]" strokeWidth={1.5} />
            </div>
            <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
              {visibleHomeReels.map((reel, index) => (
                <article key={reel.id} className="group relative overflow-hidden bg-black" data-testid={`card-home-reel-${reel.id}`}>
                  <video
                    src={reel.videoUrl}
                    poster={reel.posterUrl ?? undefined}
                    controls
                    playsInline
                    muted
                    preload="metadata"
                    className="aspect-[9/16] w-full object-cover"
                    data-testid={`video-home-reel-${reel.id}`}
                  />
                  <div className="pointer-events-none absolute left-3 top-3 bg-[#f2eee6]/90 px-2 py-1 text-[9px] font-bold uppercase tracking-[0.16em] text-[#292a26]">
                    Trabajo / Reel · {String(index + 1).padStart(2, "0")}
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>
      )}

        {shopVisible && pickupProducts.length ? (
          <section id="atelier-pieces" className="scroll-mt-20 border-b border-[#d7d0c4] bg-[#292a26] py-16 text-[#f2eee6]">
            <div className="mx-auto grid max-w-[1480px] gap-10 px-5 sm:px-8 lg:grid-cols-[0.8fr_1.2fr] lg:items-center lg:px-12">
              <div>
                <div className="text-[10px] font-bold uppercase tracking-[0.22em] text-[#e5a05e]">
                  {isEs ? "Piezas del taller" : "Workshop pieces"}
                </div>
                <h2 className="mt-5 max-w-xl text-4xl font-semibold leading-[0.95] tracking-[-0.06em] sm:text-5xl" style={{ fontFamily: "Georgia, serif" }}>
                  {isEs ? "Hierro ornamental para llevar a casa." : "Ornamental ironwork to take home."}
                </h2>
                <p className="mt-5 max-w-md text-sm leading-6 text-[#b9b5aa]">
                  {isEs
                    ? "Piezas terminadas y disponibles en cantidades limitadas. Reserva desde la página y paga al recoger en nuestro taller."
                    : "Finished pieces available in limited quantities. Reserve online and pay when you collect from our workshop."}
                </p>
                <Link href="/shop" className="mt-7 inline-flex items-center gap-2 bg-[#e5a05e] px-5 py-3 text-[10px] font-bold uppercase tracking-[0.16em] text-[#292a26] transition-colors hover:bg-[#f1b477]">
                  {isEs ? "Ver piezas disponibles" : "View available pieces"} <ArrowUpRight className="h-4 w-4" />
                </Link>
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {pickupProducts.slice(0, 2).map((product) => {
                  const ornament = /ornament|ornamental|medallion|rosette|scroll/i.test(`${product.category} ${product.name}`);
                  const productName = ornament ? englishOrnamentName(product.name) || "Ornamental ironwork" : product.name;
                  return (
                  <Link key={product.id} href={productPath(product)} className="group border border-[#5a5c53] bg-[#f2eee6] text-[#292a26]">
                    <div className={`aspect-[4/3] overflow-hidden ${ornament ? "bg-wholesale-surface" : "bg-[#d7d0c4]"}`}>
                      <img
                        src={product.imageUrls[0]}
                        alt={managedImageAlts[product.imageUrls[0]] ?? `${productName} ironwork product`}
                        width={1200}
                        height={900}
                        loading="lazy"
                        decoding="async"
                        className={`h-full w-full transition-transform duration-700 group-hover:scale-105 ${ornament ? "object-contain p-3" : "object-cover"}`}
                      />
                    </div>
                    <div className="p-5">
                      <div className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#a27250]">
                        {isEs ? "Recogida en taller" : "Workshop pickup"}
                      </div>
                      <h3 className="mt-2 text-xl font-semibold" style={{ fontFamily: "Georgia, serif" }}>{productName}</h3>
                      <div className="mt-4 flex items-center justify-between gap-3 text-[10px] font-bold uppercase tracking-[0.13em] text-[#777067]">
                        <span>{isEs ? "Pago al recoger" : "Pay when collected"}</span>
                        <span className="text-[#c87c3e]">${Number(product.price).toLocaleString()}</span>
                      </div>
                    </div>
                  </Link>
                  );
                })}
              </div>
            </div>
          </section>
        ) : null}

        {shopVisible && (isShopProductsLoading || homeShopPreviewProducts.length) ? (
          <section className="border-b border-border bg-wholesale-surface py-16">
            <div className="mx-auto max-w-[1480px] px-5 sm:px-8 lg:px-12">
              <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-[0.22em] text-[#a27250]">{t("nav.shop")}</div>
                  <h2 className="mt-4 text-4xl font-semibold tracking-[-0.06em]" style={{ fontFamily: "Georgia, serif" }}>{t("studio_home.shop_title")}</h2>
                </div>
                <Link href="/shop" className="inline-flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.16em] text-[#c87c3e]">{t("studio_home.shop_view")} <ArrowUpRight className="h-4 w-4" /></Link>
              </div>
              <div className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-3">
                {isShopProductsLoading ? [1, 2, 3].map((item) => <div key={item} className="aspect-[4/3] animate-pulse bg-secondary" />) : homeShopPreviewProducts.slice(0, 3).map((product) => {
                  const ornament = /ornament|ornamental|medallion|rosette|scroll/i.test(`${product.category} ${product.name}`);
                  const productName = ornament ? englishOrnamentName(product.name) || "Ornamental ironwork" : product.name;
                  return (
                  <Link key={product.id} href={productPath(product)} className="group border border-border bg-wholesale-surface">
                    <div className={`aspect-[4/3] overflow-hidden ${ornament ? "bg-wholesale-surface" : "bg-secondary"}`}>
                      {product.imageUrls?.[0] && <img src={product.imageUrls[0]} alt={managedImageAlts[product.imageUrls[0]] ?? `${productName} ironwork product`} width={1200} height={900} loading="lazy" decoding="async" className={`h-full w-full transition-transform duration-700 group-hover:scale-105 ${ornament ? "object-contain p-3" : "object-cover"}`} />}
                    </div>
                    <div className="p-5">
                      <div className="text-[10px] font-bold uppercase tracking-[0.16em] text-muted-foreground">{ornament ? "Ornaments" : product.category}</div>
                      <h3 className="mt-2 text-xl font-semibold" style={{ fontFamily: "Georgia, serif" }}>{productName}</h3>
                      {product.isUpcoming && (
                        <div className="mt-3 border border-[#c87c3e]/40 bg-[#c87c3e]/10 px-3 py-2" data-testid={`home-coming-soon-${product.id}`}>
                          <div className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#a27250]">{isEs ? "Próximamente" : "Coming soon"}</div>
                          <p className="mt-1 text-[11px] leading-4 text-[#68645d]">
                            {isEs ? "Disponible próximamente. Sin compra todavía." : "Available soon. Not available for purchase yet."}
                          </p>
                        </div>
                      )}
                    </div>
                  </Link>
                  );
                })}
              </div>
            </div>
          </section>
        ) : null}

      {!shopVisible ? <section className="border-b border-[#d7d0c4] bg-[#292a26] py-14 text-[#f2eee6]"><div className="mx-auto flex max-w-[1480px] flex-col justify-between gap-7 px-5 sm:px-8 lg:flex-row lg:items-center lg:px-12"><div><div className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#e5a05e]">{t("home.shop_paused_label")}</div><h2 className="mt-3 text-3xl font-semibold tracking-[-0.05em]" style={{ fontFamily: "Georgia, serif" }}>{t("studio_home.custom_work_open")}</h2><p className="mt-3 max-w-2xl text-sm leading-6 text-[#aaa69b]">{t("home.shop_paused_sub")}</p></div><Link href="/quote" className="inline-flex shrink-0 items-center justify-center gap-2 bg-[#e5a05e] px-6 py-4 text-[10px] font-bold uppercase tracking-[0.16em] text-[#292a26]">{t("home.shop_paused_cta")} <ArrowRight className="h-4 w-4" /></Link></div></section> : null}

       

        <section className="border-b border-[#d7d0c4] bg-[#f2eee6]"><div className="mx-auto max-w-[1480px] px-5 py-14 sm:px-8 lg:px-12 lg:py-20"><div className="flex flex-col justify-between gap-5 border-b border-[#d7d0c4] pb-8 sm:flex-row sm:items-end"><div><div className="text-[10px] font-bold uppercase tracking-[0.22em] text-[#a27250]">{t("studio_home.gallery_label")}</div><h2 className="mt-4 text-4xl font-semibold tracking-[-0.06em]" style={{ fontFamily: "Georgia, serif" }}>{t("studio_home.gallery_title_1")} <em className="font-normal text-[#c87c3e]">{t("studio_home.gallery_title_2")}</em></h2></div><Link href="/portfolio" className="inline-flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.16em] text-[#c87c3e]">{t("studio_home.gallery_view")} <ArrowUpRight className="h-4 w-4" /></Link></div><div className="mt-8 grid grid-cols-2 gap-3 md:grid-cols-4">{galleryImages.map((image) => <div key={`${image.id}-${image.imageUrl}`} className="group relative aspect-[4/3] overflow-hidden bg-[#d7d0c4]" data-testid={`card-home-gallery-${image.id}`}><ImagePreview src={image.imageUrl} alt={image.altText} className="absolute inset-0 z-0 h-full w-full" imageClassName="h-full w-full object-cover grayscale-[15%] transition-transform duration-700 group-hover:scale-105" share={{ title: image.altText, description: isEs ? "Trabajo personalizado de Iron Transformation en Florida." : "Custom ironwork by Iron Transformation in Florida.", url: "/portfolio" }} quoteCta={{ service: "ironwork", project: image.altText, pageSource: "home-gallery" }} /><div className="pointer-events-none absolute inset-0 z-10 bg-gradient-to-t from-[#292a26]/70 via-transparent to-transparent" /><span className="pointer-events-none absolute inset-x-3 bottom-3 z-20 line-clamp-2 text-[10px] font-bold uppercase leading-4 tracking-[0.12em] text-[#f2eee6]">{image.altText}</span></div>)}</div></div></section>

      <section className="border-b border-[#d7d0c4] bg-[#e8e1d7] py-16"><div className="mx-auto max-w-[1480px] px-5 sm:px-8 lg:px-12"><div className="grid grid-cols-1 gap-10 lg:grid-cols-[0.8fr_1.2fr]"><div><div className="text-[10px] font-bold uppercase tracking-[0.22em] text-[#a27250]">{t("studio_home.reviews_label")}</div><h2 className="mt-4 max-w-[460px] text-4xl font-semibold tracking-[-0.06em]" style={{ fontFamily: "Georgia, serif" }}>{t("studio_home.reviews_title")}</h2>{publicSettings?.googleReviewsUrl && publicSettings.googleReviewsRating && publicSettings.googleReviewsCount && <a href={publicSettings.googleReviewsUrl} target="_blank" rel="noopener noreferrer" className="mt-6 inline-flex items-center gap-3 border border-[#c87c3e] bg-[#f2eee6] px-4 py-3 text-[10px] font-bold uppercase tracking-[0.14em] text-[#292a26]"><span className="flex gap-0.5">{Array.from({ length: 5 }).map((_, index) => <Star key={index} className="h-3.5 w-3.5 fill-[#c87c3e] text-[#c87c3e]" />)}</span><span>Google · {publicSettings.googleReviewsRating}/5 · {publicSettings.googleReviewsCount} reviews</span></a>}</div><div className="grid grid-cols-1 gap-4 md:grid-cols-3">{displayTestimonials.map((review) => <div key={review.name} className="border border-[#d0c7b9] bg-[#f2eee6] p-5"><div className="flex gap-1">{Array.from({ length: review.rating }).map((_, index) => <Star key={index} className="h-3.5 w-3.5 fill-[#c87c3e] text-[#c87c3e]" />)}</div><blockquote className="mt-5 text-sm leading-6 text-[#68645d]">“{review.text}”</blockquote><div className="mt-5 border-t border-[#d7d0c4] pt-4"><div className="text-sm font-semibold" style={{ fontFamily: "Georgia, serif" }}>{review.name}</div><div className="mt-1 text-[9px] uppercase tracking-[0.14em] text-[#8a857b]">{review.location} · {review.project}</div></div></div>)}</div></div></div></section>

       <section className="border-b border-[#d7d0c4] bg-[#f2eee6] py-16"><div className="mx-auto grid max-w-[1480px] grid-cols-1 items-center gap-10 px-5 sm:px-8 md:grid-cols-2 lg:px-12"><div><div className="text-[10px] font-bold uppercase tracking-[0.22em] text-[#a27250]">{t("studio_home.areas_label")}</div><h2 className="mt-4 text-4xl font-semibold tracking-[-0.06em]" style={{ fontFamily: "Georgia, serif" }}>{t("studio_home.areas_title")}</h2><p className="mt-5 max-w-lg text-sm leading-6 text-[#68645d]">{isEs ? SERVICE_AREA_SUMMARY_ES : SERVICE_AREA_SUMMARY_EN}</p><div className="mt-6 flex flex-wrap gap-4 text-xs text-[#68645d]"><a href={phoneHref} onClick={() => trackEvent("phone_click", { page_source: "home-studio", placement: "areas_phone" })} className="flex items-center gap-2 hover:text-[#c87c3e]"><Phone className="h-4 w-4 text-[#c87c3e]" />{businessPhone}</a><span className="flex items-center gap-2"><Clock className="h-4 w-4 text-[#c87c3e]" />{t("home.areas_hours")}</span></div><div className="mt-6 flex flex-wrap gap-3"><a href={phoneHref} onClick={() => trackEvent("phone_click", { page_source: "home-studio", placement: "areas_cta" })} className="inline-flex items-center gap-2 bg-[#c87c3e] px-4 py-3 text-[10px] font-bold uppercase tracking-[0.16em] text-[#f2eee6]"><Phone className="h-3.5 w-3.5" />{isEs ? "Llamar" : "Call"}</a><Link href="/quote" className="inline-flex items-center gap-2 border border-[#c87c3e] px-4 py-3 text-[10px] font-bold uppercase tracking-[0.16em] text-[#c87c3e]">{isEs ? "Cotizar" : "Get a quote"}<ArrowRight className="h-3.5 w-3.5" /></Link></div></div><div className="grid grid-cols-2 gap-2 sm:grid-cols-3">{SERVICE_AREAS.map((city) => <Link key={city.slug} href={`/services/${city.slug}`} className="flex items-center gap-2 border border-[#d7d0c4] bg-[#e8e1d7] px-3 py-3 text-xs text-[#68645d] transition-colors hover:border-[#c87c3e] hover:text-[#c87c3e]"><MapPin className="h-3.5 w-3.5 shrink-0 text-[#c87c3e]" />{city.name}</Link>)}</div></div></section>

      <section className="border-b border-[#d7d0c4] bg-[#292a26] py-16 text-[#f2eee6]" data-testid="section-home-faq">
        <div className="mx-auto max-w-4xl px-5 sm:px-8 lg:px-12">
          <div className="text-[10px] font-bold uppercase tracking-[0.22em] text-[#e5a05e]">{isEs ? "Preguntas antes de empezar" : "Questions before you start"}</div>
          <h2 className="mt-4 max-w-2xl text-4xl font-semibold tracking-[-0.06em] sm:text-5xl" style={{ fontFamily: "Georgia, serif" }}>{isEs ? "Lo importante, sin letra pequeña." : "The important things, without the fine print."}</h2>
          <div className="mt-8 divide-y divide-[#4b4c45] border-y border-[#4b4c45]">
            {(isEs ? [
              ["¿Cuánto cuesta un proyecto personalizado?", "Depende de medidas, material, acabado, detalle e instalación. Revisamos el sitio y entregamos una cotización clara."],
              ["¿Tengo que saber exactamente lo que quiero?", "No. Puedes comenzar con una foto, una idea o una necesidad; te ayudamos a definir la dirección."],
              ["¿Atienden proyectos fuera de Clearwater?", "Cuéntanos dónde está el proyecto y qué necesitas. Nuestro equipo revisará los detalles contigo y te explicará los siguientes pasos."],
              ["¿Qué pasa después de enviar el formulario?", "Revisamos tu información y te contactamos para confirmar el alcance, la ubicación y el siguiente paso."],
            ] : [
              ["How much does a custom project cost?", "It depends on measurements, material, finish, detail, and installation. We review the site and provide a clear estimate."],
              ["Do I need to know exactly what I want?", "No. Start with a photo, an idea, or a need; we help define the right direction."],
              ["Do you work on projects outside Clearwater?", "Tell us where the project is and what you need. Our team will review the details with you and discuss next steps."],
              ["What happens after I send the form?", "We review the details and contact you to confirm the scope, location, and next step."],
            ]).map(([question, answer]) => (
              <details key={question} className="group py-5">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-5 text-base font-bold">
                  {question}
                  <span className="text-2xl font-light text-[#e5a05e] transition-transform group-open:rotate-45">+</span>
                </summary>
                <p className="max-w-2xl pt-3 text-sm leading-6 text-[#b9b8ad]">{answer}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {publicMapSettings?.enabled && publicMapSettings.widgetEnabled && publishedMapProjects?.length ? <section className="border-b border-[#d7d0c4] bg-[#e8e1d7] py-16"><div className="mx-auto max-w-[1480px] px-5 sm:px-8 lg:px-12"><div className="mb-8 flex flex-col justify-between gap-5 sm:flex-row sm:items-end"><div><div className="text-[10px] font-bold uppercase tracking-[0.22em] text-[#a27250]">{t("studio_home.map_label")}</div><h2 className="mt-4 text-4xl font-semibold tracking-[-0.06em]" style={{ fontFamily: "Georgia, serif" }}>{t("studio_home.map_title")}</h2><p className="mt-3 max-w-xl text-sm leading-6 text-[#68645d]">{t("studio_home.map_sub")}</p></div><Link href="/portfolio" className="inline-flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.16em] text-[#c87c3e]">{t("studio_home.gallery_view")} <ArrowUpRight className="h-4 w-4" /></Link></div><CompletedProjectsMap projects={publishedMapProjects} compact /></div></section> : null}

    </div>
  );
  */
}