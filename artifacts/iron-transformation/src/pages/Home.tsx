import { useEffect, useState, useRef, type FormEvent } from "react";
import { Link } from "wouter";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Film,
  HardHat,
  MapPin,
  Phone,
  Ruler,
  ShieldCheck,
  Star,
} from "lucide-react";
import { useCreateQuote, useGetPublicMapSettings, useGetSiteContentPage, useListMarketingPosts, useListPortfolio, useListPublishedMapProjects, useListTestimonials, type MarketingPost, type Product } from "@workspace/api-client-react";
import { useSEO } from "@/hooks/useSEO";
import { useTranslation } from "react-i18next";
import { productPath, projectPath } from "@/lib/seoPaths";
import { localizedText } from "@/lib/localizedText";
import { trackEvent } from "@/lib/analytics";
import { wasQuoteSubmissionFiltered } from "@/lib/quoteSubmission";
import { getManagedImageAlts } from "@/lib/imageAlt";
import { ImagePreview } from "@/components/ImagePreview";
import CompletedProjectsMap from "@/components/CompletedProjectsMap";
import { LocalCaptcha } from "@/components/LocalCaptcha";
import { siteText } from "@/lib/siteContent";
import { portfolioCoverImage } from "@/lib/portfolioImages";
import DesignLanguageExplorer from "@/components/DesignLanguageExplorer";
import GateSystemsSection from "@/components/GateSystemsSection";
import GateCatalogPromoSection from "@/components/GateCatalogPromoSection";
import DoorConfiguratorSection from "@/components/DoorConfiguratorSection";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");
const FALLBACK_HERO = "/images/gate-entrance-01.jpg";
const FEATURED_PROJECT_SLUG = "snell-isle-custom-double-driveway-gate";
const FEATURED_PORTON_IMAGE = "/api/storage/objects/uploads/a3cded32-635f-4429-aedd-da77ed01811b";
const FALLBACK_RAILING = "/images/railing-exterior-aluminum.jpg";
const FALLBACK_STAIRS = "/images/stairs/modern-geometric-stair-01.jpg";
const FALLBACK_ORNAMENT = "/images/railing-ornamental-01.jpg";
const BULK_ORNAMENT_REFERENCE = `${BASE}/images/quote/ornament-bulk-reference.png`;

function projectCoverImage(project: {
  galleryImages?: string[];
  afterImages?: string[];
  beforeImages?: string[];
}) {
  return portfolioCoverImage(project);
}

interface HeroSlide {
  id: number;
  sloganEn: string;
  sloganEs: string;
  imageUrl: string;
  mediaType?: "image" | "video";
}

interface HomeGalleryImage {
  id: number;
  imageUrl: string;
  altText: string;
  sortOrder: number;
}

interface HomeReel {
  id: number;
  videoUrl: string;
  posterUrl: string | null;
  language: "both" | "en" | "es";
  sortOrder: number;
  isActive: boolean;
}

function marketingCopy(post: MarketingPost, field: "label" | "title" | "description" | "cta", language: "en" | "es") {
  const suffix = language === "en" ? "En" : "Es";
  const alternateSuffix = language === "en" ? "Es" : "En";
  const selected = post[`${field}${suffix}` as keyof MarketingPost];
  const alternate = post[`${field}${alternateSuffix}` as keyof MarketingPost];
  return typeof selected === "string" && selected.trim()
    ? selected
    : typeof alternate === "string"
      ? alternate
      : "";
}

interface QuickQuoteForm {
  name: string;
  email: string;
  phone: string;
  city: string;
  contactPreference: "call" | "email";
  project: "Gate" | "Railing" | "Iron Door" | "Custom project";
}

const FALLBACK_SLIDES: HeroSlide[] = [
  { id: 0, sloganEn: "Custom iron entry & gate.", sloganEs: "Entrada y portón de hierro a medida.", imageUrl: FEATURED_PORTON_IMAGE },
  { id: 1, sloganEn: "Behind every gate, a craftsman with vision.", sloganEs: "Detrás de cada portón, un artesano con visión.", imageUrl: FALLBACK_HERO },
  { id: 2, sloganEn: "We don't sell metal. We sell mastery.", sloganEs: "No vendemos metal. Vendemos maestría.", imageUrl: FALLBACK_STAIRS },
];

const FALLBACK_GALLERY: HomeGalleryImage[] = [
  { id: 9001, imageUrl: FALLBACK_HERO, altText: "Custom iron gate entrance in Florida", sortOrder: 90 },
  { id: 9002, imageUrl: FALLBACK_RAILING, altText: "Custom exterior iron railing in Florida", sortOrder: 91 },
  { id: 9003, imageUrl: FALLBACK_STAIRS, altText: "Custom iron staircase railing in Florida", sortOrder: 92 },
  { id: 9004, imageUrl: FALLBACK_ORNAMENT, altText: "Ornamental ironwork detail in Florida", sortOrder: 93 },
  { id: 9005, imageUrl: "/images/railing-classic-01.webp", altText: "Classic custom iron railing in Florida", sortOrder: 94 },
  { id: 9006, imageUrl: "/images/railing-detail-01.jpg", altText: "Hand-finished iron railing detail", sortOrder: 95 },
  { id: 9007, imageUrl: "/images/railing-interior-01.jpg", altText: "Interior custom iron railing in Florida", sortOrder: 96 },
];

const SERVICE_AREAS = [
  "Clearwater", "Tampa", "St. Petersburg", "Orlando", "Jacksonville", "Sarasota",
  "Fort Lauderdale", "Miami", "Naples", "Fort Myers", "Lakeland", "Gainesville",
  "Ocala", "Daytona Beach", "Brandon", "Wesley Chapel", "New Port Richey",
  "Riverview", "Lutz", "Land O'Lakes",
];

const FALLBACK_TESTIMONIALS = [
  { name: "Roberto Méndez", location: "Tampa, FL", rating: 5, text: "Iron Transformation built a stunning driveway gate for our home in South Tampa. The craftsmanship is incredible—neighbors stop to ask about it every week.", project: "Custom driveway gate" },
  { name: "Patricia Walsh", location: "Clearwater, FL", rating: 5, text: "We needed custom railings for a commercial property and they delivered beyond expectations. On time, on budget, and the powder coat finish still looks brand new.", project: "Commercial railing project" },
  { name: "James & Sandra Torres", location: "Wesley Chapel, FL", rating: 5, text: "Our iron front door is the best investment we've made in this house. The detail work on the scrolls is hand-forged—you can tell the difference immediately.", project: "Double iron entry door" },
];

export default function Home() {
  const { t, i18n } = useTranslation();
  const isEs = i18n.language.startsWith("es");
  const { data: savedHomePage } = useGetSiteContentPage("home");
  const homeContent = (savedHomePage?.page?.content ?? {}) as Record<string, unknown>;
  const homeConfigured = savedHomePage?.configured === true;
  const homeText = (key: string, fallback: string) => siteText(homeContent, key, isEs ? "es" : "en", fallback);
  const homeDesignAsset = (key: string, fallback: string) => typeof homeContent[`design:${key}`] === "string" && homeContent[`design:${key}`]
    ? homeContent[`design:${key}`] as string
    : fallback;
  const [businessPhone, setBusinessPhone] = useState("+1 813 797 2316");
  const [slideIdx, setSlideIdx] = useState(0);
  const [slideVisible, setSlideVisible] = useState(true);
  const [activeWork, setActiveWork] = useState(0);
  const [quickQuote, setQuickQuote] = useState<QuickQuoteForm>({ name: "", email: "", phone: "", city: "", contactPreference: "call", project: "Gate" });
  const [quickQuoteSent, setQuickQuoteSent] = useState(false);
  const [quickQuoteError, setQuickQuoteError] = useState("");
  const [captchaToken, setCaptchaToken] = useState("");
  const [captchaAnswer, setCaptchaAnswer] = useState("");
  const createQuote = useCreateQuote();
  const [managedImageAlts, setManagedImageAlts] = useState<Record<string, string>>({});

  useSEO({
    title: siteText(homeContent, "seoTitle", isEs ? "es" : "en", savedHomePage?.page ? "Iron Transformation" : "Custom Iron Railings, Gates & Doors – Clearwater, FL | All of Florida"),
    description: siteText(homeContent, "seoDescription", isEs ? "es" : "en", "Clearwater-based custom iron fabrication serving all of Florida. Hand-forged railings, security gates, iron entry doors, fences and architectural metalwork. Licensed and insured."),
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

  const { data: apiSlides } = useQuery<HeroSlide[]>({
    queryKey: ["/api/hero-slides"],
    queryFn: () => fetch(`${BASE}/api/hero-slides`).then((response) => response.json()),
    staleTime: 60_000,
  });
  const slides = apiSlides?.length ? apiSlides : FALLBACK_SLIDES;

  useEffect(() => {
    const current = slides[slideIdx % slides.length];
    if (slides.length < 2 || current?.mediaType === "video") return;
    let transition: number | undefined;
    const timer = window.setTimeout(() => {
      setSlideVisible(false);
      transition = window.setTimeout(() => {
        setSlideIdx((index) => (index + 1) % slides.length);
        setSlideVisible(true);
      }, 350);
    }, 6000);
    return () => {
      window.clearTimeout(timer);
      if (transition !== undefined) window.clearTimeout(transition);
    };
  }, [slideIdx, slides]);

  const currentSlide = slides[slideIdx % slides.length] ?? FALLBACK_SLIDES[0];
  const configuredHeroImage = typeof homeContent.heroImageUrl === "string" && homeContent.heroImageUrl
    ? homeContent.heroImageUrl
    : "";
  // Keep the editorial slide copy, but lead with the clean completed gate installation
  // instead of the legacy composite artwork in the first stored slide.
  const isVideoSlide = currentSlide.mediaType === "video";
  const currentImage = isVideoSlide ? "" : (configuredHeroImage || (slideIdx === 0 ? FEATURED_PORTON_IMAGE : currentSlide.imageUrl || FALLBACK_HERO));
  const advanceHeroSlide = () => {
    if (slides.length < 2) return;
    setSlideVisible(false);
    window.setTimeout(() => {
      setSlideIdx((index) => (index + 1) % slides.length);
      setSlideVisible(true);
    }, 350);
  };

  const { data: publicSettings } = useQuery<{
    showShopOnHome?: boolean;
    shopEnabled?: boolean;
    googleReviewsUrl?: string | null;
    googleReviewsRating?: string | null;
    googleReviewsCount?: string | null;
    seasonalPromoEnabled?: boolean;
    seasonalPromoLabelEn?: string | null;
    seasonalPromoLabelEs?: string | null;
    seasonalPromoTextEn?: string | null;
    seasonalPromoTextEs?: string | null;
    seasonalPromoCtaEn?: string | null;
    seasonalPromoCtaEs?: string | null;
    hiringBannerEnabled?: boolean;
  }>({
    queryKey: ["/api/seo/public-settings"],
    queryFn: async () => {
      const response = await fetch(`${BASE}/api/seo/public-settings`);
      if (!response.ok) throw new Error("Failed to load public settings");
      return response.json();
    },
  });
  const shopVisible = publicSettings?.shopEnabled === true && publicSettings.showShopOnHome !== false;
  const { data: homeShopProducts, isLoading: isShopProductsLoading } = useQuery<Product[]>({
    queryKey: ["/api/products/home-shop"],
    queryFn: async () => {
      const response = await fetch(`${BASE}/api/products/home-shop`);
      if (!response.ok) throw new Error("Failed to load shop products");
      return response.json();
    },
    enabled: shopVisible,
  });
  const { data: homeGalleryImages = [] } = useQuery<HomeGalleryImage[]>({
    queryKey: ["/api/home-gallery"],
    queryFn: async () => {
      const response = await fetch(`${BASE}/api/home-gallery`);
      if (!response.ok) throw new Error("Failed to load home gallery");
      return response.json();
    },
    staleTime: 60_000,
  });
  const { data: marketingPosts = [] } = useListMarketingPosts();
  const { data: homeReels = [] } = useQuery<HomeReel[]>({
    queryKey: ["/api/home-reels"],
    queryFn: async () => {
      const response = await fetch(`${BASE}/api/home-reels`);
      if (!response.ok) throw new Error("Failed to load home reels");
      return response.json();
    },
    staleTime: 60_000,
  });
  const { data: portfolioProjects } = useListPortfolio();
  const { data: publishedTestimonials } = useListTestimonials();
  const { data: publicMapSettings } = useGetPublicMapSettings();
  const { data: publishedMapProjects } = useListPublishedMapProjects();
  const readyHomeShopProducts = (homeShopProducts ?? []).filter((product) => {
    const hasImages = Array.isArray(product.imageUrls) && product.imageUrls.length > 0;
    if (product.isUpcoming) return hasImages;
    const hasPrice = (typeof product.price === "number" && product.price > 0)
      || (typeof product.pricePerFt === "number" && product.pricePerFt > 0);
    if (product.pickupOnly) {
      return hasPrice && hasImages && typeof product.inventoryQuantity === "number" && product.inventoryQuantity > 0;
    }
    return hasPrice && hasImages;
  });
  const pickupProducts = readyHomeShopProducts.filter((product) => !product.isUpcoming && product.pickupOnly);
  const upcomingProducts = readyHomeShopProducts.filter((product) => product.isUpcoming);
  const shippableShopProducts = readyHomeShopProducts.filter((product) => !product.isUpcoming && !product.pickupOnly);
  const homeShopPreviewProducts = [...upcomingProducts, ...shippableShopProducts];

  useEffect(() => {
    const urls = [
      ...(portfolioProjects ?? []).flatMap((project) => [portfolioCoverImage(project)].filter((url): url is string => Boolean(url))),
      ...(homeShopProducts ?? []).flatMap((product) => product.imageUrls ?? []),
    ];
    const uniqueUrls = [...new Set(urls.filter((url): url is string => Boolean(url)))];
    void getManagedImageAlts(uniqueUrls).then(setManagedImageAlts);
  }, [homeShopProducts, portfolioProjects]);

  const portfolioImage = (projectSlug: string, collectionSlug: string, fallback: string) => {
    const project = portfolioProjects?.find(
      (candidate) => candidate.slug === projectSlug
        && candidate.collectionSlugs?.includes(collectionSlug)
        && portfolioCoverImage(candidate),
    );
    return portfolioCoverImage(project) ?? fallback;
  };

  const selectedWorkProjects = homeConfigured
    ? (savedHomePage?.assignments ?? [])
      .filter((assignment) => assignment.isActive)
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .flatMap((assignment) => {
        const project = portfolioProjects?.find((candidate) => candidate.id === assignment.projectId);
        return project?.installationStatus === "completed" && projectCoverImage(project) ? [project] : [];
      })
    : [...(portfolioProjects ?? [])]
      .filter((project) => project.installationStatus === "completed" && projectCoverImage(project) && project.collectionSlugs?.length)
      .sort((a, b) => {
        if (a.slug === FEATURED_PROJECT_SLUG) return -1;
        if (b.slug === FEATURED_PROJECT_SLUG) return 1;
        if (a.isAwarded !== b.isAwarded) return a.isAwarded ? -1 : 1;
        return b.id - a.id;
      })
      .slice(0, 3);

  const work = selectedWorkProjects.length
    ? selectedWorkProjects.map((project) => ({
        title: project.title,
        type: project.type,
        location: project.city ? `${project.city}${project.city === "Multiple Florida locations" ? "" : ", Florida"}` : "Florida",
        image: projectCoverImage(project) ?? FEATURED_PORTON_IMAGE,
        note:
          localizedText(project.description, isEs ? "es" : "en") ||
          (isEs ? `Instalación completada de ${project.type} en ${project.city ?? "Florida"}.` : `Completed ${project.type.toLowerCase()} installation in ${project.city ?? "Florida"}.`),
        href: projectPath(project),
      }))
    : [
        {
          title: t("studio_home.work_gate_title"),
          type: t("studio_home.work_gate_type"),
          location: t("studio_home.work_gate_location"),
          image: FEATURED_PORTON_IMAGE,
          note: t("studio_home.work_gate_note"),
          href: "/portfolio",
        },
      ];
  const activeProject = work[activeWork % work.length];
  const activeRealProject = selectedWorkProjects[activeWork % Math.max(selectedWorkProjects.length, 1)];
  const recentWorkProjects = homeConfigured
    ? [...selectedWorkProjects]
      .sort((a, b) => {
        const dateDifference = (b.completedAt ? Date.parse(b.completedAt) : 0) - (a.completedAt ? Date.parse(a.completedAt) : 0);
        return dateDifference || b.id - a.id;
      })
      .slice(0, 8)
    : [];
  const visibleMarketingPosts = marketingPosts
    .filter((post) => post.language === "both" || post.language === (isEs ? "es" : "en"))
    .slice(0, 3);
  const visibleHomeReels = homeReels
    .filter((reel) => reel.language === "both" || reel.language === (isEs ? "es" : "en"))
    .slice(0, 8);

  const services = [
    { slug: "gates", number: "01", title: homeText("serviceCard:gates:title", t("home.svc_gates_title")), detail: homeText("serviceCard:gates:detail", t("studio_home.service_gate_detail")), image: (typeof homeContent["serviceCard:gates:imageUrl"] === "string" && homeContent["serviceCard:gates:imageUrl"]) || portfolioImage(FEATURED_PROJECT_SLUG, "gates", FEATURED_PORTON_IMAGE), href: "/gates" },
    { slug: "railings", number: "02", title: homeText("serviceCard:railings:title", t("home.svc_railings_title")), detail: homeText("serviceCard:railings:detail", t("studio_home.service_rail_detail")), image: (typeof homeContent["serviceCard:railings:imageUrl"] === "string" && homeContent["serviceCard:railings:imageUrl"]) || portfolioImage("tampa-bay-front-porch-railings", "railings", FALLBACK_RAILING), href: "/railings" },
    { slug: "iron-doors", number: "03", title: homeText("serviceCard:iron-doors:title", t("home.svc_entrances_title")), detail: homeText("serviceCard:iron-doors:detail", t("studio_home.service_door_detail")), image: (typeof homeContent["serviceCard:iron-doors:imageUrl"] === "string" && homeContent["serviceCard:iron-doors:imageUrl"]) || portfolioImage("tampa-bay-classic-ornamental-double-entry-doors", "iron-doors", FALLBACK_ORNAMENT), href: "/iron-doors" },
    { slug: "fencing", number: "04", title: homeText("serviceCard:fencing:title", t("home.svc_fences_title")), detail: homeText("serviceCard:fencing:detail", t("studio_home.service_fence_detail")), image: (typeof homeContent["serviceCard:fencing:imageUrl"] === "string" && homeContent["serviceCard:fencing:imageUrl"]) || portfolioImage("tampa-bay-garden-safety-railings", "fencing", FALLBACK_ORNAMENT), href: "/fencing" },
    { slug: "stairs", number: "05", title: homeText("serviceCard:stairs:title", t("home.svc_stairs_title")), detail: homeText("serviceCard:stairs:detail", t("studio_home.service_stairs_detail")), image: (typeof homeContent["serviceCard:stairs:imageUrl"] === "string" && homeContent["serviceCard:stairs:imageUrl"]) || portfolioImage("tampa-bay-curved-ornamental-staircase", "stairs", FALLBACK_STAIRS), href: "/stairs" },
  ];
  const displayTestimonials = publishedTestimonials?.length
    ? publishedTestimonials.slice(0, 3).map((review) => ({
        name: review.customerName,
        location: "Florida",
        rating: review.rating,
        text: review.reviewText,
        project: t("studio_home.verified_review"),
      }))
    : FALLBACK_TESTIMONIALS;
  const galleryImages = (homeGalleryImages.length
    ? [...homeGalleryImages, ...FALLBACK_GALLERY]
    : [...work.map((item, index) => ({ id: index, imageUrl: item.image, altText: item.title, sortOrder: index })), ...FALLBACK_GALLERY])
    .filter((image, index, images) => images.findIndex((candidate) => candidate.imageUrl === image.imageUrl) === index)
    .slice(0, 8);
  const phoneHref = `tel:${businessPhone.replace(/[^\d+]/g, "")}`;

  const formInteracted = useRef(false);
  const handleFormInteraction = () => {
    if (!formInteracted.current) {
      formInteracted.current = true;
      trackEvent("quote_started", { page_source: "home-studio", placement: "hero_form" });
    }
  };

  const handleQuickQuote = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setQuickQuoteError("");
    
    if (quickQuote.contactPreference === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(quickQuote.email.trim())) {
      setQuickQuoteError(isEs ? "Un correo electrónico válido es requerido." : "A valid email is required.");
      return;
    }
    if (!captchaToken || !captchaAnswer) {
      setQuickQuoteError(isEs ? "Por favor completa el captcha." : "Please complete the captcha.");
      return;
    }

    createQuote.mutate(
      {
        data: {
          customerName: quickQuote.name.trim(),
          customerEmail: quickQuote.email.trim() || undefined,
          customerPhone: quickQuote.phone.trim(),
          city: quickQuote.city.trim() || undefined,
          projectType: quickQuote.project,
          notes: t("studio_home.quick_quote_note"),
          contactPreference: quickQuote.contactPreference,
          pageSource: "home-studio",
          captchaToken,
          captchaAnswer,
        },
      },
      {
        onSuccess: (response) => {
          if (!wasQuoteSubmissionFiltered(response)) {
            trackEvent("quote_submitted", { page_source: "home-studio", quick_form: true });
          }
          setQuickQuoteSent(true);
        },
        onError: () => setQuickQuoteError(t("studio_home.quick_quote_error")),
      },
    );
  };

  const openQuote = () => {
    window.setTimeout(() => {
      document.getElementById("quote")?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 0);
  };

  return (
    <div className="w-full bg-[#f2eee6] pb-[calc(4.5rem+env(safe-area-inset-bottom))] text-[#292a26] xl:pb-0">
      <section id="top" className="scroll-mt-20 border-b border-[#d7d0c4] pt-20">
        <div className="mx-auto grid max-w-[1480px] grid-cols-1 xl:grid-cols-[0.86fr_1.14fr]">
           <div className="flex min-h-0 flex-col justify-start px-6 py-6 sm:px-8 lg:px-12 xl:min-h-0 xl:p-6">
            <div>
              <div className="flex items-center gap-3 text-[10px] font-bold uppercase tracking-[0.23em] text-[#a27250]">
                <span className="h-px w-8 bg-[#c87c3e]" />
                {homeText("heroEyebrow", t("studio_home.hero_eyebrow"))}
              </div>
              <h1 className="mt-4 max-w-[700px] text-[36px] font-semibold leading-[0.94] tracking-[-0.065em] text-[#292a26] sm:text-[44px] xl:text-[48px]" style={{ fontFamily: "Georgia, 'Times New Roman', serif" }}>
                {homeText("heroTitle1", t("studio_home.hero_title_1"))}
                {" "}
                
                <em className="font-normal text-[#c87c3e]">{homeText("heroTitleAccent", t("studio_home.hero_title_em"))}</em>
                {" "}
                
                {homeText("heroTitle2", t("studio_home.hero_title_2"))}
              </h1>
              <p className="mt-8 max-w-[410px] text-[15px] leading-7 text-[#68645d]">{homeText("heroSub", t("studio_home.hero_sub"))}</p>
               <a
                 href="#quote"
                 onClick={(event) => {
                   event.preventDefault();
                   openQuote();
                 }}
                 className="mt-7 inline-flex min-h-12 items-center justify-center gap-3 bg-[#292a26] px-5 text-[10px] font-bold uppercase tracking-[0.16em] text-[#f2eee6] transition-colors hover:bg-[#41423c]"
                 data-testid="link-home-hero-quote"
               >
                 {isEs ? "Obtén mi cotización gratis" : "Get My Free Quote"}
                 <ArrowRight className="h-4 w-4 text-[#e5a05e]" />
               </a>
               <Link
                 href="/gates"
                 className="ml-4 inline-flex min-h-12 items-center gap-2 text-[10px] font-bold uppercase tracking-[0.16em] text-[#292a26] transition-colors hover:text-[#c87c3e]"
                 data-testid="link-home-hero-gates"
               >
                 {isEs ? "Ver portones" : "View gate work"} <ArrowUpRight className="h-3.5 w-3.5 text-[#c87c3e]" />
               </Link>
                <div id="quote" className="mt-6 max-w-[500px] scroll-mt-28">
                  <form onSubmit={handleQuickQuote} className="relative border border-[#c87c3e]/30 bg-[#e8e1d7] p-5 sm:p-6">
                  <div className="absolute -top-3 left-4 bg-[#c87c3e] text-[#211f1b] px-3 py-1 text-[9px] font-bold uppercase tracking-widest">
                    {isEs ? "Obtén mi cotización gratis" : "Get My Free Quote"}
                  </div>
                  {quickQuoteSent ? (
                    <div className="text-center py-6">
                      <Check className="mx-auto h-10 w-10 text-[#c87c3e] mb-3" />
                      <p className="text-sm font-bold text-[#292a26] uppercase tracking-widest">
                        {isEs ? "Solicitud enviada" : "Request sent"}
                      </p>
                      <p className="mt-2 text-xs text-[#68645d]">
                        {isEs ? "Nos pondremos en contacto pronto para agendar la visita." : "We'll be in touch shortly to schedule your visit."}
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <label className="block">
                          <span className="mb-1 block text-[10px] font-bold uppercase tracking-widest text-[#68645d]">{isEs ? "Nombre *" : "Full name *"}</span>
                          <input required type="text" value={quickQuote.name} onFocus={handleFormInteraction} onChange={e => setQuickQuote({...quickQuote, name: e.target.value})} className="h-9 w-full border border-[#d7d0c4] bg-[#f2eee6] px-3 text-xs" />
                        </label>
                        <label className="block">
                          <span className="mb-1 block text-[10px] font-bold uppercase tracking-widest text-[#68645d]">{isEs ? "Teléfono *" : "Phone number *"}</span>
                          <input required type="tel" value={quickQuote.phone} onFocus={handleFormInteraction} onChange={e => setQuickQuote({...quickQuote, phone: e.target.value})} className="h-9 w-full border border-[#d7d0c4] bg-[#f2eee6] px-3 text-xs" />
                        </label>
                      </div>
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <label className="block">
                          <span className="mb-1 block text-[10px] font-bold uppercase tracking-widest text-[#68645d]">{isEs ? "Ciudad (opcional)" : "City (optional)"}</span>
                          <input type="text" value={quickQuote.city} onFocus={handleFormInteraction} onChange={e => setQuickQuote({...quickQuote, city: e.target.value})} className="h-9 w-full border border-[#d7d0c4] bg-[#f2eee6] px-3 text-xs" />
                        </label>
                        <div className="block">
                          <span className="mb-1 block text-[10px] font-bold uppercase tracking-widest text-[#68645d]">{isEs ? "Tipo de proyecto *" : "Project type *"}</span>
                          <div className="grid grid-cols-2 gap-2">
                            {[
                              { value: "Gate", label: isEs ? "Portón" : "Gate" },
                              { value: "Railing", label: isEs ? "Barandal" : "Railing" },
                              { value: "Iron Door", label: isEs ? "Puerta de hierro" : "Iron door" },
                              { value: "Custom project", label: isEs ? "A medida" : "Custom" },
                            ].map((option) => {
                              const selected = quickQuote.project === option.value;
                              return (
                                <button
                                  key={option.value}
                                  type="button"
                                  onFocus={handleFormInteraction}
                                  onClick={() => {
                                    handleFormInteraction();
                                    setQuickQuote({ ...quickQuote, project: option.value as any });
                                  }}
                                  aria-pressed={selected}
                                  className={`flex min-h-9 items-center justify-between gap-2 border px-3 text-left text-[11px] font-bold transition-colors ${selected ? "border-[#c87c3e] bg-[#c87c3e] text-[#292a26]" : "border-[#d7d0c4] bg-[#f2eee6] text-[#68645d] hover:border-[#c87c3e] hover:text-[#292a26]"}`}
                                >
                                  <span className="min-w-0 break-words leading-tight">{option.label}</span>
                                  {selected && <Check className="h-3.5 w-3.5 shrink-0" />}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      </div>
                      
                      <div className="pt-0">
                        <div className="mb-2 flex items-center gap-3">
                          <span className="text-[10px] font-bold uppercase tracking-widest text-[#68645d]">{isEs ? "Preferencia:" : "Preference:"}</span>
                          <label className="flex items-center gap-2 text-xs text-[#292a26]">
                            <input type="radio" checked={quickQuote.contactPreference === 'call'} onChange={() => setQuickQuote({...quickQuote, contactPreference: 'call'})} />
                            {isEs ? "Llamada" : "Call"}
                          </label>
                          <label className="flex items-center gap-2 text-xs text-[#292a26]">
                            <input type="radio" checked={quickQuote.contactPreference === 'email'} onChange={() => setQuickQuote({...quickQuote, contactPreference: 'email'})} />
                            {isEs ? "Email" : "Email"}
                          </label>
                        </div>
                        {quickQuote.contactPreference === 'email' && (
                          <label className="block animate-[fadein_.2s_ease-out]">
                            <span className="mb-1.5 block text-[10px] font-bold uppercase tracking-widest text-[#68645d]">Email *</span>
                            <input required type="email" value={quickQuote.email} onFocus={handleFormInteraction} onChange={e => setQuickQuote({...quickQuote, email: e.target.value})} className="w-full h-10 bg-[#f2eee6] border border-[#d7d0c4] px-3 text-xs" />
                          </label>
                        )}
                      </div>

                      <div className="pt-0">
                        <LocalCaptcha
                          onChange={({token, answer}) => {
                            setCaptchaToken(token);
                            setCaptchaAnswer(answer);
                          }}
                        />
                      </div>

                      {quickQuoteError && <p className="text-[11px] text-red-600 font-bold">{quickQuoteError}</p>}
                      
                      <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(150px,0.82fr)] sm:items-stretch">
                        <LocalCaptcha
                          onChange={({token, answer}) => {
                            setCaptchaToken(token);
                            setCaptchaAnswer(answer);
                          }}
                        />
                        <button type="submit" disabled={createQuote.isPending} className="flex min-h-10 h-full w-full items-center justify-center gap-2 bg-[#292a26] px-3 text-[10px] font-bold uppercase tracking-[0.12em] text-[#f2eee6] transition-colors hover:bg-[#41423c] disabled:opacity-50">
                          {createQuote.isPending ? (isEs ? "Enviando..." : "Sending...") : (isEs ? "Obtén mi cotización gratis" : "Get My Free Quote")}
                          {!createQuote.isPending && <ArrowRight className="h-4 w-4 shrink-0 text-[#e5a05e]" />}
                        </button>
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
             <div className="relative min-h-[390px] overflow-hidden border-t border-[#d7d0c4] bg-[#4c4d46] sm:min-h-[480px] xl:min-h-0 xl:border-l xl:border-t-0">
             {isVideoSlide ? (
               <video
                 key={currentSlide.id}
                 src={currentSlide.imageUrl}
                 autoPlay
                 muted
                 playsInline
                 onEnded={advanceHeroSlide}
                 aria-label={t("studio_home.hero_image_alt")}
                 className="absolute inset-0 h-full w-full bg-[#e8e1d7] object-cover transition-opacity duration-500"
                 style={{ opacity: slideVisible ? 1 : 0 }}
               />
             ) : (
               <img src={currentImage ?? FALLBACK_HERO} alt={t("studio_home.hero_image_alt")} width={1122} height={1402} decoding="async" fetchPriority="high" className="absolute inset-0 h-full w-full bg-[#e8e1d7] object-contain grayscale-[18%] contrast-[1.06] transition-opacity duration-500" style={{ opacity: slideVisible ? 1 : 0 }} />
             )}
            <div className="absolute inset-0 bg-gradient-to-t from-[#292a26]/80 via-transparent to-[#292a26]/10" />
            <div className="absolute left-6 top-6 border border-[#eee8dd]/45 px-3 py-2 text-[9px] font-bold uppercase tracking-[0.19em] text-[#f2eee6] sm:left-10 sm:top-10">{t("studio_home.hero_image_label")}</div>
            <div className="absolute bottom-6 left-5 right-5 flex items-end justify-between gap-4 sm:bottom-10 sm:left-10 sm:right-10">
              <div className="max-w-[280px] text-[#f2eee6]">
                <div className="mb-2 flex items-center gap-2 text-[9px] font-bold uppercase tracking-[0.2em] text-[#e5a05e]"><MapPin className="h-3.5 w-3.5" /> {t("studio_home.hero_location")}</div>
                <div className="text-[27px] font-semibold leading-none tracking-[-0.04em]" style={{ fontFamily: "Georgia, serif" }}>{isEs ? currentSlide.sloganEs : currentSlide.sloganEn}</div>
              </div>
              <div className="border border-[#eee8dd]/45 bg-[#292a26]/70 px-3 py-2 text-right text-[#f2eee6] sm:px-4 sm:py-3"><div className="text-[22px] font-semibold text-[#e5a05e]" style={{ fontFamily: "Georgia, serif" }}>01</div><div className="mt-1 text-[8px] uppercase tracking-[0.16em] text-[#d7d0c4]">{t("studio_home.hero_image_badge")}</div></div>
            </div>
          </div>
        </div>
        </section>

      <GateSystemsSection />
      <GateCatalogPromoSection />

      <section id="services" className="scroll-mt-20 border-b border-[#d7d0c4] bg-[#f2eee6]">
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
                </div>
              </Link>
            ))}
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

      <section id="approach" className="scroll-mt-20 border-b border-[#d7d0c4] bg-[#e8e1d7]">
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

      <section id="work" className="scroll-mt-20 bg-[#292a26] text-[#f2eee6]">
        <div className="mx-auto grid max-w-[1480px] grid-cols-1 lg:grid-cols-[0.54fr_1.46fr]">
          <div className="flex flex-col justify-between px-5 py-14 sm:px-8 lg:px-12 lg:py-20">
            <div><div className="text-[10px] font-bold uppercase tracking-[0.22em] text-[#e5a05e]">{t("studio_home.work_label")}</div><h2 className="mt-6 text-[48px] font-semibold leading-[0.93] tracking-[-0.07em] sm:text-[62px]" style={{ fontFamily: "Georgia, serif" }}>{t("studio_home.work_title_1")}<br /><em className="font-normal text-[#e5a05e]">{t("studio_home.work_title_2")}</em></h2><p className="mt-7 max-w-[310px] text-[13px] leading-6 text-[#ada99e]">{activeProject.note}</p></div>
             <div className="mt-12"><div className="flex items-center gap-3 text-[10px] font-bold uppercase tracking-[0.17em] text-[#aaa69b]"><span className="font-mono text-[#e5a05e]">0{activeWork + 1}</span> / 0{work.length}<span className="h-px w-12 bg-[#5d5f56]" />{activeProject.location}</div><div className="mt-5 flex gap-2"><button onClick={() => setActiveWork((index) => (index - 1 + work.length) % work.length)} className="flex h-11 w-11 items-center justify-center border border-[#5d5f56] transition-colors hover:border-[#e5a05e] hover:text-[#e5a05e]" aria-label={t("studio_home.work_previous")}><ChevronLeft className="h-4 w-4" /></button><button onClick={() => setActiveWork((index) => (index + 1) % work.length)} className="flex h-11 w-11 items-center justify-center border border-[#5d5f56] transition-colors hover:border-[#e5a05e] hover:text-[#e5a05e]" aria-label={t("studio_home.work_next")}><ChevronRight className="h-4 w-4" /></button></div><Link href="/gates" className="mt-6 inline-flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.17em] text-[#e5a05e] hover:text-[#f1b477]">{isEs ? "Ver todos los portones" : "See all gate work"} <ArrowRight className="h-3.5 w-3.5" /></Link></div>
          </div>
            <div className="relative min-h-[430px] overflow-hidden bg-[#e8e1d7] lg:min-h-[620px]"><img key={activeProject.image} src={activeProject.image} alt={managedImageAlts[activeProject.image] ?? activeProject.title} width={1400} height={1000} loading="lazy" decoding="async" className="absolute inset-0 h-full w-full object-contain transition-opacity duration-500" /><div className="absolute inset-0 bg-gradient-to-t from-[#292a26]/90 via-transparent to-transparent" /><div className="absolute bottom-7 left-6 right-6 flex items-end justify-between gap-5 sm:bottom-10 sm:left-10 sm:right-10"><div><div className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#e5a05e]">{activeProject.type}</div><div className="mt-2 text-[31px] font-semibold leading-none tracking-[-0.04em]" style={{ fontFamily: "Georgia, serif" }}>{activeProject.title}</div></div><Link href={activeProject.href} className="hidden h-12 w-12 items-center justify-center bg-[#e5a05e] text-[#292a26] transition-colors hover:bg-[#f1b477] sm:flex" aria-label={t("studio_home.work_view")}><ArrowUpRight className="h-5 w-5" /></Link></div></div>
        </div>
      </section>

      <section id="sketch-to-structure" className="border-b border-[#d7d0c4] bg-[#292a26] text-[#f2eee6]" data-testid="section-home-sketch-to-structure">
        <div className="mx-auto grid max-w-[1480px] grid-cols-1 lg:grid-cols-[0.74fr_1.26fr]">
          <div className="flex flex-col justify-between border-b border-[#4b4d46] px-5 py-14 sm:px-8 lg:border-b-0 lg:border-r lg:px-12 lg:py-20">
            <div>
              <div className="flex items-center gap-3 text-[10px] font-bold uppercase tracking-[0.22em] text-[#e5a05e]">
                <span className="h-px w-8 bg-[#c87c3e]" />
                {isEs ? "04 / Del dibujo a la estructura" : "04 / Sketch to structure"}
              </div>
              <h2 className="mt-6 max-w-lg text-[48px] font-semibold leading-[0.92] tracking-[-0.07em] sm:text-[70px]" style={{ fontFamily: "Georgia, serif" }}>
                {isEs ? <>Una idea.{" "}<br /><em className="font-normal text-[#e5a05e]">Una línea.</em>{" "}<br />Una entrada.</> : <>An idea.{" "}<br /><em className="font-normal text-[#e5a05e]">A line.</em>{" "}<br />An entrance.</>}
              </h2>
              <p className="mt-7 max-w-sm text-[13px] leading-6 text-[#aaa69b]">
                {isEs
                  ? "Antes de soldar, estudiamos el gesto: cómo se repite, cómo se abre y qué parte de la arquitectura debe permanecer en silencio."
                  : "Before we weld, we study the gesture: how it repeats, how it opens, and which part of the architecture should stay quiet."}
              </p>
            </div>
            <div className="mt-12 border-t border-[#4b4d46] pt-5 text-[10px] font-bold uppercase tracking-[0.16em] text-[#aaa69b]">
              <span className="text-[#e5a05e]">01</span> {isEs ? "criterio" : "design judgment"} <span className="mx-2 text-[#5d5f56]">/</span>
              <span className="text-[#e5a05e]">02</span> {isEs ? "proporción" : "proportion"} <span className="mx-2 text-[#5d5f56]">/</span>
              <span className="text-[#e5a05e]">03</span> {isEs ? "oficio" : "craft"}
            </div>
          </div>
          <div className="grid grid-cols-1 gap-2 bg-[#e8e1d7] p-2 sm:grid-cols-[0.86fr_1.14fr]">
            <figure className="relative min-h-[350px] overflow-hidden bg-[#c4bdb1]" data-testid="figure-home-design-study">
              <img src={homeDesignAsset("modernMinimalist", `${BASE}/design-library/geometric-insert.jpg`)} alt={isEs ? "Estudio de inserto geométrico de herrería" : "Geometric ironwork insert design study"} width={640} height={900} loading="lazy" decoding="async" className="h-full w-full object-cover grayscale-[12%]" />
              <figcaption className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-[#292a26]/90 to-transparent px-5 pb-5 pt-16 text-[9px] font-bold uppercase tracking-[0.16em] text-[#f2eee6]">
                <span className="text-[#e5a05e]">01 /</span> {isEs ? "Estudio de lenguaje · concepto" : "Language study · concept"}
              </figcaption>
            </figure>
            <div className="grid grid-rows-[1.18fr_0.82fr] gap-2">
              <figure className="relative min-h-[250px] overflow-hidden bg-[#c4bdb1]" data-testid="figure-home-installation-reference">
                <img src={homeDesignAsset("staircase", `${BASE}/design-library/staircase-installation.jpg`)} alt={isEs ? "Referencia visual de instalación de baranda en escalera" : "Visual reference of an installed staircase railing"} width={1024} height={768} loading="lazy" decoding="async" className="h-full w-full object-cover" />
                <figcaption className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-[#292a26]/90 to-transparent px-5 pb-5 pt-16 text-[9px] font-bold uppercase tracking-[0.16em] text-[#f2eee6]">
                  <span className="text-[#e5a05e]">02 /</span> {isEs ? "En contexto · referencia visual" : "In context · visual reference"}
                </figcaption>
              </figure>
              <div className="grid grid-cols-2 gap-2">
                <figure className="relative overflow-hidden bg-[#c4bdb1]" data-testid="figure-home-ornamental-detail">
                  <img src={homeDesignAsset("classicOrnamental", `${BASE}/design-library/ornamental-vertical.jpg`)} alt={isEs ? "Detalle ornamental de herrería" : "Ornamental ironwork detail"} width={610} height={900} loading="lazy" decoding="async" className="h-full w-full object-cover" />
                  <figcaption className="absolute inset-x-3 bottom-3 text-[8px] font-bold uppercase tracking-[0.14em] text-[#f2eee6]">Detail / {isEs ? "detalle" : "detail"}</figcaption>
                </figure>
                <figure className="relative overflow-hidden bg-[#c4bdb1]" data-testid="figure-home-gate-reference">
                  <img src={homeDesignAsset("doubleGate", `${BASE}/design-library/ornamental-double-gate.jpg`)} alt={isEs ? "Referencia visual de portón ornamental doble" : "Visual reference of an ornamental double gate"} width={610} height={900} loading="lazy" decoding="async" className="h-full w-full object-cover" />
                  <figcaption className="absolute inset-x-3 bottom-3 text-[8px] font-bold uppercase tracking-[0.14em] text-[#f2eee6]">Context / {isEs ? "contexto" : "context"}</figcaption>
                </figure>
              </div>
            </div>
          </div>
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
        <section id="recent-work" className="border-b border-[#d7d0c4] bg-[#f2eee6]">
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
                {pickupProducts.slice(0, 2).map((product) => (
                  <Link key={product.id} href={productPath(product)} className="group border border-[#5a5c53] bg-[#f2eee6] text-[#292a26]">
                    <div className="aspect-[4/3] overflow-hidden bg-[#d7d0c4]">
                      <img
                        src={product.imageUrls[0]}
                        alt={managedImageAlts[product.imageUrls[0]] ?? `${product.name} ironwork product`}
                        width={1200}
                        height={900}
                        loading="lazy"
                        decoding="async"
                        className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
                      />
                    </div>
                    <div className="p-5">
                      <div className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#a27250]">
                        {isEs ? "Recogida en taller" : "Workshop pickup"}
                      </div>
                      <h3 className="mt-2 text-xl font-semibold" style={{ fontFamily: "Georgia, serif" }}>{product.name}</h3>
                      <div className="mt-4 flex items-center justify-between gap-3 text-[10px] font-bold uppercase tracking-[0.13em] text-[#777067]">
                        <span>{isEs ? "Pago al recoger" : "Pay when collected"}</span>
                        <span className="text-[#c87c3e]">${Number(product.price).toLocaleString()}</span>
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          </section>
        ) : null}

        {shopVisible && (isShopProductsLoading || homeShopPreviewProducts.length) ? (
          <section className="border-b border-[#d7d0c4] bg-[#e8e1d7] py-16">
            <div className="mx-auto max-w-[1480px] px-5 sm:px-8 lg:px-12">
              <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-[0.22em] text-[#a27250]">{t("nav.shop")}</div>
                  <h2 className="mt-4 text-4xl font-semibold tracking-[-0.06em]" style={{ fontFamily: "Georgia, serif" }}>{t("studio_home.shop_title")}</h2>
                </div>
                <Link href="/shop" className="inline-flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.16em] text-[#c87c3e]">{t("studio_home.shop_view")} <ArrowUpRight className="h-4 w-4" /></Link>
              </div>
              <div className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-3">
                {isShopProductsLoading ? [1, 2, 3].map((item) => <div key={item} className="aspect-[4/3] animate-pulse bg-[#d7d0c4]" />) : homeShopPreviewProducts.slice(0, 3).map((product) => (
                  <Link key={product.id} href={productPath(product)} className="group border border-[#d0c7b9] bg-[#f2eee6]">
                    <div className="aspect-[4/3] overflow-hidden bg-[#d7d0c4]">
                      {product.imageUrls?.[0] && <img src={product.imageUrls[0]} alt={managedImageAlts[product.imageUrls[0]] ?? `${product.name} ironwork product`} width={1200} height={900} loading="lazy" decoding="async" className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105" />}
                    </div>
                    <div className="p-5">
                      <div className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#a27250]">{product.category}</div>
                      <h3 className="mt-2 text-xl font-semibold" style={{ fontFamily: "Georgia, serif" }}>{product.name}</h3>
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
                ))}
              </div>
            </div>
          </section>
        ) : null}

      {!shopVisible ? <section className="border-b border-[#d7d0c4] bg-[#292a26] py-14 text-[#f2eee6]"><div className="mx-auto flex max-w-[1480px] flex-col justify-between gap-7 px-5 sm:px-8 lg:flex-row lg:items-center lg:px-12"><div><div className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#e5a05e]">{t("home.shop_paused_label")}</div><h2 className="mt-3 text-3xl font-semibold tracking-[-0.05em]" style={{ fontFamily: "Georgia, serif" }}>{t("studio_home.custom_work_open")}</h2><p className="mt-3 max-w-2xl text-sm leading-6 text-[#aaa69b]">{t("home.shop_paused_sub")}</p></div><Link href="/quote" className="inline-flex shrink-0 items-center justify-center gap-2 bg-[#e5a05e] px-6 py-4 text-[10px] font-bold uppercase tracking-[0.16em] text-[#292a26]">{t("home.shop_paused_cta")} <ArrowRight className="h-4 w-4" /></Link></div></section> : null}

       

        <section className="border-b border-[#d7d0c4] bg-[#f2eee6]"><div className="mx-auto max-w-[1480px] px-5 py-14 sm:px-8 lg:px-12 lg:py-20"><div className="flex flex-col justify-between gap-5 border-b border-[#d7d0c4] pb-8 sm:flex-row sm:items-end"><div><div className="text-[10px] font-bold uppercase tracking-[0.22em] text-[#a27250]">{t("studio_home.gallery_label")}</div><h2 className="mt-4 text-4xl font-semibold tracking-[-0.06em]" style={{ fontFamily: "Georgia, serif" }}>{t("studio_home.gallery_title_1")} <em className="font-normal text-[#c87c3e]">{t("studio_home.gallery_title_2")}</em></h2></div><Link href="/portfolio" className="inline-flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.16em] text-[#c87c3e]">{t("studio_home.gallery_view")} <ArrowUpRight className="h-4 w-4" /></Link></div><div className="mt-8 grid grid-cols-2 gap-3 md:grid-cols-4">{galleryImages.map((image) => <div key={`${image.id}-${image.imageUrl}`} className="group relative aspect-[4/3] overflow-hidden bg-[#d7d0c4]" data-testid={`card-home-gallery-${image.id}`}><ImagePreview src={image.imageUrl} alt={image.altText} className="absolute inset-0 z-0 h-full w-full" imageClassName="h-full w-full object-cover grayscale-[15%] transition-transform duration-700 group-hover:scale-105" share={{ title: image.altText, description: isEs ? "Trabajo personalizado de Iron Transformation en Florida." : "Custom ironwork by Iron Transformation in Florida.", url: "/portfolio" }} quoteCta={{ service: "ironwork", project: image.altText, pageSource: "home-gallery" }} /><div className="pointer-events-none absolute inset-0 z-10 bg-gradient-to-t from-[#292a26]/70 via-transparent to-transparent" /><span className="pointer-events-none absolute inset-x-3 bottom-3 z-20 line-clamp-2 text-[10px] font-bold uppercase leading-4 tracking-[0.12em] text-[#f2eee6]">{image.altText}</span></div>)}</div></div></section>

      <section className="border-b border-[#d7d0c4] bg-[#e8e1d7] py-16"><div className="mx-auto max-w-[1480px] px-5 sm:px-8 lg:px-12"><div className="grid grid-cols-1 gap-10 lg:grid-cols-[0.8fr_1.2fr]"><div><div className="text-[10px] font-bold uppercase tracking-[0.22em] text-[#a27250]">{t("studio_home.reviews_label")}</div><h2 className="mt-4 max-w-[460px] text-4xl font-semibold tracking-[-0.06em]" style={{ fontFamily: "Georgia, serif" }}>{t("studio_home.reviews_title")}</h2>{publicSettings?.googleReviewsUrl && publicSettings.googleReviewsRating && publicSettings.googleReviewsCount && <a href={publicSettings.googleReviewsUrl} target="_blank" rel="noopener noreferrer" className="mt-6 inline-flex items-center gap-3 border border-[#c87c3e] bg-[#f2eee6] px-4 py-3 text-[10px] font-bold uppercase tracking-[0.14em] text-[#292a26]"><span className="flex gap-0.5">{Array.from({ length: 5 }).map((_, index) => <Star key={index} className="h-3.5 w-3.5 fill-[#c87c3e] text-[#c87c3e]" />)}</span><span>Google · {publicSettings.googleReviewsRating}/5 · {publicSettings.googleReviewsCount} reviews</span></a>}</div><div className="grid grid-cols-1 gap-4 md:grid-cols-3">{displayTestimonials.map((review) => <div key={review.name} className="border border-[#d0c7b9] bg-[#f2eee6] p-5"><div className="flex gap-1">{Array.from({ length: review.rating }).map((_, index) => <Star key={index} className="h-3.5 w-3.5 fill-[#c87c3e] text-[#c87c3e]" />)}</div><blockquote className="mt-5 text-sm leading-6 text-[#68645d]">“{review.text}”</blockquote><div className="mt-5 border-t border-[#d7d0c4] pt-4"><div className="text-sm font-semibold" style={{ fontFamily: "Georgia, serif" }}>{review.name}</div><div className="mt-1 text-[9px] uppercase tracking-[0.14em] text-[#8a857b]">{review.location} · {review.project}</div></div></div>)}</div></div></div></section>

       <section className="border-b border-[#d7d0c4] bg-[#f2eee6] py-16"><div className="mx-auto grid max-w-[1480px] grid-cols-1 items-center gap-10 px-5 sm:px-8 md:grid-cols-2 lg:px-12"><div><div className="text-[10px] font-bold uppercase tracking-[0.22em] text-[#a27250]">{t("studio_home.areas_label")}</div><h2 className="mt-4 text-4xl font-semibold tracking-[-0.06em]" style={{ fontFamily: "Georgia, serif" }}>{t("studio_home.areas_title")}</h2><p className="mt-5 max-w-lg text-sm leading-6 text-[#68645d]">{t("studio_home.areas_sub")}</p><div className="mt-6 flex flex-wrap gap-4 text-xs text-[#68645d]"><a href={phoneHref} onClick={() => trackEvent("phone_click", { page_source: "home-studio", placement: "areas_phone" })} className="flex items-center gap-2 hover:text-[#c87c3e]"><Phone className="h-4 w-4 text-[#c87c3e]" />{businessPhone}</a><span className="flex items-center gap-2"><Clock className="h-4 w-4 text-[#c87c3e]" />{t("home.areas_hours")}</span></div><div className="mt-6 flex flex-wrap gap-3"><a href={phoneHref} onClick={() => trackEvent("phone_click", { page_source: "home-studio", placement: "areas_cta" })} className="inline-flex items-center gap-2 bg-[#c87c3e] px-4 py-3 text-[10px] font-bold uppercase tracking-[0.16em] text-[#f2eee6]"><Phone className="h-3.5 w-3.5" />{isEs ? "Llamar" : "Call"}</a><Link href="/quote" className="inline-flex items-center gap-2 border border-[#c87c3e] px-4 py-3 text-[10px] font-bold uppercase tracking-[0.16em] text-[#c87c3e]">{isEs ? "Cotizar" : "Get a quote"}<ArrowRight className="h-3.5 w-3.5" /></Link></div></div><div className="grid grid-cols-2 gap-2 sm:grid-cols-3">{SERVICE_AREAS.slice(0, 12).map((city) => <Link key={city} href={`/services/${city.toLowerCase().replace(/\./g, "").replace(/\s+/g, "-")}`} className="flex items-center gap-2 border border-[#d7d0c4] bg-[#e8e1d7] px-3 py-3 text-xs text-[#68645d] transition-colors hover:border-[#c87c3e] hover:text-[#c87c3e]"><MapPin className="h-3.5 w-3.5 shrink-0 text-[#c87c3e]" />{city}</Link>)}</div></div></section>

      <section className="border-b border-[#d7d0c4] bg-[#292a26] py-16 text-[#f2eee6]" data-testid="section-home-faq">
        <div className="mx-auto max-w-4xl px-5 sm:px-8 lg:px-12">
          <div className="text-[10px] font-bold uppercase tracking-[0.22em] text-[#e5a05e]">{isEs ? "Preguntas antes de empezar" : "Questions before you start"}</div>
          <h2 className="mt-4 max-w-2xl text-4xl font-semibold tracking-[-0.06em] sm:text-5xl" style={{ fontFamily: "Georgia, serif" }}>{isEs ? "Lo importante, sin letra pequeña." : "The important things, without the fine print."}</h2>
          <div className="mt-8 divide-y divide-[#4b4c45] border-y border-[#4b4c45]">
            {(isEs ? [
              ["¿Cuánto cuesta un proyecto personalizado?", "Depende de medidas, material, acabado, detalle e instalación. Revisamos el sitio y entregamos una cotización clara."],
              ["¿Tengo que saber exactamente lo que quiero?", "No. Puedes comenzar con una foto, una idea o una necesidad; te ayudamos a definir la dirección."],
              ["¿Atienden fuera de Clearwater?", "Sí. Trabajamos con propiedades residenciales y comerciales en toda Florida."],
              ["¿Qué pasa después de enviar el formulario?", "Revisamos tu información y te contactamos para confirmar el alcance, la ubicación y el siguiente paso."],
            ] : [
              ["How much does a custom project cost?", "It depends on measurements, material, finish, detail, and installation. We review the site and provide a clear estimate."],
              ["Do I need to know exactly what I want?", "No. Start with a photo, an idea, or a need; we help define the right direction."],
              ["Do you work outside Clearwater?", "Yes. We work with residential and commercial properties across Florida."],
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
}