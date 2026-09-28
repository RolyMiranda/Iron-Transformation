import { useEffect, useState, type ChangeEvent } from "react";
import { Check, Image as ImageIcon, LoaderCircle, Save, Upload, X } from "lucide-react";
import { adminApiUrl } from "@/lib/admin-api";

type SitePage = {
  pageType: "home" | "service" | "city";
  nameEn: string;
  nameEs: string;
  canonicalPath: string;
  seoTitleEn: string | null;
  seoTitleEs: string | null;
  seoDescriptionEn: string | null;
  seoDescriptionEs: string | null;
  content: Record<string, unknown>;
  isActive: boolean;
};

type PageAssignment = {
  projectId: number;
  sortOrder: number;
  isFeatured: boolean;
  isActive: boolean;
};

type PageResponse = {
  page: SitePage | null;
  assignments: PageAssignment[];
};

type PageForm = {
  nameEn: string;
  nameEs: string;
  canonicalPath: string;
  seoTitleEn: string;
  seoTitleEs: string;
  seoDescriptionEn: string;
  seoDescriptionEs: string;
  content: Record<string, unknown>;
  isActive: boolean;
  assignments: PageAssignment[];
};

async function readError(response: Response): Promise<string> {
  const payload = (await response.json().catch(() => ({}))) as { error?: string };
  return payload.error ?? "No se pudo completar la operación.";
}

function imageUrlFromContent(content: Record<string, unknown>): string {
  return typeof content.heroImageUrl === "string" ? content.heroImageUrl : "";
}

function imageAltFromContent(content: Record<string, unknown>): string {
  const value = content.heroImageAlt;
  if (!value || typeof value !== "object") return "";
  const record = value as Record<string, unknown>;
  return typeof record.es === "string" ? record.es : typeof record.en === "string" ? record.en : "";
}

const GATES_FALLBACK_IMAGE = "/images/gates-red-steel-driveway.jpg";

export default function SitePageManagement({ onSessionExpired }: { onSessionExpired: () => void }) {
  const [form, setForm] = useState<PageForm | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadPage = async () => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch(adminApiUrl("/site-content/pages/gates/admin"), {
        credentials: "include",
        cache: "no-store",
      });
      if (response.status === 401) {
        onSessionExpired();
        return;
      }
      if (!response.ok) throw new Error(await readError(response));
      const payload = (await response.json()) as PageResponse;
      const page = payload.page;
      setForm({
        nameEn: page?.nameEn ?? "Custom Iron Gates",
        nameEs: page?.nameEs ?? "Portones de hierro",
        canonicalPath: page?.canonicalPath ?? "/gates",
        seoTitleEn: page?.seoTitleEn ?? "",
        seoTitleEs: page?.seoTitleEs ?? "",
        seoDescriptionEn: page?.seoDescriptionEn ?? "",
        seoDescriptionEs: page?.seoDescriptionEs ?? "",
        content: page?.content ?? {},
        isActive: page?.isActive ?? true,
        assignments: payload.assignments ?? [],
      });
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "No se pudo cargar la página de Gates.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadPage();
  }, []);

  const updateContent = (key: string, value: unknown) => {
    setForm((current) => current ? { ...current, content: { ...current.content, [key]: value } } : current);
  };

  const uploadImage = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setError("Selecciona una imagen PNG, JPG o WebP.");
      return;
    }
    if (file.size > 12 * 1024 * 1024) {
      setError("La imagen debe pesar menos de 12 MB.");
      return;
    }

    setUploading(true);
    setError("");
    setNotice("");
    try {
      const request = await fetch(adminApiUrl("/admin/storage/uploads/request-url"), {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: file.name,
          size: file.size,
          contentType: file.type,
        }),
      });
      if (request.status === 401) {
        onSessionExpired();
        return;
      }
      if (!request.ok) throw new Error(await readError(request));
      const upload = (await request.json()) as {
        uploadURL: string;
        objectPath: string;
        uploadToken: string;
      };
      const put = await fetch(upload.uploadURL, {
        method: "PUT",
        headers: { "Content-Type": file.type },
        body: file,
      });
      if (!put.ok) throw new Error("No se pudo subir la imagen.");
      const confirm = await fetch(adminApiUrl("/admin/storage/uploads/confirm"), {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          uploadToken: upload.uploadToken,
          objectPath: upload.objectPath,
        }),
      });
      if (confirm.status === 401) {
        onSessionExpired();
        return;
      }
      if (!confirm.ok) throw new Error(await readError(confirm));
      const imageUrl = upload.objectPath.startsWith("/api/")
        ? upload.objectPath
        : adminApiUrl(`/storage${upload.objectPath}`);
      updateContent("heroImageUrl", imageUrl);
      setNotice("Imagen subida. Guarda la página para publicarla.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "No se pudo subir la imagen.");
    } finally {
      setUploading(false);
    }
  };

  const savePage = async () => {
    if (!form) return;
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch(adminApiUrl("/site-content/pages/gates/admin"), {
        method: "PUT",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          pageType: "service",
          nameEn: form.nameEn.trim() || "Custom Iron Gates",
          nameEs: form.nameEs.trim() || "Portones de hierro",
          canonicalPath: form.canonicalPath.trim() || "/gates",
          seoTitleEn: form.seoTitleEn.trim() || null,
          seoTitleEs: form.seoTitleEs.trim() || null,
          seoDescriptionEn: form.seoDescriptionEn.trim() || null,
          seoDescriptionEs: form.seoDescriptionEs.trim() || null,
          content: form.content,
          isActive: form.isActive,
          projects: form.assignments,
        }),
      });
      if (response.status === 401) {
        onSessionExpired();
        return;
      }
      if (!response.ok) throw new Error(await readError(response));
      setNotice("Hero de Gates guardado. La foto y el formulario se actualizarán al recargar la página pública.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "No se pudo guardar la portada.");
    } finally {
      setSaving(false);
    }
  };

  if (loading || !form) {
    return (
      <section className="flex items-center gap-2 border border-[#38342e] bg-[#242321] p-6 text-xs text-[#8a8070]">
        <LoaderCircle className="h-4 w-4 animate-spin" /> Cargando configuración de Gates…
      </section>
    );
  }

  const imageUrl = imageUrlFromContent(form.content);
  const imageAlt = imageAltFromContent(form.content);

  return (
    <section className="space-y-5" data-testid="site-page-management">
      <div className="border border-[#38342e] bg-[#242321] p-5 sm:p-6">
        <div className="flex items-start gap-3">
          <ImageIcon className="mt-0.5 h-5 w-5 shrink-0 text-[#c9a66b]" strokeWidth={1.5} />
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#c9a66b]">Contenido público · /gates</p>
            <h2 className="mt-2 text-base font-semibold text-[#f4ede3]">Portada de Gates</h2>
            <p className="mt-2 max-w-2xl text-xs leading-5 text-[#8a8070]">
              Administra la fotografía del hero de Gates. La composición pública ya incluye la cotización dentro del hero, alineada con la fotografía y con envío real al flujo de consultas.
            </p>
          </div>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-3" aria-label="Estado del hero de Gates">
        {[
          ["01", "Foto real", "Siempre visible; usa respaldo si no hay URL personalizada."],
          ["02", "Cotización integrada", "El formulario vive dentro del hero, no en un bloque separado."],
          ["03", "Composición alineada", "La imagen se estira junto a toda la columna de contenido."],
        ].map(([number, title, description]) => (
          <div key={title} className="border border-[#38342e] bg-[#242321] p-4">
            <div className="font-mono text-[10px] tracking-[0.16em] text-[#c9a66b]">{number}</div>
            <div className="mt-2 text-xs font-semibold text-[#f4ede3]">{title}</div>
            <p className="mt-1 text-[11px] leading-5 text-[#8a8070]">{description}</p>
          </div>
        ))}
      </div>

      {error && (
        <div className="border border-[#b84b43]/60 bg-[#3a2422] px-4 py-3 text-xs text-[#f0b0a9]" role="alert">
          {error}
        </div>
      )}
      {notice && (
        <div className="flex items-center gap-2 border border-[#6d9a73]/60 bg-[#26332a] px-4 py-3 text-xs text-[#b9d6ba]" role="status">
          <Check className="h-4 w-4" /> {notice}
        </div>
      )}

      <div className="border border-[#38342e] bg-[#242321] p-5 sm:p-6">
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
          <div className="space-y-5">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#8a8070]">Imagen principal</p>
               <p className="mt-2 text-xs leading-5 text-[#8a8070]">Sube una nueva imagen o pega una URL pública. Si la dejas vacía, Gates conserva una fotografía real de respaldo: <span className="font-mono text-[#c6bcad]">{GATES_FALLBACK_IMAGE}</span>.</p>
            </div>

            <label className={`flex cursor-pointer items-center justify-center gap-2 border border-dashed border-[#c9a66b] px-4 py-4 text-center text-[10px] font-bold uppercase tracking-[0.14em] text-[#c9a66b] hover:bg-[#c9a66b]/10 ${uploading ? "cursor-wait opacity-50" : ""}`}>
              <Upload className="h-4 w-4" />
              {uploading ? "Subiendo imagen…" : "Seleccionar imagen"}
              <input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={uploadImage} disabled={uploading} />
            </label>

            <label className="block">
              <span className="mb-1.5 block text-[10px] font-bold uppercase tracking-[0.14em] text-[#8a8070]">URL de la imagen</span>
              <input
                value={imageUrl}
                onChange={(event) => updateContent("heroImageUrl", event.target.value)}
                placeholder="/api/storage/objects/... o https://..."
                className="w-full border border-[#38342e] bg-[#1e1b18] px-3 py-2.5 text-xs text-[#f4ede3] outline-none placeholder:text-[#5d574e] focus:border-[#c9a66b]"
              />
            </label>

            {imageUrl && (
              <button
                type="button"
                onClick={() => updateContent("heroImageUrl", "")}
                className="inline-flex items-center gap-2 border border-[#b84b43]/70 px-3 py-2 text-[10px] font-bold uppercase tracking-[0.12em] text-[#d4776f] hover:bg-[#b84b43]/10"
              >
                 <X className="h-3.5 w-3.5" /> Usar fotografía de respaldo
              </button>
            )}

            <label className="block">
              <span className="mb-1.5 block text-[10px] font-bold uppercase tracking-[0.14em] text-[#8a8070]">Texto alternativo</span>
              <input
                value={imageAlt}
                onChange={(event) => updateContent("heroImageAlt", { en: event.target.value, es: event.target.value })}
                placeholder="Portón de hierro personalizado en una entrada residencial"
                className="w-full border border-[#38342e] bg-[#1e1b18] px-3 py-2.5 text-xs text-[#f4ede3] outline-none placeholder:text-[#5d574e] focus:border-[#c9a66b]"
              />
            </label>
          </div>

          <div className="overflow-hidden border border-[#38342e] bg-[#1e1b18]">
            <div className="flex aspect-[4/5] items-center justify-center">
              {imageUrl ? (
                <img src={imageUrl} alt="" className="h-full w-full object-cover" />
              ) : (
                <div className="px-5 text-center text-xs leading-5 text-[#716a5f]">
                  <ImageIcon className="mx-auto mb-3 h-7 w-7" />
                   Se usará la fotografía real de respaldo de Gates.
                </div>
              )}
            </div>
            <div className="border-t border-[#38342e] px-3 py-2 text-[9px] uppercase tracking-[0.12em] text-[#716a5f]">Vista previa</div>
          </div>
        </div>

        <div className="mt-7 flex flex-col gap-3 border-t border-[#38342e] pt-5 sm:flex-row sm:items-center sm:justify-between">
          <label className="flex items-center gap-2 text-xs font-semibold text-[#c6bcad]">
            <input type="checkbox" checked={form.isActive} onChange={(event) => setForm({ ...form, isActive: event.target.checked })} className="h-4 w-4 accent-[#c9a66b]" />
            Página publicada
          </label>
          <button
            type="button"
            onClick={() => void savePage()}
            disabled={saving || uploading}
            className="inline-flex items-center justify-center gap-2 bg-[#c9a66b] px-4 py-3 text-[10px] font-bold uppercase tracking-[0.16em] text-[#1a1714] transition-colors hover:bg-[#d8b97f] disabled:cursor-wait disabled:opacity-50"
          >
            {saving ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            {saving ? "Guardando…" : "Guardar portada"}
          </button>
        </div>
      </div>
    </section>
  );
}