import { useState, type FormEvent } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  ArrowDown,
  ArrowUp,
  Check,
  Eye,
  EyeOff,
  ImageIcon,
  Loader2,
  Megaphone,
  Pencil,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import {
  useCreateMarketingPost,
  useDeleteMarketingPost,
  useListMarketingPostsAdmin,
  useReorderMarketingPosts,
  useUpdateMarketingPost,
  type MarketingPost,
  type MarketingPostInput,
} from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ImageUploadButton } from "@/components/admin/ImageUploadButton";
import { useToast } from "@/hooks/use-toast";

const MAX_MARKETING_POSTS = 3;

const EMPTY_DRAFT: MarketingPostInput = {
  imageUrl: "",
  altText: "",
  language: "both",
  labelEn: "",
  labelEs: "",
  titleEn: "",
  titleEs: "",
  descriptionEn: "",
  descriptionEs: "",
  ctaEn: "",
  ctaEs: "",
  href: null,
};

function draftFromPost(post: MarketingPost): MarketingPostInput {
  return {
    imageUrl: post.imageUrl,
    altText: post.altText,
    language: post.language,
    labelEn: post.labelEn ?? "",
    labelEs: post.labelEs ?? "",
    titleEn: post.titleEn ?? "",
    titleEs: post.titleEs ?? "",
    descriptionEn: post.descriptionEn ?? "",
    descriptionEs: post.descriptionEs ?? "",
    ctaEn: post.ctaEn ?? "",
    ctaEs: post.ctaEs ?? "",
    href: post.href ?? null,
    sortOrder: post.sortOrder,
    isActive: post.isActive,
  };
}

function cleanDraft(draft: MarketingPostInput): MarketingPostInput {
  const clean = (value?: string | null) => value?.trim() || null;
  return {
    imageUrl: draft.imageUrl.trim(),
    altText: draft.altText.trim(),
    language: draft.language ?? "both",
    labelEn: clean(draft.labelEn),
    labelEs: clean(draft.labelEs),
    titleEn: clean(draft.titleEn),
    titleEs: clean(draft.titleEs),
    descriptionEn: clean(draft.descriptionEn),
    descriptionEs: clean(draft.descriptionEs),
    ctaEn: clean(draft.ctaEn),
    ctaEs: clean(draft.ctaEs),
    href: clean(draft.href),
    sortOrder: draft.sortOrder,
    isActive: draft.isActive,
  };
}

function LocalizedInputs({
  label,
  en,
  es,
  multiline = false,
  onChange,
}: {
  label: string;
  en: string;
  es: string;
  multiline?: boolean;
  onChange: (language: "en" | "es", value: string) => void;
}) {
  const Field = multiline ? "textarea" : Input;
  const fieldClass = multiline
    ? "min-h-24 w-full rounded-none border border-border bg-background px-3 py-2 text-sm outline-none focus:border-primary"
    : "h-10 rounded-none";
  return (
    <div className="space-y-2">
      <div className="text-[10px] font-bold uppercase tracking-[0.16em] text-muted-foreground">{label}</div>
      <div className="grid gap-3 md:grid-cols-2">
        <Field
          value={en}
          onChange={(event) => onChange("en", event.target.value)}
          placeholder="English"
          className={fieldClass}
          rows={multiline ? 4 : undefined}
          aria-label={`${label} English`}
          data-testid={`input-marketing-${label.toLowerCase().replaceAll(" ", "-")}-en`}
        />
        <Field
          value={es}
          onChange={(event) => onChange("es", event.target.value)}
          placeholder="Español"
          className={fieldClass}
          rows={multiline ? 4 : undefined}
          aria-label={`${label} Español`}
          data-testid={`input-marketing-${label.toLowerCase().replaceAll(" ", "-")}-es`}
        />
      </div>
    </div>
  );
}

export default function AdminMarketingPosts() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { data: posts = [], isLoading, isError } = useListMarketingPostsAdmin();
  const create = useCreateMarketingPost();
  const update = useUpdateMarketingPost();
  const remove = useDeleteMarketingPost();
  const reorder = useReorderMarketingPosts();
  const [draft, setDraft] = useState<MarketingPostInput>(EMPTY_DRAFT);
  const [editingId, setEditingId] = useState<number | null>(null);

  const refresh = () => queryClient.invalidateQueries({ queryKey: ["/api/marketing-posts/admin"] });
  const updateDraft = <K extends keyof MarketingPostInput>(key: K, value: MarketingPostInput[K]) =>
    setDraft((current) => ({ ...current, [key]: value }));
  const updateLocalized = (key: "label" | "title" | "description" | "cta", language: "en" | "es", value: string) =>
    updateDraft(`${key}${language === "en" ? "En" : "Es"}` as keyof MarketingPostInput, value);

  const resetForm = () => {
    setDraft({ ...EMPTY_DRAFT });
    setEditingId(null);
  };

  const save = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const payload = cleanDraft(draft);
    if (!editingId && posts.length >= MAX_MARKETING_POSTS) {
      toast({ title: "Ya tienes tres publicaciones", description: "Edita o elimina una para subir otra.", variant: "destructive" });
      return;
    }
    if (!payload.imageUrl || !payload.altText) {
      toast({ title: "La imagen y el texto alternativo son obligatorios", variant: "destructive" });
      return;
    }
    const onSuccess = () => {
      refresh();
      resetForm();
      toast({ title: editingId ? "Publicación actualizada" : "Publicación creada" });
    };
    const onError = (error: Error) =>
      toast({ title: "No se pudo guardar la publicación", description: error.message, variant: "destructive" });
    if (editingId) {
      update.mutate({ id: editingId, data: payload }, { onSuccess, onError });
    } else {
      create.mutate({ data: payload }, { onSuccess, onError });
    }
  };

  const isSaving = create.isPending || update.isPending;
  const canCreate = editingId !== null || posts.length < MAX_MARKETING_POSTS;

  const move = (index: number, direction: -1 | 1) => {
    const nextIndex = index + direction;
    if (nextIndex < 0 || nextIndex >= posts.length || reorder.isPending) return;
    const ordered = [...posts];
    [ordered[index], ordered[nextIndex]] = [ordered[nextIndex], ordered[index]];
    reorder.mutate(
      { data: ordered.map((post, sortOrder) => ({ id: post.id, sortOrder })) },
      {
        onSuccess: refresh,
        onError: (error) => toast({ title: "No se pudo reordenar", description: error.message, variant: "destructive" }),
      },
    );
  };

  const toggle = (post: MarketingPost) => {
    update.mutate(
      { id: post.id, data: { ...draftFromPost(post), isActive: !post.isActive } },
      {
        onSuccess: refresh,
        onError: (error) => toast({ title: "No se pudo cambiar la visibilidad", description: error.message, variant: "destructive" }),
      },
    );
  };

  const deletePost = (post: MarketingPost) => {
    if (!window.confirm("¿Eliminar esta publicación visual?")) return;
    remove.mutate({ id: post.id }, {
      onSuccess: () => {
        refresh();
        if (editingId === post.id) resetForm();
        toast({ title: "Publicación eliminada" });
      },
      onError: (error) => toast({ title: "No se pudo eliminar", description: error.message, variant: "destructive" }),
    });
  };

  return (
    <div className="space-y-8">
      <div>
        <div className="flex items-center gap-3 text-primary">
          <Megaphone className="h-5 w-5" />
          <span className="text-[10px] font-bold uppercase tracking-[0.22em]">Contenido del Home</span>
        </div>
        <h1 className="mt-3 text-3xl font-display font-bold uppercase tracking-tight">Publicaciones visuales</h1>
        <p className="mt-2 max-w-3xl text-muted-foreground">
          Publica hasta tres piezas gráficas de marketing con datos, beneficios y mensajes comerciales. Esta colección es independiente de trabajos, productos y Antes/Después.
        </p>
      </div>

      <form onSubmit={save} className="space-y-6 border border-border bg-card p-5 sm:p-7">
        <div className="flex items-start justify-between gap-4 border-b border-border pb-5">
          <div>
            <div className="flex flex-wrap items-center gap-3">
              <h2 className="font-display text-xl font-bold uppercase">{editingId ? "Editar publicación" : "Crear publicación"}</h2>
              <span className="border border-primary/30 bg-primary/10 px-2 py-1 text-[10px] font-bold uppercase tracking-widest text-primary" data-testid="text-marketing-post-count">{posts.length}/{MAX_MARKETING_POSTS}</span>
            </div>
            <p className="mt-1 text-sm text-muted-foreground">La imagen se conserva completa; no se recorta ni se usa como foto de portafolio.</p>
          </div>
          {editingId && (
            <Button type="button" variant="outline" onClick={resetForm} className="rounded-none uppercase tracking-wider" data-testid="button-cancel-marketing-edit">
              <X className="mr-2 h-4 w-4" /> Cancelar
            </Button>
          )}
        </div>

        <div className="grid gap-6 lg:grid-cols-[220px_1fr]">
          <div className="space-y-2">
            <div className="text-[10px] font-bold uppercase tracking-[0.16em] text-muted-foreground">Imagen principal *</div>
            {draft.imageUrl ? (
              <div className="relative flex aspect-[4/5] items-center justify-center overflow-hidden border border-border bg-[#e8e1d7] p-2">
                <img src={draft.imageUrl} alt="" className="h-full w-full object-contain" data-testid="img-marketing-draft" />
                <button type="button" onClick={() => updateDraft("imageUrl", "")} className="absolute right-2 top-2 bg-background/90 p-1.5 hover:bg-destructive hover:text-white" aria-label="Quitar imagen" data-testid="button-remove-marketing-image">
                  <X className="h-4 w-4" />
                </button>
              </div>
            ) : (
              <div className="flex aspect-[4/5] items-center justify-center border border-dashed border-border bg-secondary/40">
                <ImageUploadButton onUploaded={(url) => updateDraft("imageUrl", url)} />
              </div>
            )}
            <Input
              value={draft.imageUrl}
              onChange={(event) => updateDraft("imageUrl", event.target.value)}
              placeholder="/api/storage/... o https://..."
              className="h-10 rounded-none text-xs"
              aria-label="URL de imagen de publicación"
              data-testid="input-marketing-image-url"
            />
          </div>

          <div className="space-y-5">
            <label className="block space-y-2">
              <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-muted-foreground">Texto alternativo *</span>
              <Input value={draft.altText} onChange={(event) => updateDraft("altText", event.target.value)} placeholder="Gráfico con beneficios de una puerta de hierro personalizada" className="h-10 rounded-none" required data-testid="input-marketing-alt" />
            </label>
            <div className="grid gap-5 md:grid-cols-2">
              <label className="block space-y-2">
                <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-muted-foreground">Idioma de publicación</span>
                <select value={draft.language ?? "both"} onChange={(event) => updateDraft("language", event.target.value as MarketingPostInput["language"])} className="h-10 w-full rounded-none border border-border bg-background px-3 text-sm" data-testid="select-marketing-language">
                  <option value="both">Inglés y español</option>
                  <option value="en">Solo inglés</option>
                  <option value="es">Solo español</option>
                </select>
              </label>
              <label className="block space-y-2">
                <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-muted-foreground">Enlace opcional</span>
                <Input value={draft.href ?? ""} onChange={(event) => updateDraft("href", event.target.value)} placeholder="/quote o https://..." className="h-10 rounded-none" data-testid="input-marketing-link" />
              </label>
            </div>
            <LocalizedInputs label="Etiqueta" en={draft.labelEn ?? ""} es={draft.labelEs ?? ""} onChange={(language, value) => updateLocalized("label", language, value)} />
            <LocalizedInputs label="Título" en={draft.titleEn ?? ""} es={draft.titleEs ?? ""} onChange={(language, value) => updateLocalized("title", language, value)} />
            <LocalizedInputs label="Descripción / caption" en={draft.descriptionEn ?? ""} es={draft.descriptionEs ?? ""} multiline onChange={(language, value) => updateLocalized("description", language, value)} />
            <LocalizedInputs label="Texto del CTA" en={draft.ctaEn ?? ""} es={draft.ctaEs ?? ""} onChange={(language, value) => updateLocalized("cta", language, value)} />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-3 border-t border-border pt-5">
          {!canCreate && !editingId && <p className="mr-auto text-xs text-muted-foreground">Límite alcanzado. Edita o elimina una publicación para liberar espacio.</p>}
          <Button type="submit" disabled={isSaving || !canCreate || !draft.imageUrl || !draft.altText.trim()} className="rounded-none uppercase tracking-widest" data-testid="button-save-marketing-post">
            {isSaving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : editingId ? <Check className="mr-2 h-4 w-4" /> : <Plus className="mr-2 h-4 w-4" />}
            {editingId ? "Guardar cambios" : "Agregar publicación"}
          </Button>
        </div>
      </form>

      {isError && <div className="border border-destructive/40 bg-destructive/10 p-4 text-sm text-destructive">No se pudieron cargar las publicaciones. Tu sesión administrativa puede haber expirado.</div>}
      {isLoading ? (
        <div className="flex items-center justify-center gap-2 py-16 text-muted-foreground"><Loader2 className="h-5 w-5 animate-spin" /> Cargando publicaciones…</div>
      ) : posts.length === 0 ? (
        <div className="border border-dashed border-border py-16 text-center text-muted-foreground">
          <ImageIcon className="mx-auto mb-3 h-10 w-10 opacity-40" />
          <p>Todavía no hay publicaciones visuales para el Home.</p>
        </div>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {posts.map((post, index) => (
            <article key={post.id} className={`overflow-hidden border border-border bg-card ${!post.isActive ? "opacity-60" : ""}`} data-testid={`card-marketing-post-${post.id}`}>
              <div className="relative flex aspect-[4/5] items-center justify-center overflow-hidden bg-[#e8e1d7] p-2">
                <img src={post.imageUrl} alt={post.altText} className="h-full w-full object-contain" data-testid={`img-marketing-post-${post.id}`} />
                <span className="absolute left-3 top-3 bg-background/90 px-2 py-1 text-[10px] font-bold uppercase tracking-widest">#{index + 1}</span>
                <div className="absolute right-3 top-3 flex gap-1">
                  <button type="button" onClick={() => move(index, -1)} disabled={index === 0 || reorder.isPending} className="bg-background/90 p-1.5 text-foreground disabled:opacity-30" aria-label="Subir publicación" data-testid={`button-move-marketing-up-${post.id}`}><ArrowUp className="h-4 w-4" /></button>
                  <button type="button" onClick={() => move(index, 1)} disabled={index === posts.length - 1 || reorder.isPending} className="bg-background/90 p-1.5 text-foreground disabled:opacity-30" aria-label="Bajar publicación" data-testid={`button-move-marketing-down-${post.id}`}><ArrowDown className="h-4 w-4" /></button>
                </div>
              </div>
              <div className="space-y-4 p-4">
                <div className="min-h-16">
                  <div className="text-[10px] font-bold uppercase tracking-widest text-primary">{post.labelEn || post.labelEs || "Marketing"}</div>
                  <h3 className="mt-2 font-display text-lg font-bold uppercase">{post.titleEn || post.titleEs || "Publicación visual"}</h3>
                  {(post.descriptionEn || post.descriptionEs) && <p className="mt-2 line-clamp-3 text-sm leading-5 text-muted-foreground">{post.descriptionEn || post.descriptionEs}</p>}
                </div>
                <div className="flex items-center justify-between gap-3 border-t border-border pt-3">
                  <button type="button" onClick={() => toggle(post)} className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-muted-foreground hover:text-foreground" data-testid={`button-toggle-marketing-${post.id}`}>
                    {post.isActive ? <Eye className="h-4 w-4 text-primary" /> : <EyeOff className="h-4 w-4" />}
                    {post.isActive ? "Visible" : "Oculta"}
                  </button>
                  <div className="flex items-center gap-3">
                    <button type="button" onClick={() => { setEditingId(post.id); setDraft(draftFromPost(post)); window.scrollTo({ top: 0, behavior: "smooth" }); }} className="inline-flex items-center gap-1 text-xs font-bold uppercase tracking-widest text-primary hover:underline" data-testid={`button-edit-marketing-${post.id}`}><Pencil className="h-3.5 w-3.5" /> Editar</button>
                    <button type="button" onClick={() => deletePost(post)} className="inline-flex items-center gap-1 text-xs font-bold uppercase tracking-widest text-destructive hover:underline" data-testid={`button-delete-marketing-${post.id}`}><Trash2 className="h-3.5 w-3.5" /> Eliminar</button>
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