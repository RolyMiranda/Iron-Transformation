import { useEffect, useMemo, useState } from "react";
import { FileDown, Image as ImageIcon, Plus } from "lucide-react";
import type { OrnamentTechnicalSheet, WholesaleVariant } from "@workspace/api-client-react";
import { Badge } from "@workspace/iron-transformation-design-system/components/ui/badge";
import { Button } from "@workspace/iron-transformation-design-system/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@workspace/iron-transformation-design-system/components/ui/dialog";
import { Input } from "@workspace/iron-transformation-design-system/components/ui/input";
import { Label } from "@workspace/iron-transformation-design-system/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@workspace/iron-transformation-design-system/components/ui/select";
import { formatCents, type WholesaleLanguage } from "@/lib/wholesale";
import { translateOrnamentDetail } from "@/lib/ornamentEnglish";

const DIMENSION_LABELS: Record<WholesaleLanguage, Record<string, string>> = {
  en: {
    width: "Width",
    height: "Height",
    depth: "Depth",
    diameter: "Diameter",
    thickness: "Thickness",
  },
  es: {
  width: "Ancho",
  height: "Alto",
  depth: "Profundidad",
  diameter: "Diámetro",
  thickness: "Grosor",
  },
};

export default function WholesalePreviewProductDialog({
  sheet,
  variant,
  variants = [],
  previewMode = false,
  language = "en",
  onOpenChange,
  onAdd,
}: {
  sheet: OrnamentTechnicalSheet | null;
  variant?: WholesaleVariant | null;
  variants?: WholesaleVariant[];
  previewMode?: boolean;
  language?: WholesaleLanguage;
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
    return (activeVariant?.images?.length ? activeVariant.images : sheetImages).slice(0, 3);
  }, [sheet?.imageUrls, activeVariant?.images]);
  const productName = previewMode
    ? activeVariant?.name || "English product name pending"
    : language === "es"
      ? activeVariant?.nameEs || activeVariant?.name || sheet?.name || ""
      : activeVariant?.name || activeVariant?.nameEs || sheet?.name || "";
  const productCode = activeVariant?.sku ?? sheet?.internalCode ?? "";
  const pieceType = previewMode ? "Iron ornament" : sheet?.pieceType ?? (language === "en" ? "Iron ornament" : "Ornamento");
  const material = sheet
    ? sheet.materials.map((value) => previewMode ? translateOrnamentDetail(value) : value).join(", ")
    : previewMode ? translateOrnamentDetail(activeVariant?.material ?? "") : activeVariant?.material ?? "";
  const finishes = (sheet?.finishes ?? [])
    .map((value) => previewMode ? translateOrnamentDetail(value) : value)
    .join(", ");
  const dimensions = sheet
    ? Object.entries(sheet.dimensions ?? {})
      .filter(([, value]) => typeof value === "number" && value > 0)
      .map(([key, value]) => `${DIMENSION_LABELS[language][key] ?? key}: ${value} ${sheet.units}`)
      .join(" · ")
    : activeVariant?.dimensions ?? "";
  const description = previewMode
    ? activeVariant?.description || "English product description not added yet."
    : language === "es"
      ? activeVariant?.descriptionEs || activeVariant?.description || sheet?.technicalDescription || ""
      : activeVariant?.description || activeVariant?.descriptionEs || sheet?.technicalDescription || "";
  const tr = (en: string, es: string) => language === "es" ? es : en;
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
        <DialogContent className="max-h-[92vh] max-w-5xl overflow-y-auto bg-wholesale-surface text-wholesale-foreground" data-testid="wholesale-preview-product-detail">
          <DialogHeader>
            <DialogDescription className="flex flex-wrap items-center gap-2">
              <span className="font-mono">{productCode}</span>
              <Badge variant="outline">{pieceType}</Badge>
              {previewMode && <Badge variant="secondary">Private preview</Badge>}
              {activeVariant?.storage === "draft" && <Badge variant="secondary">{tr("Wholesale draft", "Borrador mayorista")}</Badge>}
            </DialogDescription>
            <DialogTitle className="text-2xl sm:text-3xl">{productName}</DialogTitle>
          </DialogHeader>

          <div className="grid gap-6 md:grid-cols-2">
            <div className="flex min-w-0 flex-col gap-3">
              <div className="flex min-h-[280px] items-center justify-center border bg-wholesale-surface p-4 sm:min-h-[420px]" data-testid="wholesale-preview-full-image">
                {images[imageIndex] ? (
                  <img src={images[imageIndex]} alt={productName} className="max-h-[60vh] w-full object-contain" />
                ) : (
                  <div className="flex flex-col items-center gap-2 text-muted-foreground">
                    <ImageIcon className="h-10 w-10" />
                    <span>{tr("Image not added yet", "Imagen pendiente")}</span>
                  </div>
                )}
              </div>
              {images.length > 1 && (
                <div className="flex gap-2 overflow-x-auto pb-1" aria-label={tr("Ornament images", "Imágenes del ornamento")}>
                  {images.map((image, index) => (
                    <button
                      key={`${image}-${index}`}
                      type="button"
                      onClick={() => setImageIndex(index)}
                      aria-label={tr(`View image ${index + 1}`, `Ver imagen ${index + 1}`)}
                      aria-pressed={index === imageIndex}
                      className={`h-16 w-16 shrink-0 border bg-wholesale-surface p-1 ${index === imageIndex ? "border-primary" : "border-border"}`}
                    >
                      <img src={image} alt="" className="h-full w-full object-contain" />
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="flex flex-col gap-5">
              <p className="whitespace-pre-line text-sm text-muted-foreground">{description}</p>

              <dl className="grid grid-cols-2 gap-x-4 gap-y-4 border-y py-4 text-sm">
                {material && (
                  <div><dt className="text-xs text-muted-foreground">{tr("Material", "Material")}</dt><dd className="mt-1">{material}</dd></div>
                )}
                {finishes && (
                  <div><dt className="text-xs text-muted-foreground">{tr("Finishes", "Acabados")}</dt><dd className="mt-1">{finishes}</dd></div>
                )}
                {dimensions && <div><dt className="text-xs text-muted-foreground">{tr("Dimensions", "Medidas")}</dt><dd className="mt-1">{dimensions}</dd></div>}
                {sheet?.weight != null && <div><dt className="text-xs text-muted-foreground">{tr("Weight", "Peso")}</dt><dd className="mt-1">{sheet.weight} lbs</dd></div>}
                {!sheet && activeVariant?.weightOz ? <div><dt className="text-xs text-muted-foreground">{tr("Weight", "Peso")}</dt><dd className="mt-1">{(activeVariant.weightOz / 16).toFixed(2)} lbs</dd></div> : null}
                {(sheet?.additionalMeasurements ?? []).map((measurement, index) => (
                  <div key={`${measurement.label}-${index}`}>
                    <dt className="text-xs text-muted-foreground">{previewMode ? translateOrnamentDetail(measurement.label) : measurement.label}</dt>
                    <dd className="mt-1">{previewMode ? translateOrnamentDetail(measurement.value) : measurement.value}</dd>
                  </div>
                ))}
              </dl>

              {availableVariants.length > 1 && (
                <div className="flex flex-col gap-2">
                  <Label htmlFor="preview-variant">{tr("Variant", "Variante")}</Label>
                  <Select value={activeVariant?.id} onValueChange={setSelectedVariantId}>
                    <SelectTrigger id="preview-variant"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {availableVariants.map((option) => (
                        <SelectItem key={option.id} value={option.id}>
                          {(language === "es" ? option.nameEs || option.name : option.name || option.nameEs)} · {option.sku}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}

              {activeVariant?.publicDownloadUrl && (
                <a href={activeVariant.publicDownloadUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 text-sm text-primary underline-offset-4 hover:underline">
                  <FileDown className="size-4" /> {tr("Technical sheet", "Ficha técnica")}
                </a>
              )}

              {activeVariant?.prices?.length ? (
                <div className="flex flex-col gap-3">
                  <Label htmlFor="preview-pack-size">{tr("Wholesale pack", "Presentación mayorista")}</Label>
                  <Select value={packUnits} onValueChange={setPackUnits}>
                    <SelectTrigger id="preview-pack-size" data-testid="select-preview-pack">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {packOptions.map((units) => (
                        <SelectItem key={units} value={String(units)}>
                          {units === 1 ? tr("Unit", "Unidad") : tr(`Pack of ${units}`, `Pack de ${units}`)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <div className="border p-3 text-sm">
                    {matchingPrices.map((price) => (
                      <div key={price.id} className="flex justify-between gap-3">
                        <span>{price.minimumUnits}+ {selectedPack === 1 ? tr("units", "unidades") : tr("packs", "packs")}</span>
                        <span className="font-mono">{formatCents(price.amount, language)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="border p-3">
                  <p className="text-xs text-muted-foreground">{tr("Wholesale price", "Precio mayorista")}</p>
                  <p className="mt-1 font-medium">{tr("To be set", "Pendiente de definir")}</p>
                </div>
              )}

              <div className="grid grid-cols-[1fr_auto] items-end gap-3">
                <div className="flex flex-col gap-2">
                  <Label htmlFor="preview-quantity">{tr("Quantity", "Cantidad")} {selectedPack === 1 ? tr("in units", "de unidades") : tr("in packs", "de packs")}</Label>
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
                  <Plus /> {previewMode ? "Add to test cart" : tr("Add to order", "Añadir al pedido")}
                </Button>
              </div>
              {previewMode && (
                <p className="text-xs text-muted-foreground">
                  This is an admin-only cart simulation. It does not create orders or process payments.
                </p>
              )}
            </div>
          </div>
        </DialogContent>
      )}
    </Dialog>
  );
}
