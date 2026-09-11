import { useState, type FormEvent } from "react";
import { ArrowDown, ArrowUp, Eye, EyeOff, Film, Loader2, Pencil, Plus, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { VideoUploadButton } from "@/components/admin/VideoUploadButton";
import { useToast } from "@/hooks/use-toast";

const BASE = import.meta.env.BASE_URL?.replace(/\/$/, "") || "";
const EMPTY = {
  videoUrl: "",
  posterUrl: "",
  titleEn: "",
  titleEs: "",
  descriptionEn: "",
  descriptionEs: "",
  category: "Workshop",
  language: "both",
  sortOrder: 0,
  isActive: true,
};

type Reel = typeof EMPTY & { id: number; createdAt: string; updatedAt: string };
type Draft = Omit<Reel, "id" | "createdAt" | "updatedAt">;

async function requestJSON(path: string, init?: RequestInit) {
  const response = await fetch(`${BASE}${path}`, {
    ...init,
    credentials: "include",
    headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
  });
  if (!response.ok) throw new Error((await response.json().catch(() => null))?.error || "No se pudo completar la operación");
  return response.status === 204 ? null : response.json();
}

function draftFromReel(reel: Reel): Draft {
  return {
    videoUrl: reel.videoUrl,
    posterUrl: reel.posterUrl ?? "",
    titleEn: reel.titleEn ?? "",
    titleEs: reel.titleEs ?? "",
    descriptionEn: reel.descriptionEn ?? "",
    descriptionEs: reel.descriptionEs ?? "",
    category: reel.category,
    language: reel.language,
    sortOrder: reel.sortOrder,
    isActive: reel.isActive,
  };
}

export default function AdminReels() {
  const { toast } = useToast();
  const [reels, setReels] = useState<Reel[]>([]);
  const [draft, setDraft] = useState<Draft>(EMPTY);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const refresh = async () => {
    try {
      setReels(await requestJSON("/api/home-reels/admin"));
    } catch (error) {
      toast({ title: "No se pudieron cargar los reels", description: (error as Error).message, variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  useState(() => {
    void refresh();
  });

  const reset = () => {
    setDraft({ ...EMPTY, sortOrder: reels.length });
    setEditingId(null);
  };

  const save = async (event: FormEvent) => {
    event.preventDefault();
    if (!draft.videoUrl) {
      toast({ title: "Sube un video antes de guardar", variant: "destructive" });
      return;
    }
    setSaving(true);
    try {
      const payload = {
        ...draft,
        posterUrl: draft.posterUrl.trim() || null,
        titleEn: draft.titleEn.trim() || null,
        titleEs: draft.titleEs.trim() || null,
        descriptionEn: draft.descriptionEn.trim() || null,
        descriptionEs: draft.descriptionEs.trim() || null,
      };
      if (editingId) await requestJSON(`/api/home-reels/${editingId}`, { method: "PATCH", body: JSON.stringify(payload) });
      else await requestJSON("/api/home-reels", { method: "POST", body: JSON.stringify(payload) });
      toast({ title: editingId ? "Reel actualizado" : "Reel guardado" });
      reset();
      await refresh();
    } catch (error) {
      toast({ title: "No se pudo guardar el reel", description: (error as Error).message, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const update = (key: keyof Draft, value: string | boolean | number) => setDraft((current) => ({ ...current, [key]: value }));

  const toggle = async (reel: Reel) => {
    await requestJSON(`/api/home-reels/${reel.id}`, { method: "PATCH", body: JSON.stringify({ isActive: !reel.isActive }) });
    await refresh();
  };

  const remove = async (reel: Reel) => {
    if (!window.confirm("¿Eliminar este reel? El archivo seguirá en almacenamiento hasta que se limpie manualmente.")) return;
    await requestJSON(`/api/home-reels/${reel.id}`, { method: "DELETE" });
    if (editingId === reel.id) reset();
    await refresh();
  };

  const move = async (index: number, direction: -1 | 1) => {
    const ordered = [...reels];
    [ordered[index], ordered[index + direction]] = [ordered[index + direction], ordered[index]];
    await requestJSON("/api/home-reels/reorder", {
      method: "POST",
      body: JSON.stringify(ordered.map((reel, sortOrder) => ({ id: reel.id, sortOrder }))),
    });
    await refresh();
  };

  return (
    <div className="space-y-8">
      <div>
        <div className="flex items-center gap-3 text-primary"><Film className="h-5 w-5" /><span className="text-[10px] font-bold uppercase tracking-[0.22em]">Contenido del Home</span></div>
        <h1 className="mt-3 text-3xl font-display font-bold uppercase tracking-tight">Reels del taller</h1>
        <p className="mt-2 max-w-3xl text-muted-foreground">Sube videos verticales o clips del taller. Esta colección es libre: fabricación, instalaciones, piezas, promociones o cualquier historia visual. No está conectada con contratación.</p>
      </div>

      <form onSubmit={save} className="space-y-5 border border-border bg-card p-5 sm:p-7">
        <div className="flex items-start justify-between border-b border-border pb-5">
          <div>
            <h2 className="font-display text-xl font-bold uppercase">{editingId ? "Editar reel" : "Agregar reel"}</h2>
            <p className="mt-1 text-sm text-muted-foreground">MP4, WebM o MOV · máximo 100 MB.</p>
          </div>
          {editingId && <Button type="button" variant="outline" onClick={reset} className="rounded-none uppercase tracking-wider"><X className="mr-2 h-4 w-4" /> Cancelar</Button>}
        </div>

        <div className="grid gap-6 lg:grid-cols-[260px_1fr]">
          <div className="space-y-3">
            {draft.videoUrl ? (
              <div className="relative overflow-hidden border border-border bg-black">
                <video src={draft.videoUrl} poster={draft.posterUrl || undefined} controls muted playsInline className="aspect-[9/16] w-full object-contain" />
                <button type="button" onClick={() => update("videoUrl", "")} className="absolute right-2 top-2 bg-background/90 p-1.5 hover:bg-destructive hover:text-white" aria-label="Quitar video"><X className="h-4 w-4" /></button>
              </div>
            ) : (
              <div className="flex aspect-[9/16] items-center justify-center border border-dashed border-border bg-secondary/40"><VideoUploadButton onUploaded={(url) => update("videoUrl", url)} /></div>
            )}
            <Input value={draft.posterUrl} onChange={(event) => update("posterUrl", event.target.value)} placeholder="URL de portada opcional" className="h-10 rounded-none" />
          </div>
          <div className="space-y-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="space-y-2"><span className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Título English</span><Input value={draft.titleEn} onChange={(event) => update("titleEn", event.target.value)} placeholder="Inside the workshop" className="h-10 rounded-none" /></label>
              <label className="space-y-2"><span className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Título Español</span><Input value={draft.titleEs} onChange={(event) => update("titleEs", event.target.value)} placeholder="Dentro del taller" className="h-10 rounded-none" /></label>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="space-y-2"><span className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Texto English</span><textarea value={draft.descriptionEn} onChange={(event) => update("descriptionEn", event.target.value)} className="min-h-24 w-full border border-border bg-background px-3 py-2 text-sm" /></label>
              <label className="space-y-2"><span className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Texto Español</span><textarea value={draft.descriptionEs} onChange={(event) => update("descriptionEs", event.target.value)} className="min-h-24 w-full border border-border bg-background px-3 py-2 text-sm" /></label>
            </div>
            <div className="grid gap-4 sm:grid-cols-3">
              <label className="space-y-2"><span className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Categoría</span><Input value={draft.category} onChange={(event) => update("category", event.target.value)} className="h-10 rounded-none" /></label>
              <label className="space-y-2"><span className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Idioma</span><select value={draft.language} onChange={(event) => update("language", event.target.value)} className="h-10 w-full border border-border bg-background px-3 text-sm"><option value="both">English + Español</option><option value="en">English</option><option value="es">Español</option></select></label>
              <label className="space-y-2"><span className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Orden</span><Input type="number" min={0} value={draft.sortOrder} onChange={(event) => update("sortOrder", Number(event.target.value))} className="h-10 rounded-none" /></label>
            </div>
            <label className="flex items-center gap-3 text-sm"><input type="checkbox" checked={draft.isActive} onChange={(event) => update("isActive", event.target.checked)} className="h-4 w-4 accent-primary" /> Visible en el Home</label>
            <Button disabled={saving} type="submit" className="rounded-none uppercase tracking-widest">{saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}{editingId ? "Guardar cambios" : "Agregar reel"}</Button>
          </div>
        </div>
      </form>

      {loading ? <div className="flex justify-center py-16"><Loader2 className="h-5 w-5 animate-spin" /></div> : reels.length === 0 ? (
        <div className="border border-dashed border-border py-16 text-center text-muted-foreground"><Film className="mx-auto mb-3 h-10 w-10 opacity-40" /><p>Todavía no hay reels. Sube el primero cuando quieras.</p></div>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {reels.map((reel, index) => (
            <article key={reel.id} className={`overflow-hidden border border-border bg-card ${!reel.isActive ? "opacity-60" : ""}`}>
              <div className="relative bg-black"><video src={reel.videoUrl} poster={reel.posterUrl ?? undefined} muted playsInline preload="metadata" className="aspect-[9/16] w-full object-cover" /><span className="absolute left-3 top-3 bg-background/90 px-2 py-1 text-[10px] font-bold uppercase tracking-widest">#{index + 1}</span><div className="absolute right-3 top-3 flex gap-1"><button type="button" onClick={() => index > 0 && void move(index, -1)} disabled={index === 0} className="bg-background/90 p-1.5 disabled:opacity-30" aria-label="Subir reel"><ArrowUp className="h-4 w-4" /></button><button type="button" onClick={() => index < reels.length - 1 && void move(index, 1)} disabled={index === reels.length - 1} className="bg-background/90 p-1.5 disabled:opacity-30" aria-label="Bajar reel"><ArrowDown className="h-4 w-4" /></button></div></div>
              <div className="space-y-3 p-4"><div className="text-[10px] font-bold uppercase tracking-widest text-primary">{reel.category}</div><h3 className="font-display text-lg font-bold uppercase">{reel.titleEs || reel.titleEn || "Reel del taller"}</h3><div className="flex items-center justify-between border-t border-border pt-3"><button type="button" onClick={() => void toggle(reel)} className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-muted-foreground">{reel.isActive ? <Eye className="h-4 w-4 text-primary" /> : <EyeOff className="h-4 w-4" />}{reel.isActive ? "Visible" : "Oculto"}</button><div className="flex gap-3"><button type="button" onClick={() => { setEditingId(reel.id); setDraft(draftFromReel(reel)); window.scrollTo({ top: 0, behavior: "smooth" }); }} className="inline-flex items-center gap-1 text-xs font-bold uppercase tracking-widest text-primary"><Pencil className="h-3.5 w-3.5" /> Editar</button><button type="button" onClick={() => void remove(reel)} className="text-destructive"><Trash2 className="h-4 w-4" /></button></div></div></div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}