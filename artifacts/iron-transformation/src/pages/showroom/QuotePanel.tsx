import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { useUpload } from "@workspace/object-storage-web";
import { useCreateQuote, type Product } from "@workspace/api-client-react";
import { Alert, AlertDescription, AlertTitle } from "@workspace/iron-transformation-design-system/components/ui/alert";
import { Button } from "@workspace/iron-transformation-design-system/components/ui/button";
import { Input } from "@workspace/iron-transformation-design-system/components/ui/input";
import { Textarea } from "@workspace/iron-transformation-design-system/components/ui/textarea";
import { ArrowRight, ChevronDown, CircleHelp, ImagePlus, Minus, Plus, Trash2, Upload, X } from "lucide-react";
import { buildQuoteNotes, type SelectionItem } from "./model";

type Props = {
  items: SelectionItem[];
  products: Map<number, Product>;
  categoryInterest: string;
  locale: "en" | "es";
  mobileExpanded: boolean;
  onMobileExpandedChange: (expanded: boolean) => void;
  onHelp: () => void;
  onEdit: (item: SelectionItem) => void;
  onQuantity: (productId: number, quantity: number) => void;
  onRemove: (productId: number) => void;
  onClear: () => void;
};

export function QuotePanel({ items, products, categoryInterest, locale, mobileExpanded, onMobileExpandedChange, onHelp, onEdit, onQuantity, onRemove, onClear }: Props) {
  const spanish = locale === "es";
  const reducedMotion = useReducedMotion();
  const createQuote = useCreateQuote({});
  const submitting = useRef(false);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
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
    if (submitting.current || isUploading || (items.length === 0 && !interest.trim())) return;
    if (!name.trim() || !phone.trim() || !zip.trim()) {
      setError(spanish ? "Escribe tu nombre, teléfono y código postal." : "Please enter your name, phone and ZIP code.");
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
          customerPhone: phone.trim(),
          ...(email.trim() ? { customerEmail: email.trim() } : {}),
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
      <div className="pointer-events-auto flex max-h-full w-[min(19rem,calc(100vw-1.5rem))] items-center justify-between gap-3 rounded-xl border-2 border-border bg-background/95 px-4 py-4 text-foreground shadow-2xl backdrop-blur-xl sm:w-[min(21rem,calc(100vw-2rem))]">
        <Alert className="min-w-0 border-0 bg-transparent p-0 text-base shadow-none" role="status" aria-live="polite">
          <AlertTitle className="text-base">{spanish ? "Solicitud enviada" : "Quote request sent"}</AlertTitle>
          <AlertDescription className="mt-1 text-sm">{spanish ? "Referencia:" : "Reference:"} <span className="font-mono font-semibold">{reference}</span>.</AlertDescription>
        </Alert>
        <Button type="button" variant="outline" className="min-h-11 shrink-0 px-3 text-sm" onClick={() => onMobileExpandedChange(false)}>{spanish ? "Seguir explorando" : "Continue exploring"}</Button>
      </div>
    );
  }

  return (
    <div
      className="pointer-events-auto flex min-h-0 max-h-[min(52dvh,30rem)] w-[min(17rem,calc(100vw-1.5rem))] flex-col overflow-hidden rounded-xl border-2 border-border bg-background/90 text-foreground shadow-2xl backdrop-blur-xl sm:w-[min(19rem,calc(100vw-1.5rem))]"
    >
      <header className="flex shrink-0 items-center justify-between gap-3 border-b border-border bg-background/95 px-3 py-2.5">
        <div className="min-w-0 flex-1">
          <h2 className="truncate font-sans text-sm font-bold leading-tight md:text-base">{spanish ? "Solicitar cotización" : "Request a quote"}</h2>
          <p className={`${mobileExpanded ? "block" : "hidden md:block"} mt-1 text-sm font-medium leading-5 text-muted-foreground`}>
            {items.length > 0
              ? (spanish ? `${items.length} diseño${items.length === 1 ? "" : "s"} seleccionado${items.length === 1 ? "" : "s"}` : `${items.length} design${items.length === 1 ? "" : "s"} selected`)
              : `${spanish ? "Interesado en" : "Interested in"} ${interest || (spanish ? "una categoría" : "a showroom category")}`}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <Button
            type="button"
            size="icon"
            variant="outline"
            className={`h-11 w-11 ${mobileExpanded ? "" : "hidden md:inline-flex"}`}
            aria-label={spanish ? "Ayuda del showroom" : "Showroom help"}
            onClick={onHelp}
          >
            <CircleHelp className="h-5 w-5" aria-hidden="true" />
          </Button>
          <Button
            type="button"
            variant={mobileExpanded ? "outline" : "default"}
            size="sm"
            className={`h-11 ${mobileExpanded ? "w-11 px-0" : "gap-2 px-3 text-sm font-bold"} md:hidden`}
            aria-expanded={mobileExpanded}
            aria-label={mobileExpanded ? (spanish ? "Contraer formulario" : "Collapse quote form") : (spanish ? "Expandir formulario" : "Expand quote form")}
            aria-controls="showroom-quote-form"
            onClick={() => onMobileExpandedChange(!mobileExpanded)}
          >
            {mobileExpanded
              ? <Minus className="h-4 w-4" aria-hidden="true" />
              : <>{spanish ? "Abrir" : "Open"} <Plus className="h-4 w-4" aria-hidden="true" /></>}
          </Button>
        </div>
      </header>

      <form id="showroom-quote-form" onSubmit={submit} className={`${mobileExpanded ? "flex" : "hidden md:flex"} min-h-0 flex-1 flex-col overflow-y-auto`}>
        <div className="grid shrink-0 grid-cols-2 gap-x-2 gap-y-2 border-b border-border bg-background/40 p-3">
          <label htmlFor="showroom-quote-name" className="block min-w-0 text-sm font-semibold leading-5">
            {spanish ? "Nombre" : "Name"} <span className="font-bold text-foreground">*</span>
            <Input id="showroom-quote-name" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" className="mt-1 h-11 bg-background text-base" required />
          </label>
          <label htmlFor="showroom-quote-phone" className="block min-w-0 text-sm font-semibold leading-5">
            {spanish ? "Teléfono" : "Phone number"} <span className="font-bold text-foreground">*</span>
            <Input id="showroom-quote-phone" value={phone} onChange={(e) => setPhone(e.target.value)} type="tel" autoComplete="tel" className="mt-1 h-11 bg-background text-base" required />
          </label>
          <label htmlFor="showroom-quote-zip" className="block min-w-0 text-sm font-semibold leading-5">
            {spanish ? "Código postal" : "ZIP"} <span className="font-bold text-foreground">*</span>
            <Input id="showroom-quote-zip" value={zip} onChange={(e) => setZip(e.target.value)} inputMode="numeric" autoComplete="postal-code" className="mt-1 h-11 bg-background text-base" required />
          </label>
          <Button type="submit" className="min-h-11 w-full whitespace-normal px-1 text-sm font-bold" disabled={createQuote.isPending || isUploading || (items.length === 0 && !interest.trim())}>
            {createQuote.isPending ? (spanish ? "Enviando…" : "Sending…") : <>{spanish ? "Cotizar" : "Get a quote"} <ArrowRight className="ml-1 h-4 w-4" aria-hidden="true" /></>}
          </Button>
        </div>

        <div className="px-2 pb-1">
          {items.length > 0 && (
            <section aria-label="Selected designs" className="flex flex-wrap items-center gap-2 border-b border-border py-2">
              <h3 className="mr-1 text-sm font-bold">{spanish ? "Diseños seleccionados:" : "Selected designs:"}</h3>
              {items.map((item) => {
                const p = products.get(item.productId);
                if (!p) return null;
                return (
                  <div key={item.productId} className="flex items-center gap-1.5 border border-border/70 bg-card/40 px-2 py-1">
                    <span className="max-w-36 truncate text-sm font-semibold">{p.name}</span>
                    <Button type="button" size="icon" variant="outline" className="h-11 w-11" aria-label={`Decrease ${p.name} quantity`} onClick={() => onQuantity(item.productId, Math.max(1, item.quantity - 1))}>−</Button>
                    <span className="min-w-6 text-center text-base font-semibold" aria-label={`Quantity ${item.quantity}`}>{item.quantity}</span>
                    <Button type="button" size="icon" variant="outline" className="h-11 w-11" aria-label={`Increase ${p.name} quantity`} onClick={() => onQuantity(item.productId, Math.min(99, item.quantity + 1))}>+</Button>
                    <Button type="button" variant="ghost" className="h-11 px-2 text-sm" onClick={() => onEdit(item)}>{spanish ? "Editar" : "Edit"}</Button>
                    <Button type="button" size="icon" variant="ghost" className="h-11 w-11" aria-label={`Remove ${p.name}`} onClick={() => onRemove(item.productId)}><Trash2 className="h-5 w-5" /></Button>
                  </div>
                );
              })}
              <Button type="button" variant="outline" className="min-h-11 px-3 text-sm" onClick={onClear}>{spanish ? "Quitar todo" : "Clear all"}</Button>
            </section>
          )}

          <div>
            <button
              type="button"
              className="mt-1 flex min-h-11 w-full items-center justify-between gap-2 bg-transparent px-1 text-left text-sm font-semibold text-foreground underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
              aria-expanded={detailsOpen}
              onClick={() => setDetailsOpen((open) => !open)}
            >
              <span>{detailsOpen ? (spanish ? "Ocultar detalles" : "Hide optional details") : (spanish ? "Foto o detalles (opcional)" : "Photo or details (optional)")}</span>
              <ChevronDown className={`h-4 w-4 shrink-0 transition-transform ${detailsOpen ? "rotate-180" : ""}`} aria-hidden="true" />
            </button>

            <AnimatePresence initial={false}>
              {detailsOpen && (
                <motion.div
                  key="quote-details"
                  initial={reducedMotion ? false : { height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={reducedMotion ? undefined : { height: 0, opacity: 0 }}
                  transition={{ duration: reducedMotion ? 0 : 0.24 }}
                  className="overflow-hidden"
                >
                  <div className="grid gap-3 border border-border/70 bg-background/50 p-3 md:grid-cols-2">
                    <label htmlFor="showroom-quote-email" className="block text-sm font-semibold leading-5">
                      {spanish ? "Correo electrónico (opcional)" : "Email (optional)"}
                      <Input id="showroom-quote-email" value={email} onChange={(e) => setEmail(e.target.value)} type="email" autoComplete="email" className="mt-1 h-11 bg-background/85 text-base" />
                    </label>
                    <div>
                      <p className="text-sm font-semibold leading-5">{spanish ? "Agrega una foto o PDF (opcional)" : "Add a photo or PDF (optional)"}</p>
                      <button type="button" disabled={isUploading || photos.length >= 6} onClick={() => fileRef.current?.click()} className="mt-1 flex min-h-11 w-full items-center justify-center gap-2 border border-dashed border-border bg-background/90 px-3 text-center text-sm font-semibold text-foreground hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:opacity-60">
                        {isUploading ? <Upload className="h-5 w-5 animate-pulse text-primary" aria-hidden="true" /> : <ImagePlus className="h-5 w-5" aria-hidden="true" />}
                        {isUploading ? (spanish ? "Subiendo…" : "Uploading…") : (spanish ? "Elegir archivo" : "Choose a file")}
                      </button>
                      <p className="mt-1 text-xs text-muted-foreground">{spanish ? "Hasta 6 archivos. Imágenes o PDF." : "Up to 6 files. Images or PDF."}</p>
                      <input ref={fileRef} type="file" multiple accept="image/*,.pdf" className="sr-only" onChange={(e) => void onPhotos(e)} />
                      {photos.length > 0 && <div className="mt-2 flex flex-wrap gap-2">{photos.map((ph, i) => (
                        <div key={ph.url} className="relative h-14 w-14 overflow-hidden border border-border bg-secondary">
                          {ph.isPdf ? <span className="flex h-full items-center justify-center text-sm font-semibold">PDF</span> : <img src={ph.previewUrl} alt={ph.name} className="h-full w-full object-cover" />}
                          <Button type="button" size="icon" variant="outline" className="absolute right-0 top-0 h-11 w-11" aria-label={`Remove ${ph.name}`} onClick={() => { URL.revokeObjectURL(ph.previewUrl); setPhotos((prev) => prev.filter((_, idx) => idx !== i)); }}><X className="h-5 w-5" /></Button>
                        </div>
                      ))}</div>}
                    </div>
                    <label htmlFor="showroom-quote-notes" className="block text-sm font-semibold leading-5">
                      {spanish ? "Notas del proyecto (opcional)" : "Project notes (optional)"}
                      <Textarea id="showroom-quote-notes" value={notes} onChange={(e) => setNotes(e.target.value)} rows={3} className="mt-1 min-h-24 resize-y bg-background/90 text-base" />
                    </label>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
          {error && <Alert variant="destructive" role="alert" className="mt-2"><AlertTitle className="text-base">{spanish ? "No pudimos enviar la solicitud" : "We couldn’t send your request"}</AlertTitle><AlertDescription className="mt-1 text-sm">{error}</AlertDescription></Alert>}
        </div>
      </form>
    </div>
  );
}
