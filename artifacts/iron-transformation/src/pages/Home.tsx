import { Link } from "wouter";
import { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, ArrowUpRight, ShieldCheck, Hammer, Ruler, Star, MapPin, Phone, Clock, CheckCircle2, ChevronRight } from "lucide-react";
import { useGetFeaturedProducts, useGetPublicMapSettings, useListPortfolio, useListPublishedMapProjects, useListTestimonials } from "@workspace/api-client-react";
import { useSEO } from "@/hooks/useSEO";
import { productPath } from "@/lib/seoPaths";
import { useTranslation } from "react-i18next";
import { trackEvent } from "@/lib/analytics";
import { ImagePreview } from "@/components/ImagePreview";
import CompletedProjectsMap from "@/components/CompletedProjectsMap";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

const outdoorRailingImg = "/images/railing-exterior-aluminum.jpg";
const project1 = "/images/railing-interior-01.jpg";
const project2 = "/images/railing-staircase-01.jpg";
const project3 = "/images/railing-ornamental-01.jpg";
const project4 = "/images/gate-entrance-01.jpg";
const project5 = "/images/railing-detail-01.jpg";

interface HeroSlide { id: number; sloganEn: string; sloganEs: string; imageUrl: string; }
interface HomeGalleryImage { id: number; imageUrl: string; altText: string; sortOrder: number; }

// Fallback slides used when no slides have been configured in admin
const FALLBACK_SLIDES: HeroSlide[] = [
  { id: 0, sloganEn: "Craftsmanship with purpose, design with soul.",   sloganEs: "Herrería con oficio, diseño con propósito.",        imageUrl: outdoorRailingImg },
  { id: 1, sloganEn: "Behind every gate, a craftsman with vision.",      sloganEs: "Detrás de cada portón, un artesano con visión.",   imageUrl: project4 },
  { id: 2, sloganEn: "We don't sell metal. We sell mastery.",            sloganEs: "No vendemos metal. Vendemos maestría.",             imageUrl: project2 },
];

const SERVICE_AREAS = [
  "Clearwater", "Tampa", "St. Petersburg", "Orlando",
  "Jacksonville", "Sarasota", "Fort Lauderdale", "Miami",
  "Naples", "Fort Myers", "Lakeland", "Gainesville",
  "Ocala", "Daytona Beach", "Brandon", "Wesley Chapel",
  "New Port Richey", "Riverview", "Lutz", "Land O'Lakes",
];

const TESTIMONIALS = [
  {
    name: "Roberto Méndez",
    location: "Tampa, FL",
    rating: 5,
    text: "Iron Transformation built a stunning driveway gate for our home in South Tampa. The craftsmanship is incredible—neighbors stop to ask about it every week. Professional from quote to install.",
    project: "Custom Driveway Gate",
  },
  {
    name: "Patricia Walsh",
    location: "Clearwater, FL",
    rating: 5,
    text: "We needed custom railings for a commercial property and they delivered beyond expectations. On time, on budget, and the powder coat finish still looks brand new two years later.",
    project: "Commercial Railing Project",
  },
  {
    name: "James & Sandra Torres",
    location: "Wesley Chapel, FL",
    rating: 5,
    text: "Our iron front door is the best investment we've made in this house. The detail work on the scrolls is hand-forged—you can tell the difference immediately. Worth every penny.",
    project: "Double Iron Entry Door",
  },
];

export default function Home() {
  const { t, i18n } = useTranslation();
  const isEs = i18n.language.startsWith("es");
  const [businessPhone, setBusinessPhone] = useState("+1 813 797 2316");

  useEffect(() => {
    fetch(`${BASE}/api/seo/business-profile`)
      .then((response) => (response.ok ? response.json() : null))
      .then((profile) => {
        if (profile?.businessPhone) setBusinessPhone(profile.businessPhone);
      })
      .catch(() => undefined);
  }, []);

  // Fetch hero slides from API, fall back to hardcoded defaults
  const { data: apiSlides } = useQuery<HeroSlide[]>({
    queryKey: ["/api/hero-slides"],
    queryFn: () => fetch(`${BASE}/api/hero-slides`).then(r => r.json()),
    staleTime: 60_000,
  });
  const slides = apiSlides?.length ? apiSlides : FALLBACK_SLIDES;

  const [slideIdx, setSlideIdx] = useState(0);
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    const timer = setInterval(() => {
      setVisible(false);
      setTimeout(() => {
        setSlideIdx(i => (i + 1) % slides.length);
        setVisible(true);
      }, 400);
    }, 5000);
    return () => clearInterval(timer);
  }, [slides.length]);

  const currentSlide = slides[slideIdx] ?? FALLBACK_SLIDES[0];
  const currentSlogan = isEs ? currentSlide.sloganEs : currentSlide.sloganEn;
  const currentImage = currentSlide.imageUrl;

  useSEO({
    title: "Custom Iron Railings, Gates & Doors – Clearwater, FL | All of Florida",
    description:
      "Clearwater-based custom iron fabrication serving all of Florida. Hand-forged railings, security gates, iron entry doors, fences & ornamental metalwork. Licensed & insured. Free estimates – call today.",
    canonical: "https://irontransformation.com/",
  });

  const { data: publicSettings } = useQuery<{ showShopOnHome?: boolean; shopEnabled?: boolean }>({
    queryKey: ["/api/seo/public-settings"],
    queryFn: async () => {
      const response = await fetch(`${BASE}/api/seo/public-settings`);
      if (!response.ok) throw new Error("Failed to load public settings");
      return response.json();
    },
  });
  const { data: homeShopProducts, isLoading: isShopProductsLoading } = useQuery<any[]>({
    queryKey: ["/api/products/home-shop"],
    queryFn: async () => {
      const response = await fetch(`${BASE}/api/products/home-shop`);
      if (!response.ok) throw new Error("Failed to load shop products");
      return response.json();
    },
    enabled: publicSettings?.shopEnabled === true && publicSettings?.showShopOnHome !== false,
  });
  const { data: homeGalleryImages = [], isLoading: isHomeGalleryLoading } = useQuery<HomeGalleryImage[]>({
    queryKey: ["/api/home-gallery"],
    queryFn: async () => {
      const response = await fetch(`${BASE}/api/home-gallery`);
      if (!response.ok) throw new Error("Failed to load home gallery");
      return response.json();
    },
    staleTime: 60_000,
  });
  const { data: publishedTestimonials } = useListTestimonials();
  const { data: portfolioProjects } = useListPortfolio();
  const { data: publicMapSettings } = useGetPublicMapSettings();
  const { data: publishedMapProjects } = useListPublishedMapProjects();
  const displayTestimonials = publishedTestimonials?.length
    ? publishedTestimonials.map((review) => ({
        name: review.customerName,
        location: "Florida",
        rating: review.rating,
        text: review.reviewText,
        project: "Verified customer review",
      }))
    : TESTIMONIALS;

  const portfolioImage = (
    projectSlug: string,
    collectionSlug: string,
    fallback: string,
  ) =>
    portfolioProjects?.find(
      (project) =>
        project.slug === projectSlug &&
        project.collectionSlugs?.includes(collectionSlug) &&
        project.afterImages?.[0],
    )?.afterImages?.[0] ?? fallback;

  const SERVICES = [
    {
      slug: "railings",
      titleKey: "home.svc_railings_title",
      shortKey: "home.svc_railings_short",
      descKey: "home.svc_railings_desc",
      img: portfolioImage("tampa-bay-front-porch-railings", "railings", outdoorRailingImg),
      href: "/railings",
    },
    {
      slug: "stairs",
      titleKey: "home.svc_stairs_title",
      shortKey: "home.svc_stairs_short",
      descKey: "home.svc_stairs_desc",
      img: portfolioImage("tampa-bay-curved-ornamental-staircase", "stairs", project2),
      href: "/stairs",
    },
    {
      slug: "entrances",
      titleKey: "home.svc_entrances_title",
      shortKey: "home.svc_entrances_short",
      descKey: "home.svc_entrances_desc",
      img: portfolioImage("tampa-bay-classic-ornamental-double-entry-doors", "iron-doors", project4),
      href: "/iron-doors",
    },
    {
      slug: "gates",
      titleKey: "home.svc_gates_title",
      shortKey: "home.svc_gates_short",
      descKey: "home.svc_gates_desc",
      img: portfolioImage("tampa-bay-driveway-iron-gates", "gates", project4),
      href: "/gates",
    },
    {
      slug: "fences",
      titleKey: "home.svc_fences_title",
      shortKey: "home.svc_fences_short",
      descKey: "home.svc_fences_desc",
      img: portfolioImage("tampa-bay-garden-safety-railings", "fencing", project3),
      href: "/fencing",
    },
  ];

  const PROCESS = [
    { step: "01", titleKey: "home.process_step1_title", descKey: "home.process_step1_desc" },
    { step: "02", titleKey: "home.process_step2_title", descKey: "home.process_step2_desc" },
    { step: "03", titleKey: "home.process_step3_title", descKey: "home.process_step3_desc" },
    { step: "04", titleKey: "home.process_step4_title", descKey: "home.process_step4_desc" },
  ];

  const DIFF = [
    { icon: Hammer, titleKey: "home.diff_fab_title", descKey: "home.diff_fab_desc" },
    { icon: Ruler, titleKey: "home.diff_prec_title", descKey: "home.diff_prec_desc" },
    { icon: ShieldCheck, titleKey: "home.diff_dur_title", descKey: "home.diff_dur_desc" },
    { icon: CheckCircle2, titleKey: "home.diff_lic_title", descKey: "home.diff_lic_desc" },
  ];

  return (
    <div className="w-full">

      {/* ── Hero ── */}
      <section className="relative min-h-[90vh] flex items-center pt-20 overflow-hidden bg-background">
        <div className="absolute inset-0 pointer-events-none opacity-20 mix-blend-overlay bg-[url('data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSI0MDAiIGhlaWdodD0iNDAwIj48ZmlsdGVyIGlkPSJuIj48ZmVUdXJidWxlbmNlIHR5cGU9ImZyYWN0YWxOb2lzZSIgYmFzZUZyZXF1ZW5jeT0iMC44IiBudW1PY3RhdmVzPSIzIiBzdGl0Y2hUaWxlcz0ic3RpdGNoIi8+PC9maWx0ZXI+PHJlY3Qgd2lkdGg9IjEwMCUiIGhlaWdodD0iMTAwJSIgZmlsdGVyPSJ1cmwoI24pIi8+PC9zdmc+')]" />
        <div className="absolute top-1/4 -right-1/4 w-[800px] h-[800px] bg-primary/20 rounded-full blur-[150px] pointer-events-none" />

        <div className="container mx-auto px-6 md:px-12 relative z-10 grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-3 px-4 py-2 border border-primary/30 bg-primary/5 text-primary uppercase tracking-widest text-xs font-bold mb-6">
              <span className="w-2 h-2 rounded-full bg-primary animate-pulse" />
              {t("home.hero_badge")}
            </div>
            {/* ── Rotating slogan headline ── */}
            <h1
              style={{
                transition: "opacity 0.4s ease, transform 0.4s ease",
                opacity: visible ? 1 : 0,
                transform: visible ? "translateY(0)" : "translateY(10px)",
              }}
              className="text-4xl md:text-5xl lg:text-6xl font-display font-bold leading-[1.05] tracking-tight mb-6 text-foreground"
            >
              {currentSlogan}
            </h1>

            <p className="text-lg md:text-xl text-foreground/90 font-sans font-light mb-3 max-w-xl leading-relaxed">
              {t("home.hero_sub")}
            </p>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs uppercase tracking-widest text-muted-foreground mb-8">
              <span className="flex items-center gap-1.5 text-primary font-bold">
                <MapPin className="w-3.5 h-3.5" />
                {t("home.hero_location")}
              </span>
              <span>{t("home.hero_services")}</span>
            </div>
             <div className="flex flex-col gap-3 sm:flex-row">
               <a
                 href={`tel:${businessPhone.replace(/[^\d+]/g, "")}`}
                 onClick={() => trackEvent("phone_click", { page_source: "home", source: "home_hero" })}
                 className="inline-flex min-h-14 w-full items-center justify-center gap-2 rounded-none border border-primary bg-primary px-8 text-sm font-bold uppercase tracking-widest text-primary-foreground transition-colors hover:bg-primary/90 sm:w-auto"
                 data-testid="link-home-hero-call"
               >
                 <Phone className="w-4 h-4" />
                 <span>{t("home.hero_cta_call")}</span>
               </a>
              <Link href="/portfolio" className="inline-flex">
                 <div className="group flex min-h-14 w-full items-center justify-center rounded-none border border-border px-8 text-sm font-bold uppercase tracking-widest text-foreground transition-colors hover:bg-secondary sm:w-auto">
                  <span className="relative z-10 flex items-center gap-2">{t("home.hero_cta_work")} <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" /></span>
                </div>
              </Link>
            </div>
             <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-muted-foreground">
               <span className="font-display text-lg font-bold tracking-tight text-foreground">{businessPhone}</span>
               <span>{t("home.hero_call_note")}</span>
             </div>
             <p className="sr-only">
               {t("home.hero_cta_note")}
            </p>
            <div className="flex flex-wrap gap-x-6 gap-y-2 mt-8 text-xs text-muted-foreground uppercase tracking-widest">
              <span className="flex items-center gap-1.5"><CheckCircle2 className="w-3.5 h-3.5 text-primary" /> {t("home.hero_trust_licensed")}</span>
              <span className="flex items-center gap-1.5"><CheckCircle2 className="w-3.5 h-3.5 text-primary" /> {t("home.hero_trust_estimate")}</span>
              <span className="flex items-center gap-1.5"><CheckCircle2 className="w-3.5 h-3.5 text-primary" /> {t("home.hero_trust_studio")}</span>
               <a
                 href="https://www.bbb.org/us/fl/clearwater/profile/metal-fabrication/iron-transformation-llc-0653-90377330"
                 target="_blank"
                 rel="noopener noreferrer"
                 className="inline-flex items-center gap-1.5 text-foreground transition-colors hover:text-primary"
                 aria-label={t("home.hero_trust_bbb")}
                 data-testid="link-home-bbb-profile"
               >
                 <ShieldCheck className="w-3.5 h-3.5 text-primary" />
                 {t("home.hero_trust_bbb")}
                 <ArrowUpRight className="h-3 w-3" />
               </a>
            </div>
          </div>

          <div className="relative h-[600px] w-full hidden lg:block">
            <div className="absolute inset-0 bg-secondary/20" />
            <img
              src={currentImage}
              alt="Custom iron fabrication – Iron Transformation, Clearwater FL"
              style={{ transition: "opacity 0.4s ease", opacity: visible ? 1 : 0 }}
              className="absolute inset-0 w-full h-full object-cover grayscale-[30%] contrast-[1.2] brightness-90"
            />
            <div className="absolute -top-4 -left-4 w-16 h-16 border-t-4 border-l-4 border-primary" />
            <div className="absolute -bottom-4 -right-4 w-16 h-16 border-b-4 border-r-4 border-primary" />
             <div className="absolute bottom-6 left-6 right-6 bg-background/90 backdrop-blur-sm border border-border p-4 flex items-center justify-between gap-4">
               <div>
                 <div className="text-primary text-2xl font-display font-bold leading-none">500+</div>
                 <div className="text-[10px] uppercase tracking-widest text-muted-foreground mt-1">{t("home.hero_proof_projects")}</div>
               </div>
               <div className="h-10 w-px bg-border" />
               <div>
                 <div className="text-primary text-2xl font-display font-bold leading-none">4.9★</div>
                 <div className="text-[10px] uppercase tracking-widest text-muted-foreground mt-1">{t("home.hero_proof_rating")}</div>
               </div>
               <div className="hidden sm:block h-10 w-px bg-border" />
               <div className="hidden sm:block text-right">
                 <div className="text-sm font-bold">{t("home.hero_proof_local")}</div>
                 <div className="text-[10px] uppercase tracking-widest text-muted-foreground mt-1">{t("home.hero_proof_since")}</div>
               </div>
             </div>
          </div>
        </div>
      </section>

      {/* ── Philosophy ── */}
      <section className="py-32 bg-card border-b border-border">
        <div className="container mx-auto px-6 md:px-12">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-16">
            <div className="col-span-1">
              <h2 className="text-4xl md:text-5xl font-display font-bold uppercase mb-6 tracking-tight">
                {t("home.diff_title_1")} <br />{t("home.diff_title_2")}<br /><span className="text-primary">{t("home.diff_title_3")}</span>
              </h2>
              <p className="text-muted-foreground text-lg">{t("home.diff_sub")}</p>
            </div>
            <div className="col-span-1 md:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-10">
              {DIFF.map(({ icon: Icon, titleKey, descKey }) => (
                <div key={titleKey} className="space-y-4">
                  <div className="w-12 h-12 bg-secondary flex items-center justify-center text-primary"><Icon className="w-6 h-6" /></div>
                  <h3 className="text-xl font-display font-bold uppercase tracking-wide">{t(titleKey)}</h3>
                  <p className="text-muted-foreground">{t(descKey)}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ── Services ── */}
      <section className="py-32 bg-background" id="services">
        <div className="container mx-auto px-6 md:px-12">
          <div className="mb-16 max-w-2xl">
            <div className="text-primary text-xs font-bold uppercase tracking-widest mb-4">{t("home.svc_label")}</div>
            <h2 className="text-5xl md:text-6xl font-display font-bold uppercase tracking-tighter mb-6">
              {t("home.svc_title_1")}<br /><span className="text-primary">{t("home.svc_title_2")}</span><br />{t("home.svc_title_3")}
            </h2>
            <p className="text-muted-foreground text-lg">{t("home.svc_sub")}</p>
          </div>
          <div className="grid grid-cols-1 gap-8 md:grid-cols-2">
            {SERVICES.map((svc) => (
              <Link
                key={svc.slug}
                href={svc.href}
                className="group flex min-h-[520px] flex-col overflow-hidden border border-border bg-card transition-all duration-500 hover:-translate-y-1 hover:border-primary/60 hover:shadow-[0_20px_60px_rgba(0,0,0,0.12)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-4 focus-visible:ring-offset-background"
              >
                <div className="relative aspect-[16/10] overflow-hidden bg-secondary">
                  <img
                    src={svc.img}
                    alt={t(svc.titleKey)}
                    className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
                  />
                  <div className="absolute inset-x-0 bottom-0 h-1 bg-primary" />
                  <div className="absolute left-5 top-5 bg-primary px-3 py-2 text-[10px] font-bold uppercase tracking-[0.18em] text-primary-foreground">
                    {t(svc.shortKey)}
                  </div>
                </div>
                <div className="flex flex-1 flex-col bg-card p-7 md:p-9">
                  <div className="mb-5 flex items-center gap-3 text-[10px] font-bold uppercase tracking-[0.22em] text-primary">
                    <span className="h-px w-8 bg-primary" />
                    {t("home.svc_label")}
                  </div>
                  <h3 className="mb-4 max-w-xl text-3xl font-display font-bold uppercase leading-[0.95] tracking-tight transition-colors group-hover:text-primary md:text-4xl">
                    {t(svc.titleKey)}
                  </h3>
                  <p className="max-w-xl text-base leading-relaxed text-muted-foreground md:text-lg">
                    {t(svc.descKey)}
                  </p>
                  <div className="mt-auto flex items-center justify-between gap-4 border-t border-border pt-7">
                    <span className="text-xs font-bold uppercase tracking-[0.18em] text-foreground">
                      {t("home.svc_see")}
                    </span>
                    <span className="flex h-11 w-11 items-center justify-center border border-primary text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
                      <ArrowUpRight className="h-5 w-5" />
                    </span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* ── Shop sample ── */}
      {publicSettings?.shopEnabled === true && publicSettings?.showShopOnHome !== false && (isShopProductsLoading || homeShopProducts?.length) ? (
      <section className="py-32 bg-card border-y border-border relative overflow-hidden">
        <div className="container mx-auto px-6 md:px-12 relative z-10">
          <div className="flex flex-col md:flex-row md:items-end justify-between mb-16 gap-6">
            <div>
            <div className="text-primary text-xs font-bold uppercase tracking-widest mb-4">{t("nav.shop")}</div>
            <h2 className="text-5xl font-display font-bold uppercase tracking-tighter">SHOP<br />THE COLLECTION</h2>
            </div>
            <Link href="/shop" className="inline-flex items-center gap-2 text-primary font-bold uppercase tracking-widest text-sm hover:text-white transition-colors group">
              VIEW ALL PRODUCTS <ArrowUpRight className="w-5 h-5 transition-transform group-hover:translate-x-1 group-hover:-translate-y-1" />
            </Link>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {isShopProductsLoading ? (
              [1, 2, 3].map((i) => <div key={i} className="aspect-[4/5] bg-secondary animate-pulse" />)
            ) : homeShopProducts?.slice(0, 3).map((product) => (
                <Link key={product.id} href={productPath(product)} className="group flex flex-col overflow-hidden border border-border bg-card">
                  <div className="relative aspect-[4/5] overflow-hidden bg-secondary">
                    {product.imageUrls?.[0] && (
                      <img src={product.imageUrls[0]} alt={product.name} className="absolute inset-0 w-full h-full object-cover transition-transform duration-700 group-hover:scale-105 grayscale-[20%] group-hover:grayscale-0" />
                    )}
                  </div>
                  <div className="flex flex-1 flex-col bg-card p-6">
                    <div className="text-primary text-xs font-bold uppercase tracking-widest mb-3">{product.category}</div>
                    <h3 className="text-2xl font-display font-bold uppercase leading-tight tracking-tight">{product.name}</h3>
                    <div className="mt-auto flex items-center gap-2 pt-6 text-sm font-bold uppercase tracking-wider text-primary">
                      {t("home.feat_view")} <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
                    </div>
                  </div>
                </Link>
              ))}
          </div>
        </div>
      </section>
      ) : null}

      {/* ── Consultation-first SEO content when shop is paused ── */}
      {publicSettings?.shopEnabled === false ? (
        <>
          <section className="border-y border-border bg-card py-24">
            <div className="container mx-auto px-6 md:px-12">
              <div className="grid grid-cols-1 items-start gap-12 lg:grid-cols-[0.8fr_1.2fr]">
                <div>
                  <div className="mb-4 text-xs font-bold uppercase tracking-widest text-primary">{t("home.shop_paused_label")}</div>
                  <h2 className="text-4xl font-display font-bold uppercase tracking-tighter md:text-6xl">
                    {t("home.shop_paused_title_1")}<br /><span className="text-primary">{t("home.shop_paused_title_2")}</span>
                  </h2>
                  <p className="mt-6 max-w-xl text-lg leading-relaxed text-muted-foreground">{t("home.shop_paused_sub")}</p>
                  <Link href="/quote" className="mt-8 inline-flex items-center gap-2 bg-primary px-7 py-4 text-xs font-bold uppercase tracking-widest text-primary-foreground transition-colors hover:bg-primary/90">
                    {t("home.shop_paused_cta")} <ArrowRight className="h-4 w-4" />
                  </Link>
                </div>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  {[
                    { title: t("home.shop_paused_card1_title"), desc: t("home.shop_paused_card1_desc"), href: "/iron-doors" },
                    { title: t("home.shop_paused_card2_title"), desc: t("home.shop_paused_card2_desc"), href: "/gates" },
                    { title: t("home.shop_paused_card3_title"), desc: t("home.shop_paused_card3_desc"), href: "/railings" },
                    { title: t("home.shop_paused_card4_title"), desc: t("home.shop_paused_card4_desc"), href: "/fencing" },
                  ].map((card) => (
                    <Link key={card.href} href={card.href} className="group border border-border bg-background p-6 transition-colors hover:border-primary">
                      <h3 className="font-display text-2xl font-bold uppercase tracking-tight group-hover:text-primary">{card.title}</h3>
                      <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{card.desc}</p>
                      <span className="mt-5 inline-flex items-center gap-2 text-[10px] font-bold uppercase tracking-widest text-primary">
                        {t("home.shop_paused_explore")} <ArrowUpRight className="h-4 w-4 transition-transform group-hover:translate-x-1 group-hover:-translate-y-1" />
                      </span>
                    </Link>
                  ))}
                </div>
              </div>
            </div>
          </section>
          <section className="bg-background py-20">
            <div className="container mx-auto px-6 md:px-12">
              <div className="mx-auto max-w-4xl border-l-2 border-primary pl-6 md:pl-10">
                <div className="mb-4 text-xs font-bold uppercase tracking-widest text-primary">{t("home.shop_paused_process_label")}</div>
                <h2 className="text-3xl font-display font-bold uppercase tracking-tight md:text-5xl">{t("home.shop_paused_process_title")}</h2>
                <p className="mt-5 text-lg leading-relaxed text-muted-foreground">{t("home.shop_paused_process_sub")}</p>
                <div className="mt-8 flex flex-wrap gap-x-8 gap-y-3 text-xs font-bold uppercase tracking-widest text-foreground">
                  <Link href="/quote" className="text-primary hover:underline">{t("home.shop_paused_process_quote")}</Link>
                  <Link href="/portfolio" className="text-primary hover:underline">{t("home.shop_paused_process_work")}</Link>
                  <Link href="/services/clearwater" className="text-primary hover:underline">{t("home.shop_paused_process_area")}</Link>
                </div>
              </div>
            </div>
          </section>
        </>
      ) : null}

      {/* ── Our Process ── */}
      <section className="py-32 bg-background">
        <div className="container mx-auto px-6 md:px-12">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-16 items-center">
            <div>
              <div className="text-primary text-xs font-bold uppercase tracking-widest mb-4">{t("home.process_label")}</div>
              <h2 className="text-5xl md:text-6xl font-display font-bold uppercase tracking-tighter mb-6">
                {t("home.process_title_1")}<br />{t("home.process_title_2")} <span className="text-primary">{t("home.process_title_3")}</span>
              </h2>
              <p className="text-muted-foreground text-lg mb-10">{t("home.process_sub")}</p>
              <Link href="/quote" className="inline-flex">
                <div className="flex items-center justify-center rounded-none uppercase tracking-widest h-14 px-8 text-sm font-bold bg-primary hover:bg-primary/90 text-primary-foreground group relative overflow-hidden">
                  <span className="relative z-10 flex items-center gap-2">{t("home.process_cta")} <ArrowRight className="w-4 h-4" /></span>
                  <div className="absolute inset-0 bg-white/20 transform -translate-x-full group-hover:translate-x-0 transition-transform duration-300 ease-out z-0" />
                </div>
              </Link>
            </div>
            <div className="space-y-0 divide-y divide-border border border-border">
              {PROCESS.map((step) => (
                <div key={step.step} className="flex gap-6 p-8 hover:bg-card transition-colors group">
                  <div className="text-4xl font-display font-bold text-primary/20 group-hover:text-primary/40 transition-colors leading-none pt-1 tabular-nums w-12 shrink-0">{step.step}</div>
                  <div>
                    <h3 className="text-lg font-display font-bold uppercase tracking-wide mb-2">{t(step.titleKey)}</h3>
                    <p className="text-muted-foreground text-sm leading-relaxed">{t(step.descKey)}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ── Testimonials ── */}
      <section className="py-32 bg-card border-y border-border">
        <div className="container mx-auto px-6 md:px-12">
          <div className="text-center mb-16">
            <div className="text-primary text-xs font-bold uppercase tracking-widest mb-4">{t("home.reviews_label")}</div>
            <h2 className="text-5xl font-display font-bold uppercase tracking-tighter">
              {t("home.reviews_title_1")}<br />{t("home.reviews_title_2")}
            </h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {displayTestimonials.slice(0, 3).map((rev) => (
              <div key={rev.name} className="p-8 border border-border bg-background flex flex-col gap-5">
                <div className="flex gap-1">
                  {[...Array(rev.rating)].map((_, i) => <Star key={i} className="w-4 h-4 fill-primary text-primary" />)}
                </div>
                <blockquote className="text-muted-foreground leading-relaxed flex-1">"{rev.text}"</blockquote>
                <div className="pt-4 border-t border-border">
                  <div className="font-display font-bold uppercase tracking-wide">{rev.name}</div>
                  <div className="text-xs text-muted-foreground uppercase tracking-wider mt-1 flex items-center gap-1.5">
                    <MapPin className="w-3 h-3" /> {rev.location} · {rev.project}
                  </div>
                </div>
              </div>
            ))}
          </div>
          <div className="text-center mt-10">
            <Link href="/portfolio" className="inline-flex items-center gap-2 text-primary font-bold uppercase tracking-widest text-sm hover:text-white transition-colors group">
              {t("home.reviews_see_portfolio")} <ArrowUpRight className="w-5 h-5 transition-transform group-hover:translate-x-1 group-hover:-translate-y-1" />
            </Link>
          </div>
        </div>
      </section>

      {/* ── Service Areas ── */}
      <section className="py-20 bg-background border-b border-border">
        <div className="container mx-auto px-6 md:px-12">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-12 items-center">
            <div>
              <div className="text-primary text-xs font-bold uppercase tracking-widest mb-4">{t("home.areas_label")}</div>
              <h2 className="text-4xl md:text-5xl font-display font-bold uppercase tracking-tighter mb-4">
                {t("home.areas_title_1")}<br /><span className="text-primary">{t("home.areas_title_2")}</span>
              </h2>
              <p className="text-muted-foreground mb-8">{t("home.areas_sub")}</p>
              <div className="flex items-center gap-3 text-sm text-muted-foreground">
                <Phone className="w-4 h-4 text-primary shrink-0" />
                <span>{t("home.areas_call")}</span>
              </div>
              <div className="flex items-center gap-3 text-sm text-muted-foreground mt-2">
                <Clock className="w-4 h-4 text-primary shrink-0" />
                <span>{t("home.areas_hours")}</span>
              </div>
            </div>
            <div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
               {SERVICE_AREAS.map((city) => {
                 const slug = city.toLowerCase().replace(/\./g, "").replace(/\s+/g, "-");
                 return (
                  <Link key={city} href={`/services/${slug}`} className="flex items-center gap-2 px-4 py-3 border border-border bg-card text-sm hover:border-primary hover:text-primary transition-colors">
                    <MapPin className="w-3.5 h-3.5 text-primary shrink-0" />
                    <span className="font-medium">{city}</span>
                  </Link>
                 );
               })}
              </div>
              <p className="text-xs text-muted-foreground mt-4 uppercase tracking-wide">{t("home.areas_note")}</p>
            </div>
          </div>
        </div>
      </section>

      {/* ── Recent Work ── */}
      <section className="py-20 bg-card border-b border-border">
        <div className="container mx-auto px-6 md:px-12">
          <div className="flex flex-col md:flex-row md:items-end justify-between mb-10 gap-4">
            <h2 className="text-4xl font-display font-bold uppercase tracking-tighter">{t("home.recent_title_1")}<br /><span className="text-primary">{t("home.recent_title_2")}</span></h2>
            <Link href="/portfolio" className="inline-flex items-center gap-2 text-primary font-bold uppercase tracking-widest text-sm hover:text-white transition-colors group">
              {t("home.recent_portfolio")} <ArrowUpRight className="w-5 h-5" />
            </Link>
          </div>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {(isHomeGalleryLoading ? [] : homeGalleryImages).map((image, i) => (
              <div key={image.id} className={`relative overflow-hidden border border-border bg-secondary group ${i === 0 ? "row-span-2" : ""}`} style={{ aspectRatio: i === 0 ? "3/4" : "4/3" }}>
                <ImagePreview
                  src={image.imageUrl}
                  alt={image.altText}
                  className="absolute inset-0 z-10 h-full w-full"
                  imageClassName="transition-transform duration-700 group-hover:scale-105 grayscale-[15%] group-hover:grayscale-0"
                />
                <div className="pointer-events-none absolute inset-0 z-20 bg-background/30 opacity-0 transition-opacity group-hover:opacity-100" />
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Final CTA ── */}
      {publicMapSettings?.enabled && publicMapSettings.widgetEnabled && publishedMapProjects?.length ? (
        <section className="py-24 bg-card border-b border-border">
          <div className="container mx-auto px-6 md:px-12">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
              <div>
                <div className="text-primary text-xs font-bold uppercase tracking-widest mb-4">Completed installations</div>
                <h2 className="text-4xl md:text-5xl font-display font-bold uppercase tracking-tighter">
                  Work across <span className="text-primary">Florida</span>
                </h2>
                <p className="text-muted-foreground mt-4 max-w-xl">Explore selected Iron Transformation installations completed across the state.</p>
              </div>
              <Link href="/portfolio" className="inline-flex items-center gap-2 text-primary font-bold uppercase tracking-widest text-sm hover:text-white transition-colors">
                View portfolio <ArrowUpRight className="w-5 h-5" />
              </Link>
            </div>
            <CompletedProjectsMap projects={publishedMapProjects} compact />
          </div>
        </section>
      ) : null}

      <section className="py-32 relative bg-background border-t border-border overflow-hidden">
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-full text-center pointer-events-none opacity-5 mix-blend-overlay">
          <span className="text-[20vw] font-display font-bold uppercase tracking-tighter leading-none whitespace-nowrap">Ironwork</span>
        </div>
        <div className="container mx-auto px-6 md:px-12 relative z-10 flex flex-col items-center text-center max-w-4xl">
          <div className="w-16 h-1 bg-primary mb-10" />
          <h2 className="text-5xl md:text-7xl font-display font-bold uppercase tracking-tighter mb-8 leading-tight">
            {t("home.cta_title_1")} <br />
            <span className="text-muted-foreground">{t("home.cta_title_2")}</span>
          </h2>
          <p className="text-xl text-muted-foreground mb-12 max-w-2xl font-light">{t("home.cta_sub")}</p>
          <Link href="/quote" className="inline-flex mt-4 w-full sm:w-auto">
            <div className="flex items-center justify-center rounded-none uppercase tracking-widest h-16 px-12 text-lg font-bold bg-primary hover:bg-primary/90 text-primary-foreground group relative overflow-hidden w-full">
              <span className="relative z-10 flex items-center gap-3">{t("home.cta_btn")} <ArrowRight className="w-5 h-5 transition-transform group-hover:translate-x-2" /></span>
              <div className="absolute inset-0 bg-white/20 transform -translate-x-full group-hover:translate-x-0 transition-transform duration-300 ease-out z-0" />
            </div>
          </Link>
          <p className="text-sm text-muted-foreground mt-6">{t("home.cta_footnote")}</p>
        </div>
      </section>
    </div>
  );
}
