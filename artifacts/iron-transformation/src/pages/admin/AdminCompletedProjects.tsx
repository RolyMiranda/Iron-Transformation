import { useEffect, useMemo, useState } from "react";
import { CheckCircle2, ExternalLink, Map, MapPin, RefreshCw, Save, Wrench, XCircle } from "lucide-react";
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
  const { data: projects, isLoading } = useListMapProjectsAdmin();
  const { data: mapSettings } = useGetPublicMapSettings();
  const updateProject = useUpdateMapProject();
  const { toast } = useToast();
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [form, setForm] = useState<PortfolioMapUpdate>({});
  const [googlePublication, setGooglePublication] = useState<{
    status: "not_published" | "published" | "failed";
    errorMessage: string | null;
    publishedAt: string | null;
  } | null>(null);
  const [publishingToGoogle, setPublishingToGoogle] = useState(false);

  const selected = useMemo(
    () => projects?.find((project) => project.id === selectedId) ?? projects?.[0] ?? null,
    [projects, selectedId],
  );

  useEffect(() => {
    if (!selected) return;
    setSelectedId((id) => id ?? selected.id);
    setForm({
      installationStatus: selected.installationStatus as PortfolioMapUpdate["installationStatus"],
      completedAt: selected.completedAt ? selected.completedAt.slice(0, 10) + "T12:00:00.000Z" : null,
      mapPublished: selected.mapPublished,
      mapAddress: selected.mapAddress ?? selected.city,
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

  useEffect(() => {
    if (!selected) {
      setGooglePublication(null);
      return;
    }
    fetch(`${import.meta.env.BASE_URL?.replace(/\/$/, "") || ""}/api/google-business-profile/publication/${selected.id}`, {
      credentials: "include",
    })
      .then((response) => response.ok ? response.json() : null)
      .then((publication) => setGooglePublication(publication))
      .catch(() => setGooglePublication(null));
  }, [selected?.id]);

  const setField = <K extends keyof PortfolioMapUpdate>(key: K, value: PortfolioMapUpdate[K]) =>
    setForm((current) => ({ ...current, [key]: value }));

  const save = () => {
    if (!selected) return;
    updateProject.mutate({ id: selected.id, data: form }, {
      onSuccess: () => toast({ title: "Map project saved", description: selected.title }),
      onError: (error) => toast({ title: "Could not save map project", description: error.message, variant: "destructive" }),
    });
  };

  const publishToGoogle = async () => {
    if (!selected) return;
    setPublishingToGoogle(true);
    try {
      const response = await fetch(`${import.meta.env.BASE_URL?.replace(/\/$/, "") || ""}/api/google-business-profile/publish/${selected.id}`, {
        method: "POST",
        credentials: "include",
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error ?? "Could not publish to Google Business Profile.");
      setGooglePublication(result);
      toast({ title: "Published to Google Business Profile", description: "The project update was accepted by Google." });
    } catch (error) {
      toast({ title: "Could not publish to Google", description: error instanceof Error ? error.message : "Publication failed.", variant: "destructive" });
      const publication = await fetch(`${import.meta.env.BASE_URL?.replace(/\/$/, "") || ""}/api/google-business-profile/publication/${selected.id}`, { credentials: "include" }).then((response) => response.ok ? response.json() : null).catch(() => null);
      setGooglePublication(publication);
    } finally {
      setPublishingToGoogle(false);
    }
  };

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
                <p className="text-xs font-bold uppercase tracking-widest text-primary">Map preview</p>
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
                <p className="text-xs font-bold uppercase tracking-widest text-primary">Map listing</p>
                <h2 className="mt-2 font-display text-2xl font-bold uppercase tracking-tight">{selected.title}</h2>
              </div>
              <label className="block space-y-2 text-xs font-bold uppercase tracking-widest">
                Installation status
                <select value={form.installationStatus ?? "planned"} onChange={(event) => setField("installationStatus", event.target.value as PortfolioMapUpdate["installationStatus"])} className="h-10 w-full border border-border bg-secondary px-3 text-sm font-normal normal-case tracking-normal">
                  <option value="planned">Planned</option>
                  <option value="in_progress">In progress</option>
                  <option value="completed">Completed</option>
                </select>
              </label>
              <label className="block space-y-2 text-xs font-bold uppercase tracking-widest">
                Completion date
                <input type="date" value={form.completedAt ? form.completedAt.slice(0, 10) : ""} onChange={(event) => setField("completedAt", event.target.value ? `${event.target.value}T12:00:00.000Z` : null)} className="h-10 w-full border border-border bg-secondary px-3 text-sm font-normal normal-case tracking-normal" />
              </label>
              <label className="flex items-center gap-3 border border-border p-3 text-sm">
                <input type="checkbox" checked={!!form.mapPublished} onChange={(event) => setField("mapPublished", event.target.checked)} className="h-4 w-4 accent-primary" />
                <span><strong>Publish on public map</strong><small className="mt-1 block text-xs text-muted-foreground">Only completed projects with coordinates are shown.</small></span>
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="space-y-2 text-xs font-bold uppercase tracking-widest">Latitude<input type="number" step="any" value={form.mapLatitude ?? ""} onChange={(e) => setField("mapLatitude", e.target.value === "" ? null : Number(e.target.value))} className="h-10 w-full border border-border bg-secondary px-3 text-sm font-normal tracking-normal" placeholder="27.9659" /></label>
                <label className="space-y-2 text-xs font-bold uppercase tracking-widest">Longitude<input type="number" step="any" value={form.mapLongitude ?? ""} onChange={(e) => setField("mapLongitude", e.target.value === "" ? null : Number(e.target.value))} className="h-10 w-full border border-border bg-secondary px-3 text-sm font-normal tracking-normal" placeholder="-82.8001" /></label>
              </div>
              <label className="block space-y-2 text-xs font-bold uppercase tracking-widest">Public address<input value={form.mapAddress ?? ""} onChange={(e) => setField("mapAddress", e.target.value || null)} className="h-10 w-full border border-border bg-secondary px-3 text-sm font-normal normal-case tracking-normal" placeholder="City or public-facing address" /></label>
              <label className="block space-y-2 text-xs font-bold uppercase tracking-widest">Map title<input value={form.mapTitle ?? ""} onChange={(e) => setField("mapTitle", e.target.value || null)} className="h-10 w-full border border-border bg-secondary px-3 text-sm font-normal normal-case tracking-normal" /></label>
              <label className="block space-y-2 text-xs font-bold uppercase tracking-widest">Map description<textarea value={form.mapDescription ?? ""} onChange={(e) => setField("mapDescription", e.target.value || null)} className="min-h-24 w-full border border-border bg-secondary px-3 py-2 text-sm font-normal normal-case tracking-normal" /></label>
              <div className="space-y-2">
                <label className="block text-xs font-bold uppercase tracking-widest">Map image</label>
                <div className="flex gap-2">
                  <ImageUploadButton onUploaded={(url) => setField("mapImageUrl", url)} />
                  <input value={form.mapImageUrl ?? ""} onChange={(e) => setField("mapImageUrl", e.target.value || null)} className="h-9 min-w-0 flex-1 border border-border bg-secondary px-3 text-sm" placeholder="Upload or paste an image URL" />
                </div>
              </div>
              <label className="block space-y-2 text-xs font-bold uppercase tracking-widest">Google Maps link<input type="url" value={form.googleMapsUrl ?? ""} onChange={(e) => setField("googleMapsUrl", e.target.value || null)} className="h-10 w-full border border-border bg-secondary px-3 text-sm font-normal normal-case tracking-normal" placeholder="https://www.google.com/maps/..." /></label>
              <div className="border-t border-border pt-5">
                <p className="mb-3 text-xs font-bold uppercase tracking-widest text-primary">SEO for this map listing</p>
                <div className="space-y-3">
                  <input value={form.mapSeoTitle ?? ""} onChange={(e) => setField("mapSeoTitle", e.target.value || null)} className="h-10 w-full border border-border bg-secondary px-3 text-sm" placeholder="SEO title" />
                  <textarea value={form.mapSeoDescription ?? ""} onChange={(e) => setField("mapSeoDescription", e.target.value || null)} className="min-h-20 w-full border border-border bg-secondary px-3 py-2 text-sm" placeholder="SEO description" />
                </div>
              </div>
              <button type="button" onClick={save} disabled={updateProject.isPending} className="flex w-full items-center justify-center gap-2 bg-primary px-5 py-3 text-sm font-bold uppercase tracking-widest text-primary-foreground disabled:opacity-50">
                <Save className="h-4 w-4" /> {updateProject.isPending ? "Saving…" : "Save map project"}
              </button>
              <div className="border-t border-border pt-5">
                <div className="mb-3 flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-widest text-primary">Google Business Profile</p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {googlePublication?.status === "published"
                        ? `Published${googlePublication.publishedAt ? ` on ${new Date(googlePublication.publishedAt).toLocaleDateString()}` : ""}`
                        : googlePublication?.status === "failed"
                          ? googlePublication.errorMessage || "Last publication failed."
                          : "Not published yet"}
                    </p>
                  </div>
                  {googlePublication?.status === "published" ? (
                    <CheckCircle2 className="h-4 w-4 text-green-400" />
                  ) : googlePublication?.status === "failed" ? (
                    <XCircle className="h-4 w-4 text-destructive" />
                  ) : null}
                </div>
                <button
                  type="button"
                  onClick={publishToGoogle}
                  disabled={publishingToGoogle || form.installationStatus !== "completed" || googlePublication?.status === "published"}
                  className="flex w-full items-center justify-center gap-2 border border-primary px-5 py-3 text-xs font-bold uppercase tracking-widest text-primary hover:bg-primary/10 disabled:opacity-50"
                >
                  {publishingToGoogle ? <RefreshCw className="h-4 w-4 animate-spin" /> : <ExternalLink className="h-4 w-4" />}
                  {googlePublication?.status === "failed" ? "Retry Google publication" : "Publish to Google"}
                </button>
                <p className="mt-2 text-[11px] text-muted-foreground">
                  Publishes an update on Iron Transformation’s existing verified profile. Use a city or public area, never a private client address.
                </p>
              </div>
              {form.googleMapsUrl && <a href={form.googleMapsUrl} target="_blank" rel="noreferrer" className="flex items-center justify-center gap-2 text-xs font-bold uppercase tracking-widest text-primary hover:underline">Open Google Maps link <ExternalLink className="h-3.5 w-3.5" /></a>}
            </div>
          )}
        </div>
      </div>
      <p className="text-xs text-muted-foreground">Use a neighborhood, city, or public-facing address instead of a private residential address. Google Maps publication is represented by the link for each project; the site map remains the source of truth for all installations.</p>
    </div>
  );
}