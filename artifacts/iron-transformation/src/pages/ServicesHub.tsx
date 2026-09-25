import { ArrowUpRight, Phone, Ruler, ShieldCheck, Sparkles } from "lucide-react";
import { Link } from "wouter";
import { useTranslation } from "react-i18next";
import { useSEO } from "@/hooks/useSEO";
import { trackEvent } from "@/lib/analytics";
import { SERVICE_AREA_SUMMARY_EN, SERVICE_AREA_SUMMARY_ES } from "@workspace/service-area";

const serviceCards = [
  {
    href: "/gates",
    featured: true,
    label: "Custom iron gates",
    labelEs: "Portones de hierro a medida",
    copy: "Driveway, pedestrian, and garden gates that balance security, access, and the architecture of the entrance.",
    copyEs: "Portones vehiculares, peatonales y de jardín que equilibran seguridad, acceso y la arquitectura de la entrada.",
  },
  {
    href: "/fencing",
    label: "Custom iron fencing",
    labelEs: "Cercas de hierro a medida",
    copy: "Perimeter systems that give a property a clean architectural edge without turning the boundary into a barrier.",
    copyEs: "Sistemas perimetrales que dan un borde arquitectónico limpio sin convertir el límite en una barrera.",
  },
  {
    href: "/railings",
    label: "Custom iron railings",
    labelEs: "Barandas de hierro a medida",
    copy: "Hand-finished railings for stairs, balconies, porches, and terraces—built for the way people move through the home.",
    copyEs: "Barandas para escaleras, balcones, porches y terrazas, hechas para la forma en que se vive la casa.",
  },
  {
    href: "/stairs",
    label: "Custom stair railings & ironwork",
    labelEs: "Barandas y hierro para escaleras",
    copy: "Measured stair railings and architectural ironwork that make every ascent feel safer, stronger, and more intentional.",
    copyEs: "Barandas y hierro arquitectónico medidos para que cada ascenso se sienta más seguro, sólido y pensado.",
  },
  {
    href: "/iron-doors",
    label: "Custom iron entry doors",
    labelEs: "Puertas de entrada de hierro",
    copy: "Statement entry doors designed around the opening, with the right proportion, glass, hardware, and finish.",
    copyEs: "Puertas protagonistas diseñadas para tu abertura, con la proporción, vidrio, herrajes y acabado correctos.",
  },
];

const regionalLandingCards = [
  {
    href: "/services/custom-iron-gates-clearwater-belleair",
    label: "Custom iron gates · Clearwater & Belleair",
    labelEs: "Portones de hierro · Clearwater y Belleair",
    copy: "Driveway, pedestrian, and garden entrances measured around the home.",
    copyEs: "Entradas vehiculares, peatonales y de jardín medidas alrededor de la casa.",
  },
  {
    href: "/services/coastal-iron-gates-clearwater-beach-sand-key",
    label: "Coastal iron gates · Clearwater Beach & Sand Key",
    labelEs: "Portones costeros · Clearwater Beach y Sand Key",
    copy: "Gate systems that account for coastal exposure, movement, hardware, and care.",
    copyEs: "Sistemas que consideran exposición costera, movimiento, herrajes y mantenimiento.",
  },
  {
    href: "/services/custom-gates-palm-harbor-dunedin-safety-harbor",
    label: "Custom gates · Palm Harbor, Dunedin & Safety Harbor",
    labelEs: "Portones a medida · Palm Harbor, Dunedin y Safety Harbor",
    copy: "A complete entrance designed for the street view, driveway, landscape, and daily arrival.",
    copyEs: "Una entrada completa diseñada para la fachada, el driveway, el jardín y la llegada diaria.",
  },
  {
    href: "/services/iron-railings-coastal-pinellas",
    label: "Iron railings · Coastal Pinellas",
    labelEs: "Barandas de hierro · Pinellas costero",
    copy: "Measured railings for porches, stairs, balconies, terraces, and interior runs.",
    copyEs: "Barandas medidas para porches, escaleras, balcones, terrazas y recorridos interiores.",
  },
];

export default function ServicesHub() {
  const { i18n } = useTranslation();
  const isSpanish = i18n.language?.startsWith("es");

  useSEO({
    title: isSpanish ? "Herrería a medida en Florida" : "Custom Ironwork Services in Florida",
    description: isSpanish
      ? `Portones, cercas, barandas, escaleras y puertas de hierro a medida. ${SERVICE_AREA_SUMMARY_ES}`
      : `Custom iron gates, fencing, railings, staircases, and entry doors designed, fabricated, and installed. ${SERVICE_AREA_SUMMARY_EN}`,
    seoSlug: "services",
  });

  const copy = isSpanish
    ? {
        eyebrow: "Iron Transformation · Florida",
        title: "Portones de hierro,",
        accent: "la firma del estudio.",
        intro: "Diseñamos, fabricamos e instalamos portones vehiculares, peatonales y de jardín que convierten la llegada en arquitectura. También construimos cercas, barandas, escaleras y puertas para completar la propiedad.",
        services: "Servicios de herrería",
        cities: "Páginas regionales",
         cityIntro: `Cuatro páginas agrupadas reúnen las zonas y los tipos de trabajo con una escala útil para comparar el enfoque, el proceso y la prueba disponible. ${SERVICE_AREA_SUMMARY_ES}`,
        call: "Hablar con el estudio",
        quote: "Solicitar cotización",
        process: "La entrada primero. El resto, cuando hace falta.",
      }
    : {
        eyebrow: "Iron Transformation · Florida",
        title: "Custom iron gates,",
        accent: "the studio specialty.",
        intro: "We design, fabricate, and install driveway, pedestrian, and garden gates that turn arrival into architecture. Fencing, railings, staircases, and entry doors remain available when the property calls for the full picture.",
        services: "Ironwork services",
        cities: "Regional pages",
         cityIntro: `Four focused pages group the service areas and work types into a useful starting point for comparing the approach, process, and available proof. ${SERVICE_AREA_SUMMARY_EN}`,
        call: "Talk to the studio",
        quote: "Request a quote",
        process: "Start with the entrance. Add only what belongs.",
      };

  return (
    <main style={{ background: "#f2eee6", color: "#292a26" }}>
       <section className="relative overflow-hidden border-b px-6 py-20 md:px-12 lg:px-20 lg:py-28">
        <div className="pointer-events-none absolute right-8 top-8 font-serif text-[clamp(120px,18vw,280px)] italic leading-none text-[#e8e1d7]" aria-hidden="true">
          00
        </div>
        <div className="relative mx-auto grid max-w-7xl items-end gap-10 lg:grid-cols-[1.1fr_.9fr] lg:gap-16">
          <div>
            <p className="mb-8 text-[10px] font-bold uppercase tracking-[0.24em] text-[#68645d]">{copy.eyebrow}</p>
            <div className="mb-6 inline-flex items-center gap-2 border border-[#c87c3e]/50 bg-[#e8e1d7] px-3 py-2 text-[9px] font-bold uppercase tracking-[0.18em] text-[#8d5d3c]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#c87c3e]" />
              {isSpanish ? "Especialidad principal" : "Primary specialty"}
            </div>
            <h1 className="max-w-5xl font-serif text-[clamp(56px,9vw,132px)] uppercase leading-[0.86] tracking-[-0.065em]">
              {copy.title}
              <br />
              <span className="text-[#c87c3e]">{copy.accent}</span>
            </h1>
            <div className="my-8 h-px max-w-3xl bg-[#292a26]" />
            <p className="max-w-2xl text-lg leading-relaxed text-[#68645d]">{copy.intro}</p>
            <div className="mt-10 flex flex-col gap-3 sm:flex-row">
              <Link href="/gates" className="inline-flex min-h-[52px] items-center justify-center gap-3 bg-[#292a26] px-7 text-[11px] font-bold uppercase tracking-[0.18em] text-[#f2eee6] transition-colors hover:bg-[#41423c]">
                {isSpanish ? "Explorar portones" : "Explore gates"} <ArrowUpRight className="h-4 w-4 text-[#e5a05e]" />
              </Link>
              <Link href="/quote" className="inline-flex min-h-[52px] items-center justify-center gap-3 border border-[#292a26] px-7 text-[11px] font-bold uppercase tracking-[0.18em] transition-colors hover:border-[#c87c3e] hover:text-[#c87c3e]">
                {copy.quote} <ArrowUpRight className="h-4 w-4" />
              </Link>
              <a href="tel:+18137972316" onClick={() => trackEvent("phone_click", { page_source: "services", placement: "hero" })} className="inline-flex min-h-[52px] items-center justify-center gap-3 px-4 text-[11px] font-bold uppercase tracking-[0.18em] text-[#68645d] transition-colors hover:text-[#c87c3e]">
                <Phone className="h-4 w-4" /> {copy.call}
              </a>
            </div>
          </div>
          <Link href="/gates" className="group relative block aspect-[4/5] max-h-[560px] overflow-hidden bg-[#292a26]" aria-label={isSpanish ? "Ver portones de hierro a medida" : "View custom iron gates"}>
            <img src="/images/gate-entrance-01.jpg" alt={isSpanish ? "Portón de hierro personalizado en una entrada de Florida" : "Custom iron gate at a Florida entrance"} className="image-lift h-full w-full object-cover opacity-90" width="900" height="1125" fetchPriority="high" />
            <div className="absolute inset-0 bg-gradient-to-t from-[#292a26]/90 via-transparent to-[#292a26]/10" />
            <div className="absolute bottom-6 left-6 right-6 text-[#f2eee6]">
              <div className="text-[9px] font-bold uppercase tracking-[0.2em] text-[#e5a05e]">{isSpanish ? "Portón insignia" : "Signature gatework"}</div>
              <div className="mt-2 font-serif text-3xl leading-none">{isSpanish ? "La primera impresión, hecha a mano." : "The first impression, made by hand."}</div>
            </div>
          </Link>
        </div>
      </section>

      <section className="border-b px-6 py-20 md:px-12 lg:px-20 lg:py-28">
        <div className="mx-auto max-w-7xl">
          <div className="mb-12 flex items-end justify-between gap-8">
            <div>
              <p className="mb-4 text-[10px] font-bold uppercase tracking-[0.24em] text-[#68645d]">01 / {copy.services}</p>
              <h2 className="max-w-2xl font-serif text-4xl leading-tight md:text-6xl">{copy.process}</h2>
            </div>
            <Sparkles className="hidden h-10 w-10 text-[#c87c3e] md:block" aria-hidden="true" />
          </div>
          <div className="grid gap-px border border-[#d7d0c4] bg-[#d7d0c4] md:grid-cols-2 lg:grid-cols-3">
            {serviceCards.map((service, index) => (
              <Link key={service.href} href={service.href} className={`group flex flex-col justify-between p-7 transition-colors md:p-9 ${service.featured ? "gate-signature min-h-[390px] bg-[#292a26] text-[#f2eee6] md:col-span-2 lg:col-span-2" : "min-h-[250px] bg-[#f2eee6] hover:bg-[#eee8dd]"}`}>
                <div>
                  <div className="mb-8 text-[10px] font-bold tracking-[0.2em] text-[#c87c3e]">0{index + 1}{service.featured ? ` / ${isSpanish ? "Firma del estudio" : "Studio signature"}` : ""}</div>
                  <h3 className="font-serif text-3xl leading-tight group-hover:text-[#c87c3e] md:text-4xl">{isSpanish ? service.labelEs : service.label}</h3>
                  <p className={`mt-4 max-w-xl text-sm leading-relaxed ${service.featured ? "text-[#d7d0c4]" : "text-[#68645d]"}`}>{isSpanish ? service.copyEs : service.copy}</p>
                </div>
                <span className={`mt-8 inline-flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.18em] group-hover:text-[#c87c3e] ${service.featured ? "text-[#e5a05e]" : "text-[#68645d]"}`}>
                  {isSpanish ? "Ver servicio" : "Explore service"} <ArrowUpRight className="h-3.5 w-3.5" />
                </span>
              </Link>
            ))}
            <div className="flex min-h-[250px] flex-col justify-between bg-[#292a26] p-7 text-[#f2eee6] md:p-9">
              <div>
                <ShieldCheck className="mb-8 h-7 w-7 text-[#c87c3e]" aria-hidden="true" />
                <h3 className="font-serif text-3xl leading-tight">{isSpanish ? "Diseñado para Florida" : "Designed for Florida"}</h3>
                <p className="mt-4 text-sm leading-relaxed text-[#d7d0c4]">{isSpanish ? "Materiales, acabados y detalles de instalación elegidos para el sol, la lluvia y el aire costero." : "Materials, finishes, and installation details selected for sun, rain, and coastal air."}</p>
              </div>
              <span className="mt-8 inline-flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.18em] text-[#c87c3e]"><Ruler className="h-3.5 w-3.5" /> {isSpanish ? "A medida" : "Made to measure"}</span>
            </div>
          </div>
        </div>
      </section>

      <section className="px-6 py-20 md:px-12 lg:px-20 lg:py-28">
        <div className="mx-auto max-w-7xl">
          <div className="mb-12 max-w-2xl">
            <p className="mb-4 text-[10px] font-bold uppercase tracking-[0.24em] text-[#68645d]">02 / {copy.cities}</p>
            <h2 className="font-serif text-4xl leading-tight md:text-6xl">{isSpanish ? "Herrería local con cobertura regional." : "Local craftsmanship with regional coverage."}</h2>
            <p className="mt-6 text-base leading-relaxed text-[#68645d]">{copy.cityIntro}</p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {regionalLandingCards.map((landing, index) => (
              <Link key={landing.href} href={landing.href} className="group flex min-h-[180px] flex-col justify-between border border-[#d7d0c4] p-6 transition-colors hover:border-[#c87c3e] hover:bg-white md:p-7">
                <div>
                  <div className="text-[10px] font-bold tracking-[0.16em] text-[#c87c3e]">0{index + 1}</div>
                  <h3 className="mt-7 max-w-md font-serif text-2xl leading-tight group-hover:text-[#c87c3e]">{isSpanish ? landing.labelEs : landing.label}</h3>
                  <p className="mt-3 max-w-md text-sm leading-relaxed text-[#68645d]">{isSpanish ? landing.copyEs : landing.copy}</p>
                </div>
                <span className="mt-6 inline-flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.16em] text-[#68645d] group-hover:text-[#c87c3e]">
                  {isSpanish ? "Explorar página" : "Explore page"} <ArrowUpRight className="h-3.5 w-3.5" />
                </span>
              </Link>
            ))}
          </div>
        </div>
      </section>
    </main>
  );
}