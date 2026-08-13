import { useState, useRef, useEffect } from "react";
import { useLocation, useSearch } from "wouter";
import { useCreateQuote } from "@workspace/api-client-react";
import { Check, ArrowRight, ArrowLeft, Loader2, Upload, X, ImagePlus, Phone, MessageSquare, Mail } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useSEO } from "@/hooks/useSEO";
import { useTranslation } from "react-i18next";
import { useUpload } from "@workspace/object-storage-web";
import { trackEvent } from "@/lib/analytics";

const styleModern = "/images/railing-exterior-aluminum.jpg";
const styleClassic = "/images/railing-classic-01.webp";
const styleMediterranean = "/images/railing-ornamental-01.jpg";

export default function QuoteConfigurator() {
  const { t } = useTranslation();
  const searchString = useSearch();
  const params = new URLSearchParams(searchString);
  const pageSource = params.get("page_source") || undefined;
  const referenceId = params.get("reference") || undefined;
  const referencedProject = params.get("project") || undefined;
  const isIronDoorsQuote = params.get("service") === "iron-doors";
  const isIronGatesQuote = params.get("service") === "gates";
  useSEO({
    title: "Get a Free Custom Iron Quote – Clearwater, FL | All of Florida",
    description:
      "Request a free estimate for custom iron railings, gates, doors, and fences anywhere in Florida. Based in Clearwater — our step-by-step configurator makes it easy. We respond within 24 hours.",
    canonical: "https://irontransformation.com/quote",
  });

  const [step, setStep] = useState(1);
  const [, setLocation] = useLocation();
  const createQuote = useCreateQuote();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const storageBase = `${import.meta.env.BASE_URL?.replace(/\/$/, "") || ""}/api/storage`;
  const { uploadFile, isUploading } = useUpload({
    basePath: storageBase,
  });

  const [formData, setFormData] = useState({
    projectType: isIronDoorsQuote ? t("quote.type_door") : isIronGatesQuote ? t("quote.type_gate") : "",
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
    notes: "",
    contactPreference: "call" as "call" | "email",
  });

  const [uploadedPhotos, setUploadedPhotos] = useState<{ name: string; url: string }[]>([]);
  const [smsStatus, setSmsStatus] = useState<"sent" | "failed" | null>(null);

  useEffect(() => {
    trackEvent("quote_started", pageSource ? { page_source: pageSource } : undefined);
  }, [pageSource]);

  const STYLE_OPTIONS = [
    { id: "Modern Minimalist", img: styleModern, descKey: "style_modern_desc" },
    { id: "Classic Ornamental", img: styleClassic, descKey: "style_classic_desc" },
    { id: "Mediterranean", img: styleMediterranean, descKey: "style_med_desc" },
    { id: "Industrial", img: "/images/railing-exterior-aluminum.jpg", descKey: "style_ind_desc" },
  ];

  const STEP_LABELS = [
    t("quote.step_type"),
    t("quote.step_style"),
    t("quote.step_material"),
    t("quote.step_dimensions"),
    t("quote.step_contact"),
  ];

  const PROJECT_TYPES = [
    t("quote.type_railing"),
    t("quote.type_gate"),
    t("quote.type_door"),
    t("quote.type_fence"),
    t("quote.type_balcony"),
    t("quote.type_ornament"),
  ];

  const MATERIALS = [
    { id: t("quote.mat_iron"), descKey: "quote.mat_iron_desc" },
    { id: t("quote.mat_aluminum"), descKey: "quote.mat_aluminum_desc" },
    { id: t("quote.mat_steel"), descKey: "quote.mat_steel_desc" },
  ];

  const FINISHES = [
    { id: t("quote.fin_black"), color: "#1a1a1a" },
    { id: t("quote.fin_bronze"), color: "#6b4b2a" },
    { id: t("quote.fin_raw"), color: "#888" },
    { id: t("quote.fin_custom"), color: "conic-gradient(red,orange,yellow,green,blue,purple,red)" },
  ];

  const updateForm = (field: string, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files) return;
    for (const file of Array.from(files).slice(0, 6 - uploadedPhotos.length)) {
      const response = await uploadFile(file);
      if (response) {
        setUploadedPhotos(prev => [...prev, {
          name: file.name,
          url: `${storageBase}${response.objectPath}`,
        }]);
      }
    }
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const removePhoto = (idx: number) => {
    setUploadedPhotos(prev => prev.filter((_, i) => i !== idx));
  };

  const handleNext = () => setStep(s => Math.min(5, s + 1));
  const handlePrev = () => setStep(s => Math.max(1, s - 1));

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const contactLabel = formData.contactPreference === "call" ? t("quote.contact_call") : t("quote.contact_email_opt");
    createQuote.mutate({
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
        imageUrls: uploadedPhotos.map((photo) => photo.url),
         pageSource,
         city: formData.city,
         notes: [
           formData.notes,
          `Preferred contact: ${contactLabel}`,
           referenceId ? `Portfolio project reference: ${referencedProject || referenceId}` : "",
          uploadedPhotos.length ? `[${uploadedPhotos.length} photo(s) attached]` : "",
        ].filter(Boolean).join("\n\n"),
      }
    }, {
        onSuccess: (response) => {
          trackEvent("quote_submitted", { photos: uploadedPhotos.length, ...(pageSource ? { page_source: pageSource } : {}) });
          setSmsStatus((response as any)?.sms?.ok ? "sent" : formData.customerPhone ? "failed" : null);
         setStep(6);
       },
    });
  };

  // ── Success Screen ──
  if (step === 6) {
    const isCall = formData.contactPreference === "call";
    const ContactIcon = isCall ? Phone : Mail;
    const contactLabel = isCall ? t("quote.contact_call") : t("quote.contact_email_opt");
    const contactDetail = isCall
      ? t("quote.contact_reach_call", { phone: formData.customerPhone || "the number you provided" })
      : t("quote.contact_reach_email", { email: formData.customerEmail });

    return (
      <div className="min-h-screen bg-background pt-32 pb-20 flex items-center justify-center">
        <div className="max-w-2xl w-full mx-auto px-6">
          <div className="text-center mb-10">
            <div className="w-24 h-24 bg-primary/20 border border-primary/30 flex items-center justify-center mx-auto mb-8 text-primary">
              <Check className="w-12 h-12" />
            </div>
            <h1 className="text-5xl font-display font-bold uppercase tracking-tight mb-4">{t("quote.success_title")}</h1>
            <p className="text-lg text-muted-foreground font-light">
              {t("quote.success_sub", { name: formData.customerName })}
            </p>
          </div>

          <div className="bg-card border border-border p-8 mb-8">
            <div className="text-xs uppercase tracking-widest font-bold text-muted-foreground mb-6">{t("quote.success_next_label")}</div>
            <div className="space-y-5">
              {/* Contact method highlight */}
              <div className="flex items-start gap-4 p-4 bg-primary/10 border border-primary/30">
                <div className="w-10 h-10 bg-primary/20 border border-primary/40 flex items-center justify-center text-primary shrink-0">
                  <ContactIcon className="w-5 h-5" />
                </div>
                <div>
                  <div className="font-bold uppercase tracking-widest text-xs text-primary mb-1">
                    {t("quote.by_contact_method", { method: contactLabel })}
                  </div>
                  <div className="text-sm text-foreground">{contactDetail}</div>
                </div>
              </div>

               {/* SMS confirmation */}
              {formData.customerPhone && (
                <div className="flex items-start gap-4 p-4 bg-card border border-border">
                  <div className="w-10 h-10 bg-background border border-border flex items-center justify-center text-muted-foreground shrink-0">
                    <MessageSquare className="w-5 h-5" />
                  </div>
                  <div>
                     <div className="font-bold uppercase tracking-widest text-xs text-muted-foreground mb-1">
                       {smsStatus === "sent" ? t("quote.success_sms_label") : t("quote.success_sms_pending_label")}
                     </div>
                    <div className="text-sm text-foreground">
                       {smsStatus === "sent"
                         ? t("quote.success_sms_desc", { phone: formData.customerPhone })
                         : t("quote.success_sms_pending_desc", { phone: formData.customerPhone })}
                    </div>
                  </div>
                </div>
              )}

              {[
                { labelKey: "quote.success_step1_label", textKey: "quote.success_step1_text" },
                { labelKey: "quote.success_step2_label", textKey: "quote.success_step2_text" },
                { labelKey: "quote.success_step3_label", textKey: "quote.success_step3_text" },
              ].map(item => (
                <div key={item.labelKey} className="flex items-start gap-4">
                  <div className="w-10 h-10 bg-background border border-border flex items-center justify-center text-muted-foreground shrink-0">
                    <Check className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="font-bold text-xs uppercase tracking-widest text-muted-foreground mb-0.5">{t(item.labelKey)}</div>
                    <div className="text-sm text-foreground">{t(item.textKey)}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Project summary */}
          <div className="bg-card border border-border p-6 mb-8">
            <div className="text-xs uppercase tracking-widest font-bold text-muted-foreground mb-4">{t("quote.summary_label")}</div>
            <div className="grid grid-cols-2 gap-3 text-sm">
              {[
                { label: t("quote.summary_type"), value: formData.projectType },
                { label: t("quote.summary_style"), value: formData.style },
                { label: t("quote.summary_material"), value: formData.material },
                { label: t("quote.summary_finish"), value: formData.finish },
                { label: t("quote.summary_dimensions"), value: formData.width ? `${formData.width}ft × ${formData.height}ft` : t("quote.summary_to_confirm") },
                { label: t("quote.summary_sections"), value: formData.sections },
              ].map(({ label, value }) => (
                <div key={label}>
                  <div className="text-[10px] uppercase tracking-widest text-muted-foreground">{label}</div>
                  <div className="font-semibold">{value || "—"}</div>
                </div>
              ))}
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-4">
            <button onClick={() => setLocation("/")}
              className="flex-1 inline-flex items-center justify-center bg-primary hover:bg-primary/90 text-primary-foreground h-12 px-8 rounded-none uppercase tracking-widest font-bold text-xs">
              {t("quote.btn_return_home")}
            </button>
            <button onClick={() => setLocation(isIronDoorsQuote ? "/iron-doors/portfolio" : isIronGatesQuote ? "/gates/portfolio" : "/portfolio")}
              className="flex-1 inline-flex items-center justify-center border border-border hover:border-primary text-foreground h-12 px-8 rounded-none uppercase tracking-widest font-bold text-xs transition-colors">
              {t("quote.btn_view_work")}
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ── Configurator ──
  return (
    <div className="min-h-screen bg-background pt-32 pb-20">
      <div className="container mx-auto px-6 md:px-12 max-w-4xl">
        {/* Progress */}
        <div className="mb-16">
          <h1 className="text-4xl md:text-5xl font-display font-bold uppercase tracking-tight mb-8 text-center">{t("quote.title")}</h1>
          <div className="flex items-center justify-between relative mb-4">
            <div className="absolute left-0 top-4 -translate-y-1/2 w-full h-[1px] bg-border z-0" />
            <div className="absolute left-0 top-4 -translate-y-1/2 h-[1px] bg-primary z-0 transition-all duration-500"
              style={{ width: `${((step - 1) / 4) * 100}%` }} />
            {[1, 2, 3, 4, 5].map(s => (
              <div key={s} className="flex flex-col items-center relative z-10">
                <div className={`w-8 h-8 flex items-center justify-center text-xs font-bold transition-colors duration-300 ${
                  s === step ? "bg-primary text-primary-foreground" :
                  s < step ? "bg-primary/20 text-primary border border-primary/50" :
                  "bg-card text-muted-foreground border border-border"
                }`}>
                  {s < step ? <Check className="w-4 h-4" /> : s}
                </div>
              </div>
            ))}
          </div>
          <div className="flex justify-between">
            {STEP_LABELS.map((label, i) => (
              <span key={i} className={`text-[9px] uppercase tracking-widest font-bold text-center max-w-[60px] leading-tight ${
                i + 1 === step ? "text-primary" : i + 1 < step ? "text-primary/60" : "text-muted-foreground/40"
              }`}>{label}</span>
            ))}
          </div>
        </div>

        <div className="bg-card border border-border p-8 md:p-12 relative overflow-hidden">
          <div className="absolute inset-0 pointer-events-none opacity-10 bg-[url('data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSI0MDAiIGhlaWdodD0iNDAwIj48ZmlsdGVyIGlkPSJuIj48ZmVUdXJidWxlbmNlIHR5cGU9ImZyYWN0YWxOb2lzZSIgYmFzZUZyZXF1ZW5jeT0iMC44IiBudW1PY3RhdmVzPSIzIiBzdGl0Y2hUaWxlcz0ic3RpdGNoIi8+PC9maWx0ZXI+PHJlY3Qgd2lkdGg9IjEwMCUiIGhlaWdodD0iMTAwJSIgZmlsdGVyPSJ1cmwoI24pIi8+PC9zdmc+')]" />

          {/* STEP 1 — Project Type */}
          {step === 1 && (
            <div className="space-y-8 relative z-10">
              <div className="text-center mb-10">
                <h2 className="text-3xl font-display font-bold uppercase tracking-tight">{t("quote.s1_title")}</h2>
                <p className="text-muted-foreground">{t("quote.s1_sub")}</p>
              </div>
              <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                {PROJECT_TYPES.map(type => (
                  <button key={type} onClick={() => updateForm("projectType", type)}
                    className={`h-24 flex items-center justify-center border uppercase tracking-widest text-sm font-bold transition-all ${
                      formData.projectType === type
                        ? "bg-primary/10 border-primary text-primary"
                        : "bg-background border-border text-foreground hover:border-primary/50"
                    }`}>
                    {type}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* STEP 2 — Style */}
          {step === 2 && (
            <div className="space-y-8 relative z-10">
              <div className="text-center mb-10">
                <h2 className="text-3xl font-display font-bold uppercase tracking-tight">{t("quote.s2_title")}</h2>
                <p className="text-muted-foreground">
                  {formData.projectType
                    ? t("quote.s2_sub", { type: formData.projectType })
                    : t("quote.s2_sub_default")}
                </p>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {STYLE_OPTIONS.map(s => (
                  <div key={s.id} onClick={() => updateForm("style", s.id)}
                    className={`cursor-pointer border transition-all ${formData.style === s.id ? "border-primary ring-1 ring-primary/50" : "border-border hover:border-primary/50"}`}>
                    <div className="aspect-video w-full overflow-hidden bg-background">
                      <img src={s.img} alt={s.id}
                        className={`w-full h-full object-cover transition-transform duration-700 ${formData.style === s.id ? 'scale-105' : 'grayscale-[50%]'}`} />
                    </div>
                    <div className={`p-4 ${formData.style === s.id ? 'bg-primary text-primary-foreground' : 'bg-background text-foreground'}`}>
                      <div className="uppercase tracking-widest text-sm font-bold">{s.id}</div>
                      <div className={`text-xs mt-1 ${formData.style === s.id ? 'text-primary-foreground/70' : 'text-muted-foreground'}`}>
                        {t(`quote.${s.descKey}`, s.id)}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* STEP 3 — Material & Finish */}
          {step === 3 && (
            <div className="space-y-8 relative z-10">
              <div className="text-center mb-10">
                <h2 className="text-3xl font-display font-bold uppercase tracking-tight">{t("quote.s3_title")}</h2>
                <p className="text-muted-foreground">{t("quote.s3_sub")}</p>
              </div>
              <div className="space-y-8">
                <div>
                  <label className="block text-xs uppercase tracking-widest font-bold mb-4 text-muted-foreground">{t("quote.s3_mat_label")}</label>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    {MATERIALS.map(m => (
                      <button key={m.id} onClick={() => updateForm("material", m.id)}
                        className={`p-4 border text-left transition-all ${formData.material === m.id ? "bg-primary/10 border-primary text-primary" : "bg-background border-border text-foreground hover:border-primary/50"}`}>
                        <div className="font-bold uppercase tracking-widest text-sm mb-1">{m.id}</div>
                        <div className="text-xs text-muted-foreground leading-relaxed">{t(m.descKey)}</div>
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <label className="block text-xs uppercase tracking-widest font-bold mb-4 text-muted-foreground">{t("quote.s3_fin_label")}</label>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    {FINISHES.map(f => (
                      <button key={f.id} onClick={() => updateForm("finish", f.id)}
                        className={`p-4 border text-left transition-all ${formData.finish === f.id ? "bg-primary/10 border-primary text-primary" : "bg-background border-border hover:border-primary/50"}`}>
                        <div className="w-6 h-6 rounded-full mb-2 border border-border/50" style={{ background: f.color }} />
                        <div className="uppercase tracking-widest text-xs font-bold leading-tight">{f.id}</div>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* STEP 4 — Dimensions */}
          {step === 4 && (
            <div className="space-y-8 relative z-10">
              <div className="text-center mb-10">
                <h2 className="text-3xl font-display font-bold uppercase tracking-tight">{t("quote.s4_title")}</h2>
                <p className="text-muted-foreground">{t("quote.s4_sub")}</p>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                <div className="space-y-2">
                  <label className="text-xs uppercase tracking-widest font-bold text-muted-foreground">{t("quote.s4_width")}</label>
                  <Input type="number" value={formData.width} onChange={e => updateForm("width", e.target.value)}
                    className="h-14 bg-background border-border rounded-none focus-visible:ring-primary text-lg" placeholder="e.g. 20" />
                </div>
                <div className="space-y-2">
                  <label className="text-xs uppercase tracking-widest font-bold text-muted-foreground">{t("quote.s4_height")}</label>
                  <Input type="number" value={formData.height} onChange={e => updateForm("height", e.target.value)}
                    className="h-14 bg-background border-border rounded-none focus-visible:ring-primary text-lg" placeholder="e.g. 4" />
                </div>
                <div className="space-y-2 md:col-span-2">
                  <label className="text-xs uppercase tracking-widest font-bold text-muted-foreground">{t("quote.s4_sections")}</label>
                  <Input type="number" value={formData.sections} onChange={e => updateForm("sections", e.target.value)}
                    className="h-14 bg-background border-border rounded-none focus-visible:ring-primary text-lg" />
                </div>
              </div>
              <div className="bg-primary/5 border border-primary/20 p-4 text-xs text-muted-foreground">
                <strong className="text-primary">Note:</strong> {t("quote.s4_note")}
              </div>
            </div>
          )}

          {/* STEP 5 — Photos & Contact */}
          {step === 5 && (
            <div className="space-y-10 relative z-10">
              <div className="text-center">
                <h2 className="text-3xl font-display font-bold uppercase tracking-tight">{t("quote.s5_title")}</h2>
                <p className="text-muted-foreground">{t("quote.s5_sub")}</p>
              </div>

              {/* Photo upload */}
              <div>
                <label className="block text-xs uppercase tracking-widest font-bold mb-4 text-muted-foreground">
                  {t("quote.photos_label")} <span className="text-muted-foreground/50 normal-case tracking-normal font-normal">{t("quote.photos_hint")}</span>
                </label>
                <div onClick={() => !isUploading && fileInputRef.current?.click()}
                  className="border-2 border-dashed border-border hover:border-primary/50 transition-colors cursor-pointer p-8 flex flex-col items-center justify-center gap-3 bg-background/50 mb-4">
                   {isUploading ? <Loader2 className="w-8 h-8 text-primary animate-spin" /> : <ImagePlus className="w-8 h-8 text-muted-foreground" />}
                  <div className="text-sm text-muted-foreground text-center">
                     <span className="font-bold text-foreground">{isUploading ? "Uploading…" : t("quote.photos_upload")}</span> {!isUploading && t("quote.photos_drop")}<br />
                    {t("quote.photos_types")}
                  </div>
                </div>
                <input ref={fileInputRef} type="file" multiple accept="image/*,.pdf" className="hidden" onChange={handlePhotoUpload} />
                {uploadedPhotos.length > 0 && (
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                    {uploadedPhotos.map((photo, idx) => (
                      <div key={idx} className="relative group aspect-square border border-border overflow-hidden bg-secondary">
                        <img src={photo.url} alt={photo.name} className="w-full h-full object-cover" />
                        <button onClick={() => removePhoto(idx)}
                          className="absolute top-2 right-2 w-6 h-6 bg-background/90 border border-border flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity hover:text-destructive">
                          <X className="w-3 h-3" />
                        </button>
                        <div className="absolute bottom-0 left-0 right-0 bg-background/80 px-2 py-1 text-[9px] truncate text-foreground">{photo.name}</div>
                      </div>
                    ))}
                    <div onClick={() => fileInputRef.current?.click()}
                      className="aspect-square border border-dashed border-border hover:border-primary/50 flex flex-col items-center justify-center gap-2 cursor-pointer text-muted-foreground hover:text-primary transition-colors">
                      <Upload className="w-5 h-5" />
                      <span className="text-xs">{t("quote.photos_add_more")}</span>
                    </div>
                  </div>
                )}
              </div>

              {/* Contact form */}
              <form onSubmit={handleSubmit}>
                <div className="border-t border-border pt-8 space-y-8">
                  <div>
                    <label className="block text-xs uppercase tracking-widest font-bold mb-6 text-muted-foreground">{t("quote.contact_label")}</label>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      <div className="space-y-2">
                        <label className="text-xs uppercase tracking-widest font-bold text-muted-foreground">{t("quote.contact_name")}</label>
                        <Input required value={formData.customerName} onChange={e => updateForm("customerName", e.target.value)}
                          className="h-14 bg-background border-border rounded-none focus-visible:ring-primary" />
                      </div>
                      <div className="space-y-2">
                        <label className="text-xs uppercase tracking-widest font-bold text-muted-foreground">{t("quote.contact_email")}</label>
                        <Input type="email" required value={formData.customerEmail} onChange={e => updateForm("customerEmail", e.target.value)}
                          className="h-14 bg-background border-border rounded-none focus-visible:ring-primary" />
                      </div>
                      <div className="space-y-2">
                        <label className="text-xs uppercase tracking-widest font-bold text-muted-foreground">{t("quote.contact_phone")}</label>
                        <Input type="tel" value={formData.customerPhone} onChange={e => updateForm("customerPhone", e.target.value)}
                          className="h-14 bg-background border-border rounded-none focus-visible:ring-primary" placeholder="(813) 000-0000" />
                      </div>
                       <div className="space-y-2">
                        <label className="text-xs uppercase tracking-widest font-bold text-muted-foreground">{t("quote.contact_city")}</label>
                         <Input value={formData.city} onChange={e => updateForm("city", e.target.value)}
                          className="h-14 bg-background border-border rounded-none focus-visible:ring-primary"
                          placeholder={t("quote.contact_city_ph")} />
                      </div>
                    </div>
                  </div>

                  {/* Preferred contact method */}
                  <div>
                    <label className="block text-xs uppercase tracking-widest font-bold mb-4 text-muted-foreground">{t("quote.contact_method")}</label>
                    <div className="grid grid-cols-2 gap-4">
                      {[
                        { id: "call" as const, labelKey: "quote.contact_call", descKey: "quote.contact_call_desc", icon: Phone },
                        { id: "email" as const, labelKey: "quote.contact_email_opt", descKey: "quote.contact_email_desc", icon: Mail },
                      ].map(option => {
                        const Icon = option.icon;
                        const selected = formData.contactPreference === option.id;
                        return (
                          <button key={option.id} type="button" onClick={() => updateForm("contactPreference", option.id)}
                            className={`p-5 border text-left transition-all flex flex-col gap-3 ${
                              selected ? "bg-primary/10 border-primary text-primary" : "bg-background border-border text-foreground hover:border-primary/50"
                            }`}>
                            <Icon className={`w-6 h-6 ${selected ? "text-primary" : "text-muted-foreground"}`} />
                            <div>
                              <div className="uppercase tracking-widest text-xs font-bold leading-tight">{t(option.labelKey)}</div>
                              <div className={`text-xs mt-1 leading-relaxed ${selected ? "text-primary/70" : "text-muted-foreground"}`}>{t(option.descKey)}</div>
                            </div>
                            {selected && (
                              <div className="w-5 h-5 rounded-full bg-primary flex items-center justify-center self-end mt-auto">
                                <Check className="w-3 h-3 text-primary-foreground" />
                              </div>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </form>
            </div>
          )}

          {/* Navigation */}
          <div className="mt-12 flex justify-between items-center relative z-10 pt-8 border-t border-border">
            <Button variant="outline" onClick={handlePrev} disabled={step === 1}
              className="rounded-none h-12 uppercase tracking-widest text-xs font-bold border-border text-foreground hover:bg-secondary">
              <ArrowLeft className="w-4 h-4 mr-2" /> {t("quote.btn_back")}
            </Button>

            {step < 5 ? (
              <Button onClick={handleNext}
                disabled={(step === 1 && !formData.projectType) || (step === 2 && !formData.style)}
                className="rounded-none h-12 uppercase tracking-widest text-xs font-bold px-8 bg-primary hover:bg-primary/90 text-primary-foreground">
                {t("quote.btn_next")} <ArrowRight className="w-4 h-4 ml-2" />
              </Button>
            ) : (
              <Button onClick={handleSubmit as any}
                disabled={!formData.customerName || !formData.customerEmail || createQuote.isPending}
                className="rounded-none h-12 uppercase tracking-widest text-xs font-bold px-8 bg-primary hover:bg-primary/90 text-primary-foreground">
                {createQuote.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : t("quote.btn_submit")}
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
