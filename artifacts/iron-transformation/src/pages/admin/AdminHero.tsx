import { useState, useRef } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Plus, Pencil, Trash2, GripVertical, Eye, EyeOff, Loader2, Upload, X, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

// ── API helpers ────────────────────────────────────────────────────────────

async function fetchJSON(path: string) {
  const res = await fetch(`${BASE}${path}`, { credentials: "include" });
  if (!res.ok) throw new Error(await res.text());
  return res.json();
}

async function postJSON(path: string, body: unknown) {
  const res = await fetch(`${BASE}${path}`, {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body), credentials: "include",
  });
  if (!res.ok) throw new Error(await res.text());
  return res.json();
}

async function patchJSON(path: string, body: unknown) {
  const res = await fetch(`${BASE}${path}`, {
    method: "PATCH", headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body), credentials: "include",
  });
  if (!res.ok) throw new Error(await res.text());
  return res.json();
}

async function deleteJSON(path: string) {
  const res = await fetch(`${BASE}${path}`, { method: "DELETE", credentials: "include" });
  if (!res.ok) throw new Error(await res.text());
  return res.json();
}

// ── Image upload ───────────────────────────────────────────────────────────

function MediaUploader({
  value,
  mediaType,
  onChange,
}: {
  value: string;
  mediaType: "image" | "video";
  onChange: (url: string) => void;
}) {
  const [uploading, setUploading] = useState(false);
  const ref = useRef<HTMLInputElement>(null);

  const upload = async (file: File) => {
    setUploading(true);
    try {
      const urlRes = await fetch(`${BASE}/api/admin/storage/uploads/request-url`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: file.name, size: file.size, contentType: file.type }),
        credentials: "include",
      });
       if (!urlRes.ok) throw new Error("No se pudo obtener la URL de carga");
      const { uploadURL, objectPath, uploadToken } = await urlRes.json() as {
        uploadURL: string;
        objectPath: string;
        uploadToken: string;
      };
      const put = await fetch(uploadURL, { method: "PUT", body: file, headers: { "Content-Type": file.type } });
       if (!put.ok) throw new Error("La carga falló");
      const confirm = await fetch(`${BASE}/api/admin/storage/uploads/confirm`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ uploadToken, objectPath }),
      });
      if (!confirm.ok) throw new Error("No se pudo verificar el contenido de la carga");
      // Build public URL — same pattern used in other admin forms
      const publicUrl = objectPath.startsWith("http") ? objectPath : `${BASE}/api/storage${objectPath}`;
      onChange(publicUrl);
    } catch (e: any) {
       alert("Error de carga: " + e.message);
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="space-y-2">
      {value && (
        <div className="relative w-full h-32 border border-border overflow-hidden bg-secondary">
          {mediaType === "video" ? (
            <video src={value} controls muted className="w-full h-full object-cover" />
          ) : (
            <img src={value} alt="" className="w-full h-full object-cover" />
          )}
          <button
            type="button"
            onClick={() => onChange("")}
            className="absolute top-1 right-1 bg-background/80 rounded-sm p-0.5 hover:bg-destructive hover:text-white"
          >
            <X className="w-3 h-3" />
          </button>
        </div>
      )}
      <div className="flex gap-2">
        <Input
           placeholder={mediaType === "video" ? "https://... (o sube un video abajo)" : "https://... (o sube abajo)"}
          value={value}
          onChange={e => onChange(e.target.value)}
          className="rounded-none text-xs h-9"
        />
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="rounded-none shrink-0 gap-1.5"
          disabled={uploading}
          onClick={() => ref.current?.click()}
        >
          {uploading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
           {uploading ? "Subiendo…" : "Subir"}
        </Button>
        <input
          ref={ref}
          type="file"
          accept={mediaType === "video" ? "video/mp4,video/webm,video/quicktime" : "image/*"}
          className="hidden"
          onChange={e => { const f = e.target.files?.[0]; if (f) upload(f); e.target.value = ""; }}
        />
      </div>
    </div>
  );
}

// ── Slide form ─────────────────────────────────────────────────────────────

interface SlideFormData {
  sloganEn: string;
  sloganEs: string;
  imageUrl: string;
  mediaType: "image" | "video";
  sortOrder: number;
  isActive: boolean;
}

const EMPTY: SlideFormData = { sloganEn: "", sloganEs: "", imageUrl: "", mediaType: "image", sortOrder: 0, isActive: true };

function SlideForm({
  initial,
  onSave,
  onCancel,
  saving,
}: {
  initial: SlideFormData;
  onSave: (data: SlideFormData) => void;
  onCancel: () => void;
  saving: boolean;
}) {
  const [form, setForm] = useState<SlideFormData>(initial);
  const set = (k: keyof SlideFormData, v: any) => setForm(f => ({ ...f, [k]: v }));

  const valid = form.sloganEn.trim() && form.sloganEs.trim() && form.imageUrl.trim();

  return (
    <div className="bg-card border border-border p-6 space-y-5">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-1.5">
           <label className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Eslogan (inglés) *</label>
          <Input
            placeholder="Craftsmanship with purpose, design with soul."
            value={form.sloganEn}
            onChange={e => set("sloganEn", e.target.value)}
            className="rounded-none h-10"
          />
        </div>
        <div className="space-y-1.5">
           <label className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Eslogan (español) *</label>
          <Input
            placeholder="Herrería con oficio, diseño con propósito."
            value={form.sloganEs}
            onChange={e => set("sloganEs", e.target.value)}
            className="rounded-none h-10"
          />
        </div>
      </div>

      <div className="space-y-3">
        <label className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Media principal *</label>
        <div className="flex gap-5 text-sm">
          <label className="flex items-center gap-2">
            <input type="radio" checked={form.mediaType === "image"} onChange={() => set("mediaType", "image")} />
            Imagen
          </label>
          <label className="flex items-center gap-2">
            <input type="radio" checked={form.mediaType === "video"} onChange={() => set("mediaType", "video")} />
            Video
          </label>
        </div>
        <MediaUploader value={form.imageUrl} mediaType={form.mediaType} onChange={v => set("imageUrl", v)} />
        {form.mediaType === "video" && (
          <p className="text-xs text-muted-foreground">
            MP4, WebM o MOV. El hero avanzará automáticamente solo cuando el video termine. Máximo 100 MB.
          </p>
        )}
      </div>

      <div className="flex items-center gap-6">
        <div className="space-y-1.5 flex-1">
          <label className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Orden</label>
          <Input
            type="number"
            value={form.sortOrder}
            onChange={e => set("sortOrder", parseInt(e.target.value) || 0)}
            className="rounded-none h-10 w-24"
          />
        </div>
        <div className="flex items-center gap-2 pt-5">
          <input type="checkbox" id="isActive" checked={form.isActive} onChange={e => set("isActive", e.target.checked)} className="w-4 h-4" />
          <label htmlFor="isActive" className="text-sm font-medium">Activo (mostrar en el sitio)</label>
        </div>
      </div>

      <div className="flex gap-3 pt-2 border-t border-border">
        <Button
          disabled={!valid || saving}
          onClick={() => onSave(form)}
          className="rounded-none uppercase tracking-widest text-xs font-bold gap-2"
        >
          {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
          {saving ? "Guardando…" : "Guardar slide"}
        </Button>
        <Button variant="outline" onClick={onCancel} className="rounded-none uppercase tracking-widest text-xs font-bold">
           Cancelar
        </Button>
      </div>
    </div>
  );
}

// ── Main page ──────────────────────────────────────────────────────────────

interface HeroSlide {
  id: number;
  sloganEn: string;
  sloganEs: string;
  imageUrl: string;
  mediaType: "image" | "video";
  sortOrder: number;
  isActive: boolean;
}

export default function AdminHero() {
  const qc = useQueryClient();
  const { toast } = useToast();
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<HeroSlide | null>(null);
  const refreshHeroSlides = async () => {
    await Promise.all([
      qc.invalidateQueries({ queryKey: ["/api/hero-slides/all"] }),
      qc.invalidateQueries({ queryKey: ["/api/hero-slides"] }),
    ]);
  };

  const { data: slides = [], isLoading, error } = useQuery<HeroSlide[]>({
    queryKey: ["/api/hero-slides/all"],
    queryFn: async () => {
      const response = await fetchJSON("/api/hero-slides/all");
      // Accept the current envelope and the legacy bare-array response so
      // existing deployments continue to render their saved slides.
      return Array.isArray(response) ? response : response.slides ?? [];
    },
  });

  const create = useMutation({
    mutationFn: (data: SlideFormData) => postJSON("/api/hero-slides", data),
    onSuccess: async () => { await refreshHeroSlides(); setAdding(false); toast({ title: "Slide created" }); },
    onError: (e: any) => toast({ title: "Error", description: e.message, variant: "destructive" }),
  });

  const update = useMutation({
    mutationFn: ({ id, data }: { id: number; data: Partial<SlideFormData> }) => patchJSON(`/api/hero-slides/${id}`, data),
    onSuccess: async () => { await refreshHeroSlides(); setEditing(null); toast({ title: "Slide updated" }); },
    onError: (e: any) => toast({ title: "Error", description: e.message, variant: "destructive" }),
  });

  const remove = useMutation({
    mutationFn: (id: number) => deleteJSON(`/api/hero-slides/${id}`),
    onSuccess: async () => { await refreshHeroSlides(); toast({ title: "Slide deleted" }); },
    onError: (e: any) => toast({ title: "Error", description: e.message, variant: "destructive" }),
  });

  const toggleActive = (slide: HeroSlide) =>
    update.mutate({ id: slide.id, data: { isActive: !slide.isActive } });

  const handleDelete = (slide: HeroSlide) => {
    if (!confirm(`¿Eliminar la diapositiva "${slide.sloganEn}"?`)) return;
    remove.mutate(slide.id);
  };

  const moveUp = (idx: number) => {
    if (idx === 0) return;
    const reordered = [...slides];
    [reordered[idx - 1], reordered[idx]] = [reordered[idx], reordered[idx - 1]];
    postJSON("/api/hero-slides/reorder", reordered.map((s, i) => ({ id: s.id, sortOrder: i })))
      .then(refreshHeroSlides);
  };

  const moveDown = (idx: number) => {
    if (idx === slides.length - 1) return;
    const reordered = [...slides];
    [reordered[idx], reordered[idx + 1]] = [reordered[idx + 1], reordered[idx]];
    postJSON("/api/hero-slides/reorder", reordered.map((s, i) => ({ id: s.id, sortOrder: i })))
      .then(refreshHeroSlides);
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-display font-bold uppercase tracking-tight">Slides del hero</h1>
          <p className="text-muted-foreground">
            Gestiona los eslóganes y medios rotativos que se muestran en el hero de la página de inicio. Las imágenes avanzan automáticamente; los videos permanecen hasta terminar.
          </p>
        </div>
        {!adding && (
          <Button onClick={() => { setEditing(null); setAdding(true); }} className="rounded-none uppercase tracking-widest text-xs font-bold gap-2">
             <Plus className="w-4 h-4" /> Agregar slide
          </Button>
        )}
      </div>
      {error && (
        <div className="border border-destructive/40 bg-destructive/10 p-4 text-sm text-destructive">
          No se pudieron cargar los heroes. Tu sesión administrativa puede haber expirado; vuelve a iniciar sesión e inténtalo de nuevo.
        </div>
      )}

      {/* Add form */}
      {adding && (
        <SlideForm
          initial={EMPTY}
          onSave={data => create.mutate(data)}
          onCancel={() => setAdding(false)}
          saving={create.isPending}
        />
      )}

      {/* Slides list */}
      <div className="bg-card border border-border">
        {isLoading ? (
          <div className="flex items-center justify-center py-16 text-muted-foreground gap-2">
            <Loader2 className="w-4 h-4 animate-spin" /> Cargando slides…
          </div>
        ) : slides.length === 0 ? (
          <div className="py-16 text-center text-muted-foreground">
            <GripVertical className="w-10 h-10 mx-auto mb-4 opacity-30" />
             <p className="mb-3">Todavía no hay slides del hero.</p>
            <button onClick={() => setAdding(true)} className="text-primary text-xs uppercase tracking-widest font-bold hover:underline">
               Agrega tu primer slide →
            </button>
          </div>
        ) : (
          <div className="divide-y divide-border">
            {slides.map((slide, idx) => (
              <div key={slide.id}>
                {editing?.id === slide.id ? (
                  <div className="p-4">
                    <SlideForm
                      initial={{ sloganEn: slide.sloganEn, sloganEs: slide.sloganEs, imageUrl: slide.imageUrl, mediaType: slide.mediaType ?? "image", sortOrder: slide.sortOrder, isActive: slide.isActive }}
                      onSave={data => update.mutate({ id: slide.id, data })}
                      onCancel={() => setEditing(null)}
                      saving={update.isPending}
                    />
                  </div>
                ) : (
                  <div className={`flex items-start gap-4 p-4 hover:bg-secondary/30 transition-colors ${!slide.isActive ? "opacity-50" : ""}`}>
                    {/* Order controls */}
                    <div className="flex flex-col items-center gap-0.5 pt-1 shrink-0">
                      <button onClick={() => moveUp(idx)} disabled={idx === 0} className="text-muted-foreground hover:text-foreground disabled:opacity-20 text-xs font-bold leading-none">▲</button>
                      <span className="text-[10px] text-muted-foreground font-mono">{idx + 1}</span>
                      <button onClick={() => moveDown(idx)} disabled={idx === slides.length - 1} className="text-muted-foreground hover:text-foreground disabled:opacity-20 text-xs font-bold leading-none">▼</button>
                    </div>

                    {/* Thumbnail */}
                    <div className="w-24 h-16 bg-secondary border border-border overflow-hidden shrink-0">
                      {slide.imageUrl
                        ? slide.mediaType === "video"
                          ? <video src={slide.imageUrl} muted className="w-full h-full object-cover" />
                          : <img src={slide.imageUrl} alt="" className="w-full h-full object-cover" />
                         : <div className="w-full h-full flex items-center justify-center text-muted-foreground text-xs">Sin imagen</div>
                      }
                    </div>

                    {/* Slogans */}
                    <div className="flex-1 min-w-0 space-y-1">
                      <p className="text-sm font-semibold truncate">{slide.sloganEn}</p>
                      <p className="text-sm text-muted-foreground truncate italic">{slide.sloganEs}</p>
                    </div>

                    {/* Badge */}
                    <div className="shrink-0">
                      {slide.isActive
                         ? <span className="text-[10px] uppercase tracking-widest font-bold text-green-500 bg-green-500/10 border border-green-500/30 px-2 py-0.5">Activo</span>
                         : <span className="text-[10px] uppercase tracking-widest font-bold text-muted-foreground bg-secondary border border-border px-2 py-0.5">Oculto</span>
                      }
                    </div>

                    {/* Actions */}
                    <div className="flex items-center gap-1 shrink-0">
                       <button onClick={() => toggleActive(slide)} title={slide.isActive ? "Ocultar" : "Mostrar"} className="p-1.5 rounded-sm hover:bg-secondary text-muted-foreground hover:text-foreground">
                        {slide.isActive ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                      <button onClick={() => { setAdding(false); setEditing(slide); }} className="p-1.5 rounded-sm hover:bg-secondary text-muted-foreground hover:text-foreground">
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button onClick={() => handleDelete(slide)} className="p-1.5 rounded-sm hover:bg-destructive/10 text-muted-foreground hover:text-destructive">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      <p className="text-xs text-muted-foreground">
         Las imágenes avanzan automáticamente. Los videos permanecen hasta terminar. Solo los activos aparecen en el sitio web. Reordénalos usando ▲ ▼.
      </p>
    </div>
  );
}
