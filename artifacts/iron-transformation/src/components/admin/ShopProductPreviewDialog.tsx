import { useState } from "react";
import { ImageIcon } from "lucide-react";
import type { Product } from "@workspace/api-client-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@workspace/iron-transformation-design-system/components/ui/dialog";
import { Badge } from "@workspace/iron-transformation-design-system/components/ui/badge";
import { englishOrnamentName, translateOrnamentDetail } from "@/lib/ornamentEnglish";

type Props = {
  product: Product | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

export default function ShopProductPreviewDialog({ product, open, onOpenChange }: Props) {
  const [activeImage, setActiveImage] = useState(0);
  if (!product) return null;

  const images = (product.imageUrls ?? []).slice(0, 3);
  const specs = product.technicalSpecs;
  const description = product.descriptionEn?.trim();
  const isOrnament = /ornament|ornamental|medallion|rosette|scroll/i.test(`${product.category} ${product.name}`);
  const productName = isOrnament ? englishOrnamentName(product.name) || "English store name pending" : product.name;
  const categoryLabel = isOrnament ? "Ornaments" : product.category;
  const dimensions = Object.entries(specs?.dimensions ?? {})
    .filter(([, value]) => typeof value === "number" && value > 0)
    .map(([key, value]) => `${translateOrnamentDetail(key)}: ${value} ${specs?.units ?? ""}`.trim());
  const additionalDimensions = (specs?.additionalMeasurements ?? [])
    .filter((measurement) => measurement.label.trim() && measurement.value.trim())
    .map((measurement) => `${translateOrnamentDetail(measurement.label)}: ${translateOrnamentDetail(measurement.value)}`);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] max-w-5xl overflow-y-auto bg-wholesale-surface">
        <DialogHeader>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="outline">Private preview</Badge>
            <Badge variant={product.isActive ? "default" : "secondary"}>{product.isActive ? "Active in store" : "Draft · private"}</Badge>
            {isOrnament && productName === "English store name pending" && <Badge variant="secondary">English store name pending</Badge>}
            {product.sku && <span className="font-mono text-xs text-muted-foreground">{product.sku}</span>}
          </div>
          <DialogTitle className="text-left text-2xl">{productName}</DialogTitle>
          <DialogDescription className="text-left">{categoryLabel} · {translateOrnamentDetail(product.style)}</DialogDescription>
        </DialogHeader>
        <div className="grid gap-6 md:grid-cols-2">
          <div className="space-y-3">
            <div className="flex min-h-72 items-center justify-center border border-border bg-wholesale-surface p-4 sm:min-h-[420px]">
              {images[activeImage] ? (
                <img src={images[activeImage]} alt={productName} className="max-h-[65vh] w-full object-contain" />
              ) : (
                <div className="flex flex-col items-center gap-2 text-muted-foreground">
                  <ImageIcon className="h-10 w-10" aria-hidden="true" />
                  <span>No product images added yet</span>
                </div>
              )}
            </div>
            {images.length > 1 && (
              <div className="flex gap-2 overflow-x-auto pb-1" aria-label="Product images">
                {images.map((image, index) => (
                  <button
                    key={`${image}-${index}`}
                    type="button"
                    onClick={() => setActiveImage(index)}
                    aria-label={`View image ${index + 1}`}
                    aria-pressed={index === activeImage}
                    className={`h-16 w-16 shrink-0 border bg-wholesale-surface p-1 ${
                      index === activeImage ? "border-primary" : "border-border"
                    }`}
                  >
                    <img src={image} alt="" className="h-full w-full object-contain" />
                  </button>
                ))}
              </div>
            )}
          </div>
          <div className="space-y-5">
            {description ? (
              <p className="whitespace-pre-line text-sm leading-relaxed text-muted-foreground">{description}</p>
            ) : (
              <p className="border border-border p-3 text-sm text-muted-foreground">English product description is not set yet. The source-language description stays private.</p>
            )}
            <dl className="grid grid-cols-2 gap-x-4 gap-y-5 border-y border-border py-4 text-sm">
              <div><dt className="text-xs text-muted-foreground">Material</dt><dd className="mt-1">{translateOrnamentDetail(product.material || "—")}</dd></div>
              <div><dt className="text-xs text-muted-foreground">Finish</dt><dd className="mt-1">{translateOrnamentDetail(product.finish || "—")}</dd></div>
              {specs?.pieceType && <div><dt className="text-xs text-muted-foreground">Type</dt><dd className="mt-1">{translateOrnamentDetail(specs.pieceType)}</dd></div>}
              {dimensions.map((value, index) => <div key={`${value}-${index}`}><dt className="text-xs text-muted-foreground">Dimensions</dt><dd className="mt-1">{value}</dd></div>)}
              {additionalDimensions.map((value, index) => <div key={`${value}-${index}`}><dt className="text-xs text-muted-foreground">Dimensions</dt><dd className="mt-1">{value}</dd></div>)}
              {specs?.weight != null && <div><dt className="text-xs text-muted-foreground">Weight</dt><dd className="mt-1">{specs.weight} lbs</dd></div>}
              {specs?.materials?.length ? <div className="col-span-2"><dt className="text-xs text-muted-foreground">Materials</dt><dd className="mt-1">{translateOrnamentDetail(specs.materials.join(", "))}</dd></div> : null}
              {specs?.finishes?.length ? <div className="col-span-2"><dt className="text-xs text-muted-foreground">Finishes</dt><dd className="mt-1">{translateOrnamentDetail(specs.finishes.join(", "))}</dd></div> : null}
              {specs?.processes?.length ? <div className="col-span-2"><dt className="text-xs text-muted-foreground">Processes</dt><dd className="mt-1">{translateOrnamentDetail(specs.processes.join(", "))}</dd></div> : null}
              {product.price != null && product.price > 0 && <div><dt className="text-xs text-muted-foreground">Price</dt><dd className="mt-1">${product.price.toLocaleString()}</dd></div>}
            </dl>
            <p className="border border-border p-3 text-xs leading-relaxed text-muted-foreground">
              Cart and checkout are disabled in this administrator preview. No changes are published.
            </p>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
