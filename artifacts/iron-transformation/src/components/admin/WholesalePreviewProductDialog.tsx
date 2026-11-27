import { useEffect, useMemo, useState } from "react";
import { FileDown, Image as ImageIcon, Plus } from "lucide-react";
import type { OrnamentTechnicalSheet, WholesaleVariant } from "@workspace/api-client-react";
import { Badge } from "@workspace/iron-transformation-design-system/components/ui/badge";
import { Button } from "@workspace/iron-transformation-design-system/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@workspace/iron-transformation-design-system/components/ui/dialog";
import { Input } from "@workspace/iron-transformation-design-system/components/ui/input";
import { Label } from "@workspace/iron-transformation-design-system/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@workspace/iron-transformation-design-system/components/ui/select";
import { formatCents } from "@/lib/wholesale";

const DIMENSION_LABELS: Record<string, string> = {
  width: "Ancho",
  height: "Alto",
  depth: "Profundidad",
  diameter: "Diámetro",
  thickness: "Grosor",
};

export default function WholesalePreviewProductDialog({
  sheet,
  variant,
  variants = [],
  previewMode = false,
  onOpenChange,
  onAdd,
}: {
  sheet: OrnamentTechnicalSheet | null;
  variant?: WholesaleVariant | null;
  variants?: WholesaleVariant[];
  previewMode?: boolean;
  onOpenChange: (open: boolean) => void;
  onAdd: (variant: WholesaleVariant, packUnits: number, quantity: number) => void;
}) {
  const [imageIndex, setImageIndex] = useState(0);
  const [selectedVariantId, setSelectedVariantId] = useState(variant?.id ?? "");
  const [packUnits, setPackUnits] = useState("1");
  const [quantity, setQuantity] = useState("1");
  const availableVariants = variants.length ? variants : variant ? [variant] : [];
  const activeVariant = availableVariants.find((item) => item.id === selectedVariantId) ?? variant ?? availableVariants[0];
  const images = useMemo(() => {
    const sheetImages = sheet?.imageUrls ?? [];
    return activeVariant?.images?.length ? activeVariant.images : sheetImages;
  }, [sheet?.imageUrls, activeVariant?.images]);
  const productName = activeVariant?.nameEs ?? activeVariant?.name ?? sheet?.name ?? "";
  const productCode = activeVariant?.sku ?? sheet?.internalCode ?? "";
  const pieceType = sheet?.pieceType ?? "Ornamento";
  const material = sheet ? sheet.materials.join(", ") : activeVariant?.material ?? "";
  const finishes = sheet?.finishes.join(", ") ?? "";
  const dimensions = sheet
    ? Object.entries(sheet.dimensions ?? {})
      .filter(([, value]) => typeof value === "number" && value > 0)
      .map(([key, value]) => `${DIMENSION_LABELS[key] ?? key}: ${value} ${sheet.units}`)
      .join(" · ")
    : activeVariant?.dimensions ?? "";
  const description = activeVariant?.descriptionEs || activeVariant?.description || sheet?.technicalDescription || "";
  const packOptions = useMemo(
    () => Array.from(new Set((activeVariant?.prices ?? []).map((price) => price.packUnits))).sort((a, b) => a - b),
    [activeVariant?.prices],
  );
  const selectedPack = Number(packUnits) || 1;
  const matchingPrices = (activeVariant?.prices ?? [])
    .filter((price) => price.packUnits === selectedPack)
    .sort((a, b) => a.minimumUnits - b.minimumUnits);

  useEffect(() => {
    setSelectedVariantId(variant?.id ?? availableVariants[0]?.id ?? "");
    setImageIndex(0);
    setQuantity("1");
  }, [sheet?.id, variant?.id]);
  useEffect(() => {
    setPackUnits(String(activeVariant?.prices?.[0]?.packUnits ?? 1));
  }, [activeVariant?.id]);

  return (
    <Dialog open={Boolean(sheet || activeVariant)} onOpenChange={onOpenChange}>
      {(sheet || activeVariant) && (
        <DialogContent className="max-h-[92vh] max-w-5xl overflow-y-auto" data-testid="wholesale-preview-product-detail">
          <DialogHeader>
            <DialogDescription className="flex flex-wrap items-center gap-2">
              <span className="font-mono">{productCode}</span>
              <Badge variant="outline">{pieceType}</Badge>
              {previewMode && <Badge variant="secondary">Vista previa privada</Badge>}
              {activeVariant?.storage === "draft" && <Badge variant="secondary">Borrador mayorista</Badge>}
            </DialogDescription>
            <DialogTitle className="text-2xl sm:text-3xl">{productName}</DialogTitle>
          </DialogHeader>

          <div className="grid gap-6 md:grid-cols-2">
            <div className="flex min-w-0 flex-col gap-3">
              <div className="flex min-h-[280px] items-center justify-center border bg-muted p-4 sm:min-h-[420px]" data-testid="wholesale-preview-full-image">
                {images[imageIndex] ? (
                  <img src={images[imageIndex]} alt={productName} className="max-h-[60vh] w-full object-contain" />
                ) : (
                  <div className="flex flex-col items-center gap-2 text-muted-foreground">
                    <ImageIcon className="h-10 w-10" />
                    <span>Imagen pendiente</span>
                  </div>
                )}
              </div>
              {images.length > 1 && (
                <div className="flex gap-2 overflow-x-auto pb-1" aria-label="Imágenes del ornamento">
                  {images.map((image, index) => (
                    <button
                      key={`${image}-${index}`}
                      type="button"
                      onClick={() => setImageIndex(index)}
                      aria-label={`Ver imagen ${index + 1}`}
                      aria-pressed={index === imageIndex}
                      className={`h-16 w-16 shrink-0 border bg-background p-1 ${index === imageIndex ? "border-primary" : "border-border"}`}
                    >
                      <img src={image} alt="" className="h-full w-full object-contain" />
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="flex flex-col gap-5">
              {description && (
                <p className="whitespace-pre-line text-sm text-muted-foreground">
                  {description}
                </p>
              )}

              <dl className="grid grid-cols-2 gap-x-4 gap-y-4 border-y py-4 text-sm">
                {material && (
                  <div><dt className="text-xs text-muted-foreground">Material</dt><dd className="mt-1">{material}</dd></div>
                )}
                {finishes && (
                  <div><dt className="text-xs text-muted-foreground">Acabados</dt><dd className="mt-1">{finishes}</dd></div>
                )}
                {dimensions && <div><dt className="text-xs text-muted-foreground">Medidas</dt><dd className="mt-1">{dimensions}</dd></div>}
                {sheet?.weight != null && <div><dt className="text-xs text-muted-foreground">Peso</dt><dd className="mt-1">{sheet.weight} lbs</dd></div>}
                {!sheet && activeVariant?.weightOz ? <div><dt className="text-xs text-muted-foreground">Peso</dt><dd className="mt-1">{(activeVariant.weightOz / 16).toFixed(2)} lbs</dd></div> : null}
                {(sheet?.additionalMeasurements ?? []).map((measurement, index) => (
                  <div key={`${measurement.label}-${index}`}><dt className="text-xs text-muted-foreground">{measurement.label}</dt><dd className="mt-1">{measurement.value}</dd></div>
                ))}
              </dl>

              {availableVariants.length > 1 && (
                <div className="flex flex-col gap-2">
                  <Label htmlFor="preview-variant">Variante</Label>
                  <Select value={activeVariant?.id} onValueChange={setSelectedVariantId}>
                    <SelectTrigger id="preview-variant"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {availableVariants.map((option) => (
                        <SelectItem key={option.id} value={option.id}>
                          {option.nameEs || option.name} · {option.sku}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}

              {activeVariant?.publicDownloadUrl && (
                <a href={activeVariant.publicDownloadUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 text-sm text-primary underline-offset-4 hover:underline">
                  <FileDown className="size-4" /> Ficha técnica
                </a>
              )}

              {activeVariant?.prices?.length ? (
                <div className="flex flex-col gap-3">
                  <Label htmlFor="preview-pack-size">Presentación mayorista</Label>
                  <Select value={packUnits} onValueChange={setPackUnits}>
                    <SelectTrigger id="preview-pack-size" data-testid="select-preview-pack">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {packOptions.map((units) => (
                        <SelectItem key={units} value={String(units)}>
                          {units === 1 ? "Unidad" : `Pack de ${units}`}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <div className="border p-3 text-sm">
                    {matchingPrices.map((price) => (
                      <div key={price.id} className="flex justify-between gap-3">
                        <span>{price.minimumUnits}+ {selectedPack === 1 ? "unidades" : "packs"}</span>
                        <span className="font-mono">{formatCents(price.amount, "es")}</span>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="border p-3">
                  <p className="text-xs text-muted-foreground">Precio mayorista</p>
                  <p className="mt-1 font-medium">Pendiente de definir</p>
                </div>
              )}

              <div className="grid grid-cols-[1fr_auto] items-end gap-3">
                <div className="flex flex-col gap-2">
                  <Label htmlFor="preview-quantity">Cantidad de {selectedPack === 1 ? "unidades" : "packs"}</Label>
                  <Input
                    id="preview-quantity"
                    type="number"
                    inputMode="numeric"
                    min={1}
                    max={10000}
                    value={quantity}
                    onChange={(event) => setQuantity(String(Math.max(1, Math.min(10000, Math.floor(Number(event.target.value) || 1)))))}
                    data-testid="input-preview-quantity"
                  />
                </div>
                <Button
                  disabled={!activeVariant}
                  onClick={() => { if (activeVariant) onAdd(activeVariant, selectedPack, Number(quantity) || 1); }}
                  data-testid="button-preview-add-to-cart"
                >
                  <Plus /> {previewMode ? "Añadir al carrito de prueba" : "Añadir al pedido"}
                </Button>
              </div>
              {previewMode && (
                <p className="text-xs text-muted-foreground">
                  Este carrito es solo una simulación administrativa; no crea pedidos ni procesa pagos.
                </p>
              )}
            </div>
          </div>
        </DialogContent>
      )}
    </Dialog>
  );
}
