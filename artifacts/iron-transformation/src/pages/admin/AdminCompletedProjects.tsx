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
      mapLatitude: selected.mapLatitude ?? null,
      mapLongitude: selected.mapLongitude ?? null,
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
        toast({ title: "Project saved", description: selected.title });
        refetch();
      },
      onError: (error) => toast({ title: "Could not save map project", description: error.message, variant: "destructive" }),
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
            <Plus className="h-3 w-3" /> Add photo
          </button>
        </div>
        {images.length === 0 && <p className="text-xs text-muted-foreground">No photos added yet.</p>}
        {images.map((url, index) => (
          <div key={`${kind}-${index}`} className="flex items-center gap-2">
            <ImageUploadButton onUploaded={(uploaded) => updateImage(kind, index, uploaded)} />
            <input
              value={url}
              onChange={(event) => updateImage(kind, index, event.target.value)}
              className="h-9 min-w-0 flex-1 border border-border bg-secondary px-3 text-sm"
              placeholder="Upload or paste an image URL"
            />
            <button type="button" onClick={() => removeImage(kind, index)} className="p-2 text-muted-foreground hover:text-destructive" title="Remove photo">
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        ))}
      </div>
    );
  };

  const googleMapsHref = form.googleMapsUrl || (
    form.mapLatitude != null && form.mapLongitude != null
      ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${form.mapLatitude},${form.mapLongitude}`)}`
      : null
  );
  const generatedMapsUrl = form.mapLatitude != null && form.mapLongitude != null
    ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${form.mapLatitude},${form.mapLongitude}`)}`
    : null;

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <div className="mb-3 flex items-center gap-2 text-primary">
            <Map className="h-5 w-5" />
            <span className="text-xs font-bold uppercase tracking-[0.2em]">Installations</span>
          </div>
          <h1 className="font-display text-3xl font-bold uppercase tracking-tight">Completed Projects Map</h1>
          <p className="mt-2 max-w-2xl text-muted-foreground">Mark finished installations, place them on the Florida map, and decide which ones are visible to visitors.</p>
        </div>
        <a href="/portfolio" target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-primary hover:underline">
          View public portfolio <ExternalLink className="h-4 w-4" />
        </a>
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.35fr_.65fr]">
        <div className="space-y-6">
          <div className="border border-border bg-card p-4">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <p className="text-xs font-bold uppercase tracking-widest text-primary">Google Maps real</p>
                <p className="mt-1 text-sm text-muted-foreground">{projects?.filter((p) => p.mapPublished).length ?? 0} published · {projects?.filter((p) => p.installationStatus === "completed").length ?? 0} completed</p>
              </div>
              <span className={`border px-3 py-1 text-[10px] font-bold uppercase tracking-wider ${mapSettings?.enabled ? "border-green-500/30 text-green-400" : "border-border text-muted-foreground"}`}>
                {mapSettings?.enabled ? "Public map on" : "Public map off"}
              </span>
            </div>
            <CompletedProjectsMap projects={projects ?? []} googleMapsApiKey={mapSettings?.googleMapsApiKey} admin />
          </div>

          <div className="border border-border bg-card">
            <div className="border-b border-border px-5 py-4">
              <p className="text-xs font-bold uppercase tracking-widest text-primary">All portfolio projects</p>
            </div>
            <div className="divide-y divide-border">
              {isLoading ? <p className="p-6 text-sm text-muted-foreground">Loading projects…</p> : projects?.length === 0 ? (
                <p className="p-6 text-sm text-muted-foreground">Create a portfolio project first, then return here to map its installation.</p>
              ) : projects?.map((project) => (
                <button key={project.id} type="button" onClick={() => setSelectedId(project.id)} className={`flex w-full items-center gap-4 p-4 text-left transition-colors hover:bg-secondary/50 ${selected?.id === project.id ? "bg-primary/5" : ""}`}>
                  <div className="h-12 w-16 shrink-0 overflow-hidden border border-border bg-secondary">
                    {(project.mapImageUrl || project.afterImages?.[0]) && <img src={project.mapImageUrl || project.afterImages[0]} alt="" className="h-full w-full object-cover" />}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold">{project.mapTitle || project.title}</p>
                    <p className="mt-1 flex items-center gap-1 text-xs text-muted-foreground"><MapPin className="h-3 w-3" /> {project.mapAddress || project.city}</p>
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
              <p>Select a portfolio project to configure it.</p>
            </div>
          ) : (
            <div className="space-y-5">
              <div>
                <p className="text-xs font-bold uppercase tracking-widest text-primary">Completed client project + work pin</p>
                <h2 className="mt-2 font-display text-2xl font-bold uppercase tracking-tight">{selected.title}</h2>
                <p className="mt-2 text-xs leading-5 text-muted-foreground">Save the project to create or update its permanent work pin on your site. The public map only shows projects that you explicitly publish.</p>
              </div>
              <div className="border-b border-border pb-5">
                <p className="mb-4 text-xs font-bold uppercase tracking-widest text-primary">Project information</p>
                <div className="space-y-3">
                  <label className="block space-y-2 text-xs font-bold uppercase tracking-widest">Project title
                    <input value={form.title ?? ""} onChange={(e) => setField("title", e.target.value)} className="h-10 w-full border border-border bg-secondary px-3 text-sm font-normal normal-case tracking-normal" />
                  </label>
                  <div className="grid grid-cols-2 gap-3">
                    <label className="space-y-2 text-xs font-bold uppercase tracking-widest">Service / type
                      <input value={form.type ?? ""} onChange={(e) => setField("type", e.target.value)} className="h-10 w-full border border-border bg-secondary px-3 text-sm font-normal normal-case tracking-normal" placeholder="Gates, railings…" />
                    </label>
                    <label className="space-y-2 text-xs font-bold uppercase tracking-widest">Style
                      <input value={form.style ?? ""} onChange={(e) => setField("style", e.target.value)} className="h-10 w-full border border-border bg-secondary px-3 text-sm font-normal normal-case tracking-normal" />
                    </label>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <label className="space-y-2 text-xs font-bold uppercase tracking-widest">Material
                      <input value={form.material ?? ""} onChange={(e) => setField("material", e.target.value)} className="h-10 w-full border border-border bg-secondary px-3 text-sm font-normal normal-case tracking-normal" />
                    </label>
                    <label className="space-y-2 text-xs font-bold uppercase tracking-widest">City / market
                      <input value={form.city ?? ""} onChange={(e) => setField("city", e.target.value)} className="h-10 w-full border border-border bg-secondary px-3 text-sm font-normal normal-case tracking-normal" />
                    </label>
                  </div>
                  <label className="block space-y-2 text-xs font-bold uppercase tracking-widest">Project description
                    <textarea value={form.description ?? ""} onChange={(e) => setField("description", e.target.value || null)} className="min-h-24 w-full border border-border bg-secondary px-3 py-2 text-sm font-normal normal-case tracking-normal" placeholder="What was installed and what was the result?" />
                  </label>
                  <label className="block space-y-2 text-xs font-bold uppercase tracking-widest">Client need / project story
                    <textarea value={form.challenge ?? ""} onChange={(e) => setField("challenge", e.target.value || null)} className="min-h-20 w-full border border-border bg-secondary px-3 py-2 text-sm font-normal normal-case tracking-normal" placeholder="Describe the design challenge or customer need." />
                  </label>
                  <label className="flex items-center gap-3 border border-border p-3 text-sm">
                    <input type="checkbox" checked={!!form.isAwarded} onChange={(event) => setField("isAwarded", event.target.checked)} className="h-4 w-4 accent-primary" />
                    <span>Featured or award-winning project</span>
                  </label>
                </div>
              </div>
              <label className="block space-y-2 text-xs font-bold uppercase tracking-widest">
                Installation status
                <select value={form.installationStatus ?? "planned"} onChange={(event) => setField("installationStatus", event.target.value as PortfolioMapUpdate["installationStatus"])} className="h-10 w-full border border-border bg-secondary px-3 text-sm font-normal normal-case tracking-normal">
                  <option value="planned">Planned</option>
                  <option value="in_progress">In progress</option>
                  <option value="completed">Completed</option>
                </select>
              </label>
              <div className="border-b border-border pb-5">
                <p className="mb-4 text-xs font-bold uppercase tracking-widest text-primary">Project photos</p>
                <div className="space-y-5">
                  {imageEditor("beforeImages", "Before photos")}
                  {imageEditor("afterImages", "After photos")}
                </div>
              </div>
              <label className="block space-y-2 text-xs font-bold uppercase tracking-widest">
                Completion date
                <input type="date" value={form.completedAt ? form.completedAt.slice(0, 10) : ""} onChange={(event) => setField("completedAt", event.target.value ? `${event.target.value}T12:00:00.000Z` : null)} className="h-10 w-full border border-border bg-secondary px-3 text-sm font-normal normal-case tracking-normal" />
              </label>
              <label className="flex items-center gap-3 border border-border p-3 text-sm">
                <input type="checkbox" checked={!!form.mapPublished} onChange={(event) => setField("mapPublished", event.target.checked)} className="h-4 w-4 accent-primary" />
                <span><strong>Mostrar este trabajo en el mapa público del sitio</strong><small className="mt-1 block text-xs text-muted-foreground">Solo trabajos completados con coordenadas aparecen en el sitio.</small></span>
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="space-y-2 text-xs font-bold uppercase tracking-widest">Latitude<input type="number" step="any" value={form.mapLatitude ?? ""} onChange={(e) => setField("mapLatitude", e.target.value === "" ? null : Number(e.target.value))} className="h-10 w-full border border-border bg-secondary px-3 text-sm font-normal tracking-normal" placeholder="27.9659" /></label>
                <label className="space-y-2 text-xs font-bold uppercase tracking-widest">Longitude<input type="number" step="any" value={form.mapLongitude ?? ""} onChange={(e) => setField("mapLongitude", e.target.value === "" ? null : Number(e.target.value))} className="h-10 w-full border border-border bg-secondary px-3 text-sm font-normal tracking-normal" placeholder="-82.8001" /></label>
              </div>
               <div className="border border-primary/20 bg-primary/5 p-4">
                 <p className="mb-3 text-xs font-bold uppercase tracking-widest text-primary">Public privacy-safe location</p>
                 <p className="mb-4 text-xs leading-5 text-muted-foreground">These fields are shown publicly. Never publish a client’s exact residential address.</p>
                 <div className="space-y-3">
                   <label className="block space-y-2 text-xs font-bold uppercase tracking-widest">Neighborhood
                     <input value={form.mapNeighborhood ?? ""} onChange={(e) => setField("mapNeighborhood", e.target.value || null)} className="h-10 w-full border border-border bg-secondary px-3 text-sm font-normal normal-case tracking-normal" placeholder="Clearwater Beach, Downtown Tampa…" />
                   </label>
                   <label className="block space-y-2 text-xs font-bold uppercase tracking-widest">Partial ZIP code
                     <input inputMode="numeric" maxLength={10} value={form.mapPostalCodePartial ?? ""} onChange={(e) => setField("mapPostalCodePartial", e.target.value.replace(/[^\d-]/g, "").slice(0, 10) || null)} className="h-10 w-full border border-border bg-secondary px-3 text-sm font-normal normal-case tracking-normal" placeholder="337 or 3370" />
                   </label>
                 </div>
               </div>
               <label className="block space-y-2 text-xs font-bold uppercase tracking-widest">Exact client address (private admin record)
                 <input value={form.mapAddress ?? ""} onChange={(e) => setField("mapAddress", e.target.value || null)} className="h-10 w-full border border-border bg-secondary px-3 text-sm font-normal normal-case tracking-normal" placeholder="Stored for administration only; never shown publicly" />
               </label>
              <label className="block space-y-2 text-xs font-bold uppercase tracking-widest">Map title<input value={form.mapTitle ?? ""} onChange={(e) => setField("mapTitle", e.target.value || null)} className="h-10 w-full border border-border bg-secondary px-3 text-sm font-normal normal-case tracking-normal" /></label>
              <label className="block space-y-2 text-xs font-bold uppercase tracking-widest">Map description<textarea value={form.mapDescription ?? ""} onChange={(e) => setField("mapDescription", e.target.value || null)} className="min-h-24 w-full border border-border bg-secondary px-3 py-2 text-sm font-normal normal-case tracking-normal" /></label>
              <div className="space-y-2">
                <label className="block text-xs font-bold uppercase tracking-widest">Map image</label>
                <div className="flex gap-2">
                  <ImageUploadButton onUploaded={(url) => setField("mapImageUrl", url)} />
                  <input value={form.mapImageUrl ?? ""} onChange={(e) => setField("mapImageUrl", e.target.value || null)} className="h-9 min-w-0 flex-1 border border-border bg-secondary px-3 text-sm" placeholder="Upload or paste an image URL" />
                </div>
              </div>
              <label className="block space-y-2 text-xs font-bold uppercase tracking-widest">Enlace manual de Google Maps <span className="font-normal normal-case tracking-normal">(opcional)</span>
                <input type="url" value={form.googleMapsUrl ?? ""} onChange={(e) => setField("googleMapsUrl", e.target.value || null)} className="h-10 w-full border border-border bg-secondary px-3 text-sm font-normal normal-case tracking-normal" placeholder="Déjalo vacío para generarlo con las coordenadas" />
              </label>
               <p className="text-xs leading-5 text-muted-foreground">
                {generatedMapsUrl
                   ? "Al guardar, las coordenadas exactas se conservarán solo para administración; el pin público usará una ubicación redondeada y un enlace aproximado."
                   : "Añade latitud y longitud para generar el pin público aproximado de Google Maps."}
              </p>
              <div className="border-t border-border pt-5">
                 <p className="mb-3 text-xs font-bold uppercase tracking-widest text-primary">SEO de la página pública del trabajo</p>
                <div className="space-y-3">
                 <input value={form.mapSeoTitle ?? ""} onChange={(e) => setField("mapSeoTitle", e.target.value || null)} className="h-10 w-full border border-border bg-secondary px-3 text-sm" placeholder="Ej. Iron Driveway Gate Installation in Tampa | Iron Transformation" />
                   <textarea value={form.mapSeoDescription ?? ""} onChange={(e) => setField("mapSeoDescription", e.target.value || null)} className="min-h-20 w-full border border-border bg-secondary px-3 py-2 text-sm" placeholder="Describe el servicio, la ciudad y el resultado en 1–2 frases." />
                </div>
              </div>
              <button type="button" onClick={save} disabled={updateProject.isPending} className="flex w-full items-center justify-center gap-2 bg-primary px-5 py-3 text-sm font-bold uppercase tracking-widest text-primary-foreground disabled:opacity-50">
                 <Save className="h-4 w-4" /> {updateProject.isPending ? "Saving…" : "Save project + work pin"}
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