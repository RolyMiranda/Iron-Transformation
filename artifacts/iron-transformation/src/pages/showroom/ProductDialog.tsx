import { useEffect, useState } from "react";
import { Link } from "wouter";
import { ChevronLeft, ChevronRight, Heart } from "lucide-react";
import type { Product } from "@workspace/api-client-react";
import { Button } from "@workspace/iron-transformation-design-system/components/ui/button";
import { Input } from "@workspace/iron-transformation-design-system/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@workspace/iron-transformation-design-system/components/ui/tabs";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@workspace/iron-transformation-design-system/components/ui/dialog";
import { finishOptions, showroomProductPath, type SelectionItem } from "./model";

type Props = {
  product: Product | null;
  existing?: SelectionItem;
  onClose: () => void;
  onAdd: (item: SelectionItem) => void;
};

export function ProductDialog({ product, existing, onClose, onAdd }: Props) {
  const [image, setImage] = useState(0);
  const [finish, setFinish] = useState("");
  const [width, setWidth] = useState("");
  const [height, setHeight] = useState("");
  const [quantity, setQuantity] = useState(1);

  useEffect(() => {
    if (!product) return;
    const options = finishOptions(product);
    setImage(0);
    setFinish(existing?.finish || options[0] || "");
    setWidth(existing?.width ?? "");
    setHeight(existing?.height ?? "");
    setQuantity(existing?.quantity ?? 1);
  }, [product, existing]);

  if (!product) return null;
  const images = product.imageUrls ?? [];
  const options = finishOptions(product);

  return (
    <Dialog open onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent className="max-h-[100dvh] w-full max-w-4xl overflow-y-auto p-0 sm:max-h-[90dvh]">
        <div className="grid min-w-0 md:grid-cols-5">
          <div className="relative min-w-0 p-4 md:col-span-2">
            <div className="flex aspect-[3/4] items-center justify-center bg-card p-4">
              {images[image] ? <img src={images[image]} alt={product.name} className="h-full w-full object-contain" /> : <span className="font-display text-3xl text-muted-foreground">IT</span>}
            </div>
            {images.length > 1 && (
              <>
                <Button type="button" size="icon" variant="outline" className="absolute left-6 top-1/2 rounded-full" aria-label="Previous image" onClick={() => setImage((i) => (i - 1 + images.length) % images.length)}><ChevronLeft /></Button>
                <Button type="button" size="icon" variant="outline" className="absolute right-6 top-1/2 rounded-full" aria-label="Next image" onClick={() => setImage((i) => (i + 1) % images.length)}><ChevronRight /></Button>
              </>
            )}
            {images.length > 1 && (
              <div className="mt-3 flex justify-center gap-2">
                {images.map((src, i) => (
                  <button key={src + i} type="button" aria-label={`Image ${i + 1}`} onClick={() => setImage(i)} className={`h-2 w-2 rounded-full ${i === image ? "bg-primary" : "bg-border"}`} />
                ))}
              </div>
            )}
          </div>
          <div className="min-w-0 space-y-4 p-5 md:col-span-3">
            <div>
              <DialogTitle className="font-sans text-xl font-semibold">{product.name}</DialogTitle>
              <DialogDescription className="mt-1 text-primary">{product.category}{product.style ? ` · ${product.style}` : ""}</DialogDescription>
            </div>
            <Tabs defaultValue="overview">
              <TabsList className="w-full">
                <TabsTrigger value="overview">Overview</TabsTrigger>
                <TabsTrigger value="details">Details</TabsTrigger>
                <TabsTrigger value="installation">Installation</TabsTrigger>
              </TabsList>
              <TabsContent value="overview">
                <p className="whitespace-pre-line text-sm text-muted-foreground">
                  {product.description || product.technicalSpecs?.technicalDescription || "Contact us for more information about this design."}
                </p>
              </TabsContent>
              <TabsContent value="details">
                <dl className="grid grid-cols-2 gap-2 text-sm">
                  <dt className="text-muted-foreground">Material</dt><dd>{product.technicalSpecs?.materials?.join(", ") || product.material || "To be confirmed"}</dd>
                  <dt className="text-muted-foreground">Finish</dt><dd>{options.join(", ") || "To be confirmed"}</dd>
                  {product.technicalSpecs?.hardware?.length ? <><dt className="text-muted-foreground">Hardware</dt><dd>{product.technicalSpecs.hardware.join(", ")}</dd></> : null}
                </dl>
              </TabsContent>
              <TabsContent value="installation">
                <p className="whitespace-pre-line text-sm text-muted-foreground">{product.technicalSpecs?.installationNotes || "Contact us to confirm installation requirements for this design."}</p>
              </TabsContent>
            </Tabs>
            {options.length > 0 && (
              <div>
                <p className="mb-2 text-xs font-semibold">Finish</p>
                <div className="flex flex-wrap gap-2">
                  {options.map((o) => (
                    <Button key={o} type="button" size="sm" variant={finish === o ? "default" : "outline"} aria-pressed={finish === o} onClick={() => setFinish(o)}>{o}</Button>
                  ))}
                </div>
              </div>
            )}
            <div className="grid grid-cols-2 gap-3">
              <label className="text-xs font-medium">Width (in) <span className="text-muted-foreground">Optional</span>
                <Input type="number" min="0" step="any" inputMode="decimal" value={width} onChange={(e) => setWidth(e.target.value)} placeholder="Enter width" className="mt-1" />
              </label>
              <label className="text-xs font-medium">Height (in) <span className="text-muted-foreground">Optional</span>
                <Input type="number" min="0" step="any" inputMode="decimal" value={height} onChange={(e) => setHeight(e.target.value)} placeholder="Enter height" className="mt-1" />
              </label>
            </div>
            <div>
              <p className="mb-2 text-xs font-semibold">Quantity</p>
              <div className="flex items-center gap-2">
                <Button type="button" variant="outline" size="icon" aria-label="Decrease quantity" onClick={() => setQuantity((q) => Math.max(1, q - 1))}>-</Button>
                <span className="w-10 text-center font-mono">{quantity}</span>
                <Button type="button" variant="outline" size="icon" aria-label="Increase quantity" onClick={() => setQuantity((q) => Math.min(99, q + 1))}>+</Button>
              </div>
            </div>
            <div className="flex gap-2">
            <Button type="button" variant="outline" size="icon" aria-label="Add to my selection" onClick={() => { onAdd({ productId: product.id, quantity, finish, width: width.trim(), height: height.trim() }); onClose(); }}><Heart aria-hidden="true" /></Button>
            <Button className="flex-1" onClick={() => { onAdd({ productId: product.id, quantity, finish, width: width.trim(), height: height.trim() }); onClose(); }}>
              {existing ? "Update my selection" : "Add to my selection"}
            </Button>
            </div>
            <Button asChild variant="link" size="sm" className="w-full">
              <Link href={showroomProductPath(product)}>Catalog options and full details</Link>
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
