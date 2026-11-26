import { useEffect, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import type { WholesaleSheet, WholesaleVariant } from "@workspace/api-client-react";
import { Alert, AlertDescription } from "@workspace/iron-transformation-design-system/components/ui/alert";
import { Button } from "@workspace/iron-transformation-design-system/components/ui/button";
import { Checkbox } from "@workspace/iron-transformation-design-system/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@workspace/iron-transformation-design-system/components/ui/dialog";
import { Input } from "@workspace/iron-transformation-design-system/components/ui/input";
import { Label } from "@workspace/iron-transformation-design-system/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@workspace/iron-transformation-design-system/components/ui/select";
import { Separator } from "@workspace/iron-transformation-design-system/components/ui/separator";
import { Switch } from "@workspace/iron-transformation-design-system/components/ui/switch";
import { Textarea } from "@workspace/iron-transformation-design-system/components/ui/textarea";

type PriceDraft = { id: string; amount: string; packUnits: string; minimumUnits: string };
type Draft = {
  id: string; modelKey: string; sku: string; name: string; nameEs: string; description: string; descriptionEs: string;
  material: string; dimensions: string; weightOz: string; minutesPerUnit: string; images: string; active: boolean;
  technicalSheetId: string; publicDownloadUrl: string; downloadApproved: boolean; prices: PriceDraft[];
};

const PUBLIC_DOWNLOAD = /^\/(?:images\/|api\/storage\/public-objects\/)[\w./%()-]+$/;

function toDraft(variant: WholesaleVariant | null): Draft {
  return {
    id: variant?.id ?? "",
    modelKey: variant?.modelKey ?? "",
    sku: variant?.sku ?? "",
    name: variant?.name ?? "",
    nameEs: variant?.nameEs ?? "",
    description: variant?.description ?? "",
    descriptionEs: variant?.descriptionEs ?? "",
    material: variant?.material ?? "",
    dimensions: variant?.dimensions ?? "",
    weightOz: variant ? String(variant.weightOz) : "",
    minutesPerUnit: variant ? String(variant.minutesPerUnit) : "",
    images: (variant?.images ?? []).join("\n"),
    active: variant?.active ?? false,
    technicalSheetId: variant?.technicalSheetId != null ? String(variant.technicalSheetId) : "none",
    publicDownloadUrl: variant?.publicDownloadUrl ?? "",
    downloadApproved: !!variant?.publicDownloadUrl,
    prices: (variant?.prices ?? []).map((price) => ({
      id: price.id,
      amount: (price.amount / 100).toFixed(2),
      packUnits: String(price.packUnits),
      minimumUnits: String(price.minimumUnits),
    })),
  };
}

function validate(draft: Draft, others: WholesaleVariant[]): { variant: WholesaleVariant | null; errors: string[] } {
  const errors: string[] = [];
  const weightOz = Number(draft.weightOz);
  const minutesPerUnit = Number(draft.minutesPerUnit);
  if (!draft.modelKey.trim()) errors.push("La clave de modelo es obligatoria.");
  if (!draft.sku.trim()) errors.push("El SKU es obligatorio.");
  if (others.some((other) => other.sku.trim().toLowerCase() === draft.sku.trim().toLowerCase())) errors.push("Ya existe otra variante con ese SKU.");
  if (!draft.name.trim() || !draft.nameEs.trim()) errors.push("Indica el nombre en inglés y en español.");
  if (draft.weightOz.trim() === "" || !Number.isFinite(weightOz) || weightOz < 0) errors.push("Peso en onzas no válido.");
  if (draft.minutesPerUnit.trim() === "" || !Number.isFinite(minutesPerUnit) || minutesPerUnit < 0) errors.push("Minutos por pieza no válidos.");
  if (draft.active && !(minutesPerUnit > 0)) errors.push("Una variante activa necesita minutos reales por pieza.");
  const images = draft.images.split("\n").map((line) => line.trim()).filter(Boolean);
  if (images.length > 8) errors.push("Máximo 8 imágenes.");
  if (images.some((url) => !(url.startsWith("/images/") || url.startsWith("/api/storage/public-objects/") || /^https:\/\/[^@\s]+$/.test(url))))
    errors.push("Cada imagen debe estar en /images/, /api/storage/public-objects/ o ser una URL https pública.");
  if (draft.active && !images.length) errors.push("Una variante activa necesita al menos una imagen (los borradores pueden no tenerla).");
  const url = draft.publicDownloadUrl.trim();
  if (url.includes("..")) errors.push("La ruta del archivo no puede contener '..'.");
  if (url && !PUBLIC_DOWNLOAD.test(url)) errors.push("El archivo público solo puede estar en /images/ o /api/storage/public-objects/.");
  if (url && !draft.downloadApproved) errors.push("Aprueba explícitamente la publicación del archivo técnico.");

  const prices = draft.prices.map((price) => ({
    id: price.id,
    amount: Math.round(Number(price.amount) * 100),
    packUnits: Math.floor(Number(price.packUnits)),
    minimumUnits: Math.floor(Number(price.minimumUnits)),
  }));
  prices.forEach((price, index) => {
    if (!Number.isFinite(price.amount) || price.amount <= 0) errors.push(`Precio ${index + 1}: importe no válido.`);
    if (!(price.packUnits >= 1)) errors.push(`Precio ${index + 1}: unidades por pack no válidas.`);
    if (!(price.minimumUnits >= 1)) errors.push(`Precio ${index + 1}: mínimo de unidades no válido.`);
    if (price.packUnits > 1 && price.minimumUnits !== price.packUnits) errors.push(`Precio ${index + 1}: en un pack el mínimo debe ser igual a sus unidades (sin tramos de pack).`);
  });
  const packSizes = prices.filter((price) => price.packUnits > 1).map((price) => price.packUnits);
  if (new Set(packSizes).size !== packSizes.length) errors.push("Cada tamaño de pack tiene un único precio; los packs no admiten tramos.");
  const unitMins = prices.filter((price) => price.packUnits === 1).map((price) => price.minimumUnits);
  if (new Set(unitMins).size !== unitMins.length) errors.push("Dos tramos de unidades sueltas comparten el mismo mínimo.");
  if (draft.active && !prices.some((p) => p.packUnits === 1 && p.minimumUnits === 1 && p.amount > 0)) errors.push("Una variante activa necesita un precio unitario base (pack 1, mínimo 1).");

  if (draft.active) {
    const models = new Set(others.filter((other) => other.active).map((other) => other.modelKey));
    models.add(draft.modelKey.trim());
    if (models.size > 10) errors.push("Ya hay diez modelos activos. Pausa uno antes de activar otro.");
  }

  if (errors.length) return { variant: null, errors };
  return {
    errors,
    variant: {
      id: draft.id,
      modelKey: draft.modelKey.trim(),
      sku: draft.sku.trim(),
      name: draft.name.trim(),
      nameEs: draft.nameEs.trim(),
      description: draft.description.trim(),
      descriptionEs: draft.descriptionEs.trim(),
      material: draft.material.trim(),
      dimensions: draft.dimensions.trim(),
      weightOz,
      minutesPerUnit,
      images,
      active: draft.active,
      technicalSheetId: draft.technicalSheetId === "none" ? null : Number(draft.technicalSheetId),
      publicDownloadUrl: url,
      prices,
    },
  };
}

export default function VariantDialog({
  open, variant, variants, sheets, saving, serverError, onOpenChange, onSave,
}: {
  open: boolean;
  variant: WholesaleVariant | null;
  variants: WholesaleVariant[];
  sheets: WholesaleSheet[];
  saving: boolean;
  serverError: string | null;
  onOpenChange: (open: boolean) => void;
  onSave: (variant: WholesaleVariant) => void;
}) {
  const [draft, setDraft] = useState<Draft>(() => toDraft(variant));
  const [errors, setErrors] = useState<string[]>([]);

  useEffect(() => {
    if (open) { setDraft(toDraft(variant)); setErrors([]); }
  }, [open, variant]);

  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => setDraft((current) => ({ ...current, [key]: value }));
  const setPrice = (index: number, patch: Partial<PriceDraft>) =>
    setDraft((current) => ({ ...current, prices: current.prices.map((price, i) => (i === index ? { ...price, ...patch } : price)) }));

  const submit = () => {
    const others = variants.filter((other) => other.id !== draft.id || !draft.id);
    const result = validate(draft, draft.id ? others : variants);
    setErrors(result.errors);
    if (result.variant) onSave(result.variant);
  };

  const text = (key: keyof Draft, label: string, props: React.ComponentProps<typeof Input> = {}) => (
    <div className="flex flex-col gap-1">
      <Label htmlFor={`variant-${key}`}>{label}</Label>
      <Input id={`variant-${key}`} value={draft[key] as string} onChange={(e) => set(key, e.target.value as never)} data-testid={`input-variant-${key}`} {...props} />
    </div>
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>{draft.id ? `Editar variante ${variant?.sku ?? ""}` : "Nueva variante"}</DialogTitle>
          <DialogDescription>Las variantes se agrupan por clave de modelo. Solo se publican variantes activas con precio y minutos reales.</DialogDescription>
        </DialogHeader>

        <div className="grid gap-4 sm:grid-cols-3">
          {text("modelKey", "Clave de modelo")}
          {text("sku", "SKU")}
          <div className="flex items-end gap-2 pb-2">
            <Switch id="variant-active" checked={draft.active} onCheckedChange={(value) => set("active", value)} data-testid="switch-variant-active" />
            <Label htmlFor="variant-active">{draft.active ? "Activa (publicada)" : "Pausada / borrador"}</Label>
          </div>
          {text("name", "Nombre (EN)")}
          {text("nameEs", "Nombre (ES)")}
          {text("material", "Material")}
          <div className="flex flex-col gap-1 sm:col-span-3 sm:grid sm:grid-cols-2 sm:gap-4">
            <div className="flex flex-col gap-1">
              <Label htmlFor="variant-description">Descripción (EN)</Label>
              <Textarea id="variant-description" rows={3} value={draft.description} onChange={(e) => set("description", e.target.value)} data-testid="input-variant-description" />
            </div>
            <div className="flex flex-col gap-1">
              <Label htmlFor="variant-descriptionEs">Descripción (ES)</Label>
              <Textarea id="variant-descriptionEs" rows={3} value={draft.descriptionEs} onChange={(e) => set("descriptionEs", e.target.value)} data-testid="input-variant-descriptionEs" />
            </div>
          </div>
          {text("dimensions", "Dimensiones")}
          {text("weightOz", "Peso (oz)", { type: "number", min: 0, step: "0.1", inputMode: "decimal" })}
          {text("minutesPerUnit", "Minutos por pieza", { type: "number", min: 0, step: "1", inputMode: "numeric" })}
          <div className="flex flex-col gap-1 sm:col-span-3">
            <Label htmlFor="variant-images">Imágenes (una URL por línea)</Label>
            <Textarea id="variant-images" rows={3} className="font-mono text-xs" value={draft.images} onChange={(e) => set("images", e.target.value)} placeholder="/api/storage/public-objects/…" data-testid="input-variant-images" />
          </div>
          <div className="flex flex-col gap-1">
            <Label>Ficha técnica vinculada</Label>
            <Select value={draft.technicalSheetId} onValueChange={(value) => set("technicalSheetId", value)}>
              <SelectTrigger data-testid="select-variant-sheet"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="none">Sin ficha</SelectItem>
                {sheets.map((sheet) => <SelectItem key={sheet.id} value={String(sheet.id)}>{sheet.code} · {sheet.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="flex flex-col gap-1 sm:col-span-2">
            <Label htmlFor="variant-download">Archivo técnico público (opcional)</Label>
            <Input id="variant-download" className="font-mono text-xs" value={draft.publicDownloadUrl}
              onChange={(e) => setDraft((current) => ({ ...current, publicDownloadUrl: e.target.value, downloadApproved: false }))}
              placeholder="/images/… o /api/storage/public-objects/…" data-testid="input-variant-download" />
            <label className="flex items-center gap-2 text-xs" htmlFor="variant-download-approved">
              <Checkbox id="variant-download-approved" checked={draft.downloadApproved} disabled={!draft.publicDownloadUrl.trim()}
                onCheckedChange={(value) => set("downloadApproved", value === true)} data-testid="checkbox-download-approved" />
              Apruebo publicar este archivo. No contiene planos privados ni datos de clientes.
            </label>
          </div>
        </div>

        <Separator />

        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold">Precios</h3>
              <p className="text-xs text-muted-foreground">Unidades sueltas (pack = 1) admiten tramos por mínimo de unidades físicas. Los packs tienen un único precio y nunca acumulan descuentos.</p>
            </div>
            <Button variant="outline" size="sm" onClick={() => set("prices", [...draft.prices, { id: "", amount: "", packUnits: "1", minimumUnits: "1" }])} data-testid="button-add-price">
              <Plus /> Precio
            </Button>
          </div>
          {draft.prices.length === 0 && <p className="text-xs text-muted-foreground">Sin precios. La variante no se puede comprar.</p>}
          {draft.prices.map((price, index) => (
            <div key={`${price.id || "new"}-${index}`} className="grid grid-cols-2 items-end gap-2 sm:grid-cols-4" data-testid={`row-price-${index}`}>
              <div className="flex flex-col gap-1">
                <Label className="text-xs">Precio por pack (USD)</Label>
                <Input type="number" min={0} step="0.01" inputMode="decimal" value={price.amount} onChange={(e) => setPrice(index, { amount: e.target.value })} data-testid={`input-price-amount-${index}`} />
              </div>
              <div className="flex flex-col gap-1">
                <Label className="text-xs">Unidades por pack</Label>
                <Input type="number" min={1} step="1" value={price.packUnits} onChange={(e) => setPrice(index, Number(e.target.value) > 1 ? { packUnits: e.target.value, minimumUnits: e.target.value } : { packUnits: e.target.value })} data-testid={`input-price-pack-${index}`} />
              </div>
              <div className="flex flex-col gap-1">
                <Label className="text-xs">Mínimo de unidades</Label>
                <Input type="number" min={1} step="1" value={price.minimumUnits} disabled={Number(price.packUnits) > 1} onChange={(e) => setPrice(index, { minimumUnits: e.target.value })} data-testid={`input-price-min-${index}`} />
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="truncate font-mono text-xs text-muted-foreground">{price.id || "nuevo"}</span>
                <Button variant="ghost" size="icon" aria-label="Quitar precio" onClick={() => set("prices", draft.prices.filter((_, i) => i !== index))} data-testid={`button-remove-price-${index}`}>
                  <Trash2 />
                </Button>
              </div>
            </div>
          ))}
        </div>

        {(errors.length > 0 || serverError) && (
          <Alert variant="destructive" data-testid="alert-variant-errors">
            <AlertDescription>
              <ul className="list-disc pl-4">
                {errors.map((error) => <li key={error}>{error}</li>)}
                {serverError && <li>{serverError}</li>}
              </ul>
            </AlertDescription>
          </Alert>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
          <Button onClick={submit} disabled={saving} data-testid="button-save-variant">{saving ? "Guardando…" : "Guardar variante"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
