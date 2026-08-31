import { useEffect, useRef, useState } from "react";
import { useLocation, useSearch } from "wouter";
import { useCreateQuote } from "@workspace/api-client-react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  CircleHelp,
  Clock3,
  Compass,
  Hammer,
  ImagePlus,
  Mail,
  MapPin,
  Minus,
  Phone,
  Plus,
  Ruler,
  Sparkles,
  Upload,
  X,
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { useSEO } from "@/hooks/useSEO";
import { useTranslation } from "react-i18next";
import { useUpload } from "@workspace/object-storage-web";
import { trackEvent } from "@/lib/analytics";
import { LocalCaptcha } from "@/components/LocalCaptcha";
import { clearQuoteDraft, QUOTE_DRAFT_STORAGE_KEY, readQuoteDraft, type QuoteDraft } from "@/components/QuoteRecoveryPrompt";

const styleModern = "/images/railing-exterior-aluminum.jpg";
const styleClassic = "/images/railing-classic-01.webp";
const styleMediterranean = "/images/railing-ornamental-01.jpg";
const quoteProjectImages = {
  gate: "/images/gate-hero-verified.jpg",
  railing: "/images/quote/quote-railing.jpg",
  door: "/images/door-hero-verified.jpg",
  fence: "/images/fence-hero-verified.jpeg",
  balcony: "/images/railing-detail-01.jpg",
  ornament: "/images/railing-ornamental-01.jpg",
};

type ContactPreference = "call" | "email";
type BriefContext = "home" | "builder" | "commercial";

interface ProjectOption {
  id: string;
  number: string;
  title: string;
  note: string;
  image: string;
}

export default function QuoteConfigurator() {
  const { t } = useTranslation();
  const searchString = useSearch();
  const params = new URLSearchParams(searchString);
  const shouldRecover = params.get("recover") === "1";
  const pageSource = params.get("page_source") || undefined;
  const referenceId = params.get("reference") || undefined;
  const referencedProject = params.get("project") || undefined;
  const quoteService = params.get("service") || "";
  const isIronDoorsQuote = quoteService === "iron-doors";
  const isIronGatesQuote = quoteService === "gates";
  const initialProjectId =
    isIronDoorsQuote
      ? "door"
      : isIronGatesQuote
        ? "gate"
        : quoteService === "fencing"
          ? "fence"
          : quoteService === "stairs"
            ? "balcony"
            : quoteService === "railings"
              ? "rail"
              : quoteService === "ornamental-metalwork"
                ? "ornament"
                : "gate";

  useSEO({
    title: "Get a Free Custom Iron Quote – Clearwater, FL | All of Florida",
    description:
      "Request a free estimate for custom iron railings, gates, doors, and fences anywhere in Florida. Based in Clearwater — our guided project brief makes it easy. We respond within 24 hours.",
    canonical: "https://irontransformation.com/quote",
  });

  const initialProjectType =
    initialProjectId === "door"
      ? t("quote.type_door")
      : initialProjectId === "fence"
        ? t("quote.type_fence")
        : initialProjectId === "balcony"
          ? t("quote.type_balcony")
          : initialProjectId === "rail"
            ? t("quote.type_railing")
            : initialProjectId === "ornament"
              ? t("quote.type_ornament")
              : t("quote.type_gate");

  const [step, setStep] = useState(1);
  const [, setLocation] = useLocation();
  const createQuote = useCreateQuote();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const storageBase = `${import.meta.env.BASE_URL?.replace(/\/$/, "") || ""}/api/storage`;
  const { uploadFile, isUploading } = useUpload({ basePath: storageBase });

  const [projectId, setProjectId] = useState(initialProjectId);
  const [contextId, setContextId] = useState<BriefContext>("home");
  const [formData, setFormData] = useState({
    projectType: initialProjectType,
    style: "",
    material: t("quote.mat_iron"),
    finish: t("quote.fin_black"),
    width: "",
    height: "",
    sections: "1",
    customerName: "",
    customerEmail: "",
    customerPhone: "",
    city: "",
    zipCode: "",
    notes: "",
    contactPreference: "call" as ContactPreference,
    smsConsent: false,
  });
  const [uploadedPhotos, setUploadedPhotos] = useState<{ name: string; url: string }[]>([]);
  const [smsStatus, setSmsStatus] = useState<"sent" | "failed" | "not_requested" | null>(null);
  const [showHelp, setShowHelp] = useState(false);
  const [contactValidation, setContactValidation] = useState(false);
  const [captchaToken, setCaptchaToken] = useState("");
  const [captchaAnswer, setCaptchaAnswer] = useState("");
  const [captchaVisible, setCaptchaVisible] = useState(false);
  const [draftReady, setDraftReady] = useState(false);

  useEffect(() => {
    const draft = shouldRecover ? readQuoteDraft() : null;
    if (draft) {
      setStep(draft.step);
      setProjectId(draft.projectId);
      setContextId(draft.contextId);
      setFormData((previous) => ({
        ...previous,
        ...Object.fromEntries(Object.entries(draft.formData).filter(([key]) => key in previous)),
      }));
      setUploadedPhotos(draft.uploadedPhotos);
    }
    setDraftReady(true);
  }, [shouldRecover]);

  useEffect(() => {
    if (!draftReady || step === 6) return;
    const hasProgress =
      step > 1 ||
      projectId !== initialProjectId ||
      Boolean(formData.style || formData.width || formData.height || formData.customerName || formData.customerEmail || formData.customerPhone || formData.city || formData.zipCode || formData.notes || uploadedPhotos.length);
    if (!hasProgress) return;
    const draft: QuoteDraft = {
      version: 1,
      savedAt: Date.now(),
      step,
      projectId,
      contextId,
      formData,
      uploadedPhotos,
    };
    try {
      window.localStorage.setItem(QUOTE_DRAFT_STORAGE_KEY, JSON.stringify(draft));
    } catch {
      // The quote remains usable when browser storage is unavailable.
    }
  }, [draftReady, step, projectId, contextId, formData, uploadedPhotos, initialProjectId]);

  useEffect(() => {
    trackEvent("quote_started", pageSource ? { page_source: pageSource } : undefined);
  }, [pageSource]);

  const PROJECTS: ProjectOption[] = [
    {
      id: "gate",
      number: "01",
      title: t("quote.type_gate"),
      note: t("quote.project_gate_note"),
      image: quoteProjectImages.gate,
    },
    {
      id: "rail",
      number: "02",
      title: t("quote.type_railing"),
      note: t("quote.project_rail_note"),
      image: quoteProjectImages.railing,
    },
    {
      id: "door",
      number: "03",
      title: t("quote.type_door"),
      note: t("quote.project_door_note"),
      image: quoteProjectImages.door,
    },
    {
      id: "fence",
      number: "04",
      title: t("quote.type_fence"),
      note: t("quote.project_fence_note"),
      image: quoteProjectImages.fence,
    },
    {
      id: "balcony",
      number: "05",
      title: t("quote.type_balcony"),
      note: t("quote.project_stairs_note"),
      image: quoteProjectImages.balcony,
    },
    {
      id: "ornament",
      number: "06",
      title: t("quote.type_ornament"),
      note: t("quote.project_ornament_note"),
      image: quoteProjectImages.ornament,
    },
  ];

  const STYLE_OPTIONS = [
    { id: "Modern Minimalist", img: styleModern, descKey: "style_modern_desc" },
    { id: "Classic Ornamental", img: styleClassic, descKey: "style_classic_desc" },
    { id: "Mediterranean", img: styleMediterranean, descKey: "style_med_desc" },
    { id: "Industrial", img: styleModern, descKey: "style_ind_desc" },
  ];

  const MATERIALS = [
    { id: t("quote.mat_iron"), descKey: "quote.mat_iron_desc" },
    { id: t("quote.mat_aluminum"), descKey: "quote.mat_aluminum_desc" },
    { id: t("quote.mat_steel"), descKey: "quote.mat_steel_desc" },
  ];

  const FINISHES = [
    { id: t("quote.fin_black"), color: "#2b2a28" },
    { id: t("quote.fin_bronze"), color: "#6b4b2a" },
    { id: t("quote.fin_raw"), color: "#8a867e" },
    { id: t("quote.fin_custom"), color: "linear-gradient(135deg,#b99754,#d9c292,#6e5d45)" },
  ];

  const CONTEXTS: { id: BriefContext; icon: string; title: string; caption: string }[] = [
    { id: "home", icon: "⌂", title: t("quote.context_home"), caption: t("quote.context_home_desc") },
    { id: "builder", icon: "▦", title: t("quote.context_builder"), caption: t("quote.context_builder_desc") },
    { id: "commercial", icon: "▤", title: t("quote.context_commercial"), caption: t("quote.context_commercial_desc") },
  ];

  const selectedProject = PROJECTS.find((item) => item.id === projectId) ?? PROJECTS[0];
  const selectedMaterial = MATERIALS.find((item) => item.id === formData.material) ?? MATERIALS[0];
  const selectedFinish = FINISHES.find((item) => item.id === formData.finish) ?? FINISHES[0];
  const selectedContext = CONTEXTS.find((item) => item.id === contextId) ?? CONTEXTS[0];
  const progress = step === 1 ? "01 / 03" : step === 2 ? "02 / 03" : "03 / 03";
  const contactReady =
    Boolean(formData.customerName.trim()) &&
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.customerEmail.trim()) &&
    Boolean(formData.customerPhone.trim()) &&
    /^\d{5}$/.test(formData.zipCode.trim());

  const updateForm = (field: keyof typeof formData, value: string) => {
    setFormData((previous) => ({ ...previous, [field]: value }));
  };

  const chooseProject = (project: ProjectOption) => {
    setProjectId(project.id);
    updateForm("projectType", project.title);
  };

  const handlePhotoUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = event.target.files;
    if (!files) return;
    for (const file of Array.from(files).slice(0, 6 - uploadedPhotos.length)) {
      const response = await uploadFile(file);
      if (response) {
        setUploadedPhotos((previous) => [
          ...previous,
          { name: file.name, url: `${storageBase}${response.objectPath}` },
        ]);
      }
    }
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    setContactValidation(true);
    if (!contactReady) {
      setStep(3);
      return;
    }
    if (!captchaVisible) {
      setCaptchaVisible(true);
      return;
    }
    const contactLabel =
      formData.contactPreference === "call" ? t("quote.contact_call") : t("quote.contact_email_opt");
    const contextLabel = selectedContext.title;
    createQuote.mutate(
      {
        data: {
          projectType: formData.projectType,
          style: formData.style,
          material: formData.material,
          finish: formData.finish,
          width: Number(formData.width) || undefined,
          height: Number(formData.height) || undefined,
          sections: Number(formData.sections) || 1,
          customerName: formData.customerName,
          customerEmail: formData.customerEmail,
          customerPhone: formData.customerPhone,
           captchaToken,
           captchaAnswer,
          smsConsent: formData.smsConsent,
          imageUrls: uploadedPhotos.map((photo) => photo.url),
          pageSource,
          city: formData.city,
          zipCode: formData.zipCode,
          notes: [
            formData.notes,
            `Project context: ${contextLabel}`,
            `Preferred contact: ${contactLabel}`,
            referencedProject ? `Inspired by: ${referencedProject}` : "",
            referenceId ? `Portfolio project reference: ${referenceId}` : "",
            uploadedPhotos.length ? `[${uploadedPhotos.length} photo(s) attached]` : "",
          ]
            .filter(Boolean)
            .join("\n\n"),
        },
      },
      {
        onSuccess: (response) => {
          trackEvent("quote_submitted", {
            photos: uploadedPhotos.length,
            ...(pageSource ? { page_source: pageSource } : {}),
          });
          setSmsStatus(
            !formData.smsConsent
              ? "not_requested"
              : (response as any)?.sms?.ok
                ? "sent"
                : "failed",
          );
          setStep(6);
           clearQuoteDraft();
        },
      },
    );
  };

  if (step === 6) {
    const isCall = formData.contactPreference === "call";
    const contactLabel = isCall ? t("quote.contact_call") : t("quote.contact_email_opt");
    const contactDetail = isCall
      ? t("quote.contact_reach_call", { phone: formData.customerPhone || "the number you provided" })
      : t("quote.contact_reach_email", { email: formData.customerEmail });

    return (
      <div className="min-h-screen bg-background px-6 pb-20 pt-32">
        <div className="mx-auto w-full max-w-3xl">
          <div className="mb-10 text-center">
            <div className="mx-auto mb-8 flex h-24 w-24 items-center justify-center border border-primary/30 bg-primary/20 text-primary">
              <Check className="h-12 w-12" />
            </div>
            <h1 className="mb-4 font-display text-5xl font-bold uppercase tracking-tight">{t("quote.success_title")}</h1>
            <p className="text-lg font-light text-muted-foreground">{t("quote.success_sub", { name: formData.customerName })}</p>
          </div>
          <div className="mb-8 border border-border bg-card p-8">
            <div className="mb-6 text-xs font-bold uppercase tracking-widest text-muted-foreground">{t("quote.success_next_label")}</div>
            <div className="space-y-5">
              <div className="flex items-start gap-4 border border-primary/30 bg-primary/10 p-4">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center border border-primary/40 bg-primary/20 text-primary">
                  {isCall ? <Phone className="h-5 w-5" /> : <Mail className="h-5 w-5" />}
                </div>
                <div>
                  <div className="mb-1 text-xs font-bold uppercase tracking-widest text-primary">{t("quote.by_contact_method", { method: contactLabel })}</div>
                  <div className="text-sm text-foreground">{contactDetail}</div>
                </div>
              </div>
              {formData.customerPhone && (
                <div className="flex items-start gap-4 border border-border bg-background p-4">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center border border-border text-muted-foreground">
                    <Phone className="h-5 w-5" />
                  </div>
                  <div>
                    <div className="mb-1 text-xs font-bold uppercase tracking-widest text-muted-foreground">
                       {smsStatus === "sent"
                         ? t("quote.success_sms_label")
                         : smsStatus === "not_requested"
                           ? t("quote.success_sms_not_requested_label")
                           : t("quote.success_sms_pending_label")}
                    </div>
                    <div className="text-sm text-foreground">
                       {smsStatus === "sent"
                         ? t("quote.success_sms_desc", { phone: formData.customerPhone })
                         : smsStatus === "not_requested"
                           ? t("quote.success_sms_not_requested_desc")
                           : t("quote.success_sms_pending_desc", { phone: formData.customerPhone })}
                    </div>
                  </div>
                </div>
              )}
              {[
                { labelKey: "quote.success_step1_label", textKey: "quote.success_step1_text" },
                { labelKey: "quote.success_step2_label", textKey: "quote.success_step2_text" },
                { labelKey: "quote.success_step3_label", textKey: "quote.success_step3_text" },
              ].map((item) => (
                <div key={item.labelKey} className="flex items-start gap-4">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center border border-border bg-background text-muted-foreground"><Check className="h-4 w-4" /></div>
                  <div>
                    <div className="mb-0.5 text-xs font-bold uppercase tracking-widest text-muted-foreground">{t(item.labelKey)}</div>
                    <div className="text-sm text-foreground">{t(item.textKey)}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
          <div className="mb-8 border border-border bg-card p-6">
            <div className="mb-4 text-xs font-bold uppercase tracking-widest text-muted-foreground">{t("quote.summary_label")}</div>
            <div className="grid grid-cols-2 gap-4 text-sm">
              {[
                { label: t("quote.summary_type"), value: formData.projectType },
                { label: t("quote.summary_style"), value: formData.style },
                { label: t("quote.summary_material"), value: formData.material },
                { label: t("quote.summary_finish"), value: formData.finish },
                { label: t("quote.summary_dimensions"), value: formData.width ? `${formData.width}ft × ${formData.height}ft` : t("quote.summary_to_confirm") },
                { label: t("quote.summary_sections"), value: formData.sections },
                { label: t("quote.summary_location"), value: [formData.city, formData.zipCode].filter(Boolean).join(", ") || t("quote.summary_to_confirm") },
              ].map(({ label, value }) => (
                <div key={label}>
                  <div className="text-[10px] uppercase tracking-widest text-muted-foreground">{label}</div>
                  <div className="font-semibold">{value || "—"}</div>
                </div>
              ))}
            </div>
          </div>
          <div className="flex flex-col gap-4 sm:flex-row">
            <button onClick={() => setLocation("/")} className="inline-flex h-12 flex-1 items-center justify-center bg-primary px-8 text-xs font-bold uppercase tracking-widest text-primary-foreground hover:bg-primary/90">{t("quote.btn_return_home")}</button>
            <button onClick={() => setLocation(isIronDoorsQuote ? "/iron-doors#projects" : isIronGatesQuote ? "/gates#projects" : "/portfolio")} className="inline-flex h-12 flex-1 items-center justify-center border border-border px-8 text-xs font-bold uppercase tracking-widest text-foreground transition-colors hover:border-primary">{t("quote.btn_view_work")}</button>
          </div>
        </div>
      </div>
    );
  }

  const canAdvance =
    step === 1 ? Boolean(formData.projectType) : step === 2 ? Boolean(formData.style) : true;

  return (
    <div className="min-h-screen overflow-hidden bg-[#eee9df] pt-24 text-foreground md:pt-28">
      <div className="border-y border-[#d8d0c2] bg-[#f5f1e9] px-6 py-3 sm:px-10 lg:px-14">
        <div className="mx-auto flex max-w-[1640px] items-center justify-between gap-4 text-[10px] font-bold uppercase tracking-[0.16em] text-muted-foreground">
          <span className="flex items-center gap-2 text-foreground"><span className="h-1.5 w-1.5 rounded-full bg-emerald-600" /> {t("quote.concierge_label")}</span>
          <div className="hidden items-center gap-6 md:flex">
            <span className="flex items-center gap-2"><Clock3 className="h-3.5 w-3.5 text-primary" /> {t("quote.reply_time")}</span>
            <button type="button" onClick={() => setShowHelp(true)} className="flex items-center gap-2 transition-colors hover:text-primary"><CircleHelp className="h-3.5 w-3.5" /> {t("quote.need_help")}</button>
          </div>
          <button type="button" onClick={() => setShowHelp(true)} className="flex h-8 w-8 items-center justify-center border border-border text-muted-foreground md:hidden" aria-label={t("quote.need_help")}><CircleHelp className="h-4 w-4" /></button>
        </div>
      </div>

      <form onSubmit={handleSubmit} noValidate className="mx-auto grid min-h-[calc(100vh-9rem)] max-w-[1640px] grid-cols-1 lg:grid-cols-[220px_minmax(0,1fr)_330px]">
        <aside className="hidden border-r border-[#d8d0c2] bg-[#e9e3d8] px-8 py-12 lg:block">
          <div className="text-[9px] font-bold uppercase tracking-[0.24em] text-[#a07c5c]">{t("quote.brief_label")}</div>
          <h1 className="mt-5 max-w-[150px] font-display text-4xl font-bold leading-[0.92] tracking-[-0.06em]">{t("quote.brief_title")}</h1>
          <p className="mt-5 text-xs leading-5 text-muted-foreground">{t("quote.brief_sub")}</p>
          <div className="mt-14 space-y-7">
            {[
              ["01", t("quote.step_project")],
              ["02", t("quote.step_material_finish")],
              ["03", t("quote.step_context")],
            ].map(([number, label], index) => (
              <button key={number} type="button" onClick={() => setStep(index + 1)} className={`group flex w-full items-start gap-3 text-left ${step === index + 1 ? "text-foreground" : "text-[#9c9588]"}`}>
                <span className={`flex h-7 w-7 shrink-0 items-center justify-center border text-[10px] font-bold ${step === index + 1 ? "border-primary bg-primary text-primary-foreground" : "border-[#cfc5b6]"}`}>{number}</span>
                <span className="pt-1 text-[10px] font-bold uppercase tracking-[0.15em]">{label}</span>
              </button>
            ))}
          </div>
          <div className="mt-16 border-t border-[#d2c8b9] pt-5">
            <div className="text-[9px] font-bold uppercase tracking-[0.2em] text-[#a07c5c]">{t("quote.studio_note_label")}</div>
            <p className="mt-3 text-xs leading-5 text-muted-foreground">{t("quote.studio_note")}</p>
            <div className="mt-4 flex items-center gap-2 text-[9px] font-bold uppercase tracking-[0.15em] text-foreground"><span className="flex h-6 w-6 items-center justify-center rounded-full bg-foreground text-primary">IT</span> Iron Transformation</div>
          </div>
        </aside>

        <section className="min-w-0 px-5 py-8 sm:px-8 sm:py-10 lg:px-12 lg:py-14">
          <div className="flex items-center justify-between">
            <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#a07c5c]">{t("quote.quieter_way")}</div>
            <div className="font-mono text-[11px] font-bold tracking-[0.14em] text-muted-foreground">{progress}</div>
          </div>
          <div className="mt-3 h-[3px] w-full bg-[#d8d0c2]"><div className="h-full bg-primary transition-all duration-500" style={{ width: `${(step / 3) * 100}%` }} /></div>

          {step === 1 && (
            <div className="mt-12 animate-[fadein_.35s_ease-out]">
              <div className="max-w-xl">
                <div className="flex items-center gap-3 text-[10px] font-bold uppercase tracking-[0.18em] text-[#a07c5c]"><Compass className="h-4 w-4" /> {t("quote.project_eyebrow")}</div>
                <h2 className="mt-4 max-w-2xl font-display text-5xl font-bold leading-[0.95] tracking-[-0.065em] sm:text-6xl">{t("quote.project_title_1")}<br /><em className="font-normal text-primary">{t("quote.project_title_2")}</em></h2>
                <p className="mt-5 max-w-md text-sm leading-6 text-muted-foreground">{t("quote.project_sub")}</p>
              </div>
              <div className="mt-10 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {PROJECTS.map((project) => (
                  <button key={project.id} type="button" onClick={() => chooseProject(project)} className={`group relative overflow-hidden border text-left transition-all duration-300 hover:-translate-y-1 ${projectId === project.id ? "border-primary bg-[#f5f1e9] shadow-[6px_6px_0_#dca56f]" : "border-[#d5ccbe] bg-[#e7e1d6]"}`}>
                    <div className="relative h-36 overflow-hidden bg-secondary">
                      <img src={project.image} alt={project.title} width={900} height={700} loading="lazy" decoding="async" className={`h-full w-full object-cover transition-all duration-500 ${projectId === project.id ? "scale-105 saturate-[.9]" : "grayscale-[35%] opacity-80 group-hover:grayscale-0 group-hover:opacity-100"}`} />
                      <div className="absolute left-3 top-3 flex h-7 w-7 items-center justify-center bg-[#f5f1e9] text-[10px] font-bold text-primary">{project.number}</div>
                      {projectId === project.id && <div className="absolute right-3 top-3 flex h-7 w-7 items-center justify-center rounded-full bg-primary text-primary-foreground"><Check className="h-4 w-4" /></div>}
                    </div>
                    <div className="p-4">
                      <div className="font-display text-lg font-bold tracking-[-0.03em]">{project.title}</div>
                      <div className="mt-2 text-[11px] leading-4 text-muted-foreground">{project.note}</div>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="mt-12 animate-[fadein_.35s_ease-out]">
              <div className="flex items-center gap-3 text-[10px] font-bold uppercase tracking-[0.18em] text-[#a07c5c]"><Hammer className="h-4 w-4" /> {t("quote.material_eyebrow")}</div>
              <h2 className="mt-4 max-w-2xl font-display text-5xl font-bold leading-[0.95] tracking-[-0.065em] sm:text-6xl">{t("quote.material_title_1")}<br /><em className="font-normal text-primary">{t("quote.material_title_2")}</em></h2>
              <p className="mt-5 max-w-lg text-sm leading-6 text-muted-foreground">{t("quote.material_sub")}</p>

              <div className="mt-10">
                <div className="mb-4 text-[10px] font-bold uppercase tracking-[0.18em] text-muted-foreground">{t("quote.s3_mat_label")}</div>
                <div className="grid gap-3 md:grid-cols-3">
                  {MATERIALS.map((material) => (
                    <button key={material.id} type="button" onClick={() => updateForm("material", material.id)} className={`border p-4 text-left transition-colors ${formData.material === material.id ? "border-primary bg-[#e7e1d6]" : "border-[#d8d0c2] bg-[#f5f1e9] hover:border-primary"}`}>
                      <div className="font-display text-lg font-bold">{material.id}</div>
                      <div className="mt-1 text-[11px] leading-4 text-muted-foreground">{t(material.descKey)}</div>
                    </button>
                  ))}
                </div>
              </div>

              <div className="mt-8">
                <div className="mb-4 text-[10px] font-bold uppercase tracking-[0.18em] text-muted-foreground">{t("quote.s3_fin_label")}</div>
                <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                  {FINISHES.map((finish) => (
                    <button key={finish.id} type="button" onClick={() => updateForm("finish", finish.id)} className={`border p-4 text-left transition-colors ${formData.finish === finish.id ? "border-primary bg-[#e7e1d6]" : "border-[#d8d0c2] bg-[#f5f1e9] hover:border-primary"}`}>
                      <span className="mb-3 block h-8 w-8 border-4 border-[#f5f1e9] shadow-[0_0_0_1px_#c8bfb0]" style={{ background: finish.color }} />
                      <span className="block text-[10px] font-bold uppercase leading-tight tracking-[0.12em]">{finish.id}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="mt-8">
                <div className="mb-4 text-[10px] font-bold uppercase tracking-[0.18em] text-muted-foreground">{t("quote.step_style")}</div>
                <div className="grid gap-3 sm:grid-cols-2">
                  {STYLE_OPTIONS.map((style) => (
                    <button key={style.id} type="button" onClick={() => updateForm("style", style.id)} className={`flex items-center gap-3 border p-3 text-left transition-colors ${formData.style === style.id ? "border-primary bg-[#e7e1d6]" : "border-[#d8d0c2] bg-[#f5f1e9] hover:border-primary"}`}>
                      <img src={style.img} alt={`${style.id} ironwork style`} width={160} height={112} loading="lazy" decoding="async" className={`h-14 w-20 object-cover ${formData.style === style.id ? "" : "grayscale-[35%]"}`} />
                      <span><span className="block text-xs font-bold uppercase tracking-[0.12em]">{style.id}</span><span className="mt-1 block text-[10px] text-muted-foreground">{t(`quote.${style.descKey}`, style.id)}</span></span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="mt-8 grid gap-3 sm:grid-cols-2">
                <label className="block"><span className="mb-2 block text-[10px] font-bold uppercase tracking-[0.15em] text-muted-foreground">{t("quote.s4_width")}</span><Input type="number" min="0" value={formData.width} onChange={(event) => updateForm("width", event.target.value)} placeholder="20" className="h-12 rounded-none border-[#d8d0c2] bg-[#f5f1e9]" /></label>
                <label className="block"><span className="mb-2 block text-[10px] font-bold uppercase tracking-[0.15em] text-muted-foreground">{t("quote.s4_height")}</span><Input type="number" min="0" value={formData.height} onChange={(event) => updateForm("height", event.target.value)} placeholder="4" className="h-12 rounded-none border-[#d8d0c2] bg-[#f5f1e9]" /></label>
              </div>
              <div className="mt-3 flex gap-3 border border-[#d8d0c2] bg-[#e7e1d6] p-4 text-[11px] leading-4 text-muted-foreground"><Ruler className="mt-0.5 h-4 w-4 shrink-0 text-primary" />{t("quote.s4_note")}</div>
            </div>
          )}

          {step === 3 && (
            <div className="mt-12 animate-[fadein_.35s_ease-out]">
              <div className="flex items-center gap-3 text-[10px] font-bold uppercase tracking-[0.18em] text-[#a07c5c]"><Sparkles className="h-4 w-4" /> {t("quote.context_eyebrow")}</div>
              <h2 className="mt-4 max-w-2xl font-display text-5xl font-bold leading-[0.95] tracking-[-0.065em] sm:text-6xl">{t("quote.context_title_1")}<br /><em className="font-normal text-primary">{t("quote.context_title_2")}</em></h2>
              <p className="mt-5 max-w-lg text-sm leading-6 text-muted-foreground">{t("quote.context_sub")}</p>
              <div className="mt-10 grid gap-3 sm:grid-cols-3">
                {CONTEXTS.map((context) => (
                  <button key={context.id} type="button" onClick={() => setContextId(context.id)} className={`border p-5 text-left transition-all ${contextId === context.id ? "border-primary bg-[#f5f1e9] shadow-[5px_5px_0_#dca56f]" : "border-[#d5ccbe] bg-[#e7e1d6] hover:border-primary"}`}>
                    <span className="font-display text-3xl text-primary">{context.icon}</span>
                    <span className="mt-5 block font-display text-lg font-bold">{context.title}</span>
                    <span className="mt-1 block text-[10px] uppercase tracking-[0.12em] text-muted-foreground">{context.caption}</span>
                    {contextId === context.id && <span className="mt-5 inline-flex items-center gap-1.5 text-[9px] font-bold uppercase tracking-[0.14em] text-primary"><Check className="h-3.5 w-3.5" /> {t("quote.selected")}</span>}
                  </button>
                ))}
              </div>

              <div className="mt-8 flex items-center justify-between gap-4 border border-[#d8d0c2] bg-[#e7e1d6] p-5">
                <div><div className="text-[10px] font-bold uppercase tracking-[0.15em] text-muted-foreground">{t("quote.openings_label")}</div><div className="mt-1 text-[11px] text-muted-foreground">{t("quote.openings_sub")}</div></div>
                <div className="flex items-center gap-3"><button type="button" onClick={() => updateForm("sections", String(Math.max(1, Number(formData.sections) - 1)))} className="flex h-8 w-8 items-center justify-center border border-[#c8bfb0] hover:bg-[#f5f1e9]" aria-label="Decrease quantity"><Minus className="h-3.5 w-3.5" /></button><span className="w-5 text-center font-mono text-sm font-bold">{formData.sections}</span><button type="button" onClick={() => updateForm("sections", String(Number(formData.sections) + 1))} className="flex h-8 w-8 items-center justify-center border border-[#c8bfb0] hover:bg-[#f5f1e9]" aria-label="Increase quantity"><Plus className="h-3.5 w-3.5" /></button></div>
              </div>

                <div className="mt-8 grid gap-5 border-t border-[#d8d0c2] pt-8 sm:grid-cols-2 lg:grid-cols-3">
                  <label className="block"><span className="mb-2 block text-[10px] font-bold uppercase tracking-[0.15em] text-muted-foreground">{t("quote.contact_name")}</span><Input required value={formData.customerName} onChange={(event) => updateForm("customerName", event.target.value)} placeholder={t("quote.contact_name")} className="h-12 rounded-none border-[#d8d0c2] bg-[#f5f1e9]" /></label>
                  <label className="block"><span className="mb-2 block text-[10px] font-bold uppercase tracking-[0.15em] text-muted-foreground">{t("quote.contact_email")}</span><Input required type="email" value={formData.customerEmail} onChange={(event) => updateForm("customerEmail", event.target.value)} placeholder={t("quote.contact_email")} className="h-12 rounded-none border-[#d8d0c2] bg-[#f5f1e9]" /></label>
                  <label className="block"><span className="mb-2 block text-[10px] font-bold uppercase tracking-[0.15em] text-muted-foreground">{t("quote.contact_phone")}</span><Input required type="tel" value={formData.customerPhone} onChange={(event) => updateForm("customerPhone", event.target.value)} placeholder="(813) 000-0000" className="h-12 rounded-none border-[#d8d0c2] bg-[#f5f1e9]" /></label>
                <label className="block"><span className="mb-2 block text-[10px] font-bold uppercase tracking-[0.15em] text-muted-foreground">{t("quote.contact_city")}</span><Input value={formData.city} onChange={(event) => updateForm("city", event.target.value)} placeholder={t("quote.contact_city_ph")} className="h-12 rounded-none border-[#d8d0c2] bg-[#f5f1e9]" /></label>
                 <label className="block"><span className="mb-2 block text-[10px] font-bold uppercase tracking-[0.15em] text-muted-foreground">{t("quote.contact_zip")}</span><Input required inputMode="numeric" pattern="[0-9]{5}" maxLength={5} value={formData.zipCode} onChange={(event) => updateForm("zipCode", event.target.value.replace(/\D/g, "").slice(0, 5))} placeholder="33755" className="h-12 rounded-none border-[#d8d0c2] bg-[#f5f1e9]" /></label>
              </div>
                {contactValidation && !contactReady && <p className="mt-4 text-xs font-semibold text-destructive">{t("quote.contact_required")}</p>}
                <label className="mt-6 flex items-start gap-3 border border-[#d8d0c2] bg-[#e7e1d6] p-4 text-xs leading-5 text-muted-foreground">
                  <input
                    type="checkbox"
                    checked={formData.smsConsent}
                    onChange={(event) => setFormData((previous) => ({ ...previous, smsConsent: event.target.checked }))}
                    className="mt-1 h-4 w-4 shrink-0 accent-primary"
                  />
                  <span>{t("quote.sms_consent")}</span>
                </label>

              <div className="mt-8">
                <label className="mb-3 block text-[10px] font-bold uppercase tracking-[0.15em] text-muted-foreground">{t("quote.photos_label")} <span className="font-normal normal-case tracking-normal text-muted-foreground/70">{t("quote.photos_hint")}</span></label>
                <div onClick={() => !isUploading && fileInputRef.current?.click()} className="flex cursor-pointer flex-col items-center justify-center gap-2 border border-dashed border-[#c8bfb0] bg-[#f5f1e9] p-7 text-center transition-colors hover:border-primary">
                  {isUploading ? <Upload className="h-7 w-7 animate-pulse text-primary" /> : <ImagePlus className="h-7 w-7 text-muted-foreground" />}
                  <span className="text-xs text-muted-foreground"><strong className="text-foreground">{isUploading ? "Uploading…" : t("quote.photos_upload")}</strong> {t("quote.photos_drop")}</span>
                  <span className="text-[10px] uppercase tracking-widest text-muted-foreground">{t("quote.photos_types")}</span>
                </div>
                <input ref={fileInputRef} type="file" multiple accept="image/*,.pdf" className="hidden" onChange={handlePhotoUpload} />
                {uploadedPhotos.length > 0 && <div className="mt-3 grid grid-cols-3 gap-3 sm:grid-cols-6">{uploadedPhotos.map((photo, index) => <div key={`${photo.name}-${index}`} className="group relative aspect-square overflow-hidden border border-border bg-secondary">{photo.url.toLowerCase().includes(".pdf") ? <div className="flex h-full items-center justify-center p-2 text-center text-[10px] text-muted-foreground">PDF</div> : <img src={photo.url} alt={photo.name} width={320} height={320} loading="lazy" decoding="async" className="h-full w-full object-cover" />}<button type="button" onClick={() => setUploadedPhotos((previous) => previous.filter((_, photoIndex) => photoIndex !== index))} className="absolute right-1 top-1 flex h-6 w-6 items-center justify-center bg-background/90 text-foreground opacity-0 transition-opacity group-hover:opacity-100" aria-label={`Remove ${photo.name}`}><X className="h-3 w-3" /></button></div>)}</div>}
              </div>
              <label className="mt-8 block"><span className="mb-2 block text-[10px] font-bold uppercase tracking-[0.15em] text-muted-foreground">{t("quote.notes_label")}</span><textarea value={formData.notes} onChange={(event) => updateForm("notes", event.target.value)} rows={3} placeholder={t("quote.notes_placeholder")} className="w-full resize-none border border-[#d8d0c2] bg-[#f5f1e9] px-3 py-3 text-sm text-foreground outline-none placeholder:text-muted-foreground focus:border-primary" /></label>
            </div>
          )}

          <div className="mt-14 flex items-center justify-between border-t border-[#d8d0c2] pt-6">
            <button type="button" onClick={() => setStep((current) => Math.max(1, current - 1))} disabled={step === 1} className={`flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.16em] ${step === 1 ? "invisible" : "text-muted-foreground hover:text-foreground"}`}><ArrowLeft className="h-4 w-4" /> {t("quote.btn_back")}</button>
            {step < 3 ? (
              <button type="button" onClick={() => setStep((current) => Math.min(3, current + 1))} disabled={!canAdvance} className="flex items-center gap-3 bg-foreground px-6 py-3.5 text-[10px] font-bold uppercase tracking-[0.17em] text-background transition-colors hover:bg-foreground/90 disabled:cursor-not-allowed disabled:opacity-40">{t("quote.btn_next")} <ArrowRight className="h-4 w-4" /></button>
            ) : (
               <div className="flex flex-col items-end gap-3">
                  {captchaVisible ? <LocalCaptcha onChange={({ token, answer }) => { setCaptchaToken(token); setCaptchaAnswer(answer); }} label={t("captcha.security_check")} /> : null}
                 <button type="submit" disabled={createQuote.isPending} className="flex items-center gap-3 bg-primary px-6 py-3.5 text-[10px] font-bold uppercase tracking-[0.17em] text-primary-foreground transition-colors hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-40">{createQuote.isPending ? t("quote.sending") : t("quote.btn_submit")} <ArrowRight className="h-4 w-4" /></button>
               </div>
            )}
          </div>
          {createQuote.isError && <p className="mt-4 text-right text-xs text-destructive">{t("quote.submit_error")}</p>}
        </section>

        <aside className="border-t border-[#3f403a] bg-[#252722] text-[#f3eee4] lg:border-l lg:border-t-0">
          <div className="flex h-full flex-col p-6 sm:p-8 lg:p-9">
            <div className="flex items-center justify-between"><div className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#df9353]">{t("quote.live_brief")}</div><div className="flex items-center gap-2 text-[9px] uppercase tracking-[0.15em] text-[#9d9a8e]"><span className="h-1.5 w-1.5 rounded-full bg-[#7ca06a]" /> {t("quote.saving")}</div></div>
            <div className="mt-9 overflow-hidden border border-[#484a42] bg-[#31332e]">
              <img src={selectedProject.image} alt={`${selectedProject.title} preview`} width={900} height={500} loading="lazy" decoding="async" className="h-44 w-full object-cover opacity-90" />
              <div className="p-5"><div className="text-[9px] font-bold uppercase tracking-[0.18em] text-[#df9353]">{selectedProject.number} / {selectedProject.title}</div><div className="mt-2 font-display text-3xl font-bold leading-[0.98]">{selectedProject.title}</div><div className="mt-4 flex items-center gap-2 text-[10px] text-[#aaa89e]"><MapPin className="h-3.5 w-3.5 text-[#df9353]" /> {[formData.city, formData.zipCode].filter(Boolean).join(", ") || t("quote.florida_context")} · {selectedContext.title}</div></div>
            </div>
            <div className="mt-7 space-y-4 border-t border-[#42443d] pt-5">
              <div className="flex justify-between gap-4 text-[10px] uppercase tracking-[0.14em]"><span className="text-[#96968b]">{t("quote.summary_style")}</span><span className="text-right font-bold text-[#ece6da]">{formData.style || t("quote.to_choose")}</span></div>
              <div className="flex justify-between gap-4 text-[10px] uppercase tracking-[0.14em]"><span className="text-[#96968b]">{t("quote.summary_material")}</span><span className="text-right font-bold text-[#ece6da]">{selectedMaterial.id}</span></div>
              <div className="flex justify-between gap-4 text-[10px] uppercase tracking-[0.14em]"><span className="text-[#96968b]">{t("quote.summary_finish")}</span><span className="text-right font-bold text-[#df9353]">{selectedFinish.id}</span></div>
              <div className="flex justify-between gap-4 text-[10px] uppercase tracking-[0.14em]"><span className="text-[#96968b]">{t("quote.summary_sections")}</span><span className="font-bold text-[#ece6da]">{formData.sections}</span></div>
            </div>
             <div className="mt-auto pt-10">
              <div className="mb-4 text-[10px] font-bold uppercase tracking-[0.18em] text-[#df9353]">{t("quote.send_to_studio")}</div>
               <div className="border border-[#484a42] bg-[#31332e] p-4 text-xs leading-5 text-[#aaa89e]">
                 <div className="mb-2 text-[9px] font-bold uppercase tracking-[0.16em] text-[#df9353]">{t("quote.contact_details_label")}</div>
                 <div className="text-[#f3eee4]">{formData.customerName || t("quote.contact_name")}</div>
                 <div>{formData.customerEmail || t("quote.contact_email")}</div>
                 <div>{formData.customerPhone || t("quote.contact_phone")} · {formData.zipCode || t("quote.contact_zip")}</div>
               </div>
              {step < 3 ? (
                <button type="button" onClick={() => setStep(3)} className="mt-3 flex h-12 w-full items-center justify-center gap-2 bg-primary text-[10px] font-bold uppercase tracking-[0.16em] text-primary-foreground transition-colors hover:bg-primary/90"><Ruler className="h-4 w-4" /> {t("quote.continue_to_context")}</button>
              ) : (
                  <button type="submit" disabled={createQuote.isPending} className="mt-3 flex h-12 w-full items-center justify-center gap-2 bg-primary text-[10px] font-bold uppercase tracking-[0.16em] text-primary-foreground transition-colors hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-50"><Ruler className="h-4 w-4" /> {createQuote.isPending ? t("quote.sending") : t("quote.request_next_step")}</button>
              )}
              <p className="mt-3 text-[9px] leading-4 text-[#85847a]">{t("quote.no_sales_sequence")}</p>
            </div>
            <div className="mt-8 flex items-center justify-between border-t border-[#42443d] pt-5 text-[9px] uppercase tracking-[0.13em] text-[#85847a]"><span>Clearwater, FL</span><a href="tel:+18137972316" className="hover:text-[#df9353]">+1 813 797 2316</a></div>
          </div>
        </aside>
      </form>

      {showHelp && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-foreground/60 p-5" onClick={() => setShowHelp(false)}>
          <div className="w-full max-w-sm border border-border bg-[#f5f1e9] p-7 text-foreground shadow-2xl" onClick={(event) => event.stopPropagation()}>
            <div className="flex items-start justify-between"><div><div className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#a07c5c]">{t("quote.concierge_label")}</div><h2 className="mt-3 font-display text-3xl font-bold leading-none">{t("quote.help_title")}</h2></div><button type="button" onClick={() => setShowHelp(false)} aria-label={t("quote.close_help")}><X className="h-5 w-5 text-muted-foreground" /></button></div>
            <p className="mt-5 text-sm leading-6 text-muted-foreground">{t("quote.help_sub")}</p>
            <a href="tel:+18137972316" className="mt-6 flex h-12 items-center justify-center gap-2 bg-foreground text-xs font-bold uppercase tracking-[0.16em] text-background">{t("quote.help_call")} <ArrowRight className="h-4 w-4 text-primary" /></a>
          </div>
        </div>
      )}
      <style>{`@keyframes fadein { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: translateY(0); } }`}</style>
    </div>
  );
}