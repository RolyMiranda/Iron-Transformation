import { useState, useRef } from "react";
import { useLocation, useSearch } from "wouter";
import { useCreateQuote } from "@workspace/api-client-react";
import { Check, ArrowRight, ArrowLeft, Loader2, Upload, X, ImagePlus, Phone, MessageSquare, Mail } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useSEO } from "@/hooks/useSEO";

const styleModern = "/images/railing-exterior-aluminum.jpg";
const styleClassic = "/images/railing-classic-01.webp";
const styleMediterranean = "/images/railing-ornamental-01.jpg";

// Use real project photos for style gallery
const STYLE_OPTIONS = [
  { id: "Modern Minimalist", img: styleModern, description: "Clean lines, geometric precision, no ornamentation" },
  { id: "Classic Ornamental", img: styleClassic, description: "Scrollwork, medallions, traditional forged details" },
  { id: "Mediterranean", img: styleMediterranean, description: "Warm arches, vine motifs, old-world character" },
  { id: "Industrial", img: "/images/railing-exterior-aluminum.jpg", description: "Raw material, exposed welds, structural boldness" },
];

const STEP_LABELS = ["Type", "Style", "Material", "Dimensions", "Estimate", "Photos & Contact"];

export default function QuoteConfigurator() {
  useSEO({
    title: "Get a Free Custom Iron Quote – Tampa Bay",
    description:
      "Request a free estimate for custom iron railings, gates, doors, and fences in Tampa Bay. Our 6-step configurator makes it easy. We respond within 24 hours.",
    canonical: "https://irontransformation.com/quote",
  });

  const [step, setStep] = useState(1);
  const [, setLocation] = useLocation();
  const searchString = useSearch();
  const createQuote = useCreateQuote();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [formData, setFormData] = useState({
    projectType: "",
    style: "",
    material: "Solid Iron",
    finish: "Powder Coated Black",
    width: "",
    height: "",
    sections: "1",
    customerName: "",
    customerEmail: "",
    customerPhone: "",
    notes: "",
    contactPreference: "call" as "call" | "email",
  });

  const [uploadedPhotos, setUploadedPhotos] = useState<{ name: string; url: string }[]>([]);

  const updateForm = (field: string, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const projectTypes = ["Railing", "Gate", "Iron Door", "Fence", "Balcony", "Custom Ornament"];

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files) return;
    Array.from(files).forEach(file => {
      const url = URL.createObjectURL(file);
      setUploadedPhotos(prev => [...prev, { name: file.name, url }]);
    });
    // reset input so same file can be selected again
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const removePhoto = (idx: number) => {
    setUploadedPhotos(prev => prev.filter((_, i) => i !== idx));
  };

  const handleNext = () => setStep(s => Math.min(6, s + 1));
  const handlePrev = () => setStep(s => Math.max(1, s - 1));

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const contactLabel = { call: "Phone call", sms: "SMS / Text message", email: "Email" }[formData.contactPreference];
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
        notes: [
          formData.notes,
          `Preferred contact method: ${contactLabel}`,
          uploadedPhotos.length ? `[${uploadedPhotos.length} photo(s) attached]` : "",
        ].filter(Boolean).join("\n\n"),
      }
    }, {
      onSuccess: () => setStep(7),
    });
  };

  const estimate = formData.projectType && formData.width && formData.height
    ? `$${(Number(formData.width) * Number(formData.height) * 45).toLocaleString()} – $${(Number(formData.width) * Number(formData.height) * 65).toLocaleString()}`
    : "Custom calculation required";

  if (step === 7) {
    const contactMethodInfo = {
      call:  { icon: Phone, label: "Phone Call", detail: `We'll call ${formData.customerPhone || "the number you provided"}` },
      email: { icon: Mail,  label: "Email",      detail: `We'll send the proposal to ${formData.customerEmail}` },
    }[formData.contactPreference];
    const ContactIcon = contactMethodInfo.icon;

    return (
      <div className="min-h-screen bg-background pt-32 pb-20 flex items-center justify-center">
        <div className="max-w-2xl w-full mx-auto px-6">
          {/* Check mark */}
          <div className="text-center mb-10">
            <div className="w-24 h-24 bg-primary/20 border border-primary/30 flex items-center justify-center mx-auto mb-8 text-primary">
              <Check className="w-12 h-12" />
            </div>
            <h1 className="text-5xl font-display font-bold uppercase tracking-tight mb-4">Request Received</h1>
            <p className="text-lg text-muted-foreground font-light">
              Thank you, <strong className="text-foreground">{formData.customerName}</strong>. Your project has been submitted.
            </p>
          </div>

          {/* What happens next */}
          <div className="bg-card border border-border p-8 mb-8">
            <div className="text-xs uppercase tracking-widest font-bold text-muted-foreground mb-6">What happens next</div>
            <div className="space-y-5">
              {/* Contact method highlight */}
              <div className="flex items-start gap-4 p-4 bg-primary/10 border border-primary/30">
                <div className="w-10 h-10 bg-primary/20 border border-primary/40 flex items-center justify-center text-primary shrink-0">
                  <ContactIcon className="w-5 h-5" />
                </div>
                <div>
                  <div className="font-bold uppercase tracking-widest text-xs text-primary mb-1">
                    We'll reach you by {contactMethodInfo.label}
                  </div>
                  <div className="text-sm text-foreground">{contactMethodInfo.detail}</div>
                </div>
              </div>

              {/* SMS auto-confirmation notice */}
              {formData.customerPhone && (
                <div className="flex items-start gap-4 p-4 bg-card border border-border">
                  <div className="w-10 h-10 bg-background border border-border flex items-center justify-center text-muted-foreground shrink-0">
                    <MessageSquare className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="font-bold uppercase tracking-widest text-xs text-muted-foreground mb-1">SMS Confirmation Sent</div>
                    <div className="text-sm text-foreground">
                      A confirmation text was sent to <strong>{formData.customerPhone}</strong> letting you know we received your request.
                    </div>
                  </div>
                </div>
              )}

              {[
                { step: "Within 24 hours", text: "Our team reviews your project and prepares a personalized proposal." },
                { step: "On-site visit", text: "We schedule a free measurement visit to confirm exact dimensions and details." },
                { step: "Fabrication", text: "Once approved, our craftsmen begin building your custom piece." },
              ].map(item => (
                <div key={item.step} className="flex items-start gap-4">
                  <div className="w-10 h-10 bg-background border border-border flex items-center justify-center text-muted-foreground shrink-0">
                    <Check className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="font-bold text-xs uppercase tracking-widest text-muted-foreground mb-0.5">{item.step}</div>
                    <div className="text-sm text-foreground">{item.text}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Project summary */}
          <div className="bg-card border border-border p-6 mb-8">
            <div className="text-xs uppercase tracking-widest font-bold text-muted-foreground mb-4">Your project summary</div>
            <div className="grid grid-cols-2 gap-3 text-sm">
              {[
                { label: "Type", value: formData.projectType },
                { label: "Style", value: formData.style },
                { label: "Material", value: formData.material },
                { label: "Finish", value: formData.finish },
                { label: "Dimensions", value: formData.width ? `${formData.width}ft × ${formData.height}ft` : "To confirm on-site" },
                { label: "Sections", value: formData.sections },
              ].map(({ label, value }) => (
                <div key={label}>
                  <div className="text-[10px] uppercase tracking-widest text-muted-foreground">{label}</div>
                  <div className="font-semibold">{value || "—"}</div>
                </div>
              ))}
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-4">
            <button
              onClick={() => setLocation("/")}
              className="flex-1 inline-flex items-center justify-center bg-primary hover:bg-primary/90 text-primary-foreground h-12 px-8 rounded-none uppercase tracking-widest font-bold text-xs"
            >
              Return Home
            </button>
            <button
              onClick={() => setLocation("/portfolio")}
              className="flex-1 inline-flex items-center justify-center border border-border hover:border-primary text-foreground h-12 px-8 rounded-none uppercase tracking-widest font-bold text-xs transition-colors"
            >
              View Our Work
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background pt-32 pb-20">
      <div className="container mx-auto px-6 md:px-12 max-w-4xl">
        {/* Progress */}
        <div className="mb-16">
          <h1 className="text-4xl md:text-5xl font-display font-bold uppercase tracking-tight mb-8 text-center">Project Configurator</h1>
          <div className="flex items-center justify-between relative mb-4">
            <div className="absolute left-0 top-4 -translate-y-1/2 w-full h-[1px] bg-border z-0"></div>
            <div
              className="absolute left-0 top-4 -translate-y-1/2 h-[1px] bg-primary z-0 transition-all duration-500"
              style={{ width: `${((step - 1) / 5) * 100}%` }}
            ></div>
            {[1, 2, 3, 4, 5, 6].map(s => (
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
          <div className="absolute inset-0 pointer-events-none opacity-10 bg-[url('data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSI0MDAiIGhlaWdodD0iNDAwIj48ZmlsdGVyIGlkPSJuIj48ZmVUdXJidWxlbmNlIHR5cGU9ImZyYWN0YWxOb2lzZSIgYmFzZUZyZXF1ZW5jeT0iMC44IiBudW1PY3RhdmVzPSIzIiBzdGl0Y2hUaWxlcz0ic3RpdGNoIi8+PC9maWx0ZXI+PHJlY3Qgd2lkdGg9IjEwMCUiIGhlaWdodD0iMTAwJSIgZmlsdGVyPSJ1cmwoI24pIi8+PC9zdmc+')]"></div>

          {/* STEP 1 */}
          {step === 1 && (
            <div className="space-y-8 relative z-10">
              <div className="text-center mb-10">
                <h2 className="text-3xl font-display font-bold uppercase tracking-tight">What are we building?</h2>
                <p className="text-muted-foreground">Select the primary architectural element.</p>
              </div>
              <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                {projectTypes.map(type => (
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

          {/* STEP 2 */}
          {step === 2 && (
            <div className="space-y-8 relative z-10">
              <div className="text-center mb-10">
                <h2 className="text-3xl font-display font-bold uppercase tracking-tight">Aesthetic Direction</h2>
                <p className="text-muted-foreground">Choose the design language for your {formData.projectType || 'project'}.</p>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {STYLE_OPTIONS.map(s => (
                  <div key={s.id} onClick={() => updateForm("style", s.id)}
                    className={`cursor-pointer border transition-all ${formData.style === s.id ? "border-primary ring-1 ring-primary/50" : "border-border hover:border-primary/50"}`}>
                    <div className="aspect-video w-full overflow-hidden bg-background">
                      <img src={s.img} alt={s.id} className={`w-full h-full object-cover transition-transform duration-700 ${formData.style === s.id ? 'scale-105' : 'grayscale-[50%]'}`} />
                    </div>
                    <div className={`p-4 ${formData.style === s.id ? 'bg-primary text-primary-foreground' : 'bg-background text-foreground'}`}>
                      <div className="uppercase tracking-widest text-sm font-bold">{s.id}</div>
                      <div className={`text-xs mt-1 ${formData.style === s.id ? 'text-primary-foreground/70' : 'text-muted-foreground'}`}>{s.description}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* STEP 3 */}
          {step === 3 && (
            <div className="space-y-8 relative z-10">
              <div className="text-center mb-10">
                <h2 className="text-3xl font-display font-bold uppercase tracking-tight">Material & Finish</h2>
                <p className="text-muted-foreground">Select the core structure and protective coating.</p>
              </div>
              <div className="space-y-8">
                <div>
                  <label className="block text-xs uppercase tracking-widest font-bold mb-4 text-muted-foreground">Core Material</label>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    {[
                      { id: "Solid Iron", desc: "Maximum strength, traditional weight, 50+ year lifespan" },
                      { id: "Aluminum", desc: "Corrosion-resistant, lightweight, coastal-friendly" },
                      { id: "Steel", desc: "Structural-grade, versatile, cost-effective" },
                    ].map(m => (
                      <button key={m.id} onClick={() => updateForm("material", m.id)}
                        className={`p-4 border text-left transition-all ${formData.material === m.id ? "bg-primary/10 border-primary text-primary" : "bg-background border-border text-foreground hover:border-primary/50"}`}>
                        <div className="font-bold uppercase tracking-widest text-sm mb-1">{m.id}</div>
                        <div className="text-xs text-muted-foreground leading-relaxed">{m.desc}</div>
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <label className="block text-xs uppercase tracking-widest font-bold mb-4 text-muted-foreground">Finish Type</label>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    {[
                      { id: "Powder Coated Black", color: "#1a1a1a" },
                      { id: "Matte Bronze", color: "#6b4b2a" },
                      { id: "Raw / Clear Coat", color: "#888" },
                      { id: "Custom Color", color: "conic-gradient(red,orange,yellow,green,blue,purple,red)" },
                    ].map(f => (
                      <button key={f.id} onClick={() => updateForm("finish", f.id)}
                        className={`p-4 border text-left transition-all ${formData.finish === f.id ? "bg-primary/10 border-primary text-primary" : "bg-background border-border hover:border-primary/50"}`}>
                        <div className="w-6 h-6 rounded-full mb-2 border border-border/50"
                          style={{ background: f.color }}></div>
                        <div className="uppercase tracking-widest text-xs font-bold leading-tight">{f.id}</div>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* STEP 4 */}
          {step === 4 && (
            <div className="space-y-8 relative z-10">
              <div className="text-center mb-10">
                <h2 className="text-3xl font-display font-bold uppercase tracking-tight">Dimensions</h2>
                <p className="text-muted-foreground">Approximate measurements for estimation. Final measurements confirmed during site visit.</p>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                <div className="space-y-2">
                  <label className="text-xs uppercase tracking-widest font-bold text-muted-foreground">Total Width (feet)</label>
                  <Input type="number" value={formData.width} onChange={e => updateForm("width", e.target.value)}
                    className="h-14 bg-background border-border rounded-none focus-visible:ring-primary text-lg" placeholder="e.g. 20" />
                </div>
                <div className="space-y-2">
                  <label className="text-xs uppercase tracking-widest font-bold text-muted-foreground">Height (feet)</label>
                  <Input type="number" value={formData.height} onChange={e => updateForm("height", e.target.value)}
                    className="h-14 bg-background border-border rounded-none focus-visible:ring-primary text-lg" placeholder="e.g. 4" />
                </div>
                <div className="space-y-2 md:col-span-2">
                  <label className="text-xs uppercase tracking-widest font-bold text-muted-foreground">Number of Sections / Pieces</label>
                  <Input type="number" value={formData.sections} onChange={e => updateForm("sections", e.target.value)}
                    className="h-14 bg-background border-border rounded-none focus-visible:ring-primary text-lg" />
                </div>
              </div>
              <div className="bg-primary/5 border border-primary/20 p-4 text-xs text-muted-foreground">
                <strong className="text-primary">Note:</strong> These dimensions are for estimation purposes only. Our team will schedule a free on-site measurement visit to confirm exact specifications before fabrication begins.
              </div>
            </div>
          )}

          {/* STEP 5 */}
          {step === 5 && (
            <div className="space-y-8 relative z-10 text-center">
              <div className="mb-10">
                <h2 className="text-3xl font-display font-bold uppercase tracking-tight">Initial Estimate</h2>
                <p className="text-muted-foreground">Based on your selections — not a final price.</p>
              </div>

              <div className="p-8 border border-border bg-background mb-8">
                <div className="text-sm uppercase tracking-widest text-muted-foreground mb-4">Estimated Range</div>
                <div className="text-4xl md:text-6xl font-display font-bold text-primary tracking-tighter">{estimate}</div>
                <div className="mt-4 text-sm text-muted-foreground max-w-md mx-auto">
                  *Preliminary estimate for fabrication only. Final quote requires on-site measurement and engineering review.
                </div>
              </div>

              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-left">
                {[
                  { label: "Type", value: formData.projectType },
                  { label: "Style", value: formData.style },
                  { label: "Material", value: formData.material },
                  { label: "Dimensions", value: formData.width ? `${formData.width}ft × ${formData.height}ft` : "—" },
                ].map(({ label, value }) => (
                  <div key={label} className="p-4 border border-border bg-background">
                    <div className="text-[10px] uppercase tracking-widest text-muted-foreground mb-1">{label}</div>
                    <div className="font-bold text-sm truncate">{value || "—"}</div>
                  </div>
                ))}
              </div>

              <div className="bg-card border border-border p-6 text-sm text-left">
                <div className="font-bold uppercase tracking-widest text-xs mb-4 text-muted-foreground">What happens next?</div>
                <div className="space-y-3">
                  {[
                    { icon: "1", text: "Submit your project details in the next step." },
                    { icon: "2", text: "Our team reviews your configuration and prepares a formal proposal." },
                    { icon: "3", text: "We contact you via your preferred method — call, SMS, or email — within 24 hours." },
                    { icon: "4", text: "We schedule a free on-site measurement visit to confirm specs before fabrication." },
                  ].map(item => (
                    <div key={item.icon} className="flex items-start gap-3 text-foreground">
                      <div className="w-6 h-6 flex items-center justify-center bg-primary/10 border border-primary/30 text-primary text-xs font-bold shrink-0 mt-0.5">{item.icon}</div>
                      <span>{item.text}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* STEP 6 — Photos + Contact */}
          {step === 6 && (
            <div className="space-y-10 relative z-10">
              <div className="text-center">
                <h2 className="text-3xl font-display font-bold uppercase tracking-tight">Photos & Contact</h2>
                <p className="text-muted-foreground">Comparte tus datos y cuéntanos cómo prefieres que te contactemos — sin pagos, sin compromisos.</p>
              </div>

              {/* Photo upload */}
              <div>
                <label className="block text-xs uppercase tracking-widest font-bold mb-4 text-muted-foreground">
                  Reference Photos <span className="text-muted-foreground/50 normal-case tracking-normal font-normal">(optional — your staircase, gate area, sketch, etc.)</span>
                </label>

                <div
                  onClick={() => fileInputRef.current?.click()}
                  className="border-2 border-dashed border-border hover:border-primary/50 transition-colors cursor-pointer p-8 flex flex-col items-center justify-center gap-3 bg-background/50 mb-4"
                >
                  <ImagePlus className="w-8 h-8 text-muted-foreground" />
                  <div className="text-sm text-muted-foreground text-center">
                    <span className="font-bold text-foreground">Click to upload</span> or drag &amp; drop<br />
                    JPG, PNG, PDF · Max 10MB each
                  </div>
                </div>
                <input
                  ref={fileInputRef}
                  type="file"
                  multiple
                  accept="image/*,.pdf"
                  className="hidden"
                  onChange={handlePhotoUpload}
                />

                {uploadedPhotos.length > 0 && (
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                    {uploadedPhotos.map((photo, idx) => (
                      <div key={idx} className="relative group aspect-square border border-border overflow-hidden bg-secondary">
                        <img src={photo.url} alt={photo.name} className="w-full h-full object-cover" />
                        <button
                          onClick={() => removePhoto(idx)}
                          className="absolute top-2 right-2 w-6 h-6 bg-background/90 border border-border flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity hover:text-destructive"
                        >
                          <X className="w-3 h-3" />
                        </button>
                        <div className="absolute bottom-0 left-0 right-0 bg-background/80 px-2 py-1 text-[9px] truncate text-foreground">
                          {photo.name}
                        </div>
                      </div>
                    ))}
                    <div
                      onClick={() => fileInputRef.current?.click()}
                      className="aspect-square border border-dashed border-border hover:border-primary/50 flex flex-col items-center justify-center gap-2 cursor-pointer text-muted-foreground hover:text-primary transition-colors"
                    >
                      <Upload className="w-5 h-5" />
                      <span className="text-xs">Add more</span>
                    </div>
                  </div>
                )}
              </div>

              {/* Contact info */}
              <form onSubmit={handleSubmit}>
                <div className="border-t border-border pt-8 space-y-8">
                  <div>
                    <label className="block text-xs uppercase tracking-widest font-bold mb-6 text-muted-foreground">Contact Information</label>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      <div className="space-y-2">
                        <label className="text-xs uppercase tracking-widest font-bold text-muted-foreground">Full Name *</label>
                        <Input required value={formData.customerName} onChange={e => updateForm("customerName", e.target.value)}
                          className="h-14 bg-background border-border rounded-none focus-visible:ring-primary" />
                      </div>
                      <div className="space-y-2">
                        <label className="text-xs uppercase tracking-widest font-bold text-muted-foreground">Email Address *</label>
                        <Input type="email" required value={formData.customerEmail} onChange={e => updateForm("customerEmail", e.target.value)}
                          className="h-14 bg-background border-border rounded-none focus-visible:ring-primary" />
                      </div>
                      <div className="space-y-2">
                        <label className="text-xs uppercase tracking-widest font-bold text-muted-foreground">Phone Number</label>
                        <Input type="tel" value={formData.customerPhone} onChange={e => updateForm("customerPhone", e.target.value)}
                          className="h-14 bg-background border-border rounded-none focus-visible:ring-primary" placeholder="(813) 000-0000" />
                      </div>
                      <div className="space-y-2">
                        <label className="text-xs uppercase tracking-widest font-bold text-muted-foreground">Installation City</label>
                        <Input value={formData.notes} onChange={e => updateForm("notes", e.target.value)}
                          className="h-14 bg-background border-border rounded-none focus-visible:ring-primary" placeholder="Tampa, Clearwater, St. Pete…" />
                      </div>
                    </div>
                  </div>

                  {/* Preferred contact method */}
                  <div>
                    <label className="block text-xs uppercase tracking-widest font-bold mb-4 text-muted-foreground">
                      How would you like us to reach you? *
                    </label>
                    <div className="grid grid-cols-2 gap-4">
                      {[
                        { id: "call" as const, label: "Phone Call", icon: Phone, desc: "Our team calls you directly" },
                        { id: "email" as const, label: "Email", icon: Mail, desc: "Formal proposal by email" },
                      ].map(option => {
                        const Icon = option.icon;
                        const selected = formData.contactPreference === option.id;
                        return (
                          <button
                            key={option.id}
                            type="button"
                            onClick={() => updateForm("contactPreference", option.id)}
                            className={`p-5 border text-left transition-all flex flex-col gap-3 ${
                              selected
                                ? "bg-primary/10 border-primary text-primary"
                                : "bg-background border-border text-foreground hover:border-primary/50"
                            }`}
                          >
                            <Icon className={`w-6 h-6 ${selected ? "text-primary" : "text-muted-foreground"}`} />
                            <div>
                              <div className="uppercase tracking-widest text-xs font-bold leading-tight">{option.label}</div>
                              <div className={`text-xs mt-1 leading-relaxed ${selected ? "text-primary/70" : "text-muted-foreground"}`}>{option.desc}</div>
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
              <ArrowLeft className="w-4 h-4 mr-2" /> Back
            </Button>

            {step < 6 ? (
              <Button onClick={handleNext}
                disabled={(step === 1 && !formData.projectType) || (step === 2 && !formData.style)}
                className="rounded-none h-12 uppercase tracking-widest text-xs font-bold px-8 bg-primary hover:bg-primary/90 text-primary-foreground">
                Next Step <ArrowRight className="w-4 h-4 ml-2" />
              </Button>
            ) : (
              <Button onClick={handleSubmit as any}
                disabled={!formData.customerName || !formData.customerEmail || createQuote.isPending}
                className="rounded-none h-12 uppercase tracking-widest text-xs font-bold px-8 bg-primary hover:bg-primary/90 text-primary-foreground">
                {createQuote.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Submit Request'}
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
