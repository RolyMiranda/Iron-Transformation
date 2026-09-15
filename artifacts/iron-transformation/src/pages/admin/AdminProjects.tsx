import { useEffect, useMemo, useState, type ChangeEvent } from "react";
import {
  Archive,
  CalendarClock,
  Check,
  ChevronRight,
  Clock3,
  Download,
  FileImage,
  FileText,
  FolderKanban,
  History,
  Loader2,
  Phone,
  Plus,
  RefreshCw,
  Save,
  Search,
  UploadCloud,
  UserRound,
} from "lucide-react";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

const STATUS_OPTIONS = [
  ["new", "Nueva cotización"],
  ["contacting", "En contacto"],
  ["site_visit", "Visita al sitio"],
  ["estimating", "Preparando propuesta"],
  ["approved", "Aprobada"],
  ["production", "En producción"],
  ["installation", "Instalación"],
  ["complete", "Completada"],
  ["on_hold", "En pausa"],
  ["lost", "No convertida"],
] as const;

const STATUS_LABELS = Object.fromEntries(STATUS_OPTIONS);

type Quote = {
  id: number;
  customerName: string;
  customerEmail: string | null;
  customerPhone: string | null;
  city: string | null;
  projectType: string;
  style: string | null;
  material: string | null;
  finish: string | null;
  width: number | null;
  height: number | null;
  notes: string | null;
  status: string;
  createdAt: string;
  imageUrls?: string[];
};

type DossierSummary = {
  id: number;
  projectNumber: string;
  quoteId: number;
  orderId: number | null;
  orderNumber: string | null;
  status: string;
  internalNotes: string | null;
  nextFollowUpAt: string | null;
  createdAt: string;
  updatedAt: string;
  quote: Quote;
};

type Call = {
  id: number;
  contactedAt: string;
  direction: string;
  outcome: string;
  durationSeconds: number | null;
  summary: string | null;
  nextAction: string | null;
  nextContactAt: string | null;
  createdByName: string;
  createdAt: string;
};

type ProjectFile = {
  id: number;
  category: string;
  originalFilename: string;
  contentType: string;
  size: number;
  notes: string | null;
  uploadedByName: string;
  createdAt: string;
  downloadUrl: string;
};

type Activity = {
  id: number;
  action: string;
  description: string;
  adminName: string;
  createdAt: string;
};

type Detail = DossierSummary & {
  calls: Call[];
  files: ProjectFile[];
  activity: Activity[];
};

async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${BASE}/api${path}`, {
    ...init,
    credentials: "include",
    headers: {
      ...(init?.body ? { "Content-Type": "application/json" } : {}),
      ...(init?.headers ?? {}),
    },
  });
  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error((payload as { error?: string } | null)?.error ?? "No se pudo completar la operación.");
  }
  return payload as T;
}

function formatDate(value: string | null | undefined, withTime = false) {
  if (!value) return "Sin fecha";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Sin fecha";
  return new Intl.DateTimeFormat("es-US", withTime
    ? { dateStyle: "medium", timeStyle: "short" }
    : { dateStyle: "medium" }).format(date);
}

function formatDateTimeLocal(value: string | null | undefined) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const pad = (part: number) => String(part).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function parseDateTimeLocal(value: string) {
  return value ? new Date(value).toISOString() : null;
}

function bytesLabel(bytes: number) {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function statusClass(status: string) {
  if (status === "approved" || status === "complete") return "border-emerald-500/30 bg-emerald-500/10 text-emerald-400";
  if (status === "lost") return "border-red-500/30 bg-red-500/10 text-red-400";
  if (status === "on_hold") return "border-yellow-500/30 bg-yellow-500/10 text-yellow-400";
  return "border-primary/30 bg-primary/10 text-primary";
}

const fieldClass = "h-11 w-full border border-border bg-background px-3 text-sm outline-none transition-colors focus:border-primary";
const textareaClass = "w-full border border-border bg-background px-3 py-3 text-sm leading-6 outline-none transition-colors focus:border-primary";

export default function AdminProjects() {
  const [items, setItems] = useState<DossierSummary[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(() => {
    const value = new URLSearchParams(window.location.search).get("projectId");
    const id = value ? Number(value) : NaN;
    return Number.isInteger(id) && id > 0 ? id : null;
  });
  const [detail, setDetail] = useState<Detail | null>(null);
  const [statusFilter, setStatusFilter] = useState("");
  const [search, setSearch] = useState("");
  const [tab, setTab] = useState<"summary" | "calls" | "files" | "activity">(() => {
    const requested = new URLSearchParams(window.location.search).get("tab");
    return requested === "calls" || requested === "files" || requested === "activity"
      ? requested
      : "summary";
  });
  const [loading, setLoading] = useState(true);
  const [detailLoading, setDetailLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [notes, setNotes] = useState("");
  const [status, setStatus] = useState("new");
  const [nextFollowUpAt, setNextFollowUpAt] = useState("");
  const [callOutcome, setCallOutcome] = useState("answered");
  const [callSummary, setCallSummary] = useState("");
  const [callNextAction, setCallNextAction] = useState("");
  const [callNextContactAt, setCallNextContactAt] = useState("");
  const [callSaving, setCallSaving] = useState(false);
  const [fileCategory, setFileCategory] = useState("document");
  const [uploading, setUploading] = useState(false);

  const loadItems = async () => {
    setLoading(true);
    try {
      const payload = await requestJson<{ items: DossierSummary[] }>("/project-dossiers");
      setItems(payload.items);
      setSelectedId((current) => current && payload.items.some((item) => item.id === current)
        ? current
        : payload.items[0]?.id ?? null);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "No se pudieron cargar los expedientes.");
    } finally {
      setLoading(false);
    }
  };

  const loadDetail = async (id: number) => {
    setDetailLoading(true);
    try {
      const payload = await requestJson<Detail>(`/project-dossiers/${id}`);
      setDetail(payload);
      setNotes(payload.internalNotes ?? "");
      setStatus(payload.status);
      setNextFollowUpAt(formatDateTimeLocal(payload.nextFollowUpAt));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "No se pudo cargar el expediente.");
    } finally {
      setDetailLoading(false);
    }
  };

  useEffect(() => {
    void loadItems();
  }, []);

  useEffect(() => {
    if (selectedId) void loadDetail(selectedId);
    else setDetail(null);
  }, [selectedId]);

  const filteredItems = useMemo(() => {
    const normalized = search.trim().toLowerCase();
    return items.filter((item) => {
      if (statusFilter && item.status !== statusFilter) return false;
      if (!normalized) return true;
      return [item.projectNumber, item.quote.customerName, item.quote.projectType, item.quote.city]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(normalized));
    });
  }, [items, search, statusFilter]);

  const saveDossier = async () => {
    if (!detail) return;
    setSaving(true);
    setError("");
    try {
      const updated = await requestJson<DossierSummary & { changedBy?: string }>(`/project-dossiers/${detail.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          status,
          internalNotes: notes.trim() || null,
          nextFollowUpAt: parseDateTimeLocal(nextFollowUpAt),
          updatedAt: detail.updatedAt,
        }),
      });
      setDetail((current) => current ? { ...current, ...updated } : current);
      setItems((current) => current.map((item) => item.id === updated.id ? { ...item, ...updated } : item));
      setNotice(`Guardado por ${updated.changedBy ?? "la cuenta activa"}.`);
      await loadDetail(detail.id);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "No se pudo guardar el expediente.");
    } finally {
      setSaving(false);
    }
  };

  const saveCall = async () => {
    if (!detail) return;
    setCallSaving(true);
    setError("");
    try {
      await requestJson<Call>(`/project-dossiers/${detail.id}/calls`, {
        method: "POST",
        body: JSON.stringify({
          outcome: callOutcome,
          summary: callSummary.trim() || null,
          nextAction: callNextAction.trim() || null,
          nextContactAt: parseDateTimeLocal(callNextContactAt),
        }),
      });
      setCallSummary("");
      setCallNextAction("");
      setCallNextContactAt("");
      setNotice("La llamada quedó registrada en el expediente.");
      await loadDetail(detail.id);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "No se pudo registrar la llamada.");
    } finally {
      setCallSaving(false);
    }
  };

  const uploadFiles = async (event: ChangeEvent<HTMLInputElement>) => {
    if (!detail || !event.target.files?.length) return;
    setUploading(true);
    setError("");
    try {
      for (const file of Array.from(event.target.files)) {
        const upload = await requestJson<{ uploadURL: string; objectPath: string }>(`/project-dossiers/${detail.id}/files/request-url`, {
          method: "POST",
          body: JSON.stringify({ name: file.name, size: file.size, contentType: file.type || "application/octet-stream" }),
        });
        const uploadURL = upload.uploadURL.startsWith("http") ? upload.uploadURL : `${BASE}${upload.uploadURL}`;
        const putResponse = await fetch(uploadURL, {
          method: "PUT",
          body: file,
          headers: {
            "Content-Type": file.type || "application/octet-stream",
            "X-Upload-Metadata": JSON.stringify({ fileName: file.name, contentType: file.type || "application/octet-stream" }),
          },
        });
        if (!putResponse.ok) throw new Error(`No se pudo subir ${file.name}.`);
        await requestJson(`/project-dossiers/${detail.id}/files`, {
          method: "POST",
          body: JSON.stringify({
            category: fileCategory,
            originalFilename: file.name,
            contentType: file.type || "application/octet-stream",
            size: file.size,
            objectPath: upload.objectPath,
          }),
        });
      }
      event.target.value = "";
      setNotice("Los archivos quedaron guardados en el expediente.");
      await loadDetail(detail.id);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "No se pudieron subir los archivos.");
    } finally {
      setUploading(false);
    }
  };

  const archiveFile = async (fileId: number) => {
    if (!detail) return;
    try {
      await requestJson(`/project-dossiers/files/${fileId}/archive`, { method: "PATCH" });
      setNotice("Archivo archivado.");
      await loadDetail(detail.id);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "No se pudo archivar el archivo.");
    }
  };

  return (
    <div className="space-y-6" data-testid="admin-projects-page">
      <header className="flex flex-col justify-between gap-4 border-b border-border pb-6 lg:flex-row lg:items-end">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-primary">Operación del estudio</p>
          <h1 className="mt-3 text-3xl font-semibold tracking-[-0.04em] text-foreground sm:text-4xl">Expedientes de proyectos</h1>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-muted-foreground">
            Cuando una cotización entra en revisión o se aprueba, puedes abrir su expediente. El primer paso siempre es una llamada; después quedan registradas las decisiones, archivos y actividad por cuenta administrativa.
          </p>
        </div>
        <button type="button" onClick={() => { setNotice(""); void loadItems(); }} className="inline-flex h-10 items-center justify-center gap-2 border border-border px-4 text-[10px] font-bold uppercase tracking-widest text-muted-foreground hover:border-primary hover:text-primary">
          <RefreshCw className="h-3.5 w-3.5" /> Actualizar
        </button>
      </header>

      {error && <div className="border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">{error}</div>}
      {notice && <div className="border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-300">{notice}</div>}

      <div className="grid gap-5 xl:grid-cols-[340px_minmax(0,1fr)]">
        <aside className="border border-border bg-card">
          <div className="border-b border-border p-4">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
              <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Buscar cliente o proyecto" className={`${fieldClass} pl-10`} />
            </div>
            <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} className={`${fieldClass} mt-3`}>
              <option value="">Todas las etapas</option>
              {STATUS_OPTIONS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </div>
          <div className="max-h-[690px] overflow-y-auto">
            {loading ? (
              <div className="flex items-center gap-2 p-5 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" /> Cargando expedientes…</div>
            ) : filteredItems.length === 0 ? (
              <div className="p-5 text-sm leading-6 text-muted-foreground">No hay expedientes para este filtro. Las cotizaciones pendientes aparecen aquí cuando entren en revisión o se aprueben.</div>
            ) : filteredItems.map((item) => (
              <button key={item.id} type="button" onClick={() => { setSelectedId(item.id); setTab("summary"); setNotice(""); }} className={`w-full border-b border-border p-4 text-left transition-colors hover:bg-secondary/60 ${selectedId === item.id ? "border-l-2 border-l-primary bg-primary/5" : ""}`}>
                <div className="flex items-start justify-between gap-3">
                  <span className="font-mono text-[10px] tracking-[0.12em] text-primary">{item.projectNumber}</span>
                  <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
                </div>
                <p className="mt-3 truncate text-sm font-semibold text-foreground">{item.quote.customerName}</p>
                <p className="mt-1 truncate text-xs text-muted-foreground">{item.quote.projectType}{item.quote.city ? ` · ${item.quote.city}` : ""}</p>
                <span className={`mt-3 inline-flex border px-2 py-1 text-[9px] font-bold uppercase tracking-widest ${statusClass(item.status)}`}>{STATUS_LABELS[item.status] ?? item.status}</span>
              </button>
            ))}
          </div>
        </aside>

        <section className="min-w-0">
          {detailLoading || (selectedId && !detail) ? (
            <div className="flex min-h-[420px] items-center justify-center border border-border bg-card text-sm text-muted-foreground"><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Cargando expediente…</div>
          ) : !detail ? (
            <div className="flex min-h-[420px] flex-col items-center justify-center border border-dashed border-border bg-card px-6 text-center"><FolderKanban className="h-10 w-10 text-primary/60" /><h2 className="mt-4 text-xl font-semibold">Selecciona un expediente</h2><p className="mt-2 max-w-sm text-sm leading-6 text-muted-foreground">Las cotizaciones pendientes aparecen aquí cuando entren en revisión o se aprueben.</p></div>
          ) : (
            <div className="space-y-5">
              <div className="border border-border bg-card p-5 sm:p-6">
                <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-start">
                  <div>
                    <div className="flex flex-wrap items-center gap-3">
                      <span className="font-mono text-xs tracking-[0.14em] text-primary">{detail.projectNumber}</span>
                      <span className={`border px-2 py-1 text-[9px] font-bold uppercase tracking-widest ${statusClass(detail.status)}`}>{STATUS_LABELS[detail.status] ?? detail.status}</span>
                    </div>
                    <h2 className="mt-3 text-2xl font-semibold tracking-[-0.04em]">{detail.quote.customerName}</h2>
                    <p className="mt-1 text-sm text-muted-foreground">{detail.quote.projectType}{detail.orderNumber ? ` · ${detail.orderNumber}` : ""}</p>
                  </div>
                  <div className="text-left text-xs text-muted-foreground lg:text-right">
                    <p>Creado {formatDate(detail.createdAt)}</p>
                    <p className="mt-1">Actualizado {formatDate(detail.updatedAt, true)}</p>
                  </div>
                </div>
                <div className="mt-6 grid gap-3 sm:grid-cols-3">
                  <a href={detail.quote.customerPhone ? `tel:${detail.quote.customerPhone}` : undefined} className="border border-border p-3 text-sm hover:border-primary">
                    <span className="block text-[9px] font-bold uppercase tracking-widest text-muted-foreground">Teléfono</span><span className="mt-2 block truncate">{detail.quote.customerPhone || "No indicado"}</span>
                  </a>
                  <a href={detail.quote.customerEmail ? `mailto:${detail.quote.customerEmail}` : undefined} className="border border-border p-3 text-sm hover:border-primary">
                    <span className="block text-[9px] font-bold uppercase tracking-widest text-muted-foreground">Correo</span><span className="mt-2 block truncate">{detail.quote.customerEmail || "No indicado"}</span>
                  </a>
                  <div className="border border-border p-3 text-sm"><span className="block text-[9px] font-bold uppercase tracking-widest text-muted-foreground">Ciudad</span><span className="mt-2 block truncate">{detail.quote.city || "No indicada"}</span></div>
                </div>
                <div className="mt-5 flex flex-col justify-between gap-3 border border-primary/25 bg-primary/5 p-4 sm:flex-row sm:items-center">
                  <div className="flex items-start gap-3">
                    <Phone className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-widest text-primary">Primer paso del expediente</p>
                      <p className="mt-1 text-sm font-semibold">Todo comienza con una llamada.</p>
                      <p className="mt-1 text-xs leading-5 text-muted-foreground">Registra si el cliente contestó, qué se habló y cuál es el siguiente paso.</p>
                    </div>
                  </div>
                  <button type="button" onClick={() => setTab("calls")} className="inline-flex h-10 shrink-0 items-center justify-center gap-2 border border-primary px-4 text-[10px] font-bold uppercase tracking-widest text-primary hover:bg-primary/10"><Phone className="h-3.5 w-3.5" /> Registrar llamada</button>
                </div>
              </div>

              <nav className="flex overflow-x-auto border-b border-border" aria-label="Secciones del expediente">
                {([
                  ["summary", "Resumen", FolderKanban],
                  ["calls", `Llamadas (${detail.calls.length})`, Phone],
                  ["files", `Archivos (${detail.files.length})`, FileText],
                  ["activity", "Actividad", History],
                ] as const).map(([value, label, Icon]) => (
                  <button key={value} type="button" onClick={() => setTab(value)} className={`inline-flex shrink-0 items-center gap-2 border-b-2 px-4 py-3 text-[10px] font-bold uppercase tracking-widest ${tab === value ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground"}`}>
                    <Icon className="h-3.5 w-3.5" /> {label}
                  </button>
                ))}
              </nav>

              {tab === "summary" && (
                <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_280px]">
                  <div className="space-y-5">
                    <section className="border border-border bg-card p-5">
                      <div className="flex items-center gap-2"><FolderKanban className="h-4 w-4 text-primary" /><h3 className="text-sm font-semibold">Control del proyecto</h3></div>
                      <div className="mt-5 grid gap-4 sm:grid-cols-2">
                        <label className="block"><span className="mb-2 block text-[9px] font-bold uppercase tracking-widest text-muted-foreground">Etapa</span><select value={status} onChange={(event) => setStatus(event.target.value)} className={fieldClass}>{STATUS_OPTIONS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
                        <label className="block"><span className="mb-2 block text-[9px] font-bold uppercase tracking-widest text-muted-foreground">Próximo seguimiento</span><input type="datetime-local" value={nextFollowUpAt} onChange={(event) => setNextFollowUpAt(event.target.value)} className={fieldClass} /></label>
                      </div>
                      <label className="mt-4 block"><span className="mb-2 block text-[9px] font-bold uppercase tracking-widest text-muted-foreground">Notas internas</span><textarea rows={7} value={notes} onChange={(event) => setNotes(event.target.value)} className={textareaClass} placeholder="Decisiones, medidas pendientes, próximos pasos…" /></label>
                      <button type="button" onClick={() => void saveDossier()} disabled={saving} className="mt-4 inline-flex h-11 items-center gap-2 bg-primary px-5 text-[10px] font-bold uppercase tracking-widest text-primary-foreground hover:bg-primary/90 disabled:opacity-50"><Save className="h-4 w-4" /> {saving ? "Guardando…" : "Guardar expediente"}</button>
                    </section>
                    <section className="border border-border bg-card p-5">
                      <h3 className="text-sm font-semibold">Datos de la cotización</h3>
                      <dl className="mt-4 grid gap-x-5 gap-y-4 text-sm sm:grid-cols-2">
                        <div><dt className="text-[9px] font-bold uppercase tracking-widest text-muted-foreground">Material</dt><dd className="mt-1">{detail.quote.material || "Por definir"}</dd></div>
                        <div><dt className="text-[9px] font-bold uppercase tracking-widest text-muted-foreground">Acabado</dt><dd className="mt-1">{detail.quote.finish || "Por definir"}</dd></div>
                        <div><dt className="text-[9px] font-bold uppercase tracking-widest text-muted-foreground">Medidas</dt><dd className="mt-1">{detail.quote.width || "—"} × {detail.quote.height || "—"}</dd></div>
                        <div><dt className="text-[9px] font-bold uppercase tracking-widest text-muted-foreground">Cotización recibida</dt><dd className="mt-1">{formatDate(detail.quote.createdAt)}</dd></div>
                      </dl>
                      {detail.quote.notes && <p className="mt-5 border-t border-border pt-4 text-sm leading-6 text-muted-foreground">{detail.quote.notes}</p>}
                    </section>
                  </div>
                  <aside className="space-y-5">
                    <div className="border border-border bg-card p-5">
                      <p className="text-[9px] font-bold uppercase tracking-widest text-muted-foreground">Último contacto</p>
                      {detail.calls[0] ? <><p className="mt-3 text-sm font-semibold">{detail.calls[0].outcome === "answered" ? "Contestó" : "No contestó"}</p><p className="mt-1 text-xs text-muted-foreground">{formatDate(detail.calls[0].contactedAt, true)}</p><p className="mt-3 text-sm leading-6 text-muted-foreground">{detail.calls[0].summary || "Sin resumen."}</p></> : <p className="mt-3 text-sm leading-6 text-muted-foreground">Aún no hay llamadas registradas.</p>}
                    </div>
                    <div className="border border-border bg-card p-5">
                      <p className="text-[9px] font-bold uppercase tracking-widest text-muted-foreground">Responsabilidad</p>
                      <p className="mt-3 text-sm leading-6 text-muted-foreground">Cada llamada, archivo y cambio queda asociado a la cuenta administrativa que lo realizó.</p>
                    </div>
                  </aside>
                </div>
              )}

              {tab === "calls" && (
                <div className="grid gap-5 lg:grid-cols-[minmax(0,360px)_minmax(0,1fr)]">
                  <section className="border border-border bg-card p-5">
                    <div className="flex items-center gap-2"><Phone className="h-4 w-4 text-primary" /><h3 className="text-sm font-semibold">Registrar contacto</h3></div>
                    <p className="mt-2 text-xs leading-5 text-muted-foreground">Guarda si contestó, qué se habló y qué debe ocurrir después.</p>
                    <label className="mt-5 block"><span className="mb-2 block text-[9px] font-bold uppercase tracking-widest text-muted-foreground">Resultado</span><select value={callOutcome} onChange={(event) => setCallOutcome(event.target.value)} className={fieldClass}><option value="answered">Contestó</option><option value="no-answer">No contestó</option><option value="voicemail">Mensaje de voz</option><option value="scheduled">Cita programada</option><option value="wrong-number">Número incorrecto</option></select></label>
                    <label className="mt-4 block"><span className="mb-2 block text-[9px] font-bold uppercase tracking-widest text-muted-foreground">Resumen de la llamada</span><textarea rows={5} value={callSummary} onChange={(event) => setCallSummary(event.target.value)} className={textareaClass} placeholder="Qué dijo el cliente, dudas, medidas o decisiones…" /></label>
                    <label className="mt-4 block"><span className="mb-2 block text-[9px] font-bold uppercase tracking-widest text-muted-foreground">Siguiente acción</span><input value={callNextAction} onChange={(event) => setCallNextAction(event.target.value)} className={fieldClass} placeholder="Enviar propuesta, volver a llamar…" /></label>
                    <label className="mt-4 block"><span className="mb-2 block text-[9px] font-bold uppercase tracking-widest text-muted-foreground">Volver a contactar</span><input type="datetime-local" value={callNextContactAt} onChange={(event) => setCallNextContactAt(event.target.value)} className={fieldClass} /></label>
                    <button type="button" onClick={() => void saveCall()} disabled={callSaving} className="mt-5 inline-flex h-11 items-center gap-2 bg-primary px-5 text-[10px] font-bold uppercase tracking-widest text-primary-foreground hover:bg-primary/90 disabled:opacity-50"><Plus className="h-4 w-4" /> {callSaving ? "Guardando…" : "Guardar llamada"}</button>
                  </section>
                  <section className="border border-border bg-card p-5">
                    <h3 className="text-sm font-semibold">Historial de llamadas</h3>
                    <div className="mt-5 space-y-4">
                      {detail.calls.length === 0 ? <p className="text-sm text-muted-foreground">Todavía no hay contactos registrados.</p> : detail.calls.map((call) => (
                        <article key={call.id} className="border-l-2 border-primary/50 pl-4">
                          <div className="flex flex-wrap items-center justify-between gap-2"><p className="text-sm font-semibold">{call.outcome === "answered" ? "Contestó" : call.outcome === "no-answer" ? "No contestó" : call.outcome}</p><span className="text-xs text-muted-foreground">{formatDate(call.contactedAt, true)}</span></div>
                          {call.summary && <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-muted-foreground">{call.summary}</p>}
                          {call.nextAction && <p className="mt-2 text-xs text-primary">Siguiente: {call.nextAction}</p>}
                          <p className="mt-2 flex items-center gap-1 text-[10px] uppercase tracking-widest text-muted-foreground"><UserRound className="h-3 w-3" /> {call.createdByName}</p>
                        </article>
                      ))}
                    </div>
                  </section>
                </div>
              )}

              {tab === "files" && (
                <section className="border border-border bg-card p-5">
                  <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
                    <div><div className="flex items-center gap-2"><UploadCloud className="h-4 w-4 text-primary" /><h3 className="text-sm font-semibold">Planos, fotos y documentos</h3></div><p className="mt-2 text-xs leading-5 text-muted-foreground">Los archivos quedan privados dentro del expediente y cada carga registra la cuenta que la hizo.</p></div>
                    <div className="flex flex-col gap-2 sm:items-end"><select value={fileCategory} onChange={(event) => setFileCategory(event.target.value)} className={`${fieldClass} sm:w-44`}><option value="document">Documento</option><option value="plan">Plano</option><option value="photo">Foto</option><option value="other">Otro</option></select><label className={`inline-flex h-10 cursor-pointer items-center justify-center gap-2 bg-primary px-4 text-[10px] font-bold uppercase tracking-widest text-primary-foreground hover:bg-primary/90 ${uploading ? "pointer-events-none opacity-50" : ""}`}><UploadCloud className="h-4 w-4" /> {uploading ? "Subiendo…" : "Subir archivos"}<input type="file" multiple accept="image/*,.pdf,.dwg,.dxf,.doc,.docx,.xls,.xlsx,.txt" onChange={(event) => void uploadFiles(event)} className="sr-only" /></label></div>
                  </div>
                  <div className="mt-6 grid gap-3 sm:grid-cols-2">
                    {detail.files.length === 0 ? <div className="col-span-full border border-dashed border-border px-5 py-10 text-center text-sm text-muted-foreground">Todavía no hay archivos en este expediente.</div> : detail.files.map((file) => (
                      <article key={file.id} className="flex items-start gap-3 border border-border p-4">
                        {file.contentType.startsWith("image/") ? <FileImage className="mt-0.5 h-5 w-5 shrink-0 text-primary" /> : <FileText className="mt-0.5 h-5 w-5 shrink-0 text-primary" />}
                        <div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold">{file.originalFilename}</p><p className="mt-1 text-xs text-muted-foreground">{file.category} · {bytesLabel(file.size)} · {file.uploadedByName}</p><p className="mt-1 text-[10px] text-muted-foreground">{formatDate(file.createdAt, true)}</p></div>
                        <div className="flex shrink-0 gap-2"><a href={`${BASE}${file.downloadUrl}`} target="_blank" rel="noreferrer" className="text-muted-foreground hover:text-primary" aria-label={`Abrir ${file.originalFilename}`}><Download className="h-4 w-4" /></a><button type="button" onClick={() => void archiveFile(file.id)} className="text-muted-foreground hover:text-red-400" aria-label={`Archivar ${file.originalFilename}`}><Archive className="h-4 w-4" /></button></div>
                      </article>
                    ))}
                  </div>
                </section>
              )}

              {tab === "activity" && (
                <section className="border border-border bg-card p-5">
                  <div className="flex items-center gap-2"><History className="h-4 w-4 text-primary" /><h3 className="text-sm font-semibold">Registro de actividad</h3></div>
                  <p className="mt-2 text-xs leading-5 text-muted-foreground">Historial de cambios y acciones con la cuenta que las realizó.</p>
                  <div className="mt-6 space-y-4">
                    {detail.activity.length === 0 ? <p className="text-sm text-muted-foreground">Aún no hay actividad registrada.</p> : detail.activity.map((entry) => (
                      <article key={entry.id} className="flex gap-3 border-b border-border pb-4 last:border-0 last:pb-0"><div className="mt-1 h-2 w-2 shrink-0 rounded-full bg-primary" /><div><p className="text-sm">{entry.description}</p><p className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground"><span>{entry.adminName}</span><span>·</span><span>{formatDate(entry.createdAt, true)}</span></p></div></article>
                    ))}
                  </div>
                </section>
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}