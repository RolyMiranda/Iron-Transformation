import { useQuoteDraftAutosave } from "@/hooks/useQuoteDraftAutosave";
import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { useUpload } from "@workspace/object-storage-web";
import { useCreateQuote, type Product } from "@workspace/api-client-react";
import { Alert, AlertDescription, AlertTitle } from "@workspace/iron-transformation-design-system/components/ui/alert";
import { Button } from "@workspace/iron-transformation-design-system/components/ui/button";
import { Input } from "@workspace/iron-transformation-design-system/components/ui/input";
import { Textarea } from "@workspace/iron-transformation-design-system/components/ui/textarea";
import { ArrowRight, Check, ChevronUp, CircleHelp, ImagePlus, Phone, Trash2, Upload, X } from "lucide-react";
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

const FALLBACK_PHONE_DISPLAY = "813 797 2316";

/** Full-width compact quote strip, laid out like the supplied showroom ZIP. */
export function QuotePanel({ items, products, categoryInterest, locale, businessPhone, mobileExpanded, onMobileExpandedChange, onHelp, onEdit, onQuantity, onRemove, onClear, onContactSaved, contactRequested, pendingProductName }: QuotePanelProps) {
  const spanish = locale === "es";
  const reducedMotion = useReducedMotion();
  const createQuote = useCreateQuote({});
  const submitting = useRef(false);
  const [name, setName] = useState("");
  // One "Phone or email" field like the source; the channel follows what the visitor types.
  const [contact, setContact] = useState("");
  const [extraEmail, setExtraEmail] = useState("");
  const contactChannel: "call" | "email" = contact.includes("@") ? "email" : "call";
  const phone = contactChannel === "call" ? contact : "";
  const email = contactChannel === "email" ? contact : extraEmail;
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
  const phoneDisplay = businessPhone || FALLBACK_PHONE_DISPLAY;
  const phoneLink = phoneHref || "+18137972316";

  useEffect(() => { onContactSaved?.(draftAutosave.contactSaved); }, [draftAutosave.contactSaved, onContactSaved]);
  useEffect(() => {
    if (!contactRequested) return;
    const timer = window.setTimeout(() => {
      document.getElementById("showroom-quote-contact")?.focus();
    }, 150);
    return () => window.clearTimeout(timer);
  }, [contactRequested]);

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
      // A filtered response is deliberately not an accepted lead.
      if (q.id != null) {
        trackEvent("quote_submitted", { page_source: "virtual-showroom" }, {
          email, phone, transactionId: q.id,
        });
      }
      draftAutosave.complete();
      setReference(q.orderNumber || (q.id != null ? `#${q.id}` : "received"));
      setDetailsOpen(false);
      onMobileExpandedChange(true);
      onClear();
    } catch (cause) {
      setError(cause instanceof Error && cause.message ? cause.message : (spanish ? "No pudimos enviar tu solicitud. Inténtalo de nuevo." : "We could not send your request. Please try again."));
    } finally {
      submitting.current = false;
    }
  };

  const selectedNames = items.map((item) => {
    const product = products.get(item.productId);
    return product ? `${product.name}${item.quantity > 1 ? ` ×${item.quantity}` : ""}` : "";
  }).filter(Boolean);
  const selectionText = selectedNames.length > 0
    ? `${spanish ? "Seleccionado" : "Selected"}: ${selectedNames.join(", ")}`
    : pendingProductName
      ? `${spanish ? "Seleccionado" : "Selected"}: ${pendingProductName}`
      : "";

  const intro = (
    <div className="srx-quote-intro" data-selected={selectionText ? "true" : undefined}>
      <strong>{spanish ? "Construyamos tu proyecto" : "Let’s build your project"}</strong>
      <a href={`tel:${phoneLink}`} data-testid="link-showroom-quote-phone" onClick={() => trackEvent("phone_click", { page_source: "virtual-showroom", placement: "showroom_quote_panel" })}>{phoneDisplay}</a>
      {selectionText && <span className="srx-quote-selection" data-testid="text-showroom-quote-selection">{selectionText}</span>}
    </div>
  );

  if (reference) {
    return (
      <footer className="srx-quote" data-expanded="true" aria-label={spanish ? "Solicitud enviada" : "Quote request sent"}>
        {intro}
        <div className="srx-quote-success">
          <Alert className="mr-auto w-auto min-w-0 border-0 bg-transparent p-0 shadow-none" role="status" aria-live="polite">
            <AlertTitle className="text-base">{spanish ? "Solicitud enviada" : "Quote request sent"}</AlertTitle>
            <AlertDescription className="mt-1 text-sm">{spanish ? "Referencia:" : "Reference:"} <span className="font-mono font-semibold" data-testid="text-showroom-quote-reference">{reference}</span>.</AlertDescription>
          </Alert>
          <Button asChild type="button" className="srx-btn srx-btn-dark min-h-11 text-sm">
            <a href={`tel:${phoneLink}`} onClick={() => trackEvent("phone_click", { page_source: "virtual-showroom", placement: "showroom_quote_panel_success" })}>
              <Phone aria-hidden="true" />{spanish ? "Llamar" : "Call us"}
            </a>
          </Button>
          <Button type="button" variant="outline" className="srx-btn min-h-11 text-sm" data-testid="button-showroom-quote-continue" onClick={() => onMobileExpandedChange(false)}>{spanish ? "Seguir explorando" : "Continue exploring"}</Button>
        </div>
      </footer>
    );
  }

  const statusTone = error || draftAutosave.status === "error" ? "error" : "info";
  const showStatus = Boolean(error) || draftAutosave.status === "error" || (draftAutosave.status === "saving" && !draftAutosave.contactSaved);

  return (
    <footer className="srx-quote" id="showroom-quote" data-expanded={mobileExpanded ? "true" : undefined} aria-label={spanish ? "Solicitar cotización" : "Request a quote"}>
      {intro}
      <Button
        type="button"
        className="srx-btn srx-btn-gold srx-quote-toggle"
        aria-expanded={mobileExpanded}
        aria-controls="showroom-quote-form"
        data-testid="button-showroom-quote-toggle"
        onClick={() => {
          const nextExpanded = !mobileExpanded;
          if (!nextExpanded) setDetailsOpen(false);
          onMobileExpandedChange(nextExpanded);
        }}
      >
        {mobileExpanded ? (spanish ? "Cerrar" : "Close") : (spanish ? "Solicitar cotización" : "Request a quote")}
        {mobileExpanded ? <X aria-hidden="true" /> : <ArrowRight aria-hidden="true" />}
      </Button>

      <form id="showroom-quote-form" className="srx-quote-form" onSubmit={submit} noValidate>
        <label htmlFor="showroom-quote-name">
          <span className="sr-only">{spanish ? "Tu nombre" : "Your name"}</span>
          <Input id="showroom-quote-name" data-testid="input-showroom-quote-name" className="srx-field" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" maxLength={120} placeholder={spanish ? "Tu nombre" : "Your name"} required />
        </label>
        <label htmlFor="showroom-quote-contact">
          <span className="sr-only">{spanish ? "Teléfono o correo" : "Phone or email"}</span>
          <Input
            id="showroom-quote-contact"
            data-testid="input-showroom-quote-contact"
            className="srx-field"
            value={contact}
            onChange={(e) => setContact(e.target.value)}
            type={contactChannel === "email" ? "email" : "text"}
            inputMode={contactChannel === "email" ? "email" : "tel"}
            autoComplete={contactChannel === "email" ? "email" : "tel"}
            maxLength={180}
            placeholder={spanish ? "Teléfono o correo" : "Phone or email"}
            required
          />
          {draftAutosave.contactSaved && <Check className="srx-field-check" aria-hidden="true" />}
        </label>
        <label htmlFor="showroom-quote-zip">
          <span className="sr-only">{spanish ? "Código postal" : "ZIP code"}</span>
          <Input id="showroom-quote-zip" data-testid="input-showroom-quote-zip" className="srx-field" disabled={!draftAutosave.contactSaved} value={zip} onChange={(e) => setZip(e.target.value)} inputMode="numeric" autoComplete="postal-code" maxLength={10} placeholder={spanish ? "Código postal" : "ZIP code"} required />
        </label>
        <Button type="submit" className="srx-btn srx-btn-gold srx-quote-submit" data-testid="button-showroom-quote-submit" disabled={!draftAutosave.contactSaved || createQuote.isPending || isUploading || (items.length === 0 && !interest.trim())}>
          {createQuote.isPending ? (spanish ? "Enviando…" : "Sending…") : <>{spanish ? "Solicitar cotización" : "Request a quote"}<ArrowRight aria-hidden="true" /></>}
        </Button>
        <Button
          type="button"
          variant="ghost"
          className="srx-details-toggle"
          aria-expanded={detailsOpen}
          aria-controls="showroom-quote-details"
          aria-label={detailsOpen ? (spanish ? "Ocultar detalles" : "Hide details") : (spanish ? "Más detalles / correo (opcional)" : "More details / email (optional)")}
          title={spanish ? "Más detalles (opcional)" : "More details (optional)"}
          data-testid="button-showroom-quote-details"
          disabled={!draftAutosave.contactSaved}
          onClick={() => setDetailsOpen((open) => !open)}
        >
          <ChevronUp aria-hidden="true" />
        </Button>

        {showStatus && (
          <p className="srx-form-status" data-tone={statusTone} role={error ? "alert" : "status"} data-testid="showroom-draft-save-status">
            {error
              || (draftAutosave.status === "error"
                ? (spanish ? "No se pudo guardar tu contacto. Reintenta para continuar." : "Your contact could not be saved. Retry to continue.")
                : (spanish ? "Guardando tu contacto…" : "Saving your contact…"))}
            {draftAutosave.status === "error" && !error && <button type="button" onClick={() => void draftAutosave.retry()}>{spanish ? "Reintentar" : "Retry"}</button>}
            {error && <button type="button" onClick={() => setError("")}>{spanish ? "Cerrar" : "Dismiss"}</button>}
          </p>
        )}
        {!showStatus && draftAutosave.contactSaved && (
          <span className="sr-only" role="status" data-testid="showroom-draft-save-status">{spanish ? "Contacto guardado. Puedes continuar con tu cotización." : "Contact saved. You can continue your quote."}</span>
        )}
      </form>

      <AnimatePresence initial={false}>
        {detailsOpen && (
          <motion.section
            key="quote-details"
            id="showroom-quote-details"
            className="srx-details"
            initial={reducedMotion ? false : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reducedMotion ? undefined : { opacity: 0, y: 12 }}
            transition={{ duration: reducedMotion ? 0 : 0.2 }}
            aria-label={spanish ? "Detalles de la cotización" : "Quote details"}
          >
            <div className="srx-details-head">
              <h3>{spanish ? "Más detalles (opcional)" : "More details (optional)"}</h3>
              <div className="flex items-center gap-1">
                <Button type="button" size="icon" variant="ghost" aria-label={spanish ? "Guía del showroom" : "Showroom guide"} onClick={onHelp}><CircleHelp aria-hidden="true" /></Button>
                <Button type="button" size="icon" variant="ghost" aria-label={spanish ? "Ocultar detalles" : "Hide details"} onClick={() => setDetailsOpen(false)}><X aria-hidden="true" /></Button>
              </div>
            </div>
            <div className="srx-details-grid">
              {items.length > 0 && (
                <section aria-label={spanish ? "Diseños seleccionados" : "Selected designs"} className="srx-span flex flex-col gap-2">
                  <span className="srx-details-label">{spanish ? "Diseños seleccionados" : "Selected designs"}</span>
                  {items.map((item) => {
                    const p = products.get(item.productId);
                    if (!p) return null;
                    return (
                      <div key={item.productId} className="srx-selected-item" data-testid={`row-showroom-quote-item-${item.productId}`}>
                        <span className="min-w-0 flex-1 truncate text-sm font-semibold">{p.name}</span>
                        <Button type="button" size="icon" variant="outline" aria-label={`Decrease ${p.name} quantity`} onClick={() => onQuantity(item.productId, Math.max(1, item.quantity - 1))}>−</Button>
                        <span className="min-w-6 text-center text-sm font-semibold" aria-label={`Quantity ${item.quantity}`}>{item.quantity}</span>
                        <Button type="button" size="icon" variant="outline" aria-label={`Increase ${p.name} quantity`} onClick={() => onQuantity(item.productId, Math.min(99, item.quantity + 1))}>+</Button>
                        <Button type="button" variant="ghost" size="sm" onClick={() => onEdit(item)}>{spanish ? "Editar" : "Edit"}</Button>
                        <Button type="button" size="icon" variant="ghost" aria-label={`Remove ${p.name}`} onClick={() => onRemove(item.productId)}><Trash2 aria-hidden="true" /></Button>
                      </div>
                    );
                  })}
                  <Button type="button" variant="outline" size="sm" className="self-start" onClick={onClear}>{spanish ? "Quitar todo" : "Clear all"}</Button>
                </section>
              )}
              {contactChannel === "call" && (
                <label htmlFor="showroom-quote-email">
                  <span>{spanish ? "Correo electrónico (opcional)" : "Email (optional)"}</span>
                  <Input id="showroom-quote-email" data-testid="input-showroom-quote-email" value={extraEmail} onChange={(e) => setExtraEmail(e.target.value)} type="email" autoComplete="email" className="h-11 bg-background text-base" />
                </label>
              )}
              <div>
                <span className="srx-details-label">{spanish ? "Agrega una foto o PDF (opcional)" : "Add a photo or PDF (optional)"}</span>
                <Button type="button" variant="outline" className="h-11 w-full border-dashed" disabled={isUploading || photos.length >= 6} onClick={() => fileRef.current?.click()} data-testid="button-showroom-quote-upload">
                  {isUploading ? <Upload className="animate-pulse text-primary" aria-hidden="true" /> : <ImagePlus aria-hidden="true" />}
                  {isUploading ? (spanish ? "Subiendo…" : "Uploading…") : (spanish ? "Elegir archivo" : "Choose a file")}
                </Button>
                <p className="mt-1 text-xs text-muted-foreground">{spanish ? "Hasta 6 archivos. Imágenes o PDF." : "Up to 6 files. Images or PDF."}</p>
                <input ref={fileRef} type="file" multiple accept="image/*,.pdf" className="sr-only" onChange={(e) => void onPhotos(e)} />
                {photos.length > 0 && <div className="mt-2 flex flex-wrap gap-2">{photos.map((ph, i) => (
                  <div key={ph.url} className="relative h-14 w-14 overflow-hidden border border-border bg-secondary">
                    {ph.isPdf ? <span className="flex h-full items-center justify-center text-sm font-semibold">PDF</span> : <img src={ph.previewUrl} alt={ph.name} className="h-full w-full object-cover" />}
                    <Button type="button" size="icon" variant="outline" className="absolute right-0 top-0 h-6 w-6 bg-background" aria-label={`Remove ${ph.name}`} onClick={() => { URL.revokeObjectURL(ph.previewUrl); setPhotos((prev) => prev.filter((_, idx) => idx !== i)); }}><X aria-hidden="true" /></Button>
                  </div>
                ))}</div>}
              </div>
              <label htmlFor="showroom-quote-notes" className="srx-span">
                <span>{spanish ? "Notas del proyecto (opcional)" : "Project notes (optional)"}</span>
                <Textarea id="showroom-quote-notes" data-testid="input-showroom-quote-notes" value={notes} onChange={(e) => setNotes(e.target.value)} rows={3} className="min-h-20 resize-y bg-background text-base" />
              </label>
            </div>
          </motion.section>
        )}
      </AnimatePresence>
    </footer>
  );
}
