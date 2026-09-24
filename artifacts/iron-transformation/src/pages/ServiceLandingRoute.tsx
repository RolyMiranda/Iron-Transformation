import { useEffect, useMemo, useState } from "react";
import { useLocation, useParams } from "wouter";
import { useTranslation } from "react-i18next";
import { useGetSiteContentPage, useListPortfolio, useCreateQuote } from "@workspace/api-client-react";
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
import { getManagedImageAlt } from "@/lib/imageAlt";
import { newestPortfolioFirst } from "@/lib/portfolioOrdering";
import { projectPath } from "@/lib/seoPaths";
import { siteText, siteTextList } from "@/lib/siteContent";
import type { DesignLanguageAssetUrls } from "@/components/DesignLanguageExplorer";
import { portfolioCoverImage } from "@/lib/portfolioImages";

const BASE = import.meta.env.BASE_URL?.replace(/\/$/, "") || "";

function servicePortfolioCover(project: {
  galleryImages?: readonly string[] | null;
  afterImages?: readonly string[] | null;
}, serviceSlug: string) {
  const defaultCover = portfolioCoverImage(project);
  if (serviceSlug !== "gates") return defaultCover;

  const gateGallery = project.galleryImages ?? [];
  const photographicGateCover = gateGallery.find(
    (image, index) => index > 0 && Boolean(image) && !/(detail|marketing|\.png(?:$|\?))/i.test(image),
  );
  return photographicGateCover
    ?? gateGallery.find((image) => Boolean(image) && !/(detail|marketing|\.png(?:$|\?))/i.test(image))
    ?? defaultCover;
}

const SERVICE_SLUG_BY_PATH: Record<string, string> = {
  "/gates": "gates",
  "/fencing": "fencing",
  "/railings": "railings",
  "/stairs": "stairs",
  "/iron-doors": "iron-doors",
};

const SERVICE_CONFIGS: Record<string, ServiceLandingConfig> = {
  gates: {
    slug: "gates",
    heroProjectSlug: "snell-isle-custom-double-driveway-gate",
     eyebrow: "The studio signature · driveway & pedestrian gates",
    title: "A gate worth",
    titleAccent: "remembering.",
    intro: "Gates made around your arrival — measured on site, finished by hand, and built for Florida.",
     description: "The gate is the first piece of architecture your guests experience.",
     seoTitle: "Custom Iron Gates in Florida | Iron Transformation",
     seoDescription: "Iron Transformation's signature service: custom driveway, pedestrian, and garden gates designed with CNC precision and hand-finished detail for Florida properties.",
    portfolioHref: "/gates/portfolio",
    marketingImageUrl: `${BASE}/images/gates-detail-marketing.png`,
    marketingImageAlt: "Custom iron entry gate with fabrication, welding, weather resistance, and powder coat detail panels",
    serviceFeatures: [
      { title: "Made to measure", description: "Every opening, slope, hinge point, and sightline is measured before fabrication.", icon: Ruler },
      { title: "Built for Florida", description: "Durable finishes and installation details selected for heat, rain, and coastal air.", icon: ShieldCheck },
      { title: "Quiet confidence", description: "Security and access control integrated without turning the entrance into a fortress.", icon: LockKeyhole },
      { title: "One studio", description: "Design, fabrication, finishing, and installation stay with one accountable team.", icon: Hammer },
    ],
    faqs: [
      { question: "How much does a custom iron gate cost?", answer: "The final price depends on the opening, automation, finish, design detail, and site conditions. We provide a clear estimate after reviewing your project." },
      { question: "Can you automate an iron driveway gate?", answer: "Yes. We can coordinate gate leaves, posts, hinges, latches, motors, controls, and automation requirements so the finished entrance works as one system." },
      { question: "Can the gate use keys, sensors, or a keypad?", answer: "Yes. The access plan can include keyed locks, remotes, keypads, intercoms, vehicle detection, and other compatible controls selected for the property." },
      { question: "Can you create custom or CNC-cut patterns?", answer: "Yes. Automated CNC cutting can produce panels, screens, logos, and detailed geometry, while the rest of the gate is finished and assembled by hand." },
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
    eyebrow: "Custom architectural iron fencing",
    title: "Custom Iron Fencing That Completes the Property",
    titleAccent: "Made for the boundary.",
    intro: "Perimeter fencing with CNC-cut precision and a measured rhythm—designed to define the property, guide arrival, and stand up to Florida weather.",
    description: "A boundary can protect the property and complete its architecture.",
    seoTitle: "Custom Iron Fencing in Florida | Free Estimate",
    seoDescription: "Premium custom iron fencing with CNC-cut components and hand-finished detail for homes and businesses across Florida.",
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
    eyebrow: "Custom interior & exterior iron railings",
    title: "Custom Iron Railings for the Way You Live",
    titleAccent: "Hold the line.",
    intro: "CNC-cut and hand-finished railings for stairs, balconies, porches, and terraces—built for the way people move through the home.",
    description: "A railing is where architecture meets the human hand.",
    seoTitle: "Custom Iron Railings in Florida | Free Design & Estimate",
    seoDescription: "Custom interior and exterior iron railings made with CNC precision and hand-finished detail across Florida. Request a free estimate.",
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
      { question: "How do you quote a railing?", answer: "We review the location, length, height, access, material, finish, and detail level to prepare a clear quote." },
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
    eyebrow: "Custom stair railings & ironwork",
    title: "Custom Stair Railings Built for the Ascent",
    titleAccent: "Shape the ascent.",
    intro: "Measured, CNC-cut stair railings and architectural ironwork with hand-finished details that make every ascent feel safer, stronger, and more intentional.",
    description: "A staircase is a daily experience, not just a way between floors.",
    seoTitle: "Custom Iron Staircases in Florida | Free Design & Estimate",
    seoDescription: "Custom iron staircase railings with CNC-cut precision and hand-finished architectural detail, fabricated and installed across Florida.",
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
      { question: "How do you quote a staircase project?", answer: "We review the staircase, landing, access, height, material, finish, and design detail to prepare a clear quote." },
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
    title: "Custom Iron Entry Doors That Define the Entrance",
    titleAccent: "Make the entrance.",
    intro: "Statement entry doors CNC-cut for precision and hand-finished around the opening, with the proportion, glass, hardware, and finish the facade deserves.",
    description: "The entrance is the first piece of architecture your guests experience.",
    seoTitle: "Custom Iron Entry Doors in Florida | Free Design & Estimate",
    seoDescription: "Custom iron entry doors made with CNC cutting and hand-finished detail for Florida homes and businesses. Request a free design consultation.",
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
    eyebrow: "La firma del estudio · portones vehiculares y peatonales",
    title: "Un portón que",
    titleAccent: "vale recordar.",
    intro: "Portones hechos alrededor de tu llegada — medidos en sitio, terminados a mano y preparados para Florida.",
     description: "El portón es la primera pieza de arquitectura que viven tus invitados.",
     seoTitle: "Portones de Hierro a Medida en Florida | Iron Transformation",
     seoDescription: "El servicio insignia de Iron Transformation: portones vehiculares, peatonales y de jardín diseñados con precisión CNC y acabados a mano para propiedades en Florida.",
    serviceFeatures: [
      { title: "Medido a tu espacio", description: "Medimos cada abertura, pendiente, bisagra y línea de vista antes de fabricar." },
      { title: "Para el clima de Florida", description: "Elegimos acabados y detalles de instalación para el sol, la lluvia y el aire costero." },
      { title: "Seguridad con elegancia", description: "Integramos acceso y protección sin convertir la entrada en una fortaleza." },
      { title: "Un solo estudio", description: "Diseño, fabricación, acabado e instalación quedan bajo un mismo equipo." },
    ],
    faqs: [
      { question: "¿Cuánto cuesta un portón de hierro a medida?", answer: "El precio depende de la abertura, automatización, acabado, nivel de detalle y condiciones del sitio. Entregamos una cotización clara después de una visita de medición; fuera del área local, el desplazamiento se incluye en el precio final." },
      { question: "¿Pueden automatizar un portón vehicular?", answer: "Sí. Coordinamos hojas, postes, bisagras, cerraduras y requisitos de automatización como un solo sistema." },
      { question: "¿El portón puede usar llaves, sensores o teclado?", answer: "Sí. El plan de acceso puede incluir cerraduras con llave, controles remotos, teclados, intercomunicadores, detección vehicular y otros controles compatibles con la propiedad." },
      { question: "¿Pueden crear diseños o patrones cortados con CNC?", answer: "Sí. El corte CNC automatizado permite fabricar paneles, celosías, logotipos y geometrías detalladas, mientras el resto del portón se termina y ensambla a mano." },
      { question: "¿Instalan portones fuera de Clearwater?", answer: "Sí. Atendemos hogares, constructores y propiedades comerciales en toda Florida desde nuestro taller en el área de Clearwater." },
      { question: "¿Cuánto demora el proyecto?", answer: "Depende de la aprobación del diseño, acabado, automatización y condiciones de instalación. Explicamos el calendario con tu cotización." },
    ],
  },
  fencing: {
    eyebrow: "Cercas arquitectónicas de hierro",
    title: "Cercas de Hierro que Completan la Propiedad",
    titleAccent: "Hechas para delimitar.",
    intro: "Cercas perimetrales con ritmo medido para definir la propiedad, guiar la llegada y resistir el clima de Florida.",
    description: "Un límite puede proteger la propiedad y completar su arquitectura.",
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
    eyebrow: "Barandas interiores y exteriores de hierro",
    title: "Barandas de Hierro para la Forma en que Vives",
    titleAccent: "Sostienen tu estilo.",
    intro: "Barandas para escaleras, balcones, porches y terrazas, hechas para la forma en que te mueves por tu casa.",
    description: "Una baranda es donde la arquitectura se encuentra con la mano.",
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
      { question: "¿Cómo cotizan una baranda?", answer: "Revisamos ubicación, longitud, altura, acceso, material, acabado y nivel de detalle durante una visita de medición. Fuera del área local, el desplazamiento se incluye en el precio final." },
    ],
  },
  stairs: {
    eyebrow: "Barandas y hierro para escaleras",
    title: "Barandas de Hierro para un Ascenso Mejor",
    titleAccent: "Dale forma al ascenso.",
    intro: "Barandas y hierro arquitectónico medidos para que cada ascenso se sienta más seguro, sólido y pensado.",
    description: "Una escalera es una experiencia diaria, no solo un camino entre pisos.",
    seoTitle: "Escaleras de Hierro a Medida en Florida | Cotización Gratis",
     seoDescription: "Barandas y trabajos arquitectónicos de hierro para escaleras, fabricados e instalados en Florida. Solicita una visita de medición; fuera del área local, el desplazamiento se incluye en el precio final.",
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
      { question: "¿Cómo cotizan un proyecto de escalera?", answer: "Revisamos escalera, descanso, acceso, altura, material, acabado y detalle durante una visita de medición. Fuera del área local, el desplazamiento se incluye en el precio final." },
    ],
  },
  "iron-doors": {
    eyebrow: "Puertas de entrada de hierro a medida",
    title: "Puertas de Hierro que Definen la Entrada",
    titleAccent: "Haz la entrada.",
    intro: "Puertas protagonistas diseñadas para tu abertura, con la proporción, el vidrio, los herrajes y el acabado que merece tu fachada.",
    description: "La entrada es la primera pieza de arquitectura que viven tus invitados.",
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
  const normalizedLocation = location.split("?")[0].replace(/\/+$/, "") || "/";
  const routeSlug = SERVICE_SLUG_BY_PATH[normalizedLocation] ?? slug.replace(/\/+$/, "");
  const baseConfig = SERVICE_CONFIGS[routeSlug] ?? SERVICE_CONFIGS.gates;
  const spanish = i18n.language?.startsWith("es");
  const language = spanish ? "es" : "en";
  const { data: savedPage } = useGetSiteContentPage(baseConfig.slug);
  const savedContent = (savedPage?.page?.content ?? {}) as Record<string, unknown>;
  const isConfigured = Boolean(savedPage?.configured && savedPage.page);
  const config: ServiceLandingConfig = useMemo(() => {
    const localizedBase = spanish ? { ...baseConfig, ...SPANISH_COPY[baseConfig.slug] } : baseConfig;
    const savedFeatures = siteTextList(savedContent, "serviceFeatures", language);
    const savedProcess = siteTextList(savedContent, "process", language);
    const savedFaqs = siteTextList(savedContent, "faqs", language).map((item) => ({
      question: item.title,
      answer: item.description,
    }));
    return {
      ...localizedBase,
      eyebrow: siteText(savedContent, "eyebrow", language, localizedBase.eyebrow),
      title: siteText(savedContent, "title", language, localizedBase.title),
      titleAccent: siteText(savedContent, "titleAccent", language, localizedBase.titleAccent ?? ""),
      intro: siteText(savedContent, "intro", language, localizedBase.intro),
      description: siteText(savedContent, "description", language, localizedBase.description),
      seoTitle: savedPage?.page ? (language === "es" ? savedPage.page.seoTitleEs : savedPage.page.seoTitleEn) ?? localizedBase.seoTitle : localizedBase.seoTitle,
      seoDescription: savedPage?.page ? (language === "es" ? savedPage.page.seoDescriptionEs : savedPage.page.seoDescriptionEn) ?? localizedBase.seoDescription : localizedBase.seoDescription,
      serviceFeatures: savedFeatures.length
        ? savedFeatures.map((item, index) => ({ ...item, icon: localizedBase.serviceFeatures[index]?.icon }))
        : localizedBase.serviceFeatures,
      process: savedProcess.length ? savedProcess.map((item, index) => ({ ...item, number: `0${index + 1}` })) : localizedBase.process,
      faqs: savedFaqs.length ? savedFaqs : localizedBase.faqs,
      serviceAreas: siteText(savedContent, "serviceAreas", language, "").split(",").map((area) => area.trim()).filter(Boolean).length
        ? siteText(savedContent, "serviceAreas", language, "").split(",").map((area) => area.trim()).filter(Boolean)
        : localizedBase.serviceAreas,
      heroImageUrl: typeof savedContent.heroImageUrl === "string" ? savedContent.heroImageUrl : undefined,
      heroImageAlt: siteText(savedContent, "heroImageAlt", language, ""),
      gateGalleryImageUrl: typeof savedContent.gateGalleryImageUrl === "string" ? savedContent.gateGalleryImageUrl : undefined,
      gateGalleryImageAlt: siteText(savedContent, "gateGalleryImageAlt", language, ""),
      gateGalleryCatalogCode: typeof savedContent.gateGalleryCatalogCode === "string" && savedContent.gateGalleryCatalogCode.trim()
        ? savedContent.gateGalleryCatalogCode.trim()
        : "Gate 0012001",
      designAssetUrls: {
        modernMinimalist: typeof savedContent["design:modernMinimalist"] === "string" ? savedContent["design:modernMinimalist"] : undefined,
        mediterranean: typeof savedContent["design:mediterranean"] === "string" ? savedContent["design:mediterranean"] : undefined,
        industrial: typeof savedContent["design:industrial"] === "string" ? savedContent["design:industrial"] : undefined,
        staircase: typeof savedContent["design:staircase"] === "string" ? savedContent["design:staircase"] : undefined,
        gateFence: typeof savedContent["design:gateFence"] === "string" ? savedContent["design:gateFence"] : undefined,
      } satisfies DesignLanguageAssetUrls,
    };
  }, [baseConfig, savedContent, savedPage, spanish]);
  const { data: portfolio = [] } = useListPortfolio();
  const createQuote = useCreateQuote();
  const [managedImageAlts, setManagedImageAlts] = useState<Record<string, string>>({});

  useEffect(() => {
    let active = true;
    const imageUrls = portfolio
      .filter((project) => project.collectionSlugs?.includes(config.slug))
      .map((project) => portfolioCoverImage(project))
      .filter((url): url is string => Boolean(url));

    void Promise.all(imageUrls.map(async (url) => [url, await getManagedImageAlt(url)] as const))
      .then((entries) => {
        if (!active) return;
        setManagedImageAlts(Object.fromEntries(entries.filter((entry): entry is [string, string] => Boolean(entry[1]))));
      });

    return () => {
      active = false;
    };
  }, [config.slug, portfolio]);

  const projects = useMemo<ServiceProject[]>(() => {
    const assignments = savedPage?.assignments ?? [];
    const matches = isConfigured
      ? assignments
        .filter((assignment) => assignment.isActive)
        .sort((a, b) => a.sortOrder - b.sortOrder)
        .flatMap((assignment) => {
          const project = portfolio.find((candidate) => candidate.id === assignment.projectId);
          return project ? [{ project, assignment }] : [];
        })
      : (config.slug === "stairs"
        ? newestPortfolioFirst(portfolio.filter((project) => project.collectionSlugs?.includes(config.slug))).map((project) => ({ project, assignment: undefined }))
        : [...portfolio.filter((project) => project.collectionSlugs?.includes(config.slug))]
          .sort((a, b) => {
            if (a.isAwarded !== b.isAwarded) return a.isAwarded ? -1 : 1;
            return b.id - a.id;
          })
          .map((project) => ({ project, assignment: undefined })));
    const mapped = matches
      .map(({ project, assignment }, index) => {
        const imageUrl = index === 0 && config.heroImageUrl
          ? config.heroImageUrl
          : servicePortfolioCover(project, config.slug) ?? "";
        return {
          id: project.id,
          slug: project.slug ?? undefined,
          title: project.title,
          href: projectPath(project),
          imageUrl,
          alt: index === 0 && config.heroImageAlt
            ? config.heroImageAlt
            : managedImageAlts[imageUrl] ?? `${project.title} custom ${config.slug.replace("-", " ")}`,
          location: project.city === "Multiple Florida locations" ? undefined : project.city,
          type: project.type,
          material: project.material,
          beforeImageUrl: project.beforeImages?.[0],
          description: localizedText(project.description, spanish ? "es" : "en") || undefined,
          featured: assignment?.isFeatured ?? index === 0,
          isReference: false,
        };
      })
      .filter((project) => project.imageUrl);
    if (!mapped.length && config.slug === "gates") {
      const fallbackImageUrl = config.heroImageUrl || `${BASE}/images/gates-red-steel-driveway.jpg`;
      return [{
        id: `content-${config.slug}`,
        title: config.title,
        href: config.portfolioHref,
        imageUrl: fallbackImageUrl,
        alt: config.heroImageAlt || config.title,
        type: config.slug,
        description: config.description,
        featured: true,
        isReference: true,
      }];
    }
    return mapped;
  }, [config, isConfigured, managedImageAlts, portfolio, savedPage]);

  useSEO({
    title: config.seoTitle,
    description: config.seoDescription,
    seoSlug: config.slug,
    language,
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
        appointmentPreference: lead.appointmentPreference,
        appointmentDate: lead.appointmentDate,
        appointmentStartTime: lead.appointmentStartTime,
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
    email: "sales@irontransformation.com",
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