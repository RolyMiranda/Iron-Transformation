import { useLeadDraft } from "@/hooks/useLeadDraft";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Link } from "wouter";
import { useTranslation } from "react-i18next";
import {
  ACTIVE_SERVICE_CITY_PAGES,
  SERVICE_AREA_SUMMARY_EN,
  SERVICE_AREA_SUMMARY_ES,
} from "@workspace/service-area";
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  Clock3,
  Compass,
  Hammer,
  Mail,
  MapPin,
  Minus,
  Phone,
  Plus,
  Ruler,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { useSEO } from "@/hooks/useSEO";
import { trackEvent } from "@/lib/analytics";
import { formatPhoneForDisplay } from "@/lib/formatPhone";
import GateSystemsSection from "@/components/GateSystemsSection";
import GateCatalogSection from "@/components/GateCatalogSection";
import FenceCatalogSection from "@/components/FenceCatalogSection";
import StairRailingCatalogSection from "@/components/StairRailingCatalogSection";
import DoorConfiguratorSection from "@/components/DoorConfiguratorSection";
import {
  DEFAULT_QUOTE_APPOINTMENT_SELECTION,
  isQuoteAppointmentSelectionReady,
  QuoteAppointmentChoice,
  quoteAppointmentPayload,
  type QuoteAppointmentSelection,
} from "@/components/QuoteAppointmentChoice";
import { QuoteSubmissionSummary } from "@/components/QuoteSubmissionSummary";
import PublicConsentFields from "@/components/PublicConsentFields";

export interface ServiceFeature {
  title: string;
  description: string;
  icon?: LucideIcon;
}

export interface ServiceProcessStep {
  number?: string;
  title: string;
  description: string;
}

export interface ServiceFaq {
  question: string;
  answer: string;
}

export interface ServiceLandingConfig {
  slug: string;
  heroProjectSlug?: string;
  eyebrow: string;
  title: string;
  titleAccent?: string;
  intro: string;
  description: string;
  heroKicker?: string;
  seoTitle?: string;
  seoDescription?: string;
  serviceFeatures: ServiceFeature[];
  process?: ServiceProcessStep[];
  faqs?: ServiceFaq[];
  serviceAreas?: string[];
  proofStats?: Array<{ value: string; label: string }>;
  primaryCtaLabel?: string;
  secondaryCtaLabel?: string;
  portfolioHref?: string;
  heroImageUrl?: string;
  heroImageAlt?: string;
  marketingImageUrl?: string;
  marketingImageAlt?: string;
  gateGalleryImageUrl?: string;
  gateGalleryImageAlt?: string;
  gateGalleryCatalogCode?: string;
}

export interface ServiceProject {
  id: string | number;
  slug?: string;
  title: string;
  href?: string;
  imageUrl: string;
  alt?: string;
  location?: string;
  type?: string;
  description?: string;
  material?: string;
  beforeImageUrl?: string;
  featured?: boolean;
  isReference?: boolean;
}

export interface ServiceBusinessProfile {
  siteName: string;
  siteUrl: string;
  siteDescription?: string;
  businessPhone: string;
  businessAddress: string;
  serviceArea: string;
  businessHours: string;
  email: string;
  responseTime?: string;
  licensedLabel?: string;
  licenseNumber?: string | null;
}

export interface ServiceQuoteLead {
  name: string;
  email: string;
  phone: string;
  city: string;
  projectDetails: string;
  serviceSlug: string;
  source: string;
  appointmentPreference: "book" | "coordinate";
  appointmentDate?: string;
  appointmentStartTime?: string;
  automatedVoiceCallConsent: boolean;
  transactionalSmsConsent: boolean;
}

export interface ServiceLandingPageProps {
  config: ServiceLandingConfig;
  projects: ServiceProject[];
  businessProfile: ServiceBusinessProfile;
  sourceSlug: string;
  onSubmit?: (lead: ServiceQuoteLead) => void | Promise<void>;
  onPhoneClick?: (source: string) => void;
}

const FALLBACK_PROCESS: ServiceProcessStep[] = [
  {
    number: "01",
    title: "Project review",
    description:
      "We review the opening, sight lines, structure, and the way your property is actually used.",
  },
  {
    number: "02",
    title: "Design direction",
    description:
      "We turn your references, measurements, and priorities into a clear direction for the project.",
  },
  {
    number: "03",
    title: "Clear quote",
    description:
      "You receive a measured scope with the material, finish, installation details, and next steps explained.",
  },
  {
    number: "04",
    title: "Professional installation",
    description:
      "We fabricate, finish, and install cleanly, checking every line before we leave your property.",
  },
];

const FALLBACK_AREAS = ACTIVE_SERVICE_CITY_PAGES.map((city) => city.name);
const ACTIVE_AREA_NAMES = new Set(FALLBACK_AREAS.map((name) => name.trim().toLowerCase()));

export default function ServiceLandingPage({
  config,
  projects,
  businessProfile,
  sourceSlug,
  onSubmit,
  onPhoneClick,
}: ServiceLandingPageProps) {
  const { t, i18n } = useTranslation();
  const isSpanish = i18n.language?.startsWith("es");
  const [publicSettings, setPublicSettings] = useState<{
    gatePriceRangeEn?: string | null;
    gatePriceRangeEs?: string | null;
    doorPriceRangeEn?: string | null;
    doorPriceRangeEs?: string | null;
  }>({});

  useEffect(() => {
    const base = import.meta.env.BASE_URL?.replace(/\/$/, "") || "";
    fetch(`${base}/api/seo/public-settings`)
      .then((response) => (response.ok ? response.json() : null))
      .then((data) => data && setPublicSettings(data))
      .catch(() => undefined);
  }, []);

  const labels = {
    licensed: isSpanish ? "Licencia verificada" : "License verified",
    response: isSpanish ? "Respondemos en 24 horas" : "Replies within 24 hours",
    measured: isSpanish ? "Medido en Florida" : "Measured in Florida",
    selectedWork: isSpanish ? "Proyectos seleccionados" : "Selected work",
    noPublishedWork: isSpanish
      ? "Todavía no hay proyectos publicados de este servicio"
      : "No published projects for this service yet",
    processMarker: isSpanish ? "Cómo toma forma" : "How it takes shape",
    territoryMarker: isSpanish ? "Hecho para Florida" : "Made for Florida",
    formMarker: isSpanish ? "Comencemos la conversación" : "Start a conversation",
    callEstimate: isSpanish ? "Llamar para hablar del proyecto" : "Call to discuss your project",
    quoteCta: isSpanish ? "Iniciar tu proyecto" : "Start your project",
    workCta: isSpanish ? "Ver proyectos reales" : "See real projects",
    viewProject: isSpanish ? "Ver el proyecto" : "View project",
    overviewMarker: isSpanish ? "Lo que resolvemos" : "What we solve",
    processTitle: isSpanish
      ? "De la primera medida a la última soldadura."
      : "From first measure to final weld.",
    processAside: isSpanish
      ? "Sin capas innecesarias. Un equipo responsable, un alcance claro."
      : "No unnecessary layers. One accountable team, a clear scope.",
    territoryIntro: isSpanish
      ? SERVICE_AREA_SUMMARY_ES
      : SERVICE_AREA_SUMMARY_EN,
    territoryTitle: isSpanish ? "Cuéntanos dónde está tu proyecto." : "Tell us where your project is.",
    areaNote: isSpanish
    ? "Comparte los detalles y nuestro equipo te explicará cómo continuar."
    : "Share the details and our team will discuss next steps with you.",
    formTitle: isSpanish
      ? "Demos el primer paso correcto."
      : "Let's make the right first move.",
    formIntro: isSpanish
      ? "Cuéntanos dónde está el proyecto y qué imaginas."
      : "Tell us where the project is and what you are imagining.",
    studioDetails: isSpanish ? "Detalles del estudio" : "Studio details",
    location: isSpanish ? "Ubicación" : "Location",
    hours: isSpanish ? "Horario" : "Hours",
    direct: isSpanish ? "Contacto directo" : "Direct",
    name: isSpanish ? "Nombre" : "Name",
    email: isSpanish ? "Correo electrónico" : "Email",
    phone: isSpanish ? "Teléfono" : "Phone",
    city: isSpanish ? "Ciudad" : "City",
    building: isSpanish ? "¿Qué estás construyendo?" : "Project details",
    submit: isSpanish ? "Enviar consulta" : "Send Inquiry",
    sending: isSpanish ? "Enviando..." : "Sending...",
    successTitle: isSpanish ? "Tu proyecto ya está en nuestro banco." : "Your project is on our bench.",
    successBody: isSpanish
      ? "Recibimos tu solicitud. El siguiente paso para la visita aparece abajo."
      : "We received your request. Your site-visit next step is below.",
    sendAnother: isSpanish ? "Enviar otra solicitud" : "Send another request",
    successCall: isSpanish ? "Llamar al estudio" : "Call the studio",
    error: isSpanish
      ? "Algo salió mal. Intenta de nuevo o llama directamente al estudio."
      : "Something went wrong. Please try again or call the studio directly.",
    faqMarker: isSpanish ? "Buenas preguntas" : "Good questions",
    finalTitle: isSpanish
      ? "Un buen trabajo de hierro comienza con una buena conversación."
      : "Good ironwork starts with a good conversation.",
    startProject: isSpanish ? "Iniciar proyecto" : "Start project",
    viewGallery: isSpanish ? "Ver galería" : "View gallery",
    servicePromise: config.slug === "gates"
      ? (isSpanish ? "Medido en sitio · terminado a mano · diseñado para tu propiedad." : "Measured on site · finished by hand · designed for your property.")
      : (isSpanish
        ? "Diseño, corte CNC, acabado manual e instalación en un solo estudio."
        : "Design, CNC cutting, hand finishing, and installation from one accountable studio."),
    heroNote: isSpanish
      ? "Alcance claro · Sin compromiso · Equipo responsable"
      : "Clear scope · No commitment · One accountable team",
    bbb: isSpanish ? "Empresa acreditada por BBB" : "BBB Accredited Business",
    mobileCall: isSpanish ? "Llamar" : "Call",
    mobileQuote: isSpanish ? "Empezar" : "Start",
    requestConsultation: isSpanish ? "Solicitar consulta" : "Request a Consultation",
    detailsPlaceholder: isSpanish
      ? `Cuéntanos sobre tu proyecto de ${config.title.toLowerCase()}...`
      : `Tell us about your ${config.title.toLowerCase()} project...`,
    cityPlaceholder: isSpanish ? "¿Dónde está el proyecto?" : "Where is the project?",
    noCommitment: isSpanish
      ? "Al enviar este formulario, solicitas una conversación, no un compromiso."
      : "By sending this form, you're asking for a conversation, not a commitment.",
    securityCheck: isSpanish ? "Verificación de seguridad" : "Security check",
    materialsMarker: isSpanish ? "Materiales y opciones" : "Materials & options",
    materialsTitle: isSpanish ? "La elección correcta para tu propiedad." : "The right choice for your property.",
    materialsBody: isSpanish
      ? "Te ayudamos a comparar peso, resistencia, mantenimiento y acabado; usamos corte CNC cuando aporta precisión al diseño."
      : "We compare weight, durability, maintenance, and finish, using CNC cutting where it adds precision to the design.",
    materialIron: isSpanish ? "Hierro sólido" : "Solid iron",
    materialIronDetail: isSpanish ? "Presencia, peso y detalle para entradas y piezas protagonistas." : "Presence, weight, and detail for entrances and statement pieces.",
    materialAluminum: isSpanish ? "Aluminio" : "Aluminum",
    materialAluminumDetail: isSpanish ? "Una opción ligera para ciertos exteriores y condiciones costeras." : "A lighter option for selected exteriors and coastal conditions.",
    materialSteel: isSpanish ? "Acero" : "Steel",
    materialSteelDetail: isSpanish ? "Resistencia estructural cuando el proyecto lo necesita." : "Structural strength when the project calls for it.",
    finishLabel: isSpanish ? "Acabados" : "Finishes",
    finishDetail: isSpanish ? "Pintura, powder coat, pátina y colores personalizados se revisan según la exposición y el estilo." : "Paint, powder coat, patina, and custom colors are reviewed around exposure and style.",
    gateGalleryMarker: isSpanish ? "Portones reales" : "Real gate work",
    gateGalleryTitle: isSpanish ? "Una entrada que responde a tu propiedad." : "An entrance that answers to your property.",
    gateGalleryCta: isSpanish ? "Preguntar por un portón similar" : "Ask about a similar gate",
    gateSpecialty: isSpanish ? "Servicio insignia del estudio" : "The studio signature service",
    gatePortfolio: isSpanish ? "Explorar portfolio de portones" : "Explore the gate portfolio",
    requestVisit: isSpanish ? "Iniciar tu proyecto" : "Start your project",
    freeVisit: isSpanish ? "Revisión del proyecto" : "Project review",
    floridaBased: isSpanish ? "Estudio basado en Florida" : "Florida-based studio",
    completedInstallation: isSpanish ? "Instalación completada" : "Completed installation",
    beforeLabel: isSpanish ? "Antes" : "Before",
    afterLabel: isSpanish ? "Después" : "After",
  };
  const priceRange = config.slug === "gates"
    ? (isSpanish ? publicSettings.gatePriceRangeEs : publicSettings.gatePriceRangeEn)
    : config.slug === "iron-doors"
      ? (isSpanish ? publicSettings.doorPriceRangeEs : publicSettings.doorPriceRangeEn)
      : null;

  const [openFaq, setOpenFaq] = useState<number | null>(null);
  const [formState, setFormState] = useState({
    name: "",
    email: "",
    phone: "",
    city: "",
    projectDetails: "",
    automatedVoiceCallConsent: false,
    transactionalSmsConsent: false,
  });
  const [formStatus, setFormStatus] = useState<"idle" | "sending" | "success" | "error">("idle");
  useLeadDraft({
    name: formState.name, phone: formState.phone, email: formState.email,
    city: formState.city, project: config.title, source: sourceSlug, notes: formState.projectDetails,
  }, formStatus === "success");
  const [appointmentSelection, setAppointmentSelection] = useState<QuoteAppointmentSelection>(DEFAULT_QUOTE_APPOINTMENT_SELECTION);
  const localizedServiceNames: Record<string, { en: string; es: string }> = {
    gates: { en: "Custom gates", es: "Portones personalizados" },
    "iron-doors": { en: "Iron doors", es: "Puertas de hierro" },
    railings: { en: "Iron railings", es: "Barandales de hierro" },
    stairs: { en: "Stair railings", es: "Barandales de escalera" },
    fencing: { en: "Iron fencing", es: "Cercas de hierro" },
    "ornamental-metalwork": { en: "Ornamental metalwork", es: "Trabajo ornamental en metal" },
  };
  const serviceSummaryItems = [
    { label: isSpanish ? "Servicio" : "Service", value: localizedServiceNames[config.slug]?.[isSpanish ? "es" : "en"] ?? config.title },
    { label: labels.name, value: formState.name },
    { label: labels.email, value: formState.email },
    { label: labels.phone, value: formState.phone },
    { label: labels.city, value: formState.city },
    { label: labels.building, value: formState.projectDetails },
    { label: isSpanish ? "Seguimiento preferido" : "Preferred follow-up", value: isSpanish ? "Llamada telefónica" : "Phone call" },
  ];

  // Gate projects have their own dedicated gallery farther down the page.
  // Keep those records out of the generic proof sections so a newly added
  // project is not rendered repeatedly in the same landing page.
  const uniqueProjects = useMemo(() => {
    const seen = new Set<string>();
    return projects.filter((project) => {
      const key = String(project.id);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }, [projects]);
  const gateHeroProject = config.slug === "gates"
    ? uniqueProjects.find((project) => project.slug === config.heroProjectSlug)
    : undefined;
  const gateProjects = config.slug === "gates"
    ? uniqueProjects
      .filter((project) => project.id !== gateHeroProject?.id)
      .filter((project) => project.imageUrl !== config.marketingImageUrl)
      .slice(0, 4)
    : [];
  const gateGalleryProject = config.slug === "gates"
    ? gateProjects[0]
      ? {
          ...gateProjects[0],
          imageUrl: config.gateGalleryImageUrl || gateProjects[0].imageUrl,
          alt: config.gateGalleryImageAlt || gateProjects[0].alt,
        }
      : config.gateGalleryImageUrl
        ? {
            id: "gates-gallery-reference",
            title: isSpanish ? "Proyecto de portón relacionado" : "Related gate project",
            href: "/gates/portfolio",
            imageUrl: config.gateGalleryImageUrl,
            alt: config.gateGalleryImageAlt || (isSpanish ? "Proyecto de portón de hierro" : "Custom iron gate project"),
            type: isSpanish ? "Portones" : "Gates",
          }
        : undefined
    : undefined;
  const similarGateHref = config.gateGalleryCatalogCode
    ? `/gates/catalog/${encodeURIComponent(config.gateGalleryCatalogCode)}`
    : "#gate-catalog";
  const genericProjects = config.slug === "gates"
    ? uniqueProjects.filter(
      (project) =>
        project.id !== gateHeroProject?.id &&
        project.imageUrl !== config.marketingImageUrl &&
        !gateProjects.some((gateProject) => gateProject.id === project.id),
    )
    : uniqueProjects;
  const heroProject = useMemo(
    () => gateHeroProject ?? genericProjects.find((p) => p.featured) ?? genericProjects[0],
    [gateHeroProject, genericProjects],
  );
  const heroMediaProject = heroProject ?? (config.slug === "gates"
    ? {
        id: "gates-fallback",
        title: config.title,
        href: "#gate-hero-quote",
        imageUrl: `${import.meta.env.BASE_URL?.replace(/\/$/, "") || ""}/images/gates-red-steel-driveway.jpg`,
        alt: config.heroImageAlt ?? (isSpanish ? "Portón de hierro personalizado" : "Custom iron gate"),
        isReference: true,
      }
    : undefined);
  const galleryProjects = useMemo(
    () => genericProjects.filter((p) => p.id !== heroProject?.id).slice(0, 4),
    [genericProjects, heroProject],
  );
  const hasPublishedProjects = projects.some((project) => !project.isReference);

  const process = config.process?.length
    ? config.process
    : isSpanish
      ? [
          {
            number: "01",
      title: "Revisión del proyecto",
            description:
              "Revisamos la abertura, las líneas de vista, la estructura y la forma real en que usas tu propiedad.",
          },
          {
            number: "02",
            title: "Dirección de diseño",
            description:
              "Convertimos tus referencias y medidas en una dirección clara para el proyecto.",
          },
          {
            number: "03",
            title: "Cotización clara",
            description:
              "Recibes un alcance medido con material, acabado, instalación y próximos pasos explicados.",
          },
          {
            number: "04",
            title: "Instalación profesional",
            description:
              "Fabricamos, terminamos e instalamos con cuidado, revisando cada línea antes de terminar el trabajo.",
          },
        ]
      : FALLBACK_PROCESS;

  const configuredAreas = config.serviceAreas?.filter((area) => ACTIVE_AREA_NAMES.has(area.trim().toLowerCase()));
  const areas = configuredAreas?.length ? configuredAreas : FALLBACK_AREAS;
  const phoneHref = `tel:${businessProfile.businessPhone.replace(/[^\d+]/g, "")}`;
  const displayPhone = formatPhoneForDisplay(businessProfile.businessPhone);
  const pageCanonical = `${businessProfile.siteUrl.replace(/\/$/, "")}/${sourceSlug.replace(/^\/+/, "")}`;
  const licenseLabel = businessProfile.licensedLabel
    ?? (businessProfile.licenseNumber
      ? `${labels.licensed} · ${businessProfile.licenseNumber}`
      : null);

  useSEO({
    title: config.seoTitle ?? `${config.title} | Custom Ironwork`,
    description: config.seoDescription ?? config.description,
    canonical: pageCanonical,
    seoSlug: sourceSlug,
  });

  const handlePhoneClick = () => {
    trackEvent("phone_click", { page_source: sourceSlug, service: config.slug });
    onPhoneClick?.(sourceSlug);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!isQuoteAppointmentSelectionReady(appointmentSelection)) return;
    setFormStatus("sending");
    const lead: ServiceQuoteLead = {
      ...formState,
      ...quoteAppointmentPayload(appointmentSelection),
      serviceSlug: config.slug,
      source: sourceSlug,
    };
    try {
      await onSubmit?.(lead);
      setFormStatus("success");
    } catch {
      setFormStatus("error");
    }
  };

  const updateForm = <K extends keyof typeof formState>(field: K, value: (typeof formState)[K]) => {
    setFormState((cur) => ({ ...cur, [field]: value }));
    if (formStatus !== "idle") setFormStatus("idle");
  };

  const verifiedProjectCount = projects.filter((project) => !project.isReference).length;
  const trustStats = [
    { value: verifiedProjectCount ? String(verifiedProjectCount) : "—", label: isSpanish ? "Proyectos publicados" : "Published projects" },
    { value: "BBB", label: isSpanish ? "Perfil verificable" : "Verifiable profile" },
    { value: "FL", label: isSpanish ? "Área de servicio" : "Service area" },
    { value: "1", label: isSpanish ? "Equipo responsable" : "Accountable studio" },
  ];
  const materials = [
    { title: labels.materialIron, detail: labels.materialIronDetail },
    { title: labels.materialAluminum, detail: labels.materialAluminumDetail },
    { title: labels.materialSteel, detail: labels.materialSteelDetail },
  ];
  const ICONS = [Hammer, Ruler, ShieldCheck, Sparkles];

  return (
    <div
      className="min-h-[100dvh] overflow-hidden pb-16 md:pb-0"
      style={{ background: "#f2eee6", color: "#292a26" }}
      dir={i18n.dir()}
      data-testid={`service-page-${config.slug}`}
    >
      {/* ── HERO ─────────────────────────────────────────────────────────── */}
      <section
        className={`relative grid min-h-[90vh] grid-cols-1 items-stretch overflow-hidden ${config.slug === "gates" ? "gate-signature md:grid-cols-[0.88fr_1.12fr] md:min-h-0" : "md:grid-cols-[0.86fr_1.14fr]"}`}
        data-testid="section-service-hero"
      >
        {/* Left: typography */}
         <div className={`z-10 flex w-full flex-col border-b md:border-b-0 md:border-r ${
          config.slug === "gates"
              ? "relative justify-start bg-[#f2eee6] px-6 pb-10 pt-12 shadow-none md:min-h-full md:border-[#d0c7b9] md:px-10 md:pb-12 md:pt-14 lg:px-14"
            : "justify-center px-8 py-16 md:px-12 lg:px-20 lg:py-20"
        }`}>
          {config.slug === "gates" && (
            <div className="order-1 mb-4 inline-flex w-fit items-center gap-2 border border-[#c87c3e]/50 bg-[#e8e1d7] px-3 py-2 text-[9px] font-bold uppercase tracking-[0.18em] text-[#8d5d3c]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#c87c3e]" />
              {labels.gateSpecialty}
            </div>
          )}
          <div
            className={`text-[10px] font-bold uppercase tracking-[0.2em] ${config.slug === "gates" ? "order-2 mb-6 flex items-center gap-3" : "mb-12"}`}
            style={{ color: "#68645d" }}
            data-testid="text-service-eyebrow"
          >
            {config.slug === "gates" && <span className="h-px w-8 shrink-0 bg-[#c87c3e]" />}
            <span className="min-w-0">{config.eyebrow}</span>
          </div>

          <div className={`relative ${config.slug === "gates" ? "order-3" : ""}`}>
            <h1
              className={`leading-[0.88] tracking-[-0.065em] ${config.slug === "gates" ? "max-w-[620px]" : "uppercase"}`}
              style={{
                fontFamily: "Georgia, 'Times New Roman', serif",
                fontSize: config.slug === "gates" ? "clamp(48px, 5.8vw, 92px)" : "clamp(56px, 7vw, 112px)",
                color: "#292a26",
              }}
              data-testid="text-service-title"
            >
              {config.title}
              {config.titleAccent && (
                <>
                  {" "}
                  <br />
                  <span style={{ color: "#c87c3e" }}>{config.titleAccent}</span>
                </>
              )}
            </h1>
            <div className="mb-8 mt-6 h-px w-full" style={{ background: "#292a26" }} />
          </div>

          <p
            className={`max-w-sm text-lg leading-relaxed ${config.slug === "gates" ? "order-4 mb-5 max-w-md" : "mb-10"}`}
            style={{ color: "#68645d" }}
            data-testid="text-service-intro"
          >
            {config.intro}
          </p>

          <p
            className={`flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.16em] ${config.slug === "gates" ? "order-5 mb-4" : "mb-8"}`}
            style={{ color: "#68645d" }}
          >
            <Check className="h-4 w-4" style={{ color: "#c87c3e" }} />
            {labels.servicePromise}
          </p>
          {priceRange?.trim() && (
            <p className="order-6 mb-6 max-w-xl border-l-2 border-[#c87c3e] pl-3 text-xs font-semibold leading-5 text-[#68645d]" data-testid="text-service-price-range">
              {priceRange}
            </p>
          )}

          {config.slug === "gates" ? (
            <div className="order-8 flex flex-col gap-4 sm:flex-row sm:flex-wrap sm:items-center">
              <a
                href="#gate-hero-quote"
                onClick={() =>
                  trackEvent("quote_started", { page_source: sourceSlug, service: config.slug, placement: "hero" })
                }
                className="group inline-flex min-h-[52px] w-full items-center justify-center gap-3 bg-[#292a26] px-7 text-[11px] font-bold uppercase tracking-[0.18em] text-[#f2eee6] transition-colors hover:bg-[#c87c3e] sm:w-auto"
                data-testid="link-service-request-estimate"
              >
                {labels.requestVisit}
                <ArrowRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1" />
              </a>
              <a
                href={phoneHref}
                onClick={handlePhoneClick}
                className="group inline-flex min-h-[42px] w-full items-center justify-center gap-2 border-b border-[#c87c3e] px-1 text-[11px] font-bold uppercase tracking-[0.18em] text-[#292a26] transition-colors hover:text-[#c87c3e] sm:w-auto"
                data-testid="link-service-request-call"
              >
                <Phone className="h-4 w-4 text-[#c87c3e]" />
                {labels.callEstimate}
              </a>
              <a
                href="#gate-projects"
                className="group inline-flex min-h-[42px] w-full items-center gap-2 text-[10px] font-bold uppercase tracking-[0.18em] text-[#68645d] transition-colors hover:text-[#c87c3e] sm:w-auto"
              >
                {labels.gatePortfolio}
                <ArrowUpRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-0.5" />
              </a>
            </div>
          ) : (
            <div className="flex flex-col gap-3 sm:flex-row">
              <a
                href={phoneHref}
                onClick={handlePhoneClick}
                className="group inline-flex min-h-[52px] w-full items-center justify-center gap-3 px-7 text-[11px] font-bold uppercase tracking-[0.18em] transition-colors sm:w-auto"
                style={{ background: "#c87c3e", color: "#f2eee6" }}
                data-testid="link-service-request-estimate"
              >
                <Phone className="h-4 w-4" />
                {labels.callEstimate}
                <ArrowRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1" />
              </a>
              <a
                href="#request-estimate"
                onClick={() =>
                  trackEvent("quote_started", { page_source: sourceSlug, service: config.slug })
                }
                className="group inline-flex min-h-[52px] w-full items-center justify-center gap-3 border px-7 text-[11px] font-bold uppercase tracking-[0.18em] transition-colors hover:text-[#c87c3e] sm:w-auto"
                style={{ borderColor: "#292a26", color: "#292a26" }}
                data-testid="link-service-request-form"
              >
                {labels.quoteCta}
                <ArrowRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1" />
              </a>
            </div>
          )}

          {config.slug === "gates" ? (
            <div className="order-9 mt-6 grid max-w-xl grid-cols-3 border-y border-[#d7d0c4] py-4 text-[9px] font-bold uppercase tracking-[0.14em] text-[#68645d]">
              {licenseLabel ? <span className="flex items-center gap-2 pr-3">
                <Check className="h-3.5 w-3.5 shrink-0 text-[#c87c3e]" />
                {licenseLabel}
              </span> : <span className="pr-3" />}
              <span className="flex items-center gap-2 border-l border-[#d7d0c4] px-3">
                <Check className="h-3.5 w-3.5 shrink-0 text-[#c87c3e]" />
                {labels.freeVisit}
              </span>
              <span className="flex items-center gap-2 border-l border-[#d7d0c4] pl-3">
                <Check className="h-3.5 w-3.5 shrink-0 text-[#c87c3e]" />
                {labels.floridaBased}
              </span>
            </div>
          ) : (
            <div
              className="mt-6 flex flex-wrap gap-x-5 gap-y-3 text-[10px] font-bold uppercase tracking-[0.14em]"
              style={{ color: "#68645d" }}
            >
              {licenseLabel ? (
                <span className="inline-flex items-center gap-2" data-testid="text-service-licensed">
                  <ShieldCheck className="h-4 w-4" style={{ color: "#c87c3e" }} />
                  {licenseLabel}
                </span>
              ) : null}
              <span className="inline-flex items-center gap-2" data-testid="text-service-response">
                <Clock3 className="h-4 w-4" style={{ color: "#c87c3e" }} />
                {businessProfile.responseTime ?? labels.response}
              </span>
              <a
                href="https://www.bbb.org/us/fl/clearwater/profile/metal-fabrication/iron-transformation-llc-0653-90377330"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 transition-colors hover:text-[#c87c3e]"
                style={{ color: "#292a26" }}
                data-testid="link-service-bbb-profile"
              >
                <ShieldCheck className="h-4 w-4" style={{ color: "#c87c3e" }} />
                {labels.bbb}
                <ArrowUpRight className="h-3.5 w-3.5" />
              </a>
            </div>
          )}

          {config.slug === "gates" && (
            <div
              id="gate-hero-quote"
              className="order-7 mt-4 scroll-mt-24 border border-[#d0c7b9] bg-white p-5 shadow-[8px_8px_0_rgba(41,42,38,0.12)] sm:p-6"
              data-testid="gate-hero-quote"
            >
              {formStatus === "success" ? (
                <div className="py-4 text-center">
                  <Check className="mx-auto h-8 w-8 text-[#c87c3e]" />
                  <h2 className="mt-4 text-xl font-bold tracking-[-0.03em] text-[#292a26]" style={{ fontFamily: "Georgia, 'Times New Roman', serif" }}>
                    {labels.successTitle}
                  </h2>
                  <p className="mx-auto mt-2 max-w-sm text-xs leading-5 text-[#68645d]">{labels.successBody}</p>
                  <QuoteSubmissionSummary
                    items={serviceSummaryItems}
                    appointmentSelection={appointmentSelection}
                    className="mx-auto mt-4 max-w-sm"
                  />
                  <div className="mt-5 flex flex-col gap-2 sm:flex-row sm:justify-center">
                    <a href={phoneHref} onClick={handlePhoneClick} className="inline-flex min-h-10 items-center justify-center gap-2 bg-[#c87c3e] px-4 text-[10px] font-bold uppercase tracking-[0.14em] text-[#f2eee6]">
                      <Phone className="h-3.5 w-3.5" /> {labels.successCall}
                    </a>
                    <button
                      type="button"
                      onClick={() => {
                        setFormStatus("idle");
                        setFormState({
                          name: "",
                          email: "",
                          phone: "",
                          city: "",
                          projectDetails: "",
                          automatedVoiceCallConsent: false,
                          transactionalSmsConsent: false,
                        });
                        setAppointmentSelection(DEFAULT_QUOTE_APPOINTMENT_SELECTION);
                      }}
                      className="min-h-10 border border-[#d0c7b9] px-4 text-[10px] font-bold uppercase tracking-[0.14em] text-[#292a26]"
                    >
                      {labels.sendAnother}
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <p className="text-[9px] font-bold uppercase tracking-[0.2em] text-[#c87c3e]">{labels.formMarker}</p>
                      <h2 className="mt-2 text-2xl font-bold leading-none tracking-[-0.04em] text-[#292a26] sm:text-3xl" style={{ fontFamily: "Georgia, 'Times New Roman', serif" }}>
                        {labels.requestConsultation}
                      </h2>
                    </div>
                    <span className="hidden border-l border-[#d0c7b9] pl-3 text-[9px] font-bold uppercase leading-4 tracking-[0.14em] text-[#68645d] sm:block">
                      {labels.noCommitment}
                    </span>
                  </div>
                  <p className="mt-3 max-w-md text-xs leading-5 text-[#68645d]">{labels.formIntro}</p>
                  <form className="mt-5 grid gap-4 sm:grid-cols-2" onSubmit={handleSubmit}>
                    <label className="block">
                      <span className="mb-1.5 block text-[9px] font-bold uppercase tracking-[0.16em] text-[#292a26]">{labels.name} *</span>
                      <input
                        type="text"
                        required
                        value={formState.name}
                        onChange={(event) => updateForm("name", event.target.value)}
                        className="h-11 w-full rounded-none border border-[#d7d0c4] bg-[#f8f5ef] px-3 text-sm text-[#292a26] outline-none transition-colors focus:border-[#c87c3e]"
                        data-testid="input-gate-hero-name"
                      />
                    </label>
                    <label className="block">
                      <span className="mb-1.5 block text-[9px] font-bold uppercase tracking-[0.16em] text-[#292a26]">{labels.phone} *</span>
                      <input
                        type="tel"
                        required
                        value={formState.phone}
                        onChange={(event) => updateForm("phone", event.target.value)}
                        className="h-11 w-full rounded-none border border-[#d7d0c4] bg-[#f8f5ef] px-3 text-sm text-[#292a26] outline-none transition-colors focus:border-[#c87c3e]"
                        data-testid="input-gate-hero-phone"
                      />
                    </label>
                    <label className="block">
                      <span className="mb-1.5 block text-[9px] font-bold uppercase tracking-[0.16em] text-[#292a26]">{labels.email} *</span>
                      <input
                        type="email"
                        required
                        value={formState.email}
                        onChange={(event) => updateForm("email", event.target.value)}
                        className="h-11 w-full rounded-none border border-[#d7d0c4] bg-[#f8f5ef] px-3 text-sm text-[#292a26] outline-none transition-colors focus:border-[#c87c3e]"
                        data-testid="input-gate-hero-email"
                      />
                    </label>
                    <label className="block">
                      <span className="mb-1.5 block text-[9px] font-bold uppercase tracking-[0.16em] text-[#292a26]">{labels.city}</span>
                      <input
                        type="text"
                        value={formState.city}
                        onChange={(event) => updateForm("city", event.target.value)}
                        placeholder={labels.cityPlaceholder}
                        className="h-11 w-full rounded-none border border-[#d7d0c4] bg-[#f8f5ef] px-3 text-sm text-[#292a26] outline-none transition-colors placeholder:text-[#aaa39a] focus:border-[#c87c3e]"
                        data-testid="input-gate-hero-city"
                      />
                    </label>
                    <label className="block sm:col-span-2">
                      <span className="mb-1.5 block text-[9px] font-bold uppercase tracking-[0.16em] text-[#292a26]">{labels.building}</span>
                      <textarea
                        rows={2}
                        value={formState.projectDetails}
                        onChange={(event) => updateForm("projectDetails", event.target.value)}
                        placeholder={labels.detailsPlaceholder}
                        className="w-full resize-none rounded-none border border-[#d7d0c4] bg-[#f8f5ef] px-3 py-2.5 text-sm text-[#292a26] outline-none transition-colors placeholder:text-[#aaa39a] focus:border-[#c87c3e]"
                        data-testid="input-gate-hero-details"
                      />
                    </label>
                    <div className="sm:col-span-2">
                      <QuoteAppointmentChoice
                        compact
                        selection={appointmentSelection}
                        onChange={setAppointmentSelection}
                      />
                    </div>
                    <PublicConsentFields
                      idPrefix="service-hero"
                      className="sm:col-span-2"
                      showOptionalNotice={false}
                      showTransactionalSmsConsent={false}
                      automatedVoiceCallConsent={formState.automatedVoiceCallConsent}
                      transactionalSmsConsent={formState.transactionalSmsConsent}
                      onAutomatedVoiceCallConsentChange={(checked) => updateForm("automatedVoiceCallConsent", checked)}
                      onTransactionalSmsConsentChange={(checked) => updateForm("transactionalSmsConsent", checked)}
                    />
                    {formStatus === "error" && (
                      <p className="text-xs leading-5 text-[#b84b43] sm:col-span-2">{labels.error}</p>
                    )}
                    <button
                      type="submit"
                      disabled={formStatus === "sending" || !isQuoteAppointmentSelectionReady(appointmentSelection)}
                      className="inline-flex min-h-12 items-center justify-center gap-3 bg-[#292a26] px-5 text-[10px] font-bold uppercase tracking-[0.16em] text-[#f2eee6] transition-colors hover:bg-[#c87c3e] disabled:cursor-wait disabled:opacity-60 sm:col-span-2"
                      data-testid="btn-gate-hero-submit"
                    >
                      {formStatus === "sending" ? labels.sending : labels.submit}
                      <ArrowRight className="h-4 w-4" />
                    </button>
                  </form>
                </>
              )}
            </div>
          )}
        </div>

        {/* Right: one real installation */}
         <div
           className={`relative w-full ${config.slug === "gates" ? "h-[62vh] min-h-[460px] md:h-full md:min-h-[680px]" : "h-[62vh] min-h-[460px] md:h-[90vh] lg:min-h-[700px]"}`}
          data-testid="media-service-hero"
        >
          <Link
            href={heroMediaProject?.href ?? config.portfolioHref ?? "/portfolio"}
            className="group relative block h-full overflow-hidden"
            style={{ background: "#e8e1d7" }}
            data-testid="link-service-featured-project"
          >
            {heroMediaProject ? (
              <>
                <img
                  src={heroMediaProject.imageUrl}
                  alt={heroMediaProject.alt ?? heroMediaProject.title}
                  className="image-lift h-full w-full bg-[#e8e1d7] object-cover"
                  width={1122}
                  height={1402}
                  loading="eager"
                  fetchPriority="high"
                  decoding="async"
                  data-testid={`img-service-hero-${heroMediaProject.id}`}
                />
                {/* caption overlay */}
                <div
                  className="absolute bottom-0 left-0 right-0 px-5 pb-5 pt-20 opacity-100 transition-opacity duration-300"
                  style={{ background: "linear-gradient(to top, rgba(41,42,38,0.82) 0%, transparent 100%)" }}
                >
                  <div className="min-w-0">
                    <div className="mb-2 text-[9px] font-bold uppercase tracking-[0.2em] text-[#e5a05e]">
                      {config.slug === "gates" ? labels.completedInstallation : (isSpanish ? "Proyecto destacado" : "Featured installation")}
                    </div>
                    <span className="block max-w-[42rem] text-sm font-bold uppercase tracking-[0.12em] text-white" data-testid="text-service-hero-project">
                       {heroMediaProject.title}
                    </span>
                  </div>
                  <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-[9px] font-bold uppercase tracking-[0.16em] text-white/80">
                    {heroMediaProject.location && (
                      <span className="inline-flex items-center gap-2">
                        <MapPin className="h-3 w-3 text-[#e5a05e]" />
                        {heroMediaProject.location}
                      </span>
                    )}
                    <span className="inline-flex items-center gap-2 text-white">
                      <ArrowUpRight className="h-3.5 w-3.5 text-[#e5a05e]" />
                      {isSpanish ? "Ver proyecto" : "View project"}
                    </span>
                  </div>
                </div>
              </>
            ) : (
              <div
                className="flex h-full items-center justify-center text-sm"
                style={{ color: "#68645d" }}
                data-testid="empty-service-hero"
              >
                {t("serviceLanding.noHero", { defaultValue: "Project photography is being prepared." })}
              </div>
            )}
          </Link>

        </div>
      </section>

      <div className="grid grid-cols-1 border-b border-[#d7d0c4] sm:grid-cols-2 lg:grid-cols-4" data-testid="section-service-hero-benefits">
        {config.serviceFeatures.slice(0, 4).map((feature, index) => {
          const Icon = feature.icon ?? ICONS[index % ICONS.length];
          return (
            <div key={feature.title} className="border-r border-[#d7d0c4] px-6 py-6 last:border-r-0 lg:px-8" data-testid={`hero-benefit-${index}`}>
              <Icon className="h-4 w-4 text-[#c87c3e]" />
              <div className="mt-4 text-[10px] font-bold uppercase tracking-[0.16em] text-[#292a26]">{feature.title}</div>
              <p className="mt-2 max-w-xs text-xs leading-5 text-[#68645d]">{feature.description}</p>
            </div>
          );
        })}
      </div>

      {config.slug === "iron-doors" && <DoorConfiguratorSection />}

      {/* Proof stats bar */}
      <div
        className="grid grid-cols-2 border-t md:grid-cols-4"
        style={{ borderColor: "#d7d0c4" }}
        data-testid="section-service-proof"
      >
        {trustStats.map((stat) => (
          <div
            key={stat.label}
            className="border-r px-6 py-8 last:border-r-0 md:px-10"
            style={{ borderColor: "#d7d0c4" }}
            data-testid={`stat-service-${stat.label.toLowerCase().replace(/\W+/g, "-")}`}
          >
            <div
              className="text-3xl font-bold"
              style={{
                fontFamily: "Georgia, 'Times New Roman', serif",
                color: "#c87c3e",
              }}
            >
              {stat.value}
            </div>
            <div
              className="mt-2 text-[9px] font-bold uppercase tracking-[0.16em]"
              style={{ color: "#68645d" }}
            >
              {stat.label}
            </div>
          </div>
        ))}
      </div>

      {config.slug === "gates" && gateGalleryProject && (
        <section
          id="gate-projects"
          className="border-t px-5 py-12 sm:px-8 md:px-12 lg:px-20 lg:py-16"
          style={{ borderColor: "#d7d0c4", background: "#e8e1d7" }}
          data-testid="section-gate-gallery"
        >
          <div className="mx-auto max-w-7xl">
            <div className="flex flex-col justify-between gap-4 border-b pb-6 sm:flex-row sm:items-end" style={{ borderColor: "#d0c7b9" }}>
              <div>
                <div className="flex items-center gap-3 text-[10px] font-bold uppercase tracking-[0.24em]" style={{ color: "#a27250" }}>
                  <span className="h-px w-8 bg-[#c87c3e]" />
                  {labels.gateGalleryMarker}
                </div>
                <h2 className="mt-4 max-w-3xl text-4xl leading-[0.95] tracking-[-0.06em] sm:text-5xl" style={{ fontFamily: "Georgia, 'Times New Roman', serif" }}>
                  {labels.gateGalleryTitle}
                </h2>
              </div>
              <p className="max-w-xs text-sm leading-6" style={{ color: "#68645d" }}>
                {isSpanish
                  ? "Una muestra de trabajos terminados para hablar de proporción, apertura, acabado y sitio."
                  : "A focused selection of completed work to discuss proportion, movement, finish, and site."}
              </p>
            </div>

            <div className="mt-6 grid gap-3 lg:grid-cols-[1.55fr_0.45fr]">
              <article className="group overflow-hidden border border-[#292a26] bg-[#292a26] text-[#f2eee6]">
                  <div className="relative aspect-[16/8] overflow-hidden bg-[#d7d0c4]">
                    <a href={gateGalleryProject.href ?? "/gates/portfolio"} aria-label={isSpanish ? `Ver ${gateGalleryProject.title}` : `View ${gateGalleryProject.title}`}>
                      <img
                        src={gateGalleryProject.imageUrl}
                        alt={gateGalleryProject.alt ?? gateGalleryProject.title}
                        className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.03]"
                        loading="eager"
                        fetchPriority="high"
                        decoding="async"
                      />
                    </a>
                    <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#292a26] via-[#292a26]/55 to-transparent px-5 pb-5 pt-20 sm:px-7 sm:pb-7">
                      <div className="text-[9px] font-bold uppercase tracking-[0.18em] text-[#e5a05e]">
                        {labels.completedInstallation}
                      </div>
                      <a href={gateGalleryProject.href ?? "/gates/portfolio"} className="block">
                        <h3 className="mt-2 max-w-2xl text-2xl leading-tight tracking-[-0.04em] sm:text-3xl" style={{ fontFamily: "Georgia, 'Times New Roman', serif" }}>
                          {gateGalleryProject.title}
                        </h3>
                      </a>
                    </div>
                  </div>
                  <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex flex-wrap gap-x-5 gap-y-2 text-[9px] font-bold uppercase tracking-[0.16em] text-[#b9b5aa]">
                      {gateGalleryProject.type && <span>{gateGalleryProject.type}</span>}
                      {gateGalleryProject.location && <span>{gateGalleryProject.location}</span>}
                      {gateGalleryProject.material && <span>{gateGalleryProject.material}</span>}
                    </div>
                    <a href={similarGateHref} onClick={() => trackEvent("quote_started", { page_source: sourceSlug, service: config.slug, placement: "gate_gallery_catalog" })} className="inline-flex shrink-0 items-center gap-2 text-[10px] font-bold uppercase tracking-[0.16em] text-[#e5a05e] hover:text-white">
                      {labels.gateGalleryCta}<ArrowRight className="h-3.5 w-3.5" />
                    </a>
                  </div>
                </article>

              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1">
                {gateProjects.slice(1, 3).map((project) => (
                  <article key={project.id} className="group overflow-hidden border border-[#d0c7b9] bg-[#f2eee6]">
                    <div className="relative aspect-[16/7] overflow-hidden bg-[#d7d0c4]">
                      <img src={project.imageUrl} alt={project.alt ?? project.title} className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.04]" loading="lazy" decoding="async" />
                    </div>
                    <div className="p-4">
                      <div className="text-[9px] font-bold uppercase tracking-[0.16em] text-[#a27250]">{project.location ?? labels.selectedWork}</div>
                      <h3 className="mt-2 text-xl leading-tight tracking-[-0.03em]" style={{ fontFamily: "Georgia, 'Times New Roman', serif" }}>{project.title}</h3>
                    </div>
                  </article>
                ))}
                <div className="flex min-h-[132px] flex-col justify-between border border-[#c87c3e] bg-[#c87c3e] p-5 text-[#292a26]">
                  <div>
                    <div className="text-[9px] font-bold uppercase tracking-[0.18em]">{isSpanish ? "Tu propiedad" : "Your property"}</div>
                    <p className="mt-3 max-w-xs text-2xl leading-[1.02] tracking-[-0.04em]" style={{ fontFamily: "Georgia, 'Times New Roman', serif" }}>
                      {isSpanish ? "La siguiente entrada puede empezar con una medida." : "The next entrance can start with one measurement."}
                    </p>
                  </div>
                  <a href={similarGateHref} onClick={() => trackEvent("quote_started", { page_source: sourceSlug, service: config.slug, placement: "gate_gallery_catalog_cta" })} className="mt-6 inline-flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.16em]">
                    {labels.requestVisit}<ArrowRight className="h-3.5 w-3.5" />
                  </a>
                </div>
              </div>
            </div>
          </div>
        </section>
      )}

      {config.slug === "gates" && <GateSystemsSection context="service" />}
      {config.slug === "gates" && <GateCatalogSection />}
      {config.slug === "fencing" && <FenceCatalogSection />}
      {(config.slug === "stairs" || config.slug === "railings") && (
        <StairRailingCatalogSection catalogBase={config.slug === "railings" ? "/railings" : "/stairs"} />
      )}

      {/* ── SERVICE CONTEXT ──────────────────────────────────────────────── */}
       {config.slug !== "gates" && <section
        className="border-t px-8 py-20 md:px-12 lg:px-20"
        style={{ borderColor: "#d7d0c4", background: "#292a26", color: "#f2eee6" }}
        data-testid="section-service-context"
      >
        <div className="mx-auto grid max-w-7xl gap-10 lg:grid-cols-[1.15fr_0.85fr] lg:items-end">
          <div>
            <div className="mb-6 text-[10px] font-bold uppercase tracking-[0.24em]" style={{ color: "#e5a05e" }}>
              {isSpanish ? "Por qué importa" : "Why it matters"}
            </div>
            <h2
              className="max-w-3xl text-4xl leading-[0.98] tracking-[-0.05em] sm:text-6xl"
              style={{ fontFamily: "Georgia, 'Times New Roman', serif" }}
            >
              {config.description}
            </h2>
          </div>
          <div className="max-w-md">
            <p className="text-sm leading-7" style={{ color: "#c8c2b8" }}>
              {isSpanish
                ? "Revisamos medidas, uso, estructura, estilo y clima antes de recomendar una solución. Puedes comenzar por una llamada o completar la consulta en esta misma página."
                : "We review measurements, use, structure, style, and Florida conditions before recommending a solution. Start with a call or complete the consultation on this page."}
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <a
                href={phoneHref}
                onClick={handlePhoneClick}
                className="inline-flex min-h-12 items-center gap-2 bg-[#c87c3e] px-5 text-[10px] font-bold uppercase tracking-[0.16em] transition-colors hover:bg-[#e5a05e]"
                style={{ color: "#292a26" }}
                data-testid="link-service-context-call"
              >
                <Phone className="h-4 w-4" />
                {labels.callEstimate}
              </a>
            </div>
          </div>
        </div>
       </section>}

      {/* ── VISUAL PROOF STRIP ───────────────────────────────────────────── */}
      {config.slug !== "gates" && projects.length >= 3 && (
        <div id="projects" className="scroll-mt-24 flex border-t" style={{ borderColor: "#d7d0c4" }} data-testid="section-service-visual-strip">
          {[heroProject, ...galleryProjects].filter(Boolean).slice(0, 4).map((p, i) => (
            <Link
              key={p!.id}
              href={p!.href ?? config.portfolioHref ?? "/portfolio"}
              className="group relative flex-1 overflow-hidden"
              style={{ aspectRatio: i === 0 ? "1 / 1.1" : "1 / 1.3", minWidth: 0 }}
              data-testid={`link-strip-project-${p!.id}`}
            >
              <img
                src={p!.imageUrl}
                alt={p!.alt ?? p!.title}
                className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.07]"
                style={{ filter: "grayscale(8%)" }}
              />
              {/* dark caption overlay */}
              <div
                className="absolute inset-0 flex flex-col justify-end px-4 pb-4 pt-16 opacity-0 transition-opacity duration-300 group-hover:opacity-100"
                style={{ background: "linear-gradient(to top, rgba(41,42,38,0.85) 0%, transparent 100%)" }}
              >
                <div className="text-[9px] font-bold uppercase tracking-[0.22em] text-white/60">
                  {p!.type ?? config.eyebrow}
                </div>
                <div className="mt-1 text-sm font-bold uppercase tracking-tight text-white">
                  {p!.title}
                </div>
                {p!.location && (
                  <div className="mt-1 flex items-center gap-1 text-[9px] font-bold uppercase tracking-[0.16em] text-white/60">
                    <MapPin className="h-2.5 w-2.5 text-[#e5a05e]" />
                    {p!.location}
                  </div>
                )}
              </div>
              {/* thin rust bottom border on hover */}
              <div
                className="absolute bottom-0 left-0 right-0 h-0.5 scale-x-0 transition-transform duration-300 group-hover:scale-x-100"
                style={{ background: "#c87c3e" }}
              />
            </Link>
          ))}
        </div>
      )}

      {/* ── FEATURES — Section 01 ────────────────────────────────────────── */}
      {config.slug !== "gates" && <section
        className={`relative border-t px-8 md:px-12 lg:px-20 ${config.slug === "gates" ? "py-14 lg:py-16" : "py-24"}`}
        style={{ borderColor: "#d7d0c4" }}
        data-testid="section-service-introduction"
      >
        {/* Typographic counter */}
        <div
          className="pointer-events-none absolute right-12 top-8 select-none italic lg:right-20"
          style={{
            fontFamily: "Georgia, 'Times New Roman', serif",
            fontSize: "clamp(120px, 15vw, 220px)",
            lineHeight: "0.8",
            color: "#e8e1d7",
            zIndex: 0,
          }}
          aria-hidden="true"
        >
          01
        </div>

        <div className="relative z-10 mx-auto max-w-7xl pt-16 lg:pt-20">
          <div
            className="mb-16 text-[10px] font-bold uppercase tracking-[0.24em]"
            style={{ color: "#68645d" }}
          >
            {config.heroKicker ?? labels.overviewMarker}
          </div>

          <div className="grid grid-cols-1 gap-x-8 gap-y-14 sm:grid-cols-2 lg:grid-cols-4">
            {config.serviceFeatures.map((feature, i) => {
              const Icon = feature.icon ?? ICONS[i % 4];
              return (
                <div
                  key={feature.title}
                  className="flex flex-col gap-4 border-t pt-6"
                  style={{ borderColor: "#292a26" }}
                  data-testid={`feature-service-${i}`}
                >
                  <div
                    className="mb-2 text-5xl"
                    style={{
                      fontFamily: "Georgia, 'Times New Roman', serif",
                      color: "rgba(200,124,62,0.55)",
                    }}
                  >
                    {String(i + 1).padStart(2, "0")}
                  </div>
                  <Icon className="h-5 w-5" style={{ color: "#c87c3e" }} />
                  <h3
                    className="text-sm font-bold uppercase tracking-wider"
                    style={{ color: "#292a26" }}
                  >
                    {feature.title}
                  </h3>
                  <p className="pr-4 text-sm leading-relaxed" style={{ color: "#68645d" }}>
                    {feature.description}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>}

      {/* ── PROJECTS — Section 02 ────────────────────────────────────────── */}
      {config.slug !== "gates" && projects.length < 3 && <section
        id="projects"
        className="relative scroll-mt-24 px-4 py-24 md:px-12 lg:px-20"
        data-testid="section-service-projects"
      >
        <div
          className="pointer-events-none absolute right-12 top-8 select-none italic lg:right-20"
          style={{
            fontFamily: "Georgia, 'Times New Roman', serif",
            fontSize: "clamp(120px, 15vw, 220px)",
            lineHeight: "0.8",
            color: "#e8e1d7",
            zIndex: 0,
          }}
          aria-hidden="true"
        >
          02
        </div>

        <div className="relative z-10 mx-auto max-w-7xl pt-16 lg:pt-20">
          <div
            className="mb-16 text-[10px] font-bold uppercase tracking-[0.24em]"
            style={{ color: "#68645d" }}
          >
            {hasPublishedProjects ? labels.selectedWork : labels.noPublishedWork}
          </div>

          {projects.length > 0 ? (
            <div className="flex h-auto flex-col gap-4 lg:h-[720px] lg:flex-row">
              {/* Featured project — 2/3 */}
              {heroProject && (
                <Link
                  href={heroProject.isReference ? "#request-estimate" : heroProject.href ?? config.portfolioHref ?? "/portfolio"}
                  className="group flex h-[480px] w-full cursor-pointer flex-col lg:h-full lg:w-2/3"
                  data-testid={`link-project-${heroProject.id}`}
                >
                  <div
                    className="relative flex-grow overflow-hidden"
                    style={{ background: "#e8e1d7" }}
                  >
                    <img
                      src={heroProject.imageUrl}
                      alt={heroProject.alt ?? heroProject.title}
                      className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.04]"
                      style={{ filter: "grayscale(15%)" }}
                      width={1400}
                      height={1000}
                      decoding="async"
                      data-testid={`img-project-${heroProject.id}`}
                    />
                  </div>
                  <div className="mt-4 flex items-center justify-between">
                    <span
                      className="text-[10px] font-bold uppercase tracking-[0.2em] transition-colors group-hover:text-[#c87c3e]"
                      style={{ color: "#292a26" }}
                    >
                      {heroProject.title}
                    </span>
                    {heroProject.location && (
                      <span
                        className="text-[10px] font-bold uppercase tracking-[0.2em]"
                        style={{ color: "#68645d" }}
                      >
                        {heroProject.location}
                      </span>
                    )}
                  </div>
                </Link>
              )}

              {/* Stacked projects — 1/3 */}
              {galleryProjects.length > 0 && (
                <div className="flex w-full flex-col gap-4 lg:w-1/3">
                  {galleryProjects.slice(0, 2).map((project) => (
                    <Link
                      key={project.id}
                      href={project.isReference ? "#request-estimate" : project.href ?? config.portfolioHref ?? "/portfolio"}
                      className="group flex h-[360px] cursor-pointer flex-col lg:h-[calc(50%-8px)]"
                      data-testid={`link-project-${project.id}`}
                    >
                      <div
                        className="relative flex-grow overflow-hidden"
                        style={{ background: "#e8e1d7" }}
                      >
                        <img
                          src={project.imageUrl}
                          alt={project.alt ?? project.title}
                          className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.04]"
                          style={{ filter: "grayscale(15%)" }}
                          width={1000}
                          height={800}
                          loading="lazy"
                          decoding="async"
                          data-testid={`img-project-${project.id}`}
                        />
                      </div>
                      <div className="mt-4 flex items-center justify-between">
                        <span
                          className="text-[10px] font-bold uppercase tracking-[0.2em] transition-colors group-hover:text-[#c87c3e]"
                          style={{ color: "#292a26" }}
                        >
                          {project.title}
                        </span>
                        {project.location && (
                          <span
                            className="text-[10px] font-bold uppercase tracking-[0.2em]"
                            style={{ color: "#68645d" }}
                          >
                            {project.location}
                          </span>
                        )}
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div
              className="border border-dashed py-20 text-center text-sm"
              style={{ borderColor: "#d7d0c4", color: "#68645d" }}
              data-testid="empty-service-projects"
            >
              {t("serviceLanding.noProjects", {
                defaultValue: "New project photography will appear here soon.",
              })}
            </div>
          )}

          {/* See all link */}
          {config.portfolioHref && (
            <div className="mt-10 flex justify-end">
              <Link
                href={config.portfolioHref}
                className="inline-flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.2em] transition-colors hover:text-[#c87c3e]"
                style={{ color: "#68645d" }}
              >
                {labels.workCta}
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          )}
        </div>
      </section>}

      {/* ── PROCESS — Section 03 ─────────────────────────────────────────── */}
      <section
        className={`relative border-t px-8 md:px-12 lg:px-20 ${config.slug === "gates" ? "py-14 lg:py-16" : "py-24"}`}
        style={{ borderColor: "#d7d0c4" }}
        data-testid="section-service-process"
      >
        {config.slug !== "gates" && <div
          className="pointer-events-none absolute right-12 top-8 select-none italic lg:right-20"
          style={{
            fontFamily: "Georgia, 'Times New Roman', serif",
            fontSize: "clamp(120px, 15vw, 220px)",
            lineHeight: "0.8",
            color: "#e8e1d7",
            zIndex: 0,
          }}
          aria-hidden="true"
        >
          03
        </div>}

        <div className={`relative z-10 mx-auto max-w-4xl ${config.slug === "gates" ? "" : "pt-16 lg:pt-20"}`}>
          <div
            className={`${config.slug === "gates" ? "mb-8" : "mb-16"} text-[10px] font-bold uppercase tracking-[0.24em]`}
            style={{ color: "#68645d" }}
          >
            {labels.processMarker}
          </div>

          <div className="flex flex-col">
            {process.map((step, i) => (
              <div
                key={`${step.title}-${i}`}
                className={`group flex flex-col items-start gap-4 border-t md:flex-row md:items-baseline md:gap-12 ${config.slug === "gates" ? "py-6" : "py-10"}`}
                style={{ borderColor: "#292a26" }}
                data-testid={`process-service-step-${i + 1}`}
              >
                <div
                  className="flex-shrink-0 text-5xl transition-transform duration-300 origin-left group-hover:scale-110 md:text-6xl"
                  style={{
                    fontFamily: "Georgia, 'Times New Roman', serif",
                    color: "#c87c3e",
                  }}
                >
                  {step.number ?? String(i + 1).padStart(2, "0")}
                </div>
                <div className="w-48 flex-shrink-0">
                  <h3
                    className="text-sm font-bold uppercase tracking-wider"
                    style={{ color: "#292a26" }}
                  >
                    {step.title}
                  </h3>
                </div>
                <div className="flex-grow">
                  <p className="text-base leading-relaxed md:max-w-md" style={{ color: "#68645d" }}>
                    {step.description}
                  </p>
                </div>
              </div>
            ))}
            <div className="border-t" style={{ borderColor: "#292a26" }} />
          </div>

          {licenseLabel ? (
            <div
              className="mt-8 inline-flex items-center gap-3 border px-4 py-3 text-[10px] font-bold uppercase tracking-[0.16em]"
              style={{ borderColor: "rgba(200,124,62,0.4)", color: "#c87c3e" }}
            >
              <ShieldCheck className="h-4 w-4" />
              {licenseLabel}
            </div>
          ) : null}
        </div>
      </section>

      {/* ── MATERIALS ─────────────────────────────────────────────────────── */}
      {config.slug !== "gates" && <section className="border-t px-8 py-20 md:px-12 lg:px-20" style={{ borderColor: "#d7d0c4", background: "#e8e1d7" }} data-testid="section-service-materials">
        <div className="mx-auto grid max-w-7xl gap-10 lg:grid-cols-[0.8fr_1.2fr] lg:items-end">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-[0.24em]" style={{ color: "#68645d" }}>{labels.materialsMarker}</div>
            <h2 className="mt-5 max-w-xl text-4xl leading-[0.98] tracking-[-0.05em] sm:text-6xl" style={{ fontFamily: "Georgia, 'Times New Roman', serif" }}>{labels.materialsTitle}</h2>
            <p className="mt-6 max-w-md text-sm leading-7" style={{ color: "#68645d" }}>{labels.materialsBody}</p>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            {materials.map((material) => (
              <div key={material.title} className="border border-[#d0c7b9] bg-[#f2eee6] p-5">
                <div className="h-2 w-10 bg-[#c87c3e]" />
                <h3 className="mt-6 text-xl font-semibold" style={{ fontFamily: "Georgia, 'Times New Roman', serif" }}>{material.title}</h3>
                <p className="mt-3 text-xs leading-5" style={{ color: "#68645d" }}>{material.detail}</p>
              </div>
            ))}
          </div>
        </div>
        <div className="mx-auto mt-5 flex max-w-7xl items-start gap-3 border-t pt-5 text-xs leading-5" style={{ borderColor: "#d0c7b9", color: "#68645d" }}>
          <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-[#c87c3e]" />
          <span><strong className="font-bold text-[#292a26]">{labels.finishLabel}:</strong> {labels.finishDetail}</span>
        </div>
       </section>}

      {/* ── FORM + CONTACT ───────────────────────────────────────────────── */}
      {config.slug !== "gates" && <section
        id="request-estimate"
        className="relative scroll-mt-24 border-t px-4 py-24 md:px-12 lg:px-20"
        style={{ borderColor: "#d7d0c4" }}
        data-testid="section-service-request"
      >
        <div className="mx-auto max-w-6xl flex flex-col gap-16 lg:flex-row lg:gap-24">
          {/* Sidebar */}
          <div className="flex w-full flex-col lg:w-1/3">
            <div
              className="mb-12 text-[10px] font-bold uppercase tracking-[0.2em]"
              style={{ color: "#68645d" }}
            >
              {labels.studioDetails}
            </div>

            <div className="flex flex-col gap-10">
              <div>
                <div
                  className="mb-2 text-sm font-bold uppercase tracking-wider"
                  style={{ color: "#292a26" }}
                >
                  {labels.location}
                </div>
                <div className="text-sm" style={{ color: "#68645d" }}>
                  {businessProfile.businessAddress || (isSpanish ? SERVICE_AREA_SUMMARY_ES : SERVICE_AREA_SUMMARY_EN)}
                </div>
              </div>
              <div>
                <div
                  className="mb-2 text-sm font-bold uppercase tracking-wider"
                  style={{ color: "#292a26" }}
                >
                  {labels.hours}
                </div>
                <div className="text-sm" style={{ color: "#68645d" }}>
                  {businessProfile.businessHours}
                  <span className="mt-1 block text-xs text-muted-foreground">
                    {isSpanish ? "Visitas al sitio de lunes a viernes, con cita." : "On-site visits by appointment on weekdays."}
                  </span>
                </div>
              </div>
              <div>
                <div
                  className="mb-2 text-sm font-bold uppercase tracking-wider"
                  style={{ color: "#292a26" }}
                >
                  {labels.direct}
                </div>
                <a
                  href={phoneHref}
                  onClick={handlePhoneClick}
                  className="block text-sm transition-colors hover:text-[#c87c3e]"
                  style={{ color: "#68645d" }}
                  data-testid="link-service-territory-phone"
                >
                  {displayPhone}
                </a>
                <a
                  href={`mailto:${businessProfile.email}`}
                  className="block text-sm transition-colors hover:text-[#c87c3e]"
                  style={{ color: "#68645d" }}
                >
                  {businessProfile.email}
                </a>
              </div>
            </div>

            {/* Stats */}
            <div
              className="mt-10 grid grid-cols-2 gap-8 border-t pt-10"
              style={{ borderColor: "#d7d0c4" }}
            >
              {trustStats.map((stat) => (
                <div key={stat.label}>
                  <div
                    className="mb-1 text-3xl font-bold"
                    style={{
                      fontFamily: "Georgia, 'Times New Roman', serif",
                      color: "#c87c3e",
                    }}
                  >
                    {stat.value}
                  </div>
                  <div
                    className="text-[9px] font-bold uppercase tracking-[0.2em]"
                    style={{ color: "#68645d" }}
                  >
                    {stat.label}
                  </div>
                </div>
              ))}
            </div>

            {/* Territory areas */}
            <div
              className="mt-10 border-t pt-10"
              style={{ borderColor: "#d7d0c4" }}
              data-testid="list-service-areas"
            >
              <div
                className="mb-6 text-[10px] font-bold uppercase tracking-[0.2em]"
                style={{ color: "#68645d" }}
              >
                {labels.territoryMarker}
              </div>
              <div className="flex flex-wrap gap-2">
                {areas.map((area) => {
                  const citySlug = area.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
                  return (
                  <Link
                    key={area}
                    href={`/services/${citySlug}`}
                    className="border px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.12em] transition-colors hover:border-[#c87c3e]"
                    style={{ borderColor: "#d7d0c4", color: "#68645d" }}
                    data-testid={`area-service-${area.toLowerCase().replace(/\W+/g, "-")}`}
                  >
                    {area}
                  </Link>
                )})}
              </div>
              <p className="mt-4 text-[11px]" style={{ color: "#68645d" }}>
                {labels.areaNote}
              </p>
            </div>
          </div>

          {/* Form panel */}
          <div
            className="w-full border p-8 shadow-sm md:p-12 lg:w-2/3 lg:p-16"
            style={{ background: "#ffffff", borderColor: "#d7d0c4" }}
          >
            {formStatus === "success" ? (
              <div className="flex h-full flex-col items-center justify-center py-16 text-center">
                <Check className="mb-6 h-10 w-10" style={{ color: "#c87c3e" }} />
                <h3
                  className="text-2xl font-bold"
                  style={{
                    fontFamily: "Georgia, 'Times New Roman', serif",
                    color: "#292a26",
                  }}
                >
                  {labels.successTitle}
                </h3>
                <p className="mt-4 text-sm" style={{ color: "#68645d" }}>
                  {labels.successBody}
                </p>
                <QuoteSubmissionSummary
                  items={serviceSummaryItems}
                  appointmentSelection={appointmentSelection}
                  className="mt-4 max-w-md"
                />
                <div className="mt-7 flex flex-col gap-3 sm:flex-row">
                  <a href={phoneHref} onClick={handlePhoneClick} className="inline-flex min-h-11 items-center justify-center gap-2 bg-[#c87c3e] px-5 text-[10px] font-bold uppercase tracking-[0.16em] text-[#f2eee6]">
                    <Phone className="h-4 w-4" /> {labels.successCall}
                  </a>
                </div>
                <button
                  className="mt-8 text-[10px] font-bold uppercase tracking-[0.2em] underline transition-colors hover:text-[#c87c3e]"
                  style={{ color: "#292a26" }}
                  onClick={() => {
                    setFormStatus("idle");
                    setFormState({
                      name: "",
                      email: "",
                      phone: "",
                      city: "",
                      projectDetails: "",
                      automatedVoiceCallConsent: false,
                      transactionalSmsConsent: false,
                    });
                    setAppointmentSelection(DEFAULT_QUOTE_APPOINTMENT_SELECTION);
                  }}
                >
                  {labels.sendAnother}
                </button>
              </div>
            ) : (
              <>
                <h2
                  className="mb-10 text-3xl md:text-4xl"
                  style={{
                    fontFamily: "Georgia, 'Times New Roman', serif",
                    color: "#292a26",
                  }}
                  data-testid="text-service-form-title"
                >
                  {labels.requestConsultation}
                </h2>

                <form className="flex flex-col gap-8" onSubmit={handleSubmit}>
                  <div className="grid grid-cols-1 gap-8 md:grid-cols-2">
                    <div className="group flex flex-col gap-2">
                      <label
                        className="text-[10px] font-bold uppercase tracking-[0.2em] transition-colors group-focus-within:text-[#c87c3e]"
                        style={{ color: "#292a26" }}
                      >
                        {labels.name}
                      </label>
                      <input
                        type="text"
                        required
                        value={formState.name}
                        onChange={(e) => updateForm("name", e.target.value)}
                        className="rounded-none border-b bg-transparent pb-3 text-sm transition-colors focus:outline-none focus:border-[#c87c3e]"
                        style={{ borderColor: "#d7d0c4", color: "#292a26" }}
                        data-testid="input-service-name"
                      />
                    </div>
                    <div className="group flex flex-col gap-2">
                      <label
                        className="text-[10px] font-bold uppercase tracking-[0.2em] transition-colors group-focus-within:text-[#c87c3e]"
                        style={{ color: "#292a26" }}
                      >
                        {labels.email}
                      </label>
                      <input
                        type="email"
                        required
                        value={formState.email}
                        onChange={(e) => updateForm("email", e.target.value)}
                        className="rounded-none border-b bg-transparent pb-3 text-sm transition-colors focus:outline-none focus:border-[#c87c3e]"
                        style={{ borderColor: "#d7d0c4", color: "#292a26" }}
                        data-testid="input-service-email"
                      />
                    </div>
                    <div className="group flex flex-col gap-2">
                      <label
                        className="text-[10px] font-bold uppercase tracking-[0.2em] transition-colors group-focus-within:text-[#c87c3e]"
                        style={{ color: "#292a26" }}
                      >
                        {labels.phone}
                      </label>
                      <input
                        type="tel"
                        required
                        value={formState.phone}
                        onChange={(e) => updateForm("phone", e.target.value)}
                        className="rounded-none border-b bg-transparent pb-3 text-sm transition-colors focus:outline-none focus:border-[#c87c3e]"
                        style={{ borderColor: "#d7d0c4", color: "#292a26" }}
                        data-testid="input-service-phone"
                      />
                    </div>
                    <div className="group flex flex-col gap-2">
                      <label
                        className="text-[10px] font-bold uppercase tracking-[0.2em] transition-colors group-focus-within:text-[#c87c3e]"
                        style={{ color: "#292a26" }}
                      >
                        {labels.city}
                      </label>
                      <input
                        type="text"
                        placeholder={labels.cityPlaceholder}
                        value={formState.city}
                        onChange={(e) => updateForm("city", e.target.value)}
                        className="rounded-none border-b bg-transparent pb-3 text-sm transition-colors focus:outline-none focus:border-[#c87c3e] placeholder:text-[#d7d0c4]"
                        style={{ borderColor: "#d7d0c4", color: "#292a26" }}
                        data-testid="input-service-city"
                      />
                    </div>
                  </div>

                  <div className="group mt-2 flex flex-col gap-2">
                    <label
                      className="text-[10px] font-bold uppercase tracking-[0.2em] transition-colors group-focus-within:text-[#c87c3e]"
                      style={{ color: "#292a26" }}
                    >
                      {labels.building}
                    </label>
                    <textarea
                      rows={4}
                      placeholder={labels.detailsPlaceholder}
                      value={formState.projectDetails}
                      onChange={(e) => updateForm("projectDetails", e.target.value)}
                      className="resize-none rounded-none border-b bg-transparent pb-3 text-sm transition-colors focus:outline-none focus:border-[#c87c3e] placeholder:text-[#d7d0c4]"
                      style={{ borderColor: "#d7d0c4", color: "#292a26" }}
                      data-testid="input-service-details"
                    />
                  </div>

                  <QuoteAppointmentChoice
                    compact
                    selection={appointmentSelection}
                    onChange={setAppointmentSelection}
                  />
                  <PublicConsentFields
                    idPrefix="service-details"
                    showOptionalNotice={false}
                    showTransactionalSmsConsent={false}
                    automatedVoiceCallConsent={formState.automatedVoiceCallConsent}
                    transactionalSmsConsent={formState.transactionalSmsConsent}
                    onAutomatedVoiceCallConsentChange={(checked) => updateForm("automatedVoiceCallConsent", checked)}
                    onTransactionalSmsConsentChange={(checked) => updateForm("transactionalSmsConsent", checked)}
                  />

                  {formStatus === "error" && (
                    <p className="text-sm" style={{ color: "#c87c3e" }}>
                      {labels.error}
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={formStatus === "sending" || !isQuoteAppointmentSelectionReady(appointmentSelection)}
                    className="mt-4 w-full py-5 text-sm font-bold uppercase tracking-wider transition-colors disabled:opacity-60"
                    style={{ background: "#c87c3e", color: "#f2eee6" }}
                    data-testid="btn-service-submit"
                  >
                    {formStatus === "sending" ? labels.sending : labels.submit}
                  </button>

                  <p
                    className="text-[11px] leading-relaxed"
                    style={{ color: "#68645d" }}
                  >
                    {labels.noCommitment}
                  </p>
                </form>
              </>
            )}
          </div>
        </div>
      </section>}

      {/* ── FAQ ──────────────────────────────────────────────────────────── */}
      {config.faqs?.length ? (
        <section
          className={`relative border-t px-8 md:px-12 lg:px-20 ${config.slug === "gates" ? "py-14 lg:py-16" : "py-24"}`}
          style={{ borderColor: "#d7d0c4" }}
          data-testid="section-service-faq"
        >
          <div className="mx-auto max-w-3xl">
            <div
              className={`${config.slug === "gates" ? "mb-8" : "mb-12"} text-center text-[10px] font-bold uppercase tracking-[0.24em]`}
              style={{ color: "#68645d" }}
            >
              {labels.faqMarker}
            </div>

            <div className="flex flex-col border-t" style={{ borderColor: "#292a26" }}>
              {config.faqs.map((faq, i) => (
                <div
                  key={i}
                  className="border-b"
                  style={{ borderColor: "#d7d0c4" }}
                  data-testid={`faq-service-${i}`}
                >
                  <button
                    className={`group flex w-full items-center justify-between text-left focus:outline-none ${config.slug === "gates" ? "py-5" : "py-8"}`}
                    onClick={() => setOpenFaq(openFaq === i ? null : i)}
                  >
                    <span
                      className="pr-8 text-lg font-bold transition-colors group-hover:text-[#c87c3e] md:text-xl"
                      style={{ color: "#292a26" }}
                    >
                      {faq.question}
                    </span>
                    <span
                      className="flex-shrink-0 rounded-full p-2 transition-colors group-hover:bg-[#d7d0c4]"
                      style={{ background: "#e8e1d7", color: "#c87c3e" }}
                    >
                      {openFaq === i ? (
                        <Minus size={18} strokeWidth={2.5} />
                      ) : (
                        <Plus size={18} strokeWidth={2.5} />
                      )}
                    </span>
                  </button>
                  <div
                    className={`overflow-hidden transition-all duration-300 ${
                      openFaq === i ? "max-h-40 pb-8 opacity-100" : "max-h-0 opacity-0"
                    }`}
                  >
                    <p className="text-base leading-relaxed md:w-5/6" style={{ color: "#68645d" }}>
                      {faq.answer}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      ) : null}

      {/* ── FINAL BAND ───────────────────────────────────────────────────── */}
      <section
        className={`relative border-t px-8 md:px-12 lg:px-20 ${config.slug === "gates" ? "py-16 lg:py-20" : "py-32"}`}
        style={{ borderColor: "#292a26", background: "#f2eee6" }}
        data-testid="section-service-final-cta"
      >
        <div className="mx-auto flex max-w-4xl flex-col items-center text-center">
          <h2
            className={`${config.slug === "gates" ? "mb-8" : "mb-12"} italic`}
            style={{
              fontFamily: "Georgia, 'Times New Roman', serif",
              fontSize: "clamp(40px, 5vw, 64px)",
              color: "#292a26",
            }}
          >
            {labels.finalTitle}
          </h2>
          <div className="flex items-center gap-8">
            <a
              href={phoneHref}
              onClick={handlePhoneClick}
              className="border-b border-transparent pb-1 text-[11px] font-bold uppercase tracking-[0.2em] transition-colors hover:border-[#c87c3e] hover:text-[#a86530]"
              style={{ color: "#c87c3e" }}
              data-testid="link-service-final-call"
            >
              <span className="inline-flex items-center gap-2">
                <Phone className="h-4 w-4" />
                {labels.callEstimate}
              </span>
               <span className="mt-2 block font-sans text-xs font-semibold tabular-nums tracking-[0.04em] text-[#68645d]">{displayPhone}</span>
            </a>
            <div className="h-1.5 w-1.5 rounded-full" style={{ background: "#d7d0c4" }} />
            {config.slug === "gates" ? (
              <a
                href="#gate-hero-quote"
                className="border-b border-transparent pb-1 text-[11px] font-bold uppercase tracking-[0.2em] transition-colors hover:border-[#c87c3e] hover:text-[#a86530]"
                style={{ color: "#c87c3e" }}
              >
                {labels.startProject}
              </a>
            ) : (
              <Link
                href={config.portfolioHref ?? "/portfolio"}
                className="border-b border-transparent pb-1 text-[11px] font-bold uppercase tracking-[0.2em] transition-colors hover:border-[#c87c3e] hover:text-[#a86530]"
                style={{ color: "#c87c3e" }}
              >
                {labels.viewGallery}
              </Link>
            )}
          </div>
        </div>
      </section>

    </div>
  );
}
