import { useEffect, useState, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  useCreateOrnamentTechnicalSheet,
  useUpdateOrnamentTechnicalSheet,
  useAnalyzeOrnamentImage,
  type OrnamentTechnicalSheet,
  type OrnamentTechnicalSheetInput,
  useListProducts,
} from "@workspace/api-client-react";
import { useToast } from "@/hooks/use-toast";
import { printProductionDrawing } from "@/lib/printProductionDrawing";
import { useUpload } from "@workspace/object-storage-web";
import { Upload, X, Loader2, Sparkles } from "lucide-react";

const EMPTY: OrnamentTechnicalSheetInput = {
  name: "", pieceType: "Ornamento", units: "in", internalCode: "",
  dimensions: {}, additionalMeasurements: [], materials: [], finishes: [], processes: [], hardware: [],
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
  const [form, setForm] = useState<OrnamentTechnicalSheetInput>(EMPTY);
  const { data: products } = useListProducts({ includeInactive: true });

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [aiDraftNotice, setAiDraftNotice] = useState(false);

  useEffect(() => {
    if (!sheet) { setForm(EMPTY); return; }
    setForm({ ...sheet });
    setAiDraftNotice(false);
  }, [sheet]);

  const { uploadFile, isUploading } = useUpload({
    basePath: "/api/storage",
    onSuccess: (response: { objectPath: string }) => {
      const url = `/api/storage${response.objectPath}`;
      setForm(prev => ({
        ...prev,
        imageUrls: [...(prev.imageUrls || []), url]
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

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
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

    // Start upload to storage
    await uploadFile(file);
    if (fileInputRef.current) fileInputRef.current.value = "";

    // Read as base64 for AI analysis
    const reader = new FileReader();
    reader.onload = async (evt) => {
      const dataUrl = evt.target?.result as string;
      if (!dataUrl) return;
      const base64Data = dataUrl.split(",")[1];

      try {
        const suggestions = await analyzeImage.mutateAsync({
          data: {
            imageData: base64Data,
            mimeType: file.type
          }
        });

        setForm(prev => ({
          ...prev,
          name: prev.name || suggestions.name,
          internalCode: prev.internalCode || suggestions.internalCode,
          pieceType: prev.pieceType || suggestions.pieceType,
          technicalDescription: prev.technicalDescription || suggestions.technicalDescription,
          materials: prev.materials?.length ? prev.materials : suggestions.materials,
          finishes: prev.finishes?.length ? prev.finishes : suggestions.finishes,
          processes: prev.processes?.length ? prev.processes : suggestions.processes,
          hardware: prev.hardware?.length ? prev.hardware : suggestions.hardware,
          fabricationNotes: prev.fabricationNotes || suggestions.fabricationNotes,
          installationNotes: prev.installationNotes || suggestions.installationNotes,
        }));
        setAiDraftNotice(true);
        toast({ title: "Análisis IA completado", description: "Se han completado los campos. Por favor, revisa y ajusta los valores." });
      } catch (err: any) {
        toast({ title: "Análisis IA falló", description: err.message || "Error al procesar la imagen", variant: "destructive" });
      }
    };
    reader.readAsDataURL(file);
  };

  const removeImage = (indexToRemove: number) => {
    setForm(prev => ({
      ...prev,
      imageUrls: (prev.imageUrls || []).filter((_, i) => i !== indexToRemove)
    }));
  };

  const save = () => {
    if (!form.name.trim()) { toast({ title: "El nombre es obligatorio", variant: "destructive" }); return; }
    const payload = { ...form, name: form.name.trim(), imageUrls: (form.imageUrls ?? []).filter(Boolean) };
    if (!payload.internalCode) delete payload.internalCode; // Let API generate it if empty

    const options = {
      onSuccess: () => { toast({ title: sheet ? "Ficha actualizada" : "Ficha creada" }); onSaved(); },
      onError: (error: Error) => toast({ title: "No se pudo guardar", description: error.message, variant: "destructive" }),
    };
    if (sheet) update.mutate({ id: sheet.id, data: payload }, options);
    else create.mutate({ data: payload }, options);
  };

  const pending = create.isPending || update.isPending;
  const isAnalyzing = analyzeImage.isPending;

  return (
    <div className="space-y-6 border border-border bg-card p-5 relative">
      {aiDraftNotice && (
        <div className="bg-primary/10 border border-primary/20 text-primary px-4 py-3 rounded-md flex items-start gap-3">
          <Sparkles className="w-5 h-5 mt-0.5 shrink-0" />
          <div>
            <p className="font-bold text-sm">Borrador generado por IA</p>
            <p className="text-xs mt-1">La IA ha propuesto valores para la ficha basados en la imagen. Por favor, edita lo necesario antes de guardar. Las medidas manuales no han sido alteradas.</p>
          </div>
        </div>
      )}

      <div>
        <h2 className="text-xl font-display font-bold uppercase">{sheet ? "Editar ficha técnica" : "Nueva ficha técnica"}</h2>
        <p className="mt-1 text-xs text-muted-foreground">Registro independiente para fabricación e instalación de ornamentos.</p>
      </div>

      <div className="grid gap-6 md:grid-cols-[1fr_250px]">
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2"><Label>Nombre *</Label><Input value={form.name} onChange={e => set("name", e.target.value)} /></div>
            <div className="space-y-2"><Label>Código interno</Label><Input placeholder="Generado automáticamente si está vacío" value={form.internalCode ?? ""} onChange={e => set("internalCode", e.target.value)} /></div>
            <div className="space-y-2"><Label>Tipo de pieza</Label><Input value={form.pieceType ?? ""} onChange={e => set("pieceType", e.target.value)} /></div>
            <div className="space-y-2"><Label>Unidades</Label><select className="h-10 w-full border border-border bg-background px-3 text-sm" value={form.units} onChange={e => set("units", e.target.value as "in" | "cm" | "mm")}><option value="in">Pulgadas (in)</option><option value="cm">Centímetros (cm)</option><option value="mm">Milímetros (mm)</option></select></div>
            <div className="space-y-2"><Label>Peso</Label><Input type="number" min="0" step="any" value={form.weight ?? ""} onChange={e => set("weight", e.target.value ? Number(e.target.value) : null)} /></div>
            <div className="space-y-2"><Label>Producto vinculado (opcional)</Label><select className="h-10 w-full border border-border bg-background px-3 text-sm" value={form.relatedProductId ?? ""} onChange={e => set("relatedProductId", e.target.value ? Number(e.target.value) : null)}><option value="">Sin producto comercial</option>{products?.map(product => <option key={product.id} value={product.id}>{product.name}</option>)}</select></div>
          </div>
          <div><Label>Dimensiones manuales</Label><p className="text-xs text-muted-foreground mb-3">La IA no infiere medidas exactas. Deben ser tomadas físicamente.</p><div className="grid grid-cols-2 gap-3 sm:grid-cols-5">{(["diameter", "width", "height", "depth", "thickness"] as const).map(key => <Input key={key} type="number" min="0" step="any" placeholder={key} value={form.dimensions?.[key] ?? ""} onChange={e => setDimension(key, e.target.value)} />)}</div></div>

          <div className="grid gap-4 sm:grid-cols-2">{([
            ["materials", "Materiales"], ["finishes", "Acabados"], ["processes", "Procesos"], ["hardware", "Herrajes"],
          ] as const).map(([key, label]) => <div className="space-y-2" key={key}><Label>{label}</Label><Input value={(form[key] ?? []).join(", ")} onChange={e => setList(key, e.target.value)} placeholder="Separa cada elemento con comas" /></div>)}</div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2"><Label>Tolerancias</Label><Input value={form.tolerances ?? ""} onChange={e => set("tolerances", e.target.value || null)} /></div>
            <div className="space-y-2">
              <Label>URLs de imágenes adicionales (avanzado)</Label>
              <Input placeholder="Ingreso manual opcional" value={(form.imageUrls ?? []).join(", ")} onChange={e => set("imageUrls", e.target.value.split(",").map(v => v.trim()).filter(Boolean))} />
            </div>
          </div>

          {([
            ["technicalDescription", "Descripción técnica"], ["fabricationNotes", "Notas de fabricación"], ["installationNotes", "Notas de instalación"], ["internalNotes", "Notas internas"],
          ] as const).map(([key, label]) => <div className="space-y-2" key={key}><Label>{label}</Label><Textarea className="min-h-[80px]" value={form[key] ?? ""} onChange={e => set(key, e.target.value || null)} /></div>)}
        </div>

        {/* Sidebar Image Upload */}
        <div className="space-y-4 border-l border-border pl-6">
          <div className="space-y-2">
            <Label>Imagen principal</Label>
            <p className="text-[10px] text-muted-foreground leading-tight">Sube una foto clara de la pieza para obtener un análisis por IA de sus propiedades.</p>
            <input type="file" accept=".jpg,.jpeg,.png,.webp,.heic,.heif,image/jpeg,image/png,image/webp,image/heic,image/heif" className="hidden" ref={fileInputRef} onChange={handleImageUpload} />
            <Button
              type="button"
              variant="outline"
              className="w-full h-24 border-dashed relative overflow-hidden flex flex-col items-center justify-center gap-2"
              onClick={() => fileInputRef.current?.click()}
              disabled={isUploading || isAnalyzing}
            >
              {(isUploading || isAnalyzing) ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
                  <span className="text-xs text-muted-foreground">{isAnalyzing ? "Analizando IA..." : "Subiendo..."}</span>
                </>
              ) : (
                <>
                  <Upload className="w-5 h-5 text-muted-foreground" />
                  <span className="text-xs text-muted-foreground">Subir imagen</span>
                </>
              )}
            </Button>
          </div>

          {(form.imageUrls && form.imageUrls.length > 0) && (
            <div className="space-y-2">
              <Label className="text-xs">Imágenes adjuntas</Label>
              <div className="grid grid-cols-2 gap-2">
                {form.imageUrls.map((url, i) => (
                  <div key={i} className="relative group border border-border bg-muted/50 rounded-sm overflow-hidden aspect-square">
                    <img src={url} alt={`Imagen ${i+1}`} className="w-full h-full object-cover" />
                    <button
                      type="button"
                      onClick={() => removeImage(i)}
                      className="absolute top-1 right-1 bg-black/60 text-white rounded-full p-1 opacity-0 group-hover:opacity-100 transition-opacity"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="flex justify-end gap-3 border-t border-border pt-4 mt-8">
        <Button variant="outline" onClick={onCancel}>Cancelar</Button>
        {sheet && (
          <>
            <Button variant="outline" onClick={() => printProductionDrawing(sheet, "print")}>Imprimir plano</Button>
            <Button variant="secondary" onClick={() => printProductionDrawing(sheet, "pdf")}>Exportar PDF</Button>
          </>
        )}
        <Button onClick={save} disabled={pending}>{pending ? "Guardando..." : "Guardar ficha"}</Button>
      </div>
    </div>
  );
}
