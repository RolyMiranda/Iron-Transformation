import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, Building2, CheckCircle2, Copy, Edit3, ExternalLink, Loader2, Map as MapIcon, MapPin, Plus, RefreshCw, Save, Trash2, Wrench } from "lucide-react";
import {
  useGetPublicMapSettings,
  useListMapProjectsAdmin,
  useUpdateMapProject,
  type PortfolioMapUpdate,
  type PortfolioProject,
} from "@workspace/api-client-react";
import CompletedProjectsMap from "@/components/CompletedProjectsMap";
import { ImageUploadButton } from "@/components/admin/ImageUploadButton";
import PortfolioForm from "@/components/admin/PortfolioForm";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { portfolioCoverImage } from "@/lib/portfolioImages";

function publicArea(project: PortfolioProject) {
  return [project.mapNeighborhood, project.mapPostalCodePartial].filter(Boolean).join(", ");
}

function mapIssue(project: PortfolioProject) {
  if (project.installationStatus !== "completed") {
    return { label: "No completado", detail: "Marca el trabajo como completado antes de publicarlo en el mapa." };
  }
  if (!project.city?.trim()) {
    return { label: "Sin ciudad", detail: "Agrega la ciudad de instalación en los datos del proyecto." };
  }
  if (!publicArea(project)) {
    return { label: "Sin área pública", detail: "Agrega un vecindario o ZIP parcial; nunca uses la dirección residencial como área pública." };
  }
  if (project.mapLatitude == null || project.mapLongitude == null) {
    return { label: "Área no localizable", detail: "Prueba con un vecindario o ZIP parcial más específico y guarda de nuevo." };
  }
  return null;
}

type GoogleBusinessProfileStatus = {
  configured: boolean;
  connected: boolean;
  email: string | null;
  accountName: string | null;
  locationName: string | null;
};

type GoogleBusinessProfilePost = {
  projectId: number;
  status: string;
  error: string | null;
  publishedAt: string | null;
};

export default function AdminCompletedProjects() {
  const { data: projects, isLoading, error: projectsError, refetch } = useListMapProjectsAdmin();
  const { data: mapSettings } = useGetPublicMapSettings();
  const updateProject = useUpdateMapProject();
  const { toast } = useToast();
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [form, setForm] = useState<PortfolioMapUpdate>({});
  const [portfolioFormOpen, setPortfolioFormOpen] = useState(false);
  const [portfolioEditing, setPortfolioEditing] = useState<PortfolioProject | null>(null);
  const [portfolioSeed, setPortfolioSeed] = useState<Partial<PortfolioProject> | null>(null);
  const [publishingProjectId, setPublishingProjectId] = useState<number | null>(null);
  const [businessProfile, setBusinessProfile] = useState<GoogleBusinessProfileStatus | null>(null);
  const [businessPosts, setBusinessPosts] = useState<GoogleBusinessProfilePost[]>([]);
  const [businessLoading, setBusinessLoading] = useState(true);
  const [saveFeedback, setSaveFeedback] = useState<{
    kind: "saving" | "success" | "error";
    message: string;
  } | null>(null);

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
      galleryImages: selected.galleryImages ?? [],
      beforeImages: selected.beforeImages ?? [],
      afterImages: selected.afterImages ?? [],
      isAwarded: selected.isAwarded,
      relatedProductId: selected.relatedProductId ?? null,
      installationStatus: selected.installationStatus as PortfolioMapUpdate["installationStatus"],
      completedAt: selected.completedAt ? selected.completedAt.slice(0, 10) + "T12:00:00.000Z" : null,
      mapPublished: selected.mapPublished,
       mapAddress: selected.mapAddress ?? null,
      mapNeighborhood: selected.mapNeighborhood ?? null,
      mapPostalCodePartial: selected.mapPostalCodePartial ?? null,
        mapLatitude: selected.mapLatitude ?? null,
        mapLongitude: selected.mapLongitude ?? null,
      mapTitle: selected.mapTitle ?? selected.title,
      mapDescription: selected.mapDescription ?? selected.description ?? null,
      mapImageUrl: selected.mapImageUrl ?? portfolioCoverImage(selected),
      googleMapsUrl: selected.googleMapsUrl ?? null,
      mapSeoTitle: selected.mapSeoTitle ?? null,
      mapSeoDescription: selected.mapSeoDescription ?? null,
    });
  }, [selected?.id]);

  const loadBusinessProfile = async () => {
    setBusinessLoading(true);
    try {
      const [statusResponse, postsResponse] = await Promise.all([
        fetch("/api/google-business-profile/status", { credentials: "include" }),
        fetch("/api/google-business-profile/posts", { credentials: "include" }),
      ]);
      const statusData = await statusResponse.json();
      const postsData = await postsResponse.json();
      if (!statusResponse.ok) throw new Error(statusData.error || "No se pudo comprobar Google Business Profile.");
      setBusinessProfile(statusData);
      if (postsResponse.ok) setBusinessPosts(postsData.posts || []);
    } catch (error) {
      toast({ title: "No se pudo comprobar Google Business Profile", description: error instanceof Error ? error.message : "Error desconocido.", variant: "destructive" });
    } finally {
      setBusinessLoading(false);
    }
  };

  useEffect(() => {
    void loadBusinessProfile();
  }, []);

  const setField = <K extends keyof PortfolioMapUpdate>(key: K, value: PortfolioMapUpdate[K]) => {
    setSaveFeedback(null);
    const locationChanged = key === "city"
      || key === "mapAddress"
      || key === "mapNeighborhood"
      || key === "mapPostalCodePartial";
    setForm((current) => ({
      ...current,
      [key]: value,
      ...(locationChanged ? { mapLatitude: null, mapLongitude: null } : {}),
    }));
  };

  const saveWithOverrides = (overrides: Partial<PortfolioMapUpdate> = {}) => {
    if (!selected) {
      setSaveFeedback({ kind: "error", message: "Selecciona un proyecto antes de guardarlo." });
      return;
    }
    setSaveFeedback({ kind: "saving", message: "Guardando el proyecto y verificando su ubicación…" });
    updateProject.mutate({ id: selected.id, data: { ...form, ...overrides } }, {
      onSuccess: (savedProject) => {
        setSaveFeedback({ kind: "success", message: "Proyecto guardado. Los cambios ya están aplicados." });
        toast({ title: "Proyecto guardado", description: selected.title });
        setSelectedId(savedProject.id);
        refetch();
      },
      onError: (error) => {
        setSaveFeedback({ kind: "error", message: error.message || "No se pudo guardar el proyecto del mapa." });
        toast({ title: "No se pudo guardar el proyecto del mapa", description: error.message, variant: "destructive" });
      },
    });
  };

  const save = () => saveWithOverrides();

  const openNewProject = () => {
    setPortfolioEditing(null);
    setPortfolioSeed(null);
    setPortfolioFormOpen(true);
  };

  const openFullEdit = () => {
    if (!selected) return;
    setPortfolioEditing(selected);
    setPortfolioSeed(null);
    setPortfolioFormOpen(true);
  };

  const duplicateSelected = () => {
    if (!selected) return;
    setPortfolioEditing(null);
    setPortfolioSeed({
      ...selected,
      title: `${selected.title} — borrador`,
      installationStatus: "planned",
      completedAt: null,
      mapPublished: false,
      mapLatitude: null,
      mapLongitude: null,
      googleMapsUrl: null,
    });
    setPortfolioFormOpen(true);
  };

  const closePortfolioForm = () => {
    setPortfolioFormOpen(false);
    setPortfolioEditing(null);
    setPortfolioSeed(null);
    refetch();
  };

  const publishProjectToBusinessProfile = async (projectId: number) => {
    setPublishingProjectId(projectId);
    try {
      const response = await fetch(`/api/google-business-profile/projects/${projectId}/publish`, {
        method: "POST",
        credentials: "include",
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "No se pudo publicar en Google Business Profile.");
      await Promise.all([refetch(), loadBusinessProfile()]);
      toast({ title: "Proyecto enviado a Google Business Profile", description: "La publicación se creó o se confirmó en la ubicación conectada." });
    } catch (error) {
      toast({ title: "No se pudo publicar en Google Business Profile", description: error instanceof Error ? error.message : "Error desconocido.", variant: "destructive" });
    } finally {
      setPublishingProjectId(null);
    }
  };

  const updateImage = (kind: "galleryImages" | "beforeImages" | "afterImages", index: number, value: string) => {
    const images = [...(form[kind] ?? [])];
    images[index] = value;
    setField(kind, images);
  };

  const addImage = (kind: "galleryImages" | "beforeImages" | "afterImages") =>
    setField(kind, [...(form[kind] ?? []), ""]);

  const removeImage = (kind: "galleryImages" | "beforeImages" | "afterImages", index: number) =>
    setField(kind, (form[kind] ?? []).filter((_, imageIndex) => imageIndex !== index));

  const imageEditor = (kind: "galleryImages" | "beforeImages" | "afterImages", label: string) => {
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
  const publishedCount = projects?.filter((project) => project.mapPublished).length ?? 0;
  const completedCount = projects?.filter((project) => project.installationStatus === "completed").length ?? 0;
  const locatedCount = projects?.filter((project) => project.mapLatitude != null && project.mapLongitude != null).length ?? 0;
  const pendingCount = projects?.filter((project) => mapIssue(project) !== null || !project.mapPublished).length ?? 0;
  const selectedIssue = selected ? mapIssue(selected) : null;
  const googleEligibleProjects = useMemo(
    () => (projects ?? []).filter((project) => project.installationStatus === "completed" && project.mapPublished && mapIssue(project) === null),
    [projects],
  );
  const googlePostsByProject = useMemo(() => {
    const posts = new Map<number, GoogleBusinessProfilePost>();
    for (const post of businessPosts) {
      if (!posts.has(post.projectId)) posts.set(post.projectId, post);
    }
    return posts;
  }, [businessPosts]);
  const businessProfileReady = Boolean(businessProfile?.connected && businessProfile.accountName && businessProfile.locationName);

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <div className="mb-3 flex items-center gap-2 text-primary">
            <MapIcon className="h-5 w-5" />
            <span className="text-xs font-bold uppercase tracking-[0.2em]">Instalaciones</span>
          </div>
           <h1 className="font-display text-3xl font-bold uppercase tracking-tight">Mapa de proyectos terminados</h1>
             <p className="mt-2 max-w-2xl text-muted-foreground">Marca las instalaciones terminadas por dirección, colócalas en el mapa de Florida y decide cuáles son visibles para los visitantes.</p>
        </div>
          <div className="flex flex-wrap items-center gap-3">
            <Button type="button" onClick={openNewProject} className="gap-2 rounded-none uppercase tracking-widest text-xs font-bold">
              <Plus className="h-4 w-4" /> Nuevo trabajo
            </Button>
            <a href="/portfolio" target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-primary hover:underline">
              Ver portafolio público <ExternalLink className="h-4 w-4" />
            </a>
          </div>
      </div>

      <section className="border border-amber-700/40 bg-card">
        <div className="flex flex-col gap-4 border-b border-border p-5 md:flex-row md:items-start md:justify-between">
          <div className="flex gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center bg-amber-500/10"><Building2 className="h-5 w-5 text-amber-700" /></div>
            <div>
              <div className="flex flex-wrap items-center gap-3">
                <h2 className="font-bold uppercase tracking-widest">Publicar en Google Business</h2>
                <span className={`px-2 py-1 text-[10px] font-bold uppercase tracking-widest ${businessProfileReady ? "bg-green-500/10 text-green-700" : "bg-amber-500/10 text-amber-700"}`}>
                  {businessProfileReady ? "Listo para publicar" : "Conexión pendiente"}
                </span>
              </div>
              <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">
                Esta bandeja comprueba automáticamente qué trabajos están completados y visibles en el mapa. Solo esos trabajos aparecen aquí para publicarlos en la ubicación seleccionada.
              </p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-3">
            <span className="text-xs font-bold uppercase tracking-widest text-muted-foreground">{googleEligibleProjects.length} elegibles</span>
            <button type="button" onClick={() => void loadBusinessProfile()} disabled={businessLoading} className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-primary hover:underline disabled:opacity-50">
              <RefreshCw className={`h-4 w-4 ${businessLoading ? "animate-spin" : ""}`} /> Actualizar
            </button>
          </div>
        </div>

        {businessLoading ? (
          <div className="flex items-center gap-3 p-5 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" /> Comprobando conexión y publicaciones…</div>
        ) : (
          <>
            {!businessProfileReady ? (
              <div className="flex flex-col gap-3 border-b border-border p-5 text-sm md:flex-row md:items-center md:justify-between">
                <div>
                  <p className="font-semibold">{businessProfile?.connected ? "Elige una cuenta y ubicación antes de publicar." : "Conecta Google Business Profile antes de publicar."}</p>
                  <p className="mt-1 text-xs leading-5 text-muted-foreground">La publicación usa la cuenta y la ubicación guardadas en Configuración de APIs.</p>
                </div>
                <a href="/admin/api-configuration#google-business-profile" className="inline-flex w-fit items-center gap-2 border border-primary px-4 py-3 text-xs font-bold uppercase tracking-widest text-primary hover:bg-primary/5">
                  Configurar conexión <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </div>
            ) : null}
            {googleEligibleProjects.length === 0 ? (
              <div className="p-5">
                <p className="font-semibold">Todavía no hay trabajos listos para publicar.</p>
                <p className="mt-1 text-sm leading-6 text-muted-foreground">Marca un trabajo como completado, publica su pin en el mapa y asegúrate de que tenga ciudad, área pública e imagen.</p>
              </div>
            ) : (
              <div className="divide-y divide-border">
                {googleEligibleProjects.map((project) => {
              const post = googlePostsByProject.get(project.id);
              const isPublished = post?.status === "published";
              const isPublishing = publishingProjectId === project.id;
              const postSummary = [project.mapTitle || project.title, project.mapDescription || project.description].filter(Boolean).join(" — ");
              const projectImage = project.mapImageUrl || portfolioCoverImage(project);
              return (
                <div key={project.id} className="flex flex-col gap-4 p-5 xl:flex-row xl:items-start xl:justify-between">
                  <div className="flex min-w-0 gap-4">
                    <div className="h-20 w-28 shrink-0 overflow-hidden border border-border bg-secondary">
                      {projectImage ? <img src={projectImage} alt="" className="h-full w-full object-cover" /> : <div className="flex h-full items-center justify-center text-muted-foreground"><MapPin className="h-5 w-5" /></div>}
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-semibold">{project.mapTitle || project.title}</h3>
                        {isPublished ? <span className="inline-flex items-center gap-1 bg-green-500/10 px-2 py-1 text-[10px] font-bold uppercase tracking-widest text-green-700"><CheckCircle2 className="h-3 w-3" /> Publicado</span> : post?.status === "failed" ? <span className="bg-red-500/10 px-2 py-1 text-[10px] font-bold uppercase tracking-widest text-red-700">Reintentar</span> : post?.status === "pending" ? <span className="bg-amber-500/10 px-2 py-1 text-[10px] font-bold uppercase tracking-widest text-amber-700">Pendiente</span> : null}
                      </div>
                      <p className="mt-1 flex items-center gap-1 text-xs text-muted-foreground"><MapPin className="h-3 w-3" /> {[project.mapNeighborhood, project.city, project.mapPostalCodePartial].filter(Boolean).join(", ")}</p>
                      <p className="mt-2 line-clamp-2 max-w-3xl text-sm leading-5 text-muted-foreground">{postSummary || "Se enviará el título del proyecto junto con el enlace público."}</p>
                      <p className="mt-2 text-[10px] font-bold uppercase tracking-widest text-primary">Incluye título · descripción · imagen · enlace al proyecto</p>
                      {post?.status === "failed" && post.error ? <p className="mt-2 text-xs text-red-700">{post.error}</p> : null}
                    </div>
                  </div>
                  <div className="flex shrink-0 flex-wrap gap-2 xl:pt-1">
                    <button type="button" onClick={() => setSelectedId(project.id)} className="border border-border px-3 py-3 text-[10px] font-bold uppercase tracking-widest text-muted-foreground hover:text-foreground">Revisar información</button>
                    {!isPublished ? <button type="button" onClick={() => void publishProjectToBusinessProfile(project.id)} disabled={isPublishing || publishingProjectId !== null} className="inline-flex items-center justify-center gap-2 bg-amber-700 px-4 py-3 text-[10px] font-bold uppercase tracking-widest text-white disabled:opacity-50">{isPublishing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Building2 className="h-4 w-4" />}{isPublishing ? "Publicando…" : post?.status === "failed" ? "Reintentar publicación" : "Publicar ahora"}</button> : null}
                  </div>
                </div>
              );
                })}
              </div>
            )}
          </>
        )}
      </section>

       <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
         {[
           ["Publicados", publishedCount, "text-primary"],
           ["Completados", completedCount, "text-green-400"],
           ["Ubicados", locatedCount, "text-sky-400"],
           ["Pendientes", pendingCount, "text-amber-400"],
         ].map(([label, count, color]) => (
           <div key={label as string} className="border border-border bg-card p-4">
             <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">{label}</p>
             <p className={`mt-2 font-display text-3xl font-bold ${color}`}>{count}</p>
           </div>
         ))}
       </div>

      <div className="grid gap-6 xl:grid-cols-[1.35fr_.65fr]">
        <div className="space-y-6">
          <div className="border border-border bg-card p-4">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <p className="text-xs font-bold uppercase tracking-widest text-primary">Publicaciones de trabajos</p>
                <p className="mt-1 text-sm text-muted-foreground">{publishedCount} publicados · {completedCount} completados · {locatedCount} ubicados</p>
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
               {isLoading ? <p className="p-6 text-sm text-muted-foreground">Cargando proyectos…</p> : projectsError ? (
                 <div className="space-y-3 p-6 text-sm text-destructive" role="alert">
                   <p>No se pudieron cargar los proyectos del mapa: {projectsError instanceof Error ? projectsError.message : "Error del servidor."}</p>
                   <Button type="button" variant="outline" onClick={() => void refetch()} className="gap-2 rounded-none"><RefreshCw className="h-4 w-4" /> Reintentar</Button>
                 </div>
               ) : projects?.length === 0 ? (
                 <p className="p-6 text-sm text-muted-foreground">Crea primero un proyecto del portafolio y luego vuelve aquí para ubicar su instalación.</p>
              ) : projects?.map((project) => (
                <button key={project.id} type="button" onClick={() => setSelectedId(project.id)} className={`flex w-full items-center gap-4 p-4 text-left transition-colors hover:bg-secondary/50 ${selected?.id === project.id ? "bg-primary/5" : ""}`}>
                  <div className="h-12 w-16 shrink-0 overflow-hidden border border-border bg-secondary">
                    {(project.mapImageUrl || portfolioCoverImage(project)) && <img src={project.mapImageUrl || portfolioCoverImage(project)!} alt="" className="h-full w-full object-cover" />}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold">{project.mapTitle || project.title}</p>
                <p className="mt-1 flex items-center gap-1 text-xs text-muted-foreground"><MapPin className="h-3 w-3" /> {[project.mapNeighborhood, project.city].filter(Boolean).join(", ")}</p>
                  </div>
                  <span className={`shrink-0 text-[10px] font-bold uppercase tracking-wider ${project.installationStatus === "completed" ? "text-green-400" : "text-muted-foreground"}`}>
                    {project.installationStatus.replace("_", " ")}
                  </span>
                   {mapIssue(project) && <AlertTriangle className="h-4 w-4 shrink-0 text-amber-400" aria-label={mapIssue(project)?.label} />}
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
                  <div className="mt-4 flex flex-wrap gap-2">
                    <Button type="button" variant="outline" onClick={openFullEdit} className="h-9 gap-2 rounded-none text-[10px] font-bold uppercase tracking-wider">
                      <Edit3 className="h-3.5 w-3.5" /> Editar todos los campos
                    </Button>
                    <Button type="button" variant="outline" onClick={duplicateSelected} className="h-9 gap-2 rounded-none text-[10px] font-bold uppercase tracking-wider">
                      <Copy className="h-3.5 w-3.5" /> Duplicar como borrador
                    </Button>
                  </div>
              </div>
               {selectedIssue && (
                 <div className="flex gap-3 border border-amber-500/30 bg-amber-500/10 p-3 text-xs">
                   <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
                   <div><p className="font-bold text-amber-300">{selectedIssue.label}</p><p className="mt-1 leading-5 text-muted-foreground">{selectedIssue.detail}</p></div>
                 </div>
               )}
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
                  {imageEditor("galleryImages", "Galería principal / portada")}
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
               <div className="grid gap-2 sm:grid-cols-2">
                 <button type="button" onClick={save} disabled={updateProject.isPending} className="flex w-full items-center justify-center gap-2 bg-primary px-5 py-3 text-sm font-bold uppercase tracking-widest text-primary-foreground disabled:opacity-50 sm:col-span-2">
                   <Save className="h-4 w-4" /> {updateProject.isPending ? "Guardando…" : "Guardar proyecto + pin de trabajo"}
                 </button>
                 <button type="button" onClick={() => saveWithOverrides({ mapPublished: true })} disabled={updateProject.isPending || selected.mapPublished} className="border border-primary px-3 py-3 text-[10px] font-bold uppercase tracking-widest text-primary disabled:opacity-40">
                   Publicar / reactivar pin
                 </button>
                 <button type="button" onClick={() => saveWithOverrides({ mapPublished: false })} disabled={updateProject.isPending || !selected.mapPublished} className="border border-border px-3 py-3 text-[10px] font-bold uppercase tracking-widest text-muted-foreground disabled:opacity-40">
                   Despublicar / quitar del mapa
                 </button>
               </div>
                {saveFeedback && (
                  <p
                    aria-live="polite"
                    role={saveFeedback.kind === "error" ? "alert" : "status"}
                    className={`border p-3 text-xs leading-5 ${
                      saveFeedback.kind === "error"
                        ? "border-destructive/30 bg-destructive/5 text-destructive"
                        : saveFeedback.kind === "success"
                          ? "border-primary/30 bg-primary/5 text-primary"
                          : "border-border bg-secondary text-muted-foreground"
                    }`}
                  >
                    {saveFeedback.message}
                  </p>
                )}
              <p className="mt-3 text-xs leading-5 text-muted-foreground">La publicación en Google Business se gestiona desde la bandeja superior, que solo muestra trabajos completados y visibles en el mapa.</p>
              {googleMapsHref && <a href={googleMapsHref} target="_blank" rel="noreferrer" className="flex items-center justify-center gap-2 text-xs font-bold uppercase tracking-widest text-primary hover:underline">Abrir este trabajo en Google Maps <ExternalLink className="h-3.5 w-3.5" /></a>}
            </div>
          )}
        </div>
      </div>
       <p className="text-xs text-muted-foreground">Cada registro guardado crea un pin permanente dentro del mapa público de tu sitio. Los visitantes solo reciben ciudad, vecindario, ZIP parcial y una ubicación aproximada; la dirección y coordenadas exactas quedan privadas para administración.</p>
       <PortfolioForm
         open={portfolioFormOpen}
         onClose={closePortfolioForm}
         project={portfolioEditing}
         initialValues={portfolioSeed}
         mapMode
         onSaved={(savedProject) => {
           setSelectedId(savedProject.id);
           refetch();
         }}
        onPublishToGoogleBusiness={publishProjectToBusinessProfile}
       />
    </div>
  );
}