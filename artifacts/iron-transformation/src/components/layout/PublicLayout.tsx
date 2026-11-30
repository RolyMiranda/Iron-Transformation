import { replayContactDrafts } from "@/lib/quoteDraftOutbox";
import { SERVICE_AREA_SUMMARY_EN, SERVICE_AREA_SUMMARY_ES } from "@workspace/service-area";

import { Link, useLocation } from "wouter";
import { Menu, X, ArrowRight, Search, ShoppingCart, Facebook, Instagram, Youtube, ChevronDown, Phone, Clock, MapPin, Mail, ExternalLink } from "lucide-react";
import { createContext, useState, useEffect, useLayoutEffect, useRef } from "react";
import { useCart } from "@/context/CartContext";
import { useTranslation } from "react-i18next";
import { configureGoogleAdsPhoneConversion, configureGoogleAdsTracking, sendVisitorPresence, trackCatalogDownload, trackEvent, trackGoogleAdsPhoneClick } from "@/lib/analytics";
import AISecretary from "@/components/AISecretary";
import SessionReplayRecorder from "@/components/SessionReplayRecorder";
import PageTransition from "@/components/PageTransition";
import { hasAnalyticsConsent, requestCookiePreferences } from "@/lib/cookieConsent";
import { useShopStatus } from "@/hooks/useShopStatus";
import { useGetShowroom } from "@workspace/api-client-react";
import QuoteRecoveryPrompt from "@/components/QuoteRecoveryPrompt";
import { resolveBrandAssetUrl, useBrandSettings } from "@/context/BrandSettingsContext";
import { PRODUCT_CATALOG_DOWNLOADS } from "@/lib/productCatalogDownload";
const BASE = import.meta.env.BASE_URL?.replace(/\/$/, "") || "";

const DAY_ABBR: Record<string, string> = {
  Monday: "Mo", Tuesday: "Tu", Wednesday: "We", Thursday: "Th",
  Friday: "Fr", Saturday: "Sa", Sunday: "Su",
};
export interface BusinessProfile {
  siteName: string;
  siteUrl: string;
  siteDescription: string;
  businessPhone: string;
  businessAddress: string;
  serviceArea: string;
  businessHours: string;
  email: string;
  openingHoursSpecification: Array<Record<string, unknown>>;
}

export interface SocialLinks {
  facebookUrl: string | null;
  instagramUrl: string | null;
  youtubeUrl: string | null;
}

export interface PublicSeoSettings {
  googleSearchConsoleCode?: string | null;
  bingWebmasterCode?: string | null;
  googleAnalyticsId?: string | null;
  googleAdsConversionId?: string | null;
  googleAdsPhoneConversionLabel?: string | null;
  googleAdsLeadConversionLabel?: string | null;
  licenseNumber?: string | null;
  googleReviewsUrl?: string | null;
  googleReviewsRating?: string | null;
  googleReviewsCount?: string | null;
}

export interface PublicFooterContextValue {
  profile: BusinessProfile;
  socialLinks: SocialLinks;
  publicSeoSettings: PublicSeoSettings;
  serviceAreaText: string;
  shopEnabled: boolean;
  siteName: string;
  logoPath: string;
  navbarHeight: number;
}

export const PublicFooterContext = createContext<PublicFooterContextValue | null>(null);

const FALLBACK_PROFILE: BusinessProfile = {
  siteName: "Iron Transformation",
  siteUrl: "https://irontransformation.com",
  siteDescription: "Custom iron fabrication for residential and commercial projects. Tell us what you have in mind and our team will discuss next steps.",
  businessPhone: "+1 813 797 2316",
  businessAddress: "Clearwater, FL",
  serviceArea: "Clearwater, Florida; other project locations reviewed by the studio.",
  businessHours: "Lun–Vie 8AM–5PM · Sáb 9AM–2PM",
  email: "sales@irontransformation.com",
  openingHoursSpecification: [
    { "@type": "OpeningHoursSpecification", dayOfWeek: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"], opens: "08:00", closes: "17:00" },
    { "@type": "OpeningHoursSpecification", dayOfWeek: "Saturday", opens: "09:00", closes: "14:00" },
  ],
};

function LangSwitcher() {
  const { i18n } = useTranslation();
  const lang = i18n.language?.startsWith("es") ? "es" : "en";

  const toggle = () => {
    const next = lang === "en" ? "es" : "en";
    i18n.changeLanguage(next);
  };

  return (
    <button
      onClick={toggle}
      className="flex items-center gap-1 border border-border hover:border-primary/60 px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-widest transition-colors text-foreground/70 hover:text-primary"
      title={lang === "en" ? "Switch to Spanish" : "Cambiar a inglés"}
    >
      <span className={lang === "en" ? "text-primary" : "text-foreground/40"}>EN</span>
      <span className="text-border">|</span>
      <span className={lang === "es" ? "text-primary" : "text-foreground/40"}>ES</span>
    </button>
  );
}

export default function PublicLayout({ children, immersive = false }: { children: React.ReactNode; immersive?: boolean }) {
  useEffect(() => {
    void replayContactDrafts();
    const retry = () => void replayContactDrafts();
    window.addEventListener("online", retry);
    const timer = window.setInterval(retry, 30_000);
    return () => {
      window.removeEventListener("online", retry);
      window.clearInterval(timer);
    };
  }, []);
  const navbarRef = useRef<HTMLElement>(null);
  const [navbarHeight, setNavbarHeight] = useState(92);
  useLayoutEffect(() => {
    if (!immersive || !navbarRef.current) return;
    const element = navbarRef.current;
    const measure = () => setNavbarHeight(element.getBoundingClientRect().height);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [immersive]);
  const brand = useBrandSettings();
  const logoPath = resolveBrandAssetUrl(brand.publicLogoUrl);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [servicesOpen, setServicesOpen] = useState(false);
  const servicesMenuRef = useRef<HTMLDivElement>(null);
  const mobileServicesMenuRef = useRef<HTMLDivElement>(null);
  const [location, setLocation] = useLocation();
  const routePath = location.split("?")[0].replace(/\/+$/, "") || "/";
  const isQuotePage = routePath === "/quote";
  const isShowroomPage = routePath === "/virtual-showroom";
  const isWholesalePage = routePath === "/wholesale";
  const [headerSearch, setHeaderSearch] = useState("");
  const { itemCount } = useCart();
  const { t, i18n } = useTranslation();
  const isSpanish = i18n.language.startsWith("es");
  const serviceAreaText = isSpanish ? SERVICE_AREA_SUMMARY_ES : SERVICE_AREA_SUMMARY_EN;
  const { data: shopSettings } = useShopStatus();
  const shopEnabled = shopSettings?.shopEnabled !== false;
  const showroomEnabled = useGetShowroom().isSuccess;
  const [profile, setProfile] = useState<BusinessProfile>(FALLBACK_PROFILE);
  const [socialLinks, setSocialLinks] = useState<SocialLinks>({
    facebookUrl: null,
    instagramUrl: null,
    youtubeUrl: null,
  });
  const [publicSeoSettings, setPublicSeoSettings] = useState<PublicSeoSettings>({});
  const [analyticsConsent, setAnalyticsConsent] = useState(() => hasAnalyticsConsent());

  useEffect(() => {
    const trackQuoteEntryClick = (event: MouseEvent) => {
      if (!(event.target instanceof Element)) return;
      const anchor = event.target.closest<HTMLAnchorElement>("a[href]");
      if (!anchor) return;
      const targetPath = new URL(anchor.href, window.location.href).pathname.replace(/\/+$/, "");
      if (targetPath.endsWith("/quote")) {
        trackEvent("quote_cta_clicked");
      }
    };
    document.addEventListener("click", trackQuoteEntryClick, true);
    return () => document.removeEventListener("click", trackQuoteEntryClick, true);
  }, []);
  useEffect(() => {
    const trackTelephoneLinkClick = (event: MouseEvent) => {
      if (!(event.target instanceof Element)) return;
      if (event.target.closest<HTMLAnchorElement>('a[href^="tel:" i]')) {
        trackGoogleAdsPhoneClick();
      }
    };
    document.addEventListener("click", trackTelephoneLinkClick, true);
    return () => document.removeEventListener("click", trackTelephoneLinkClick, true);
  }, []);

  useEffect(() => {
    fetch(`${BASE}/api/social/public`)
      .then((response) => (response.ok ? response.json() : null))
      .then((data) => {
        if (data) setSocialLinks(data);
      })
      .catch(() => {
        // Social links are optional; keep the footer clean if unavailable.
      });
  }, []);

  useEffect(() => {
    fetch(`${BASE}/api/seo/public-settings`)
      .then((response) => (response.ok ? response.json() : null))
      .then((data: PublicSeoSettings | null) => {
        if (data) setPublicSeoSettings(data);
      })
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    const handleConsent = () => setAnalyticsConsent(hasAnalyticsConsent());
    window.addEventListener("it-cookie-consent", handleConsent);
    window.addEventListener("it-cookie-preferences", handleConsent);
    return () => {
      window.removeEventListener("it-cookie-consent", handleConsent);
      window.removeEventListener("it-cookie-preferences", handleConsent);
    };
  }, []);

  useEffect(() => {
    const verificationFields = [
      ["google-site-verification", publicSeoSettings.googleSearchConsoleCode],
      ["msvalidate.01", publicSeoSettings.bingWebmasterCode],
    ] as const;

    document.querySelectorAll('meta[data-managed-seo-verification="true"]').forEach((node) => node.remove());
    for (const [name, rawValue] of verificationFields) {
      const value = rawValue?.trim();
      if (!value) continue;
      const content = value.match(/content\s*=\s*["']([^"']+)["']/i)?.[1]?.trim() || value;
      if (!content) continue;
      const meta = document.createElement("meta");
      meta.name = name;
      meta.content = content;
      meta.dataset.managedSeoVerification = "true";
      document.head.appendChild(meta);
    }
  }, [publicSeoSettings.googleSearchConsoleCode, publicSeoSettings.bingWebmasterCode]);

  useEffect(() => {
    configureGoogleAdsTracking({
      conversionId: publicSeoSettings.googleAdsConversionId,
      phoneConversionLabel: publicSeoSettings.googleAdsPhoneConversionLabel,
      leadConversionLabel: publicSeoSettings.googleAdsLeadConversionLabel,
    });

    const analyticsId = publicSeoSettings.googleAnalyticsId?.trim();
    const googleAdsId = publicSeoSettings.googleAdsConversionId?.trim();
    const validAnalyticsId = analyticsId && /^G-[A-Z0-9]+$/i.test(analyticsId);
    const validGoogleAdsId = googleAdsId && /^AW-\d+$/i.test(googleAdsId);

    const analyticsWindow = window as Window & {
      dataLayer?: unknown[];
      gtag?: (...args: unknown[]) => void;
    };
    if (!analyticsWindow.gtag) return;
    if (validAnalyticsId) analyticsWindow.gtag("config", analyticsId);
    // The installation brief's base tag is already configured once in head.
    if (validGoogleAdsId && googleAdsId !== "AW-649651735") analyticsWindow.gtag("config", googleAdsId);
    configureGoogleAdsPhoneConversion({
      conversionId: googleAdsId,
      phoneConversionLabel: publicSeoSettings.googleAdsPhoneConversionLabel,
      phoneNumber: profile.businessPhone,
      consented: analyticsConsent === true,
    });
    const consentState = analyticsConsent === true ? "granted" : "denied";
    analyticsWindow.gtag("consent", "update", {
      ad_storage: consentState,
      analytics_storage: consentState,
      ad_user_data: consentState,
      ad_personalization: consentState,
    });
  }, [
    analyticsConsent,
    location,
    publicSeoSettings.googleAnalyticsId,
    publicSeoSettings.googleAdsConversionId,
    publicSeoSettings.googleAdsPhoneConversionLabel,
    publicSeoSettings.googleAdsLeadConversionLabel,
    profile.businessPhone,
  ]);

  useEffect(() => {
    const fragment = window.location.hash.slice(1);
    let anchor: HTMLElement | null = null;
    if (fragment) {
      try {
        anchor = document.getElementById(decodeURIComponent(fragment));
      } catch {
        anchor = null;
      }
    }
    if (anchor) anchor.scrollIntoView({ behavior: "instant", block: "start" });
    else window.scrollTo({ top: 0, behavior: "instant" });
    if (!location.startsWith("/wholesale/order/")) trackEvent("page_view");
  }, [location]);

  useEffect(() => {
    if (!analyticsConsent || location.startsWith("/wholesale/order/")) return;
    let stopped = false;
    const sendPresence = () => {
      if (!stopped) void sendVisitorPresence(location);
    };

    sendPresence();
    const interval = window.setInterval(sendPresence, 25_000);
    window.addEventListener("pagehide", sendPresence);
    return () => {
      stopped = true;
      window.clearInterval(interval);
      window.removeEventListener("pagehide", sendPresence);
    };
  }, [analyticsConsent, location]);

  useEffect(() => {
    if (!servicesOpen) return;

    const closeOnOutsideClick = (event: MouseEvent) => {
      const target = event.target as Node;
      if (!servicesMenuRef.current?.contains(target) && !mobileServicesMenuRef.current?.contains(target)) {
        setServicesOpen(false);
      }
    };

    document.addEventListener("mousedown", closeOnOutsideClick);
    return () => document.removeEventListener("mousedown", closeOnOutsideClick);
  }, [servicesOpen]);

  useEffect(() => {
    fetch(`${BASE}/api/seo/business-profile`)
      .then((response) => (response.ok ? response.json() : null))
      .then((data) => {
        if (data) setProfile(data);
      })
      .catch(() => {
        // Keep the canonical fallback profile if the API is temporarily unavailable.
      });
  }, []);

  useEffect(() => {
    const schema = {
      "@context": "https://schema.org",
      "@type": "LocalBusiness",
      "@id": `${profile.siteUrl.replace(/\/$/, "")}#local-business`,
      name: profile.siteName,
      description: profile.siteDescription,
      url: profile.siteUrl,
      telephone: profile.businessPhone,
      email: profile.email,
      address: {
        "@type": "PostalAddress",
        addressLocality: profile.businessAddress,
        addressRegion: "FL",
        addressCountry: "US",
      },
      areaServed: serviceAreaText,
      openingHoursSpecification: profile.openingHoursSpecification,
    };
    let script = document.querySelector<HTMLScriptElement>(
      'script[data-business-schema="true"]',
    );
    if (!script) {
      script = document.createElement("script");
      script.type = "application/ld+json";
      script.dataset.businessSchema = "true";
      document.head.appendChild(script);
    }
    script.textContent = JSON.stringify(schema);
  }, [profile, serviceAreaText]);

  const navLinks = [
    { href: "/", label: t("nav.home") },
    { href: "/about", label: t("nav.about") },
    { href: "/contact", label: t("nav.contact") },
    ...(showroomEnabled ? [{ href: "/virtual-showroom", label: "Showroom" }] : []),
    ...(shopEnabled ? [{ href: "/shop", label: t("nav.shop") }] : []),
    { href: "/help", label: t("nav.help") },
  ];
  const workLinks = [
    { href: "/gates", label: t("nav.services_gates") },
    { href: "/portfolio", label: t("nav.projects") },
    { href: "/fencing", label: t("nav.services_fencing") },
    { href: "/railings", label: t("nav.services_railings") },
    { href: "/stairs", label: t("nav.services_stairs") },
    { href: "/iron-doors", label: t("nav.services_doors") },
  ];

  const submitHeaderSearch = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const query = headerSearch.trim();
    setMobileMenuOpen(false);
    setServicesOpen(false);
    setLocation(query ? `/search?q=${encodeURIComponent(query)}` : "/search");
  };

  return (
    <div className={`flex flex-col ${isWholesalePage ? "wholesale-theme bg-wholesale-surface text-wholesale-foreground" : "bg-background text-foreground"} selection:bg-primary selection:text-white ${immersive ? "h-[100dvh] overflow-visible" : `min-h-screen ${isQuotePage ? "" : "pb-[calc(4rem+env(safe-area-inset-bottom))] xl:pb-0"}`}`}>
      <SessionReplayRecorder consented={analyticsConsent} path={location} />
      {/* Navbar */}
      <header
        ref={navbarRef}
        className={`fixed top-0 z-[100] isolate w-full border-b border-border/80 ${isWholesalePage ? "bg-wholesale-surface" : immersive ? "bg-background/78" : "bg-background/95"} py-4 backdrop-blur-md transition-all duration-300`}
      >
        <div className="container mx-auto px-4 sm:px-6 md:px-12 flex items-center justify-between">
          <Link href="/">
            <div className="px-3 py-1.5 cursor-pointer transition-transform hover:scale-105 inline-flex items-center">
              <img src={logoPath} alt={`${brand.siteName} logo`} width={1913} height={896} decoding="async" className="h-10 md:h-12 w-auto object-contain" />
            </div>
          </Link>

          {/* Desktop Nav */}
          <nav className="hidden 2xl:flex shrink-0 items-center gap-3 2xl:gap-4">
            {navLinks.map((link) => (
              <Link key={link.href} href={link.href}
                 className={`whitespace-nowrap text-xs uppercase tracking-widest font-medium transition-colors hover:text-primary ${
                  location === link.href ? "text-primary" : "text-foreground/80"
                }`}>
                {link.label}
              </Link>
            ))}
             <Link
               href="/gates"
               onClick={() => trackEvent("portfolio_view", { service: "gates", placement: "desktop_header" })}
                className={`public-nav-gate inline-flex items-center gap-2 whitespace-nowrap pb-1 text-xs font-bold uppercase tracking-widest transition-colors hover:text-primary ${
                 location === "/gates" || location.startsWith("/gates/") ? "text-primary" : "text-foreground"
               }`}
             >
               <span className="h-1.5 w-1.5 rounded-full bg-primary" aria-hidden="true" />
               {t("nav.gates_focus")}
             </Link>
            <div
              ref={servicesMenuRef}
              className="relative"
            >
              <button
                type="button"
                onClick={() => setServicesOpen((open) => !open)}
                 className={`inline-flex items-center gap-1 whitespace-nowrap text-xs uppercase tracking-widest font-medium transition-colors hover:text-primary ${
                   workLinks.some((link) => location === link.href || location.startsWith(`${link.href}/`)) ? "text-primary" : "text-foreground/80"
                }`}
                aria-expanded={servicesOpen}
                aria-haspopup="menu"
              >
                 {t("nav.services")}
                <ChevronDown className={`h-3.5 w-3.5 transition-transform ${servicesOpen ? "rotate-180" : ""}`} />
              </button>
              {servicesOpen && (
                <div
                  className="absolute left-1/2 top-full z-50 w-56 -translate-x-1/2 border border-border bg-background p-2 shadow-xl"
                  role="menu"
                >
                   {workLinks.map((link) => (
                    <Link
                      key={link.href}
                      href={link.href}
                      onClick={() => setServicesOpen(false)}
                      className={`block px-4 py-3 text-xs font-bold uppercase tracking-[0.14em] transition-colors hover:bg-primary hover:text-primary-foreground ${
                        location === link.href ? "bg-primary/10 text-primary" : "text-foreground"
                      }`}
                      role="menuitem"
                    >
                      {link.label}
                    </Link>
                  ))}
                </div>
              )}
            </div>

            {/* Language switcher */}
            <LangSwitcher />

             <Link
               href="/search"
               className="inline-flex h-10 w-10 items-center justify-center text-foreground/80 transition-colors hover:text-primary"
               aria-label={t("search.open")}
               title={t("search.open")}
             >
               <Search className="h-5 w-5" />
             </Link>

            {/* Cart icon */}
            {shopEnabled && <Link href="/cart" className="relative inline-flex items-center justify-center w-10 h-10 text-foreground/80 hover:text-primary transition-colors">
              <ShoppingCart className="w-5 h-5" />
              {itemCount > 0 && (
                <span className="absolute -top-1 -right-1 w-5 h-5 bg-primary text-primary-foreground text-[10px] font-bold flex items-center justify-center rounded-full">
                  {itemCount > 9 ? "9+" : itemCount}
                </span>
              )}
            </Link>}

            <a
              href={`tel:${profile.businessPhone.replace(/[^\d+]/g, "")}`}
              onClick={() => trackEvent("phone_click", { page_source: location, placement: "desktop_header" })}
               className="inline-flex h-10 items-center gap-2 whitespace-nowrap border border-primary/50 px-3 text-xs font-bold uppercase tracking-widest text-foreground transition-colors hover:border-primary hover:text-primary"
              data-testid="link-header-phone"
            >
              <Phone className="h-3.5 w-3.5 text-primary" />
              <span className="hidden 2xl:inline">{profile.businessPhone}</span>
              <span className="2xl:hidden">{t("footer.call")}</span>
            </a>

             <Link href="/quote" onClick={() => trackEvent("quote_started", { page_source: location, placement: "desktop_header" })} className="inline-flex">
               <div className="flex items-center gap-2 whitespace-nowrap bg-primary hover:bg-primary/90 text-primary-foreground h-10 px-5 rounded-none uppercase tracking-widest text-xs font-bold transition-colors">
                {i18n.language.startsWith("es") ? "Presupuesto gratis" : "Free estimate"} <ArrowRight className="w-3.5 h-3.5" />
              </div>
            </Link>
          </nav>

          {/* Mobile menu button */}
          <div className="flex items-center gap-1 sm:gap-3 2xl:hidden">
            <Link href="/search" className="inline-flex h-10 w-10 items-center justify-center text-foreground/80 hover:text-primary" aria-label={t("search.open")}>
              <Search className="h-5 w-5" />
            </Link>
            <LangSwitcher />
            <Link
              href="/quote"
              onClick={() => trackEvent("quote_started", { page_source: location, placement: "mobile_header" })}
              className="inline-flex min-h-10 items-center justify-center gap-1 bg-primary px-3 text-[9px] font-bold uppercase tracking-wide text-primary-foreground"
            >
              {i18n.language.startsWith("es") ? "Cotizar" : "Estimate"}
            </Link>
            {shopEnabled && <Link href="/cart" className="relative inline-flex items-center justify-center w-10 h-10 text-foreground/80 hover:text-primary transition-colors">
              <ShoppingCart className="w-5 h-5" />
              {itemCount > 0 && (
                <span className="absolute -top-1 -right-1 w-5 h-5 bg-primary text-primary-foreground text-[10px] font-bold flex items-center justify-center rounded-full">
                  {itemCount > 9 ? "9+" : itemCount}
                </span>
              )}
            </Link>}
            <button
              type="button"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="w-10 h-10 flex items-center justify-center text-foreground hover:text-primary transition-colors"
              aria-label={mobileMenuOpen
                ? (isSpanish ? "Cerrar menú" : "Close menu")
                : (isSpanish ? "Abrir menú" : "Open menu")}
              aria-expanded={mobileMenuOpen}
              aria-controls="public-mobile-navigation"
              data-testid="button-mobile-navigation"
            >
              {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>
        </div>

        {/* Mobile menu */}
        <div id="public-mobile-navigation" role="region" aria-label={isSpanish ? "Menú principal" : "Main navigation"} aria-hidden={!mobileMenuOpen} className={`2xl:hidden absolute top-full left-0 right-0 z-[101] touch-pan-y overscroll-contain bg-background border-b border-border transition-all duration-300 ${
          mobileMenuOpen ? "pointer-events-auto max-h-[calc(100dvh-4.5rem)] overflow-y-auto py-8" : "pointer-events-none max-h-0 overflow-hidden"
        }`}>
          <div className="container mx-auto px-6 flex flex-col gap-6 pb-20">
            <form onSubmit={submitHeaderSearch} className="relative" role="search">
              <label htmlFor="mobile-site-search" className="sr-only">{t("search.input_label")}</label>
              <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-primary" />
              <input
                id="mobile-site-search"
                value={headerSearch}
                onChange={(event) => setHeaderSearch(event.target.value)}
                placeholder={t("search.placeholder")}
                className="h-14 w-full border border-border bg-card pl-12 pr-4 text-sm outline-none focus:border-primary focus:ring-1 focus:ring-primary"
              />
            </form>
            {navLinks.map((link) => (
              <Link key={link.href} href={link.href} onClick={() => setMobileMenuOpen(false)}
                className={`text-2xl font-display uppercase tracking-widest transition-colors ${
                  location === link.href ? "text-primary" : "text-foreground"
                }`}>
                {link.label}
              </Link>
            ))}
             <Link
               href="/gates"
               onClick={() => {
                 trackEvent("portfolio_view", { service: "gates", placement: "mobile_menu" });
                 setMobileMenuOpen(false);
               }}
               className={`public-nav-gate inline-flex items-center gap-3 pb-3 text-2xl font-display uppercase tracking-widest ${
                 location === "/gates" || location.startsWith("/gates/") ? "text-primary" : "text-foreground"
               }`}
             >
               <span className="h-2 w-2 rounded-full bg-primary" aria-hidden="true" />
               {t("nav.gates_focus")}
             </Link>
            <div ref={mobileServicesMenuRef} className="border-y border-border/70 py-4">
              <button
                type="button"
                onClick={() => setServicesOpen((open) => !open)}
                className="flex w-full items-center justify-between text-2xl font-display uppercase tracking-widest text-foreground"
                aria-expanded={servicesOpen}
              >
                  {t("nav.services")}
                <ChevronDown className={`h-5 w-5 text-primary transition-transform ${servicesOpen ? "rotate-180" : ""}`} />
              </button>
              {servicesOpen && (
                <div className="mt-4 flex flex-col gap-4 border-l border-primary pl-4">
                   {workLinks.map((link) => (
                    <Link
                      key={link.href}
                      href={link.href}
                      onClick={() => {
                        setMobileMenuOpen(false);
                        setServicesOpen(false);
                      }}
                      className={`text-base font-bold uppercase tracking-[0.14em] transition-colors hover:text-primary ${
                         location === link.href || location.startsWith(`${link.href}/`) ? "text-primary" : "text-foreground/80"
                      }`}
                    >
                      {link.label}
                    </Link>
                  ))}
                </div>
              )}
            </div>
            <a
              href={`tel:${profile.businessPhone.replace(/[^\d+]/g, "")}`}
              onClick={() => {
                trackEvent("phone_click", { page_source: location, placement: "mobile_menu" });
                setMobileMenuOpen(false);
              }}
              className="inline-flex items-center gap-3 border border-primary/50 px-5 py-4 text-lg font-bold uppercase tracking-widest text-primary"
              data-testid="link-mobile-menu-phone"
            >
              <Phone className="h-5 w-5" /> {t("footer.call")}
            </a>
             <Link href="/quote" onClick={() => { trackEvent("quote_started", { page_source: location, placement: "mobile_menu" }); setMobileMenuOpen(false); }} className="inline-flex mt-4">
              <div className="flex items-center justify-center bg-primary text-primary-foreground hover:bg-primary/90 h-12 px-8 rounded-none uppercase tracking-widest text-sm font-bold">
                {t("nav.getQuote")}
              </div>
            </Link>
            <Link href="/contact" onClick={() => setMobileMenuOpen(false)} className="text-base font-bold uppercase tracking-[0.14em] text-foreground/80 hover:text-primary">
              {t("nav.contact")}
            </Link>
          </div>
        </div>
      </header>

      <PublicFooterContext.Provider value={{
        profile,
        socialLinks,
        publicSeoSettings,
        serviceAreaText,
        shopEnabled,
        siteName: brand.siteName,
        logoPath,
        navbarHeight,
      }}>
        <main className={`flex-grow flex flex-col ${immersive ? "min-h-0" : "public-layout-main"}`} style={immersive ? { paddingTop: navbarHeight } : undefined}>
          {immersive ? children : <PageTransition>{children}</PageTransition>}
        </main>
      </PublicFooterContext.Provider>

      {!immersive && <>
      {/* Footer */}
      <footer className={`${isWholesalePage ? "bg-wholesale-surface" : "bg-card"} border-t border-border pt-12 pb-6`}>
        <div className="container mx-auto px-6 md:px-12">
          <div className="grid grid-cols-1 gap-8 mb-8 md:grid-cols-4 md:gap-8">
            <div className="col-span-1 md:col-span-2">
              <div className="inline-flex px-2 py-1 mb-3">
                <img src={logoPath} alt={`${brand.siteName} logo`} width={1913} height={896} decoding="async" className="h-10 w-auto object-contain" />
              </div>
              <p className="max-w-sm text-sm leading-6 text-muted-foreground font-sans">{t("footer.tagline")}</p>
              <p className="mt-3 border-l-2 border-primary pl-3 text-[10px] uppercase tracking-widest text-muted-foreground">
                {t("footer.awards")}
              </p>
               <div className="mt-4 flex flex-wrap items-center gap-4">
                 <a
                   href={`tel:${profile.businessPhone.replace(/[^\d+]/g, "")}`}
                   onClick={() => trackEvent("phone_click", { page_source: location, placement: "footer" })}
                   className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-muted-foreground transition-colors hover:text-primary"
                   data-testid="link-footer-call"
                 >
                   <Phone className="h-4 w-4 text-primary" />
                   {t("footer.call")}
                 </a>
                 <span className="hidden">
                   <a href="https://wa.me/18137972316" target="_blank" rel="noopener noreferrer" onClick={() => trackEvent("whatsapp_click")}
                   className="hidden text-xs uppercase tracking-widest font-bold text-muted-foreground hover:text-primary transition-colors flex items-center gap-2">
                  <svg className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.890-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
                  </svg>
                  {t("footer.whatsapp")}
                 </a>
                 </span>
              </div>
              <a
                href="https://www.bbb.org/us/fl/clearwater/profile/metal-fabrication/iron-transformation-llc-0653-90377330"
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`${t("footer.bbb_accreditation")} — ${t("footer.bbb_profile")}`}
                className="mt-4 inline-flex w-fit items-center gap-3 border border-border bg-secondary px-3 py-2 text-secondary-foreground transition-colors hover:border-primary"
                data-testid="link-footer-bbb-accreditation"
              >
                <span className="flex h-9 w-9 shrink-0 items-center justify-center border border-primary/50 text-sm font-bold tracking-wider text-primary">
                  BBB
                </span>
                <span className="text-left">
                  <span className="block text-xs font-bold uppercase tracking-wider">
                    {t("footer.bbb_accreditation")}
                  </span>
                  <span className="mt-1 block text-xs text-muted-foreground">
                    {t("footer.bbb_profile")}
                  </span>
                </span>
                <ExternalLink className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
              </a>
              {(socialLinks.facebookUrl || socialLinks.instagramUrl || socialLinks.youtubeUrl) && (
                <div className="flex items-center gap-3 mt-5" aria-label="Social media">
                  {([
                    ["facebookUrl", "Facebook", Facebook],
                    ["instagramUrl", "Instagram", Instagram],
                    ["youtubeUrl", "YouTube", Youtube],
                  ] as const).map(([key, label, Icon]) => {
                    const href = socialLinks[key];
                    return href ? (
                      <a
                        key={key}
                        href={href}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => trackEvent(
                          key === "facebookUrl"
                            ? "social_facebook_click"
                            : key === "instagramUrl"
                              ? "social_instagram_click"
                              : "social_youtube_click",
                        )}
                        className="w-9 h-9 border border-border flex items-center justify-center text-muted-foreground hover:text-primary hover:border-primary transition-colors"
                        aria-label={label}
                        title={label}
                      >
                        <Icon className="w-4 h-4" />
                      </a>
                    ) : null;
                  })}
                </div>
              )}
            </div>
            <div>
              <h4 className="font-display text-sm mb-3 uppercase tracking-wider">{t("footer.navigation")}</h4>
              <ul className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm text-muted-foreground">
                <li><Link href="/" className="hover:text-primary transition-colors">{t("nav.home")}</Link></li>
                <li><Link href="/about" className="hover:text-primary transition-colors">{t("nav.about")}</Link></li>
                <li><Link href="/contact" className="hover:text-primary transition-colors">{t("nav.contact")}</Link></li>
                 <li><Link href="/gates" className="font-bold text-foreground hover:text-primary transition-colors">{t("nav.services_gates")}</Link></li>
                 <li><Link href="/portfolio" className="hover:text-primary transition-colors">{t("nav.projects")}</Link></li>
                <li><Link href="/services" className="hover:text-primary transition-colors">{t("nav.serviceAreas")}</Link></li>
                {shopEnabled && <li><Link href="/shop" className="hover:text-primary transition-colors">{t("nav.shop")}</Link></li>}
                <li><Link href="/wholesale" className="hover:text-primary transition-colors" data-testid="link-footer-wholesale">{i18n.language?.startsWith("es") ? "Ornamentos al por mayor" : "Wholesale ornaments"}</Link></li>
                  {PRODUCT_CATALOG_DOWNLOADS.map((catalog) => (
                    <li key={catalog.id}>
                      <a
                        href={catalog.href}
                        download={catalog.downloadName}
                        onClick={() => trackCatalogDownload(catalog.id)}
                        className="hover:text-primary transition-colors"
                      >
                        {t(catalog.footerTranslationKey)}
                      </a>
                    </li>
                  ))}
                <li><Link href="/fencing" className="hover:text-primary transition-colors">{t("nav.services_fencing")}</Link></li>
                <li><Link href="/railings" className="hover:text-primary transition-colors">{t("nav.services_railings")}</Link></li>
                <li><Link href="/iron-doors" className="hover:text-primary transition-colors">{t("nav.services_doors")}</Link></li>
                <li><Link href="/help" className="hover:text-primary transition-colors">{t("nav.help")}</Link></li>
                <li><Link href="/quote" onClick={() => trackEvent("quote_started", { page_source: location, placement: "footer" })} className="hover:text-primary transition-colors">{t("nav.getQuote")}</Link></li>
                 <li><Link href="/track-order" className="hover:text-primary transition-colors">{t("trackOrder.trackLink")}</Link></li>
              </ul>
            </div>
            <div>
              <h4 className="font-display text-sm mb-3 uppercase tracking-wider">{t("footer.contact")}</h4>
              <address
                itemScope
                itemType="https://schema.org/LocalBusiness"
                className="not-italic"
              >
                <meta itemProp="name" content={profile.siteName} />
                <ul className="space-y-2 text-sm leading-6 text-muted-foreground">
                  <li className="flex items-start gap-2" itemProp="address" itemScope itemType="https://schema.org/PostalAddress">
                    <MapPin className="w-3.5 h-3.5 mt-0.5 shrink-0 text-primary/60" aria-hidden="true" />
                    <span>
                      <span itemProp="addressLocality">{profile.businessAddress}</span>
                      <span className="block text-xs text-muted-foreground/70" itemProp="areaServed">
                        {serviceAreaText}
                      </span>
                    </span>
                  </li>
                  <li className="flex items-center gap-2">
                    <Phone className="w-3.5 h-3.5 shrink-0 text-primary/60" aria-hidden="true" />
                    <a
                      href={`tel:${profile.businessPhone.replace(/[^\d+]/g, "")}`}
                      onClick={() => trackEvent("phone_click", { page_source: location, placement: "footer_contact" })}
                      className="hover:text-primary transition-colors"
                      itemProp="telephone"
                    >
                      {profile.businessPhone}
                    </a>
                  </li>
                  <li className="flex items-center gap-2">
                    <Mail className="w-3.5 h-3.5 shrink-0 text-primary/60" aria-hidden="true" />
                    <a href={`mailto:${profile.email}`} className="text-primary hover:underline" itemProp="email">
                      {profile.email}
                    </a>
                  </li>
                  <li className="flex items-center gap-2 pt-1 border-t border-border/40">
                    <Clock className="w-3.5 h-3.5 shrink-0 text-primary/60" aria-hidden="true" />
                    <span className="text-xs font-medium">
                      {/* Machine-readable schema.org openingHours derived from the loaded profile */}
                      {profile.openingHoursSpecification.map((spec, i) => (
                        <meta key={i} itemProp="openingHours" content={toOpeningHoursMeta(spec)} />
                      ))}
                      {profile.businessHours}
                      <span className="mt-1 block text-[11px] font-normal text-muted-foreground/80">
                        {t("home.areas_visit_hours")}
                      </span>
                    </span>
                  </li>
                </ul>
              </address>
              {publicSeoSettings.licenseNumber?.trim() && (
                <p className="mt-3 text-xs text-muted-foreground">
                  {t("footer.license")}: <span className="font-semibold text-foreground">{publicSeoSettings.licenseNumber}</span>
                </p>
              )}
              {publicSeoSettings.googleReviewsUrl && publicSeoSettings.googleReviewsRating && publicSeoSettings.googleReviewsCount && (
                <a
                  href={publicSeoSettings.googleReviewsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-3 inline-flex text-xs font-bold uppercase tracking-widest text-primary hover:underline"
                >
                  Google · {publicSeoSettings.googleReviewsRating}/5 · {publicSeoSettings.googleReviewsCount} {t("footer.reviews")}
                </a>
              )}
            </div>
          </div>
           <div className="border-t border-border pt-5">
             <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-[11px] uppercase tracking-widest text-muted-foreground">
               <span className="font-bold text-foreground/70">{t("footer.legal")}</span>
               <Link href="/privacy-policy" className="hover:text-primary transition-colors">{t("footer.privacy")}</Link>
               <Link href="/terms-and-conditions" className="hover:text-primary transition-colors">{t("footer.terms")}</Link>
               <Link href="/shipping-delivery" className="hover:text-primary transition-colors">{t("footer.shipping")}</Link>
               <Link href="/returns-refunds" className="hover:text-primary transition-colors">{t("footer.returns")}</Link>
               <Link href="/cookie-policy" className="hover:text-primary transition-colors">{t("footer.cookies")}</Link>
               <Link href="/accessibility" className="hover:text-primary transition-colors">{t("footer.accessibility")}</Link>
             </div>
             <div className="mt-4 flex flex-col gap-3 text-xs text-muted-foreground md:flex-row md:items-center md:justify-between">
             <p>&copy; {new Date().getFullYear()} {t("footer.rights")}</p>
              <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
                <p className="uppercase tracking-widest">{t("footer.forged")}</p>
               <button
                 type="button"
                 onClick={requestCookiePreferences}
                  className="uppercase tracking-widest text-muted-foreground underline decoration-primary/50 underline-offset-4 transition-colors hover:text-primary"
               >
                 {t("footer.cookie_preferences")}
               </button>
             </div>
             </div>
          </div>
        </div>
      </footer>

        {/* Mobile conversion bar — shared across public pages. */}
         {!isQuotePage && !isShowroomPage && (
        <div
          className="fixed bottom-0 left-0 right-0 z-50 grid min-h-16 grid-cols-2 border-t border-[#3a3b36] bg-[#292a26] pb-[env(safe-area-inset-bottom)] text-[#f2eee6] shadow-2xl xl:hidden"
          data-testid="mobile-conversion-bar"
        >
          <a
            href={`tel:${profile.businessPhone.replace(/[^\d+]/g, "")}`}
            onClick={() => trackEvent("phone_click", { page_source: location, placement: "mobile_fixed_bar" })}
            className="flex flex-col items-center justify-center gap-1 border-r border-[#3a3b36] px-2 py-3 text-[9px] font-bold uppercase tracking-[0.12em]"
          >
            <Phone className="h-4 w-4 text-[#e5a05e]" />
            {t("footer.call")}
          </a>
          <Link
            href="/quote"
            onClick={() => trackEvent("quote_started", { page_source: location, placement: "mobile_fixed_bar" })}
            className="flex flex-col items-center justify-center gap-1 bg-primary px-2 py-3 text-[9px] font-bold uppercase tracking-[0.12em] text-primary-foreground"
          >
            <ArrowRight className="h-4 w-4" />
            {t("nav.getQuote")}
          </Link>
        </div>
        )}

       {/* Legacy WhatsApp markup is intentionally hidden while manual contact remains available. */}
      <a
        href="https://wa.me/18137972316"
        target="_blank"
        rel="noopener noreferrer"
        onClick={() => trackEvent("whatsapp_click")}
         className="hidden"
        title="Chat on WhatsApp"
      >
        <svg className="w-7 h-7" viewBox="0 0 24 24" fill="currentColor">
          <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.890-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
        </svg>
        <span className="absolute inset-0 rounded-none animate-ping bg-[#25D366] opacity-30"></span>
      </a>

       <QuoteRecoveryPrompt />
      </>}
      {(!immersive || isShowroomPage) && <AISecretary />}
    </div>
  );
}

function toOpeningHoursMeta(spec: Record<string, unknown>): string {
  const rawDays = spec.dayOfWeek;
  const days = Array.isArray(rawDays)
    ? (rawDays as string[]).map((d) => DAY_ABBR[d] ?? d)
    : [DAY_ABBR[rawDays as string] ?? (rawDays as string)];
  return `${days.join(" ")} ${spec.opens}-${spec.closes}`;
}
