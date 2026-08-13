import { useEffect, useMemo, useState } from "react";
import { useLocation, useParams } from "wouter";
import { useTranslation } from "react-i18next";
import { useListPortfolio, useCreateQuote } from "@workspace/api-client-react";
import {
  Hammer,
  Home,
  LockKeyhole,
  Ruler,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import ServiceLandingPage, {
  type ServiceLandingConfig,
  type ServiceQuoteLead,
  type ServiceProject,
} from "@/components/ServiceLandingPage";
import { useSEO } from "@/hooks/useSEO";
import { GATE_PORTFOLIO_SLUGS } from "@/pages/GatePortfolio";
import { localizedText } from "@/lib/localizedText";

const BASE = import.meta.env.BASE_URL?.replace(/\/$/, "") || "";

const SERVICE_CONFIGS: Record<string, ServiceLandingConfig> = {
  gates: {
    slug: "gates",
    eyebrow: "Custom iron gates",
    title: "Custom Iron Gates",
    titleAccent: "Built to welcome.",
    intro: "Architectural driveway and pedestrian gates, measured for your property and fabricated by hand in Florida.",
    description: "A gate should protect the property without hiding the character of the home.",
    seoTitle: "Custom Iron Gates in Florida | Free Design & Estimate",
    seoDescription: "Custom driveway and pedestrian iron gates fabricated and installed across Florida. Book a free on-site visit with Iron Transformation.",
    portfolioHref: "/gates/portfolio",
    serviceFeatures: [
      { title: "Made to measure", description: "Every opening, slope, hinge point, and sightline is measured before fabrication.", icon: Ruler },
      { title: "Built for Florida", description: "Durable finishes and installation details selected for heat, rain, and coastal air.", icon: ShieldCheck },
      { title: "Quiet confidence", description: "Security and access control integrated without turning the entrance into a fortress.", icon: LockKeyhole },
      { title: "One studio", description: "Design, fabrication, finishing, and installation stay with one accountable team.", icon: Hammer },
    ],
    faqs: [
      { question: "How much does a custom iron gate cost?", answer: "The final price depends on the opening, automation, finish, design detail, and site conditions. We provide a clear estimate after a free on-site visit." },
      { question: "Can you automate an iron driveway gate?", answer: "Yes. We can coordinate gate leaves, posts, hinges, latches, and automation requirements so the finished entrance works as one system." },
      { question: "Do you install gates outside Clearwater?", answer: "Yes. We serve homeowners, builders, and commercial properties throughout Florida from our Clearwater-area workshop." },
      { question: "How long does a gate project take?", answer: "Timing depends on design approval, finish, automation, and installation conditions. We will explain the expected schedule with your quote." },
    ],
    proofStats: [
      { value: "10+", label: "Years of ironwork" },
      { value: "BBB", label: "Accredited business" },
      { value: "Lifetime", label: "Warranty available" },
      { value: "FL", label: "Statewide service" },
    ],
  },
  fencing: {
    slug: "fencing",
    eyebrow: "Custom iron fencing",
    title: "Custom Iron Fencing",
    titleAccent: "Made for the boundary.",
    intro: "Elegant perimeter fencing that adds security, rhythm, and a finished architectural edge to your property.",
    description: "The best fence does more than mark a line. It completes the architecture.",
    seoTitle: "Custom Iron Fencing in Florida | Free Estimate",
    seoDescription: "Premium custom iron fencing for homes and businesses across Florida. Durable, measured, and installed by Iron Transformation.",
    serviceFeatures: [
      { title: "A continuous line", description: "Posts, panels, transitions, and gates are designed together for a composed result.", icon: Ruler },
      { title: "Built for weather", description: "We specify materials and protective finishes for Florida’s sun, rain, and salt air.", icon: ShieldCheck },
      { title: "Privacy with presence", description: "Choose open ornamental lines, screening details, or a balance of visibility and security.", icon: Home },
      { title: "Clean installation", description: "Our crew respects existing landscaping, masonry, and the everyday life of the property.", icon: Sparkles },
    ],
    faqs: [
      { question: "What styles of iron fencing do you build?", answer: "We build modern, classic, ornamental, Mediterranean, and fully custom fence designs to suit the home and the street." },
      { question: "Can fencing include matching gates?", answer: "Yes. Matching pedestrian and driveway gates can be designed as part of the same fence system." },
      { question: "Is custom iron fencing maintenance-free?", answer: "No exterior metal is maintenance-free, but the right preparation and finish make care straightforward and extend the life of the installation." },
      { question: "Do you handle uneven or sloped lots?", answer: "Yes. We measure the grade and design stepped or raked transitions where the property requires them." },
    ],
    proofStats: [
      { value: "10+", label: "Years of ironwork" },
      { value: "BBB", label: "Accredited business" },
      { value: "Lifetime", label: "Warranty available" },
      { value: "FL", label: "Statewide service" },
    ],
  },
  railings: {
    slug: "railings",
    eyebrow: "Custom iron railings",
    title: "Custom Iron Railings",
    titleAccent: "Hold the line.",
    intro: "Hand-finished railings for stairs, balconies, porches, and terraces—designed to feel native to the architecture.",
    description: "A railing is a daily touchpoint. It should feel solid, considered, and unmistakably yours.",
    seoTitle: "Custom Iron Railings in Florida | Free Design & Estimate",
    seoDescription: "Custom interior and exterior iron railings for stairs, balconies, porches, and terraces across Florida. Request a free estimate.",
    serviceFeatures: [
      { title: "Comfort in the hand", description: "Profiles, returns, spacing, and transitions are considered for daily use—not just the photograph.", icon: Ruler },
      { title: "Interior or exterior", description: "From entry stairs to coastal balconies, we build for the conditions where the railing lives.", icon: ShieldCheck },
      { title: "A measured rhythm", description: "Balusters and ornaments are composed to support the architecture rather than compete with it.", icon: Sparkles },
      { title: "Installed with care", description: "We protect finished surfaces and leave every connection clean, aligned, and secure.", icon: Hammer },
    ],
    faqs: [
      { question: "Can you replace an existing railing?", answer: "Yes. We can remove or work around existing conditions and design a new railing that fits the stair, balcony, or porch." },
      { question: "Do you build interior railings?", answer: "Yes. Interior stair and balcony railings can be finished to complement wood, stone, tile, or painted architectural details." },
      { question: "Can you match a photo or existing style?", answer: "Absolutely. Bring a reference, sketch, or existing detail and we will translate the character into a measured design." },
      { question: "How do you quote a railing?", answer: "We review the location, length, height, access, material, finish, and detail level during a free site visit." },
    ],
    proofStats: [
      { value: "10+", label: "Years of ironwork" },
      { value: "BBB", label: "Accredited business" },
      { value: "Lifetime", label: "Warranty available" },
      { value: "FL", label: "Statewide service" },
    ],
  },
  "iron-doors": {
    slug: "iron-doors",
    eyebrow: "Custom iron doors & gates",
    title: "Custom Iron Doors & Gates",
    titleAccent: "Make the entrance.",
    intro: "Statement entry doors, pedestrian gates, and driveway gates with the weight, detail, and proportion to make the front elevation feel complete.",
    description: "The entrance is the first piece of architecture your guests experience. Make it count.",
    seoTitle: "Custom Iron Doors & Gates in Florida | Free Design & Estimate",
    seoDescription: "Custom iron entry doors, pedestrian gates, and driveway gates fabricated for Florida homes and businesses. Explore real projects and request a free design consultation.",
    portfolioHref: "/iron-doors/portfolio",
    serviceFeatures: [
      { title: "Designed around the opening", description: "We work with the existing masonry, transom, sidelights, threshold, and surrounding elevation.", icon: Ruler },
      { title: "Security without heaviness", description: "Strong construction, dependable hardware, and glazing options create a door that feels substantial and refined.", icon: LockKeyhole },
      { title: "Finish with character", description: "Patina, powder coat, glass, and hand-worked details are composed as one entrance.", icon: Sparkles },
      { title: "Fabricated here", description: "Your door is made through a direct studio process, from first measurement to final installation.", icon: Hammer },
    ],
    faqs: [
      { question: "Are custom iron doors energy efficient?", answer: "We can discuss insulated glass, weather seals, thresholds, and the existing opening so the design balances performance with character." },
      { question: "Can iron doors include glass?", answer: "Yes. Clear, privacy, textured, and decorative glass can be specified to support light, privacy, and the style of the home." },
      { question: "Do you install the doors?", answer: "Yes. Our process includes field verification, fabrication, finishing, hardware coordination, and professional installation." },
      { question: "Can you make double entry doors?", answer: "Yes. Single, double, arched, and custom-shaped entry doors can be designed around your opening." },
    ],
    proofStats: [
      { value: "10+", label: "Years of ironwork" },
      { value: "BBB", label: "Accredited business" },
      { value: "Lifetime", label: "Warranty available" },
      { value: "FL", label: "Statewide service" },
    ],
  },
};

const SPANISH_COPY: Record<string, Pick<ServiceLandingConfig, "eyebrow" | "title" | "titleAccent" | "intro" | "description" | "serviceFeatures" | "faqs" | "seoTitle" | "seoDescription" | "portfolioHref">> = {
  gates: {
    eyebrow: "Portones de hierro a medida",
    title: "Portones de Hierro",
    titleAccent: "Hechos para recibir.",
    intro: "Portones vehiculares y peatonales diseñados para tu propiedad y fabricados a mano en Florida.",
    description: "Un portón debe proteger la propiedad sin esconder el carácter de tu hogar.",
    seoTitle: "Portones de Hierro a Medida en Florida | Cotización Gratis",
    seoDescription: "Portones de hierro vehiculares y peatonales fabricados e instalados en Florida. Agenda una visita gratis con Iron Transformation.",
    serviceFeatures: [
      { title: "Medido a tu espacio", description: "Medimos cada abertura, pendiente, bisagra y línea de vista antes de fabricar." },
      { title: "Para el clima de Florida", description: "Elegimos acabados y detalles de instalación para el sol, la lluvia y el aire costero." },
      { title: "Seguridad con elegancia", description: "Integramos acceso y protección sin convertir la entrada en una fortaleza." },
      { title: "Un solo estudio", description: "Diseño, fabricación, acabado e instalación quedan bajo un mismo equipo." },
    ],
    faqs: [
      { question: "¿Cuánto cuesta un portón de hierro a medida?", answer: "El precio depende de la abertura, automatización, acabado, nivel de detalle y condiciones del sitio. Entregamos una cotización clara después de una visita gratis." },
      { question: "¿Pueden automatizar un portón vehicular?", answer: "Sí. Coordinamos hojas, postes, bisagras, cerraduras y requisitos de automatización como un solo sistema." },
      { question: "¿Instalan portones fuera de Clearwater?", answer: "Sí. Atendemos hogares, constructores y propiedades comerciales en toda Florida desde nuestro taller en el área de Clearwater." },
      { question: "¿Cuánto demora el proyecto?", answer: "Depende de la aprobación del diseño, acabado, automatización y condiciones de instalación. Explicamos el calendario con tu cotización." },
    ],
  },
  fencing: {
    eyebrow: "Cercas de hierro a medida",
    title: "Cercas de Hierro",
    titleAccent: "Hechas para delimitar.",
    intro: "Cercas elegantes que aportan seguridad, ritmo y un borde arquitectónico terminado a tu propiedad.",
    description: "La mejor cerca hace más que marcar un límite: completa la arquitectura.",
    seoTitle: "Cercas de Hierro a Medida en Florida | Cotización Gratis",
    seoDescription: "Cercas de hierro personalizadas para hogares y negocios en Florida. Resistentes, medidas e instaladas por Iron Transformation.",
    serviceFeatures: [
      { title: "Una línea continua", description: "Postes, paneles, transiciones y portones se diseñan juntos para un resultado uniforme." },
      { title: "Hechas para el clima", description: "Especificamos materiales y acabados para el sol, la lluvia y el aire salino de Florida." },
      { title: "Privacidad con presencia", description: "Elige líneas abiertas, detalles de protección o un balance entre visibilidad y seguridad." },
      { title: "Instalación limpia", description: "Respetamos el paisajismo, la mampostería y la vida diaria de la propiedad." },
    ],
    faqs: [
      { question: "¿Qué estilos de cercas construyen?", answer: "Construimos diseños modernos, clásicos, ornamentales, mediterráneos y totalmente personalizados." },
      { question: "¿La cerca puede incluir portones a juego?", answer: "Sí. Los portones peatonales y vehiculares pueden diseñarse como parte del mismo sistema." },
      { question: "¿Las cercas de hierro no requieren mantenimiento?", answer: "Ningún metal exterior está libre de mantenimiento, pero una buena preparación y acabado hacen que el cuidado sea sencillo." },
      { question: "¿Trabajan en terrenos inclinados?", answer: "Sí. Medimos el desnivel y diseñamos transiciones escalonadas o adaptadas a la pendiente." },
    ],
  },
  railings: {
    eyebrow: "Barandas de hierro a medida",
    title: "Barandas de Hierro",
    titleAccent: "Sostienen tu estilo.",
    intro: "Barandas para escaleras, balcones, porches y terrazas, diseñadas para pertenecer a la arquitectura.",
    description: "Una baranda es un punto de contacto diario: debe sentirse sólida, pensada e irrepetiblemente tuya.",
    seoTitle: "Barandas de Hierro a Medida en Florida | Cotización Gratis",
    seoDescription: "Barandas interiores y exteriores de hierro para escaleras, balcones y terrazas en Florida. Solicita una cotización gratis.",
    serviceFeatures: [
      { title: "Cómodas al tacto", description: "Perfiles, retornos, separaciones y uniones se piensan para el uso diario." },
      { title: "Interior o exterior", description: "Desde escaleras de entrada hasta balcones costeros, fabricamos para cada condición." },
      { title: "Ritmo medido", description: "Balaustres y ornamentos acompañan la arquitectura sin competir con ella." },
      { title: "Instalación cuidadosa", description: "Protegemos las superficies terminadas y dejamos cada conexión limpia y segura." },
    ],
    faqs: [
      { question: "¿Pueden reemplazar una baranda existente?", answer: "Sí. Revisamos las condiciones actuales y diseñamos una nueva baranda para la escalera, balcón o porche." },
      { question: "¿Construyen barandas interiores?", answer: "Sí. Diseñamos barandas interiores que complementan madera, piedra, azulejo y otros detalles arquitectónicos." },
      { question: "¿Pueden igualar una foto o estilo existente?", answer: "Claro. Podemos convertir una referencia, dibujo o detalle existente en un diseño medido." },
      { question: "¿Cómo cotizan una baranda?", answer: "Revisamos ubicación, longitud, altura, acceso, material, acabado y nivel de detalle durante una visita gratis." },
    ],
  },
  "iron-doors": {
    eyebrow: "Puertas y portones de hierro a medida",
    title: "Puertas y Portones de Hierro",
    titleAccent: "Haz la entrada.",
    intro: "Puertas de entrada y portones peatonales o vehiculares con el peso, detalle y proporción para completar la fachada de tu hogar.",
    description: "La entrada es la primera pieza de arquitectura que viven tus invitados. Haz que importe.",
    seoTitle: "Puertas y Portones de Hierro a Medida en Florida | Cotización Gratis",
    seoDescription: "Puertas de entrada, portones peatonales y portones vehiculares de hierro fabricados para hogares y negocios en Florida. Explora proyectos reales y solicita una consulta gratis.",
    portfolioHref: "/iron-doors/portfolio",
    serviceFeatures: [
      { title: "Diseñadas para tu abertura", description: "Trabajamos con mampostería, tragaluz, laterales, umbral y fachada existente." },
      { title: "Seguridad sin peso visual", description: "Construcción fuerte, herrajes confiables y vidrio opcional para una puerta refinada." },
      { title: "Acabado con carácter", description: "Pátina, pintura, vidrio y detalles hechos a mano forman una sola entrada." },
      { title: "Fabricadas aquí", description: "Tu puerta sigue un proceso directo desde la primera medida hasta la instalación final." },
    ],
    faqs: [
      { question: "¿Las puertas de hierro son eficientes?", answer: "Podemos revisar vidrio aislante, sellos, umbral y abertura para equilibrar rendimiento y carácter." },
      { question: "¿Las puertas pueden incluir vidrio?", answer: "Sí. Ofrecemos vidrio claro, privado, texturizado y decorativo según luz, privacidad y estilo." },
      { question: "¿Ustedes instalan las puertas?", answer: "Sí. El proceso incluye verificación, fabricación, acabado, coordinación de herrajes e instalación profesional." },
      { question: "¿Pueden fabricar puertas dobles?", answer: "Sí. Diseñamos puertas sencillas, dobles, arqueadas y formas personalizadas." },
    ],
  },
};

function ServiceLandingRoute() {
  const { slug = "gates" } = useParams<{ slug: string }>();
  const [location] = useLocation();
  const { i18n } = useTranslation();
  const routeSlug = location === "/iron-doors"
    ? "iron-doors"
    : location === "/gates"
      ? "gates"
      : location === "/fencing"
        ? "fencing"
        : location === "/railings"
          ? "railings"
          : slug;
  const baseConfig = SERVICE_CONFIGS[routeSlug] ?? SERVICE_CONFIGS.gates;
  const spanish = i18n.language?.startsWith("es");
  const config: ServiceLandingConfig = spanish
    ? { ...baseConfig, ...SPANISH_COPY[baseConfig.slug] }
    : baseConfig;
  const { data: portfolio = [] } = useListPortfolio();
  const createQuote = useCreateQuote();

  const projects = useMemo<ServiceProject[]>(() => {
    const legacyEntranceGateSlugs = new Set([
      "tampa-bay-pedestrian-garden-iron-gates",
      "tampa-bay-driveway-fence-gate-systems",
    ]);
    const serviceTerms: Record<string, string[]> = {
       gates: ["gate", "gates"],
      fencing: ["fence", "fencing"],
      railings: ["railing", "railings", "balcony"],
       "iron-doors": ["door", "doors", "gate", "gates"],
    };
    const terms = serviceTerms[config.slug] ?? [];
       const matches = portfolio.filter((project) => {
      const haystack = `${project.type} ${project.title} ${project.description ?? ""}`.toLowerCase();
          const isDoorsAndGatesCollection = config.slug === "iron-doors"
            ? project.city === "Tampa Bay" && (
              ["Iron Doors", "Doors", "Entrances"].includes(project.type)
              || (project.type === "Gates" && legacyEntranceGateSlugs.has(project.slug ?? ""))
            )
            : config.slug === "gates"
              ? project.city === "Tampa Bay" && project.type === "Gates" && GATE_PORTFOLIO_SLUGS.includes(project.slug as typeof GATE_PORTFOLIO_SLUGS[number])
              : true;
       return isDoorsAndGatesCollection && terms.some((term) => haystack.includes(term));
    });
      const selected = config.slug === "iron-doors" || config.slug === "gates" ? matches : matches.length >= 5 ? matches : portfolio;
     return selected.slice(0, config.slug === "iron-doors" ? 8 : 6).map((project) => ({
      id: project.id,
      title: project.title,
      imageUrl: project.afterImages?.[0] ?? project.beforeImages?.[0] ?? "",
      alt: `${project.title} custom ${config.slug.replace("-", " ")}`,
      location: project.city,
      type: project.type,
       description: localizedText(project.description, spanish ? "es" : "en") || undefined,
      featured: matches.some((match) => match.id === project.id),
    })).filter((project) => project.imageUrl);
  }, [config.slug, portfolio]);

  useSEO({
    title: config.seoTitle,
    description: config.seoDescription,
    seoSlug: config.slug,
  });

  const submitLead = async (lead: ServiceQuoteLead) => {
    await createQuote.mutateAsync({
      data: {
        customerName: lead.name,
        customerEmail: lead.email,
        customerPhone: lead.phone,
        city: lead.city,
        projectType: config.slug === "iron-doors" ? "Iron Door" : config.slug === "gates" ? "Gate" : config.slug === "fencing" ? "Fence" : "Railing",
        style: "Custom",
        material: "Solid Iron",
        finish: "Black Powder Coat",
        notes: `${lead.projectDetails}\n\nLanding page: ${lead.source}`,
        contactPreference: "call",
        pageSource: lead.source,
      },
    });
  };

  const [businessProfile, setBusinessProfile] = useState<any>({
    siteName: "Iron Transformation",
    siteUrl: "https://irontransformation.com",
    businessPhone: "+1 813 797 2316",
    businessAddress: "Clearwater, FL",
    serviceArea: "All of Florida",
    businessHours: "Mon–Fri 8:00 AM–5:00 PM · Sat 9:00 AM–2:00 PM",
    email: "info@irontransformation.com",
  });
  useEffect(() => {
    fetch(`${BASE}/api/seo/business-profile`)
      .then((response) => response.ok ? response.json() : null)
      .then((value) => { if (value) setBusinessProfile(value); })
      .catch(() => undefined);
  }, []);

  return (
    <ServiceLandingPage
      config={config}
      projects={projects}
      businessProfile={businessProfile}
      sourceSlug={config.slug}
      onSubmit={submitLead}
    />
  );
}

export default ServiceLandingRoute;