import { useCallback, useEffect, useState, type ReactNode } from "react";
import { Edit, ImagePlus, Plus, Save, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { useToast } from "@/hooks/use-toast";
import { ImageUploadButton } from "@/components/admin/ImageUploadButton";
import { CatalogAiStatus } from "@/components/admin/CatalogAiStatus";
import { useCatalogDesignAi } from "@/components/admin/useCatalogDesignAi";
import type { CatalogDesignSuggestions } from "@workspace/api-client-react";

const BASE = import.meta.env.BASE_URL?.replace(/\/$/, "") || "";
type Door = { id: number; name: string; doorType: string; descriptionEn?: string | null; descriptionEs?: string | null; imageUrls: string[]; basePrice?: number | null; isActive: boolean; isFeatured: boolean; sortOrder: number };
type Option = { id: number; optionType: "glass" | "ornament"; name: string; descriptionEn?: string | null; descriptionEs?: string | null; thickness?: string | null; priceAdjustment?: number | null; imageUrl?: string | null; isActive: boolean; sortOrder: number };
type Catalog = { doors: Door[]; glassOptions: Option[]; ornaments: Option[] };
type DoorForm = Omit<Door, "id">;
type OptionForm = Omit<Option, "id">;

const EMPTY_DOOR: DoorForm = { name: "", doorType: "double", descriptionEn: "", descriptionEs: "", imageUrls: [], basePrice: null, isActive: true, isFeatured: false, sortOrder: 0 };
const EMPTY_OPTION: OptionForm = { optionType: "glass", name: "", descriptionEn: "", descriptionEs: "", thickness: "", priceAdjustment: null, imageUrl: "", isActive: true, sortOrder: 0 };

async function api(path: string, init?: RequestInit) {
  const response = await fetch(`${BASE}${path}`, { credentials: "include", headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) }, ...init });
  if (!response.ok) throw new Error((await response.json().catch(() => null))?.error ?? `Error ${response.status}`);
  return response.status === 204 ? null : response.json();
}

export default function AdminDoorCatalog() {
  const { toast } = useToast();
  const [catalog, setCatalog] = useState<Catalog | null>(null);
  const [tab, setTab] = useState<"doors" | "glass" | "ornaments">("doors");
  const [doorForm, setDoorForm] = useState<DoorForm | null>(null);
  const [editingDoorId, setEditingDoorId] = useState<number | null>(null);
  const [optionForm, setOptionForm] = useState<OptionForm | null>(null);
  const [editingOptionId, setEditingOptionId] = useState<number | null>(null);
  const applyDoorSuggestions = useCallback((suggestions: CatalogDesignSuggestions) => {
    setDoorForm((current) => {
      if (!current) return current;
      const fill = (existing: string | null | undefined, suggestion: string | null | undefined) =>
        existing?.trim() ? existing : suggestion ?? "";
      const name = fill(current.name, suggestions.nameEn);
      return {
        ...current,
        name,
        descriptionEn: fill(current.descriptionEn, suggestions.descriptionEn),
        descriptionEs: fill(current.descriptionEs, suggestions.descriptionEs),
      };
    });
  }, []);
  const selectedDoorType = doorForm?.doorType;
  const aiDoorType = selectedDoorType === "single" || selectedDoorType === "double" || selectedDoorType === "arched" || selectedDoorType === "interior"
    ? selectedDoorType
    : undefined;
  const doorAi = useCatalogDesignAi({ category: "door", doorType: aiDoorType, onSuggestions: applyDoorSuggestions });
  const applyOptionSuggestions = useCallback((suggestions: CatalogDesignSuggestions) => {
    setOptionForm((current) => {
      if (!current) return current;
      const fill = (existing: string | null | undefined, suggestion: string | null | undefined) =>
        existing?.trim() ? existing : suggestion ?? "";
      return {
        ...current,
        name: fill(current.name, suggestions.nameEn),
        descriptionEn: fill(current.descriptionEn, suggestions.descriptionEn),
        descriptionEs: fill(current.descriptionEs, suggestions.descriptionEs),
      };
    });
  }, []);
  const optionAi = useCatalogDesignAi({
    category: "door-option",
    optionType: optionForm?.optionType ?? (tab === "glass" ? "glass" : "ornament"),
    onSuggestions: applyOptionSuggestions,
  });

  const openDoorForm = (door?: Door) => {
    doorAi.reset();
    setDoorForm(door ? { ...door } : { ...EMPTY_DOOR });
    setEditingDoorId(door?.id ?? null);
  };
  const closeDoorForm = () => {
    doorAi.reset();
    setDoorForm(null);
    setEditingDoorId(null);
  };
  const openOptionForm = (optionType: Option["optionType"], option?: Option) => {
    optionAi.reset();
    setOptionForm(option ? { ...option } : { ...EMPTY_OPTION, optionType });
    setEditingOptionId(option?.id ?? null);
  };
  const closeOptionForm = () => {
    optionAi.reset();
    setOptionForm(null);
    setEditingOptionId(null);
  };

  const load = () => api("/api/admin/door-catalog").then(setCatalog).catch((error) => toast({ title: "No se pudo cargar el catálogo", description: error.message, variant: "destructive" }));
  useEffect(() => { void load(); }, []);

  const saveDoor = async () => {
    if (!doorForm?.name.trim()) return;
    try {
      await api(editingDoorId ? `/api/admin/doors/${editingDoorId}` : "/api/admin/doors", { method: editingDoorId ? "PATCH" : "POST", body: JSON.stringify({ ...doorForm, imageUrls: doorForm.imageUrls.filter(Boolean) }) });
      toast({ title: editingDoorId ? "Puerta actualizada" : "Puerta creada" });
      closeDoorForm(); await load();
    } catch (error) { toast({ title: "No se pudo guardar", description: error instanceof Error ? error.message : "Error", variant: "destructive" }); }
  };

  const saveOption = async () => {
    if (!optionForm?.name.trim()) return;
    try {
      await api(editingOptionId ? `/api/admin/door-options/${editingOptionId}` : "/api/admin/door-options", { method: editingOptionId ? "PATCH" : "POST", body: JSON.stringify(optionForm) });
      toast({ title: editingOptionId ? "Opción actualizada" : "Opción creada" });
      closeOptionForm(); await load();
    } catch (error) { toast({ title: "No se pudo guardar", description: error instanceof Error ? error.message : "Error", variant: "destructive" }); }
  };

  const deactivate = async (path: string, label: string) => {
    if (!confirm(`¿Desactivar "${label}"?`)) return;
    try { await api(path, { method: "DELETE" }); await load(); } catch (error) { toast({ title: "No se pudo desactivar", description: error instanceof Error ? error.message : "Error", variant: "destructive" }); }
  };

  const options = tab === "glass" ? catalog?.glassOptions ?? [] : catalog?.ornaments ?? [];

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <div className="text-[10px] font-bold uppercase tracking-[0.22em] text-primary">Catálogo comercial</div>
          <h1 className="mt-2 text-3xl font-display font-bold uppercase tracking-tight">Puertas y opciones</h1>
          <p className="mt-2 max-w-2xl text-muted-foreground">Administra modelos, imágenes, cristales, espesores y ajustes de precio. El configurador público calcula desde estos valores.</p>
        </div>
        <Button onClick={() => tab === "doors" ? openDoorForm() : openOptionForm(tab === "glass" ? "glass" : "ornament")} className="gap-2 rounded-none uppercase tracking-widest text-xs font-bold">
          <Plus className="h-4 w-4" /> {tab === "doors" ? "Agregar puerta" : "Agregar opción"}
        </Button>
      </div>

      <div className="flex flex-wrap gap-2 border-b border-border">
        {([["doors", "Puertas"], ["glass", "Cristales"], ["ornaments", "Ornamentos / extras"]] as const).map(([value, label]) => (
          <button key={value} onClick={() => setTab(value)} className={`border-b-2 px-4 py-3 text-xs font-bold uppercase tracking-widest ${tab === value ? "border-primary text-primary" : "border-transparent text-muted-foreground"}`}>{label}</button>
        ))}
      </div>

      {tab === "doors" ? (
        <div className="grid gap-4 lg:grid-cols-2">
          {(catalog?.doors ?? []).map((door) => (
            <article key={door.id} className="border border-border bg-card p-4">
              <div className="flex gap-4">
                <div className="h-28 w-24 shrink-0 overflow-hidden bg-secondary">
                  {door.imageUrls[0] ? <img src={door.imageUrls[0].startsWith("/") ? `${BASE}${door.imageUrls[0]}` : door.imageUrls[0]} alt="" className="h-full w-full object-cover" /> : <ImagePlus className="m-auto mt-10 h-5 w-5 text-muted-foreground" />}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex justify-between gap-3"><h2 className="font-bold">{door.name}</h2><span className={`text-[9px] font-bold uppercase tracking-widest ${door.isActive ? "text-green-500" : "text-muted-foreground"}`}>{door.isActive ? "Activa" : "Inactiva"}</span></div>
                  <p className="mt-1 text-xs uppercase tracking-widest text-primary">{door.doorType === "single" ? "Individual" : "Doble"} · {door.imageUrls.length} imágenes</p>
                  <p className="mt-4 font-mono text-sm">{door.basePrice == null ? "Precio pendiente" : `$${Number(door.basePrice).toLocaleString()}`}</p>
                   <div className="mt-4 flex gap-2"><Button variant="outline" size="sm" onClick={() => openDoorForm(door)}><Edit className="mr-1 h-3.5 w-3.5" /> Editar</Button><Button variant="ghost" size="sm" onClick={() => void deactivate(`/api/admin/doors/${door.id}`, door.name)}><Trash2 className="mr-1 h-3.5 w-3.5" /> Desactivar</Button></div>
                </div>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className="space-y-3">
          {options.map((option) => <article key={option.id} className="flex flex-col justify-between gap-4 border border-border bg-card p-4 sm:flex-row sm:items-center">
            <div><h2 className="font-bold">{option.name}</h2><p className="mt-1 text-xs text-muted-foreground">{option.thickness ?? "Extra"} · {option.priceAdjustment == null ? "Ajuste pendiente" : `+$${Number(option.priceAdjustment).toLocaleString()}`}</p><span className={`mt-2 inline-block text-[9px] font-bold uppercase tracking-widest ${option.isActive ? "text-green-500" : "text-muted-foreground"}`}>{option.isActive ? "Activa" : "Inactiva"}</span></div>
             <div className="flex gap-2"><Button variant="outline" size="sm" onClick={() => openOptionForm(option.optionType, option)}><Edit className="mr-1 h-3.5 w-3.5" /> Editar</Button><Button variant="ghost" size="sm" onClick={() => void deactivate(`/api/admin/door-options/${option.id}`, option.name)}><Trash2 className="mr-1 h-3.5 w-3.5" /> Desactivar</Button></div>
          </article>)}
        </div>
      )}

      {doorForm && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-4 sm:items-center">
          <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto border border-border bg-background p-6 shadow-xl">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-bold uppercase tracking-tight">{editingDoorId ? "Editar puerta" : "Nueva puerta"}</h2>
              <button type="button" onClick={closeDoorForm} aria-label="Cerrar"><X className="h-5 w-5" /></button>
            </div>
            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2"><CatalogAiStatus isAnalyzing={doorAi.isAnalyzing} error={doorAi.error} hasSuggestions={doorAi.hasSuggestions} canRetry={doorAi.canRetry} onRetry={doorAi.retry} language="es" testId="door" /></div>
              <Field label="Nombre"><Input value={doorForm.name} onChange={(e) => setDoorForm({ ...doorForm, name: e.target.value })} /></Field>
              <Field label="Tipo de puerta"><select className="h-10 border border-input bg-background px-3 text-sm" value={doorForm.doorType} onChange={(e) => setDoorForm({ ...doorForm, doorType: e.target.value })}><option value="single">Individual</option><option value="double">Doble</option><option value="arched">Arqueada</option><option value="interior">Interior</option></select></Field>
              <Field label="Precio base (USD)"><Input type="number" min="0" value={doorForm.basePrice ?? ""} onChange={(e) => setDoorForm({ ...doorForm, basePrice: e.target.value === "" ? null : Number(e.target.value) })} /></Field>
              <Field label="Orden"><Input type="number" value={doorForm.sortOrder} onChange={(e) => setDoorForm({ ...doorForm, sortOrder: Number(e.target.value) })} /></Field>
              <Field label="Descripción en inglés" className="sm:col-span-2"><Textarea value={doorForm.descriptionEn ?? ""} onChange={(e) => setDoorForm({ ...doorForm, descriptionEn: e.target.value })} /></Field>
              <Field label="Descripción en español" className="sm:col-span-2"><Textarea value={doorForm.descriptionEs ?? ""} onChange={(e) => setDoorForm({ ...doorForm, descriptionEs: e.target.value })} /></Field>
              <div className="sm:col-span-2">
                <Label>Imágenes de la galería</Label>
                {doorForm.imageUrls.map((url, index) => (
                  <div key={`${index}-${url}`} className="mt-2 flex gap-2">
                    <Input value={url} placeholder="/images/door-catalog/door-01.jpg" onChange={(e) => setDoorForm((current) => current ? { ...current, imageUrls: current.imageUrls.map((item, i) => i === index ? e.target.value : item) } : current)} />
                    <ImageUploadButton onUploaded={(uploaded) => setDoorForm((current) => current ? { ...current, imageUrls: current.imageUrls.map((item, i) => i === index ? uploaded : item) } : current)} onFileSelected={doorAi.onFileSelected} />
                  </div>
                ))}
                <button type="button" className="mt-2 text-xs font-bold uppercase tracking-widest text-primary" onClick={() => setDoorForm((current) => current ? { ...current, imageUrls: [...current.imageUrls, ""] } : current)}>+ Agregar imagen</button>
              </div>
              <label className="flex items-center gap-2 text-sm"><Checkbox checked={doorForm.isActive} onCheckedChange={(checked) => setDoorForm({ ...doorForm, isActive: Boolean(checked) })} /> Publicar puerta</label>
              <label className="flex items-center gap-2 text-sm"><Checkbox checked={doorForm.isFeatured} onCheckedChange={(checked) => setDoorForm({ ...doorForm, isFeatured: Boolean(checked) })} /> Destacar</label>
            </div>
            <div className="mt-6 flex justify-end gap-2">
              <Button variant="outline" onClick={closeDoorForm}>Cancelar</Button>
              <Button onClick={() => void saveDoor()} className="gap-2"><Save className="h-4 w-4" /> Guardar puerta</Button>
            </div>
          </div>
        </div>
      )}

      {optionForm && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-4 sm:items-center">
          <div className="max-h-[92vh] w-full max-w-xl overflow-y-auto border border-border bg-background p-6 shadow-xl">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-bold uppercase tracking-tight">{editingOptionId ? "Editar opción" : "Nueva opción"}</h2>
              <button type="button" onClick={closeOptionForm} aria-label="Cerrar"><X className="h-5 w-5" /></button>
            </div>
            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2"><CatalogAiStatus isAnalyzing={optionAi.isAnalyzing} error={optionAi.error} hasSuggestions={optionAi.hasSuggestions} canRetry={optionAi.canRetry} onRetry={optionAi.retry} language="es" testId="door-option" /></div>
              <Field label="Nombre" className="sm:col-span-2"><Input value={optionForm.name} onChange={(e) => setOptionForm({ ...optionForm, name: e.target.value })} placeholder="Clear — 5/16&quot;" /></Field>
              <Field label="Tipo"><select className="h-10 border border-input bg-background px-3 text-sm" value={optionForm.optionType} onChange={(e) => setOptionForm({ ...optionForm, optionType: e.target.value as Option["optionType"] })}><option value="glass">Cristal</option><option value="ornament">Ornamento / extra</option></select></Field>
              <Field label="Espesor"><Input value={optionForm.thickness ?? ""} onChange={(e) => setOptionForm({ ...optionForm, thickness: e.target.value })} placeholder={'5/16"'} /></Field>
              <Field label="Ajuste de precio (USD)"><Input type="number" min="0" value={optionForm.priceAdjustment ?? ""} onChange={(e) => setOptionForm({ ...optionForm, priceAdjustment: e.target.value === "" ? null : Number(e.target.value) })} /></Field>
              <Field label="Orden"><Input type="number" value={optionForm.sortOrder} onChange={(e) => setOptionForm({ ...optionForm, sortOrder: Number(e.target.value) })} /></Field>
              <Field label="Descripción en inglés" className="sm:col-span-2"><Textarea value={optionForm.descriptionEn ?? ""} onChange={(e) => setOptionForm({ ...optionForm, descriptionEn: e.target.value })} /></Field>
              <Field label="Descripción en español" className="sm:col-span-2"><Textarea value={optionForm.descriptionEs ?? ""} onChange={(e) => setOptionForm({ ...optionForm, descriptionEs: e.target.value })} /></Field>
              <Field label="Imagen de referencia" className="sm:col-span-2">
                <div className="flex items-center gap-3">
                  {optionForm.imageUrl && <img src={optionForm.imageUrl.startsWith("/") ? `${BASE}${optionForm.imageUrl}` : optionForm.imageUrl} alt="" className="h-20 w-24 object-contain" />}
                  <ImageUploadButton onUploaded={(url) => setOptionForm((current) => current ? { ...current, imageUrl: url } : current)} onFileSelected={optionAi.onFileSelected} />
                </div>
              </Field>
              <label className="flex items-center gap-2 text-sm"><Checkbox checked={optionForm.isActive} onCheckedChange={(checked) => setOptionForm({ ...optionForm, isActive: Boolean(checked) })} /> Activa</label>
            </div>
            <div className="mt-6 flex justify-end gap-2">
              <Button variant="outline" onClick={closeOptionForm}>Cancelar</Button>
              <Button onClick={() => void saveOption()} className="gap-2"><Save className="h-4 w-4" /> Guardar opción</Button>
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