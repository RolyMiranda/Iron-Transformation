import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { useUpload } from "@workspace/object-storage-web";
import { useCreateQuote, type Product } from "@workspace/api-client-react";
import { Alert, AlertDescription, AlertTitle } from "@workspace/iron-transformation-design-system/components/ui/alert";
import { Button } from "@workspace/iron-transformation-design-system/components/ui/button";
import { Input } from "@workspace/iron-transformation-design-system/components/ui/input";
import { Textarea } from "@workspace/iron-transformation-design-system/components/ui/textarea";
import { ChevronDown, CircleHelp, ImagePlus, Trash2, Upload, X } from "lucide-react";
import { buildQuoteNotes, type SelectionItem } from "./model";

type Props = {
  items: SelectionItem[];
  products: Map<number, Product>;
  categoryInterest: string;
  mobileExpanded: boolean;
  onMobileExpandedChange: (expanded: boolean) => void;
  onHelp: () => void;
  onEdit: (item: SelectionItem) => void;
  onQuantity: (productId: number, quantity: number) => void;
  onRemove: (productId: number) => void;
  onClear: () => void;
};

export function QuotePanel({ items, products, categoryInterest, mobileExpanded, onMobileExpandedChange, onHelp, onEdit, onQuantity, onRemove, onClear }: Props) {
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
        setError(`Could not upload ${file.name}.`);
      }
    }
    if (fileRef.current) fileRef.current.value = "";
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (submitting.current || isUploading || (items.length === 0 && !interest.trim())) return;
    if (!name.trim() || !phone.trim() || !zip.trim()) {
      setError("Please enter your name, phone and ZIP code.");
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
      setError(cause instanceof Error && cause.message ? cause.message : "We could not send your request. Please try again.");
    } finally {
      submitting.current = false;
    }
  };

  if (reference) {
    return (
      <div className="pointer-events-auto flex max-h-full w-full max-w-md items-center justify-between gap-4 border border-border/70 bg-background/45 px-4 py-3 text-foreground shadow-2xl">
        <Alert className="min-w-0 border-0 bg-transparent p-0 text-base shadow-none" role="status" aria-live="polite">
          <AlertTitle className="text-base">Quote request sent</AlertTitle>
          <AlertDescription className="mt-1 text-sm">Reference: <span className="font-mono font-semibold">{reference}</span>.</AlertDescription>
        </Alert>
        <Button type="button" variant="outline" className="min-h-12 shrink-0 px-4 text-sm" onClick={() => onMobileExpandedChange(false)}>Continue exploring</Button>
      </div>
    );
  }

  return (
    <div
      className="pointer-events-auto flex min-h-0 max-h-[min(76dvh,44rem)] w-full max-w-md flex-col overflow-hidden border border-border/70 bg-background/40 text-foreground shadow-2xl"
    >
      <header className="flex shrink-0 items-center justify-between gap-3 border-b border-border/70 bg-background/25 px-4 py-2.5">
        <div>
          <h2 className="font-sans text-lg font-bold leading-tight">Request a quote</h2>
          <p className="mt-1 text-base font-medium leading-5 text-foreground">
            {items.length > 0 ? `${items.length} design${items.length === 1 ? "" : "s"} selected` : `Interested in ${interest || "a showroom category"}`}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <Button type="button" size="icon" variant="outline" className="h-12 w-12 md:hidden" aria-label="Showroom help" onClick={onHelp}>
            <CircleHelp className="h-5 w-5" aria-hidden="true" />
          </Button>
          <Button type="button" variant="outline" className="hidden min-h-12 px-4 text-sm md:inline-flex" onClick={onHelp}>
            <CircleHelp className="h-5 w-5" aria-hidden="true" /> Help
          </Button>
          <Button
            type="button"
            variant={mobileExpanded ? "outline" : "default"}
            className="min-h-12 px-4 text-sm md:hidden"
            aria-expanded={mobileExpanded}
            onClick={() => onMobileExpandedChange(!mobileExpanded)}
          >
            {mobileExpanded ? "Close form" : "Open form"}
          </Button>
        </div>
      </header>

      <form onSubmit={submit} className="flex min-h-0 flex-1 flex-col overflow-y-auto">
        <div className={`${mobileExpanded ? "flex" : "hidden"} shrink-0 flex-col gap-3 border-b border-border/70 bg-background/15 p-4 md:flex`}>
          <label htmlFor="showroom-quote-interest" className="block text-base font-semibold leading-5">
            Product or category <span className="font-bold text-foreground">(required)</span>
            <Input id="showroom-quote-interest" value={interest} onChange={(e) => setInterest(e.target.value)} className="mt-1 h-14 bg-background/35 text-lg backdrop-blur-sm" autoComplete="off" required />
          </label>
          <label htmlFor="showroom-quote-name" className="block text-base font-semibold leading-5">
            Your name <span className="font-bold text-foreground">(required)</span>
            <Input id="showroom-quote-name" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" className="mt-1 h-14 bg-background/35 text-lg backdrop-blur-sm" required />
          </label>
          <label htmlFor="showroom-quote-phone" className="block text-base font-semibold leading-5">
            Phone number <span className="font-bold text-foreground">(required)</span>
            <Input id="showroom-quote-phone" value={phone} onChange={(e) => setPhone(e.target.value)} type="tel" autoComplete="tel" className="mt-1 h-14 bg-background/35 text-lg backdrop-blur-sm" required />
          </label>
          <label htmlFor="showroom-quote-zip" className="block text-base font-semibold leading-5">
            ZIP code <span className="font-bold text-foreground">(required)</span>
            <Input id="showroom-quote-zip" value={zip} onChange={(e) => setZip(e.target.value)} inputMode="numeric" autoComplete="postal-code" className="mt-1 h-14 bg-background/35 text-lg backdrop-blur-sm" required />
          </label>
          <Button type="submit" className="min-h-14 w-full text-lg font-bold" disabled={createQuote.isPending || isUploading || (items.length === 0 && !interest.trim())}>
            {createQuote.isPending ? "Sending…" : "Request my quote"}
          </Button>
        </div>

        <div className="border-t border-border/70 px-4 pb-3">
          {items.length > 0 && (
            <section aria-label="Selected designs" className="flex flex-wrap items-center gap-2 border-b border-border py-2">
              <h3 className="mr-1 text-sm font-bold">Selected designs:</h3>
              {items.map((item) => {
                const p = products.get(item.productId);
                if (!p) return null;
                return (
                  <div key={item.productId} className="flex items-center gap-1.5 border border-border/70 bg-card/40 px-2 py-1">
                    <span className="max-w-36 truncate text-sm font-semibold">{p.name}</span>
                    <Button type="button" size="icon" variant="outline" className="h-11 w-11" aria-label={`Decrease ${p.name} quantity`} onClick={() => onQuantity(item.productId, Math.max(1, item.quantity - 1))}>−</Button>
                    <span className="min-w-6 text-center text-base font-semibold" aria-label={`Quantity ${item.quantity}`}>{item.quantity}</span>
                    <Button type="button" size="icon" variant="outline" className="h-11 w-11" aria-label={`Increase ${p.name} quantity`} onClick={() => onQuantity(item.productId, Math.min(99, item.quantity + 1))}>+</Button>
                    <Button type="button" variant="ghost" className="h-11 px-2 text-sm" onClick={() => onEdit(item)}>Edit</Button>
                    <Button type="button" size="icon" variant="ghost" className="h-11 w-11" aria-label={`Remove ${p.name}`} onClick={() => onRemove(item.productId)}><Trash2 className="h-5 w-5" /></Button>
                  </div>
                );
              })}
              <Button type="button" variant="outline" className="min-h-11 px-3 text-sm" onClick={onClear}>Clear all</Button>
            </section>
          )}

          <div className={`${mobileExpanded ? "block" : "hidden"} md:block`}>
            <button
              type="button"
              className="mt-2 flex min-h-12 w-full items-center justify-between gap-3 border border-border/70 bg-card/30 px-3 text-left text-sm font-semibold hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
              aria-expanded={detailsOpen}
              onClick={() => setDetailsOpen((open) => !open)}
            >
              <span>{detailsOpen ? "Hide optional details" : "Add a photo, email, or notes (optional)"}</span>
              <ChevronDown className={`h-5 w-5 shrink-0 transition-transform ${detailsOpen ? "rotate-180" : ""}`} aria-hidden="true" />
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
                  <div className="grid gap-3 border border-border/70 bg-card/25 p-3 md:grid-cols-3">
                    <label htmlFor="showroom-quote-email" className="block text-base font-semibold leading-5">
                      Email (optional)
                      <Input id="showroom-quote-email" value={email} onChange={(e) => setEmail(e.target.value)} type="email" autoComplete="email" className="mt-1 h-12 bg-background/35 text-base backdrop-blur-sm" />
                    </label>
                    <div>
                      <p className="text-base font-semibold leading-5">Add a photo or PDF (optional)</p>
                      <button type="button" disabled={isUploading || photos.length >= 6} onClick={() => fileRef.current?.click()} className="mt-1 flex min-h-12 w-full items-center justify-center gap-2 border border-dashed border-border bg-background/35 px-3 text-center text-base font-semibold text-foreground backdrop-blur-sm hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:opacity-60">
                        {isUploading ? <Upload className="h-5 w-5 animate-pulse text-primary" aria-hidden="true" /> : <ImagePlus className="h-5 w-5" aria-hidden="true" />}
                        {isUploading ? "Uploading…" : "Choose a file"}
                      </button>
                      <p className="mt-1 text-sm text-muted-foreground">Up to 6 files. Images or PDF.</p>
                      <input ref={fileRef} type="file" multiple accept="image/*,.pdf" className="sr-only" onChange={(e) => void onPhotos(e)} />
                      {photos.length > 0 && <div className="mt-2 flex flex-wrap gap-2">{photos.map((ph, i) => (
                        <div key={ph.url} className="relative h-14 w-14 overflow-hidden border border-border bg-secondary">
                          {ph.isPdf ? <span className="flex h-full items-center justify-center text-sm font-semibold">PDF</span> : <img src={ph.previewUrl} alt={ph.name} className="h-full w-full object-cover" />}
                          <Button type="button" size="icon" variant="outline" className="absolute right-0 top-0 h-11 w-11" aria-label={`Remove ${ph.name}`} onClick={() => { URL.revokeObjectURL(ph.previewUrl); setPhotos((prev) => prev.filter((_, idx) => idx !== i)); }}><X className="h-5 w-5" /></Button>
                        </div>
                      ))}</div>}
                    </div>
                    <label htmlFor="showroom-quote-notes" className="block text-base font-semibold leading-5">
                      Project notes (optional)
                      <Textarea id="showroom-quote-notes" value={notes} onChange={(e) => setNotes(e.target.value)} rows={3} className="mt-1 min-h-24 resize-y bg-background/35 text-base backdrop-blur-sm" />
                    </label>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
          {error && <Alert variant="destructive" role="alert" className="mt-2"><AlertTitle className="text-base">We couldn’t send your request</AlertTitle><AlertDescription className="mt-1 text-sm">{error}</AlertDescription></Alert>}
        </div>
      </form>
    </div>
  );
}
