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
  onHelp: () => void;
  onEdit: (item: SelectionItem) => void;
  onQuantity: (productId: number, quantity: number) => void;
  onRemove: (productId: number) => void;
  onClear: () => void;
};

export function QuotePanel({ items, products, categoryInterest, onHelp, onEdit, onQuantity, onRemove, onClear }: Props) {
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
      onClear();
    } catch (cause) {
      setError(cause instanceof Error && cause.message ? cause.message : "We could not send your request. Please try again.");
    } finally {
      submitting.current = false;
    }
  };

  if (reference) {
    return (
      <div className="flex max-h-full flex-col gap-4 overflow-auto border border-border bg-background/95 p-5 text-foreground shadow-2xl backdrop-blur-xl">
        <Alert className="text-base">
          <AlertTitle className="text-lg">Quote request sent</AlertTitle>
          <AlertDescription className="mt-1 text-base">Reference: <span className="font-mono font-semibold">{reference}</span>. We will contact you shortly.</AlertDescription>
        </Alert>
        <p className="text-sm text-muted-foreground">You can keep exploring the showroom while we review your request.</p>
      </div>
    );
  }

  return (
    <div
      className="flex min-h-0 flex-col overflow-hidden border border-border bg-background/80 text-foreground shadow-2xl backdrop-blur-xl"
      style={{ maxHeight: "min(72dvh, 42rem)" }}
    >
      <header className="flex shrink-0 items-center justify-between gap-3 border-b border-border px-4 py-3">
        <div>
          <h2 className="font-sans text-xl font-bold leading-tight">Request a quote</h2>
          <p className="mt-1 text-sm leading-5 text-muted-foreground">Tell us what you’re looking for.</p>
        </div>
        <Button type="button" size="icon" variant="outline" className="h-12 w-12 shrink-0" aria-label="Showroom help" onClick={onHelp}>
          <CircleHelp className="h-6 w-6" aria-hidden="true" />
        </Button>
      </header>

      <form onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-4">
          <label htmlFor="showroom-quote-interest" className="block text-sm font-semibold leading-5">
            Product or category of interest <span className="font-bold text-foreground">(required)</span>
            <Input
              id="showroom-quote-interest"
              value={interest}
              onChange={(e) => setInterest(e.target.value)}
              className="mt-1.5 h-12 bg-background text-base"
              autoComplete="off"
              required
            />
          </label>

          {items.length > 0 ? (
            <section aria-label="Selected designs" className="border border-border bg-card/90 p-3">
              <div className="mb-2 flex items-center justify-between gap-2">
                <h3 className="text-sm font-bold">Selected designs ({items.length})</h3>
                <Button type="button" variant="outline" className="h-11 px-3 text-sm" onClick={onClear}>Clear</Button>
              </div>
              <div className="max-h-36 space-y-2 overflow-y-auto">
                {items.map((item) => {
                  const p = products.get(item.productId);
                  if (!p) return null;
                  return (
                    <div key={item.productId} className="flex min-w-0 items-center gap-2 border-t border-border pt-2 first:border-0 first:pt-0">
                      <div className="h-12 w-12 shrink-0 border border-border bg-background p-0.5">
                        {p.imageUrls?.[0] && <img src={p.imageUrls[0]} alt="" className="h-full w-full object-contain" />}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold">{p.name}</p>
                        <p className="truncate text-sm text-muted-foreground">{p.category} · Qty {item.quantity}</p>
                      </div>
                      <Button type="button" variant="outline" className="h-11 shrink-0 px-3 text-sm" onClick={() => onEdit(item)}>Edit</Button>
                      <Button type="button" size="icon" variant="ghost" className="h-11 w-11 shrink-0" aria-label={`Remove ${p.name}`} onClick={() => onRemove(item.productId)}><Trash2 className="h-5 w-5" /></Button>
                    </div>
                  );
                })}
              </div>
            </section>
          ) : null}

          <div className="grid gap-3 sm:grid-cols-2">
            <label htmlFor="showroom-quote-name" className="block text-sm font-semibold leading-5">
              Your name <span className="font-bold text-foreground">(required)</span>
              <Input id="showroom-quote-name" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" className="mt-1.5 h-12 bg-background text-base" required />
            </label>

            <label htmlFor="showroom-quote-phone" className="block text-sm font-semibold leading-5">
              Phone number <span className="font-bold text-foreground">(required)</span>
              <Input id="showroom-quote-phone" value={phone} onChange={(e) => setPhone(e.target.value)} type="tel" autoComplete="tel" className="mt-1.5 h-12 bg-background text-base" required />
            </label>
          </div>

          <label htmlFor="showroom-quote-zip" className="block text-sm font-semibold leading-5">
            ZIP code <span className="font-bold text-foreground">(required)</span>
            <Input id="showroom-quote-zip" value={zip} onChange={(e) => setZip(e.target.value)} inputMode="numeric" autoComplete="postal-code" className="mt-1.5 h-12 bg-background text-base" required />
          </label>

          <button
            type="button"
            className="flex min-h-12 w-full items-center justify-between gap-3 border border-border bg-card/90 px-3 text-left text-sm font-semibold hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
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
                <div className="space-y-3 border border-border bg-card/70 p-3">
                  <label htmlFor="showroom-quote-email" className="block text-sm font-semibold leading-5">
                    Email (optional)
                    <Input id="showroom-quote-email" value={email} onChange={(e) => setEmail(e.target.value)} type="email" autoComplete="email" className="mt-1.5 h-12 text-base" />
                  </label>
                  <div>
                    <p className="text-sm font-semibold leading-5">Add a photo or PDF (optional)</p>
                    <button
                      type="button"
                      disabled={isUploading || photos.length >= 6}
                      onClick={() => fileRef.current?.click()}
                      className="mt-1.5 flex min-h-14 w-full items-center justify-center gap-2 border border-dashed border-border bg-background px-3 text-center text-sm font-semibold text-foreground hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:opacity-60"
                    >
                      {isUploading ? <Upload className="h-5 w-5 animate-pulse text-primary" aria-hidden="true" /> : <ImagePlus className="h-5 w-5" aria-hidden="true" />}
                      {isUploading ? "Uploading…" : "Choose a file"}
                    </button>
                    <p className="mt-1 text-sm text-muted-foreground">Up to 6 files. Images or PDF.</p>
                    <input ref={fileRef} type="file" multiple accept="image/*,.pdf" className="sr-only" onChange={(e) => void onPhotos(e)} />
                    {photos.length > 0 && (
                      <div className="mt-2 grid grid-cols-4 gap-2">
                        {photos.map((ph, i) => (
                          <div key={ph.url} className="relative aspect-square overflow-hidden border border-border bg-secondary">
                            {ph.isPdf ? <span className="flex h-full items-center justify-center text-sm font-semibold">PDF</span> : <img src={ph.previewUrl} alt={ph.name} className="h-full w-full object-cover" />}
                            <Button type="button" size="icon" variant="outline" className="absolute right-0 top-0 h-11 w-11" aria-label={`Remove ${ph.name}`} onClick={() => { URL.revokeObjectURL(ph.previewUrl); setPhotos((prev) => prev.filter((_, idx) => idx !== i)); }}><X className="h-5 w-5" /></Button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                  <label htmlFor="showroom-quote-notes" className="block text-sm font-semibold leading-5">
                    Project notes (optional)
                    <Textarea id="showroom-quote-notes" value={notes} onChange={(e) => setNotes(e.target.value)} rows={4} className="mt-1.5 min-h-28 resize-y text-base" />
                  </label>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {error && <Alert variant="destructive" role="alert"><AlertTitle className="text-base">We couldn’t send your request</AlertTitle><AlertDescription className="mt-1 text-sm">{error}</AlertDescription></Alert>}
        </div>

        <div className="shrink-0 border-t border-border bg-background/95 p-3">
          <Button type="submit" className="min-h-14 w-full text-base font-bold" disabled={createQuote.isPending || isUploading || (items.length === 0 && !interest.trim())}>
            {createQuote.isPending ? "Sending your request…" : "Request my quote"}
          </Button>
        </div>
      </form>
    </div>
  );
}
