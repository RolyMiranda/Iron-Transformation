import { useQuoteDraftAutosave } from "@/hooks/useQuoteDraftAutosave";
import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { useUpload } from "@workspace/object-storage-web";
import { useCreateQuote, type Product } from "@workspace/api-client-react";
import { Alert, AlertDescription, AlertTitle } from "@workspace/iron-transformation-design-system/components/ui/alert";
import { Button } from "@workspace/iron-transformation-design-system/components/ui/button";
import { Input } from "@workspace/iron-transformation-design-system/components/ui/input";
import { Textarea } from "@workspace/iron-transformation-design-system/components/ui/textarea";
import { ArrowRight, ChevronDown, ChevronUp, CircleHelp, ImagePlus, Minus, Phone, Plus, Trash2, Upload, X } from "lucide-react";
import { buildQuoteNotes, type SelectionItem } from "./model";
import { trackEvent } from "@/lib/analytics";

export type QuotePanelProps = {
  items: SelectionItem[];
  products: Map<number, Product>;
  categoryInterest: string;
  locale: "en" | "es";
  businessPhone: string;
  mobileExpanded: boolean;
  onMobileExpandedChange: (expanded: boolean) => void;
  onHelp: () => void;
  onEdit: (item: SelectionItem) => void;
  onQuantity: (productId: number, quantity: number) => void;
  onRemove: (productId: number) => void;
  onClear: () => void;
  onContactSaved?: (saved: boolean) => void;
  contactRequested?: boolean;
  pendingProductName?: string;
};

export function QuotePanel({ items, products, categoryInterest, locale, businessPhone, mobileExpanded, onMobileExpandedChange, onHelp, onEdit, onQuantity, onRemove, onClear, onContactSaved, contactRequested, pendingProductName }: QuotePanelProps) {
  const spanish = locale === "es";
  const reducedMotion = useReducedMotion();
  const createQuote = useCreateQuote({});
  const submitting = useRef(false);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [contactChannel, setContactChannel] = useState<"call" | "email">("call");
  const [zip, setZip] = useState("");
  const [notes, setNotes] = useState("");
  const [interest, setInterest] = useState(categoryInterest);
  const [error, setError] = useState("");
  const [detailsOpen, setDetailsOpen] = useState(false);
  const storageBase = `${import.meta.env.BASE_URL?.replace(/\/$/, "") || ""}/api/storage`;
  const { uploadFile, isUploading } = useUpload({ basePath: storageBase });
  const fileRef = useRef<HTMLInputElement>(null);
  const [photos, setPhotos] = useState<{ name: string; url: string; previewUrl: string; isPdf: boolean }[]>([]);
  const [reference, setReference] = useState<string | null>(null);
  const [draftFlowId] = useState(() => crypto.randomUUID());
  const draftAutosave = useQuoteDraftAutosave({
    flowId: draftFlowId,
    projectId: /door/i.test(interest) ? "door" : /fenc/i.test(interest) ? "fence" : /rail/i.test(interest) ? "rail" : /light|lumin/i.test(interest) ? "ornament" : "gate",
    contextId: "home",
    step: 1,
    formData: {
      customerName: name, customerPhone: phone, customerEmail: email,
      zipCode: zip, notes, projectType: interest || "Virtual showroom selection",
      contactPreference: contactChannel,
      requestedModel: pendingProductName || items.map((item) => products.get(item.productId)?.name || "").filter(Boolean).join(", "),
    },
    uploadedPhotos: photos.map(({ name, url }) => ({ name, url })),
  }, !reference && Boolean(name.trim() || phone.trim() || email.trim() || zip.trim() || notes.trim()));
  const phoneHref = businessPhone.replace(/[^\d+]/g, "");

  useEffect(() => { onContactSaved?.(draftAutosave.contactSaved); }, [draftAutosave.contactSaved, onContactSaved]);
  useEffect(() => {
    if (!contactRequested) return;
    const timer = window.setTimeout(() => {
      document.getElementById(contactChannel === "email" ? "showroom-quote-email" : "showroom-quote-phone")?.focus();
    }, 150);
    return () => window.clearTimeout(timer);
  }, [contactRequested, contactChannel]);

  useEffect(() => setInterest(categoryInterest), [categoryInterest]);

  const onPhotos = async (event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? []).slice(0, 6 - photos.length);
    for (const file of files) {
      const response = await uploadFile(file);
      if (response) {
        setPhotos((prev) => [...prev, { name: file.name, url: response.objectPath, previewUrl: URL.createObjectURL(file), isPdf: file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf") }]);
      } else {
        setError(spanish ? `No se pudo subir ${file.name}.` : `Could not upload ${file.name}.`);
      }
    }
    if (fileRef.current) fileRef.current.value = "";
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!draftAutosave.contactSaved) {
      setError(spanish ? "Primero escribe tu teléfono o correo y espera a que se guarde." : "First enter your phone or email and wait for it to be saved.");
      return;
    }
    if (submitting.current || isUploading || (items.length === 0 && !interest.trim())) return;
    const validContact = contactChannel === "email"
      ? /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) && email.trim().length <= 254
      : /^[+\d().\-\s]+$/.test(phone.trim()) && phone.replace(/\D/g, "").length >= 7 && phone.replace(/\D/g, "").length <= 15;
    if (!name.trim() || !validContact || !zip.trim()) {
      setError(spanish ? "Escribe tu nombre, teléfono o correo válido y código postal." : "Please enter your name, a valid phone or email, and ZIP code.");
      return;
    }
    submitting.current = true;
    setError("");
    try {
      // Catalog references stay in notes. This field accepts only visitor uploads
      // authorized by the existing private attachment pipeline.
      const imageUrls = photos.map((p) => p.url);
      const quote = await createQuote.mutateAsync({
        data: {
          customerName: name.trim(),
          ...(phone.trim() ? { customerPhone: phone.trim() } : {}),
          ...(email.trim() ? { customerEmail: email.trim() } : {}),
          contactPreference: contactChannel === "email" ? "email" : "phone",
          zipCode: zip.trim(),
          projectType: items.length > 0 ? "Virtual showroom selection" : "Virtual showroom category inquiry",
          pageSource: "virtual-showroom",
          notes: [
            items.length > 0 ? buildQuoteNotes(items, products, notes) : notes.trim(),
            interest.trim() ? `Product or category of interest: ${interest.trim()}` : "",
            photos.length ? `Customer photos:\n${photos.map((p) => p.url).join("\n")}` : "",
          ].filter(Boolean).join("\n"),
          imageUrls,
        },
      });
      const q = quote as unknown as { id?: number; orderNumber?: string | null };
      draftAutosave.complete();
      setReference(q.orderNumber || (q.id != null ? `#${q.id}` : "received"));
      onMobileExpandedChange(true);
      onClear();
    } catch (cause) {
      setError(cause instanceof Error && cause.message ? cause.message : (spanish ? "No pudimos enviar tu solicitud. Inténtalo de nuevo." : "We could not send your request. Please try again."));
    } finally {
      submitting.current = false;
    }
  };

  if (reference) {
    return (
      <div className="pointer-events-auto grid w-full max-w-[96rem] grid-cols-1 items-center gap-3 rounded-xl border-2 border-border bg-background/78 px-4 py-3 text-foreground shadow-2xl backdrop-blur-md md:grid-cols-[minmax(0,1fr)_auto_auto]">
        <Alert className="min-w-0 border-0 bg-transparent p-0 text-base shadow-none" role="status" aria-live="polite">
          <AlertTitle className="text-base">{spanish ? "Solicitud enviada" : "Quote request sent"}</AlertTitle>
          <AlertDescription className="mt-1 text-sm">{spanish ? "Referencia:" : "Reference:"} <span className="font-mono font-semibold">{reference}</span>.</AlertDescription>
        </Alert>
        {phoneHref && (
          <Button asChild type="button" variant="outline" className="min-h-12 w-full gap-2 text-base md:w-auto">
            <a href={`tel:${phoneHref}`} onClick={() => trackEvent("phone_click", { page_source: "virtual-showroom", placement: "showroom_quote_panel_success" })}>
              <Phone aria-hidden="true" />{spanish ? "Llamar" : "Call us"}
            </a>
          </Button>
        )}
        <Button type="button" variant="outline" className="min-h-11 shrink-0 px-3 text-sm" onClick={() => onMobileExpandedChange(false)}>{spanish ? "Seguir explorando" : "Continue exploring"}</Button>
      </div>
    );
  }

  return (
    <section className="pointer-events-auto max-h-[min(60dvh,36rem)] w-full max-w-[96rem] overflow-y-auto rounded-xl border-2 border-border bg-background/78 text-foreground shadow-2xl backdrop-blur-md">
      <div className="grid gap-3 p-3 sm:p-4 lg:grid-cols-[13rem_minmax(0,1fr)] lg:items-start">
        <header className="flex min-w-0 items-center justify-between gap-3 lg:block lg:border-r lg:border-border lg:pr-4">
          <div className="flex min-w-0 items-start justify-between gap-2">
            <div className="min-w-0">
              <h2 className="font-sans text-lg font-bold leading-tight sm:text-xl">{spanish ? "Solicitar cotización" : "Request a quote"}</h2>
              <p className="mt-1 text-sm font-medium leading-5 text-muted-foreground">
                {items.length > 0
                  ? `${items.length} ${spanish ? (items.length === 1 ? "diseño seleccionado" : "diseños seleccionados") : (items.length === 1 ? "design selected" : "designs selected")} · ${interest || (spanish ? "Showroom" : "Showroom")}`
                  : `${spanish ? "Interesado en" : "Interested in"} ${interest || (spanish ? "una categoría" : "a showroom category")}`}
              </p>
              {businessPhone && <p className="mt-1 hidden text-sm font-semibold text-foreground lg:block">{businessPhone}</p>}
            </div>
            {detailsOpen && (
              <Button
                type="button"
                size="icon"
                variant="outline"
                className="hidden h-11 w-11 shrink-0 md:inline-flex"
                aria-label={spanish ? "Contraer formulario" : "Collapse quote form"}
                aria-expanded={detailsOpen}
                aria-controls="showroom-quote-details"
                title={spanish ? "Contraer formulario" : "Collapse form"}
                onClick={() => setDetailsOpen(false)}
              >
                <ChevronUp aria-hidden="true" />
              </Button>
            )}
            <Button
              type="button"
              size="icon"
              variant="outline"
              className="mt-2 hidden h-11 w-11 lg:inline-flex"
              aria-label={spanish ? "Ayuda del showroom" : "Showroom help"}
              onClick={onHelp}
            >
              <CircleHelp aria-hidden="true" />
            </Button>
          </div>
          <div className="flex shrink-0 items-center gap-2 md:hidden">
            {phoneHref && (
              <Button asChild type="button" variant="outline" className="min-h-12 gap-2 px-3 text-base">
                <a href={`tel:${phoneHref}`} aria-label={`${spanish ? "Llamar a" : "Call"} ${businessPhone}`} onClick={() => trackEvent("phone_click", { page_source: "virtual-showroom", placement: "showroom_quote_panel_mobile" })}>
                  <Phone aria-hidden="true" />{spanish ? "Llamar" : "Call"}
                </a>
              </Button>
            )}
            {mobileExpanded && (
              <Button
                type="button"
                size="icon"
                variant="outline"
                className="h-12 w-12"
                aria-label={spanish ? "Ayuda del showroom" : "Showroom help"}
                onClick={onHelp}
              >
                <CircleHelp aria-hidden="true" />
              </Button>
            )}
            <Button
              type="button"
              variant={mobileExpanded ? "outline" : "default"}
              className="min-h-12 gap-2 px-3 text-base font-bold"
              aria-expanded={mobileExpanded}
              aria-label={mobileExpanded ? (spanish ? "Contraer formulario" : "Collapse quote form") : (spanish ? "Abrir formulario" : "Open quote form")}
              aria-controls="showroom-quote-form"
              onClick={() => {
                const nextExpanded = !mobileExpanded;
                if (!nextExpanded) setDetailsOpen(false);
                onMobileExpandedChange(nextExpanded);
              }}
            >
              {mobileExpanded ? <Minus aria-hidden="true" /> : <>{spanish ? "Cotizar" : "Quote"} <Plus aria-hidden="true" /></>}
            </Button>
          </div>
        </header>

        <form
          id="showroom-quote-form"
          onSubmit={submit}
          className={`${mobileExpanded ? "grid" : "hidden"} min-w-0 gap-3 md:grid md:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(7rem,0.52fr)_auto_auto] lg:items-end`}
        >
          <label htmlFor="showroom-quote-name" className="block min-w-0 text-sm font-semibold leading-5">
            {spanish ? "Nombre" : "Name"} <span className="font-bold text-foreground">*</span>
            <Input id="showroom-quote-name" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" className="mt-1 h-12 bg-background text-base" required />
          </label>
          <div className="min-w-0 text-sm font-semibold leading-5">
            <div className="flex gap-3">
              <button type="button" aria-pressed={contactChannel === "call"} onClick={() => setContactChannel("call")} className={contactChannel === "call" ? "text-primary underline" : "text-muted-foreground"}>{spanish ? "Teléfono" : "Phone"}</button>
              <button type="button" aria-pressed={contactChannel === "email"} onClick={() => setContactChannel("email")} className={contactChannel === "email" ? "text-primary underline" : "text-muted-foreground"}>{spanish ? "Correo" : "Email"}</button>
            </div>
            {contactChannel === "call"
              ? <Input id="showroom-quote-phone" aria-label={spanish ? "Teléfono" : "Phone"} value={phone} onChange={(e) => setPhone(e.target.value)} type="tel" autoComplete="tel" className="mt-1 h-12 bg-background text-base" required />
              : <Input id="showroom-quote-email" aria-label={spanish ? "Correo" : "Email"} value={email} onChange={(e) => setEmail(e.target.value)} type="email" autoComplete="email" className="mt-1 h-12 bg-background text-base" required />}
          </div>
          <label htmlFor="showroom-quote-zip" className="block min-w-0 text-sm font-semibold leading-5">
            {spanish ? "Código postal" : "ZIP code"} <span className="font-bold text-foreground">*</span>
            <Input id="showroom-quote-zip" disabled={!draftAutosave.contactSaved} value={zip} onChange={(e) => setZip(e.target.value)} inputMode="numeric" autoComplete="postal-code" className="mt-1 h-12 bg-background text-base" required />
          </label>
          {phoneHref && (
            <Button asChild type="button" variant="outline" className="min-h-12 gap-2 px-4 text-base">
              <a href={`tel:${phoneHref}`} aria-label={`${spanish ? "Llamar a" : "Call"} ${businessPhone}`} onClick={() => trackEvent("phone_click", { page_source: "virtual-showroom", placement: "showroom_quote_panel" })}>
                <Phone aria-hidden="true" />{spanish ? "Llamar" : "Call"}
              </a>
            </Button>
          )}
          <Button type="submit" className="min-h-12 gap-2 px-4 text-base font-bold" disabled={!draftAutosave.contactSaved || createQuote.isPending || isUploading || (items.length === 0 && !interest.trim())}>
            {createQuote.isPending ? (spanish ? "Enviando…" : "Sending…") : <>{spanish ? "Cotizar" : "Request quote"} <ArrowRight aria-hidden="true" /></>}
          </Button>

          {items.length > 0 && (
            <section aria-label={spanish ? "Diseños seleccionados" : "Selected designs"} className="flex max-h-24 flex-wrap items-center gap-2 overflow-y-auto border-t border-border/70 pt-2 md:col-span-2 lg:col-span-5">
              <h3 className="mr-1 text-sm font-bold">{spanish ? "Diseños:" : "Selected:"}</h3>
              {items.map((item) => {
                const p = products.get(item.productId);
                if (!p) return null;
                return (
                  <div key={item.productId} className="flex items-center gap-1.5 border border-border/70 bg-background/70 px-2 py-1">
                    <span className="max-w-36 truncate text-sm font-semibold">{p.name}</span>
                    <Button type="button" size="icon" variant="outline" className="h-11 w-11" aria-label={`Decrease ${p.name} quantity`} onClick={() => onQuantity(item.productId, Math.max(1, item.quantity - 1))}>−</Button>
                    <span className="min-w-6 text-center text-base font-semibold" aria-label={`Quantity ${item.quantity}`}>{item.quantity}</span>
                    <Button type="button" size="icon" variant="outline" className="h-11 w-11" aria-label={`Increase ${p.name} quantity`} onClick={() => onQuantity(item.productId, Math.min(99, item.quantity + 1))}>+</Button>
                    <Button type="button" variant="ghost" className="h-11 px-2 text-sm" onClick={() => onEdit(item)}>{spanish ? "Editar" : "Edit"}</Button>
                    <Button type="button" size="icon" variant="ghost" className="h-11 w-11" aria-label={`Remove ${p.name}`} onClick={() => onRemove(item.productId)}><Trash2 aria-hidden="true" /></Button>
                  </div>
                );
              })}
              <Button type="button" variant="outline" className="min-h-11 px-3 text-sm" onClick={onClear}>{spanish ? "Quitar todo" : "Clear all"}</Button>
            </section>
          )}

          <div className="md:col-span-2 lg:col-span-5">
            <button
              type="button"
              className="flex min-h-11 items-center gap-2 bg-transparent px-1 text-left text-sm font-semibold text-foreground underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
              aria-expanded={detailsOpen}
              aria-controls="showroom-quote-details"
              disabled={!draftAutosave.contactSaved}
              onClick={() => setDetailsOpen((open) => !open)}
            >
              <span>{detailsOpen ? (spanish ? "Ocultar detalles" : "Hide details") : (spanish ? "Más detalles / correo (opcional)" : "More details / email (optional)")}</span>
              <ChevronDown className={`h-4 w-4 shrink-0 transition-transform ${detailsOpen ? "rotate-180" : ""}`} aria-hidden="true" />
            </button>

            <AnimatePresence initial={false}>
              {detailsOpen && (
                <motion.div
                  key="quote-details"
                  id="showroom-quote-details"
                  initial={reducedMotion ? false : { height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={reducedMotion ? undefined : { height: 0, opacity: 0 }}
                  transition={{ duration: reducedMotion ? 0 : 0.24 }}
                  className="overflow-hidden"
                >
                  <div className="grid gap-3 border-t border-border/70 bg-background/30 pt-3 md:grid-cols-2">
                    {contactChannel === "call" && <label htmlFor="showroom-quote-email" className="block text-sm font-semibold leading-5">
                      {spanish ? "Correo electrónico (opcional)" : "Email (optional)"}
                      <Input id="showroom-quote-email" value={email} onChange={(e) => setEmail(e.target.value)} type="email" autoComplete="email" className="mt-1 h-12 bg-background text-base" />
                    </label>}
                    <div>
                      <p className="text-sm font-semibold leading-5">{spanish ? "Agrega una foto o PDF (opcional)" : "Add a photo or PDF (optional)"}</p>
                      <button type="button" disabled={isUploading || photos.length >= 6} onClick={() => fileRef.current?.click()} className="mt-1 flex min-h-12 w-full items-center justify-center gap-2 border border-dashed border-border bg-background px-3 text-center text-base font-semibold text-foreground hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:opacity-60">
                        {isUploading ? <Upload className="h-5 w-5 animate-pulse text-primary" aria-hidden="true" /> : <ImagePlus className="h-5 w-5" aria-hidden="true" />}
                        {isUploading ? (spanish ? "Subiendo…" : "Uploading…") : (spanish ? "Elegir archivo" : "Choose a file")}
                      </button>
                      <p className="mt-1 text-xs text-muted-foreground">{spanish ? "Hasta 6 archivos. Imágenes o PDF." : "Up to 6 files. Images or PDF."}</p>
                      <input ref={fileRef} type="file" multiple accept="image/*,.pdf" className="sr-only" onChange={(e) => void onPhotos(e)} />
                      {photos.length > 0 && <div className="mt-2 flex flex-wrap gap-2">{photos.map((ph, i) => (
                        <div key={ph.url} className="relative h-14 w-14 overflow-hidden border border-border bg-secondary">
                          {ph.isPdf ? <span className="flex h-full items-center justify-center text-sm font-semibold">PDF</span> : <img src={ph.previewUrl} alt={ph.name} className="h-full w-full object-cover" />}
                          <Button type="button" size="icon" variant="outline" className="absolute right-0 top-0 h-11 w-11" aria-label={`Remove ${ph.name}`} onClick={() => { URL.revokeObjectURL(ph.previewUrl); setPhotos((prev) => prev.filter((_, idx) => idx !== i)); }}><X aria-hidden="true" /></Button>
                        </div>
                      ))}</div>}
                    </div>
                    <label htmlFor="showroom-quote-notes" className="block text-sm font-semibold leading-5 md:col-span-2">
                      {spanish ? "Notas del proyecto (opcional)" : "Project notes (optional)"}
                      <Textarea id="showroom-quote-notes" value={notes} onChange={(e) => setNotes(e.target.value)} rows={3} className="mt-1 min-h-24 resize-y bg-background text-base" />
                    </label>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
          {(!draftAutosave.contactSaved || draftAutosave.status !== "idle") && (
            <p role="status" data-testid="showroom-draft-save-status" className="text-xs text-muted-foreground md:col-span-2 lg:col-span-5">
              {draftAutosave.status === "error"
                ? (spanish ? "No se pudo guardar tu contacto. Reintenta para continuar." : "Your contact could not be saved. Retry to continue.")
                : draftAutosave.contactSaved
                  ? (spanish ? "Contacto guardado. Puedes continuar con tu cotización." : "Contact saved. You can continue your quote.")
                  : (spanish ? "Para comenzar, escribe tu teléfono o correo. Lo guardamos para poder contactarte sobre este proyecto." : "To start, enter your phone or email. We save it so we can contact you about this project.")}
              {draftAutosave.status === "error" && <button type="button" className="ml-2 underline text-primary" onClick={() => void draftAutosave.retry()}>{spanish ? "Reintentar" : "Retry"}</button>}
            </p>
          )}
          {error && <Alert variant="destructive" role="alert" className="md:col-span-2 lg:col-span-5"><AlertTitle className="text-base">{spanish ? "No pudimos enviar la solicitud" : "We couldn’t send your request"}</AlertTitle><AlertDescription className="mt-1 text-sm">{error}</AlertDescription></Alert>}
        </form>
      </div>
    </section>
  );
}
