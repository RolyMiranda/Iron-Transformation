import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowDown, ArrowUp, Check, Eye, EyeOff, ImageIcon, Loader2, Plus, Trash2, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { ImageUploadButton } from "@/components/admin/ImageUploadButton";
import { useToast } from "@/hooks/use-toast";

const BASE = import.meta.env.BASE_URL?.replace(/\/$/, "") || "";
const QUERY_KEY = ["/api/home-gallery/admin"];

interface GalleryImage {
  id: number;
  imageUrl: string;
  altText: string;
  sortOrder: number;
  isActive: boolean;
}

async function requestJSON(path: string, init?: RequestInit) {
  const response = await fetch(`${BASE}${path}`, {
    ...init,
    credentials: "include",
    headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
  });
  if (!response.ok) throw new Error(await response.text());
  return response.status === 204 ? null : response.json();
}

export default function AdminHomeGallery() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [uploadedUrl, setUploadedUrl] = useState("");
  const [altText, setAltText] = useState("");
  const [editing, setEditing] = useState<number | null>(null);
  const [editingAlt, setEditingAlt] = useState("");

  const { data: images = [], isLoading, error } = useQuery<GalleryImage[]>({
    queryKey: QUERY_KEY,
    queryFn: () => requestJSON("/api/home-gallery/admin"),
  });

  const refresh = () => queryClient.invalidateQueries({ queryKey: QUERY_KEY });
  const create = useMutation({
    mutationFn: () => requestJSON("/api/home-gallery", {
      method: "POST",
      body: JSON.stringify({
        imageUrl: uploadedUrl,
        altText: altText.trim(),
        sortOrder: images.length,
      }),
    }),
    onSuccess: () => {
      refresh();
      setUploadedUrl("");
      setAltText("");
       toast({ title: "Imagen de galería agregada" });
    },
     onError: (e: Error) => toast({ title: "No se pudo agregar la imagen", description: e.message, variant: "destructive" }),
  });
  const update = useMutation({
    mutationFn: ({ id, body }: { id: number; body: Partial<GalleryImage> }) => requestJSON(`/api/home-gallery/${id}`, {
      method: "PATCH",
      body: JSON.stringify(body),
    }),
    onSuccess: () => {
      refresh();
      setEditing(null);
       toast({ title: "Imagen de galería actualizada" });
    },
     onError: (e: Error) => toast({ title: "No se pudo actualizar la imagen", description: e.message, variant: "destructive" }),
  });
  const remove = useMutation({
    mutationFn: (id: number) => requestJSON(`/api/home-gallery/${id}`, { method: "DELETE" }),
    onSuccess: () => {
      refresh();
       toast({ title: "Imagen de galería eliminada" });
    },
     onError: (e: Error) => toast({ title: "No se pudo eliminar la imagen", description: e.message, variant: "destructive" }),
  });

  const move = (index: number, direction: -1 | 1) => {
    const nextIndex = index + direction;
    if (nextIndex < 0 || nextIndex >= images.length) return;
    const reordered = [...images];
    [reordered[index], reordered[nextIndex]] = [reordered[nextIndex], reordered[index]];
    Promise.all(
      reordered.map((image, order) =>
        requestJSON(`/api/home-gallery/${image.id}`, {
          method: "PATCH",
          body: JSON.stringify({ sortOrder: order }),
        }),
      ),
    )
      .then(refresh)
      .catch((e: Error) => toast({ title: "No se pudo reordenar la galería", description: e.message, variant: "destructive" }));
  };

  const canAdd = Boolean(uploadedUrl && altText.trim()) && !create.isPending;

  return (
    <div className="space-y-8">
      <div>
         <h1 className="text-3xl font-display font-bold uppercase tracking-tight">Galería de inicio</h1>
        <p className="mt-2 max-w-2xl text-muted-foreground">
           Gestiona las fotos que se muestran en “Trabajo reciente / Directo desde nuestro taller”. Estas imágenes permanecen visibles incluso cuando la tienda está pausada y apoyan el portafolio de servicios.
        </p>
      </div>

      <section className="border border-border bg-card p-6">
        <div className="mb-5 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center bg-primary/10 text-primary"><Plus className="h-5 w-5" /></div>
          <div>
             <h2 className="font-display text-xl font-bold uppercase">Agregar una foto</h2>
             <p className="text-sm text-muted-foreground">Sube una imagen y escribe un texto alternativo descriptivo antes de publicarla.</p>
          </div>
        </div>
        <div className="grid gap-5 md:grid-cols-[180px_1fr_auto] md:items-end">
          <div>
            <div className="mb-2 text-xs font-bold uppercase tracking-widest text-muted-foreground">Imagen</div>
            {uploadedUrl ? (
              <div className="relative h-28 overflow-hidden border border-border bg-secondary">
                <img src={uploadedUrl} alt="" className="h-full w-full object-cover" />
                  <button type="button" onClick={() => setUploadedUrl("")} className="absolute right-2 top-2 bg-background/90 p-1 text-foreground hover:bg-destructive hover:text-white" aria-label="Quitar la imagen seleccionada">
                  <X className="h-4 w-4" />
                </button>
              </div>
            ) : (
              <div className="flex h-28 items-center justify-center border border-dashed border-border bg-secondary/40">
                <ImageUploadButton onUploaded={setUploadedUrl} />
              </div>
            )}
          </div>
          <label className="block">
            <span className="mb-2 block text-xs font-bold uppercase tracking-widest text-muted-foreground">Texto alternativo</span>
            <Input value={altText} onChange={(event) => setAltText(event.target.value)} placeholder="Barandal de hierro personalizado instalado en Clearwater, Florida" />
          </label>
          <Button type="button" disabled={!canAdd} onClick={() => create.mutate()} className="rounded-none uppercase tracking-widest">
            {create.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Plus className="mr-2 h-4 w-4" />}
            Agregar al inicio
          </Button>
        </div>
      </section>

       {error && <div className="border border-destructive/40 bg-destructive/10 p-4 text-sm text-destructive">No se pudo cargar la galería. Tu sesión administrativa puede haber expirado.</div>}
      {isLoading ? (
         <div className="flex items-center justify-center gap-2 py-16 text-muted-foreground"><Loader2 className="h-5 w-5 animate-spin" /> Cargando galería…</div>
      ) : images.length === 0 ? (
        <div className="border border-dashed border-border py-16 text-center text-muted-foreground">
          <ImageIcon className="mx-auto mb-3 h-10 w-10 opacity-40" />
           <p>Todavía no hay imágenes en la galería de inicio.</p>
        </div>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {images.map((image, index) => (
            <article key={image.id} className={`overflow-hidden border border-border bg-card ${!image.isActive ? "opacity-60" : ""}`}>
              <div className="relative aspect-[4/3] bg-secondary">
                <img src={image.imageUrl} alt={image.altText} className="h-full w-full object-cover" />
                <div className="absolute left-3 top-3 bg-background/90 px-2 py-1 text-[10px] font-bold uppercase tracking-widest">#{index + 1}</div>
                <div className="absolute right-3 top-3 flex gap-1">
                  <button type="button" onClick={() => move(index, -1)} disabled={index === 0} className="bg-background/90 p-1.5 text-foreground disabled:opacity-30" aria-label="Move image up"><ArrowUp className="h-4 w-4" /></button>
                  <button type="button" onClick={() => move(index, 1)} disabled={index === images.length - 1} className="bg-background/90 p-1.5 text-foreground disabled:opacity-30" aria-label="Move image down"><ArrowDown className="h-4 w-4" /></button>
                </div>
              </div>
              <div className="space-y-4 p-4">
                {editing === image.id ? (
                  <div className="space-y-3">
                    <Input value={editingAlt} onChange={(event) => setEditingAlt(event.target.value)} />
                    <div className="flex gap-2">
                    <Button type="button" size="sm" disabled={!editingAlt.trim() || update.isPending} onClick={() => update.mutate({ id: image.id, body: { altText: editingAlt.trim() } })} className="rounded-none uppercase tracking-widest"><Check className="mr-1 h-3.5 w-3.5" /> Guardar</Button>
                       <Button type="button" size="sm" variant="outline" onClick={() => setEditing(null)} className="rounded-none uppercase tracking-widest">Cancelar</Button>
                    </div>
                  </div>
                ) : (
                  <p className="min-h-10 text-sm leading-relaxed text-muted-foreground">{image.altText}</p>
                )}
                <div className="flex items-center justify-between gap-3 border-t border-border pt-3">
                  <button type="button" onClick={() => update.mutate({ id: image.id, body: { isActive: !image.isActive } })} className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-muted-foreground hover:text-foreground">
                    {image.isActive ? <Eye className="h-4 w-4 text-primary" /> : <EyeOff className="h-4 w-4" />}
                     {image.isActive ? "Visible" : "Oculta"}
                  </button>
                  <div className="flex items-center gap-3">
                     {editing !== image.id && <button type="button" onClick={() => { setEditing(image.id); setEditingAlt(image.altText); }} className="text-xs font-bold uppercase tracking-widest text-primary hover:underline">Editar alt</button>}
                     <button type="button" onClick={() => { if (confirm("¿Quitar esta imagen de la galería de inicio?")) remove.mutate(image.id); }} className="inline-flex items-center gap-1 text-xs font-bold uppercase tracking-widest text-destructive hover:underline">
                       <Trash2 className="h-3.5 w-3.5" /> Quitar
                    </button>
                  </div>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}