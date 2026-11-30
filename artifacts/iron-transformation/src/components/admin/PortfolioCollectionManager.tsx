import { useEffect, useState } from "react";
import {
  useCreatePortfolioCollection,
  useDeletePortfolioCollection,
  useListPortfolioCollections,
  useUpdatePortfolioCollection,
  type PortfolioCollection,
  type PortfolioCollectionInput,
} from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { useToast } from "@/hooks/use-toast";
import { Edit, Plus, Trash2, X } from "lucide-react";

const EMPTY: PortfolioCollectionInput = {
  slug: "",
  nameEn: "",
  nameEs: "",
  sortOrder: 0,
  isActive: true,
};

export default function PortfolioCollectionManager() {
  const { data: collections = [], isLoading } = useListPortfolioCollections(true);
  const createCollection = useCreatePortfolioCollection();
  const updateCollection = useUpdatePortfolioCollection();
  const deleteCollection = useDeletePortfolioCollection();
  const { toast } = useToast();
  const [editing, setEditing] = useState<PortfolioCollection | null>(null);
  const [form, setForm] = useState<PortfolioCollectionInput>(EMPTY);

  useEffect(() => {
    if (editing) {
      setForm({
        slug: editing.slug,
        nameEn: editing.nameEn,
        nameEs: editing.nameEs,
        sortOrder: editing.sortOrder,
        isActive: editing.isActive,
      });
    } else {
      setForm(EMPTY);
    }
  }, [editing]);

  const reset = () => {
    setEditing(null);
    setForm(EMPTY);
  };

  const save = () => {
    if (!form.slug.trim() || !form.nameEn.trim() || !form.nameEs.trim()) {
      toast({ title: "Completa los dos nombres y el slug", variant: "destructive" });
      return;
    }
    const onSuccess = () => {
      toast({ title: editing ? "Colección actualizada" : "Colección creada" });
      reset();
    };
    const onError = (error: Error) => {
      toast({ title: "No se pudo guardar la colección", description: error.message, variant: "destructive" });
    };
    if (editing) {
      updateCollection.mutate({ id: editing.id, data: form }, { onSuccess, onError });
    } else {
      createCollection.mutate(form, { onSuccess, onError });
    }
  };

  const remove = (collection: PortfolioCollection) => {
    if (!confirm(`¿Eliminar "${collection.nameEn}"? Los proyectos se conservarán, pero se quitará su pertenencia a esta colección.`)) return;
    deleteCollection.mutate(collection.id, {
      onSuccess: () => toast({ title: "Colección eliminada" }),
      onError: (error) => toast({ title: "No se pudo eliminar la colección", description: error.message, variant: "destructive" }),
    });
  };

  const pending = createCollection.isPending || updateCollection.isPending || deleteCollection.isPending;

  return (
    <section className="space-y-6 border border-border bg-card p-6">
      <div>
        <h2 className="font-display text-2xl font-bold uppercase tracking-tight">Colecciones del portafolio</h2>
        <p className="mt-1 max-w-3xl text-sm leading-6 text-muted-foreground">
           Crea y renombra las colecciones públicas, y luego asigna proyectos a una o varias desde el editor.
        </p>
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.2fr_.8fr]">
        <div className="divide-y divide-border border border-border">
          {isLoading ? (
             <p className="p-5 text-sm text-muted-foreground">Cargando colecciones...</p>
          ) : collections.length === 0 ? (
             <p className="p-5 text-sm text-muted-foreground">Todavía no hay colecciones.</p>
          ) : collections.map((collection) => (
            <div key={collection.id} className="flex items-center justify-between gap-4 p-4">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-bold">{collection.nameEn}</span>
                   {!collection.isActive && <span className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Oculta</span>}
                </div>
                <div className="text-sm text-muted-foreground">{collection.nameEs}</div>
                <div className="mt-1 font-mono text-[11px] text-muted-foreground">/{collection.slug} · order {collection.sortOrder}</div>
              </div>
              <div className="flex shrink-0 gap-1">
                <button type="button" onClick={() => setEditing(collection)} className="p-2 text-muted-foreground hover:text-primary" title="Editar colección">
                  <Edit className="h-4 w-4" />
                </button>
                <button type="button" onClick={() => remove(collection)} className="p-2 text-muted-foreground hover:text-destructive" title="Eliminar colección" disabled={pending}>
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>

        <div className="space-y-4 border border-border p-5">
          <div className="flex items-center justify-between">
            <h3 className="font-bold uppercase tracking-widest text-xs">{editing ? "Editar colección" : "Nueva colección"}</h3>
            {editing && <button type="button" onClick={reset} className="text-muted-foreground hover:text-primary" title="Cancelar edición"><X className="h-4 w-4" /></button>}
          </div>
          <div className="space-y-2">
             <Label className="text-xs font-bold uppercase tracking-widest">Slug</Label>
            <Input value={form.slug} onChange={(event) => setForm({ ...form, slug: event.target.value })} placeholder="stairs" disabled={Boolean(editing)} className="rounded-none" />
          </div>
          <div className="space-y-2">
             <Label className="text-xs font-bold uppercase tracking-widest">Nombre en inglés</Label>
             <Input value={form.nameEn} onChange={(event) => setForm({ ...form, nameEn: event.target.value })} placeholder="Proyectos de escaleras" className="rounded-none" />
          </div>
          <div className="space-y-2">
             <Label className="text-xs font-bold uppercase tracking-widest">Nombre en español</Label>
             <Input value={form.nameEs} onChange={(event) => setForm({ ...form, nameEs: event.target.value })} placeholder="Proyectos de escaleras" className="rounded-none" />
          </div>
          <div className="grid grid-cols-[1fr_auto] items-end gap-4">
            <div className="space-y-2">
               <Label className="text-xs font-bold uppercase tracking-widest">Orden de visualización</Label>
              <Input type="number" value={form.sortOrder ?? 0} onChange={(event) => setForm({ ...form, sortOrder: Number(event.target.value) })} className="rounded-none" />
            </div>
            <label className="flex items-center gap-2 pb-2 text-sm">
              <Checkbox checked={form.isActive !== false} onCheckedChange={(checked) => setForm({ ...form, isActive: Boolean(checked) })} />
               Activa
            </label>
          </div>
          <div className="flex gap-2 pt-2">
            <Button onClick={save} disabled={pending} className="rounded-none uppercase tracking-widest text-xs font-bold">
               {editing ? "Guardar cambios" : <><Plus className="mr-2 h-4 w-4" /> Crear colección</>}
            </Button>
             {editing && <Button variant="outline" onClick={reset} disabled={pending} className="rounded-none uppercase tracking-widest text-xs">Cancelar</Button>}
          </div>
        </div>
      </div>
    </section>
  );
}