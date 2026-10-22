import { useCallback, useEffect, useState } from "react";
import { Camera, CheckCircle2, ClipboardList, MapPin, Plus, RefreshCw, Wrench } from "lucide-react";
import { adminApiUrl } from "@/lib/admin-api";
import { Button } from "@workspace/iron-transformation-design-system/components/ui/button";
import { Badge } from "@workspace/iron-transformation-design-system/components/ui/badge";
import { Checkbox } from "@workspace/iron-transformation-design-system/components/ui/checkbox";
import { Input } from "@workspace/iron-transformation-design-system/components/ui/input";
import { Progress } from "@workspace/iron-transformation-design-system/components/ui/progress";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@workspace/iron-transformation-design-system/components/ui/select";
import { Textarea } from "@workspace/iron-transformation-design-system/components/ui/textarea";

type Project = { id: number; projectNumber: string; workOrder: string | null; projectTitle: string | null; customerName: string | null; city: string | null; status: string; siteAddress: string | null };
type Media = { id: number; originalFilename: string; contentType: string; createdAt: string };
type Event = { id: number; eventType: string; status: string; notes: string | null; eventAt: string; createdByName: string; media: Media[] };
type Job = { id: number; jobNumber: string; projectDossierId: number | null; projectTitle: string; customerName: string | null; siteAddress: string | null; scheduledAt: string | null; status: string; checklist: { id: string; label: string; checked: boolean; note: string | null }[]; timeline: Event[] };

const statuses = [
  ["scheduled", "Programado"],
  ["en_route", "En camino"],
  ["arrived", "En sitio"],
  ["in_progress", "Montaje iniciado"],
  ["paused", "Pausado"],
  ["blocked", "Bloqueado"],
  ["completed", "Completado"],
] as const;

async function jsonRequest<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(adminApiUrl(path), { credentials: "include", ...init });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload.error ?? "No se pudo completar la operación.");
  return payload as T;
}

function statusLabel(status: string) {
  return statuses.find(([value]) => value === status)?.[1] ?? status;
}

function formatDate(date: string) {
  return new Date(date).toLocaleString("es-US", { dateStyle: "medium", timeStyle: "short" });
}

export default function InstallerModule({ onSessionExpired }: { onSessionExpired: () => void }) {
  const [jobs, setJobs] = useState<Job[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [selectedJobId, setSelectedJobId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [showCreate, setShowCreate] = useState(false);
  const [projectDossierId, setProjectDossierId] = useState("");
  const [projectTitle, setProjectTitle] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [siteAddress, setSiteAddress] = useState("");
  const [eventStatus, setEventStatus] = useState<Job["status"]>("arrived");
  const [eventNotes, setEventNotes] = useState("");
  const [cameraFiles, setCameraFiles] = useState<File[]>([]);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [jobResponse, projectResponse] = await Promise.all([
        jsonRequest<{ items: Job[] }>("/installer/jobs"),
        jsonRequest<{ items: Project[] }>("/installer/projects"),
      ]);
      setJobs(jobResponse.items);
      setProjects(projectResponse.items);
      setSelectedJobId((current) => current && jobResponse.items.some((item) => item.id === current) ? current : jobResponse.items[0]?.id ?? null);
    } catch (loadError) {
      if (loadError instanceof Error && loadError.message.includes("Authentication")) onSessionExpired();
      else setError(loadError instanceof Error ? loadError.message : "No se pudieron cargar los montajes.");
    } finally {
      setLoading(false);
    }
  }, [onSessionExpired]);

  useEffect(() => { void load(); }, [load]);

  const selectedJob = jobs.find((job) => job.id === selectedJobId) ?? null;
  const checkedCount = selectedJob?.checklist.filter((item) => item.checked).length ?? 0;
  const checklistProgress = selectedJob?.checklist.length ? checkedCount / selectedJob.checklist.length * 100 : 0;

  const createJob = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      const created = await jsonRequest<Job>("/installer/jobs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(projectDossierId
          ? { projectDossierId: Number(projectDossierId) }
          : { projectTitle, customerName: customerName || null, siteAddress: siteAddress || null }),
      });
      setJobs((current) => [created, ...current]);
      setSelectedJobId(created.id);
      setShowCreate(false);
      setProjectDossierId("");
      setProjectTitle("");
      setCustomerName("");
      setSiteAddress("");
      setNotice("Expediente de montaje creado.");
    } catch (createError) {
      setError(createError instanceof Error ? createError.message : "No se pudo crear el montaje.");
    } finally {
      setSaving(false);
    }
  };

  const addTimelineEvent = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selectedJob) return;
    setSaving(true);
    setError("");
    try {
      const uploaded = [];
      for (const file of cameraFiles) {
        const request = await jsonRequest<{ uploadURL: string; objectPath: string }>("/installer/jobs/" + selectedJob.id + "/media/request-url", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name: file.name, size: file.size, contentType: file.type }),
        });
        const put = await fetch(request.uploadURL, { method: "PUT", headers: { "Content-Type": file.type }, body: file });
        if (!put.ok) throw new Error("No se pudo subir " + file.name + ".");
        uploaded.push({ objectPath: request.objectPath, originalFilename: file.name, contentType: file.type, size: file.size });
      }
      await jsonRequest("/installer/jobs/" + selectedJob.id + "/events", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ eventType: eventStatus === "completed" ? "completed" : "status", status: eventStatus, notes: eventNotes || null, media: uploaded }),
      });
      setEventNotes("");
      setCameraFiles([]);
      await load();
      setNotice("Actualización guardada en la cronología.");
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "No se pudo guardar la actualización.");
    } finally {
      setSaving(false);
    }
  };

  const toggleChecklist = async (itemId: string) => {
    if (!selectedJob) return;
    const checklist = selectedJob.checklist.map((item) => item.id === itemId ? { ...item, checked: !item.checked } : item);
    setSaving(true);
    setError("");
    try {
      await jsonRequest(`/installer/jobs/${selectedJob.id}/checklist`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ checklist }),
      });
      setJobs((current) => current.map((job) => job.id === selectedJob.id ? { ...job, checklist } : job));
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "No se pudo guardar la lista.");
    } finally {
      setSaving(false);
    }
  };

  const selectEvidence = (files: FileList | null) => {
    const selected = Array.from(files ?? []);
    if (selected.length > 8) {
      setCameraFiles([]);
      setError("Puedes adjuntar hasta 8 archivos por actualización.");
      return;
    }
    const allowed = selected.every((file) =>
      ["image/jpeg", "image/png", "image/webp", "image/gif", "image/heic", "image/heif", "video/mp4", "video/webm", "video/quicktime"].includes(file.type),
    );
    if (!allowed) {
      setCameraFiles([]);
      setError("Usa imágenes o videos MP4, WebM o MOV.");
      return;
    }
    const tooLarge = selected.find((file) => file.size > (file.type.startsWith("video/") ? 100 : 20) * 1024 * 1024);
    if (tooLarge) {
      setCameraFiles([]);
      setError(`${tooLarge.name} supera el límite permitido para este tipo de archivo.`);
      return;
    }
    if (selected.reduce((sum, file) => sum + file.size, 0) > 200 * 1024 * 1024) {
      setCameraFiles([]);
      setError("El total de evidencia por actualización no puede superar 200 MB.");
      return;
    }
    setError("");
    setCameraFiles(selected);
  };

  return (
    <section className="space-y-4 sm:space-y-5" data-testid="installer-module">
      <div className="space-y-4 border border-border bg-card p-4 sm:flex sm:items-center sm:justify-between sm:gap-4 sm:p-5">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center border border-primary/40 bg-secondary text-primary"><Wrench className="h-5 w-5" /></div>
          <div className="min-w-0"><p className="font-mono text-xs uppercase tracking-wide text-primary">Operaciones / Campo</p><h2 className="mt-1 text-xl font-semibold">Montajes</h2><p className="mt-1 text-xs text-muted-foreground">Registro privado de cada avance en sitio.</p></div>
        </div>
        <div className="grid grid-cols-2 gap-2 sm:flex">
          <Button type="button" variant="outline" onClick={() => void load()} disabled={loading} className="h-11 rounded-none px-3 text-xs font-semibold" data-testid="button-refresh-installations"><RefreshCw className="h-4 w-4" /> Actualizar</Button>
          <Button type="button" onClick={() => setShowCreate((value) => !value)} className="h-11 rounded-none px-3 text-xs font-bold sm:px-4" data-testid="button-new-installation"><Plus className="h-4 w-4" /> Nuevo montaje</Button>
        </div>
      </div>

      {notice && <p role="status" className="border border-primary/40 bg-secondary px-4 py-3 text-sm" data-testid="status-installation-notice">{notice}</p>}
      {error && <div role="alert" className="flex flex-col gap-3 border border-destructive/40 bg-destructive/5 px-4 py-3 text-sm text-destructive sm:flex-row sm:items-center sm:justify-between" data-testid="status-installation-error"><span>{error}</span><Button type="button" variant="outline" onClick={() => void load()} className="h-10 rounded-none px-3 text-xs text-foreground">Reintentar</Button></div>}

      {showCreate && <form onSubmit={createJob} className="grid gap-4 border border-border bg-card p-4 sm:grid-cols-2 sm:p-5" data-testid="form-create-installation">
        <label className="block sm:col-span-2"><span className="mb-2 block text-sm font-semibold">Vincular a expediente activo</span>
          <Select value={projectDossierId || "independent"} onValueChange={(value) => setProjectDossierId(value === "independent" ? "" : value)}>
            <SelectTrigger className="h-12 w-full rounded-none text-sm" data-testid="select-installation-project"><SelectValue placeholder="Crear expediente independiente" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="independent">Crear expediente de montaje independiente</SelectItem>
              {projects.map((project) => <SelectItem key={project.id} value={String(project.id)}>{project.workOrder || project.projectNumber} · {project.projectTitle || "Proyecto"} · {project.customerName || "Cliente"}</SelectItem>)}
            </SelectContent>
          </Select>
        </label>
        {!projectDossierId && <>
          <label><span className="mb-2 block text-sm font-semibold">Nombre del montaje *</span><Input required minLength={2} value={projectTitle} onChange={(event) => setProjectTitle(event.target.value)} className="h-12 rounded-none text-sm" data-testid="input-installation-title" /></label>
          <label><span className="mb-2 block text-sm font-semibold">Cliente</span><Input value={customerName} onChange={(event) => setCustomerName(event.target.value)} className="h-12 rounded-none text-sm" data-testid="input-installation-customer" /></label>
          <label className="sm:col-span-2"><span className="mb-2 block text-sm font-semibold">Dirección del montaje</span><Input value={siteAddress} onChange={(event) => setSiteAddress(event.target.value)} className="h-12 rounded-none text-sm" data-testid="input-installation-address" /></label>
        </>}
        <div className="grid grid-cols-2 gap-2 sm:col-span-2 sm:flex"><Button disabled={saving} className="h-12 rounded-none px-4 text-xs font-bold" data-testid="button-save-installation">{saving ? "Guardando…" : "Crear expediente"}</Button><Button type="button" variant="outline" onClick={() => setShowCreate(false)} className="h-12 rounded-none px-4 text-xs" data-testid="button-cancel-installation">Cancelar</Button></div>
      </form>}

      <div className="space-y-4 lg:grid lg:grid-cols-3 lg:gap-5 lg:space-y-0">
        <aside className="min-w-0 space-y-2" aria-label="Expedientes de montaje">
          <div className="flex items-center justify-between"><h3 className="text-sm font-semibold">Tus expedientes</h3><span className="font-mono text-xs text-muted-foreground">{jobs.length}</span></div>
          {loading ? <div className="grid grid-cols-2 gap-2 lg:grid-cols-1" role="status" aria-label="Cargando montajes"><div className="h-28 animate-pulse border border-border bg-card" /><div className="h-28 animate-pulse border border-border bg-card" /></div> : jobs.length === 0 ? <div className="border border-dashed border-border bg-card p-5 text-sm text-muted-foreground"><CheckCircle2 className="mb-3 h-5 w-5 text-primary" /><p className="font-semibold text-foreground">Sin montajes registrados</p><p className="mt-1 leading-5">Crea uno nuevo o vincúlalo a un expediente activo.</p></div> :
            <div className="flex snap-x gap-2 overflow-x-auto pb-2 lg:flex-col lg:overflow-visible lg:pb-0">
              {jobs.map((job) => <button key={job.id} type="button" onClick={() => setSelectedJobId(job.id)} aria-pressed={selectedJobId === job.id} className={`w-64 flex-none snap-start border p-3 text-left transition-colors lg:w-full lg:p-4 ${selectedJobId === job.id ? "border-primary bg-secondary" : "border-border bg-card hover:border-primary/60"}`} data-testid={`card-installation-${job.id}`}>
                <span className="flex items-center justify-between gap-2"><span className="font-mono text-xs text-primary">{job.jobNumber}</span><Badge variant={job.status === "blocked" ? "destructive" : job.status === "completed" ? "secondary" : "outline"}>{statusLabel(job.status)}</Badge></span>
                <span className="mt-2 block truncate text-sm font-semibold">{job.projectTitle}</span>
                <span className="mt-1 block truncate text-xs text-muted-foreground">{job.customerName || "Montaje interno"}</span>
                {job.scheduledAt && <span className="mt-2 block font-mono text-xs text-muted-foreground">{formatDate(job.scheduledAt)}</span>}
              </button>)}
            </div>}
        </aside>

        {selectedJob ? <main className="min-w-0 space-y-4 sm:space-y-5 lg:col-span-2">
          <section className="border border-border bg-card p-4 sm:p-5">
            <div className="flex flex-col gap-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0"><p className="font-mono text-xs text-primary">{selectedJob.jobNumber}</p><h3 className="mt-2 break-words text-xl font-semibold">{selectedJob.projectTitle}</h3><p className="mt-1 text-sm text-muted-foreground">{selectedJob.customerName || "Montaje independiente"}</p></div>
                <Badge className="shrink-0" variant={selectedJob.status === "blocked" ? "destructive" : selectedJob.status === "completed" ? "secondary" : "outline"}>{statusLabel(selectedJob.status)}</Badge>
              </div>
              {selectedJob.siteAddress && <p className="flex items-start gap-2 border-t border-border pt-3 text-sm text-muted-foreground"><MapPin className="mt-0.5 h-4 w-4 shrink-0 text-primary" /><span>{selectedJob.siteAddress}</span></p>}
              {selectedJob.scheduledAt && <p className="font-mono text-xs text-muted-foreground">Programado · {formatDate(selectedJob.scheduledAt)}</p>}
            </div>
            {selectedJob.projectDossierId && <p className="mt-4 inline-flex max-w-full items-center gap-2 border border-border px-3 py-2 text-xs"><ClipboardList className="h-4 w-4 shrink-0 text-primary" /><span>Vinculado al expediente #{selectedJob.projectDossierId}</span></p>}
          </section>

          <section className="border border-border bg-card p-4 sm:p-5" data-testid="section-installation-checklist">
            <div className="flex items-center justify-between gap-3">
              <div><h3 className="text-sm font-semibold">Lista de verificación</h3><p className="mt-1 text-xs text-muted-foreground">Avance de instalación</p></div>
              <span className="font-mono text-sm text-primary">{checkedCount}/{selectedJob.checklist.length}</span>
            </div>
            <Progress value={checklistProgress} aria-label="Avance de la lista de verificación" className="mt-3" />
            <ul className="mt-4 divide-y divide-border">
              {selectedJob.checklist.map((item) => <li key={item.id} className="flex min-h-14 items-start gap-3 py-3">
                <Checkbox checked={item.checked} onCheckedChange={() => void toggleChecklist(item.id)} disabled={saving} className="mt-0.5 h-5 w-5 rounded-none" aria-label={item.label} data-testid={`checkbox-installation-${item.id}`} />
                <span className={`min-w-0 text-sm leading-5 ${item.checked ? "text-muted-foreground line-through" : ""}`}>{item.label}{item.note && <span className="mt-1 block text-xs leading-5 text-muted-foreground">{item.note}</span>}</span>
              </li>)}
            </ul>
          </section>

          <form onSubmit={addTimelineEvent} className="space-y-4 border border-border bg-card p-4 sm:p-5" data-testid="form-installation-event">
            <div><p className="font-mono text-xs uppercase tracking-wide text-primary">Registro privado</p><h3 className="mt-1 text-base font-semibold">Documentar avance</h3><p className="mt-1 text-xs leading-5 text-muted-foreground">Se guardará con fecha, hora y tu cuenta.</p></div>
            <label className="block"><span className="mb-2 block text-sm font-semibold">Estado del montaje</span>
              <Select value={eventStatus} onValueChange={setEventStatus}>
                <SelectTrigger className="h-12 w-full rounded-none text-sm" data-testid="select-installation-status"><SelectValue /></SelectTrigger>
                <SelectContent>{statuses.map(([value, label]) => <SelectItem key={value} value={value}>{label}</SelectItem>)}</SelectContent>
              </Select>
            </label>
            <label className="block"><span className="mb-2 block text-sm font-semibold">Nota de campo</span><Textarea rows={4} value={eventNotes} onChange={(event) => setEventNotes(event.target.value)} maxLength={4000} placeholder="Describe el avance, una incidencia o el siguiente paso." className="min-h-28 rounded-none text-sm" data-testid="input-installation-notes" /></label>
            <label className="flex min-h-14 cursor-pointer items-center gap-3 border border-dashed border-border px-3 py-3 text-sm transition-colors hover:border-primary focus-within:border-primary">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center bg-secondary text-primary"><Camera className="h-5 w-5" /></span>
              <span className="min-w-0"><span className="block font-semibold">Añadir fotos o videos</span><span className="mt-1 block text-xs text-muted-foreground">Usa la cámara o adjunta hasta 8 archivos. Videos: máximo 100 MB.</span></span>
              <Input type="file" accept="image/*,video/mp4,video/webm,video/quicktime" capture="environment" multiple className="sr-only" onChange={(event) => selectEvidence(event.target.files)} data-testid="input-installation-camera" aria-label="Tomar o adjuntar fotos y videos" />
            </label>
            {cameraFiles.length > 0 && <div className="border border-border bg-background p-3 text-xs" role="status"><p className="font-semibold">{cameraFiles.length} archivo(s) de evidencia listos</p><ul className="mt-2 space-y-1 text-muted-foreground">{cameraFiles.map((file) => <li key={`${file.name}-${file.lastModified}`} className="truncate">{file.name} · {(file.size / 1024 / 1024).toFixed(1)} MB</li>)}</ul></div>}
            <Button disabled={saving} className="h-12 w-full rounded-none px-5 text-sm font-bold" data-testid="button-save-installation-event">{saving ? "Guardando…" : "Guardar en cronología"}</Button>
          </form>

          <section className="border border-border bg-card p-4 sm:p-5">
            <div className="flex items-start justify-between gap-3"><div><h3 className="text-sm font-semibold">Cronología del montaje</h3><p className="mt-1 text-xs text-muted-foreground">Actividad documentada y evidencia privada</p></div><span className="font-mono text-xs text-muted-foreground">{selectedJob.timeline.length}</span></div>
            {selectedJob.timeline.length ? <ol className="mt-5 space-y-5">{[...selectedJob.timeline].reverse().map((item) => <li key={item.id} className="relative border-l border-primary/50 pl-4 sm:pl-5" data-testid={`timeline-event-${item.id}`}>
              <span className="absolute -left-1 top-1 h-2 w-2 bg-primary" />
              <p className="font-mono text-xs leading-5 text-muted-foreground">{formatDate(item.eventAt)} · {item.createdByName}</p>
              <p className="mt-1 text-sm font-semibold">{statusLabel(item.status)}</p>
              {item.notes && <p className="mt-1 whitespace-pre-wrap text-sm leading-6 text-muted-foreground">{item.notes}</p>}
              {item.media.length > 0 && <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">{item.media.map((evidence) => {
                const mediaUrl = adminApiUrl(`/installer/media/${evidence.id}`);
                return <div key={evidence.id} className="min-w-0 border border-border" data-testid={`installation-evidence-${evidence.id}`}>
                  {evidence.contentType.startsWith("video/")
                    ? <video src={mediaUrl} controls playsInline preload="metadata" className="max-h-72 w-full bg-background" aria-label={`Video: ${evidence.originalFilename}`} />
                    : <a href={mediaUrl} target="_blank" rel="noreferrer" aria-label={`Abrir imagen: ${evidence.originalFilename}`}><img src={mediaUrl} alt={evidence.originalFilename} loading="lazy" className="max-h-72 w-full object-contain bg-background" /></a>}
                  <span className="block truncate px-2 py-2 text-xs text-muted-foreground">{evidence.originalFilename} · {evidence.contentType.startsWith("video/") ? "Video" : "Foto"}</span>
                </div>;
              })}</div>}
            </li>)}</ol> : <div className="mt-4 border border-dashed border-border p-4 text-sm text-muted-foreground"><p className="font-semibold text-foreground">Todavía no hay avances</p><p className="mt-1">Registra el primer estado o añade una nota de campo para iniciar el historial.</p></div>}
          </section>
        </main> : !loading && <div className="grid min-h-48 place-items-center border border-dashed border-border bg-card px-5 text-center text-sm text-muted-foreground"><div><CheckCircle2 className="mx-auto mb-3 h-6 w-6 text-primary" /><p className="font-semibold text-foreground">Selecciona un montaje</p><p className="mt-1">Aquí aparecerán sus tareas, avances, fotos y videos.</p></div></div>}
      </div>
    </section>
  );
}
