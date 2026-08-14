import { ArrowUpRight, MapPin, Phone, Ruler, ShieldCheck, Sparkles } from "lucide-react";
import { Link } from "wouter";
import { useTranslation } from "react-i18next";
import { useSEO } from "@/hooks/useSEO";
import { CITY_DATA } from "@/lib/cityLandingData";

const serviceCards = [
  {
    href: "/gates",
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

export default function ServicesHub() {
  const { i18n } = useTranslation();
  const isSpanish = i18n.language?.startsWith("es");

  useSEO({
    title: isSpanish ? "Herrería a medida en Florida" : "Custom Ironwork Services in Florida",
    description: isSpanish
      ? "Portones, cercas, barandas, escaleras y puertas de hierro a medida para propiedades en Clearwater, Tampa y toda Florida."
      : "Custom iron gates, fencing, railings, staircases, and entry doors designed, fabricated, and installed across Florida.",
    seoSlug: "services",
  });

  const copy = isSpanish
    ? {
        eyebrow: "Iron Transformation · Florida",
        title: "Herrería a medida,",
        accent: "en toda Florida.",
        intro: "Diseñamos, fabricamos e instalamos portones, cercas, barandas, escaleras y puertas de hierro para hogares y negocios que quieren una entrada con carácter.",
        services: "Servicios de herrería",
        cities: "Ciudades que atendemos",
        cityIntro: "Cada ciudad tiene una arquitectura, clima y forma de vivir distinta. Explora la página local de tu zona para ver el enfoque de diseño y el proceso de Iron Transformation.",
        call: "Hablar con el estudio",
        quote: "Solicitar cotización",
        process: "Un solo equipo, de la medida a la instalación.",
      }
    : {
        eyebrow: "Iron Transformation · Florida",
        title: "Custom ironwork,",
        accent: "across Florida.",
        intro: "We design, fabricate, and install gates, fencing, railings, staircases, and iron entry doors for homes and businesses that want an arrival with character.",
        services: "Ironwork services",
        cities: "Cities we serve",
        cityIntro: "Every city has its own architecture, climate, and way of living. Explore your local page for a more specific design point of view and process.",
        call: "Talk to the studio",
        quote: "Request a quote",
        process: "One accountable team, from measure to installation.",
      };

  return (
    <main style={{ background: "#f2eee6", color: "#292a26" }}>
      <section className="relative overflow-hidden border-b px-6 py-24 md:px-12 lg:px-20 lg:py-32">
        <div className="pointer-events-none absolute right-8 top-8 font-serif text-[clamp(120px,18vw,280px)] italic leading-none text-[#e8e1d7]" aria-hidden="true">
          00
        </div>
        <div className="relative mx-auto max-w-7xl">
          <p className="mb-8 text-[10px] font-bold uppercase tracking-[0.24em] text-[#68645d]">{copy.eyebrow}</p>
          <h1 className="max-w-5xl font-serif text-[clamp(56px,9vw,132px)] uppercase leading-[0.86] tracking-[-0.065em]">
            {copy.title}
            <br />
            <span className="text-[#c87c3e]">{copy.accent}</span>
          </h1>
          <div className="my-8 h-px max-w-3xl bg-[#292a26]" />
          <p className="max-w-2xl text-lg leading-relaxed text-[#68645d]">{copy.intro}</p>
          <div className="mt-10 flex flex-col gap-3 sm:flex-row">
            <a href="tel:+18137972316" className="inline-flex min-h-[52px] items-center justify-center gap-3 bg-[#c87c3e] px-7 text-[11px] font-bold uppercase tracking-[0.18em] text-[#f2eee6]">
              <Phone className="h-4 w-4" /> {copy.call} <ArrowUpRight className="h-4 w-4" />
            </a>
            <Link href="/quote" className="inline-flex min-h-[52px] items-center justify-center gap-3 border border-[#292a26] px-7 text-[11px] font-bold uppercase tracking-[0.18em]">
              {copy.quote} <ArrowUpRight className="h-4 w-4" />
            </Link>
          </div>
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
              <Link key={service.href} href={service.href} className="group flex min-h-[250px] flex-col justify-between bg-[#f2eee6] p-7 transition-colors hover:bg-white md:p-9">
                <div>
                  <div className="mb-8 text-[10px] font-bold tracking-[0.2em] text-[#c87c3e]">0{index + 1}</div>
                  <h3 className="font-serif text-3xl leading-tight group-hover:text-[#c87c3e]">{isSpanish ? service.labelEs : service.label}</h3>
                  <p className="mt-4 text-sm leading-relaxed text-[#68645d]">{isSpanish ? service.copyEs : service.copy}</p>
                </div>
                <span className="mt-8 inline-flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.18em] text-[#68645d] group-hover:text-[#c87c3e]">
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
            <h2 className="font-serif text-4xl leading-tight md:text-6xl">{isSpanish ? "Herrería local con alcance estatal." : "Local craftsmanship with a statewide reach."}</h2>
            <p className="mt-6 text-base leading-relaxed text-[#68645d]">{copy.cityIntro}</p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {Object.entries(CITY_DATA).map(([slug, city]) => (
              <Link key={slug} href={`/services/${slug}`} className="group flex items-center justify-between border border-[#d7d0c4] px-5 py-4 transition-colors hover:border-[#c87c3e] hover:bg-white">
                <span>
                  <span className="block text-sm font-bold">{city.name}</span>
                  <span className="mt-1 block text-[10px] uppercase tracking-[0.13em] text-[#68645d]">{city.county}</span>
                </span>
                <MapPin className="h-4 w-4 text-[#c87c3e] transition-transform group-hover:-translate-y-0.5" aria-hidden="true" />
              </Link>
            ))}
          </div>
        </div>
      </section>
    </main>
  );
}