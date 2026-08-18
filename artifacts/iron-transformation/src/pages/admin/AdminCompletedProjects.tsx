import { useEffect, useMemo, useState } from "react";
import { CheckCircle2, ExternalLink, Map, MapPin, Plus, Save, Trash2, Wrench } from "lucide-react";
import {
  useGetPublicMapSettings,
  useListMapProjectsAdmin,
  useUpdateMapProject,
  type PortfolioMapUpdate,
} from "@workspace/api-client-react";
import CompletedProjectsMap from "@/components/CompletedProjectsMap";
import { ImageUploadButton } from "@/components/admin/ImageUploadButton";
import { useToast } from "@/hooks/use-toast";

export default function AdminCompletedProjects() {
  const { data: projects, isLoading, refetch } = useListMapProjectsAdmin();
  const { data: mapSettings } = useGetPublicMapSettings();
  const updateProject = useUpdateMapProject();
  const { toast } = useToast();
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [form, setForm] = useState<PortfolioMapUpdate>({});

  const selected = useMemo(
    () => projects?.find((project) => project.id === selectedId) ?? projects?.[0] ?? null,
    [projects, selectedId],
  );

  useEffect(() => {
    if (!selected) return;
    setSelectedId((id) => id ?? selected.id);
    setForm({
      title: selected.title,
      type: selected.type,
      style: selected.style,
      material: selected.material,
      city: selected.city,
      description: selected.description ?? "",
      challenge: selected.challenge ?? "",
      beforeImages: selected.beforeImages ?? [],
      afterImages: selected.afterImages ?? [],
      isAwarded: selected.isAwarded,
      relatedProductId: selected.relatedProductId ?? null,
      installationStatus: selected.installationStatus as PortfolioMapUpdate["installationStatus"],
      completedAt: selected.completedAt ? selected.completedAt.slice(0, 10) + "T12:00:00.000Z" : null,
      mapPublished: selected.mapPublished,
      mapAddress: selected.mapAddress ?? selected.city,
      mapNeighborhood: selected.mapNeighborhood ?? null,
      mapPostalCodePartial: selected.mapPostalCodePartial ?? null,
       mapLatitude: null,
       mapLongitude: null,
      mapTitle: selected.mapTitle ?? selected.title,
      mapDescription: selected.mapDescription ?? selected.description ?? null,
      mapImageUrl: selected.mapImageUrl ?? selected.afterImages?.[0] ?? null,
      googleMapsUrl: selected.googleMapsUrl ?? null,
      mapSeoTitle: selected.mapSeoTitle ?? null,
      mapSeoDescription: selected.mapSeoDescription ?? null,
    });
  }, [selected?.id]);

  const setField = <K extends keyof PortfolioMapUpdate>(key: K, value: PortfolioMapUpdate[K]) =>
    setForm((current) => ({ ...current, [key]: value }));

  const save = () => {
    if (!selected) return;
    updateProject.mutate({ id: selected.id, data: form }, {
        onSuccess: () => {
          toast({ title: "Proyecto guardado", description: selected.title });
        refetch();
      },
      onError: (error) => toast({ title: "No se pudo guardar el proyecto del mapa", description: error.message, variant: "destructive" }),
    });
  };

  const updateImage = (kind: "beforeImages" | "afterImages", index: number, value: string) => {
    const images = [...(form[kind] ?? [])];
    images[index] = value;
    setField(kind, images);
  };

  const addImage = (kind: "beforeImages" | "afterImages") =>
    setField(kind, [...(form[kind] ?? []), ""]);

  const removeImage = (kind: "beforeImages" | "afterImages", index: number) =>
    setField(kind, (form[kind] ?? []).filter((_, imageIndex) => imageIndex !== index));

  const imageEditor = (kind: "beforeImages" | "afterImages", label: string) => {
    const images = form[kind] ?? [];
    return (
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <label className="text-xs font-bold uppercase tracking-widest">{label}</label>
          <button type="button" onClick={() => addImage(kind)} className="inline-flex items-center gap-1 text-xs font-bold uppercase tracking-widest text-primary hover:underline">
            <Plus className="h-3 w-3" /> Agregar foto
          </button>
        </div>
        {images.length === 0 && <p className="text-xs text-muted-foreground">Todavía no hay fotos agregadas.</p>}
        {images.map((url, index) => (
          <div key={`${kind}-${index}`} className="flex items-center gap-2">
            <ImageUploadButton onUploaded={(uploaded) => updateImage(kind, index, uploaded)} />
            <input
              value={url}
              onChange={(event) => updateImage(kind, index, event.target.value)}
              className="h-9 min-w-0 flex-1 border border-border bg-secondary px-3 text-sm"
              placeholder="Sube o pega la URL de una imagen"
            />
            <button type="button" onClick={() => removeImage(kind, index)} className="p-2 text-muted-foreground hover:text-destructive" title="Eliminar foto">
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        ))}
      </div>
    );
  };

  const publicLocation = [form.mapNeighborhood, form.city, form.mapPostalCodePartial].filter(Boolean).join(", ");
  const googleMapsHref = publicLocation
    ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(publicLocation)}`
    : null;

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <div className="mb-3 flex items-center gap-2 text-primary">
            <Map className="h-5 w-5" />
            <span className="text-xs font-bold uppercase tracking-[0.2em]">Instalaciones</span>
          </div>
           <h1 className="font-display text-3xl font-bold uppercase tracking-tight">Mapa de proyectos terminados</h1>
             <p className="mt-2 max-w-2xl text-muted-foreground">Marca las instalaciones terminadas por dirección, colócalas en el mapa de Florida y decide cuáles son visibles para los visitantes.</p>
        </div>
          <a href="/portfolio" target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-primary hover:underline">
           Ver portafolio público <ExternalLink className="h-4 w-4" />
        </a>
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.35fr_.65fr]">
        <div className="space-y-6">
          <div className="border border-border bg-card p-4">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <p className="text-xs font-bold uppercase tracking-widest text-primary">Mapa de trabajos</p>
                <p className="mt-1 text-sm text-muted-foreground">{projects?.filter((p) => p.mapPublished).length ?? 0} published · {projects?.filter((p) => p.installationStatus === "completed").length ?? 0} completed</p>
              </div>
               <span className={`border px-3 py-1 text-[10px] font-bold uppercase tracking-wider ${mapSettings?.enabled ? "border-green-500/30 text-green-400" : "border-border text-muted-foreground"}`}>
                 {mapSettings?.enabled ? "Mapa público activado" : "Mapa público desactivado"}
              </span>
            </div>
             <CompletedProjectsMap projects={projects ?? []} admin />
          </div>

          <div className="border border-border bg-card">
            <div className="border-b border-border px-5 py-4">
               <p className="text-xs font-bold uppercase tracking-widest text-primary">Todos los proyectos del portafolio</p>
            </div>
            <div className="divide-y divide-border">
               {isLoading ? <p className="p-6 text-sm text-muted-foreground">Cargando proyectos…</p> : projects?.length === 0 ? (
                 <p className="p-6 text-sm text-muted-foreground">Crea primero un proyecto del portafolio y luego vuelve aquí para ubicar su instalación.</p>
              ) : projects?.map((project) => (
                <button key={project.id} type="button" onClick={() => setSelectedId(project.id)} className={`flex w-full items-center gap-4 p-4 text-left transition-colors hover:bg-secondary/50 ${selected?.id === project.id ? "bg-primary/5" : ""}`}>
                  <div className="h-12 w-16 shrink-0 overflow-hidden border border-border bg-secondary">
                    {(project.mapImageUrl || project.afterImages?.[0]) && <img src={project.mapImageUrl || project.afterImages[0]} alt="" className="h-full w-full object-cover" />}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold">{project.mapTitle || project.title}</p>
                <p className="mt-1 flex items-center gap-1 text-xs text-muted-foreground"><MapPin className="h-3 w-3" /> {[project.mapNeighborhood, project.city].filter(Boolean).join(", ")}</p>
                  </div>
                  <span className={`shrink-0 text-[10px] font-bold uppercase tracking-wider ${project.installationStatus === "completed" ? "text-green-400" : "text-muted-foreground"}`}>
                    {project.installationStatus.replace("_", " ")}
                  </span>
                  {project.mapPublished && <CheckCircle2 className="h-4 w-4 shrink-0 text-primary" />}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="border border-border bg-card p-5">
          {!selected ? (
            <div className="flex min-h-96 flex-col items-center justify-center text-center text-muted-foreground">
              <Wrench className="mb-3 h-8 w-8 text-primary/60" />
              <p>Selecciona un proyecto del portafolio para configurarlo.</p>
            </div>
          ) : (
            <div className="space-y-5">
              <div>
               <p className="text-xs font-bold uppercase tracking-widest text-primary">Proyecto completado del cliente + pin de trabajo</p>
                <h2 className="mt-2 font-display text-2xl font-bold uppercase tracking-tight">{selected.title}</h2>
                 <p className="mt-2 text-xs leading-5 text-muted-foreground">Guarda el proyecto para geocodificar su área pública y crear o actualizar su pin permanente. El mapa público solo muestra los proyectos que publiques explícitamente.</p>
              </div>
              <div className="border-b border-border pb-5">
                 <p className="mb-4 text-xs font-bold uppercase tracking-widest text-primary">Información del proyecto</p>
                <div className="space-y-3">
                   <label className="block space-y-2 text-xs font-bold uppercase tracking-widest">Título del proyecto
                    <input value={form.title ?? ""} onChange={(e) => setField("title", e.target.value)} className="h-10 w-full border border-border bg-secondary px-3 text-sm font-normal normal-case tracking-normal" />
                  </label>
                  <div className="grid grid-cols-2 gap-3">
                     <label className="space-y-2 text-xs font-bold uppercase tracking-widest">Servicio / tipo
                       <input value={form.type ?? ""} onChange={(e) => setField("type", e.target.value)} className="h-10 w-full border border-border bg-secondary px-3 text-sm font-normal normal-case tracking-normal" placeholder="Portones, barandales…" />
                    </label>
                     <label className="space-y-2 text-xs font-bold uppercase tracking-widest">Estilo
                      <input value={form.style ?? ""} onChange={(e) => setField("style", e.target.value)} className="h-10 w-full border border-border bg-secondary px-3 text-sm font-normal normal-case tracking-normal" />
                    </label>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                     <label className="space-y-2 text-xs font-bold uppercase tracking-widest">Material
                      <input value={form.material ?? ""} onChange={(e) => setField("material", e.target.value)} className="h-10 w-full border border-border bg-secondary px-3 text-sm font-normal normal-case tracking-normal" />
                    </label>
                     <label className="space-y-2 text-xs font-bold uppercase tracking-widest">Ciudad / mercado
                      <input value={form.city ?? ""} onChange={(e) => setField("city", e.target.value)} className="h-10 w-full border border-border bg-secondary px-3 text-sm font-normal normal-case tracking-normal" />
                    </label>
                  </div>
                   <label className="block space-y-2 text-xs font-bold uppercase tracking-widest">Descripción del proyecto
                     <textarea value={form.description ?? ""} onChange={(e) => setField("description", e.target.value || null)} className="min-h-24 w-full border border-border bg-secondary px-3 py-2 text-sm font-normal normal-case tracking-normal" placeholder="¿Qué se instaló y cuál fue el resultado?" />
                  </label>
                   <label className="block space-y-2 text-xs font-bold uppercase tracking-widest">Necesidad del cliente / historia del proyecto
                     <textarea value={form.challenge ?? ""} onChange={(e) => setField("challenge", e.target.value || null)} className="min-h-20 w-full border border-border bg-secondary px-3 py-2 text-sm font-normal normal-case tracking-normal" placeholder="Describe el reto de diseño o la necesidad del cliente." />
                  </label>
                  <label className="flex items-center gap-3 border border-border p-3 text-sm">
                    <input type="checkbox" checked={!!form.isAwarded} onChange={(event) => setField("isAwarded", event.target.checked)} className="h-4 w-4 accent-primary" />
                     <span>Proyecto destacado o premiado</span>
                  </label>
                </div>
              </div>
              <label className="block space-y-2 text-xs font-bold uppercase tracking-widest">
                 Estado de instalación
                <select value={form.installationStatus ?? "planned"} onChange={(event) => setField("installationStatus", event.target.value as PortfolioMapUpdate["installationStatus"])} className="h-10 w-full border border-border bg-secondary px-3 text-sm font-normal normal-case tracking-normal">
                   <option value="planned">Planeado</option>
                   <option value="in_progress">En progreso</option>
                   <option value="completed">Completado</option>
                </select>
              </label>
              <div className="border-b border-border pb-5">
                 <p className="mb-4 text-xs font-bold uppercase tracking-widest text-primary">Fotos del proyecto</p>
                <div className="space-y-5">
                 {imageEditor("beforeImages", "Fotos del antes")}
                 {imageEditor("afterImages", "Fotos del después")}
                </div>
              </div>
              <label className="block space-y-2 text-xs font-bold uppercase tracking-widest">
                 Fecha de finalización
                <input type="date" value={form.completedAt ? form.completedAt.slice(0, 10) : ""} onChange={(event) => setField("completedAt", event.target.value ? `${event.target.value}T12:00:00.000Z` : null)} className="h-10 w-full border border-border bg-secondary px-3 text-sm font-normal normal-case tracking-normal" />
              </label>
              <label className="flex items-center gap-3 border border-border p-3 text-sm">
                <input type="checkbox" checked={!!form.mapPublished} onChange={(event) => setField("mapPublished", event.target.checked)} className="h-4 w-4 accent-primary" />
                  <span><strong>Mostrar este trabajo en el mapa público del sitio</strong><small className="mt-1 block text-xs text-muted-foreground">Solo los trabajos completados con un área pública localizable aparecen en el sitio.</small></span>
              </label>
               <div className="border border-primary/20 bg-primary/5 p-4">
                  <p className="mb-3 text-xs font-bold uppercase tracking-widest text-primary">Ubicación pública segura para privacidad</p>
                  <p className="mb-4 text-xs leading-5 text-muted-foreground">Estos campos se muestran públicamente y se usan para ubicar el pin aproximado. Nunca publiques la dirección residencial exacta de un cliente.</p>
                 <div className="space-y-3">
                    <label className="block space-y-2 text-xs font-bold uppercase tracking-widest">Vecindario
                      <input value={form.mapNeighborhood ?? ""} onChange={(e) => setField("mapNeighborhood", e.target.value || null)} className="h-10 w-full border border-border bg-secondary px-3 text-sm font-normal normal-case tracking-normal" placeholder="Clearwater Beach, Downtown Tampa…" />
                   </label>
                    <label className="block space-y-2 text-xs font-bold uppercase tracking-widest">ZIP parcial
                      <input inputMode="numeric" maxLength={10} value={form.mapPostalCodePartial ?? ""} onChange={(e) => setField("mapPostalCodePartial", e.target.value.replace(/[^\d-]/g, "").slice(0, 10) || null)} className="h-10 w-full border border-border bg-secondary px-3 text-sm font-normal normal-case tracking-normal" placeholder="337 o 3370" />
                   </label>
                 </div>
               </div>
                <label className="block space-y-2 text-xs font-bold uppercase tracking-widest">Dirección exacta del cliente (registro privado de administración)
                  <input value={form.mapAddress ?? ""} onChange={(e) => setField("mapAddress", e.target.value || null)} className="h-10 w-full border border-border bg-secondary px-3 text-sm font-normal normal-case tracking-normal" placeholder="Se guarda solo para administración; nunca se muestra públicamente" />
               </label>
               <label className="block space-y-2 text-xs font-bold uppercase tracking-widest">Título del mapa<input value={form.mapTitle ?? ""} onChange={(e) => setField("mapTitle", e.target.value || null)} className="h-10 w-full border border-border bg-secondary px-3 text-sm font-normal normal-case tracking-normal" /></label>
               <label className="block space-y-2 text-xs font-bold uppercase tracking-widest">Descripción del mapa<textarea value={form.mapDescription ?? ""} onChange={(e) => setField("mapDescription", e.target.value || null)} className="min-h-24 w-full border border-border bg-secondary px-3 py-2 text-sm font-normal normal-case tracking-normal" /></label>
              <div className="space-y-2">
                 <label className="block text-xs font-bold uppercase tracking-widest">Imagen del mapa</label>
                <div className="flex gap-2">
                  <ImageUploadButton onUploaded={(url) => setField("mapImageUrl", url)} />
                   <input value={form.mapImageUrl ?? ""} onChange={(e) => setField("mapImageUrl", e.target.value || null)} className="h-9 min-w-0 flex-1 border border-border bg-secondary px-3 text-sm" placeholder="Sube o pega una URL de imagen" />
                </div>
              </div>
               <p className="text-xs leading-5 text-muted-foreground">
                   {publicLocation
                     ? "Al guardar, el servidor convertirá esta área pública en una ubicación técnica aproximada. El enlace de Google Maps también se generará desde esta dirección pública."
                     : "Agrega ciudad y vecindario o ZIP parcial para generar el pin y el enlace de Google Maps."}
              </p>
              <div className="border-t border-border pt-5">
                  <p className="mb-3 text-xs font-bold uppercase tracking-widest text-primary">SEO de la página pública del trabajo</p>
                <div className="space-y-3">
                    <input value={form.mapSeoTitle ?? ""} onChange={(e) => setField("mapSeoTitle", e.target.value || null)} className="h-10 w-full border border-border bg-secondary px-3 text-sm" placeholder="Ej. Instalación de portón de entrada en Tampa | Iron Transformation" />
                    <textarea value={form.mapSeoDescription ?? ""} onChange={(e) => setField("mapSeoDescription", e.target.value || null)} className="min-h-20 w-full border border-border bg-secondary px-3 py-2 text-sm" placeholder="Describe el servicio, la ciudad y el resultado en 1–2 frases." />
                </div>
              </div>
              <button type="button" onClick={save} disabled={updateProject.isPending} className="flex w-full items-center justify-center gap-2 bg-primary px-5 py-3 text-sm font-bold uppercase tracking-widest text-primary-foreground disabled:opacity-50">
                  <Save className="h-4 w-4" /> {updateProject.isPending ? "Guardando…" : "Guardar proyecto + pin de trabajo"}
              </button>
              {googleMapsHref && <a href={googleMapsHref} target="_blank" rel="noreferrer" className="flex items-center justify-center gap-2 text-xs font-bold uppercase tracking-widest text-primary hover:underline">Abrir este trabajo en Google Maps <ExternalLink className="h-3.5 w-3.5" /></a>}
            </div>
          )}
        </div>
      </div>
       <p className="text-xs text-muted-foreground">Cada registro guardado crea un pin permanente dentro del mapa público de tu sitio. Los visitantes solo reciben ciudad, vecindario, ZIP parcial y una ubicación aproximada; la dirección y coordenadas exactas quedan privadas para administración.</p>
    </div>
  );
}