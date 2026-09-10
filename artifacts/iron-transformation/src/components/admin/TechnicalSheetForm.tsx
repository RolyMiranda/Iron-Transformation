import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  useCreateOrnamentTechnicalSheet,
  useUpdateOrnamentTechnicalSheet,
  type OrnamentTechnicalSheet,
  type OrnamentTechnicalSheetInput,
  useListProducts,
} from "@workspace/api-client-react";
import { useToast } from "@/hooks/use-toast";
import { printProductionDrawing } from "@/lib/printProductionDrawing";

const EMPTY: OrnamentTechnicalSheetInput = {
  name: "", pieceType: "Ornamento", units: "in",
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
  const [form, setForm] = useState<OrnamentTechnicalSheetInput>(EMPTY);
  const { data: products } = useListProducts({ includeInactive: true });
  useEffect(() => {
    if (!sheet) { setForm(EMPTY); return; }
    setForm({ ...sheet });
  }, [sheet]);
  const set = <K extends keyof OrnamentTechnicalSheetInput>(key: K, value: OrnamentTechnicalSheetInput[K]) =>
    setForm(current => ({ ...current, [key]: value }));
  const setDimension = (key: "diameter" | "width" | "height" | "depth" | "thickness", value: string) =>
    set("dimensions", { ...(form.dimensions ?? {}), [key]: value ? Number(value) : null });
  const setList = (key: "materials" | "finishes" | "processes" | "hardware", value: string) =>
    set(key, value.split(",").map(item => item.trim()).filter(Boolean));
  const save = () => {
    if (!form.name.trim()) { toast({ title: "El nombre es obligatorio", variant: "destructive" }); return; }
    const payload = { ...form, name: form.name.trim(), imageUrls: (form.imageUrls ?? []).filter(Boolean) };
    const options = {
      onSuccess: () => { toast({ title: sheet ? "Ficha actualizada" : "Ficha creada" }); onSaved(); },
      onError: (error: Error) => toast({ title: "No se pudo guardar", description: error.message, variant: "destructive" }),
    };
    if (sheet) update.mutate({ id: sheet.id, data: payload }, options);
    else create.mutate({ data: payload }, options);
  };
  const pending = create.isPending || update.isPending;
  return (
    <div className="space-y-6 border border-border bg-card p-5">
      <div><h2 className="text-xl font-display font-bold uppercase">{sheet ? "Editar ficha técnica" : "Nueva ficha técnica"}</h2><p className="mt-1 text-xs text-muted-foreground">Registro independiente para fabricación e instalación de ornamentos.</p></div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2"><Label>Nombre *</Label><Input value={form.name} onChange={e => set("name", e.target.value)} /></div>
        <div className="space-y-2"><Label>Tipo de pieza</Label><Input value={form.pieceType ?? ""} onChange={e => set("pieceType", e.target.value)} /></div>
        <div className="space-y-2"><Label>Unidades</Label><select className="h-10 w-full border border-border bg-background px-3 text-sm" value={form.units} onChange={e => set("units", e.target.value as "in" | "cm" | "mm")}><option value="in">Pulgadas (in)</option><option value="cm">Centímetros (cm)</option><option value="mm">Milímetros (mm)</option></select></div>
        <div className="space-y-2"><Label>Peso</Label><Input type="number" min="0" value={form.weight ?? ""} onChange={e => set("weight", e.target.value ? Number(e.target.value) : null)} /></div>
        <div className="space-y-2"><Label>Producto vinculado (opcional)</Label><select className="h-10 w-full border border-border bg-background px-3 text-sm" value={form.relatedProductId ?? ""} onChange={e => set("relatedProductId", e.target.value ? Number(e.target.value) : null)}><option value="">Sin producto comercial</option>{products?.map(product => <option key={product.id} value={product.id}>{product.name}</option>)}</select></div>
      </div>
      <div><Label>Dimensiones</Label><div className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-5">{(["diameter", "width", "height", "depth", "thickness"] as const).map(key => <Input key={key} type="number" min="0" placeholder={key} value={form.dimensions?.[key] ?? ""} onChange={e => setDimension(key, e.target.value)} />)}</div></div>
      <div className="grid gap-4 sm:grid-cols-2">{([
        ["materials", "Materiales"], ["finishes", "Acabados"], ["processes", "Procesos"], ["hardware", "Herrajes"],
      ] as const).map(([key, label]) => <div className="space-y-2" key={key}><Label>{label}</Label><Input value={(form[key] ?? []).join(", ")} onChange={e => setList(key, e.target.value)} placeholder="Separa cada elemento con comas" /></div>)}</div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2"><Label>Tolerancias</Label><Input value={form.tolerances ?? ""} onChange={e => set("tolerances", e.target.value || null)} /></div>
        <div className="space-y-2"><Label>Imágenes (URLs)</Label><Input value={(form.imageUrls ?? []).join(", ")} onChange={e => set("imageUrls", e.target.value.split(",").map(v => v.trim()).filter(Boolean))} /></div>
      </div>
      {([
        ["technicalDescription", "Descripción técnica"], ["fabricationNotes", "Notas de fabricación"], ["installationNotes", "Notas de instalación"], ["internalNotes", "Notas internas"],
      ] as const).map(([key, label]) => <div className="space-y-2" key={key}><Label>{label}</Label><Textarea value={form[key] ?? ""} onChange={e => set(key, e.target.value || null)} /></div>)}
      <div className="flex justify-end gap-3 border-t border-border pt-4"><Button variant="outline" onClick={onCancel}>Cancelar</Button><Button onClick={save} disabled={pending}>{pending ? "Guardando..." : "Guardar ficha"}</Button>{sheet && <Button variant="outline" onClick={() => printProductionDrawing(sheet)}>Imprimir plano</Button>}</div>
    </div>
  );
}