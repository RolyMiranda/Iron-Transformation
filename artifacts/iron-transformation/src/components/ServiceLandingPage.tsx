import { useMemo, useState, type FormEvent } from "react";
import { Link } from "wouter";
import { useTranslation } from "react-i18next";
import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  Check,
  ChevronDown,
  Clock3,
  Compass,
  Hammer,
  Mail,
  MapPin,
  MessageSquare,
  Phone,
  Ruler,
  ShieldCheck,
  Sparkles,
  X,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { Input } from "@/components/ui/input";
import { useSEO } from "@/hooks/useSEO";
import { trackEvent } from "@/lib/analytics";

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
}

export interface ServiceProject {
  id: string | number;
  title: string;
  imageUrl: string;
  alt?: string;
  location?: string;
  type?: string;
  description?: string;
  featured?: boolean;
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
}

export interface ServiceQuoteLead {
  name: string;
  email: string;
  phone: string;
  city: string;
  projectDetails: string;
  serviceSlug: string;
  source: string;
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
    title: "Free site visit",
    description: "We review the opening, sight lines, structure, and the way your property is actually used.",
  },
  {
    number: "02",
    title: "Clear quote",
    description: "Our studio turns your references into a measured design with the right scale, rhythm, and finish.",
  },
  {
    number: "03",
    title: "Professional installation",
    description: "We fabricate, finish, and install cleanly, checking every line before we leave your property.",
  },
];

const FALLBACK_AREAS = [
  "Clearwater",
  "Tampa",
  "St. Petersburg",
  "Sarasota",
  "Orlando",
  "Fort Myers",
  "Naples",
  "Miami",
];

function SectionMarker({ children }: { children: string }) {
  return (
    <div className="mb-5 flex items-center gap-3 text-[10px] font-bold uppercase tracking-[0.24em] text-primary" data-testid="text-section-marker">
      <span className="h-px w-8 bg-primary" />
      <span>{children}</span>
    </div>
  );
}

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
  const labels = {
    licensed: isSpanish ? "Licenciado y asegurado" : "Licensed & insured",
    response: isSpanish ? "Respondemos en 24 horas" : "Replies within 24 hours",
    measured: isSpanish ? "Medido en Florida" : "Measured in Florida",
    selectedWork: isSpanish ? "Proyectos seleccionados" : "Selected work",
    allProjects: isSpanish ? "Ver el portfolio completo" : "See the full portfolio",
    processMarker: isSpanish ? "Cómo toma forma" : "How it takes shape",
    processIntro: isSpanish
      ? "Un proceso claro mantiene el trabajo personal, los detalles precisos y la instalación tranquila."
      : "A clear process keeps the work personal, the details sharp, and the installation calm.",
    territoryMarker: isSpanish ? "Hecho para Florida" : "Made for Florida",
    formMarker: isSpanish ? "Comencemos la conversación" : "Start a conversation",
    formIntro: isSpanish
      ? "Cuéntanos dónde está el proyecto y qué imaginas. Una persona real del estudio te responderá con los próximos pasos."
      : "Tell us where the project is and what you are imagining. A real person from the studio will follow up with useful next steps.",
    callEstimate: isSpanish ? "Llama para una cotización gratis" : "Call for a free estimate",
    textPhotos: isSpanish ? "Envíanos fotos por mensaje" : "Text us photos",
    textPhotosShort: isSpanish ? "Enviar fotos por SMS" : "Text us photos",
    talkToStudio: isSpanish ? "Habla con el estudio" : "Talk to the studio",
    bbb: isSpanish ? "Perfil empresarial en BBB" : "BBB Business Profile",
    mobileCall: isSpanish ? "Llamar" : "Call",
    mobileText: isSpanish ? "Texto" : "Text",
    mobileQuote: isSpanish ? "Cotizar" : "Quote",
    projectBrief: isSpanish ? "Resumen del proyecto" : "Project brief",
    projectBriefSub: isSpanish ? "Sin presión. Un buen lugar para comenzar." : "No pressure. Just a good place to begin.",
    name: isSpanish ? "Nombre" : "Name",
    email: isSpanish ? "Correo electrónico" : "Email",
    phone: isSpanish ? "Teléfono" : "Phone",
    city: isSpanish ? "Ciudad" : "City",
    building: isSpanish ? "¿Qué estás construyendo?" : "What are you building?",
    error: isSpanish ? "Algo salió mal. Intenta de nuevo o llama directamente al estudio." : "Something went wrong. Please try again or call the studio directly.",
    noCommitment: isSpanish ? "Al enviar este formulario, solicitas una conversación, no asumes un compromiso." : "By sending this form, you're asking for a conversation, not a commitment.",
    sending: isSpanish ? "Enviando resumen..." : "Sending brief...",
    submit: isSpanish ? "Enviar resumen del proyecto" : "Send project brief",
    successTitle: isSpanish ? "Tu proyecto ya está en nuestro banco." : "Your project is on our bench.",
    successBody: isSpanish ? "Revisaremos los detalles y te responderemos pronto." : "We'll review the details and get back to you shortly.",
    sendAnother: isSpanish ? "Enviar otra solicitud" : "Send another request",
    faqMarker: isSpanish ? "Buenas preguntas" : "Good questions",
    faqTitle: isSpanish ? "Antes de medir." : "Before we measure.",
    finalKicker: isSpanish ? "El siguiente detalle importa" : "The next detail matters",
    finalTitle: isSpanish ? "Un buen trabajo de hierro comienza con una buena conversación." : "Good ironwork starts with a good conversation.",
    call: isSpanish ? "Llamar" : "Call",
     servicePromise: isSpanish ? "Diseño, fabricación e instalación en un solo estudio." : "Design, fabrication, and installation from one accountable studio.",
     heroNote: isSpanish ? "Visita al sitio gratis · Cotización clara · Sin compromiso" : "Free site visit · Clear estimate · No commitment",
     quoteCta: isSpanish ? "Solicitar cotización" : "Request an estimate",
     workCta: isSpanish ? "Ver proyectos reales" : "See real projects",
     overviewMarker: isSpanish ? "Lo que resolvemos" : "What we solve",
     overviewTitle: isSpanish ? "Hierro que trabaja tan bien como se ve." : "Ironwork that works as well as it looks.",
     overviewIntro: isSpanish ? "Cada proyecto empieza con el uso real de tu propiedad: cómo se llega, cómo se abre, qué debe proteger y qué debe durar." : "Every project starts with how your property is actually used: how people arrive, what opens, what needs protecting, and what needs to last.",
     workIntro: isSpanish ? "Una selección de trabajos fabricados e instalados por nuestro equipo en Florida." : "A selection of work fabricated and installed by our Florida team.",
     viewProject: isSpanish ? "Ver el proyecto" : "View project",
     projectsTitle: isSpanish ? "Hecho para" : "Built for",
     projectsTitleAccent: isSpanish ? "el lugar." : "the place.",
     proofMarker: isSpanish ? "Razones para confiar" : "Reasons to trust",
     proofTitle: isSpanish ? "Un equipo serio para un detalle que vas a ver todos los días." : "A serious team for a detail you will see every day.",
     processTitle: isSpanish ? "De la primera medida a la última soldadura." : "From first measure to final weld.",
     processAside: isSpanish ? "Sin capas innecesarias. Una persona responsable, un alcance claro y comunicación útil en cada paso." : "No unnecessary layers. One accountable team, a clear scope, and useful communication at every step.",
     territoryIntro: isSpanish ? "Atendemos hogares, constructores y propiedades comerciales en todo Florida desde nuestro taller en el área de Clearwater." : "We work with homeowners, builders, and commercial properties across Florida from our Clearwater-area studio.",
     territoryTitle: isSpanish ? "Manos locales. Alcance amplio." : "Local hands. Wide reach.",
     areaNote: isSpanish ? "¿No ves tu ciudad? Llámanos. Revisamos cada proyecto según su alcance y ubicación." : "Do not see your city? Call us. We review every project based on its scope and location.",
     directLabel: isSpanish ? "Habla con una persona real" : "Talk to a real person",
     formTitle: isSpanish ? "Demos el primer paso correcto." : "Let’s make the right first move.",
     finalSupport: isSpanish ? "Comparte una foto, un plano o simplemente una idea." : "Send a photo, a plan, or simply an idea.",
     cityPlaceholder: isSpanish ? "¿Dónde está el proyecto?" : "Where is the project?",
     detailsPlaceholder: isSpanish ? `Cuéntanos un poco sobre tu proyecto de ${config.title.toLowerCase()}...` : `A little about your ${config.title.toLowerCase()} project...`,
  };
  const [openFaq, setOpenFaq] = useState<number | null>(null);
  const [formState, setFormState] = useState({
    name: "",
    email: "",
    phone: "",
    city: "",
    projectDetails: "",
  });
  const [formStatus, setFormStatus] = useState<"idle" | "sending" | "success" | "error">("idle");

  const heroProject = useMemo(
    () => projects.find((project) => project.featured) ?? projects[0],
    [projects],
  );
  const galleryProjects = useMemo(
    () => projects.filter((project) => project.id !== heroProject?.id),
    [projects, heroProject],
  );
  const process = config.process?.length
    ? config.process
    : isSpanish
      ? [
          {
            number: "01",
            title: "Visita gratis al sitio",
            description: "Revisamos la abertura, las líneas de vista, la estructura y la forma real en que usas tu propiedad.",
          },
          {
            number: "02",
            title: "Cotización clara",
            description: "Convertimos tus referencias en un diseño medido con la escala, el ritmo y el acabado correctos.",
          },
          {
            number: "03",
            title: "Instalación profesional",
            description: "Fabricamos, terminamos e instalamos con cuidado, revisando cada línea antes de terminar el trabajo.",
          },
        ]
      : FALLBACK_PROCESS;
  const areas = config.serviceAreas?.length ? config.serviceAreas : FALLBACK_AREAS;
  const phoneHref = `tel:${businessProfile.businessPhone.replace(/[^\d+]/g, "")}`;
  const smsHref = `sms:${businessProfile.businessPhone.replace(/[^\d+]/g, "")}?body=${encodeURIComponent(
    `Hi, I am interested in ${config.title}. I would like to send photos of my project.`,
  )}`;
  const pageCanonical = `${businessProfile.siteUrl.replace(/\/$/, "")}/${sourceSlug.replace(/^\/+/, "")}`;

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

  const handleSmsClick = () => {
    trackEvent("sms_click", { page_source: sourceSlug, service: config.slug });
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormStatus("sending");
    const lead: ServiceQuoteLead = { ...formState, serviceSlug: config.slug, source: sourceSlug };

    try {
      await onSubmit?.(lead);
      trackEvent("quote_submitted", { page_source: sourceSlug, service: config.slug });
      setFormStatus("success");
    } catch {
      setFormStatus("error");
    }
  };

  const updateForm = (field: keyof typeof formState, value: string) => {
    setFormState((current) => ({ ...current, [field]: value }));
    if (formStatus !== "idle") setFormStatus("idle");
  };

  return (
    <div className="min-h-[100dvh] overflow-hidden bg-background pb-16 text-foreground md:pb-0" dir={i18n.dir()} data-testid={`service-page-${config.slug}`}>
      <section className="relative border-b border-border pt-24 md:pt-32" data-testid="section-service-hero">
        <div className="pointer-events-none absolute inset-x-0 top-0 h-72 bg-[linear-gradient(115deg,hsl(var(--background))_0%,hsl(var(--background))_52%,hsl(var(--primary)/.1)_100%)]" />
        <div className="container relative mx-auto px-6 md:px-12">
          <div className="grid gap-10 lg:grid-cols-[0.88fr_1.12fr] lg:items-center lg:gap-16">
            <div className="max-w-2xl">
              <div className="mb-6 flex flex-wrap items-center gap-3 text-[10px] font-bold uppercase tracking-[0.18em] text-primary" data-testid="text-service-eyebrow">
                <span className="inline-flex items-center gap-3 border border-primary/40 bg-primary/5 px-3 py-2 tracking-[0.22em]">
                  <span className="h-1.5 w-1.5 bg-primary" />
                  {config.eyebrow}
                </span>
                <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                  <MapPin className="h-3.5 w-3.5 text-primary" />
                  {businessProfile.serviceArea || "Florida"}
                </span>
              </div>
              <h1 className="max-w-3xl text-[3.25rem] font-display font-bold uppercase leading-[0.88] tracking-[-0.065em] sm:text-6xl md:text-7xl lg:text-[5.6rem]" data-testid="text-service-title">
                {config.title}
                {config.titleAccent && <><br /><span className="text-primary">{config.titleAccent}</span></>}
              </h1>
              <p className="mt-7 max-w-xl text-lg font-light leading-relaxed text-foreground/80 md:text-xl" data-testid="text-service-intro">{config.intro}</p>
              <p className="mt-4 flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.16em] text-muted-foreground">
                <Check className="h-4 w-4 text-primary" /> {labels.servicePromise}
              </p>
              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                <a href={phoneHref} onClick={handlePhoneClick} className="group inline-flex min-h-14 w-full items-center justify-center gap-3 bg-primary px-7 text-[11px] font-bold uppercase tracking-[0.18em] text-primary-foreground transition-colors hover:bg-primary/90 sm:w-auto" data-testid="link-service-request-estimate">
                  <Phone className="h-4 w-4" /> {labels.callEstimate}
                  <ArrowRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1" />
                </a>
                <a href="#request-estimate" onClick={() => trackEvent("quote_started", { page_source: sourceSlug, service: config.slug })} className="group inline-flex min-h-14 w-full items-center justify-center gap-3 border border-border px-7 text-[11px] font-bold uppercase tracking-[0.18em] transition-colors hover:border-primary hover:text-primary sm:w-auto" data-testid="link-service-request-form">
                  {labels.quoteCta} <ArrowDownRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1 group-hover:translate-y-1" />
                </a>
              </div>
              <div className="mt-5 flex flex-col gap-2 border-l-2 border-primary bg-primary/5 px-4 py-3 sm:flex-row sm:items-center sm:gap-5" data-testid="service-hero-callout">
                <a href={phoneHref} onClick={handlePhoneClick} className="inline-flex items-center gap-2 font-display text-xl font-bold tracking-tight transition-colors hover:text-primary" data-testid="link-service-hero-phone">
                  <Phone className="h-4 w-4 text-primary" /> {businessProfile.businessPhone}
                </a>
                <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-muted-foreground">{labels.heroNote}</span>
              </div>
              <div className="mt-7 flex flex-wrap gap-x-5 gap-y-3 text-[10px] font-bold uppercase tracking-[0.14em] text-muted-foreground">
                <span className="inline-flex items-center gap-2" data-testid="text-service-licensed"><ShieldCheck className="h-4 w-4 text-primary" />{businessProfile.licensedLabel ?? labels.licensed}</span>
                <span className="inline-flex items-center gap-2" data-testid="text-service-response"><Clock3 className="h-4 w-4 text-primary" />{businessProfile.responseTime ?? labels.response}</span>
                <a href="https://www.bbb.org/us/fl/clearwater/profile/metal-fabrication/iron-transformation-llc-0653-90377330" target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 text-foreground transition-colors hover:text-primary" aria-label={labels.bbb} data-testid="link-service-bbb-profile">
                  <ShieldCheck className="h-4 w-4 text-primary" /> {labels.bbb} <ArrowUpRight className="h-3.5 w-3.5" />
                </a>
              </div>
            </div>

            <div className="relative" data-testid="media-service-hero">
              <div className="relative aspect-[1.02] overflow-hidden border border-border bg-secondary sm:aspect-[1.25] lg:aspect-[0.96]">
                {heroProject ? (
                  <img src={heroProject.imageUrl} alt={heroProject.alt ?? heroProject.title} className="h-full w-full object-cover grayscale-[14%] transition-transform duration-700 hover:scale-[1.03] hover:grayscale-0" data-testid={`img-service-hero-${heroProject.id}`} />
                ) : (
                  <div className="flex h-full items-center justify-center p-8 text-center text-sm text-muted-foreground" data-testid="empty-service-hero">{t("serviceLanding.noHero", { defaultValue: "Project photography is being prepared." })}</div>
                )}
                <div className="pointer-events-none absolute left-4 top-4 h-16 w-16 border-l-4 border-t-4 border-primary md:left-6 md:top-6 md:h-24 md:w-24" />
              </div>
              {heroProject && (
                <div className="relative -mt-1 border border-foreground bg-foreground p-5 text-background sm:-mt-10 sm:ml-10 sm:mr-6 sm:p-6">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                      <div className="text-[9px] font-bold uppercase tracking-[0.22em] text-primary">{heroProject.type ?? config.eyebrow}</div>
                      <div className="mt-2 font-display text-2xl font-bold uppercase leading-tight tracking-tight md:text-3xl" data-testid="text-service-hero-project">{heroProject.title}</div>
                    </div>
                    {heroProject.location && <div className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-widest text-background/70"><MapPin className="h-3.5 w-3.5 text-primary" />{heroProject.location}</div>}
                  </div>
                  {heroProject.description && <p className="mt-3 max-w-xl text-sm leading-6 text-background/75">{heroProject.description}</p>}
                  <Link href={config.portfolioHref ?? "/portfolio"} className="group mt-5 inline-flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.17em] text-primary" data-testid="link-service-view-work">
                    {config.secondaryCtaLabel ?? labels.workCta} <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
                  </Link>
                </div>
              )}
            </div>
          </div>
        </div>
        <div className="container mx-auto mt-12 px-6 md:px-12">
          <div className="grid grid-cols-2 border-t border-border md:grid-cols-4" data-testid="section-service-proof">
            {(config.proofStats?.length ? config.proofStats : [{ value: "500+", label: "Florida projects" }, { value: "24 hr", label: "Typical reply" }, { value: "01", label: "Dedicated project lead" }, { value: "4.9 / 5", label: "Client rating" }]).map((stat) => (
              <div key={stat.label} className="border-r border-border px-4 py-6 first:pl-0 last:border-r-0 md:px-7 md:py-8" data-testid={`stat-service-${stat.label.toLowerCase().replace(/\W+/g, "-")}`}>
                <div className="font-display text-2xl font-bold tracking-tight text-primary md:text-3xl">{stat.value}</div>
                <div className="mt-2 text-[9px] font-bold uppercase tracking-[0.16em] text-muted-foreground">{stat.label}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="border-b border-border bg-card py-20 md:py-28" data-testid="section-service-introduction">
        <div className="container mx-auto px-6 md:px-12">
          <div className="grid gap-10 lg:grid-cols-[0.68fr_1.32fr] lg:gap-20">
            <div>
              <SectionMarker>{config.heroKicker ?? labels.overviewMarker}</SectionMarker>
              <h2 className="max-w-md text-4xl font-display font-bold uppercase leading-[0.94] tracking-[-0.05em] md:text-6xl" data-testid="text-service-description-title">{labels.overviewTitle}</h2>
              <p className="mt-6 max-w-sm text-sm leading-7 text-muted-foreground">{labels.overviewIntro}</p>
              <div className="mt-8 inline-flex items-center gap-3 border border-border bg-background px-4 py-3 text-[10px] font-bold uppercase tracking-[0.16em] text-muted-foreground"><Ruler className="h-4 w-4 text-primary" /> {labels.measured}</div>
            </div>
            <div>
              <p className="max-w-3xl border-l-2 border-primary pl-5 text-xl font-light leading-relaxed text-foreground/80 md:text-2xl">{config.description}</p>
              <div className="mt-10 grid gap-3 sm:grid-cols-2">
                {config.serviceFeatures.map((feature, index) => {
                  const Icon = feature.icon ?? [Hammer, Ruler, ShieldCheck, Sparkles][index % 4];
                  return (
                    <div key={feature.title} className="group border border-border bg-background p-5 transition-all duration-300 hover:-translate-y-1 hover:border-primary" data-testid={`feature-service-${index}`}>
                      <div className="flex items-start justify-between gap-5"><Icon className="h-5 w-5 text-primary transition-transform duration-300 group-hover:-translate-y-1" /><span className="font-display text-2xl font-bold text-primary/25">0{index + 1}</span></div>
                      <h3 className="mt-6 font-display text-lg font-bold uppercase tracking-tight">{feature.title}</h3>
                      <p className="mt-2 text-sm leading-6 text-muted-foreground">{feature.description}</p>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="bg-background py-20 md:py-28" data-testid="section-service-projects">
        <div className="container mx-auto px-6 md:px-12">
          <div className="mb-10 flex flex-col justify-between gap-5 border-b border-border pb-8 md:mb-12 md:flex-row md:items-end">
            <div>
              <SectionMarker>{labels.selectedWork}</SectionMarker>
              <h2 className="text-5xl font-display font-bold uppercase leading-[0.88] tracking-[-0.06em] md:text-7xl" data-testid="text-service-projects-title">{labels.projectsTitle}<br /><span className="text-primary">{labels.projectsTitleAccent}</span></h2>
              <p className="mt-5 max-w-lg text-sm leading-6 text-muted-foreground">{labels.workIntro}</p>
            </div>
            <Link href={config.portfolioHref ?? "/portfolio"} className="group inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.18em] text-primary" data-testid="link-service-all-projects">{labels.allProjects}<ArrowUpRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1 group-hover:-translate-y-1" /></Link>
          </div>
          {projects.length ? (
            <div className="grid gap-4 md:grid-cols-12">
              {[heroProject, ...galleryProjects.slice(0, 4)].filter(Boolean).map((project, index) => {
                if (!project) return null;
                const featured = index === 0;
                return (
                  <Link key={project.id} href={config.portfolioHref ?? "/portfolio"} className={`group flex flex-col overflow-hidden border border-border bg-card text-left transition-shadow duration-300 hover:shadow-[8px_8px_0_hsl(var(--primary)/.18)] ${featured ? "md:col-span-7" : "md:col-span-5"}`} data-testid={`link-project-${project.id}`}>
                    <div className={`${featured ? "aspect-[1.35] md:aspect-[1.18]" : "aspect-[1.28]"} overflow-hidden bg-secondary`}>
                      <img src={project.imageUrl} alt={project.alt ?? project.title} className="h-full w-full object-cover grayscale-[20%] transition-transform duration-700 group-hover:scale-105 group-hover:grayscale-0" data-testid={`img-project-${project.id}`} />
                    </div>
                    <div className={`flex flex-1 flex-col ${featured ? "p-6 md:p-7" : "p-5"}`}>
                      <div className="text-[9px] font-bold uppercase tracking-[0.2em] text-primary">{project.type ?? config.eyebrow}</div>
                      <div className={`${featured ? "text-2xl md:text-3xl" : "text-xl"} mt-2 font-display font-bold uppercase leading-tight tracking-tight`}>{project.title}</div>
                      {project.description && <p className="mt-3 line-clamp-3 text-sm leading-6 text-muted-foreground">{project.description}</p>}
                      <div className="mt-auto flex flex-wrap items-center justify-between gap-3 pt-5">
                        {project.location ? <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-widest text-muted-foreground"><MapPin className="h-3.5 w-3.5 text-primary" />{project.location}</span> : <span />}
                        <span className="inline-flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.16em] text-primary">{labels.viewProject}<ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" /></span>
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>
          ) : <div className="border border-dashed border-border py-20 text-center text-sm text-muted-foreground" data-testid="empty-service-projects">{t("serviceLanding.noProjects", { defaultValue: "New project photography will appear here soon." })}</div>}
        </div>
      </section>

      <section className="section-dark border-y border-border py-20 md:py-28" data-testid="section-service-process">
        <div className="container mx-auto px-6 md:px-12">
          <div className="grid gap-12 lg:grid-cols-[0.72fr_1.28fr] lg:gap-20">
            <div>
              <SectionMarker>{labels.processMarker}</SectionMarker>
              <h2 className="max-w-lg text-5xl font-display font-bold uppercase leading-[0.9] tracking-[-0.055em] md:text-7xl" data-testid="text-service-process-title">{labels.processTitle}</h2>
              <p className="mt-7 max-w-sm text-sm leading-7 text-muted-foreground">{labels.processAside}</p>
              <div className="mt-8 inline-flex items-center gap-3 border border-primary/40 px-4 py-3 text-[10px] font-bold uppercase tracking-[0.16em] text-primary"><ShieldCheck className="h-4 w-4" /> {labels.licensed}</div>
            </div>
            <div className="border-y border-border">
              {process.map((step, index) => (
                <div key={`${step.title}-${index}`} className="group grid gap-5 border-b border-border py-7 last:border-b-0 sm:grid-cols-[5rem_1fr] sm:gap-8 md:py-8" data-testid={`process-service-step-${index + 1}`}>
                  <div className="font-display text-4xl font-bold leading-none text-primary/45 transition-colors duration-300 group-hover:text-primary">{step.number ?? String(index + 1).padStart(2, "0")}</div>
                  <div><h3 className="font-display text-xl font-bold uppercase tracking-tight text-background">{step.title}</h3><p className="mt-2 max-w-xl text-sm leading-6 text-muted-foreground">{step.description}</p></div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="bg-card py-20 md:py-24" data-testid="section-service-territory">
        <div className="container mx-auto px-6 md:px-12">
          <div className="grid gap-10 lg:grid-cols-[0.72fr_1.28fr] lg:items-center lg:gap-20">
            <div>
              <SectionMarker>{labels.territoryMarker}</SectionMarker>
              <h2 className="max-w-md text-4xl font-display font-bold uppercase leading-[0.92] tracking-[-0.05em] md:text-6xl" data-testid="text-service-territory-title">{labels.territoryTitle}</h2>
              <p className="mt-6 max-w-md text-sm leading-7 text-muted-foreground">{labels.territoryIntro}</p>
              <div className="mt-7 flex flex-col gap-3 text-sm">
                <a href={phoneHref} onClick={handlePhoneClick} className="group inline-flex items-center gap-3 font-bold transition-colors hover:text-primary" data-testid="link-service-territory-phone"><span className="flex h-9 w-9 items-center justify-center border border-primary/50 text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground"><Phone className="h-4 w-4" /></span>{businessProfile.businessPhone}</a>
                <div className="inline-flex items-center gap-3 text-muted-foreground"><span className="flex h-9 w-9 items-center justify-center border border-border text-primary"><Clock3 className="h-4 w-4" /></span>{businessProfile.businessHours}</div>
                <div className="inline-flex items-center gap-3 text-muted-foreground"><span className="flex h-9 w-9 items-center justify-center border border-border text-primary"><Compass className="h-4 w-4" /></span>{businessProfile.businessAddress}</div>
                <a href={`mailto:${businessProfile.email}`} className="inline-flex items-center gap-3 text-muted-foreground transition-colors hover:text-primary"><span className="flex h-9 w-9 items-center justify-center border border-border text-primary"><Mail className="h-4 w-4" /></span>{businessProfile.email}</a>
              </div>
            </div>
            <div>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4" data-testid="list-service-areas">
                {areas.map((area) => <div key={area} className="flex min-h-24 flex-col justify-between border border-border bg-background p-4 transition-colors duration-300 hover:border-primary" data-testid={`area-service-${area.toLowerCase().replace(/\W+/g, "-")}`}><Compass className="h-4 w-4 text-primary" /><span className="text-xs font-bold uppercase tracking-[0.1em]">{area}</span></div>)}
              </div>
              <p className="mt-4 text-xs uppercase tracking-wide text-muted-foreground">{labels.areaNote}</p>
            </div>
          </div>
        </div>
      </section>

      <section id="request-estimate" className="relative border-t border-border py-20 md:py-28" data-testid="section-service-request">
        <div className="container relative mx-auto px-6 md:px-12">
          <div className="grid gap-12 lg:grid-cols-[0.72fr_1.28fr] lg:gap-20">
            <div>
              <SectionMarker>{labels.formMarker}</SectionMarker>
              <h2 className="max-w-lg text-5xl font-display font-bold uppercase leading-[0.88] tracking-[-0.06em] md:text-7xl" data-testid="text-service-form-title">{labels.formTitle}</h2>
              <p className="mt-7 max-w-sm text-sm leading-7 text-muted-foreground">{labels.formIntro}</p>
              <div className="mt-8 border border-primary/30 bg-primary/5 p-5" data-testid="card-service-direct-contact">
                <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-primary">{labels.directLabel}</div>
                <a href={phoneHref} onClick={handlePhoneClick} className="mt-3 flex items-center gap-3 font-display text-2xl font-bold tracking-tight transition-colors hover:text-primary" data-testid="link-service-form-phone"><Phone className="h-5 w-5 text-primary" />{businessProfile.businessPhone}</a>
                <a href={smsHref} onClick={handleSmsClick} className="mt-3 inline-flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.16em] text-muted-foreground transition-colors hover:text-primary" data-testid="link-service-form-sms"><MessageSquare className="h-3.5 w-3.5 text-primary" />{labels.textPhotos}</a>
                 <a href={`mailto:${businessProfile.email}`} className="mt-3 block text-sm text-muted-foreground transition-colors hover:text-primary">{businessProfile.email}</a>
                <p className="mt-4 border-t border-primary/20 pt-4 text-xs leading-5 text-muted-foreground">{labels.finalSupport}</p>
              </div>
            </div>
            <div className="relative">
              {formStatus === "success" ? (
                <div className="border border-primary/50 bg-primary/5 p-8 md:p-12" data-testid="status-service-form-success">
                  <div className="flex h-12 w-12 items-center justify-center bg-primary text-primary-foreground"><Check className="h-6 w-6" /></div>
                  <h3 className="mt-8 text-3xl font-display font-bold uppercase tracking-tight">{labels.successTitle}</h3>
                  <p className="mt-4 max-w-md leading-7 text-muted-foreground">{labels.successBody}</p>
                  <button type="button" onClick={() => setFormStatus("idle")} className="mt-8 text-[11px] font-bold uppercase tracking-[0.16em] text-primary underline decoration-primary/40 underline-offset-8" data-testid="button-service-form-reset">{labels.sendAnother}</button>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="border border-border bg-card p-6 md:p-10" data-testid="form-service-request">
                  <div className="mb-8 flex items-start justify-between gap-6 border-b border-border pb-6"><div><div className="text-[10px] font-bold uppercase tracking-[0.2em] text-primary">{labels.projectBrief}</div><p className="mt-2 text-sm text-muted-foreground">{labels.projectBriefSub}</p></div><Sparkles className="h-5 w-5 shrink-0 text-primary" /></div>
                  <div className="grid gap-6 sm:grid-cols-2">
                    <label className="space-y-2"><span className="text-[10px] font-bold uppercase tracking-[0.16em] text-muted-foreground">{labels.name}</span><Input required value={formState.name} onChange={(event) => updateForm("name", event.target.value)} className="h-12 rounded-none border-border bg-background focus-visible:ring-primary" placeholder={labels.name} data-testid="input-service-name" /></label>
                    <label className="space-y-2"><span className="text-[10px] font-bold uppercase tracking-[0.16em] text-muted-foreground">{labels.email}</span><Input required type="email" value={formState.email} onChange={(event) => updateForm("email", event.target.value)} className="h-12 rounded-none border-border bg-background focus-visible:ring-primary" placeholder="you@example.com" data-testid="input-service-email" /></label>
                    <label className="space-y-2"><span className="text-[10px] font-bold uppercase tracking-[0.16em] text-muted-foreground">{labels.phone}</span><Input required type="tel" value={formState.phone} onChange={(event) => updateForm("phone", event.target.value)} className="h-12 rounded-none border-border bg-background focus-visible:ring-primary" placeholder="(813) 000-0000" data-testid="input-service-phone" /></label>
                    <label className="space-y-2"><span className="text-[10px] font-bold uppercase tracking-[0.16em] text-muted-foreground">{labels.city}</span><Input required value={formState.city} onChange={(event) => updateForm("city", event.target.value)} className="h-12 rounded-none border-border bg-background focus-visible:ring-primary" placeholder={labels.cityPlaceholder} data-testid="input-service-city" /></label>
                  </div>
                  <label className="mt-6 block space-y-2"><span className="text-[10px] font-bold uppercase tracking-[0.16em] text-muted-foreground">{labels.building}</span><textarea required value={formState.projectDetails} onChange={(event) => updateForm("projectDetails", event.target.value)} className="min-h-32 w-full resize-y border border-border bg-background px-3 py-3 text-sm outline-none transition-colors placeholder:text-muted-foreground/60 focus:border-primary focus:ring-1 focus:ring-primary" placeholder={labels.detailsPlaceholder} data-testid="textarea-service-details" /></label>
                  {formStatus === "error" && <div className="mt-5 flex items-center gap-2 border border-destructive/40 bg-destructive/5 px-3 py-3 text-xs text-destructive" data-testid="status-service-form-error"><X className="h-4 w-4" /> {labels.error}</div>}
                  <div className="mt-7 flex flex-col items-start justify-between gap-5 border-t border-border pt-6 sm:flex-row sm:items-center"><p className="max-w-xs text-[10px] leading-5 text-muted-foreground">{labels.noCommitment}</p><button type="submit" disabled={formStatus === "sending"} className="group inline-flex min-h-14 w-full items-center justify-center gap-3 bg-primary px-7 text-[11px] font-bold uppercase tracking-[0.18em] text-primary-foreground transition-colors hover:bg-primary/90 disabled:cursor-wait disabled:opacity-60 sm:w-auto" data-testid="button-service-submit">{formStatus === "sending" ? labels.sending : labels.submit}<ArrowRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1" /></button></div>
                </form>
              )}
            </div>
          </div>
        </div>
      </section>

      {config.faqs?.length ? (
        <section className="border-t border-border bg-card py-20 md:py-28" data-testid="section-service-faq">
          <div className="container mx-auto max-w-5xl px-6 md:px-12">
            <div className="grid gap-10 lg:grid-cols-[0.65fr_1.35fr] lg:gap-20">
              <div><SectionMarker>{labels.faqMarker}</SectionMarker><h2 className="text-4xl font-display font-bold uppercase tracking-[-0.05em] md:text-6xl" data-testid="text-service-faq-title">{labels.faqTitle}</h2></div>
              <div className="border-t border-border">
                {config.faqs.map((faq, index) => {
                  const isOpen = openFaq === index;
                  return <div key={faq.question} className="border-b border-border" data-testid={`faq-service-${index}`}><button type="button" onClick={() => setOpenFaq(isOpen ? null : index)} aria-expanded={isOpen} aria-controls={`faq-answer-${index}`} className="flex w-full items-center justify-between gap-6 py-6 text-left font-display text-lg font-bold uppercase tracking-tight transition-colors hover:text-primary" data-testid={`button-faq-service-${index}`}><span>{faq.question}</span><ChevronDown className={`h-5 w-5 shrink-0 text-primary transition-transform duration-300 ${isOpen ? "rotate-180" : ""}`} /></button><div id={`faq-answer-${index}`} className={`grid transition-[grid-template-rows,opacity] duration-300 ${isOpen ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"}`}><div className="overflow-hidden"><p className="max-w-2xl pb-6 pr-10 text-sm leading-7 text-muted-foreground">{faq.answer}</p></div></div></div>;
                })}
              </div>
            </div>
          </div>
        </section>
      ) : null}

      <section className="relative overflow-hidden border-t border-primary/30 bg-primary py-16 text-primary-foreground md:py-20" data-testid="section-service-final-cta">
        <div className="pointer-events-none absolute -right-12 -top-20 font-display text-[15rem] font-bold uppercase leading-none opacity-10">IT</div>
        <div className="container relative mx-auto flex flex-col gap-8 px-6 md:flex-row md:items-end md:justify-between md:px-12">
          <div><div className="mb-4 text-[10px] font-bold uppercase tracking-[0.24em] text-primary-foreground/70">{labels.finalKicker}</div><h2 className="max-w-2xl text-4xl font-display font-bold uppercase leading-[0.92] tracking-[-0.04em] md:text-6xl" data-testid="text-service-final-title">{labels.finalTitle}</h2></div>
          <div className="flex shrink-0 flex-col gap-3 sm:flex-row"><a href={phoneHref} onClick={handlePhoneClick} className="group inline-flex min-h-14 items-center justify-center gap-3 border border-primary-foreground/50 px-6 text-[11px] font-bold uppercase tracking-[0.16em] transition-colors hover:bg-primary-foreground hover:text-primary" data-testid="link-service-final-phone"><Phone className="h-4 w-4" /> {labels.call} {businessProfile.businessPhone}</a><a href={smsHref} onClick={handleSmsClick} className="group inline-flex min-h-14 items-center justify-center gap-3 bg-primary-foreground px-6 text-[11px] font-bold uppercase tracking-[0.16em] text-primary transition-colors hover:bg-primary-foreground/90" data-testid="link-service-final-sms"><MessageSquare className="h-4 w-4" /> {labels.textPhotosShort} <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" /></a></div>
        </div>
      </section>

      <div className="fixed bottom-0 left-0 right-0 z-40 grid min-h-16 grid-cols-3 border-t border-primary-foreground/20 bg-foreground text-[10px] font-bold uppercase tracking-[0.12em] text-background shadow-2xl md:hidden" data-testid="bar-service-mobile-contact">
        <a href={phoneHref} onClick={handlePhoneClick} className="flex items-center justify-center gap-1.5 border-r border-background/20 px-2 text-center" data-testid="link-service-mobile-call"><Phone className="h-4 w-4 text-primary" /> {labels.mobileCall}</a>
        <a href={smsHref} onClick={handleSmsClick} className="flex items-center justify-center gap-1.5 border-r border-background/20 px-2 text-center" data-testid="link-service-mobile-text"><MessageSquare className="h-4 w-4 text-primary" /> {labels.mobileText}</a>
        <a href="#request-estimate" onClick={() => trackEvent("quote_started", { page_source: sourceSlug, service: config.slug })} className="flex items-center justify-center gap-1.5 bg-primary px-2 text-center text-primary-foreground" data-testid="link-service-mobile-quote"><ArrowRight className="h-4 w-4" /> {labels.mobileQuote}</a>
      </div>
    </div>
  );
}