import { useContext } from "react";
import { Link, useLocation } from "wouter";
import { useTranslation } from "react-i18next";
import {
  ArrowLeft,
  ExternalLink,
  Facebook,
  Instagram,
  Mail,
  MapPin,
  Phone,
  Youtube,
} from "lucide-react";
import { Button } from "@workspace/iron-transformation-design-system/components/ui/button";
import { PublicFooterContext } from "@/components/layout/PublicLayout";
import { PRODUCT_CATALOG_DOWNLOADS } from "@/lib/productCatalogDownload";
import { requestCookiePreferences } from "@/lib/cookieConsent";
import { trackCatalogDownload, trackEvent } from "@/lib/analytics";

interface ShowroomEndSectionProps {
  opacity: number;
  active: boolean;
  onBack: () => void;
}

const legalLinks = [
  { href: "/privacy-policy", key: "footer.privacy" },
  { href: "/terms-and-conditions", key: "footer.terms" },
  { href: "/shipping-delivery", key: "footer.shipping" },
  { href: "/returns-refunds", key: "footer.returns" },
  { href: "/cookie-policy", key: "footer.cookies" },
  { href: "/accessibility", key: "footer.accessibility" },
] as const;

export function ShowroomEndSection({ opacity, active, onBack }: ShowroomEndSectionProps) {
  const footer = useContext(PublicFooterContext);
  const { t, i18n } = useTranslation();
  const [location] = useLocation();
  if (!footer) return null;
  const spanish = i18n.resolvedLanguage?.toLowerCase().startsWith("es") ?? false;

  const navigationLinks = [
    { href: "/", label: t("nav.home") },
    { href: "/about", label: t("nav.about") },
    { href: "/contact", label: t("nav.contact") },
    { href: "/portfolio", label: t("nav.projects") },
    { href: "/services", label: t("nav.serviceAreas") },
    ...(footer.shopEnabled ? [{ href: "/shop", label: t("nav.shop") }] : []),
    { href: "/help", label: t("nav.help") },
    { href: "/quote", label: t("nav.getQuote"), quote: true },
    { href: "/track-order", label: t("trackOrder.trackLink") },
  ];
  const serviceLinks = [
    { href: "/gates", label: t("nav.services_gates") },
    { href: "/fencing", label: t("nav.services_fencing") },
    { href: "/railings", label: t("nav.services_railings") },
    { href: "/iron-doors", label: t("nav.services_doors") },
  ];

  return (
    <section
      className="pointer-events-none absolute inset-x-0 bottom-0 z-40 flex flex-col overflow-hidden bg-background/95 text-foreground backdrop-blur-xl"
      style={{ top: footer.navbarHeight, opacity, pointerEvents: active ? "auto" : "none" }}
      aria-hidden={!active}
      aria-label={t("footer.navigation")}
      data-showroom-end-section
    >
      <div className="mx-auto flex h-full w-full max-w-7xl flex-col overflow-y-auto overscroll-y-auto px-4 pb-24 pt-4 sm:px-8 sm:pb-8 sm:pt-6">
        <header className="mb-6 flex flex-wrap items-center justify-between gap-4 border-b border-border pb-5">
          <div className="flex min-w-0 items-center gap-4">
            <img
              src={footer.logoPath}
              alt={`${footer.siteName} logo`}
              className="h-10 w-auto max-w-36 object-contain"
              decoding="async"
            />
            <div className="min-w-0">
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-primary">
                {t("footer.navigation")}
              </p>
              <h2 className="mt-1 text-xl font-bold leading-tight sm:text-2xl">
                {footer.siteName}
              </h2>
            </div>
          </div>
          <Button
            type="button"
            variant="outline"
            className="min-h-11 gap-2"
            onClick={onBack}
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            {spanish ? "Volver a la última sala" : "Back to the last room"}
          </Button>
          <p className="basis-full max-w-3xl text-sm leading-6 text-muted-foreground">
            {t("footer.tagline")}
          </p>
        </header>

        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-4">
          <section aria-labelledby="showroom-footer-navigation">
            <h3 id="showroom-footer-navigation" className="mb-2 text-sm font-bold uppercase tracking-wider">
              {t("footer.navigation")}
            </h3>
            <ul className="grid grid-cols-2 gap-x-3">
              {navigationLinks.map((item) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    onClick={"quote" in item ? () => trackEvent("quote_started", { page_source: location, placement: "showroom_footer" }) : undefined}
                    className="flex min-h-10 items-center text-sm font-medium text-muted-foreground transition-colors hover:text-primary"
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </section>

          <section aria-labelledby="showroom-footer-services">
            <h3 id="showroom-footer-services" className="mb-2 text-sm font-bold uppercase tracking-wider">
              {spanish ? "Servicios y catálogos" : "Services & catalogs"}
            </h3>
            <ul>
              {serviceLinks.map((item) => (
                <li key={item.href}>
                  <Link href={item.href} className="flex min-h-10 items-center text-sm font-medium text-muted-foreground transition-colors hover:text-primary">
                    {item.label}
                  </Link>
                </li>
              ))}
              {PRODUCT_CATALOG_DOWNLOADS.map((catalog) => (
                <li key={catalog.id}>
                  <a
                    href={catalog.href}
                    download={catalog.downloadName}
                    onClick={() => trackCatalogDownload(catalog.id)}
                    className="flex min-h-10 items-center text-sm font-medium text-muted-foreground transition-colors hover:text-primary"
                  >
                    {t(catalog.footerTranslationKey)}
                  </a>
                </li>
              ))}
            </ul>
          </section>

          <section aria-labelledby="showroom-footer-contact">
            <h3 id="showroom-footer-contact" className="mb-2 text-sm font-bold uppercase tracking-wider">
              {t("footer.contact")}
            </h3>
            <p className="mb-3 text-sm leading-6 text-muted-foreground">
              <MapPin className="mr-2 inline h-4 w-4 text-primary" aria-hidden="true" />
              {footer.profile.businessAddress}
              <span className="block pl-6 text-xs">{footer.serviceAreaText}</span>
            </p>
            <ul className="space-y-1">
              <li>
                <a
                  href={`tel:${footer.profile.businessPhone.replace(/[^\d+]/g, "")}`}
                  onClick={() => trackEvent("phone_click", { page_source: location, placement: "showroom_footer" })}
                  className="flex min-h-10 items-center gap-2 text-sm font-medium text-muted-foreground transition-colors hover:text-primary"
                >
                  <Phone className="h-4 w-4 text-primary" aria-hidden="true" />
                  {footer.profile.businessPhone}
                </a>
              </li>
              <li>
                <a
                  href={`mailto:${footer.profile.email}`}
                  className="flex min-h-10 items-center gap-2 break-all text-sm font-medium text-muted-foreground transition-colors hover:text-primary"
                >
                  <Mail className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                  {footer.profile.email}
                </a>
              </li>
              {footer.publicSeoSettings.googleReviewsUrl
                && footer.publicSeoSettings.googleReviewsRating
                && footer.publicSeoSettings.googleReviewsCount && (
                  <li>
                    <a
                      href={footer.publicSeoSettings.googleReviewsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex min-h-10 items-center text-sm font-semibold text-primary hover:underline"
                    >
                      Google · {footer.publicSeoSettings.googleReviewsRating}/5 · {footer.publicSeoSettings.googleReviewsCount} {t("footer.reviews")}
                      <ExternalLink className="ml-1 h-3.5 w-3.5" aria-hidden="true" />
                    </a>
                  </li>
                )}
              <li>
                <a
                  href="https://www.bbb.org/us/fl/clearwater/profile/metal-fabrication/iron-transformation-llc-0653-90377330"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex min-h-10 items-center gap-2 text-sm font-medium text-muted-foreground transition-colors hover:text-primary"
                >
                  BBB <ExternalLink className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                </a>
              </li>
            </ul>
            <div className="mt-3 flex flex-wrap gap-2" aria-label="Social media">
              {([
                ["facebookUrl", "Facebook", Facebook, "social_facebook_click"],
                ["instagramUrl", "Instagram", Instagram, "social_instagram_click"],
                ["youtubeUrl", "YouTube", Youtube, "social_youtube_click"],
              ] as const).map(([key, label, Icon, eventName]) => {
                const href = footer.socialLinks[key];
                return href ? (
                  <a
                    key={key}
                    href={href}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => trackEvent(eventName)}
                    aria-label={label}
                    className="flex h-10 w-10 items-center justify-center border border-border text-muted-foreground transition-colors hover:border-primary hover:text-primary"
                  >
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </a>
                ) : null;
              })}
            </div>
          </section>

          <section aria-labelledby="showroom-footer-legal">
            <h3 id="showroom-footer-legal" className="mb-2 text-sm font-bold uppercase tracking-wider">
              {t("footer.legal")}
            </h3>
            <ul>
              {legalLinks.map((item) => (
                <li key={item.href}>
                  <Link href={item.href} className="flex min-h-10 items-center text-sm font-medium text-muted-foreground transition-colors hover:text-primary">
                    {t(item.key)}
                  </Link>
                </li>
              ))}
            </ul>
            <Button
              type="button"
              variant="link"
              className="mt-2 h-auto min-h-10 justify-start whitespace-normal p-0 text-left text-sm text-muted-foreground hover:text-primary"
              onClick={requestCookiePreferences}
            >
              {t("footer.cookie_preferences")}
            </Button>
          </section>
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4 text-xs text-muted-foreground">
          <p>© {new Date().getFullYear()} {t("footer.rights")}</p>
          <p className="uppercase tracking-widest">{t("footer.forged")}</p>
          {footer.publicSeoSettings.licenseNumber?.trim() && (
            <p>{t("footer.license")}: <span className="font-semibold text-foreground">{footer.publicSeoSettings.licenseNumber}</span></p>
          )}
        </div>
      </div>
    </section>
  );
}
