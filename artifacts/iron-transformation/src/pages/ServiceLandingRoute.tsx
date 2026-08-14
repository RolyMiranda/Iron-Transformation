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
import { localizedText } from "@/lib/localizedText";
import { projectPath } from "@/lib/seoPaths";

const BASE = import.meta.env.BASE_URL?.replace(/\/$/, "") || "";

type FallbackProject = Omit<ServiceProject, "id"> & {
  titleEs: string;
  altEs: string;
};

const FALLBACK_PROJECTS: Record<string, FallbackProject> = {
  gates: {
    title: "Custom iron gate detail",
    titleEs: "Detalle de portón de hierro a medida",
    imageUrl: `${BASE}/images/gate-entrance-01.jpg`,
    alt: "Custom iron gate entrance fabricated in Florida",
    altEs: "Entrada con portón de hierro a medida fabricado en Florida",
    location: undefined,
    type: "Custom iron gate",
    featured: true,
    isReference: true,
  },
  fencing: {
    title: "Architectural iron boundary",
    titleEs: "Cerca arquitectónica de hierro",
    imageUrl: `${BASE}/images/railing-exterior-aluminum.jpg`,
    alt: "Architectural metal boundary detail for a Florida property",
    altEs: "Detalle de límite arquitectónico de metal para una propiedad en Florida",
    location: undefined,
    type: "Custom iron fencing",
    featured: true,
    isReference: true,
  },
  railings: {
    title: "Hand-finished iron railing",
    titleEs: "Baranda de hierro trabajada a mano",
    imageUrl: `${BASE}/images/railing-classic-01.webp`,
    alt: "Hand-finished custom iron railing in Florida",
    altEs: "Baranda de hierro a medida trabajada a mano en Florida",
    location: undefined,
    type: "Custom iron railing",
    featured: true,
    isReference: true,
  },
  stairs: {
    title: "Custom staircase railing",
    titleEs: "Baranda de escalera a medida",
    imageUrl: `${BASE}/images/railing-staircase-01.jpg`,
    alt: "Custom iron staircase railing fabricated in Florida",
    altEs: "Baranda de escalera de hierro a medida fabricada en Florida",
    location: undefined,
    type: "Custom staircase railing",
    featured: true,
    isReference: true,
  },
  "iron-doors": {
    title: "Custom iron entry detail",
    titleEs: "Detalle de entrada de hierro a medida",
    imageUrl: `${BASE}/images/gate-entrance-01.jpg`,
    alt: "Custom iron entry detail for a Florida property",
    altEs: "Detalle de entrada de hierro a medida para una propiedad en Florida",
    location: undefined,
    type: "Custom iron entry door",
    featured: true,
    isReference: true,
  },
};

const FALLBACK_REFERENCE_IMAGES: Record<string, string[]> = {
  gates: [
    `${BASE}/images/railing-ornamental-01.jpg`,
    `${BASE}/images/railing-classic-01.webp`,
    `${BASE}/images/railing-detail-01.jpg`,
  ],
  fencing: [
    `${BASE}/images/railing-classic-01.webp`,
    `${BASE}/images/railing-ornamental-01.jpg`,
    `${BASE}/images/railing-detail-01.jpg`,
  ],
  railings: [
    `${BASE}/images/railing-detail-01.jpg`,
    `${BASE}/images/railing-exterior-aluminum.jpg`,
    `${BASE}/images/railing-interior-01.jpg`,
  ],
  stairs: [
    `${BASE}/images/railing-interior-01.jpg`,
    `${BASE}/images/railing-detail-01.jpg`,
    `${BASE}/images/railing-ornamental-01.jpg`,
  ],
  "iron-doors": [
    `${BASE}/images/railing-classic-01.webp`,
    `${BASE}/images/railing-ornamental-01.jpg`,
    `${BASE}/images/railing-detail-01.jpg`,
  ],
};

const SERVICE_CONFIGS: Record<string, ServiceLandingConfig> = {
  gates: {
    slug: "gates",
    eyebrow: "Custom iron gates",
    title: "Custom Iron Gates for Florida Properties",
    titleAccent: "Built to welcome.",
    intro: "Architectural driveway and pedestrian gates, measured for your property and fabricated by hand for Florida homes and businesses.",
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
    title: "Custom Iron Fencing for Florida Properties",
    titleAccent: "Made for the boundary.",
    intro: "Custom perimeter fencing that adds security, rhythm, and a finished architectural edge to Florida properties.",
    description: "The best fence does more than mark a line. It completes the architecture.",
    seoTitle: "Custom Iron Fencing in Florida | Free Estimate",
    seoDescription: "Premium custom iron fencing for homes and businesses across Florida. Durable, measured, and installed by Iron Transformation.",
    portfolioHref: "/fencing/portfolio",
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
    title: "Custom Iron Railings for Florida Properties",
    titleAccent: "Hold the line.",
    intro: "Hand-finished railings for Florida stairs, balconies, porches, and terraces—designed to feel native to the architecture.",
    description: "A railing is a daily touchpoint. It should feel solid, considered, and unmistakably yours.",
    seoTitle: "Custom Iron Railings in Florida | Free Design & Estimate",
    seoDescription: "Custom interior and exterior iron railings for stairs, balconies, porches, and terraces across Florida. Request a free estimate.",
    portfolioHref: "/railings/portfolio",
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
  stairs: {
    slug: "stairs",
    eyebrow: "Custom iron staircases",
    title: "Custom Iron Staircases for Florida Properties",
    titleAccent: "Shape the ascent.",
    intro: "Measured stair railings and architectural ironwork for Florida homes that make every rise feel safer, stronger, and more considered.",
    description: "A staircase is more than a transition between floors. It is a daily architectural experience.",
    seoTitle: "Custom Iron Staircases in Florida | Free Design & Estimate",
    seoDescription: "Custom iron staircase railings and architectural stairwork fabricated and installed across Florida. Request a free site visit.",
    portfolioHref: "/stairs/portfolio",
    serviceFeatures: [
      { title: "Measured for the stair", description: "We work with the run, rise, landing, wall conditions, and the way the staircase is used every day.", icon: Ruler },
      { title: "Comfort and safety", description: "Handrail height, returns, spacing, and transitions are designed for confident movement.", icon: ShieldCheck },
      { title: "Interior character", description: "Ornamental, modern, spiral, and mixed-material details can complement the architecture around them.", icon: Sparkles },
      { title: "Installed as one system", description: "Fabrication, finish, fitting, and installation stay coordinated from the first measure to the final weld.", icon: Hammer },
    ],
    faqs: [
      { question: "Do you build railings for existing stairs?", answer: "Yes. We measure existing staircases and design a railing that fits the structure, finishes, and daily use of the home." },
      { question: "Can you build modern or ornamental stair railings?", answer: "Yes. We fabricate clean modern lines, traditional ornamental work, curved details, spiral railings, and custom combinations." },
      { question: "Do you work with wood or tile stairs?", answer: "Yes. We coordinate the ironwork with wood treads, tile, stone, painted walls, and existing architectural details." },
      { question: "How do you quote a staircase project?", answer: "We review the staircase, landing, access, height, material, finish, and design detail during a free site visit." },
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
    eyebrow: "Custom iron entry doors",
    title: "Custom Iron Entry Doors",
    titleAccent: "Make the entrance.",
    intro: "Statement entry doors with the weight, detail, and proportion to make the front elevation feel complete.",
    description: "The entrance is the first piece of architecture your guests experience. Make it count.",
    seoTitle: "Custom Iron Entry Doors in Florida | Free Design & Estimate",
    seoDescription: "Custom iron entry doors fabricated for Florida homes and businesses. Explore real door projects and request a free design consultation.",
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
    portfolioHref: "/fencing/portfolio",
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
    portfolioHref: "/railings/portfolio",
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
  stairs: {
    eyebrow: "Escaleras de hierro a medida",
    title: "Escaleras de Hierro",
    titleAccent: "Dale forma al ascenso.",
    intro: "Barandas y detalles arquitectónicos de hierro medidos para que cada escalón se sienta más seguro, sólido y pensado.",
    description: "Una escalera es más que un paso entre pisos: es una experiencia arquitectónica diaria.",
    seoTitle: "Escaleras de Hierro a Medida en Florida | Cotización Gratis",
    seoDescription: "Barandas y trabajos arquitectónicos de hierro para escaleras, fabricados e instalados en Florida. Solicita una visita gratis.",
    portfolioHref: "/stairs/portfolio",
    serviceFeatures: [
      { title: "Medidas para tu escalera", description: "Trabajamos con huellas, contrahuellas, descansos, muros y el uso real de la escalera." },
      { title: "Comodidad y seguridad", description: "Altura, retornos, separación y transiciones se diseñan para moverse con confianza." },
      { title: "Carácter interior", description: "Líneas modernas, ornamentales, espirales y combinaciones personalizadas que acompañan la arquitectura." },
      { title: "Un sistema coordinado", description: "Fabricación, acabado, ajuste e instalación permanecen coordinados desde la primera medida." },
    ],
    faqs: [
      { question: "¿Trabajan con escaleras existentes?", answer: "Sí. Medimos la escalera actual y diseñamos una baranda que respete su estructura, acabados y uso diario." },
      { question: "¿Pueden hacer barandas modernas u ornamentales?", answer: "Sí. Fabricamos líneas modernas, trabajos ornamentales, detalles curvos, barandas espirales y combinaciones personalizadas." },
      { question: "¿Trabajan con escalones de madera o azulejo?", answer: "Sí. Coordinamos el hierro con madera, azulejo, piedra, muros pintados y detalles arquitectónicos existentes." },
      { question: "¿Cómo cotizan un proyecto de escalera?", answer: "Revisamos escalera, descanso, acceso, altura, material, acabado y detalle durante una visita gratis." },
    ],
  },
  "iron-doors": {
    eyebrow: "Puertas de entrada de hierro a medida",
    title: "Puertas de Entrada de Hierro en Florida",
    titleAccent: "Haz la entrada.",
    intro: "Puertas de entrada de hierro a medida con el peso, detalle y proporción para completar la fachada de tu hogar en Florida.",
    description: "La entrada es la primera pieza de arquitectura que viven tus invitados. Haz que importe.",
    seoTitle: "Puertas de Entrada de Hierro a Medida en Florida | Cotización Gratis",
    seoDescription: "Puertas de entrada de hierro fabricadas para hogares y negocios en Florida. Explora proyectos reales de puertas y solicita una consulta gratis.",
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
          : location === "/stairs"
            ? "stairs"
          : slug;
  const baseConfig = SERVICE_CONFIGS[routeSlug] ?? SERVICE_CONFIGS.gates;
  const spanish = i18n.language?.startsWith("es");
  const config: ServiceLandingConfig = spanish
    ? { ...baseConfig, ...SPANISH_COPY[baseConfig.slug] }
    : baseConfig;
  const { data: portfolio = [] } = useListPortfolio();
  const createQuote = useCreateQuote();

  const projects = useMemo<ServiceProject[]>(() => {
    const matches = portfolio.filter((project) => project.collectionSlugs?.includes(config.slug));
    const liveProjects = matches.map((project) => ({
      id: project.id,
      title: project.title,
      href: projectPath(project),
      imageUrl: project.afterImages?.[0] ?? project.beforeImages?.[0] ?? "",
      alt: `${project.title} custom ${config.slug.replace("-", " ")}`,
      location: project.city === "Multiple Florida locations" ? undefined : project.city,
      type: project.type,
      description: localizedText(project.description, spanish ? "es" : "en") || undefined,
      featured: matches.indexOf(project) === 0,
      isReference: false,
    })).filter((project) => project.imageUrl);
    const fallback = FALLBACK_PROJECTS[config.slug];
    if (!fallback) return liveProjects;

    if (liveProjects.length > 0 && liveProjects.length < 4) {
      const neededReferences = 4 - liveProjects.length;
      const referenceImages = [fallback.imageUrl, ...(FALLBACK_REFERENCE_IMAGES[config.slug] ?? [])]
        .filter((imageUrl, index, images) => images.indexOf(imageUrl) === index)
        .slice(0, neededReferences);
      const references: ServiceProject[] = referenceImages.map((imageUrl, index) => ({
        id: `fallback-${config.slug}-${index + 1}`,
        href: "#request-estimate",
        imageUrl,
        title: spanish
          ? `${config.title} · Referencia visual ${index + 1}`
          : `${config.title} · Studio reference ${index + 1}`,
        alt: spanish
          ? `${config.title}, referencia visual del estudio`
          : `${config.title}, studio visual reference`,
        type: spanish ? "Referencia visual del estudio" : "Studio visual reference",
        description: spanish
          ? "Referencia visual del estudio; no representa una instalación atribuida a una ciudad específica."
          : "Studio visual reference; not presented as an installation attributed to a specific city.",
        featured: false,
        isReference: true,
      }));
      return [...liveProjects, ...references];
    }

    const primaryReference: ServiceProject = {
      ...fallback,
      id: `fallback-${config.slug}`,
      href: config.portfolioHref ?? "/portfolio",
      title: spanish ? fallback.titleEs : fallback.title,
      alt: spanish ? fallback.altEs : fallback.alt,
      description: spanish
        ? "Referencia visual del estudio mientras se cargan los proyectos publicados."
        : "Studio reference image while published project photography loads.",
      isReference: true,
    };
    const additionalReferences: ServiceProject[] = (FALLBACK_REFERENCE_IMAGES[config.slug] ?? []).map((imageUrl, index) => ({
      ...primaryReference,
      id: `fallback-${config.slug}-${index + 1}`,
      imageUrl,
      title: spanish
        ? `${config.title} · Referencia visual ${index + 2}`
        : `${config.title} · Studio reference ${index + 2}`,
      alt: spanish
        ? `${config.title}, referencia visual del estudio`
        : `${config.title}, studio visual reference`,
      type: spanish ? "Referencia visual del estudio" : "Studio visual reference",
      featured: false,
      href: "#request-estimate",
    }));

    return [primaryReference, ...additionalReferences];
  }, [config.portfolioHref, config.slug, portfolio, spanish]);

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