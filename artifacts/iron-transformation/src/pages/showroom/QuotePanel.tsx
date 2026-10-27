import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { useUpload } from "@workspace/object-storage-web";
import { useCreateQuote, type Product } from "@workspace/api-client-react";
import { Alert, AlertDescription, AlertTitle } from "@workspace/iron-transformation-design-system/components/ui/alert";
import { Button } from "@workspace/iron-transformation-design-system/components/ui/button";
import { Input } from "@workspace/iron-transformation-design-system/components/ui/input";
import { Textarea } from "@workspace/iron-transformation-design-system/components/ui/textarea";
import { ImagePlus, Trash2, Upload, X } from "lucide-react";
import { buildQuoteNotes, type SelectionItem } from "./model";

type Props = {
  items: SelectionItem[];
  products: Map<number, Product>;
  categoryInterest: string;
  onEdit: (item: SelectionItem) => void;
  onQuantity: (productId: number, quantity: number) => void;
  onRemove: (productId: number) => void;
  onClear: () => void;
};

export function QuotePanel({ items, products, categoryInterest, onEdit, onQuantity, onRemove, onClear }: Props) {
  const createQuote = useCreateQuote({});
  const submitting = useRef(false);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [zip, setZip] = useState("");
  const [notes, setNotes] = useState("");
  const [interest, setInterest] = useState(categoryInterest);
  const [error, setError] = useState("");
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
            buildQuoteNotes(items, products, notes),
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
      <Alert>
        <AlertTitle>Quote request sent</AlertTitle>
        <AlertDescription>Reference: <span className="font-mono">{reference}</span>. We will contact you shortly.</AlertDescription>
      </Alert>
    );
  }

  return (
    <div className="grid min-w-0 gap-4 md:grid-cols-2 md:items-start">
      <section className="rounded-md border border-border bg-card p-4">
        <div className="mb-3 flex items-center justify-between">
        <h3 className="font-sans text-sm font-semibold">Design to quote</h3>
          {items.length > 0 && <Button type="button" variant="ghost" size="sm" onClick={onClear}>Remove all</Button>}
        </div>
        {items.length === 0 && <p className="text-sm text-muted-foreground">{interest ? `Quote request for ${interest}.` : "Choose a product or enter a category of interest."}</p>}
        <div className="space-y-3">
          {items.map((item) => {
            const p = products.get(item.productId);
            if (!p) return null;
            return (
              <div key={item.productId} className="flex min-w-0 gap-3 border-t border-border pt-3 first:border-0 first:pt-0">
                <div className="h-20 w-16 shrink-0 bg-background p-1">{p.imageUrls?.[0] && <img src={p.imageUrls[0]} alt={p.name} className="h-full w-full object-contain" />}</div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold">{p.name}</p>
                  <p className="truncate text-xs text-muted-foreground">{[item.finish, item.width && `W ${item.width} in`, item.height && `H ${item.height} in`].filter(Boolean).join(" · ") || p.category}</p>
                  <div className="mt-2 flex flex-wrap items-center gap-1">
                    <Button type="button" size="icon" variant="outline" aria-label="Decrease quantity" onClick={() => onQuantity(item.productId, Math.max(1, item.quantity - 1))}>-</Button>
                    <span className="w-8 text-center font-mono text-sm">{item.quantity}</span>
                    <Button type="button" size="icon" variant="outline" aria-label="Increase quantity" onClick={() => onQuantity(item.productId, Math.min(99, item.quantity + 1))}>+</Button>
                    <Button type="button" size="sm" variant="ghost" onClick={() => onEdit(item)}>Edit</Button>
                    <Button type="button" size="icon" variant="ghost" aria-label={`Remove ${p.name}`} onClick={() => onRemove(item.productId)}><Trash2 /></Button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>
      <form onSubmit={submit} className="space-y-3 rounded-md border border-border bg-background p-4">
        <h3 className="font-sans text-sm font-semibold">Tell us about your project</h3>
        <label className="block text-xs font-medium">Product or category of interest *
          <Input value={interest} onChange={(e) => setInterest(e.target.value)} className="mt-1" required />
        </label>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-xs font-medium">Name *<Input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" className="mt-1" /></label>
          <label className="text-xs font-medium">Phone *<Input value={phone} onChange={(e) => setPhone(e.target.value)} type="tel" autoComplete="tel" className="mt-1" /></label>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-xs font-medium">Email (optional)<Input value={email} onChange={(e) => setEmail(e.target.value)} type="email" autoComplete="email" className="mt-1" /></label>
          <label className="text-xs font-medium">ZIP code *<Input value={zip} onChange={(e) => setZip(e.target.value)} inputMode="numeric" autoComplete="postal-code" className="mt-1" /></label>
        </div>
        <div>
          <p className="text-xs font-medium">Add a photo (optional)</p>
          <button type="button" disabled={isUploading || photos.length >= 6} onClick={() => fileRef.current?.click()} className="mt-1 flex h-24 w-full flex-col items-center justify-center gap-1 border border-dashed border-border bg-secondary text-xs text-muted-foreground hover:border-primary disabled:opacity-50">
            {isUploading ? <Upload className="h-5 w-5 animate-pulse text-primary" aria-hidden="true" /> : <ImagePlus className="h-5 w-5" aria-hidden="true" />}
            {isUploading ? "Uploading..." : "Choose a file (images or PDF)"}
          </button>
          <input ref={fileRef} type="file" multiple accept="image/*,.pdf" className="hidden" onChange={(e) => void onPhotos(e)} />
          {photos.length > 0 && (
            <div className="mt-2 grid grid-cols-4 gap-2">
              {photos.map((ph, i) => (
                <div key={ph.url} className="relative aspect-square overflow-hidden border border-border bg-secondary">
                  {ph.isPdf ? <span className="flex h-full items-center justify-center text-xs">PDF</span> : <img src={ph.previewUrl} alt={ph.name} className="h-full w-full object-cover" />}
                  <Button type="button" size="icon" variant="outline" className="absolute right-0 top-0" aria-label={`Remove ${ph.name}`} onClick={() => { URL.revokeObjectURL(ph.previewUrl); setPhotos((prev) => prev.filter((_, idx) => idx !== i)); }}><X /></Button>
                </div>
              ))}
            </div>
          )}
        </div>
        <label className="block text-xs font-medium">Additional notes (optional)<Textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={3} className="mt-1" /></label>
        {error && <Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert>}
        <Button type="submit" className="w-full" disabled={createQuote.isPending || isUploading || (items.length === 0 && !interest.trim())}>{createQuote.isPending ? "Sending..." : "Request my quote"}</Button>
      </form>
    </div>
  );
}
