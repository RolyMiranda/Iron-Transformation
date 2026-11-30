import { useEffect, useMemo, useRef, useState } from "react";
import { format } from "date-fns";
import { es } from "date-fns/locale";
import {
  BadgeCheck,
  BriefcaseBusiness,
  FileImage,
  HardHat,
  Loader2,
  Plus,
  Search,
  ShieldAlert,
  Sparkles,
  Trash2,
  Upload,
  UserRound,
} from "lucide-react";
import {
  getListDirectWorkersQueryKey,
  useCreateDirectWorker,
  useListDirectWorkers,
  useUpdateDirectWorker,
  type DirectWorker,
  type DirectWorkerInput,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";

const BASE = import.meta.env.BASE_URL?.replace(/\/$/, "") || "";

type Specialty = "welding" | "painting";
type Level = "beginner" | "intermediate" | "advanced" | "expert" | "not_assessed";
type Status = "new" | "reviewing" | "approved" | "rejected" | "archived";
type CustomField = { label: string; value: string };

type WorkerForm = {
  fullName: string;
  idNumber: string;
  idType: string;
  idCountry: string;
  idDocumentObjectPath: string | null;
  idDocumentFilename: string | null;
  idDocumentContentType: "image/jpeg" | "image/png" | "image/webp" | null;
  idDocumentSize: number | null;
  specialties: Specialty[];
  demonstratedLevel: Level | "";
  phone: string;
  email: string;
  city: string;
  customFields: CustomField[];
  privateNotes: string;
  status: Status;
};

const emptyForm = (): WorkerForm => ({
  fullName: "",
  idNumber: "",
  idType: "",
  idCountry: "",
  idDocumentObjectPath: null,
  idDocumentFilename: null,
  idDocumentContentType: null,
  idDocumentSize: null,
  specialties: [],
  demonstratedLevel: "",
  phone: "",
  email: "",
  city: "",
  customFields: [],
  privateNotes: "",
  status: "new",
});

const formFromWorker = (worker: DirectWorker): WorkerForm => ({
  fullName: worker.fullName,
  idNumber: worker.idNumber || "",
  idType: worker.idType || "",
  idCountry: worker.idCountry || "",
  idDocumentObjectPath: worker.idDocumentObjectPath || null,
  idDocumentFilename: worker.idDocumentFilename || null,
  idDocumentContentType: worker.idDocumentContentType || null,
  idDocumentSize: worker.idDocumentSize ?? null,
  specialties: (worker.specialties || []) as Specialty[],
  demonstratedLevel: (worker.demonstratedLevel || "") as Level | "",
  phone: worker.phone || "",
  email: worker.email || "",
  city: worker.city || "",
  customFields: worker.customFields || [],
  privateNotes: worker.privateNotes || "",
  status: (worker.status || "new") as Status,
});

function statusLabel(status: Status) {
  return {
    new: "Nuevo",
    reviewing: "En revisión",
    approved: "Aprobado",
    rejected: "No continuar",
    archived: "Archivado",
  }[status];
}

function levelLabel(level: Level | "") {
  return {
    "": "Sin evaluar",
    beginner: "Inicial",
    intermediate: "Intermedio",
    advanced: "Avanzado",
    expert: "Experto",
    not_assessed: "Sin evaluar",
  }[level];
}

function readBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const value = String(reader.result || "");
      resolve(value.includes(",") ? value.split(",", 2)[1] : value);
    };
    reader.onerror = () => reject(new Error("No se pudo leer la imagen."));
    reader.readAsDataURL(file);
  });
}

function toNullable(value: string) {
  return value.trim() || null;
}

export default function AdminDirectWorkers() {
  const { data: workers = [], isLoading } = useListDirectWorkers();
  const createWorker = useCreateDirectWorker();
  const updateWorker = useUpdateDirectWorker();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const fileRef = useRef<HTMLInputElement>(null);

  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<Status | "all">("all");
  const [form, setForm] = useState<WorkerForm>(emptyForm);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [uploadingDocument, setUploadingDocument] = useState(false);
  const [saving, setSaving] = useState(false);

  const filteredWorkers = useMemo(() => {
    const term = search.trim().toLowerCase();
    return workers.filter((worker) => {
      if (statusFilter !== "all" && worker.status !== statusFilter) return false;
      if (!term) return true;
      return [worker.fullName, worker.idNumber, worker.phone, worker.city]
        .filter(Boolean)
        .some((value) => value!.toLowerCase().includes(term));
    });
  }, [workers, search, statusFilter]);

  const selectedWorker = useMemo(
    () => workers.find((worker) => worker.id === selectedId) || null,
    [workers, selectedId],
  );

  useEffect(() => {
    if (!isCreating && selectedWorker) setForm(formFromWorker(selectedWorker));
  }, [selectedWorker, isCreating]);

  const startNew = () => {
    setSelectedId(null);
    setIsCreating(true);
    setForm(emptyForm());
    setPreviewUrl(null);
  };

  const selectWorker = (worker: DirectWorker) => {
    setIsCreating(false);
    setSelectedId(worker.id);
    setForm(formFromWorker(worker));
    setPreviewUrl(null);
  };

  const setField = <K extends keyof WorkerForm>(key: K, value: WorkerForm[K]) => {
    setForm((current) => ({ ...current, [key]: value }));
  };

  const toggleSpecialty = (specialty: Specialty) => {
    setForm((current) => ({
      ...current,
      specialties: current.specialties.includes(specialty)
        ? current.specialties.filter((item) => item !== specialty)
        : [...current.specialties, specialty],
    }));
  };

  const handleDocument = async (file: File) => {
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      toast({ title: "Formato no permitido", description: "Usa una imagen JPG, PNG o WebP.", variant: "destructive" });
      return;
    }
    if (file.size > 12 * 1024 * 1024) {
      toast({ title: "Imagen demasiado grande", description: "La foto debe pesar menos de 12 MB.", variant: "destructive" });
      return;
    }

    setUploadingDocument(true);
    setPreviewUrl(URL.createObjectURL(file));
    try {
      const urlResponse = await fetch(`${BASE}/api/hiring/direct-workers/document-upload-url`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ name: file.name, size: file.size, contentType: file.type }),
      });
      if (!urlResponse.ok) throw new Error("No se pudo preparar la carga.");
      const upload = await urlResponse.json() as { uploadURL: string; objectPath: string };
      const uploadUrl = upload.uploadURL.startsWith("http") ? upload.uploadURL : `${BASE}${upload.uploadURL}`;
      const putResponse = await fetch(uploadUrl, {
        method: "PUT",
        headers: { "Content-Type": file.type },
        body: file,
      });
      if (!putResponse.ok) throw new Error("La carga del documento falló.");

      setForm((current) => ({
        ...current,
        idDocumentObjectPath: upload.objectPath,
        idDocumentFilename: file.name,
        idDocumentContentType: file.type as WorkerForm["idDocumentContentType"],
        idDocumentSize: file.size,
      }));

      try {
        const imageData = await readBase64(file);
        const analysisResponse = await fetch(`${BASE}/api/hiring/direct-workers/analyze-document`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({ imageData, mimeType: file.type }),
        });
        if (analysisResponse.ok) {
          const extracted = await analysisResponse.json() as {
            fullName: string | null;
            idNumber: string | null;
            idType: string | null;
            idCountry: string | null;
          };
          setForm((current) => ({
            ...current,
            fullName: extracted.fullName || current.fullName,
            idNumber: extracted.idNumber || current.idNumber,
            idType: extracted.idType || current.idType,
            idCountry: extracted.idCountry || current.idCountry,
          }));
          toast({ title: "OCR listo para revisión", description: "Confirma o corrige los datos antes de guardar." });
        } else {
          toast({ title: "Foto guardada", description: "No se pudo leer automáticamente; completa los datos manualmente." });
        }
      } catch {
        toast({ title: "Foto guardada", description: "El OCR no respondió; completa los datos manualmente." });
      }
    } catch (error) {
      setPreviewUrl(null);
      toast({ title: "No se pudo subir el documento", description: error instanceof Error ? error.message : "Inténtalo de nuevo.", variant: "destructive" });
    } finally {
      setUploadingDocument(false);
    }
  };

  const payload = (): DirectWorkerInput => {
    const nextPayload: DirectWorkerInput = {
    fullName: form.fullName.trim(),
    idNumber: toNullable(form.idNumber),
    idType: toNullable(form.idType),
    idCountry: toNullable(form.idCountry),
    specialties: form.specialties,
    demonstratedLevel: form.demonstratedLevel || null,
    phone: toNullable(form.phone),
    email: toNullable(form.email)?.toLowerCase() || null,
    city: toNullable(form.city),
    customFields: form.customFields.filter((field) => field.label.trim()),
    privateNotes: toNullable(form.privateNotes),
    status: form.status,
    };
    // Existing document references are server-owned. Only send document
    // metadata when this session has just uploaded a replacement.
    if (form.idDocumentObjectPath) {
      nextPayload.idDocumentObjectPath = form.idDocumentObjectPath;
      nextPayload.idDocumentFilename = form.idDocumentFilename;
      nextPayload.idDocumentContentType = form.idDocumentContentType;
      nextPayload.idDocumentSize = form.idDocumentSize;
    }
    return nextPayload;
  };

  const save = async () => {
    if (!form.fullName.trim()) {
      toast({ title: "Nombre requerido", description: "Agrega el nombre completo del trabajador.", variant: "destructive" });
      return;
    }
    setSaving(true);
    try {
      const saved = isCreating
        ? await createWorker.mutateAsync({ data: payload() })
        : selectedId
          ? await updateWorker.mutateAsync({ id: selectedId, data: payload() })
          : null;
      if (!saved) return;
      await queryClient.invalidateQueries({ queryKey: getListDirectWorkersQueryKey() });
      setIsCreating(false);
      setSelectedId(saved.id);
      setForm(formFromWorker(saved));
      toast({ title: isCreating ? "Registro creado" : "Cambios guardados", description: "La ficha privada quedó actualizada." });
    } catch (error) {
      toast({ title: "No se pudo guardar", description: error instanceof Error ? error.message : "Revisa los campos e inténtalo de nuevo.", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const addCustomField = () => setField("customFields", [...form.customFields, { label: "", value: "" }]);
  const removeCustomField = (index: number) =>
    setField("customFields", form.customFields.filter((_, itemIndex) => itemIndex !== index));

  if (isLoading) {
    return <div className="flex min-h-[420px] items-center justify-center"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.24em] text-primary">Registro privado del taller</p>
          <h1 className="mt-2 text-3xl font-display font-bold tracking-tight sm:text-4xl">Entrada directa</h1>
          <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
            Fichas internas para personas que llegan directamente al taller. Los documentos de identidad solo se sirven a administradores.
          </p>
        </div>
        <Button onClick={startNew}><Plus className="mr-2 h-4 w-4" />Nuevo trabajador</Button>
      </div>

      <div className="flex items-start gap-3 border border-amber-500/30 bg-amber-500/5 p-4 text-sm">
        <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
        <p className="text-muted-foreground"><strong className="text-foreground">Información sensible.</strong> Verifica el OCR manualmente y conserva la foto solo mientras sea necesaria para la operación.</p>
      </div>

      <div className="flex min-h-[650px] flex-col gap-5 lg:flex-row">
        <aside className="flex w-full shrink-0 flex-col overflow-hidden rounded-lg border border-border bg-card shadow-sm lg:w-[360px]">
          <div className="space-y-3 border-b border-border bg-muted/20 p-4">
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-2 font-semibold"><HardHat className="h-5 w-5 text-primary" />Trabajadores</h2>
              <Badge variant="secondary">{filteredWorkers.length}</Badge>
            </div>
            <div className="relative">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Buscar nombre, ID, ciudad..." className="pl-9" />
            </div>
            <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value as Status | "all")} className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm">
              <option value="all">Todos los estados</option>
              <option value="new">Nuevos</option>
              <option value="reviewing">En revisión</option>
              <option value="approved">Aprobados</option>
              <option value="rejected">No continuar</option>
              <option value="archived">Archivados</option>
            </select>
          </div>
          <div className="flex-1 overflow-y-auto p-2">
            {filteredWorkers.length === 0 ? (
              <div className="p-8 text-center text-sm text-muted-foreground">No hay registros que coincidan.</div>
            ) : filteredWorkers.map((worker) => (
              <button key={worker.id} onClick={() => selectWorker(worker)} className={`w-full rounded-md p-3 text-left transition-colors ${selectedId === worker.id && !isCreating ? "bg-primary/10" : "hover:bg-muted/50"}`}>
                <div className="flex items-start justify-between gap-2">
                  <span className="truncate font-semibold">{worker.fullName}</span>
                  <span className="shrink-0 rounded bg-muted px-1.5 py-0.5 text-[10px] font-semibold uppercase">{statusLabel(worker.status as Status)}</span>
                </div>
                <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
                  <span>{worker.specialties?.map((item) => item === "welding" ? "Soldadura" : "Pintura").join(" · ") || "Sin especialidad"}</span>
                  {worker.city && <span>{worker.city}</span>}
                </div>
              </button>
            ))}
          </div>
        </aside>

        <section className="min-w-0 flex-1 overflow-hidden rounded-lg border border-border bg-card shadow-sm">
          {!isCreating && !selectedWorker ? (
            <div className="flex h-full min-h-[500px] flex-col items-center justify-center gap-3 p-8 text-center text-muted-foreground">
              <UserRound className="h-12 w-12 opacity-20" />
              <p>Selecciona una ficha o crea un nuevo registro.</p>
            </div>
          ) : (
            <div className="h-full overflow-y-auto">
              <div className="flex flex-col gap-3 border-b border-border bg-muted/10 p-5 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-primary">{isCreating ? "Nueva ficha" : "Ficha privada"}</p>
                  <h2 className="mt-1 text-2xl font-bold">{form.fullName || "Trabajador sin nombre"}</h2>
                  {!isCreating && selectedWorker && <p className="mt-1 text-xs text-muted-foreground">Registrado el {format(new Date(selectedWorker.createdAt), "d MMM yyyy, HH:mm", { locale: es })}</p>}
                </div>
                <div className="flex items-center gap-2">
                  <select value={form.status} onChange={(event) => setField("status", event.target.value as Status)} className="h-9 rounded-md border border-input bg-background px-3 text-sm">
                    {(["new", "reviewing", "approved", "rejected", "archived"] as Status[]).map((status) => <option key={status} value={status}>{statusLabel(status)}</option>)}
                  </select>
                  <Button onClick={save} disabled={saving || uploadingDocument}>{saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <BadgeCheck className="mr-2 h-4 w-4" />}Guardar</Button>
                </div>
              </div>

              <div className="grid gap-7 p-5 xl:grid-cols-[minmax(0,1fr)_300px]">
                <div className="space-y-7">
                  <section>
                    <h3 className="mb-3 flex items-center gap-2 border-b border-border pb-2 text-xs font-bold uppercase tracking-wider text-muted-foreground"><UserRound className="h-4 w-4" />Datos personales</h3>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <label className="sm:col-span-2"><span className="field-label">Nombre completo *</span><Input value={form.fullName} onChange={(event) => setField("fullName", event.target.value)} placeholder="Nombre y apellidos" /></label>
                      <label><span className="field-label">Número de identificación</span><Input value={form.idNumber} onChange={(event) => setField("idNumber", event.target.value)} /></label>
                      <label><span className="field-label">Tipo de documento</span><Input value={form.idType} onChange={(event) => setField("idType", event.target.value)} placeholder="Driver license, ID..." /></label>
                      <label><span className="field-label">País / estado emisor</span><Input value={form.idCountry} onChange={(event) => setField("idCountry", event.target.value)} /></label>
                      <label><span className="field-label">Ciudad</span><Input value={form.city} onChange={(event) => setField("city", event.target.value)} /></label>
                      <label><span className="field-label">Teléfono</span><Input value={form.phone} onChange={(event) => setField("phone", event.target.value)} /></label>
                      <label><span className="field-label">Email</span><Input type="email" value={form.email} onChange={(event) => setField("email", event.target.value)} /></label>
                    </div>
                  </section>

                  <section>
                    <h3 className="mb-3 flex items-center gap-2 border-b border-border pb-2 text-xs font-bold uppercase tracking-wider text-muted-foreground"><BriefcaseBusiness className="h-4 w-4" />Trabajo demostrado</h3>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div><span className="field-label">Especialidad</span><div className="flex flex-wrap gap-2">
                        {(["welding", "painting"] as Specialty[]).map((specialty) => <button type="button" key={specialty} onClick={() => toggleSpecialty(specialty)} className={`rounded-md border px-3 py-2 text-sm ${form.specialties.includes(specialty) ? "border-primary bg-primary/10 text-primary" : "border-input hover:border-primary/50"}`}>{specialty === "welding" ? "Soldadura" : "Pintura"}</button>)}
                      </div></div>
                      <label><span className="field-label">Nivel demostrado</span><select value={form.demonstratedLevel} onChange={(event) => setField("demonstratedLevel", event.target.value as Level | "")} className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm">{(["", "beginner", "intermediate", "advanced", "expert"] as const).map((level) => <option key={level} value={level}>{levelLabel(level)}</option>)}</select></label>
                    </div>
                  </section>

                  <section>
                    <div className="mb-3 flex items-center justify-between border-b border-border pb-2"><h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Campos personalizados</h3><Button type="button" variant="outline" size="sm" onClick={addCustomField}><Plus className="mr-1 h-3 w-3" />Agregar campo</Button></div>
                    {form.customFields.length === 0 ? <p className="text-sm text-muted-foreground">Agrega referencias, disponibilidad, tarifa esperada u otro dato interno.</p> : <div className="space-y-2">{form.customFields.map((field, index) => <div key={index} className="flex gap-2"><Input placeholder="Campo" value={field.label} onChange={(event) => setField("customFields", form.customFields.map((item, itemIndex) => itemIndex === index ? { ...item, label: event.target.value } : item))} /><Input placeholder="Valor" value={field.value} onChange={(event) => setField("customFields", form.customFields.map((item, itemIndex) => itemIndex === index ? { ...item, value: event.target.value } : item))} /><Button type="button" variant="ghost" size="icon" onClick={() => removeCustomField(index)} aria-label="Eliminar campo"><Trash2 className="h-4 w-4 text-muted-foreground" /></Button></div>)}</div>}
                  </section>

                  <section>
                    <h3 className="mb-3 border-b border-border pb-2 text-xs font-bold uppercase tracking-wider text-muted-foreground">Notas privadas del taller</h3>
                    <Textarea value={form.privateNotes} onChange={(event) => setField("privateNotes", event.target.value)} placeholder="Prueba práctica, referencias, disponibilidad, observaciones..." className="min-h-[150px]" />
                  </section>
                </div>

                <aside className="space-y-5">
                  <section className="border border-border bg-muted/10 p-4">
                    <h3 className="flex items-center gap-2 text-sm font-semibold"><FileImage className="h-4 w-4 text-primary" />Documento de identidad</h3>
                    <p className="mt-1 text-xs leading-5 text-muted-foreground">La imagen se guarda en almacenamiento privado y no se muestra en rutas públicas.</p>
                    {(previewUrl || (!isCreating && selectedWorker?.hasIdDocument)) && <img src={previewUrl || `${BASE}/api/hiring/direct-workers/${selectedId}/id-document`} alt="Documento de identidad" className="mt-4 aspect-[4/3] w-full rounded border border-border bg-background object-contain" />}
                    <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(event) => { const file = event.target.files?.[0]; if (file) void handleDocument(file); event.currentTarget.value = ""; }} />
                    <Button type="button" variant="outline" className="mt-4 w-full" onClick={() => fileRef.current?.click()} disabled={uploadingDocument}>{uploadingDocument ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Upload className="mr-2 h-4 w-4" />}{uploadingDocument ? "Subiendo y leyendo..." : form.idDocumentFilename ? "Reemplazar documento" : "Subir foto"}</Button>
                    {form.idDocumentFilename && <p className="mt-2 truncate text-xs text-muted-foreground" title={form.idDocumentFilename}>{form.idDocumentFilename}</p>}
                  </section>
                  <section className="border border-primary/20 bg-primary/5 p-4">
                    <div className="flex items-start gap-2"><Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-primary" /><p className="text-xs leading-5 text-muted-foreground"><strong className="text-foreground">OCR asistido.</strong> La extracción es una sugerencia. Confirma número, nombre y tipo de documento contra la foto.</p></div>
                  </section>
                </aside>
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}