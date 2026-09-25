import { useEffect, useState } from "react";
import { ArrowRight, ArrowUpRight, Check, MapPin, Phone, Ruler, ShieldCheck } from "lucide-react";
import { Link } from "wouter";
import { useTranslation } from "react-i18next";
import { SERVICE_AREA_SUMMARY_EN, SERVICE_AREA_SUMMARY_ES } from "@workspace/service-area";
import { trackEvent } from "@/lib/analytics";
import { formatPhoneForDisplay } from "@/lib/formatPhone";
import GateCatalogSection from "@/components/GateCatalogSection";
import type { ServiceBusinessProfile, ServiceProject } from "@/components/ServiceLandingPage";

interface GatesFocusedLandingProps {
  projects: ServiceProject[];
  businessProfile: ServiceBusinessProfile;
  sourceSlug: string;
  onPhoneClick?: (source: string) => void;
}

export default function GatesFocusedLanding({
  projects,
  businessProfile,
  sourceSlug,
  onPhoneClick,
}: GatesFocusedLandingProps) {
  const { i18n } = useTranslation();
  const isSpanish = i18n.language?.startsWith("es");
  const phoneHref = `tel:${businessProfile.businessPhone.replace(/[^\d+]/g, "")}`;
  const displayPhone = formatPhoneForDisplay(businessProfile.businessPhone);
  const [gatePriceRange, setGatePriceRange] = useState<string | null>(null);

  useEffect(() => {
    const base = import.meta.env.BASE_URL?.replace(/\/$/, "") || "";
    fetch(`${base}/api/seo/public-settings`)
      .then((response) => (response.ok ? response.json() : null))
      .then((settings) => {
        const value = isSpanish ? settings?.gatePriceRangeEs : settings?.gatePriceRangeEn;
        if (typeof value === "string" && value.trim()) setGatePriceRange(value.trim());
      })
      .catch(() => undefined);
  }, [isSpanish]);
  const completedProjects = Array.from(
    new Map(
      projects
        .filter((project) => !project.isReference && project.imageUrl)
        .map((project) => [project.imageUrl, project]),
    ).values(),
  ).slice(0, 6);

  const handlePhoneClick = () => {
    trackEvent("phone_click", { page_source: sourceSlug, service: "gates" });
    onPhoneClick?.(sourceSlug);
  };

  return (
    <div
      className="min-h-[100dvh] overflow-hidden pb-16 md:pb-0"
      style={{ background: "#f2eee6", color: "#292a26" }}
      dir={i18n.dir()}
      data-testid="service-page-gates"
    >
      <section className="border-b border-[#d7d0c4] px-6 pb-16 pt-28 sm:px-10 lg:px-16 lg:pb-20 xl:px-20">
        <div className="mx-auto grid max-w-7xl gap-10 xl:grid-cols-[1.15fr_0.85fr] xl:items-end">
          <div>
            <div className="mb-6 flex items-center gap-3 text-[10px] font-bold uppercase tracking-[0.22em] text-[#a27250]">
              <span className="h-px w-9 bg-[#c87c3e]" />
              {isSpanish ? "Portones de aluminio a medida" : "Custom aluminum gates"}
            </div>
            <h1
              className="max-w-4xl text-5xl leading-[0.94] tracking-[-0.06em] sm:text-7xl lg:text-7xl xl:text-8xl"
              style={{ fontFamily: "Georgia, 'Times New Roman', serif" }}
            >
              {isSpanish ? "Elige un diseño." : "Choose a design."}
              <br />
              <span className="text-[#c87c3e]">{isSpanish ? "Hazlo tuyo." : "Make it yours."}</span>
            </h1>
            <p className="mt-7 max-w-2xl text-lg leading-7 text-[#68645d]">
              {isSpanish
                ? `Portones de aluminio medidos para tu propiedad, fabricados a medida e instalados. ${SERVICE_AREA_SUMMARY_ES}`
                : `Aluminum gates measured for your property, made to order, and installed. ${SERVICE_AREA_SUMMARY_EN}`}
            </p>
            {gatePriceRange && (
              <p className="mt-4 max-w-xl border-l-2 border-[#c87c3e] pl-3 text-xs font-semibold leading-5 text-[#68645d]" data-testid="text-gate-price-range">
                {gatePriceRange}
              </p>
            )}
            <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
              <Link
                href="/quote?service=gates&page_source=gates-landing-hero"
                onClick={() => trackEvent("quote_started", { page_source: sourceSlug, service: "gates", placement: "hero" })}
                className="inline-flex min-h-13 items-center justify-center gap-3 bg-[#292a26] px-6 text-[10px] font-bold uppercase tracking-[0.17em] text-[#f2eee6] transition-colors hover:bg-[#c87c3e]"
                data-testid="link-gates-focused-quote"
              >
                {isSpanish ? "Obtén mi cotización gratis" : "Get My Free Quote"} <ArrowRight className="h-4 w-4 text-[#e5a05e]" />
              </Link>
              <a
                href={phoneHref}
                onClick={handlePhoneClick}
                className="inline-flex min-h-13 items-center justify-center gap-2 border-b border-[#c87c3e] px-2 text-[10px] font-bold uppercase tracking-[0.17em] text-[#292a26] hover:text-[#c87c3e]"
                data-testid="link-gates-focused-call"
              >
                <Phone className="h-4 w-4 text-[#c87c3e]" /> {isSpanish ? "Llamar ahora" : "Call now"}
              </a>
              <a href="#completed-gates" className="inline-flex min-h-13 items-center justify-center gap-2 px-2 text-[10px] font-bold uppercase tracking-[0.17em] text-[#68645d] hover:text-[#c87c3e]">
                {isSpanish ? "Ver trabajos terminados" : "See completed work"} <ArrowUpRight className="h-4 w-4" />
              </a>
            </div>
          </div>
          <div className="border-t border-[#d7d0c4] pt-8 xl:border-l xl:border-t-0 xl:pl-10 xl:pt-0">
            <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#a27250]">
              {isSpanish ? "Lo que puedes esperar" : "What to expect"}
            </p>
            <div className="mt-5 space-y-4 text-sm leading-6 text-[#68645d]">
              <p className="flex gap-3"><Check className="mt-1 h-4 w-4 shrink-0 text-[#c87c3e]" />{isSpanish ? "Medidas y apertura revisadas en tu propiedad." : "Measurements and movement reviewed at your property."}</p>
              <p className="flex gap-3"><Check className="mt-1 h-4 w-4 shrink-0 text-[#c87c3e]" />{isSpanish ? "Diseño, fabricación e instalación con un solo equipo." : "Design, fabrication, and installation with one accountable team."}</p>
              <p className="flex gap-3"><Check className="mt-1 h-4 w-4 shrink-0 text-[#c87c3e]" />{isSpanish ? "Aluminio, acabado y automatización definidos antes de fabricar." : "Aluminum, finish, and automation defined before fabrication."}</p>
            </div>
            <div className="mt-8 grid grid-cols-2 gap-3 border-t border-[#d7d0c4] pt-5 text-[9px] font-bold uppercase tracking-[0.15em] text-[#68645d]">
              <span className="flex items-center gap-2"><Ruler className="h-4 w-4 text-[#c87c3e]" />{isSpanish ? "Medido en sitio" : "Measured on site"}</span>
              <span className="flex items-center gap-2"><ShieldCheck className="h-4 w-4 text-[#c87c3e]" />{isSpanish ? "Hecho para Florida" : "Built for Florida"}</span>
            </div>
          </div>
        </div>
      </section>

      <GateCatalogSection />

      <section
        id="completed-gates"
        className="border-t px-6 py-20 sm:px-10 lg:px-20"
        style={{ borderColor: "#d7d0c4", background: "#e8e1d7" }}
        data-testid="section-completed-gates"
      >
        <div className="mx-auto max-w-7xl">
          <div className="flex flex-col justify-between gap-6 border-b border-[#d0c7b9] pb-8 sm:flex-row sm:items-end">
            <div>
              <div className="text-[10px] font-bold uppercase tracking-[0.24em] text-[#a27250]">
                {isSpanish ? "Portones ya instalados" : "Completed gate work"}
              </div>
              <h2 className="mt-4 max-w-3xl text-4xl leading-[0.94] tracking-[-0.06em] sm:text-6xl" style={{ fontFamily: "Georgia, 'Times New Roman', serif" }}>
                {isSpanish ? "Mira trabajos reales del portfolio." : "See real work from the portfolio."}
              </h2>
            </div>
            <Link href="/gates/portfolio" className="inline-flex shrink-0 items-center gap-2 text-[10px] font-bold uppercase tracking-[0.16em] text-[#c87c3e] hover:text-[#a86530]">
              {isSpanish ? "Ver todo el portfolio" : "View full portfolio"} <ArrowUpRight className="h-4 w-4" />
            </Link>
          </div>

          {completedProjects.length > 0 ? (
            <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {completedProjects.map((project) => (
                <Link key={project.id} href={project.href ?? "/gates/portfolio"} className="group block overflow-hidden border border-[#d0c7b9] bg-[#f2eee6]" data-testid={`completed-gate-${project.id}`}>
                  <div className="relative aspect-[4/3] overflow-hidden bg-[#d7d0c4]">
                    <img src={project.imageUrl} alt={project.alt ?? project.title} className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.04]" loading="lazy" decoding="async" />
                    <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#292a26]/80 to-transparent px-4 pb-4 pt-12">
                      <span className="flex items-center gap-2 text-[9px] font-bold uppercase tracking-[0.16em] text-white">
                        {isSpanish ? "Ver proyecto" : "View project"} <ArrowUpRight className="h-3.5 w-3.5 text-[#e5a05e]" />
                      </span>
                    </div>
                  </div>
                  <div className="p-4">
                    <h3 className="text-xl leading-tight" style={{ fontFamily: "Georgia, 'Times New Roman', serif" }}>{project.title}</h3>
                    {project.location && (
                      <p className="mt-2 flex items-center gap-2 text-[9px] font-bold uppercase tracking-[0.14em] text-[#68645d]">
                        <MapPin className="h-3.5 w-3.5 text-[#c87c3e]" /> {project.location}
                      </p>
                    )}
                  </div>
                </Link>
              ))}
            </div>
          ) : (
            <p className="mt-8 border border-dashed border-[#d0c7b9] p-12 text-center text-sm text-[#68645d]">
              {isSpanish ? "Estamos preparando esta galería." : "This gallery is being prepared."}
            </p>
          )}
        </div>
      </section>

      <section className="border-t bg-[#292a26] px-6 py-14 text-[#f2eee6] sm:px-10 lg:px-20">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-7 sm:flex-row sm:items-center">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#e5a05e]">{isSpanish ? "Siguiente paso" : "Next step"}</p>
            <h2 className="mt-3 text-3xl leading-none sm:text-4xl" style={{ fontFamily: "Georgia, 'Times New Roman', serif" }}>
              {isSpanish ? "Hablemos de tu entrada." : "Let's talk about your entrance."}
            </h2>
            <p className="mt-3 text-sm text-[#c8c2b8]">{displayPhone}</p>
          </div>
          <div className="flex flex-col gap-3 sm:flex-row">
            <a href={phoneHref} onClick={handlePhoneClick} className="inline-flex min-h-12 items-center justify-center gap-2 bg-[#c87c3e] px-5 text-[10px] font-bold uppercase tracking-[0.16em] text-[#292a26] hover:bg-[#e5a05e]">
              <Phone className="h-4 w-4" /> {isSpanish ? "Llamar al estudio" : "Call the studio"}
            </a>
            <Link href="/quote?service=gates&page_source=gates-landing-final" className="inline-flex min-h-12 items-center justify-center gap-2 border border-[#686a61] px-5 text-[10px] font-bold uppercase tracking-[0.16em] hover:border-[#e5a05e]">
              {isSpanish ? "Obtén mi cotización gratis" : "Get My Free Quote"} <ArrowRight className="h-4 w-4 text-[#e5a05e]" />
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}