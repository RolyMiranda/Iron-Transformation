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
  MapPin,
  MessageSquare,
  Phone,
  Ruler,
  ShieldCheck,
  Sparkles,
  Star,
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

function ArrowButton({
  href,
  children,
  onClick,
  secondary = false,
  testId,
  icon: Icon = ArrowRight,
}: {
  href?: string;
  children: React.ReactNode;
  onClick?: () => void;
  secondary?: boolean;
  testId: string;
  icon?: LucideIcon;
}) {
  const className = `group inline-flex min-h-14 w-full items-center justify-center gap-3 border px-7 text-center text-[11px] font-bold uppercase tracking-[0.18em] transition-all duration-300 sm:w-auto ${
    secondary
      ? "border-border bg-transparent text-foreground hover:border-primary hover:text-primary"
      : "border-primary bg-primary text-primary-foreground hover:bg-primary/90"
  }`;
  const content = (
    <>
      <span>{children}</span>
      <Icon className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1" />
    </>
  );

  if (href) {
    return (
      <Link href={href} className={className} onClick={onClick} data-testid={testId}>
        {content}
      </Link>
    );
  }

  return (
    <button type="button" className={className} onClick={onClick} data-testid={testId}>
      {content}
    </button>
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
  };
  const [selectedProject, setSelectedProject] = useState<ServiceProject | null>(null);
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
  const process = config.process?.length ? config.process : FALLBACK_PROCESS;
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
    <div className="min-h-[100dvh] overflow-hidden bg-background text-foreground" dir={i18n.dir()} data-testid={`service-page-${config.slug}`}>
      {/* Hero: the large image is deliberately allowed to carry the first impression. */}
      <section className="relative border-b border-border pt-28 md:pt-36" data-testid="section-service-hero">
        <div className="pointer-events-none absolute inset-x-0 top-0 h-[34rem] bg-[linear-gradient(115deg,hsl(var(--background))_0%,hsl(var(--background))_48%,hsl(var(--primary)/.07)_100%)]" />
        <div className="container relative mx-auto px-6 md:px-12">
          <div className="grid items-end gap-12 lg:grid-cols-[0.83fr_1.17fr] lg:gap-20">
            <div className="max-w-xl pb-6 md:pb-14">
              <div className="mb-7 flex flex-wrap items-center gap-3 text-[10px] font-bold uppercase tracking-[0.18em] text-primary" data-testid="text-service-eyebrow">
                <span className="inline-flex items-center gap-3 border border-primary/30 bg-primary/5 px-3 py-2 tracking-[0.22em]">
                  <span className="h-1.5 w-1.5 bg-primary" />
                  {config.eyebrow}
                </span>
                <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                  <MapPin className="h-3.5 w-3.5 text-primary" />
                  {businessProfile.serviceArea || "Florida"}
                </span>
              </div>
              <h1 className="max-w-3xl text-[3.35rem] font-display font-bold uppercase leading-[0.92] tracking-[-0.06em] sm:text-6xl md:text-7xl lg:text-[5.7rem]" data-testid="text-service-title">
                {config.title}
                {config.titleAccent && (
                  <>
                    <br />
                    <span className="text-primary">{config.titleAccent}</span>
                  </>
                )}
              </h1>
              <p className="mt-8 max-w-lg text-lg font-light leading-relaxed text-muted-foreground md:text-xl" data-testid="text-service-intro">
                {config.intro}
              </p>
              <div className="mt-9 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
                <ArrowButton
                  href={phoneHref}
                  testId="link-service-request-estimate"
                  onClick={handlePhoneClick}
                  icon={Phone}
                >
                  {labels.callEstimate}
                </ArrowButton>
                <ArrowButton
                  href={phoneHref}
                  secondary
                  testId="link-service-talk-to-studio"
                  onClick={handlePhoneClick}
                  icon={Phone}
                >
                  {labels.talkToStudio}
                </ArrowButton>
              </div>
              <div className="mt-5 flex flex-col gap-2 border-l-2 border-primary bg-primary/5 px-4 py-3 sm:flex-row sm:items-center sm:gap-5" data-testid="service-hero-callout">
                <a href={phoneHref} onClick={handlePhoneClick} className="inline-flex items-center gap-2 font-display text-xl font-bold tracking-tight transition-colors hover:text-primary" data-testid="link-service-hero-phone">
                  <Phone className="h-4 w-4 text-primary" />
                  {businessProfile.businessPhone}
                </a>
                <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-muted-foreground">
                  {isSpanish ? "Visita gratis · Sin compromiso" : "Free site visit · No commitment"}
                </span>
              </div>
              <Link href={config.portfolioHref ?? "/portfolio"} className="group mt-5 inline-flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.18em] text-primary" data-testid="link-service-view-work">
                {config.secondaryCtaLabel ?? t("serviceLanding.viewWork", { defaultValue: "View recent work" })}
                <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
              </Link>
              <div className="mt-8 flex flex-wrap gap-x-5 gap-y-3 text-[10px] font-bold uppercase tracking-[0.16em] text-muted-foreground">
                <span className="inline-flex items-center gap-2" data-testid="text-service-licensed">
                  <ShieldCheck className="h-4 w-4 text-primary" />
                  {businessProfile.licensedLabel ?? labels.licensed}
                </span>
                <span className="inline-flex items-center gap-2" data-testid="text-service-response">
                  <Clock3 className="h-4 w-4 text-primary" />
                  {businessProfile.responseTime ?? labels.response}
                </span>
               <a
                 href="https://www.bbb.org/us/fl/clearwater/profile/metal-fabrication/iron-transformation-llc-0653-90377330"
                 target="_blank"
                 rel="noopener noreferrer"
                 className="inline-flex items-center gap-2 text-foreground transition-colors hover:text-primary"
                 aria-label={labels.bbb}
                 data-testid="link-service-bbb-profile"
               >
                 <ShieldCheck className="h-4 w-4 text-primary" />
                 {labels.bbb}
                 <ArrowUpRight className="h-3.5 w-3.5" />
               </a>
              </div>
            </div>

            <div className="relative min-h-[25rem] md:min-h-[36rem] lg:min-h-[42rem]" data-testid="media-service-hero">
              {heroProject ? (
                <img
                  src={heroProject.imageUrl}
                  alt={heroProject.alt ?? heroProject.title}
                  className="absolute inset-0 h-full w-full object-cover grayscale-[18%] transition-all duration-700 hover:grayscale-0"
                  data-testid={`img-service-hero-${heroProject.id}`}
                />
              ) : (
                <div className="absolute inset-0 flex items-center justify-center border border-dashed border-border bg-card p-8 text-center text-sm text-muted-foreground" data-testid="empty-service-hero">
                  {t("serviceLanding.noHero", { defaultValue: "Project photography is being prepared." })}
                </div>
              )}
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-background/70 via-transparent to-transparent" />
              <div className="pointer-events-none absolute -left-3 -top-3 h-20 w-20 border-l-4 border-t-4 border-primary md:-left-5 md:-top-5 md:h-28 md:w-28" />
              <div className="pointer-events-none absolute -bottom-3 -right-3 h-20 w-20 border-b-4 border-r-4 border-primary md:-bottom-5 md:-right-5 md:h-28 md:w-28" />
              {heroProject && (
                <div className="absolute bottom-5 left-5 right-5 flex items-end justify-between gap-5 border border-white/20 bg-background/85 p-4 backdrop-blur-sm md:bottom-7 md:left-7 md:right-7 md:p-5">
                  <div>
                    <div className="text-[9px] font-bold uppercase tracking-[0.22em] text-primary">{heroProject.type ?? config.eyebrow}</div>
                    <div className="mt-1 font-display text-xl font-bold uppercase tracking-tight" data-testid="text-service-hero-project">{heroProject.title}</div>
                     {heroProject.description && <p className="mt-2 max-w-xl text-xs leading-5 text-muted-foreground">{heroProject.description}</p>}
                  </div>
                  {heroProject.location && (
                    <div className="hidden items-center gap-1.5 text-[10px] uppercase tracking-widest text-muted-foreground sm:flex">
                      <MapPin className="h-3.5 w-3.5 text-primary" />
                      {heroProject.location}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Proof strip. Short, dense, and architectural rather than a row of generic cards. */}
      <section className="border-b border-border bg-card" data-testid="section-service-proof">
        <div className="container mx-auto grid grid-cols-2 divide-x divide-border md:grid-cols-4">
          {(config.proofStats?.length
            ? config.proofStats
            : [
                { value: "500+", label: "Florida projects" },
                { value: "24 hr", label: "Typical reply" },
                { value: "01", label: "Dedicated project lead" },
                { value: "4.9 / 5", label: "Client rating" },
              ]
          ).map((stat) => (
            <div key={stat.label} className="px-5 py-7 first:pl-0 last:pr-0 md:px-8 md:py-9" data-testid={`stat-service-${stat.label.toLowerCase().replace(/\W+/g, "-")}`}>
              <div className="font-display text-2xl font-bold tracking-tight text-primary md:text-3xl">{stat.value}</div>
              <div className="mt-2 text-[9px] font-bold uppercase tracking-[0.18em] text-muted-foreground">{stat.label}</div>
            </div>
          ))}
        </div>
      </section>

      {/* Editorial service introduction. */}
      <section className="relative border-b border-border py-24 md:py-36" data-testid="section-service-introduction">
        <div className="container mx-auto px-6 md:px-12">
          <div className="grid gap-12 lg:grid-cols-[0.7fr_1.3fr] lg:gap-24">
            <div>
              <SectionMarker>{config.heroKicker ?? "The atelier standard"}</SectionMarker>
              <p className="max-w-xs text-sm leading-7 text-muted-foreground">
                {t("serviceLanding.introAside", {
                  defaultValue: "Not off-the-shelf. Not over-designed. Made to belong to the architecture around it.",
                })}
              </p>
              <div className="mt-10 hidden items-center gap-3 text-[10px] font-bold uppercase tracking-[0.18em] text-muted-foreground md:flex">
                <Ruler className="h-4 w-4 text-primary" />
                <span>{labels.measured}</span>
              </div>
            </div>
            <div>
              <h2 className="max-w-4xl text-4xl font-display font-bold uppercase leading-[0.98] tracking-[-0.045em] md:text-6xl" data-testid="text-service-description-title">
                {config.description}
              </h2>
              <div className="mt-10 grid gap-x-10 gap-y-8 border-t border-border pt-8 sm:grid-cols-2">
                {config.serviceFeatures.map((feature, index) => {
                  const Icon = feature.icon ?? [Hammer, Ruler, ShieldCheck, Sparkles][index % 4];
                  return (
                    <div key={feature.title} className="group" data-testid={`feature-service-${index}`}>
                      <Icon className="mb-4 h-5 w-5 text-primary transition-transform duration-300 group-hover:-translate-y-1" />
                      <h3 className="font-display text-lg font-bold uppercase tracking-tight">{feature.title}</h3>
                      <p className="mt-2 max-w-sm text-sm leading-6 text-muted-foreground">{feature.description}</p>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Project gallery: irregular proportions make it feel like a studio journal. */}
      <section className="bg-card py-24 md:py-32" data-testid="section-service-projects">
        <div className="container mx-auto px-6 md:px-12">
          <div className="mb-12 flex flex-col justify-between gap-5 md:mb-16 md:flex-row md:items-end">
            <div>
              <SectionMarker>{labels.selectedWork}</SectionMarker>
              <h2 className="text-5xl font-display font-bold uppercase leading-[0.9] tracking-[-0.05em] md:text-7xl" data-testid="text-service-projects-title">
                Built for<br /><span className="text-primary">the place.</span>
              </h2>
            </div>
            <Link href={config.portfolioHref ?? "/portfolio"} className="group inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.18em] text-primary" data-testid="link-service-all-projects">
              {labels.allProjects}
              <ArrowDownRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1 group-hover:translate-y-1" />
            </Link>
          </div>

          {projects.length ? (
            <div className="grid gap-3 md:grid-cols-12 md:auto-rows-[8rem]">
              {heroProject && (
                <button
                  type="button"
                  onClick={() => setSelectedProject(heroProject)}
                  className="group relative min-h-[24rem] overflow-hidden text-left md:col-span-7 md:row-span-4 md:min-h-0"
                  data-testid={`button-project-${heroProject.id}`}
                >
                  <img src={heroProject.imageUrl} alt={heroProject.alt ?? heroProject.title} className="h-full w-full object-cover grayscale-[22%] transition-transform duration-700 group-hover:scale-105 group-hover:grayscale-0" data-testid={`img-project-${heroProject.id}`} />
                  <div className="absolute inset-0 bg-gradient-to-t from-background/90 via-background/5 to-transparent" />
                  <div className="absolute bottom-0 left-0 right-0 p-6 md:p-8">
                    <div className="text-[9px] font-bold uppercase tracking-[0.2em] text-primary">{heroProject.type ?? config.eyebrow}</div>
                    <div className="mt-2 font-display text-2xl font-bold uppercase tracking-tight md:text-3xl">{heroProject.title}</div>
                    {heroProject.location && <div className="mt-2 flex items-center gap-1.5 text-xs text-white/70"><MapPin className="h-3.5 w-3.5 text-primary" />{heroProject.location}</div>}
                  </div>
                  <span className="absolute right-5 top-5 flex h-11 w-11 items-center justify-center border border-white/40 bg-background/30 text-white opacity-0 backdrop-blur-sm transition-opacity duration-300 group-hover:opacity-100">
                    <ArrowDownRight className="h-5 w-5" />
                  </span>
                </button>
              )}
              {galleryProjects.slice(0, 4).map((project, index) => (
                <button
                  type="button"
                  key={project.id}
                  onClick={() => setSelectedProject(project)}
                  className={`group relative min-h-[15rem] overflow-hidden text-left md:min-h-0 ${
                    index === 0 ? "md:col-span-5 md:row-span-2" : index === 1 ? "md:col-span-5 md:row-span-2" : "md:col-span-4 md:row-span-2"
                  }`}
                  data-testid={`button-project-${project.id}`}
                >
                  <img src={project.imageUrl} alt={project.alt ?? project.title} className="h-full w-full object-cover grayscale-[28%] transition-transform duration-700 group-hover:scale-105 group-hover:grayscale-0" data-testid={`img-project-${project.id}`} />
                  <div className="absolute inset-0 bg-gradient-to-t from-background/85 to-transparent opacity-80" />
                  <div className="absolute bottom-0 left-0 right-0 p-5">
                    <div className="font-display text-lg font-bold uppercase tracking-tight">{project.title}</div>
                    {project.description && <p className="mt-1 line-clamp-2 max-w-sm text-[11px] leading-4 text-white/70">{project.description}</p>}
                    {project.location && <div className="mt-1 text-[10px] uppercase tracking-widest text-white/65">{project.location}</div>}
                  </div>
                </button>
              ))}
            </div>
          ) : (
            <div className="border border-dashed border-border py-20 text-center text-sm text-muted-foreground" data-testid="empty-service-projects">
              {t("serviceLanding.noProjects", { defaultValue: "New project photography will appear here soon." })}
            </div>
          )}
        </div>
      </section>

      {/* Process: numbered vertical spine, not a card grid. */}
      <section className="border-b border-border py-24 md:py-32" data-testid="section-service-process">
        <div className="container mx-auto px-6 md:px-12">
          <div className="grid gap-14 lg:grid-cols-[0.55fr_1.45fr] lg:gap-24">
            <div>
              <SectionMarker>{labels.processMarker}</SectionMarker>
              <h2 className="max-w-sm text-5xl font-display font-bold uppercase leading-[0.92] tracking-[-0.05em] md:text-6xl" data-testid="text-service-process-title">
                From first<br />line to<br /><span className="text-primary">final weld.</span>
              </h2>
              <p className="mt-7 max-w-sm text-sm leading-7 text-muted-foreground">
                {labels.processIntro}
              </p>
            </div>
            <div className="border-y border-border">
              {process.map((step, index) => (
                <div key={`${step.title}-${index}`} className="group grid gap-5 border-b border-border py-7 last:border-b-0 sm:grid-cols-[5rem_1fr] sm:gap-8 md:py-9" data-testid={`process-service-step-${index + 1}`}>
                  <div className="font-display text-4xl font-bold leading-none text-primary/35 transition-colors duration-300 group-hover:text-primary">{step.number ?? String(index + 1).padStart(2, "0")}</div>
                  <div>
                    <h3 className="font-display text-xl font-bold uppercase tracking-tight">{step.title}</h3>
                    <p className="mt-2 max-w-xl text-sm leading-6 text-muted-foreground">{step.description}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Service territory + direct contact break up the page before the form. */}
      <section className="bg-card py-20 md:py-24" data-testid="section-service-territory">
        <div className="container mx-auto px-6 md:px-12">
          <div className="grid gap-12 lg:grid-cols-[0.8fr_1.2fr] lg:items-center lg:gap-24">
            <div>
              <SectionMarker>{labels.territoryMarker}</SectionMarker>
              <h2 className="text-4xl font-display font-bold uppercase leading-[0.95] tracking-[-0.04em] md:text-5xl" data-testid="text-service-territory-title">
                Local hands.<br /><span className="text-primary">Wide reach.</span>
              </h2>
              <p className="mt-6 max-w-md text-sm leading-7 text-muted-foreground">
                {businessProfile.siteName} works across {businessProfile.serviceArea}, bringing the same measured design process to residential and commercial projects.
              </p>
              <div className="mt-8 flex flex-col gap-3 text-sm">
                <a href={phoneHref} onClick={handlePhoneClick} className="group inline-flex items-center gap-3 font-bold transition-colors hover:text-primary" data-testid="link-service-territory-phone">
                  <span className="flex h-9 w-9 items-center justify-center border border-primary/50 text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground"><Phone className="h-4 w-4" /></span>
                  {businessProfile.businessPhone}
                </a>
                <div className="inline-flex items-center gap-3 text-muted-foreground">
                  <span className="flex h-9 w-9 items-center justify-center border border-border text-primary"><Clock3 className="h-4 w-4" /></span>
                  {businessProfile.businessHours}
                </div>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4" data-testid="list-service-areas">
              {areas.map((area) => (
                <div key={area} className="flex min-h-24 flex-col justify-between border border-border bg-background p-4 transition-colors duration-300 hover:border-primary" data-testid={`area-service-${area.toLowerCase().replace(/\W+/g, "-")}`}>
                  <Compass className="h-4 w-4 text-primary" />
                  <span className="text-xs font-bold uppercase tracking-[0.1em]">{area}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Conversion form. It is intentionally a quiet, well-lit room after the denser editorial sections. */}
      <section id="request-estimate" className="relative border-t border-border py-24 md:py-36" data-testid="section-service-request">
        <div className="pointer-events-none absolute right-0 top-0 hidden h-full w-1/3 border-l border-border/60 lg:block" />
        <div className="container relative mx-auto px-6 md:px-12">
          <div className="grid gap-14 lg:grid-cols-[0.72fr_1.28fr] lg:gap-24">
            <div>
              <SectionMarker>{labels.formMarker}</SectionMarker>
              <h2 className="max-w-lg text-5xl font-display font-bold uppercase leading-[0.9] tracking-[-0.05em] md:text-7xl" data-testid="text-service-form-title">
                Let&apos;s make<br /><span className="text-primary">the right</span><br />first move.
              </h2>
              <p className="mt-7 max-w-sm text-sm leading-7 text-muted-foreground">
                {labels.formIntro}
              </p>
              <div className="mt-9 border border-primary/30 bg-primary/5 p-5" data-testid="card-service-direct-contact">
                <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-primary">
                  {isSpanish ? "¿Quieres hablar con el estudio?" : "Want to talk to the studio?"}
                </div>
                <a href={phoneHref} onClick={handlePhoneClick} className="mt-3 flex items-center gap-3 font-display text-2xl font-bold tracking-tight transition-colors hover:text-primary" data-testid="link-service-form-phone">
                  <Phone className="h-5 w-5 text-primary" />
                  {businessProfile.businessPhone}
                </a>
                <a href={smsHref} onClick={handleSmsClick} className="mt-3 inline-flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.16em] text-muted-foreground transition-colors hover:text-primary" data-testid="link-service-form-sms">
                  <MessageSquare className="h-3.5 w-3.5 text-primary" />
                  {labels.textPhotos}
                </a>
              </div>
            </div>

            <div className="relative">
              {formStatus === "success" ? (
                <div className="border border-primary/50 bg-primary/5 p-8 md:p-12" data-testid="status-service-form-success">
                  <div className="flex h-12 w-12 items-center justify-center bg-primary text-primary-foreground"><Check className="h-6 w-6" /></div>
                   <h3 className="mt-8 text-3xl font-display font-bold uppercase tracking-tight">{labels.successTitle}</h3>
                   <p className="mt-4 max-w-md leading-7 text-muted-foreground">{labels.successBody}</p>
                  <button type="button" onClick={() => setFormStatus("idle")} className="mt-8 text-[11px] font-bold uppercase tracking-[0.16em] text-primary underline decoration-primary/40 underline-offset-8" data-testid="button-service-form-reset">
                     {labels.sendAnother}
                  </button>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="border border-border bg-card p-6 md:p-10" data-testid="form-service-request">
                  <div className="mb-9 flex items-start justify-between gap-6 border-b border-border pb-6">
                    <div>
                      <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-primary">{labels.projectBrief}</div>
                      <p className="mt-2 text-sm text-muted-foreground">{labels.projectBriefSub}</p>
                    </div>
                    <Sparkles className="h-5 w-5 shrink-0 text-primary" />
                  </div>
                  <div className="grid gap-6 sm:grid-cols-2">
                    <label className="space-y-2">
                       <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-muted-foreground">{labels.name}</span>
                       <Input required value={formState.name} onChange={(event) => updateForm("name", event.target.value)} className="h-12 rounded-none border-border bg-background focus-visible:ring-primary" placeholder={labels.name} data-testid="input-service-name" />
                    </label>
                    <label className="space-y-2">
                       <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-muted-foreground">{labels.email}</span>
                      <Input required type="email" value={formState.email} onChange={(event) => updateForm("email", event.target.value)} className="h-12 rounded-none border-border bg-background focus-visible:ring-primary" placeholder="you@example.com" data-testid="input-service-email" />
                    </label>
                    <label className="space-y-2">
                       <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-muted-foreground">{labels.phone}</span>
                      <Input required type="tel" value={formState.phone} onChange={(event) => updateForm("phone", event.target.value)} className="h-12 rounded-none border-border bg-background focus-visible:ring-primary" placeholder="(813) 000-0000" data-testid="input-service-phone" />
                    </label>
                    <label className="space-y-2">
                       <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-muted-foreground">{labels.city}</span>
                      <Input required value={formState.city} onChange={(event) => updateForm("city", event.target.value)} className="h-12 rounded-none border-border bg-background focus-visible:ring-primary" placeholder="Where is the project?" data-testid="input-service-city" />
                    </label>
                  </div>
                  <label className="mt-6 block space-y-2">
                     <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-muted-foreground">{labels.building}</span>
                    <textarea required value={formState.projectDetails} onChange={(event) => updateForm("projectDetails", event.target.value)} className="min-h-32 w-full resize-y border border-border bg-background px-3 py-3 text-sm outline-none transition-colors placeholder:text-muted-foreground/60 focus:border-primary focus:ring-1 focus:ring-primary" placeholder={`A little about your ${config.title.toLowerCase()} project...`} data-testid="textarea-service-details" />
                  </label>
                  {formStatus === "error" && (
                    <div className="mt-5 flex items-center gap-2 border border-destructive/40 bg-destructive/5 px-3 py-3 text-xs text-destructive" data-testid="status-service-form-error">
                      <X className="h-4 w-4" /> {labels.error}
                    </div>
                  )}
                  <div className="mt-7 flex flex-col items-start justify-between gap-5 border-t border-border pt-6 sm:flex-row sm:items-center">
                     <p className="max-w-xs text-[10px] leading-5 text-muted-foreground">{labels.noCommitment}</p>
                    <button type="submit" disabled={formStatus === "sending"} className="group inline-flex min-h-14 w-full items-center justify-center gap-3 bg-primary px-7 text-[11px] font-bold uppercase tracking-[0.18em] text-primary-foreground transition-colors hover:bg-primary/90 disabled:cursor-wait disabled:opacity-60 sm:w-auto" data-testid="button-service-submit">
                       {formStatus === "sending" ? labels.sending : labels.submit}
                      <ArrowRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1" />
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </div>
      </section>

      {config.faqs?.length ? (
        <section className="border-t border-border bg-card py-20 md:py-28" data-testid="section-service-faq">
          <div className="container mx-auto max-w-4xl px-6 md:px-12">
            <SectionMarker>{labels.faqMarker}</SectionMarker>
            <h2 className="mb-10 text-4xl font-display font-bold uppercase tracking-[-0.04em] md:text-5xl" data-testid="text-service-faq-title">{labels.faqTitle}</h2>
            <div className="border-t border-border">
              {config.faqs.map((faq, index) => {
                const isOpen = openFaq === index;
                return (
                  <div key={faq.question} className="border-b border-border" data-testid={`faq-service-${index}`}>
                    <button type="button" onClick={() => setOpenFaq(isOpen ? null : index)} className="flex w-full items-center justify-between gap-6 py-6 text-left font-display text-lg font-bold uppercase tracking-tight transition-colors hover:text-primary" data-testid={`button-faq-service-${index}`}>
                      <span>{faq.question}</span>
                      <ChevronDown className={`h-5 w-5 shrink-0 text-primary transition-transform duration-300 ${isOpen ? "rotate-180" : ""}`} />
                    </button>
                    <div className={`grid transition-[grid-template-rows,opacity] duration-300 ${isOpen ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"}`}>
                      <div className="overflow-hidden">
                        <p className="max-w-2xl pb-6 pr-10 text-sm leading-7 text-muted-foreground">{faq.answer}</p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      ) : null}

      <section className="relative overflow-hidden border-t border-primary/30 bg-primary py-16 text-primary-foreground md:py-20" data-testid="section-service-final-cta">
        <div className="pointer-events-none absolute -right-12 -top-20 font-display text-[15rem] font-bold uppercase leading-none opacity-10">IT</div>
        <div className="container relative mx-auto flex flex-col gap-8 px-6 md:flex-row md:items-end md:justify-between md:px-12">
          <div>
            <div className="mb-4 text-[10px] font-bold uppercase tracking-[0.24em] text-primary-foreground/70">{labels.finalKicker}</div>
            <h2 className="max-w-2xl text-4xl font-display font-bold uppercase leading-[0.92] tracking-[-0.04em] md:text-6xl" data-testid="text-service-final-title">
              {labels.finalTitle}
            </h2>
          </div>
          <div className="flex shrink-0 flex-col gap-3 sm:flex-row">
            <a href={phoneHref} onClick={handlePhoneClick} className="group inline-flex min-h-14 items-center justify-center gap-3 border border-primary-foreground/50 px-6 text-[11px] font-bold uppercase tracking-[0.16em] transition-colors hover:bg-primary-foreground hover:text-primary" data-testid="link-service-final-phone">
              <Phone className="h-4 w-4" /> {labels.call} {businessProfile.businessPhone}
            </a>
            <a href={smsHref} onClick={handleSmsClick} className="group inline-flex min-h-14 items-center justify-center gap-3 bg-primary-foreground px-6 text-[11px] font-bold uppercase tracking-[0.16em] text-primary transition-colors hover:bg-primary-foreground/90" data-testid="link-service-final-sms">
              <MessageSquare className="h-4 w-4" /> {labels.textPhotosShort} <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
            </a>
          </div>
        </div>
      </section>

      <div
        className="fixed bottom-0 left-0 right-0 z-40 grid min-h-16 grid-cols-3 border-t border-primary-foreground/20 bg-foreground text-[10px] font-bold uppercase tracking-[0.12em] text-background shadow-2xl md:hidden"
        data-testid="bar-service-mobile-contact"
      >
        <a href={phoneHref} onClick={handlePhoneClick} className="flex items-center justify-center gap-1.5 border-r border-background/20 px-2 text-center">
          <Phone className="h-4 w-4 text-primary" /> {labels.mobileCall}
        </a>
        <a href={smsHref} onClick={handleSmsClick} className="flex items-center justify-center gap-1.5 border-r border-background/20 px-2 text-center">
          <MessageSquare className="h-4 w-4 text-primary" /> {labels.mobileText}
        </a>
        <a href="#request-estimate" onClick={() => trackEvent("quote_started", { page_source: sourceSlug, service: config.slug })} className="flex items-center justify-center gap-1.5 bg-primary px-2 text-center text-primary-foreground">
          <ArrowRight className="h-4 w-4" /> {labels.mobileQuote}
        </a>
      </div>

      {selectedProject && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-background/90 p-5 backdrop-blur-sm md:p-10" role="dialog" aria-modal="true" aria-label={selectedProject.title} data-testid="dialog-service-project">
          <button type="button" onClick={() => setSelectedProject(null)} className="absolute inset-0 cursor-default" aria-label="Close project preview" data-testid="button-close-project-backdrop" />
          <div className="relative z-10 grid max-h-[90vh] w-full max-w-5xl overflow-auto border border-border bg-card md:grid-cols-[1.2fr_0.8fr]" data-testid="panel-service-project">
            <div className="min-h-[18rem] bg-background md:min-h-[32rem]">
              <img src={selectedProject.imageUrl} alt={selectedProject.alt ?? selectedProject.title} className="h-full w-full object-cover" data-testid="img-selected-service-project" />
            </div>
            <div className="flex flex-col p-7 md:p-10">
              <button type="button" onClick={() => setSelectedProject(null)} className="mb-12 flex h-9 w-9 items-center justify-center self-end border border-border text-muted-foreground transition-colors hover:border-primary hover:text-primary" aria-label="Close project preview" data-testid="button-close-project">
                <X className="h-4 w-4" />
              </button>
              <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-primary">{selectedProject.type ?? config.eyebrow}</div>
              <h3 className="mt-3 text-3xl font-display font-bold uppercase leading-none tracking-tight md:text-4xl">{selectedProject.title}</h3>
              {selectedProject.location && <div className="mt-4 flex items-center gap-2 text-xs uppercase tracking-widest text-muted-foreground"><MapPin className="h-4 w-4 text-primary" />{selectedProject.location}</div>}
              {selectedProject.description && <p className="mt-8 text-sm leading-7 text-muted-foreground">{selectedProject.description}</p>}
              <div className="mt-auto border-t border-border pt-7">
                <div className="mb-3 flex items-center gap-1 text-primary" aria-label="Five star rating"><Star className="h-3.5 w-3.5 fill-current" /><Star className="h-3.5 w-3.5 fill-current" /><Star className="h-3.5 w-3.5 fill-current" /><Star className="h-3.5 w-3.5 fill-current" /><Star className="h-3.5 w-3.5 fill-current" /></div>
                <p className="text-xs uppercase tracking-[0.15em] text-muted-foreground">Custom fabrication by {businessProfile.siteName}</p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}