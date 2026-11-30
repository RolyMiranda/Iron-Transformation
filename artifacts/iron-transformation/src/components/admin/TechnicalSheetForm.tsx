import { useEffect, useState, useRef } from "react";
import { Button } from "@workspace/iron-transformation-design-system/components/ui/button";
import { Input } from "@workspace/iron-transformation-design-system/components/ui/input";
import { Label } from "@workspace/iron-transformation-design-system/components/ui/label";
import { Textarea } from "@workspace/iron-transformation-design-system/components/ui/textarea";
import {
  useCreateOrnamentTechnicalSheet,
  useUpdateOrnamentTechnicalSheet,
  useAnalyzeOrnamentImage,
  type OrnamentTechnicalSheet,
  type OrnamentTechnicalSheetInput,
  useListProducts,
  useUpsertOrnamentStoreProduct,
  useGetWholesaleVariantForTechnicalSheet,
  useManageWholesale,
  getListProductsQueryKey,
  getListOrnamentTechnicalSheetsQueryKey,
  getGetOrnamentTechnicalSheetQueryKey,
  getGetWholesaleAdminQueryKey,
  getGetWholesaleVariantForTechnicalSheetQueryKey,
  type WholesaleVariant,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@workspace/iron-transformation-design-system/hooks/use-toast";
import { printProductionDrawing } from "@/lib/printProductionDrawing";
import { useUpload } from "@workspace/object-storage-web";
import { Upload, X, Loader2, Sparkles, FileText, Ruler, Cpu, NotebookPen, ArrowLeft, Image as ImageIcon, Plus, Trash2, RefreshCw } from "lucide-react";
import { englishOrnamentName } from "@/lib/ornamentEnglish";

type TechnicalSheetFormState = OrnamentTechnicalSheetInput & { internalCode?: string };
type WholesalePriceDraft = { id: string; amount: string; packUnits: string; minimumUnits: string };
const MAX_SHEET_IMAGES = 3;

const EMPTY: TechnicalSheetFormState = {
  name: "", pieceType: "Ornamento", units: "in", internalCode: "",
  dimensions: {}, additionalMeasurements: [], materials: [], finishes: [], processes: [], hardware: [],
  outlineSvgPath: null,
  imageUrls: [], isActive: true,
};

export default function TechnicalSheetForm({ sheet, onSaved, onCancel }: {
  sheet?: OrnamentTechnicalSheet | null;
  onSaved: () => void;
  onCancel: () => void;
}) {
  const { toast } = useToast();
  const create = useCreateOrnamentTechnicalSheet();
  const update = useUpdateOrnamentTechnicalSheet();
  const analyzeImage = useAnalyzeOrnamentImage();
  const upsertStore = useUpsertOrnamentStoreProduct();
  const manageWholesale = useManageWholesale();
  const queryClient = useQueryClient();
  const [form, setForm] = useState<TechnicalSheetFormState>(EMPTY);
  const { data: products } = useListProducts({ includeInactive: true });
  const wholesaleQuery = useGetWholesaleVariantForTechnicalSheet(sheet?.id ?? 1, {
    query: {
      enabled: Boolean(sheet?.id),
      queryKey: getGetWholesaleVariantForTechnicalSheetQueryKey(sheet?.id ?? 1),
    },
  });

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [aiDraftNotice, setAiDraftNotice] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisImage, setAnalysisImage] = useState<{ imageData: string; mimeType: string } | null>(null);
  const [analysisError, setAnalysisError] = useState("");

  const [storeEnabled, setStoreEnabled] = useState(false);
  const [storeMode, setStoreMode] = useState<"sale" | "upcoming">("sale");
  const [storePrice, setStorePrice] = useState("");
  const [storeInventory, setStoreInventory] = useState("");
  const [storePickupOnly, setStorePickupOnly] = useState(false);
  const [storePublish, setStorePublish] = useState(false);
  const [storeDescEn, setStoreDescEn] = useState("");
  const [storeDescEs, setStoreDescEs] = useState("");
  const [persistedSheetId, setPersistedSheetId] = useState<number | null>(sheet?.id ?? null);
  const [wholesaleIncluded, setWholesaleIncluded] = useState(false);
  const [wholesaleNameEn, setWholesaleNameEn] = useState("");
  const [wholesaleNameEs, setWholesaleNameEs] = useState("");
  const [wholesaleMinutes, setWholesaleMinutes] = useState("");
  const [wholesalePrices, setWholesalePrices] = useState<WholesalePriceDraft[]>([]);
  const wholesaleHydratedId = useRef<number | null>(null);

  useEffect(() => {
    setStoreEnabled(false);
    setStoreMode("sale");
    setStorePrice("");
    setStoreInventory("");
    setStorePickupOnly(false);
    setStorePublish(false);
    setStoreDescEn("");
    setStoreDescEs("");
    setPersistedSheetId(sheet?.id ?? null);
    if (!sheet) { setForm(EMPTY); return; }
    setForm({ ...sheet });
    setAiDraftNotice(false);

    if (sheet.relatedProductId && products) {
      const linkedProduct = products.find(p => p.id === sheet.relatedProductId);
      if (linkedProduct) {
        // A linked product can have been deliberately disabled. Keep that
        // distinction so opening an existing sheet never republishes it.
        setStoreEnabled(linkedProduct.isShopItem);
        setStoreMode(linkedProduct.isUpcoming ? "upcoming" : "sale");
        setStorePrice(linkedProduct.price != null ? String(linkedProduct.price) : "");
        setStoreInventory(linkedProduct.inventoryQuantity != null ? String(linkedProduct.inventoryQuantity) : "");
        setStorePickupOnly(linkedProduct.pickupOnly && !linkedProduct.isUpcoming);
        setStorePublish(linkedProduct.isActive);
        setStoreDescEn(linkedProduct.descriptionEn || "");
        setStoreDescEs(linkedProduct.descriptionEs || "");
      }
    }
  }, [sheet, products]);

  useEffect(() => {
    if (!sheet) {
      wholesaleHydratedId.current = null;
      setWholesaleIncluded(false);
      setWholesaleNameEn("");
      setWholesaleNameEs("");
      setWholesaleMinutes("");
      setWholesalePrices([]);
      return;
    }
    if (!wholesaleQuery.isSuccess || wholesaleHydratedId.current === sheet.id) return;
    const variant = wholesaleQuery.data.variant;
    wholesaleHydratedId.current = sheet.id;
    setWholesaleIncluded(Boolean(variant));
    setWholesaleNameEn(variant?.name ?? "");
    setWholesaleNameEs(variant?.nameEs ?? "");
    setWholesaleMinutes(variant ? String(variant.minutesPerUnit) : "");
    setWholesalePrices((variant?.prices ?? []).map((price) => ({
      id: price.id,
      amount: (price.amount / 100).toFixed(2),
      packUnits: String(price.packUnits),
      minimumUnits: String(price.minimumUnits),
    })));
  }, [sheet, wholesaleQuery.data, wholesaleQuery.isSuccess]);

  const { uploadFile, isUploading } = useUpload({
    basePath: "/api/admin/storage",
    onSuccess: (response: { objectPath: string }) => {
      const url = `/api/storage${response.objectPath}`;
      setForm(prev => ({
        ...prev,
        imageUrls: [...(prev.imageUrls || []), url].slice(0, MAX_SHEET_IMAGES)
      }));
    },
    onError: (err: Error) => {
      toast({ title: "Error al subir imagen", description: err.message, variant: "destructive" });
    }
  });

  const set = <K extends keyof OrnamentTechnicalSheetInput>(key: K, value: OrnamentTechnicalSheetInput[K]) =>
    setForm(current => ({ ...current, [key]: value }));
  const setDimension = (key: "diameter" | "width" | "height" | "depth" | "thickness", value: string) =>
    set("dimensions", { ...(form.dimensions ?? {}), [key]: value ? Number(value) : null });
  const setList = (key: "materials" | "finishes" | "processes" | "hardware", value: string) =>
    set(key, value.split(",").map(item => item.trim()).filter(Boolean));
  const updateWholesalePrice = (index: number, patch: Partial<WholesalePriceDraft>) =>
    setWholesalePrices((current) => current.map((price, i) => i === index ? { ...price, ...patch } : price));

  const addMeasurement = () => {
    set("additionalMeasurements", [...(form.additionalMeasurements || []), { label: "", value: "" }]);
  };
  const updateMeasurement = (index: number, field: "label" | "value", value: string) => {
    const measurements = [...(form.additionalMeasurements || [])];
    measurements[index] = { ...measurements[index], [field]: value };
    set("additionalMeasurements", measurements);
  };
  const removeMeasurement = (index: number) => {
    const measurements = [...(form.additionalMeasurements || [])];
    measurements.splice(index, 1);
    set("additionalMeasurements", measurements);
  };

  const analyzeUploadedImage = async (image: { imageData: string; mimeType: string }) => {
    setAnalysisError("");
    setIsAnalyzing(true);
    let timeoutId: number | undefined;
    try {
      const suggestions = await Promise.race([
        analyzeImage.mutateAsync({ data: image }),
        new Promise<never>((_, reject) => {
          timeoutId = window.setTimeout(
            () => reject(new Error("El análisis tardó demasiado. Intenta nuevamente.")),
            55_000,
          );
        }),
      ]);

      setForm(prev => ({
        ...prev,
        name: prev.name || suggestions.name,
        pieceType: prev.pieceType || suggestions.pieceType,
        technicalDescription: prev.technicalDescription || suggestions.technicalDescription,
        materials: prev.materials?.length ? prev.materials : suggestions.materials,
        finishes: prev.finishes?.length ? prev.finishes : suggestions.finishes,
        processes: prev.processes?.length ? prev.processes : suggestions.processes,
        hardware: prev.hardware?.length ? prev.hardware : suggestions.hardware,
        fabricationNotes: prev.fabricationNotes || suggestions.fabricationNotes,
        installationNotes: prev.installationNotes || suggestions.installationNotes,
        outlineSvgPath: prev.outlineSvgPath || suggestions.outlineSvgPath || null,
      }));
      setAiDraftNotice(true);
      toast({ title: "Análisis IA completado", description: "Se han completado los campos descriptivos. Medidas intactas." });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Error al procesar la imagen.";
      setAnalysisError(message);
      toast({ title: "Análisis IA falló", description: message, variant: "destructive" });
    } finally {
      if (timeoutId !== undefined) window.clearTimeout(timeoutId);
      setIsAnalyzing(false);
    }
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if ((form.imageUrls ?? []).length >= MAX_SHEET_IMAGES) {
      toast({ title: "Cada ficha admite hasta 3 imágenes", variant: "destructive" });
      e.target.value = "";
      return;
    }
    const supportedTypes = ["image/jpeg", "image/png", "image/webp", "image/heic", "image/heif"];
    if (!supportedTypes.includes(file.type)) {
      toast({ title: "Formato no compatible", description: "Usa una imagen JPG, PNG, WebP, HEIC o HEIF.", variant: "destructive" });
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      toast({ title: "Imagen demasiado grande", description: "La imagen debe pesar 8 MB o menos.", variant: "destructive" });
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }

    setAnalysisError("");
    setAnalysisImage(null);
    setAiDraftNotice(false);

    // Start upload to storage
    await uploadFile(file);
    if (fileInputRef.current) fileInputRef.current.value = "";

    // Read as base64 for AI analysis
    const reader = new FileReader();
    reader.onload = async (evt) => {
      const dataUrl = typeof evt.target?.result === "string" ? evt.target.result : "";
      const base64Data = dataUrl.split(",")[1];
      if (!base64Data) {
        const message = "No se pudo leer la imagen. Vuelve a seleccionarla.";
        setAnalysisError(message);
        toast({ title: "No se pudo leer la imagen", description: message, variant: "destructive" });
        return;
      }
      const image = { imageData: base64Data, mimeType: file.type };
      setAnalysisImage(image);
      void analyzeUploadedImage(image);
    };
    reader.onerror = () => {
      const message = "No se pudo leer la imagen. Vuelve a seleccionarla.";
      setAnalysisError(message);
      toast({ title: "No se pudo leer la imagen", description: message, variant: "destructive" });
    };
    reader.readAsDataURL(file);
  };

  const removeImage = (indexToRemove: number) => {
    if (isAnalyzing) return;
    setForm(prev => ({
      ...prev,
      imageUrls: (prev.imageUrls || []).filter((_, i) => i !== indexToRemove)
    }));
    setAnalysisImage(null);
    setAnalysisError("");
  };

  const save = async () => {
    if (!form.name.trim()) { toast({ title: "El nombre es obligatorio", variant: "destructive" }); return; }
    if ((form.imageUrls ?? []).filter(Boolean).length > MAX_SHEET_IMAGES) {
      toast({ title: "Reduce las imágenes a un máximo de 3 antes de guardar", variant: "destructive" });
      return;
    }

    const parsedPrice = Number(storePrice);
    if (storeEnabled && !englishOrnamentName(form.name)) {
      toast({ title: "Escribe el nombre de tienda en inglés", description: "El nombre guardado en la ficha se usa como título del producto.", variant: "destructive" });
      return;
    }
    if (storeEnabled && storeMode === "sale" && (!storePrice.trim() || !Number.isFinite(parsedPrice) || parsedPrice <= 0)) {
      toast({ title: "Indica un precio válido para vender en la tienda", variant: "destructive" });
      return;
    }
    if (storeEnabled && storeMode === "sale" && (form.imageUrls || []).length === 0) {
      toast({ title: "Se requiere al menos una imagen para la tienda", variant: "destructive" });
      return;
    }
    if (wholesaleIncluded && (!storeEnabled || storeMode !== "sale")) {
      toast({ title: "Activa la venta en tienda con precio para preparar también el mayorista", variant: "destructive" });
      return;
    }
    if (wholesaleIncluded && sheet?.id && !wholesaleQuery.isSuccess) {
      toast({ title: "No se pudo comprobar el borrador mayorista", description: "Reintenta la consulta antes de guardar para evitar duplicados.", variant: "destructive" });
      return;
    }
    const existingWholesale = sheet?.id === wholesaleQuery.data?.variant?.technicalSheetId && wholesaleQuery.data
      ? wholesaleQuery.data.variant
      : null;
    const removeWholesaleDraft = Boolean(existingWholesale && !wholesaleIncluded);
    if (removeWholesaleDraft && existingWholesale && !window.confirm(
      "¿Retirar el borrador mayorista vinculado? La ficha técnica y el producto de tienda se conservarán.",
    )) return;
    if (wholesaleIncluded && (!wholesaleNameEn.trim() || wholesaleNameEn.trim().length > 250)) {
      toast({ title: "Indica el nombre comercial en inglés", variant: "destructive" });
      return;
    }
    if (wholesaleIncluded && (!wholesaleNameEs.trim() || wholesaleNameEs.trim().length > 250)) {
      toast({ title: "Indica el nombre mayorista en español", variant: "destructive" });
      return;
    }
    if (wholesaleIncluded && wholesaleMinutes.trim() && (!Number.isInteger(Number(wholesaleMinutes)) || Number(wholesaleMinutes) < 0)) {
      toast({ title: "Los minutos por pieza deben ser un entero no negativo", variant: "destructive" });
      return;
    }
    if (wholesaleIncluded) {
      for (const [index, price] of wholesalePrices.entries()) {
        const empty = !price.amount.trim() && !price.packUnits.trim() && !price.minimumUnits.trim();
        if (empty) continue;
        const amount = Number(price.amount);
        const packUnits = Number(price.packUnits);
        const minimumUnits = Number(price.minimumUnits);
        if (!Number.isFinite(amount) || amount <= 0 || Math.round(amount * 100) !== amount * 100
          || !Number.isInteger(packUnits) || packUnits < 1 || !Number.isInteger(minimumUnits)
          || minimumUnits < 1 || (packUnits > 1 && minimumUnits !== packUnits)) {
          toast({ title: `Revisa el precio mayorista ${index + 1}`, description: "Usa un precio positivo de hasta dos decimales y cantidades enteras válidas.", variant: "destructive" });
          return;
        }
      }
    }

    const effectiveSheetId = sheet?.id ?? persistedSheetId;
    const payloadFields = { ...form, name: form.name.trim(), imageUrls: (form.imageUrls ?? []).filter(Boolean) };
    Reflect.deleteProperty(payloadFields, "internalCode");
    const payload = payloadFields as OrnamentTechnicalSheetInput;

    let stage: "ficha" | "tienda" | "mayorista" = "ficha";
    try {
      let savedSheet = effectiveSheetId
        ? await update.mutateAsync({ id: effectiveSheetId, data: payload })
        : await create.mutateAsync({ data: payload });
      setPersistedSheetId(savedSheet.id);
      setForm({ ...savedSheet });

      let product: Awaited<ReturnType<typeof upsertStore.mutateAsync>>["product"] = null;
      if (storeEnabled || savedSheet.relatedProductId) {
        stage = "tienda";
        const result = await upsertStore.mutateAsync({
          id: savedSheet.id,
          data: {
            enabled: storeEnabled,
            isUpcoming: storeMode === "upcoming",
            ...(storeMode === "sale" ? {
              price: parsedPrice,
              inventoryQuantity: storeInventory ? Number(storeInventory) : null,
              pickupOnly: storePickupOnly,
            } : {}),
            isActive: storePublish,
            descriptionEn: storeDescEn || null,
            descriptionEs: storeDescEs || null,
          },
        });
        savedSheet = result.sheet;
        product = result.product;
      }

      if (wholesaleIncluded) {
        if (!product) throw new Error("Primero guarda el producto de tienda para completar su vínculo mayorista.");
        stage = "mayorista";
        const existing = sheet?.id === savedSheet.id ? wholesaleQuery.data?.variant ?? null : null;
        const linkedSku = existing?.sku || product.sku || (savedSheet.internalCode
          ? `IT-${savedSheet.internalCode}`
          : `IT-ORN-${savedSheet.id}`);
        const dimensions = form.dimensions ?? {};
        const dimensionParts = [
          dimensions.width != null && `Ancho ${dimensions.width} ${form.units}`,
          dimensions.height != null && `alto ${dimensions.height} ${form.units}`,
          dimensions.depth != null && `profundidad ${dimensions.depth} ${form.units}`,
          dimensions.thickness != null && `grosor ${dimensions.thickness} ${form.units}`,
          dimensions.diameter != null && `diámetro ${dimensions.diameter} ${form.units}`,
          ...(form.additionalMeasurements ?? []).filter((item) => item.label.trim() && item.value.trim()).map((item) => `${item.label.trim()}: ${item.value.trim()}`),
        ].filter((part): part is string => typeof part === "string");
        const variant: WholesaleVariant = {
          id: existing?.id ?? "",
          ...(existing?.version != null ? { version: existing.version } : {}),
          storage: "draft",
          brand: existing?.brand || product.brand || "Iron Transformation",
          gtin: existing?.gtin || "",
          mpn: existing?.mpn || "",
          identifierExists: existing?.identifierExists ?? false,
          googleProductCategory: existing?.googleProductCategory || "",
          modelKey: existing?.modelKey || linkedSku,
          sku: linkedSku,
          name: wholesaleNameEn.trim(),
          nameEs: wholesaleNameEs.trim(),
          description: product.descriptionEn || storeDescEn || existing?.description || "",
          descriptionEs: product.descriptionEs || storeDescEs || existing?.descriptionEs || "",
          material: (savedSheet.materials ?? []).join(", "),
          dimensions: dimensionParts.join(" × "),
          weightOz: savedSheet.weight != null ? savedSheet.weight * 16 : existing?.weightOz ?? 0,
          minutesPerUnit: wholesaleMinutes.trim() ? Number(wholesaleMinutes) : existing?.minutesPerUnit ?? 0,
          images: (savedSheet.imageUrls ?? []).filter(Boolean).slice(0, MAX_SHEET_IMAGES),
          active: false,
          technicalSheetId: savedSheet.id,
          publicDownloadUrl: existing?.publicDownloadUrl || "",
          prices: wholesalePrices
            .filter((price) => price.amount.trim() || price.packUnits.trim() || price.minimumUnits.trim())
            .map((price) => ({
              id: price.id,
              amount: Math.round(Number(price.amount) * 100),
              packUnits: Number(price.packUnits),
              minimumUnits: Number(price.minimumUnits),
            })),
        };
        await manageWholesale.mutateAsync({ data: { action: "save_variant", variant } });
      } else if (removeWholesaleDraft && existingWholesale?.id.startsWith("draft_")) {
        stage = "mayorista";
        await manageWholesale.mutateAsync({
          data: {
            action: "delete_variant",
            variant: { ...existingWholesale, version: existingWholesale.version ?? -1 },
          },
        });
      }

      await Promise.all([
        queryClient.invalidateQueries({ queryKey: getListProductsQueryKey() }),
        queryClient.invalidateQueries({ queryKey: getListOrnamentTechnicalSheetsQueryKey() }),
        queryClient.invalidateQueries({ queryKey: getGetOrnamentTechnicalSheetQueryKey(savedSheet.id) }),
        queryClient.invalidateQueries({ queryKey: getGetWholesaleVariantForTechnicalSheetQueryKey(savedSheet.id) }),
        queryClient.invalidateQueries({ queryKey: getGetWholesaleAdminQueryKey() }),
      ]);
      toast({
        title: wholesaleIncluded
          ? "Ficha, tienda y borrador mayorista sincronizados"
          : removeWholesaleDraft
            ? "Borrador mayorista retirado"
          : storeEnabled
            ? "Ficha y producto de tienda sincronizados"
            : savedSheet.relatedProductId
              ? "Producto retirado de la tienda"
              : sheet ? "Ficha actualizada" : "Ficha creada",
        description: wholesaleIncluded ? "El borrador mayorista queda guardado sin publicar ni cobrar." : undefined,
      });
      onSaved();
    } catch (error) {
      const message = error instanceof Error ? error.message : "No se pudo completar el guardado.";
      const savedNotice = stage === "ficha"
        ? "No se pudo guardar la ficha."
        : stage === "tienda"
          ? "La ficha se guardó, pero falló la sincronización con la tienda."
          : "La ficha y la tienda se guardaron, pero falló el borrador mayorista. Puedes guardar de nuevo sin crear otro producto.";
      toast({ title: savedNotice, description: message, variant: "destructive" });
    }
  };

  const pending = create.isPending || update.isPending || upsertStore.isPending || manageWholesale.isPending;

  return (
    <div className="space-y-6 pb-12 max-w-6xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border pb-4">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" onClick={onCancel} className="shrink-0 rounded-full h-8 w-8 hover:bg-secondary">
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div>
            <h2 className="text-2xl font-bold tracking-tight">{sheet ? "Editar Ficha Técnica" : "Nueva Ficha Técnica"}</h2>
            <p className="text-sm text-muted-foreground mt-0.5">
              {sheet ? `Actualizando registro de fabricación: ${sheet.name}` : "Crea un nuevo registro independiente para fabricación."}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {sheet && (
            <Button variant="outline" onClick={() => printProductionDrawing(sheet, "print")} className="hidden sm:flex gap-2">
              <FileText className="h-4 w-4" /> Plano
            </Button>
          )}
          <Button onClick={save} disabled={pending} className="gap-2">
            {pending && <Loader2 className="w-4 h-4 animate-spin" />}
            {pending ? "Guardando..." : "Guardar ficha"}
          </Button>
        </div>
      </div>

      {aiDraftNotice && (
        <div className="bg-primary/10 border border-primary/20 text-primary px-4 py-3 rounded-lg flex items-start gap-3 shadow-sm animate-in fade-in slide-in-from-top-2">
          <Sparkles className="w-5 h-5 mt-0.5 shrink-0" />
          <div>
            <p className="font-bold text-sm">Borrador completado por IA</p>
            <p className="text-sm mt-0.5 opacity-90">La IA ha propuesto valores descriptivos basados en la imagen. <strong>Las medidas físicas y tolerancias no fueron alteradas.</strong> Por favor, revisa antes de guardar.</p>
          </div>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        {/* Main Column */}
        <div className="space-y-8">

          {/* Section 1: Identification */}
          <section className="space-y-4">
            <div className="flex items-center gap-2 border-b border-border pb-2">
              <FileText className="w-4 h-4 text-muted-foreground" />
              <h3 className="font-semibold text-base">Identificación y Trazabilidad</h3>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Nombre del ornamento · English for the store *</Label>
                <Input value={form.name} onChange={e => set("name", e.target.value)} placeholder="Example: Decorative iron scroll" />
                <p className="text-xs text-muted-foreground">La tienda usa este nombre; escríbelo en inglés. El análisis de IA propone el texto y debes revisarlo.</p>
                {form.name.trim() && !englishOrnamentName(form.name) && (
                  <p className="text-xs font-medium text-destructive" role="status">
                    El nombre todavía parece estar en español. Corrígelo al inglés antes de publicar el producto.
                  </p>
                )}
              </div>
              <div className="space-y-1.5">
                <Label>Código Interno</Label>
                <Input readOnly value={form.internalCode || "Se asignará al guardar"} className="font-mono bg-muted/40" />
                <p className="text-[10px] text-muted-foreground">Patrón consecutivo automático: ORN-000001, ORN-000002…</p>
              </div>
              <div className="space-y-1.5"><Label>Tipo de Pieza</Label><Input placeholder="Ej: Florón, Remate, Roseta..." value={form.pieceType ?? ""} onChange={e => set("pieceType", e.target.value)} /></div>
            </div>
          </section>

          {/* Section: Commercial (Store Product) */}
          <section className="space-y-4 bg-primary/5 p-5 rounded-lg border border-primary/20">
            <div className="flex items-center justify-between border-b border-primary/20 pb-2">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-primary" />
                <h3 className="font-semibold text-base text-primary">Venta en Tienda (Comercial)</h3>
              </div>
              <div className="flex items-center gap-2">
                <Label htmlFor="store-enabled" className="text-sm font-medium cursor-pointer">
                   Publicar en tienda / Enable listing
                </Label>
                <input
                  type="checkbox"
                  id="store-enabled"
                  checked={storeEnabled}
                  onChange={e => setStoreEnabled(e.target.checked)}
                  className="w-4 h-4 accent-primary"
                />
              </div>
            </div>

             {storeEnabled ? (
              <div className="space-y-4 pt-2 animate-in fade-in slide-in-from-top-2">
                 <div className="space-y-2">
                   <Label htmlFor="store-mode">Modo de tienda</Label>
                   <select
                     id="store-mode"
                     value={storeMode}
                     onChange={e => {
                       const nextMode = e.target.value as "sale" | "upcoming";
                       setStoreMode(nextMode);
                       if (nextMode === "upcoming") {
                         setStorePrice("");
                         setStoreInventory("");
                         setStorePickupOnly(false);
                       }
                     }}
                     className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                   >
                     <option value="sale">Para la venta / For sale</option>
                     <option value="upcoming">Próximamente / Coming soon</option>
                   </select>
                   {storeMode === "upcoming" && (
                     <p className="text-xs text-muted-foreground">
                       Se mostrará públicamente como Próximamente / Coming soon, sin precio, inventario ni compra.
                     </p>
                   )}
                 </div>
                  {storeMode === "sale" && (
                 <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label>Precio ($) *</Label>
                    <Input type="number" min="0" step="0.01" value={storePrice} onChange={e => setStorePrice(e.target.value)} placeholder="0.00" className="bg-background" />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Inventario Disponible</Label>
                    <Input type="number" min="0" step="1" value={storeInventory} onChange={e => setStoreInventory(e.target.value)} placeholder="En blanco = Ilimitado" className="bg-background" />
                  </div>
                </div>
                 )}

                <div className="grid gap-4 sm:grid-cols-2 pt-2">
                  <div className="flex items-center gap-2">
                     <input type="checkbox" id="store-publish" checked={storePublish} onChange={e => setStorePublish(e.target.checked)} className="w-4 h-4 accent-primary" />
                     <Label htmlFor="store-publish" className="cursor-pointer font-normal">Publicado / Published</Label>
                  </div>
                   {storeMode === "sale" && <div className="flex items-center gap-2">
                    <input type="checkbox" id="store-pickup" checked={storePickupOnly} onChange={e => setStorePickupOnly(e.target.checked)} className="w-4 h-4 accent-primary" />
                    <Label htmlFor="store-pickup" className="cursor-pointer font-normal">Solo retiro en tienda</Label>
                   </div>}
                </div>

                <div className="space-y-3 pt-2">
                  <Label>Descripciones Comerciales (Opcional)</Label>
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    Si dejas estos campos en blanco, se generarán automáticamente usando Inteligencia Artificial a partir de los datos verificados (materiales, nombre, estilo). No se inventarán precios ni inventario.
                  </p>
                  <Textarea placeholder="Descripción en Español (Opcional)" value={storeDescEs} onChange={e => setStoreDescEs(e.target.value)} className="min-h-[60px] bg-background" />
                  <Textarea placeholder="Descripción en Inglés (Opcional)" value={storeDescEn} onChange={e => setStoreDescEn(e.target.value)} className="min-h-[60px] bg-background" />
                </div>

                 <div className="text-xs bg-background/50 border border-primary/20 p-3 rounded text-muted-foreground">
                  <strong>Campos sincronizados automáticamente:</strong> SKU (<code>IT-{form.internalCode || "NUEVO"}</code>), Nombre, Imagen principal, Detalles físicos, Categoría, Marca (Iron Transformation).
                </div>
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">
                Activa esta opción para sincronizar automáticamente esta ficha como un producto de la tienda.
              </p>
            )}
          </section>

          <section className="space-y-4 rounded-lg border border-border bg-card p-5">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-3">
              <div>
                <h3 className="font-semibold text-base">Preparación mayorista</h3>
                <p className="mt-1 text-xs text-muted-foreground">
                  Usa la misma ficha, imágenes y SKU. Los precios por unidad o pack se guardan como borrador.
                </p>
              </div>
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={wholesaleIncluded}
                  onChange={(event) => {
                    const enabled = event.target.checked;
                    setWholesaleIncluded(enabled);
                    if (enabled) {
                      setStoreEnabled(true);
                      setStoreMode("sale");
                    }
                  }}
                  className="h-4 w-4 accent-primary"
                  data-testid="checkbox-ornament-wholesale"
                />
                Preparar también para venta mayorista
              </label>
            </div>

            {sheet?.id && wholesaleQuery.isError && (
              <div className="flex flex-wrap items-center justify-between gap-2 border border-destructive/40 p-3 text-sm text-destructive">
                <span>No se pudo leer el borrador mayorista vinculado. Reintenta la consulta antes de sincronizarlo.</span>
                <Button type="button" size="sm" variant="outline" onClick={() => void wholesaleQuery.refetch()}>Reintentar</Button>
              </div>
            )}

            {wholesaleIncluded && (
              <div className="space-y-4">
                {wholesaleQuery.data?.variant && (
                  <p className="text-xs text-muted-foreground">
                    Borrador vinculado: <span className="font-mono">{wholesaleQuery.data.variant.sku}</span>.
                    Los cobros y la publicación mayorista siguen apagados.
                  </p>
                )}
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="wholesale-name-en">English product name *</Label>
                    <Input
                      id="wholesale-name-en"
                      value={wholesaleNameEn}
                      onChange={(event) => setWholesaleNameEn(event.target.value)}
                      maxLength={250}
                      placeholder="Product name in English"
                      data-testid="input-ornament-wholesale-name-en"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="wholesale-name-es">Nombre en español *</Label>
                    <Input
                      id="wholesale-name-es"
                      value={wholesaleNameEs}
                      onChange={(event) => setWholesaleNameEs(event.target.value)}
                      maxLength={250}
                      placeholder="Nombre comercial en español"
                      data-testid="input-ornament-wholesale-name-es"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="wholesale-minutes">Minutos reales de fabricación por pieza</Label>
                    <Input
                      id="wholesale-minutes"
                      type="number"
                      min="0"
                      step="1"
                      value={wholesaleMinutes}
                      onChange={(event) => setWholesaleMinutes(event.target.value)}
                      placeholder="Pendiente"
                      data-testid="input-ornament-wholesale-minutes"
                    />
                  </div>
                </div>

                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <Label>Precios mayoristas por pieza o pack</Label>
                      <p className="mt-1 text-xs text-muted-foreground">No se copian del precio minorista. Añádelos solo cuando estén confirmados.</p>
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setWholesalePrices((current) => [
                        ...current,
                        { id: "", amount: "", packUnits: "1", minimumUnits: "1" },
                      ])}
                      data-testid="button-add-ornament-wholesale-price"
                    >
                      <Plus className="h-4 w-4" /> Añadir precio
                    </Button>
                  </div>
                  {wholesalePrices.map((price, index) => (
                    <div key={`${price.id || "new"}-${index}`} className="grid grid-cols-2 items-end gap-2 sm:grid-cols-[1fr_1fr_1fr_auto]">
                      <div className="space-y-1">
                        <Label htmlFor={`wholesale-price-${index}`} className="text-xs">Precio USD</Label>
                        <Input
                          id={`wholesale-price-${index}`}
                          type="number"
                          min="0"
                          step="0.01"
                          value={price.amount}
                          onChange={(event) => updateWholesalePrice(index, { amount: event.target.value })}
                          data-testid={`input-ornament-wholesale-price-${index}`}
                        />
                      </div>
                      <div className="space-y-1">
                        <Label htmlFor={`wholesale-pack-${index}`} className="text-xs">Unidades por pack</Label>
                        <Input
                          id={`wholesale-pack-${index}`}
                          type="number"
                          min="1"
                          step="1"
                          value={price.packUnits}
                          onChange={(event) => {
                            const packUnits = event.target.value;
                            updateWholesalePrice(index, {
                              packUnits,
                              ...(Number(packUnits) > 1 ? { minimumUnits: packUnits } : {}),
                            });
                          }}
                          data-testid={`input-ornament-wholesale-pack-${index}`}
                        />
                      </div>
                      <div className="space-y-1">
                        <Label htmlFor={`wholesale-minimum-${index}`} className="text-xs">Mínimo de unidades</Label>
                        <Input
                          id={`wholesale-minimum-${index}`}
                          type="number"
                          min="1"
                          step="1"
                          disabled={Number(price.packUnits) > 1}
                          value={price.minimumUnits}
                          onChange={(event) => updateWholesalePrice(index, { minimumUnits: event.target.value })}
                          data-testid={`input-ornament-wholesale-minimum-${index}`}
                        />
                      </div>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label={`Quitar precio mayorista ${index + 1}`}
                        onClick={() => setWholesalePrices((current) => current.filter((_, i) => i !== index))}
                        data-testid={`button-remove-ornament-wholesale-price-${index}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  ))}
                  {!wholesalePrices.length && (
                    <p className="border border-dashed border-border p-3 text-xs text-muted-foreground">
                      Sin precios mayoristas todavía. El borrador podrá completarse después, pero no estará listo para compra.
                    </p>
                  )}
                </div>

                <div className="border border-primary/20 bg-primary/5 p-3 text-xs text-muted-foreground">
                  Medidas, material, peso e imágenes salen de esta ficha. El SKU y el producto de tienda se comparten; la IA no inventa precios ni minutos.
                  El documento de fabricación no se publica como descarga.
                </div>
              </div>
            )}
          </section>

          {/* Section 2: Physical Measurements */}
          <section className="space-y-4 bg-muted/30 p-5 rounded-lg border border-border/60">
            <div className="flex items-center justify-between border-b border-border/60 pb-2">
              <div className="flex items-center gap-2">
                <Ruler className="w-4 h-4 text-muted-foreground" />
                <h3 className="font-semibold text-base">Medidas Físicas Verificadas</h3>
              </div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground bg-muted border border-border px-2 py-0.5 rounded-sm">No modificado por IA</span>
            </div>
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label>Unidad de Medida</Label>
                <select className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring" value={form.units} onChange={e => set("units", e.target.value as "in" | "cm" | "mm")}>
                  <option value="in">Pulgadas (in)</option><option value="cm">Centímetros (cm)</option><option value="mm">Milímetros (mm)</option>
                </select>
              </div>
              <div className="space-y-1.5"><Label>Peso (lbs)</Label><Input type="number" min="0" step="any" placeholder="0.00" value={form.weight ?? ""} onChange={e => set("weight", e.target.value ? Number(e.target.value) : null)} /></div>
              <div className="space-y-1.5"><Label>Tolerancias</Label><Input placeholder="Ej: ± 1/16 in" value={form.tolerances ?? ""} onChange={e => set("tolerances", e.target.value || null)} /></div>
            </div>

            <div className="space-y-2.5 pt-2">
              <Label className="text-xs text-muted-foreground">Dimensiones Principales</Label>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
                {(["width", "height", "depth", "thickness", "diameter"] as const).map(key => (
                  <div key={key} className="space-y-1.5">
                    <div className="text-[10px] uppercase text-muted-foreground text-center font-medium tracking-wide">
                      {key === 'width' ? 'Ancho' : key === 'height' ? 'Alto' : key === 'depth' ? 'Prof.' : key === 'thickness' ? 'Grosor' : 'Diámetro'}
                    </div>
                    <Input className="text-center bg-background" type="number" min="0" step="any" placeholder="—" value={form.dimensions?.[key] ?? ""} onChange={e => setDimension(key, e.target.value)} />
                  </div>
                ))}
              </div>
            </div>

            {/* Additional Measurements UI */}
            <div className="space-y-3 pt-4 border-t border-border/60">
              <div className="flex items-center justify-between">
                <Label className="text-xs text-muted-foreground">Medidas Adicionales</Label>
                <Button type="button" variant="outline" size="sm" onClick={addMeasurement} className="h-7 text-xs gap-1">
                  <Plus className="h-3.5 w-3.5" /> Agregar
                </Button>
              </div>
              <div className="space-y-2">
                {form.additionalMeasurements?.map((m, i) => (
                  <div key={i} className="flex items-center gap-2">
                    <Input placeholder="Ej: Distancia entre orificios" className="bg-background text-sm flex-1" value={m.label} onChange={e => updateMeasurement(i, "label", e.target.value)} />
                    <Input placeholder="Valor" className="bg-background text-sm w-24" value={m.value} onChange={e => updateMeasurement(i, "value", e.target.value)} />
                    <Button type="button" variant="ghost" size="icon" onClick={() => removeMeasurement(i)} className="h-8 w-8 text-destructive hover:bg-destructive/10 shrink-0">
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                ))}
                {!form.additionalMeasurements?.length && (
                  <p className="text-xs text-muted-foreground/60 italic px-1 py-1">Sin medidas adicionales.</p>
                )}
              </div>
            </div>
          </section>

          {/* Section 3: AI Descriptive */}
          <section className="space-y-4">
            <div className="flex items-center justify-between border-b border-border pb-2">
              <div className="flex items-center gap-2">
                <Cpu className="w-4 h-4 text-muted-foreground" />
                <h3 className="font-semibold text-base">Descripción y Materiales</h3>
              </div>
              {aiDraftNotice && <Sparkles className="w-4 h-4 text-primary" />}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5"><Label>Materiales</Label><Input value={(form.materials ?? []).join(", ")} onChange={e => setList("materials", e.target.value)} placeholder="Ej: Hierro forjado, Acero dulce" /></div>
              <div className="space-y-1.5"><Label>Acabados</Label><Input value={(form.finishes ?? []).join(", ")} onChange={e => setList("finishes", e.target.value)} placeholder="Ej: Imprimación, Negro mate" /></div>
              <div className="space-y-1.5"><Label>Procesos</Label><Input value={(form.processes ?? []).join(", ")} onChange={e => setList("processes", e.target.value)} placeholder="Ej: Forja manual, Soldadura TIG" /></div>
              <div className="space-y-1.5"><Label>Herrajes / Anclajes</Label><Input value={(form.hardware ?? []).join(", ")} onChange={e => setList("hardware", e.target.value)} placeholder="Ej: Placa de montaje 2x2" /></div>
            </div>
            <div className="space-y-1.5 pt-2">
              <Label>Descripción Técnica</Label>
              <Textarea className="min-h-[80px] resize-y" placeholder="Descripción detallada de la pieza y su propósito..." value={form.technicalDescription ?? ""} onChange={e => set("technicalDescription", e.target.value || null)} />
            </div>
          </section>

          {/* Section 4: Notes */}
          <section className="space-y-4">
            <div className="flex items-center gap-2 border-b border-border pb-2">
              <NotebookPen className="w-4 h-4 text-muted-foreground" />
              <h3 className="font-semibold text-base">Notas y Procedimientos</h3>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Notas de Fabricación</Label>
                <Textarea className="min-h-[100px] resize-y" placeholder="Instrucciones específicas para el taller..." value={form.fabricationNotes ?? ""} onChange={e => set("fabricationNotes", e.target.value || null)} />
              </div>
              <div className="space-y-1.5">
                <Label>Notas de Instalación</Label>
                <Textarea className="min-h-[100px] resize-y" placeholder="Requerimientos para montaje en sitio..." value={form.installationNotes ?? ""} onChange={e => set("installationNotes", e.target.value || null)} />
              </div>
            </div>
            <div className="space-y-1.5 pt-2">
              <Label>Notas Internas (Admin)</Label>
              <Textarea className="min-h-[60px] resize-y bg-muted/50" placeholder="Observaciones privadas o de gestión..." value={form.internalNotes ?? ""} onChange={e => set("internalNotes", e.target.value || null)} />
            </div>
          </section>
        </div>

        {/* Sidebar: Image & AI */}
        <div className="space-y-6">
          <div className="bg-card border border-border rounded-lg p-4 shadow-sm space-y-4 sticky top-6">
            <div>
              <h3 className="font-semibold flex items-center gap-2"><ImageIcon className="w-4 h-4" /> Medios de Referencia</h3>
               <p className="text-xs text-muted-foreground mt-1">Sube hasta 3 imágenes; la IA usa cada imagen para completar campos descriptivos.</p>
            </div>

            <div className="space-y-3">
              <input type="file" accept=".jpg,.jpeg,.png,.webp,.heic,.heif,image/jpeg,image/png,image/webp,image/heic,image/heif" className="hidden" ref={fileInputRef} onChange={handleImageUpload} />

              <Button
                type="button"
                variant="outline"
                className="w-full h-28 border-dashed border-2 relative overflow-hidden flex flex-col items-center justify-center gap-2 hover:border-primary hover:bg-primary/5 transition-colors"
                onClick={() => fileInputRef.current?.click()}
                disabled={isUploading || isAnalyzing || (form.imageUrls ?? []).length >= MAX_SHEET_IMAGES}
              >
                {(isUploading || isAnalyzing) ? (
                  <>
                    <Loader2 className="w-6 h-6 animate-spin text-primary" />
                    <span className="text-xs font-medium text-primary">{isAnalyzing ? "Analizando imagen..." : "Subiendo..."}</span>
                  </>
                ) : (
                  <>
                    <Upload className="w-6 h-6 text-muted-foreground" />
                    <span className="text-sm font-medium">{(form.imageUrls ?? []).length >= MAX_SHEET_IMAGES ? "Máximo de imágenes alcanzado" : "Subir imagen"}</span>
                    <span className="text-[10px] text-muted-foreground">JPG, PNG, WebP · {form.imageUrls?.length ?? 0}/{MAX_SHEET_IMAGES} · Máx. 8 MB cada una</span>
                  </>
                )}
              </Button>

              {(form.imageUrls && form.imageUrls.length > 0) && (
                <div className="pt-2 space-y-2">
                  <Label className="text-xs uppercase tracking-wider font-semibold text-muted-foreground">Imágenes adjuntas ({form.imageUrls.length}/{MAX_SHEET_IMAGES})</Label>
                  <div className="grid grid-cols-2 gap-2">
                    {form.imageUrls.map((url, i) => (
                      <div key={i} className="relative group border border-border bg-wholesale-surface rounded-md overflow-hidden aspect-square">
                        <img src={url} alt={`Imagen ${i+1}`} className="w-full h-full object-contain" />
                        <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-start justify-end p-1">
                          <button
                            type="button"
                            onClick={() => removeImage(i)}
                            disabled={isAnalyzing}
                            className="bg-destructive text-destructive-foreground hover:bg-destructive/90 rounded-sm p-1.5 transition-colors shadow-sm"
                            title="Eliminar imagen"
                            aria-label={`Eliminar imagen ${i + 1}`}
                            data-testid={`button-remove-image-${i}`}
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        {i === 0 && (
                          <span className="absolute bottom-1 left-1 bg-black/70 text-white text-[9px] px-1.5 py-0.5 rounded-sm font-medium shadow-sm">
                            Principal
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {analysisError && (
                <div
                  role="alert"
                  aria-live="polite"
                  data-testid="status-image-analysis-error"
                  className="space-y-2 rounded-md border border-destructive/40 bg-destructive/5 p-3"
                >
                  <p className="break-words text-xs text-destructive">{analysisError}</p>
                  {analysisImage && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={isAnalyzing}
                      onClick={() => void analyzeUploadedImage(analysisImage)}
                      data-testid="button-retry-image-analysis"
                      className="w-full"
                    >
                      <RefreshCw className="mr-2 h-3.5 w-3.5" />
                      Reintentar análisis
                    </Button>
                  )}
                </div>
              )}

              <div className="pt-4 border-t border-border/60">
                <Label className="text-xs uppercase tracking-wider font-semibold text-muted-foreground">Imágenes avanzadas</Label>
                <div className="mt-1.5">
                  <Input
                    className="text-xs h-8"
                    placeholder="URLs separadas por comas"
                    value={(form.imageUrls ?? []).join(", ")}
                    onChange={e => {
                      const urls = e.target.value.split(",").map(v => v.trim()).filter(Boolean);
                      if (urls.length > MAX_SHEET_IMAGES) {
                        toast({ title: "Cada ficha admite hasta 3 imágenes", variant: "destructive" });
                        return;
                      }
                      set("imageUrls", urls);
                    }}
                  />
                </div>
              </div>

              {form.outlineSvgPath && (
                <div className="pt-4 border-t border-border/60 space-y-2">
                  <div className="flex items-center justify-between">
                    <Label className="text-xs uppercase tracking-wider font-semibold text-muted-foreground">Contorno aproximado por IA</Label>
                    <Button type="button" variant="ghost" size="sm" onClick={() => set("outlineSvgPath", null)} className="h-6 px-2 text-[10px] text-destructive hover:bg-destructive/10">
                      Quitar contorno
                    </Button>
                  </div>
                  <div className="border border-border bg-muted/30 rounded-md p-4 flex items-center justify-center aspect-square">
                    <svg viewBox="0 0 100 100" className="w-full h-full max-w-[150px] max-h-[150px] overflow-visible">
                      <path d={form.outlineSvgPath} fill="none" stroke="currentColor" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
                    </svg>
                  </div>
                  <p className="text-[10px] leading-relaxed text-muted-foreground text-center">
                    La vista frontal impresa utiliza la fotografía real para conservar la forma del objeto. Este vector es solo una guía superpuesta y no define medidas.
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
