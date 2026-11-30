import { useState } from "react";
import { ImageIcon } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@workspace/iron-transformation-design-system/components/ui/dialog";
import { Badge } from "@workspace/iron-transformation-design-system/components/ui/badge";
import type { OrnamentTechnicalSheet } from "@workspace/api-client-react";
import { englishOrnamentName, translateOrnamentDetail } from "@/lib/ornamentEnglish";

type Props = {
  sheet: OrnamentTechnicalSheet | null;
  displayName?: string | null;
  displayDescription?: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

const dimensionLabels: Record<string, string> = {
  diameter: "Diameter",
  width: "Width",
  height: "Height",
  depth: "Depth",
  thickness: "Thickness",
};

function formatDimensions(sheet: OrnamentTechnicalSheet) {
  const fixed = Object.entries(sheet.dimensions ?? {})
    .filter(([, value]) => typeof value === "number" && value > 0)
    .map(([key, value]) => `${dimensionLabels[key] ?? key}: ${value} ${sheet.units}`);
  const additional = (sheet.additionalMeasurements ?? [])
    .filter((item) => item.label.trim() && item.value.trim())
    .map(({ label, value }) => `${translateOrnamentDetail(label)}: ${translateOrnamentDetail(value)}`);
  return [...fixed, ...additional];
}

export default function ShopOrnamentSheetPreviewDialog({ sheet, displayName, displayDescription, open, onOpenChange }: Props) {
  const [activeImage, setActiveImage] = useState(0);
  if (!sheet) return null;

  const images = (sheet.imageUrls ?? []).slice(0, 3);
  const dimensions = formatDimensions(sheet);
  const productName = displayName?.trim() || englishOrnamentName(sheet.name) || "English store name pending";
  const englishNamePending = productName === "English store name pending";
  const productDescription = displayDescription?.trim();

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] max-w-5xl overflow-y-auto bg-wholesale-surface">
        <DialogHeader>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="outline">Private preview</Badge>
            <Badge variant="secondary">Not published or for sale</Badge>
            {englishNamePending && <Badge variant="secondary">English store name pending</Badge>}
            {sheet.internalCode && <span className="font-mono text-xs text-muted-foreground">{sheet.internalCode}</span>}
          </div>
          <DialogTitle className="text-left text-2xl">{productName}</DialogTitle>
          <DialogDescription className="text-left">Ornament product preview from its saved technical sheet.</DialogDescription>
        </DialogHeader>

        <div className="grid gap-6 md:grid-cols-2">
          <div className="space-y-3">
            <div className="flex min-h-72 items-center justify-center border border-border bg-wholesale-surface p-4 sm:min-h-[420px]">
              {images[activeImage] ? (
                <img
                  src={images[activeImage]}
                  alt={productName}
                  className="max-h-[65vh] w-full object-contain"
                />
              ) : (
                <div className="flex flex-col items-center gap-2 text-muted-foreground">
                  <ImageIcon className="h-10 w-10" aria-hidden="true" />
                  <span>No product images added yet</span>
                </div>
              )}
            </div>
            {images.length > 1 && (
              <div className="flex gap-2 overflow-x-auto pb-1" aria-label="Ornament images">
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
            <div className="grid grid-cols-2 gap-x-4 gap-y-5 border-y border-border py-4 text-sm">
              {sheet.pieceType && <div><dt className="text-xs text-muted-foreground">Type</dt><dd className="mt-1">{translateOrnamentDetail(sheet.pieceType)}</dd></div>}
              {sheet.materials?.length > 0 && <div><dt className="text-xs text-muted-foreground">Materials</dt><dd className="mt-1">{translateOrnamentDetail(sheet.materials.join(", "))}</dd></div>}
              {sheet.finishes?.length > 0 && <div><dt className="text-xs text-muted-foreground">Finishes</dt><dd className="mt-1">{translateOrnamentDetail(sheet.finishes.join(", "))}</dd></div>}
              {dimensions.map((value, index) => (
                <div key={`${value}-${index}`}><dt className="text-xs text-muted-foreground">Dimensions</dt><dd className="mt-1">{value}</dd></div>
              ))}
              {sheet.weight != null && <div><dt className="text-xs text-muted-foreground">Weight</dt><dd className="mt-1">{sheet.weight} lbs</dd></div>}
            </div>
            {productDescription ? (
              <section>
                <h3 className="text-sm font-semibold">Product details</h3>
                <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-muted-foreground">{productDescription}</p>
              </section>
            ) : null}
            {sheet.finishes?.length > 0 && (
              <section>
                <h3 className="text-sm font-semibold">Available finishes</h3>
                <ul className="mt-2 list-inside list-disc space-y-1 text-sm text-muted-foreground">
                  {sheet.finishes.map((finish, index) => <li key={`${finish}-${index}`}>{translateOrnamentDetail(finish)}</li>)}
                </ul>
              </section>
            )}
            {!productDescription && (
              <p className="border border-border p-3 text-xs leading-relaxed text-muted-foreground">
                The English product description is pending. The technical notes stay private until reviewed and translated.
              </p>
            )}
            <p className="border border-border p-3 text-xs leading-relaxed text-muted-foreground">
              Price, inventory, and purchase options appear only after the product is prepared and approved in the existing store.
            </p>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
