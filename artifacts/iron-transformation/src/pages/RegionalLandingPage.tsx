import { useLeadDraft } from "@/hooks/useLeadDraft";
import { useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { Link, useParams } from "wouter";
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  ChevronDown,
  MapPin,
  Menu,
  Phone,
  Star,
  Upload,
  X,
} from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import {
  useCreateQuote,
  useListMarketingPosts,
  useListPortfolio,
  useListPublishedMapProjects,
  useListTestimonials,
  type MarketingPost,
  type PortfolioProject,
} from "@workspace/api-client-react";
import { useUpload } from "@workspace/object-storage-web";
import { useTranslation } from "react-i18next";
import { useSEO } from "@/hooks/useSEO";
import { trackEvent } from "@/lib/analytics";
import { projectPath } from "@/lib/seoPaths";
import { portfolioGalleryImages } from "@/lib/portfolioImages";
import CompletedProjectsMap from "@/components/CompletedProjectsMap";
import {
  DEFAULT_QUOTE_APPOINTMENT_SELECTION,
  isQuoteAppointmentSelectionReady,
  QuoteAppointmentChoice,
  QuoteAppointmentFollowUp,
  quoteAppointmentPayload,
  type QuoteAppointmentSelection,
} from "@/components/QuoteAppointmentChoice";
import { QuoteSubmissionSummary } from "@/components/QuoteSubmissionSummary";
import { REGIONAL_LANDING_DATA, type RegionalLandingConfig } from "@/lib/regionalLandingData";

const BASE = import.meta.env.BASE_URL?.replace(/\/$/, "") || "";
const PAPER = "#f2eee6";
const SAND = "#e8e1d7";
const INK = "#292a26";
const GOLD = "#c6a664";
const RUST = "#c87c3e";
const SOFT = "#756f67";
const LINE = "#d7d0c4";

type GooglePost = { id: number; projectId: number | null; projectTitle: string | null; publishedAt: string | null; status: string };
type Brief = {
  name: string;
  phone: string;
  email: string;
  contactPreference: "call" | "email";
  city: string;
  projectType: string;
  timeline: string;
  budget: string;
  notes: string;
};

function resolveLeadContact(value: string): { type: "call" | "email"; value: string } | null {
  const contact = value.trim();
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact) && contact.length <= 254) {
    return { type: "email", value: contact };
  }
  if (/^\+?[0-9().\-\s]+$/.test(contact)) {
    const digits = contact.replace(/\D/g, "");
    if (digits.length >= 7 && digits.length <= 15) return { type: "call", value: contact };
  }
  return null;
}

function normalize(value: string) {
  return value.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9,]+/g, " ").trim();
}

function projectMatches(project: PortfolioProject, cities: string[]) {
  const wanted = new Set(cities.map(normalize));
  return [project.city, project.mapNeighborhood, project.mapAddress].some((value) => {
    if (!value) return false;
    return normalize(value).split(",").map((part) => part.trim()).some((part) => wanted.has(part));
  });
}

function isServiceProject(project: PortfolioProject, kind: RegionalLandingConfig["kind"]) {
  const text = `${project.type} ${project.title} ${project.collectionSlugs.join(" ")}`;
  return kind === "gates" ? /gate|port[oó]n/i.test(text) || project.collectionSlugs.includes("gates") : /rail|barand|stair/i.test(text) || project.collectionSlugs.some((slug) => ["railings", "stairs"].includes(slug));
}

function postCopy(post: MarketingPost) {
  return post.titleEn || post.titleEs || post.descriptionEn || post.descriptionEs || post.labelEn || post.labelEs || "Studio update";
}

function LandingImage({ src, alt, className = "" }: { src: string; alt: string; className?: string }) {
  return <img src={src} alt={alt} className={`h-full w-full object-cover ${className}`} width={1200} height={900} loading="lazy" decoding="async" />;
}

export default function RegionalLandingPage({ slug }: { slug?: string }) {
  const { landing = "" } = useParams<{ landing: string }>();
  const { i18n } = useTranslation();
  const isEs = i18n.language.toLowerCase().startsWith("es");
  const config = REGIONAL_LANDING_DATA[slug ?? landing] ?? REGIONAL_LANDING_DATA["custom-iron-gates-clearwater-belleair"];
  const [menuOpen, setMenuOpen] = useState(false);
  const [businessPhone, setBusinessPhone] = useState("+1 813 797 2316");
  const [submitted, setSubmitted] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [nameError, setNameError] = useState("");
  const [contactError, setContactError] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [photos, setPhotos] = useState<Array<{ name: string; url: string; previewUrl?: string }>>([]);
  const [appointmentSelection, setAppointmentSelection] = useState<QuoteAppointmentSelection>(DEFAULT_QUOTE_APPOINTMENT_SELECTION);
  const [contactValue, setContactValue] = useState("");
  const [brief, setBrief] = useState<Brief>({
    name: "",
    phone: "",
    email: "",
    contactPreference: "call",
    city: "",
    projectType: config.kind === "gates" ? "Custom gate" : "Iron railing",
    timeline: "",
    budget: "",
    notes: "",
  });
  const createQuote = useCreateQuote();
  useLeadDraft({
    name: brief.name, phone: brief.phone, email: brief.email, city: brief.city,
    project: brief.projectType, source: `regional-landing/${config.slug}`, notes: brief.notes,
    contactPreference: brief.contactPreference,
  }, submitted);
  const { uploadFile } = useUpload({ basePath: `${BASE}/api/storage` });
  const { data: portfolio = [] } = useListPortfolio();
  const { data: mapProjects = [] } = useListPublishedMapProjects();
  const { data: testimonials = [] } = useListTestimonials();
  const { data: marketingPosts = [] } = useListMarketingPosts();
  const { data: googlePosts = { posts: [] } } = useQuery<{ posts: GooglePost[] }>({
    queryKey: ["/api/google-business-profile/posts/public"],
    queryFn: async () => {
      const response = await fetch(`${BASE}/api/google-business-profile/posts/public`);
      return response.ok ? response.json() : { posts: [] };
    },
    staleTime: 60_000,
  });

  useEffect(() => {
    if (!submitted) return;
    const frame = window.requestAnimationFrame(() => {
      document.getElementById("regional-quote-receipt")?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [submitted]);

  useSEO({
    title: config.seoTitle,
    description: config.seoDescription,
    seoSlug: `services/${config.slug}`,
  });

  const localProjects = useMemo(
    () => mapProjects.filter((project) => projectMatches(project, config.cities) && isServiceProject(project, config.kind)),
    [config.cities, config.kind, mapProjects],
  );
  const studioProjects = useMemo(
    () => portfolio
      .filter((project) => project.installationStatus === "completed" && isServiceProject(project, config.kind) && portfolioGalleryImages(project).length)
      .sort((a, b) => (a.isAwarded === b.isAwarded ? b.id - a.id : a.isAwarded ? -1 : 1)),
    [config.kind, portfolio],
  );
  const galleryProjects = localProjects.length ? localProjects : studioProjects;
  const galleryImages = useMemo(
    () => galleryProjects.flatMap((project) => portfolioGalleryImages(project).slice(0, 3).map((src, index) => ({
      id: `${project.id}-${index}-${src}`,
      src,
      title: project.title,
      location: project.city,
      href: projectPath(project),
      local: localProjects.some((item) => item.id === project.id),
    }))).slice(0, 8),
    [galleryProjects, localProjects],
  );
  const hero = galleryImages[0] ?? { id: "fallback", src: config.heroFallback, title: "Iron Transformation studio", location: "Florida", href: "/portfolio", local: false };
  const supportingImages = galleryImages.slice(1, 4);
  const visiblePosts = marketingPosts.slice(0, 2);
  const relevantGooglePosts = googlePosts.posts.filter((post) => !post.projectId || localProjects.some((project) => project.id === post.projectId)).slice(0, 2);
  const phoneHref = `tel:${businessPhone.replace(/[^\d+]/g, "")}`;
  const galleryLabel = localProjects.length ? "Map-published completed work" : "Studio selection";

  useEffect(() => {
    fetch(`${BASE}/api/seo/business-profile`)
      .then((response) => response.ok ? response.json() : null)
      .then((profile) => { if (profile?.businessPhone) setBusinessPhone(profile.businessPhone); })
      .catch(() => undefined);
  }, []);

  const updateBrief = <K extends keyof Brief>(field: K, value: Brief[K]) => {
    setBrief((previous) => ({ ...previous, [field]: value }));
    setError("");
    if (field === "name") setNameError("");
  };

  const updateContact = (value: string) => {
    setContactValue(value);
    const emailLike = value.includes("@");
    setBrief((previous) => ({
      ...previous,
      phone: emailLike ? "" : value,
      email: emailLike ? value : "",
      contactPreference: emailLike ? "email" : "call",
    }));
    setError("");
    setContactError("");
  };

  const handlePhotoUpload = async (event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? []).slice(0, 4 - photos.length);
    if (!files.length) return;
    setUploading(true);
    try {
      for (const file of files) {
        const response = await uploadFile(file);
        if (response) setPhotos((previous) => [
          ...previous,
          { name: file.name, url: response.objectPath, previewUrl: URL.createObjectURL(file) },
        ]);
      }
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const submitBrief = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    setNameError("");
    setContactError("");
    const resolvedContact = resolveLeadContact(contactValue);
    if (brief.name.trim().length < 2) {
      setNameError(isEs ? "Escribe tu nombre para continuar." : "Please enter your name to continue.");
      return;
    }
    if (!resolvedContact) {
      setContactError(isEs
        ? "Escribe un teléfono válido o un correo electrónico válido."
        : "Enter a valid phone number or email address.");
      return;
    }
    const nextBrief = {
      ...brief,
      phone: resolvedContact.type === "call" ? resolvedContact.value : "",
      email: resolvedContact.type === "email" ? resolvedContact.value : "",
      contactPreference: resolvedContact.type,
    };
    setBrief(nextBrief);
    const effectiveAppointmentSelection =
      appointmentSelection.appointmentPreference === "book" && !isQuoteAppointmentSelectionReady(appointmentSelection)
        ? DEFAULT_QUOTE_APPOINTMENT_SELECTION
        : appointmentSelection;
    createQuote.mutate({
      data: {
        customerName: nextBrief.name.trim(),
        customerPhone: nextBrief.phone.trim() || undefined,
        customerEmail: nextBrief.email.trim() || undefined,
        city: nextBrief.city.trim() || undefined,
        projectType: nextBrief.projectType,
        style: "Custom",
        material: "Solid Iron",
        finish: "Exterior protective finish",
        imageUrls: photos.map((photo) => photo.url),
        contactPreference: nextBrief.contactPreference,
        pageSource: `regional-landing/${config.slug}`,
        ...quoteAppointmentPayload(effectiveAppointmentSelection),
        notes: [
          brief.timeline ? `Timeline: ${brief.timeline}` : "",
          brief.budget ? `Investment range: ${brief.budget}` : "",
          brief.notes.trim(),
          photos.length ? `${photos.length} photo(s) attached` : "",
        ].filter(Boolean).join("\n\n"),
      },
    }, {
      onSuccess: (response) => {
        if ("id" in response) trackEvent("quote_submitted", { page_source: `regional-landing/${config.slug}`, photos: photos.length }, {
          email: nextBrief.email, phone: nextBrief.phone, transactionId: response.id,
        });
        setSubmitted(true);
      },
      onError: () => setError(isEs ? "No pudimos enviar la solicitud. Intenta de nuevo o llama al estudio." : "We could not send the brief. Please try again or call the studio directly."),
    });
  };

  const spanishProjectTypes: Record<string, string> = {
    "Custom gate": "Portón personalizado",
    "Pedestrian gate": "Portón peatonal",
    "Automated driveway gate": "Portón automático para entrada",
    "Iron railing": "Barandal de hierro",
    "Stair railing": "Barandal de escalera",
    "Porch or balcony railing": "Barandal de porche o balcón",
  };
  const spanishTimelines: Record<string, string> = {
    "Within 1–3 months": "Dentro de 1 a 3 meses",
    "Within 3–6 months": "Dentro de 3 a 6 meses",
    "Planning ahead": "Estoy planificando",
  };
  const spanishBudgets: Record<string, string> = {
    "Under $5,000": "Menos de $5,000",
    "$5,000–$10,000": "$5,000–$10,000",
    "$10,000–$20,000": "$10,000–$20,000",
    "$20,000+": "$20,000 o más",
  };
  const confirmationItems = [
    { label: isEs ? "Nombre" : "Name", value: brief.name },
    { label: isEs ? "Correo electrónico" : "Email", value: brief.email },
    { label: isEs ? "Teléfono" : "Phone", value: brief.phone },
    { label: isEs ? "Ciudad del proyecto" : "Project city", value: brief.city },
    {
      label: isEs ? "Tipo de proyecto" : "Project type",
      value: isEs ? (spanishProjectTypes[brief.projectType] ?? brief.projectType) : brief.projectType,
    },
    {
      label: isEs ? "Plazo estimado" : "Timeline",
      value: brief.timeline
        ? (isEs ? (spanishTimelines[brief.timeline] ?? brief.timeline) : brief.timeline)
        : undefined,
    },
    {
      label: isEs ? "Rango de inversión" : "Investment range",
      value: brief.budget ? (isEs ? (spanishBudgets[brief.budget] ?? brief.budget) : brief.budget) : undefined,
    },
    { label: isEs ? "Detalles del proyecto" : "Project details", value: brief.notes },
  ];
  const confirmationImages = photos.filter((photo) => photo.previewUrl).map((photo) => ({
    src: photo.previewUrl!,
    alt: photo.name || (isEs ? "Foto de referencia" : "Reference photo"),
  }));

  return (
    <main className="min-h-screen overflow-hidden" style={{ backgroundColor: PAPER, color: INK, fontFamily: "var(--app-font-sans)" }} data-testid={`regional-landing-${config.slug}`}>
      <div className="flex min-h-screen flex-col lg:flex-row">
        <aside className="relative flex shrink-0 flex-col justify-between border-b px-5 py-5 sm:px-8 lg:sticky lg:top-0 lg:h-screen lg:w-[27%] lg:border-b-0 lg:border-r lg:px-10 lg:py-9" style={{ backgroundColor: INK, borderColor: "#4b4942", color: PAPER }}>
          <div>
            <div className="flex items-start justify-between">
              <Link href="/" className="group inline-flex items-start gap-3">
                <span className="flex h-10 w-10 items-center justify-center border text-xs font-bold tracking-[0.2em]" style={{ borderColor: GOLD, color: GOLD }}>IT</span>
                <span className="pt-0.5 text-[10px] font-bold uppercase leading-4 tracking-[0.2em]">Iron<br />Transformation</span>
              </Link>
              <button type="button" aria-label={menuOpen ? "Close navigation" : "Open navigation"} onClick={() => setMenuOpen((open) => !open)} className="inline-flex h-10 w-10 items-center justify-center border lg:hidden" style={{ borderColor: "#4b4942", color: PAPER }}>{menuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}</button>
            </div>
            <nav className={`${menuOpen ? "flex" : "hidden"} mt-10 flex-col gap-5 border-t pt-6 lg:flex`} style={{ borderColor: "#4b4942" }}>
              {[["01", "Studio", "#top"], ["02", config.kind === "gates" ? "The system" : "The process", "#system"], ["03", "Selected work", "#work"], ["04", "Proof", "#proof"], ["05", "Start a project", "#contact"]].map(([number, label, href]) => (
                <a key={label} href={href} onClick={() => setMenuOpen(false)} className="group flex items-center gap-3 text-[10px] font-bold uppercase tracking-[0.18em]" style={{ color: "#aaa69b" }}><span style={{ color: GOLD }}>{number}</span><span className="group-hover:text-white">{label}</span><ArrowUpRight className="ml-auto h-3.5 w-3.5 opacity-0 group-hover:opacity-100" /></a>
              ))}
            </nav>
          </div>
          <div className="mt-12 hidden lg:block">
            <div className="mb-6 h-px w-14" style={{ backgroundColor: GOLD }} />
            <p className="max-w-[190px] text-[12px] leading-5" style={{ color: "#aaa69b" }}>Measured, fabricated, finished, and installed by our Clearwater-area team.</p>
            <a href={phoneHref} className="mt-8 inline-flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.16em]" style={{ color: PAPER }}><Phone className="h-3.5 w-3.5" style={{ color: GOLD }} /> {businessPhone}</a>
          </div>
        </aside>

        <div className="min-w-0 flex-1">
          <header className="flex items-center justify-between border-b px-5 py-4 sm:px-8 lg:px-12" style={{ borderColor: LINE }}>
            <div className="flex items-center gap-2 text-[9px] font-bold uppercase tracking-[0.2em]" style={{ color: SOFT }}><span className="h-1.5 w-1.5" style={{ backgroundColor: RUST }} /> Custom ironwork / Clearwater, Florida</div>
            <a href={phoneHref} className="inline-flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.16em] sm:hidden" style={{ color: RUST }}><Phone className="h-3.5 w-3.5" /> Call</a>
            <a href="#contact" className="hidden items-center gap-2 text-[10px] font-bold uppercase tracking-[0.16em] sm:inline-flex" style={{ color: RUST }}>Begin a project <ArrowRight className="h-3.5 w-3.5" /></a>
          </header>

          <section id="top" className="grid border-b lg:grid-cols-[1fr_0.72fr]" style={{ borderColor: LINE }}>
            <div className="flex flex-col justify-between px-5 py-12 sm:px-8 sm:py-16 lg:min-h-[610px] lg:px-12 lg:py-20">
              <div>
                <div className="text-[10px] font-bold uppercase tracking-[0.22em]" style={{ color: RUST }}>{config.eyebrow}</div>
                <h1 className="mt-8 max-w-[700px] text-[clamp(3.5rem,7vw,7.4rem)] leading-[0.83] tracking-[-0.075em]" style={{ fontFamily: "var(--app-font-serif)", fontWeight: 400 }}>{config.title}<br /><em style={{ color: RUST }}>{config.titleAccent}</em></h1>
                <p className="mt-9 max-w-[470px] text-sm leading-6" style={{ color: SOFT }}>{config.description}</p>
              </div>
              <div className="mt-14 flex flex-wrap items-center gap-4">
                <a href={phoneHref} onClick={() => trackEvent("phone_click", { page_source: `regional-landing/${config.slug}` })} className="inline-flex items-center gap-3 px-5 py-4 text-[10px] font-bold uppercase tracking-[0.16em]" style={{ backgroundColor: INK, color: PAPER }}><Phone className="h-4 w-4" style={{ color: GOLD }} /> Call the studio</a>
                <a href="#contact" className="inline-flex items-center gap-2 border px-5 py-4 text-[10px] font-bold uppercase tracking-[0.16em]" style={{ borderColor: RUST, color: RUST }}>Request a quote <ArrowRight className="h-4 w-4" /></a>
              </div>
            </div>
            <div className="relative min-h-[390px] overflow-hidden lg:min-h-0">
              <LandingImage src={hero.src} alt={`${config.title} ${config.titleAccent}`} className="absolute inset-0" />
              <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent" />
              <div className="absolute bottom-0 left-0 right-0 flex items-end justify-between p-5 text-white sm:p-8">
                <div><div className="text-[9px] font-bold uppercase tracking-[0.18em]" style={{ color: "#e5a05e" }}>{galleryLabel} / 01</div><div className="mt-2 text-xl" style={{ fontFamily: "var(--app-font-serif)" }}>{hero.title}</div></div>
                <span className="text-right text-[9px] font-bold uppercase tracking-[0.18em]" style={{ color: "#e4ded4" }}>{hero.local ? hero.location : "Florida studio"}</span>
              </div>
            </div>
          </section>

          <section id="system" className="border-b px-5 py-10 sm:px-8 sm:py-12 lg:px-12 lg:py-14" style={{ borderColor: LINE, backgroundColor: SAND }}>
            <div className="flex flex-col justify-between gap-8 border-b pb-8 sm:flex-row sm:items-end" style={{ borderColor: "#cfc6b9" }}>
              <div><div className="text-[10px] font-bold uppercase tracking-[0.22em]" style={{ color: RUST }}>{config.kind === "gates" ? "Gate systems" : "Measured railings"}</div><h2 className="mt-4 text-4xl tracking-[-0.06em] sm:text-5xl" style={{ fontFamily: "var(--app-font-serif)", fontWeight: 400 }}>{config.kind === "gates" ? <>More than a gate.<br /><em style={{ color: RUST }}>A complete system.</em></> : <>More than a handrail.<br /><em style={{ color: RUST }}>A measured line.</em></>}</h2></div>
              <p className="max-w-[300px] text-sm leading-6" style={{ color: SOFT }}>{config.coastal ? "Coastal exposure is part of the brief: we review preparation, finish, hardware, drainage, and care around the actual property." : "The opening, movement, access, safety, and finish are resolved together so the work looks right and works every day."}</p>
            </div>
            <div className="mt-6 grid gap-px bg-[#cfc6b9] sm:grid-cols-2 lg:grid-cols-3">
              {(config.kind === "gates" ? [
                ["01", "Movement", "Swing, slide, hinges, posts, latches, and automation planned as one entrance."],
                ["02", "Access", "Keys, remotes, keypads, intercoms, and everyday arrival considered from the beginning."],
                ["03", "Safety", "Clearances, vehicle detection, people sensors, and safety edges planned around the site."],
                ["04", "Precision", "CNC cutting gives panels, screens, logos, and repeatable geometry a precise starting point."],
                ["05", "Finish", "Preparation and protective finish selected for the conditions and maintenance plan."],
                ["06", "Installation", "The finished gate is aligned, tested, and handed over as a working entrance."],
              ] : [
                ["01", "Measure", "Run, rise, landing, height, attachment points, and daily movement reviewed on site."],
                ["02", "Proportion", "Profiles, spacing, posts, returns, and transitions are designed for the architecture."],
                ["03", "Comfort", "Handrail height, grip, clearances, and circulation are treated as part of the design."],
                ["04", "Fabricate", "The approved design moves through one accountable studio and shop."],
                ["05", "Finish", "Preparation and protective finish follow the location and exposure."],
                ["06", "Install", "The railing is fitted, checked, and finished around the existing property."],
              ]).map(([number, title, copy]) => <article key={title} className="min-h-[150px] bg-[#f2eee6] p-5 sm:p-6"><div className="flex items-start justify-between"><span className="text-[10px] font-bold tracking-[0.14em]" style={{ color: RUST }}>{number}</span><span className="h-2 w-2 rounded-full" style={{ backgroundColor: GOLD }} /></div><h3 className="mt-7 text-2xl tracking-[-0.04em]" style={{ fontFamily: "var(--app-font-serif)" }}>{title}</h3><p className="mt-3 max-w-sm text-[12px] leading-5" style={{ color: SOFT }}>{copy}</p></article>)}
            </div>
          </section>

          <section id="work" className="border-b px-5 py-10 sm:px-8 sm:py-12 lg:px-12 lg:py-14" style={{ borderColor: "#4b4942", backgroundColor: INK, color: PAPER }}>
            <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end"><div><div className="text-[10px] font-bold uppercase tracking-[0.22em]" style={{ color: GOLD }}>{galleryLabel}</div><h2 className="mt-4 text-4xl tracking-[-0.06em] sm:text-5xl" style={{ fontFamily: "var(--app-font-serif)", fontWeight: 400 }}>Made for the<br /><em style={{ color: GOLD }}>way you arrive home.</em></h2></div><Link href="/portfolio" className="inline-flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.16em]" style={{ color: "#e5a05e" }}>See all projects <ArrowUpRight className="h-4 w-4" /></Link></div>
            {!localProjects.length && <p className="mt-6 max-w-2xl border-l-2 pl-4 text-xs leading-5" style={{ borderColor: GOLD, color: "#aaa69b" }}>There are not yet completed, map-published projects tagged to every city in this landing. These are completed studio references, not installations presented as local work.</p>}
            <div className="mt-10 grid gap-3 md:grid-cols-[1.25fr_0.75fr]">{galleryImages.length ? galleryImages.slice(0, 3).map((image, index) => <Link key={image.id} href={image.href} className={`group relative block overflow-hidden ${index === 0 ? "min-h-[420px]" : "min-h-[320px] md:mt-16"}`}><LandingImage src={image.src} alt={`${image.title} ${config.kind}`} className="absolute inset-0 transition-transform duration-500 group-hover:scale-105" /><div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/5 to-transparent" /><div className="absolute bottom-0 left-0 right-0 flex items-end justify-between gap-4 p-5 sm:p-7"><div><div className="text-[9px] font-bold uppercase tracking-[0.16em]" style={{ color: GOLD }}>{image.local ? `Completed in ${image.location}` : "Studio reference"}</div><h3 className="mt-2 text-3xl" style={{ fontFamily: "var(--app-font-serif)" }}>{image.title}</h3></div><span className="flex h-10 w-10 shrink-0 items-center justify-center border" style={{ borderColor: "#d5cec2" }}><ArrowUpRight className="h-4 w-4" /></span></div></Link>) : <div className="border p-8 text-sm" style={{ borderColor: "#4b4942", color: "#aaa69b" }}>Completed work will appear here after it is published and located on the map.</div>}</div>
            {supportingImages.length > 0 && <div className="mt-3 grid grid-cols-2 gap-3">{supportingImages.slice(0, 2).map((image) => <Link key={`support-${image.id}`} href={image.href} className="aspect-[4/3] overflow-hidden"><LandingImage src={image.src} alt={`${image.title} detail`} /></Link>)}</div>}
          </section>

          <section id="proof" className="grid border-b lg:grid-cols-[1.05fr_0.95fr]" style={{ borderColor: LINE }}>
            <div className="px-5 py-12 sm:px-8 sm:py-16 lg:px-12 lg:py-20">
              <div className="text-[10px] font-bold uppercase tracking-[0.22em]" style={{ color: RUST }}>Real work in the area</div>
              <h2 className="mt-5 max-w-xl text-5xl leading-[0.9] tracking-[-0.06em] sm:text-6xl" style={{ fontFamily: "var(--app-font-serif)", fontWeight: 400 }}>Proof you can<br /><em style={{ color: RUST }}>trace.</em></h2>
              <p className="mt-7 max-w-[470px] text-sm leading-6" style={{ color: SOFT }}>The map below uses only completed projects that are published and have a public map location. It is evidence of real installations, not a list of claimed service areas.</p>
              <div className="mt-8 flex flex-wrap gap-3 text-[10px] font-bold uppercase tracking-[0.14em]" style={{ color: SOFT }}><span className="border px-3 py-2" style={{ borderColor: LINE }}>{localProjects.length} mapped {config.kind === "gates" ? "gate" : "railing"} projects</span><span className="border px-3 py-2" style={{ borderColor: LINE }}>{config.serviceAreas.length} service areas</span></div>
              <div className="mt-10 overflow-hidden border" style={{ borderColor: LINE }}><CompletedProjectsMap projects={localProjects} compact /></div>
            </div>
            <div className="px-5 py-12 sm:px-8 sm:py-16 lg:px-10 lg:py-20" style={{ backgroundColor: SAND }}>
              <div className="text-[10px] font-bold uppercase tracking-[0.22em]" style={{ color: RUST }}>Approved testimonials</div>
              <div className="mt-7 space-y-5">{testimonials.slice(0, 3).map((review) => <article key={review.id} className="border-t pt-5" style={{ borderColor: "#cfc6b9" }}><div className="flex gap-1" aria-label={`${review.rating} out of 5 stars`}>{Array.from({ length: Math.min(review.rating, 5) }).map((_, index) => <Star key={index} className="h-3.5 w-3.5 fill-current" style={{ color: GOLD }} />)}</div><p className="mt-4 text-lg leading-7" style={{ fontFamily: "var(--app-font-serif)" }}>“{review.reviewText}”</p><div className="mt-4 text-[10px] font-bold uppercase tracking-[0.14em]" style={{ color: SOFT }}>{review.customerName} · Approved review</div></article>)}{!testimonials.length && <p className="border-t pt-5 text-sm leading-6" style={{ borderColor: "#cfc6b9", color: SOFT }}>Approved reviews will appear here as they are published.</p>}</div>
              {(relevantGooglePosts.length > 0 || visiblePosts.length > 0) && <div className="mt-10 border-t pt-6" style={{ borderColor: "#cfc6b9" }}><div className="text-[10px] font-bold uppercase tracking-[0.2em]" style={{ color: RUST }}>Recent studio updates</div><div className="mt-4 space-y-3">{relevantGooglePosts.map((post) => <div key={`google-${post.id}`} className="text-xs leading-5" style={{ color: SOFT }}><strong style={{ color: INK }}>Google Business post published</strong>{post.projectTitle ? ` · ${post.projectTitle}` : ""}</div>)}{visiblePosts.map((post) => <a key={`post-${post.id}`} href={post.href || "#contact"} className="block text-sm font-semibold" style={{ color: INK }}>{postCopy(post)} <ArrowUpRight className="ml-1 inline h-3.5 w-3.5" /></a>)}</div></div>}
            </div>
          </section>

          <section className="border-b px-5 py-12 sm:px-8 sm:py-16 lg:px-12 lg:py-20" style={{ borderColor: LINE }}>
            <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-end"><div><div className="text-[10px] font-bold uppercase tracking-[0.22em]" style={{ color: RUST }}>How it works</div><h2 className="mt-5 text-5xl tracking-[-0.06em] sm:text-6xl" style={{ fontFamily: "var(--app-font-serif)", fontWeight: 400 }}>Six steps.<br /><em style={{ color: RUST }}>One accountable studio.</em></h2></div><p className="max-w-xs text-sm leading-6" style={{ color: SOFT }}>From the first conversation to the final installation, the useful details stay connected.</p></div>
            <div className="mt-10 grid gap-px bg-[#d7d0c4] sm:grid-cols-2 lg:grid-cols-3">{["Consultation", "Measurement", "Design", "Fabrication", "Finish", "Installation"].map((step, index) => <div key={step} className="bg-[#f2eee6] p-6"><div className="text-[10px] font-bold tracking-[0.14em]" style={{ color: RUST }}>0{index + 1}</div><h3 className="mt-8 text-2xl" style={{ fontFamily: "var(--app-font-serif)" }}>{step}</h3><p className="mt-3 text-xs leading-5" style={{ color: SOFT }}>{["We learn how the property is used and what the entrance or railing needs to do.", "We verify the opening, structure, grade, access, clearances, and installation conditions.", "We develop the lines, proportions, hardware, material, and finish around the property.", "The approved design moves through the Iron Transformation shop.", "Preparation and protective finish are selected for the location and care plan.", "We fit, align, test, and hand over the finished work at the property."][index]}</p></div>)}</div>
          </section>

          <section id="contact" className="grid border-b lg:grid-cols-[1fr_0.8fr]" style={{ borderColor: LINE }}>
            <div className="px-5 py-12 sm:px-8 sm:py-16 lg:px-12 lg:py-20"><div className="text-[10px] font-bold uppercase tracking-[0.22em]" style={{ color: RUST }}>Start a project</div><h2 className="mt-5 max-w-[620px] text-5xl leading-[0.9] tracking-[-0.06em] sm:text-6xl" style={{ fontFamily: "var(--app-font-serif)", fontWeight: 400 }}>Bring us the<br /><em style={{ color: RUST }}>opening.</em></h2><p className="mt-7 max-w-[410px] text-sm leading-6" style={{ color: SOFT }}>Tell us the city, the project, and the timing. Photos and an investment range are optional but useful for the first reply.</p><div className="mt-10 grid max-w-[440px] grid-cols-2 gap-x-5 gap-y-4 border-t pt-6" style={{ borderColor: LINE }}>{["Licensed & insured", "Built in Florida", "One studio, start to finish", "No invented local work"].map((item) => <div key={item} className="flex items-start gap-2 text-[10px] font-bold uppercase leading-4 tracking-[0.11em]" style={{ color: SOFT }}><Check className="mt-0.5 h-3.5 w-3.5 shrink-0" style={{ color: GOLD }} /> {item}</div>)}</div></div>
            <div className="px-5 py-12 sm:px-8 sm:py-16 lg:px-10 lg:py-20" style={{ backgroundColor: SAND }}>
              {submitted ? (
                <div className="flex min-h-[420px] flex-col justify-center">
                  <div className="flex h-11 w-11 items-center justify-center" style={{ backgroundColor: GOLD, color: INK }}><Check className="h-5 w-5" /></div>
                  <div className="mt-7 text-3xl" style={{ fontFamily: "var(--app-font-serif)" }}>Brief received.</div>
                  <p className="mt-4 max-w-[320px] text-sm leading-6" style={{ color: SOFT }}>Thanks, {brief.name}. We’ll review your request and get back to you.</p>
                  <QuoteAppointmentFollowUp selection={appointmentSelection} className="mt-5" />
                  <a href={phoneHref} className="mt-8 inline-flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.16em]" style={{ color: RUST }}><Phone className="h-3.5 w-3.5" /> Call the studio</a>
                </div>
              ) : (
                <form onSubmit={submitBrief}>
                  <div className="text-[10px] font-bold uppercase tracking-[0.2em]" style={{ color: RUST }}>A short brief</div>
                  <div className="mt-7 grid gap-5">
                    <label className="block text-[10px] font-bold uppercase tracking-[0.14em]" style={{ color: SOFT }}>{isEs ? "Tu nombre *" : "Your name *"}
                      <input maxLength={160} autoComplete="name" value={brief.name} onChange={(event) => updateBrief("name", event.target.value)} aria-required="true" aria-invalid={Boolean(nameError)} aria-describedby={nameError ? "regional-name-error" : undefined} className="mt-2 h-11 w-full border-b bg-transparent text-sm outline-none" style={{ borderColor: "#bdb4a7" }} data-testid="input-regional-name" />
                    </label>
                    {nameError && <p id="regional-name-error" className="text-xs text-red-700" role="alert">{nameError}</p>}
                    <label className="block text-[10px] font-bold uppercase tracking-[0.14em]" style={{ color: SOFT }}>{isEs ? "Teléfono o correo electrónico *" : "Phone or email *"}
                      <input maxLength={254} autoComplete={contactValue.includes("@") ? "email" : "tel"} type="text" value={contactValue} onChange={(event) => updateContact(event.target.value)} aria-required="true" aria-invalid={Boolean(contactError)} aria-describedby={contactError ? "regional-contact-error" : undefined} className="mt-2 h-11 w-full border-b bg-transparent text-sm outline-none" style={{ borderColor: "#bdb4a7" }} data-testid="input-regional-contact" />
                    </label>
                    {contactError && <p id="regional-contact-error" className="text-xs text-red-700" role="alert">{contactError}</p>}
                  </div>
                  <details className="mt-6 border-t pt-4" style={{ borderColor: LINE }}>
                    <summary className="cursor-pointer text-[10px] font-bold uppercase tracking-[0.14em]" style={{ color: SOFT }}>
                      {isEs ? "Detalles opcionales" : "Optional details"}
                    </summary>
                    <div className="mt-5 grid gap-5 sm:grid-cols-2">
                      <label className="block text-[10px] font-bold uppercase tracking-[0.14em]" style={{ color: SOFT }}>{isEs ? "Ciudad del proyecto" : "Project city"}
                        <select value={brief.city} onChange={(event) => updateBrief("city", event.target.value)} className="mt-2 h-11 w-full border-b bg-transparent text-sm outline-none" style={{ borderColor: "#bdb4a7" }}>
                          <option value="">{isEs ? "Seleccionar una ciudad (opcional)" : "Select a city (optional)"}</option>
                          {config.serviceAreas.map((city) => <option key={city} value={city}>{city}</option>)}
                        </select>
                      </label>
                      <label className="block text-[10px] font-bold uppercase tracking-[0.14em]" style={{ color: SOFT }}>{isEs ? "Plazo" : "Timeline"}
                        <select value={brief.timeline} onChange={(event) => updateBrief("timeline", event.target.value)} className="mt-2 h-11 w-full border-b bg-transparent text-sm outline-none" style={{ borderColor: "#bdb4a7" }}><option value="">{isEs ? "Aún no definido" : "Not decided yet"}</option><option>Within 1–3 months</option><option>Within 3–6 months</option><option>Planning ahead</option></select>
                      </label>
                      <label className="block text-[10px] font-bold uppercase tracking-[0.14em]" style={{ color: SOFT }}>{isEs ? "Rango de inversión (opcional)" : "Investment range (optional)"}
                        <select value={brief.budget} onChange={(event) => updateBrief("budget", event.target.value)} className="mt-2 h-11 w-full border-b bg-transparent text-sm outline-none" style={{ borderColor: "#bdb4a7" }}><option value="">{isEs ? "Prefiero no indicarlo" : "Prefer not to say"}</option><option>Under $5,000</option><option>$5,000–$10,000</option><option>$10,000–$20,000</option><option>$20,000+</option></select>
                      </label>
                      <label className="block text-[10px] font-bold uppercase tracking-[0.14em] sm:col-span-2" style={{ color: SOFT }}>{isEs ? "Cuéntanos un poco más (opcional)" : "Tell us a little more (optional)"}
                        <textarea value={brief.notes} onChange={(event) => updateBrief("notes", event.target.value)} className="mt-2 min-h-20 w-full resize-y border-b bg-transparent py-2 text-sm outline-none" style={{ borderColor: "#bdb4a7" }} data-testid="input-regional-notes" />
                      </label>
                      <div className="sm:col-span-2">
                        <input ref={fileInputRef} type="file" accept="image/*" multiple onChange={handlePhotoUpload} className="sr-only" />
                        <button type="button" onClick={() => fileInputRef.current?.click()} className="inline-flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.14em]" style={{ color: RUST }} data-testid="button-regional-add-photos"><Upload className="h-3.5 w-3.5" /> {uploading ? (isEs ? "Subiendo..." : "Uploading...") : (isEs ? "Agregar fotos opcionales" : "Add optional photos")}</button>
                        {photos.length > 0 && <div className="mt-2 text-[10px]" style={{ color: SOFT }}>{photos.map((photo) => photo.name).join(" · ")}</div>}
                      </div>
                      <div className="sm:col-span-2">
                        <QuoteAppointmentChoice compact selection={appointmentSelection} onChange={setAppointmentSelection} />
                      </div>
                    </div>
                  </details>
                  {error && <p className="mt-4 text-xs font-semibold text-red-700" role="alert">{error}</p>}
                  <button type="submit" disabled={createQuote.isPending || uploading} className="mt-8 flex min-h-[52px] w-full items-center justify-center gap-3 px-5 text-[10px] font-bold uppercase tracking-[0.17em] disabled:cursor-wait disabled:opacity-60" style={{ backgroundColor: INK, color: PAPER }} data-testid="button-regional-submit">{createQuote.isPending ? (isEs ? "Enviando..." : "Sending...") : (isEs ? "Enviar solicitud" : "Send the brief")} <ArrowRight className="h-4 w-4" style={{ color: GOLD }} /></button>
                </form>
              )}
            </div>
          </section>
          {submitted && (
            <div id="regional-quote-receipt" className="scroll-mt-28 border-b px-5 py-8 sm:px-8 lg:px-12" style={{ borderColor: LINE, backgroundColor: SAND }}>
              <QuoteSubmissionSummary
                className="mx-auto max-w-5xl"
                items={confirmationItems}
                images={confirmationImages}
                appointmentSelection={appointmentSelection}
              />
            </div>
          )}

          <section className="border-b px-5 py-12 sm:px-8 sm:py-14 lg:px-12" style={{ borderColor: LINE, backgroundColor: SAND }}><div className="text-[10px] font-bold uppercase tracking-[0.22em]" style={{ color: RUST }}>Service areas</div><div className="mt-5 flex flex-wrap gap-x-5 gap-y-3 text-sm" style={{ color: SOFT }}>{config.serviceAreas.map((area) => <span key={area} className="flex items-center gap-2"><MapPin className="h-3.5 w-3.5" style={{ color: GOLD }} />{area}</span>)}</div></section>
          <section className="border-b px-5 py-12 sm:px-8 sm:py-14 lg:px-12" style={{ borderColor: LINE }}><div className="text-[10px] font-bold uppercase tracking-[0.22em]" style={{ color: RUST }}>Questions</div><div className="mt-7 divide-y" style={{ borderColor: LINE }}>{config.faqs.map((faq) => <details key={faq.question} className="group py-5"><summary className="flex cursor-pointer list-none items-center justify-between gap-6 text-lg" style={{ fontFamily: "var(--app-font-serif)" }}>{faq.question}<ChevronDown className="h-4 w-4 shrink-0 transition-transform group-open:rotate-180" style={{ color: RUST }} /></summary><p className="mt-3 max-w-3xl text-sm leading-6" style={{ color: SOFT }}>{faq.answer}</p></details>)}</div></section>
          <footer className="flex flex-col justify-between gap-4 px-5 py-7 text-[9px] font-bold uppercase tracking-[0.18em] sm:flex-row sm:items-center sm:px-8 lg:px-12" style={{ backgroundColor: PAPER, color: SOFT }}><span style={{ color: INK }}>Iron Transformation / Clearwater, FL</span><span>Measured / fabricated / finished / installed</span></footer>
        </div>
      </div>
    </main>
  );
}