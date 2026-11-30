import { useEffect, useRef, useState, type ReactNode } from "react";
import { Bot, Edit, ImagePlus, Loader2, Plus, RotateCcw, Save, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { useToast } from "@/hooks/use-toast";
import { ImageUploadButton } from "@/components/admin/ImageUploadButton";

const BASE = import.meta.env.BASE_URL?.replace(/\/$/, "") || "";
type Gate = {
  id: number;
  code: string;
  name: string;
  slug?: string | null;
  nameEn?: string | null;
  nameEs?: string | null;
  descriptionEn?: string | null;
  descriptionEs?: string | null;
  detailsEn?: string | null;
  detailsEs?: string | null;
  material?: string | null;
  imageUrl: string;
  detailImageUrls: string[];
  developmentImageUrls: string[];
  isActive: boolean;
  isFeatured: boolean;
  sortOrder: number;
};
type GateForm = Omit<Gate, "id">;
type Catalog = { gates: Gate[] };
type Analysis = {
  detailsEn: string;
  detailsEs: string;
  material: string | null;
  dimensions: string[];
  features: string[];
  hardware: string[];
};
type DesignAnalysis = {
  nameEn: string;
  nameEs: string;
  descriptionEn: string;
  descriptionEs: string;
  detailsEn: string;
  detailsEs: string;
  material: string | null;
  dimensions: string[];
  features: string[];
  hardware: string[];
};
const EMPTY_GATE: GateForm = {
  code: "",
  name: "",
  nameEn: "",
  nameEs: "",
  descriptionEn: "",
  descriptionEs: "",
  detailsEn: "",
  detailsEs: "",
  material: "Steel",
  imageUrl: "",
  detailImageUrls: [],
  developmentImageUrls: [],
  isActive: true,
  isFeatured: false,
  sortOrder: 0,
};

async function api(path: string, init?: RequestInit) {
  const response = await fetch(`${BASE}${path}`, {
    credentials: "include",
    headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
    ...init,
  });
  if (!response.ok) throw new Error((await response.json().catch(() => null))?.error ?? `Error ${response.status}`);
  return response.status === 204 ? null : response.json();
}

async function readDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("No se pudo leer la imagen."));
    reader.onload = () => {
      const value = String(reader.result);
      resolve(value.includes(",") ? value.slice(value.indexOf(",") + 1) : value);
    };
    reader.readAsDataURL(blob);
  });
}

async function compressForAnalysis(file: File): Promise<{ imageData: string; mimeType: string }> {
  try {
    const bitmap = await createImageBitmap(file);
    const maxSide = 1600;
    const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Canvas unavailable");
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.82));
    if (!blob) throw new Error("Image compression failed");
    return { imageData: await readDataUrl(blob), mimeType: "image/jpeg" };
  } catch {
    return { imageData: await readDataUrl(file), mimeType: file.type };
  }
}

export default function AdminGateCatalog() {
  const { toast } = useToast();
  const [catalog, setCatalog] = useState<Catalog | null>(null);
  const [form, setForm] = useState<GateForm | null>(null);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [analysisById, setAnalysisById] = useState<Record<number, Analysis>>({});
  const [analysisWorkingId, setAnalysisWorkingId] = useState<number | null>(null);
  const [designAnalysis, setDesignAnalysis] = useState<DesignAnalysis | null>(null);
  const [designAnalysisWorking, setDesignAnalysisWorking] = useState(false);
  const [designAnalysisError, setDesignAnalysisError] = useState("");
  const designFilesRef = useRef<File[]>([]);
  const designAnalysisTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const designAnalysisRequestRef = useRef(0);

  const load = () => api("/api/admin/gate-catalog").then(setCatalog).catch((error) => toast({ title: "No se pudo cargar el catálogo", description: error.message, variant: "destructive" }));
  useEffect(() => { void load(); }, []);
  useEffect(() => () => {
    if (designAnalysisTimerRef.current) clearTimeout(designAnalysisTimerRef.current);
  }, []);

  const resetDesignAnalysis = () => {
    designAnalysisRequestRef.current += 1;
    designFilesRef.current = [];
    if (designAnalysisTimerRef.current) {
      clearTimeout(designAnalysisTimerRef.current);
      designAnalysisTimerRef.current = null;
    }
    setDesignAnalysis(null);
    setDesignAnalysisError("");
    setDesignAnalysisWorking(false);
  };

  const analyzeDesignFiles = async (files: File[]) => {
    if (!files.length) return;
    const requestId = ++designAnalysisRequestRef.current;
    setDesignAnalysisWorking(true);
    setDesignAnalysisError("");
    try {
      const images = await Promise.all(files.map(compressForAnalysis));
      const result = await api("/api/admin/gate-catalog/analyze-design", {
        method: "POST",
        body: JSON.stringify({ images }),
      }) as DesignAnalysis;
      if (requestId !== designAnalysisRequestRef.current) return;
      setDesignAnalysis(result);
      setForm((current) => {
        if (!current) return current;
        const fill = (existing: string | null | undefined, generated: string) =>
          existing?.trim() ? existing : generated;
        return {
          ...current,
          name: fill(current.name, result.nameEn),
          nameEn: fill(current.nameEn, result.nameEn),
          nameEs: fill(current.nameEs, result.nameEs),
          descriptionEn: fill(current.descriptionEn, result.descriptionEn),
          descriptionEs: fill(current.descriptionEs, result.descriptionEs),
          detailsEn: fill(current.detailsEn, result.detailsEn),
          detailsEs: fill(current.detailsEs, result.detailsEs),
          material: fill(current.material, result.material ?? ""),
        };
      });
      toast({
        title: "La IA completó los datos del diseño",
        description: "Revisa y ajusta los textos antes de guardar el portón.",
      });
    } catch (error) {
      if (requestId === designAnalysisRequestRef.current) {
        setDesignAnalysisError(error instanceof Error ? error.message : "No se pudo analizar el diseño.");
      }
    } finally {
      if (requestId === designAnalysisRequestRef.current) setDesignAnalysisWorking(false);
    }
  };

  const queueDesignAnalysis = (file: File) => {
    if (!form) return;
    if (!file.type.startsWith("image/")) {
      setDesignAnalysisError("Selecciona una imagen PNG, JPG o WebP.");
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      setDesignAnalysisError("La imagen debe pesar menos de 8 MB.");
      return;
    }
    const fileKey = `${file.name}:${file.size}:${file.lastModified}`;
    if (!designFilesRef.current.some((item) => `${item.name}:${item.size}:${item.lastModified}` === fileKey)) {
      designFilesRef.current = [...designFilesRef.current, file].slice(-6);
    }
    if (designAnalysisTimerRef.current) clearTimeout(designAnalysisTimerRef.current);
    const filesToAnalyze = [...designFilesRef.current];
    designAnalysisTimerRef.current = setTimeout(() => {
      designAnalysisTimerRef.current = null;
      void analyzeDesignFiles(filesToAnalyze);
    }, 500);
  };

  const save = async () => {
    if (!form) return;
    const primaryName = form.nameEn?.trim() || form.name.trim();
    if (!primaryName || !form.imageUrl.trim()) return;
    try {
      await api(editingId ? `/api/admin/gate-catalog/${editingId}` : "/api/admin/gate-catalog", {
        method: editingId ? "PATCH" : "POST",
         body: JSON.stringify({
          ...form,
          code: undefined,
          name: primaryName,
          detailImageUrls: form.detailImageUrls.filter(Boolean),
          developmentImageUrls: form.developmentImageUrls.filter(Boolean),
        }),
      });
      toast({ title: editingId ? "Portón actualizado" : "Portón creado" });
      setForm(null);
      setEditingId(null);
      await load();
    } catch (error) {
      toast({ title: "No se pudo guardar", description: error instanceof Error ? error.message : "Error", variant: "destructive" });
    }
  };

  const toggleActive = async (gate: Gate) => {
    const label = gateLabel(gate);
    if (gate.isActive && !window.confirm(`¿Eliminar "${label}" del catálogo público?`)) return;
    try {
      if (gate.isActive) {
        await api(`/api/admin/gate-catalog/${gate.id}`, { method: "DELETE" });
      } else {
        await api(`/api/admin/gate-catalog/${gate.id}`, {
          method: "PATCH",
          body: JSON.stringify({ isActive: true }),
        });
      }
      await load();
      toast({ title: gate.isActive ? "Portón eliminado del catálogo" : "Portón restaurado en el catálogo" });
    } catch (error) {
      toast({ title: gate.isActive ? "No se pudo eliminar" : "No se pudo restaurar", description: error instanceof Error ? error.message : "Error", variant: "destructive" });
    }
  };

  const imageUrl = (path: string) => path.startsWith("http") ? path : `${BASE}${path}`;
  const retryDesignAnalysis = async () => {
    let files = [...designFilesRef.current];
    if (!files.length && form) {
      const storedImagePaths = [
        form.imageUrl,
        ...form.detailImageUrls,
        ...form.developmentImageUrls,
      ].filter(Boolean).slice(0, 6);
      if (!storedImagePaths.length) {
        setDesignAnalysisError("Sube al menos una imagen para iniciar el análisis.");
        return;
      }
      try {
        files = await Promise.all(storedImagePaths.map(async (path, index) => {
          const response = await fetch(imageUrl(path), {
            credentials: "include",
            cache: "no-store",
          });
          if (!response.ok) throw new Error("No se pudo recuperar una imagen ya subida.");
          const blob = await response.blob();
          const mimeType = blob.type.startsWith("image/") ? blob.type : "image/jpeg";
          return new File([blob], `gate-design-${index + 1}.jpg`, { type: mimeType });
        }));
        designFilesRef.current = files;
      } catch (error) {
        setDesignAnalysisError(error instanceof Error ? error.message : "No se pudo recuperar la imagen subida.");
        return;
      }
    }
    if (files.length) void analyzeDesignFiles(files);
  };

  const analyzeDetails = async (file: File) => {
    if (!editingId || !form) return;
    if (!file.type.startsWith("image/")) {
      toast({ title: "Archivo no válido", description: "Selecciona una imagen PNG, JPG o WebP.", variant: "destructive" });
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      toast({ title: "Imagen demasiado grande", description: "La imagen debe pesar menos de 8 MB.", variant: "destructive" });
      return;
    }

    setAnalysisWorkingId(editingId);
    try {
      const imageData = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onerror = () => reject(new Error("No se pudo leer la imagen."));
        reader.onload = () => {
          const value = String(reader.result);
          resolve(value.includes(",") ? value.slice(value.indexOf(",") + 1) : value);
        };
        reader.readAsDataURL(file);
      });
      const analysis = await api(`/api/admin/gate-catalog/${editingId}/analyze-details`, {
        method: "POST",
        body: JSON.stringify({ imageData, mimeType: file.type }),
      }) as Analysis;
      setAnalysisById((current) => ({ ...current, [editingId]: analysis }));

      const updated = await api(`/api/admin/gate-catalog/${editingId}`, {
        method: "PATCH",
        body: JSON.stringify({
          detailsEn: analysis.detailsEn,
          detailsEs: analysis.detailsEs,
          material: analysis.material || form.material,
        }),
      }) as Gate;
      setForm((current) => current ? {
        ...current,
        detailsEn: analysis.detailsEn,
        detailsEs: analysis.detailsEs,
        material: analysis.material || current.material,
      } : current);
      setCatalog((current) => current ? {
        ...current,
        gates: current.gates.map((gate) => gate.id === updated.id ? updated : gate),
      } : current);
      toast({
        title: "La IA generó y guardó los detalles",
        description: "Revisa los textos en el formulario; ya quedaron guardados en esta ficha.",
      });
    } catch (error) {
      toast({ title: "La IA no pudo analizar la imagen", description: error instanceof Error ? error.message : "Error", variant: "destructive" });
    } finally {
      setAnalysisWorkingId(null);
    }
  };

  return (
    <div className="space-y-8">
        <header className="flex flex-col justify-between gap-5 border-b border-border pb-6 sm:flex-row sm:items-end">
        <div>
          <div className="text-[10px] font-bold uppercase tracking-[0.24em] text-primary">Catálogo de portones</div>
          <h1 className="mt-3 text-4xl font-bold uppercase tracking-tight sm:text-6xl">Diseños cotizables</h1>
          <p className="mt-3 max-w-2xl border-l-2 border-destructive/60 pl-3 text-xs font-semibold text-destructive">Para eliminar: abre la ficha o usa <strong>Eliminar portón</strong> debajo de cada tarjeta. El borrado elimina la ficha del catálogo permanentemente.</p>
        </div>
        <Button onClick={() => { resetDesignAnalysis(); setEditingId(null); setForm({ ...EMPTY_GATE, sortOrder: (catalog?.gates.length ?? 0) + 1 }); }} className="gap-2"><Plus className="h-4 w-4" /> Nuevo portón</Button>
      </header>

      {!catalog ? (
        <div className="h-48 animate-pulse bg-secondary" />
      ) : catalog.gates.length === 0 ? (
        <div className="border border-dashed border-border p-10 text-center text-sm text-muted-foreground">No hay diseños activos.</div>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
          {catalog.gates.map((gate) => (
              <article key={gate.id} className={`overflow-hidden border border-border bg-card ${!gate.isActive ? "opacity-60" : ""}`} data-testid={`admin-gate-card-${gate.id}`}>
              <div className="relative aspect-[4/5] bg-secondary">
                <img src={imageUrl(gate.imageUrl)} alt={gate.name} className="h-full w-full object-cover" />
                <span className="absolute left-3 top-3 bg-background px-2 py-1 font-mono text-[10px] font-bold tracking-wider">{gate.code}</span>
                  <span className={`absolute right-3 top-3 px-2 py-1 text-[10px] font-bold uppercase tracking-wider ${gate.isActive ? "bg-primary text-primary-foreground" : "bg-destructive text-destructive-foreground"}`}>
                    {gate.isActive ? "Activo" : "Eliminado"}
                  </span>
              </div>
              <div className="p-4">
                  <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-primary">{gateLabel(gate)}</p>
                  <h2 className="mt-1 font-semibold">{gate.nameEs ?? gate.nameEn ?? gate.name}</h2>
                  <p className="mt-1 text-xs text-muted-foreground">{gate.material || "Material no especificado"} · {gate.detailImageUrls.length} detalle(s)</p>
                  <p className={`mt-2 flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider ${gate.detailsEs ? "text-green-600" : "text-muted-foreground"}`}>
                    <Bot className="h-3 w-3" /> {gate.detailsEs ? "Detalles IA guardados" : "Falta análisis IA"}
                  </p>
                  <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
                    <button type="button" onClick={() => { resetDesignAnalysis(); setEditingId(gate.id); setForm({ ...gate }); }} className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-primary"><Edit className="h-3.5 w-3.5" /> Editar / analizar</button>
                    <button type="button" onClick={() => void toggleActive(gate)} className={`inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider ${gate.isActive ? "text-destructive" : "text-green-600"}`}>
                      {gate.isActive ? <Trash2 className="h-3.5 w-3.5" /> : <RotateCcw className="h-3.5 w-3.5" />}
                      {gate.isActive ? "Eliminar portón" : "Restaurar portón anterior"}
                    </button>
                  </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {form && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-4 sm:items-center">
          <div className="max-h-[92vh] w-full max-w-3xl overflow-y-auto border border-border bg-background p-6 shadow-xl">
            <div className="flex items-center justify-between gap-4">
              <div><div className="text-[10px] font-bold uppercase tracking-widest text-primary">{editingId ? "Editar ficha" : "Nueva ficha"}</div><h2 className="mt-1 text-2xl font-bold uppercase">{editingId ? `${gateLabel(catalog?.gates.find((gate) => gate.id === editingId) ?? form)} · ${form.code}` : "Diseño de portón"}</h2></div>
              <button type="button" onClick={() => setForm(null)} aria-label="Cerrar"><X className="h-5 w-5" /></button>
            </div>
            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              <Field label="Código de catálogo · automático"><Input value={form.code || "Se asignará al guardar"} readOnly data-testid="input-gate-generated-code" /></Field>
              <Field label="Nombre en inglés"><Input value={form.nameEn ?? ""} onChange={(event) => setForm({ ...form, nameEn: event.target.value, name: event.target.value })} placeholder="Classic Scrollwork Estate Gate" /></Field>
              <Field label="Nombre en español"><Input value={form.nameEs ?? ""} onChange={(event) => setForm({ ...form, nameEs: event.target.value })} placeholder="Portón Señorial de Volutas Clásicas" /></Field>
              <Field label="Material"><Input value={form.material ?? ""} onChange={(event) => setForm({ ...form, material: event.target.value })} placeholder="Steel / Aluminum" /></Field>
              <Field label="Orden"><Input type="number" value={form.sortOrder} onChange={(event) => setForm({ ...form, sortOrder: Number(event.target.value) })} /></Field>
              <Field label="Descripción en inglés" className="sm:col-span-2"><Textarea value={form.descriptionEn ?? ""} onChange={(event) => setForm({ ...form, descriptionEn: event.target.value })} /></Field>
              <Field label="Descripción en español" className="sm:col-span-2"><Textarea value={form.descriptionEs ?? ""} onChange={(event) => setForm({ ...form, descriptionEs: event.target.value })} /></Field>
              <Field label="Detalles ornamentales en inglés" className="sm:col-span-2"><Textarea value={form.detailsEn ?? ""} onChange={(event) => setForm({ ...form, detailsEn: event.target.value })} placeholder="Describe what the customer can inspect in the images." /></Field>
              <Field label="Detalles ornamentales en español" className="sm:col-span-2"><Textarea value={form.detailsEs ?? ""} onChange={(event) => setForm({ ...form, detailsEs: event.target.value })} placeholder="Describe los ornamentos visibles en las imágenes." /></Field>
               <Field label="Autocompletar ficha con imágenes" className="sm:col-span-2">
                 <div className="border border-primary/40 bg-primary/5 p-4">
                   <div className="flex items-start gap-3">
                     <Bot className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                     <div className="text-xs leading-5 text-muted-foreground">
                       <p>Al subir la imagen principal, una lámina técnica o una imagen de desarrollo, la IA analizará el mismo diseño y rellenará los campos vacíos: nombres, descripciones en inglés y español, detalles ornamentales y material.</p>
                       <p className="mt-2">Puedes subir varias imágenes. El código, el orden, la publicación y el destacado siguen siendo manuales. Revisa el resultado antes de guardar.</p>
                     </div>
                   </div>
                   {designAnalysisWorking && (
                     <p className="mt-3 flex items-center gap-2 text-xs font-semibold text-primary">
                       <Loader2 className="h-3.5 w-3.5 animate-spin" /> Analizando las imágenes del diseño…
                     </p>
                   )}
                   {designAnalysisError && (
                     <div className="mt-3 flex flex-wrap items-center gap-3">
                       <p className="text-xs text-destructive">{designAnalysisError}</p>
                       <Button
                         type="button"
                         variant="outline"
                         size="sm"
                          disabled={designAnalysisWorking}
                          onClick={() => void retryDesignAnalysis()}
                       >
                         Reintentar análisis
                       </Button>
                     </div>
                   )}
                   {designAnalysis && !designAnalysisWorking && (
                     <div className="mt-4 border-t border-primary/20 pt-4 text-xs">
                       <p className="font-semibold text-primary">Datos sugeridos por la IA</p>
                       <div className="mt-2 grid gap-2 text-muted-foreground sm:grid-cols-2">
                         <span><strong className="text-foreground">English:</strong> {designAnalysis.nameEn}</span>
                         <span><strong className="text-foreground">Español:</strong> {designAnalysis.nameEs}</span>
                         <span><strong className="text-foreground">Material:</strong> {designAnalysis.material || "No confirmado"}</span>
                         <span><strong className="text-foreground">Medidas:</strong> {designAnalysis.dimensions.join(", ") || "No indicadas"}</span>
                       </div>
                     </div>
                   )}
                 </div>
               </Field>
              <Field label="Imagen principal" className="sm:col-span-2">
                <div className="flex flex-wrap items-center gap-3">
                  {form.imageUrl && <img src={imageUrl(form.imageUrl)} alt="" className="h-20 w-24 object-cover" />}
                   <ImageUploadButton onFileSelected={queueDesignAnalysis} onUploaded={(url) => setForm((current) => current ? { ...current, imageUrl: url } : current)} />
                </div>
              </Field>
              <Field label="Láminas técnicas e imágenes de detalle" className="sm:col-span-2">
                <div className="flex flex-wrap gap-3">
                  {form.detailImageUrls.map((url, index) => <div key={`${url}-${index}`} className="relative"><img src={imageUrl(url)} alt="" className="h-20 w-24 object-cover" /><button type="button" onClick={() => setForm({ ...form, detailImageUrls: form.detailImageUrls.filter((_, itemIndex) => itemIndex !== index) })} className="absolute right-1 top-1 bg-background p-1" aria-label="Eliminar imagen"><X className="h-3 w-3" /></button></div>)}
                   <ImageUploadButton onFileSelected={queueDesignAnalysis} onUploaded={(url) => setForm((current) => current ? { ...current, detailImageUrls: [...current.detailImageUrls, url] } : current)} />
                  <span className="flex items-center gap-1 text-xs text-muted-foreground"><ImagePlus className="h-3.5 w-3.5" /> Láminas oficiales del diseño</span>
                </div>
              </Field>
              <Field label="Desarrollo y nuevos ornamentos" className="sm:col-span-2">
                <p className="mb-3 text-xs leading-5 text-muted-foreground">Agrega avances, variantes, nuevos ornamentos, herrajes o detalles de fabricación. Estas imágenes se muestran debajo de la descripción del portón.</p>
                <div className="flex flex-wrap gap-3">
                  {form.developmentImageUrls.map((url, index) => (
                    <div key={`${url}-${index}`} className="relative">
                      <img src={imageUrl(url)} alt="" className="h-28 w-36 object-cover" />
                      <button type="button" onClick={() => setForm({ ...form, developmentImageUrls: form.developmentImageUrls.filter((_, itemIndex) => itemIndex !== index) })} className="absolute right-1 top-1 bg-background p-1" aria-label="Eliminar imagen de desarrollo"><X className="h-3 w-3" /></button>
                    </div>
                  ))}
                   <ImageUploadButton onFileSelected={queueDesignAnalysis} onUploaded={(url) => setForm((current) => current ? { ...current, developmentImageUrls: [...current.developmentImageUrls, url] } : current)} />
                  <span className="flex items-center gap-1 text-xs text-muted-foreground"><ImagePlus className="h-3.5 w-3.5" /> Agregar imagen</span>
                </div>
              </Field>
              {editingId && (
                <Field label="Análisis automático de la imagen de detalle" className="sm:col-span-2">
                  <div className="border border-primary/40 bg-primary/5 p-4">
                    <p className="text-xs leading-5 text-muted-foreground">Selecciona una de las láminas del ZIP de este portón. La IA extrae medidas, ornamentos, material, herrajes y automatización; no describe el fondo ni el diseño de la imagen.</p>
                    <label className="mt-3 inline-flex cursor-pointer items-center gap-2 border border-primary px-3 py-2 text-[10px] font-bold uppercase tracking-wider text-primary hover:bg-primary/10">
                      {analysisWorkingId === editingId ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Bot className="h-3.5 w-3.5" />}
                      {analysisWorkingId === editingId ? "Analizando imagen..." : "Analizar imagen con IA"}
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        className="sr-only"
                        disabled={analysisWorkingId === editingId}
                        onChange={(event) => {
                          const file = event.target.files?.[0];
                          event.target.value = "";
                          if (file) void analyzeDetails(file);
                        }}
                      />
                    </label>
                    {analysisById[editingId] && (
                      <div className="mt-4 border-t border-primary/20 pt-4">
                        <p className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-widest text-primary"><Bot className="h-3.5 w-3.5" /> Resultado de la IA — guardado</p>
                        <p className="mt-2 text-sm leading-6">{analysisById[editingId].detailsEs}</p>
                        <div className="mt-3 grid gap-2 text-xs text-muted-foreground sm:grid-cols-3">
                          <span><strong>Material:</strong> {analysisById[editingId].material || "No indicado"}</span>
                          <span><strong>Medidas:</strong> {analysisById[editingId].dimensions.join(", ") || "No indicadas"}</span>
                          <span><strong>Herrajes:</strong> {analysisById[editingId].hardware.join(", ") || "No indicados"}</span>
                        </div>
                      </div>
                    )}
                  </div>
                </Field>
              )}
              <label className="flex items-center gap-2 text-sm"><Checkbox checked={form.isActive} onCheckedChange={(checked) => setForm({ ...form, isActive: Boolean(checked) })} /> Visible públicamente</label>
              <label className="flex items-center gap-2 text-sm"><Checkbox checked={form.isFeatured} onCheckedChange={(checked) => setForm({ ...form, isFeatured: Boolean(checked) })} /> Destacado</label>
            </div>
            <div className="mt-6 flex flex-wrap justify-between gap-2">
              {editingId && (
                <Button variant="ghost" onClick={() => {
                  const gate = catalog?.gates.find((item) => item.id === editingId);
                  if (gate) void toggleActive(gate);
                  setForm(null);
                }} className="gap-2 text-destructive hover:text-destructive">
                  <Trash2 className="h-4 w-4" /> Eliminar portón permanentemente
                </Button>
              )}
              <div className="ml-auto flex gap-2"><Button variant="outline" onClick={() => setForm(null)}>Cancelar</Button><Button onClick={() => void save()} className="gap-2"><Save className="h-4 w-4" /> Guardar portón</Button></div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function Field({ label, children, className = "" }: { label: string; children: ReactNode; className?: string }) {
  return <div className={className}><Label className="mb-2 block text-xs uppercase tracking-widest">{label}</Label>{children}</div>;
}

function gateLabel(gate: Pick<Gate, "slug" | "imageUrl" | "sortOrder">): string {
  const source = `${gate.slug ?? ""} ${gate.imageUrl}`;
  const match = source.match(/porton[-\s_]?(\d+)/i);
  return match ? `Portón ${match[1]}` : `Portón ${gate.sortOrder}`;
}