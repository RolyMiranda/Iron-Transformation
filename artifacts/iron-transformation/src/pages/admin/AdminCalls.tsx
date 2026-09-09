import { useCallback, useEffect, useMemo, useState } from "react";
import { Check, ChevronDown, Clock3, Filter, PhoneCall, RefreshCw, Save, ShieldCheck } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import GoogleVoiceActions from "@/components/admin/GoogleVoiceActions";

const BASE = import.meta.env.BASE_URL?.replace(/\/$/, "") || "";

type CallRecord = {
  id: number;
  providerCallSid: string;
  callStatus: string;
  source: string;
  fromPhone: string | null;
  phoneMasked: string | null;
  toPhone: string | null;
  campaign: string | null;
  gclid: string | null;
  landingPage: string | null;
  pagePath: string | null;
  placement: string | null;
  durationSeconds: number | null;
  qualificationStatus: string;
  outcome: string;
  customerName: string | null;
  customerId: number | null;
  quoteId: number | null;
  notes: string | null;
  callStartedAt: string | null;
  callEndedAt: string | null;
  createdAt: string;
};

type CallConfig = {
  enabled: boolean;
  siteNumber: string | null;
  googleAdsNumber: string | null;
  forwardTo: string | null;
  qualificationSeconds: number;
  recordCalls: boolean;
  webhookUrls: { voice: string; status: string };
};

function formatDate(value: string | null) {
  if (!value) return "—";
  return new Intl.DateTimeFormat("es-US", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

function formatDuration(value: number | null) {
  if (value === null) return "En curso";
  const minutes = Math.floor(value / 60);
  const seconds = value % 60;
  return `${minutes}:${String(seconds).padStart(2, "0")}`;
}

function labelSource(source: string) {
  if (source === "google_ads") return "Google Ads";
  if (source === "site") return "Sitio";
  return "Sin asignar";
}

function labelStatus(status: string) {
  return status === "completed" ? "Completada" : status === "no-answer" ? "No contestada" : status === "busy" ? "Ocupado" : status;
}

export default function AdminCalls() {
  const { toast } = useToast();
  const [records, setRecords] = useState<CallRecord[]>([]);
  const [config, setConfig] = useState<CallConfig | null>(null);
  const [source, setSource] = useState("all");
  const [status, setStatus] = useState("all");
  const [outcome, setOutcome] = useState("all");
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState<number | null>(null);
  const [drafts, setDrafts] = useState<Record<number, Partial<CallRecord>>>({});

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ limit: "200" });
      if (source !== "all") params.set("source", source);
      if (status !== "all") params.set("status", status);
      if (outcome !== "all") params.set("outcome", outcome);
      const [recordsResponse, configResponse] = await Promise.all([
        fetch(`${BASE}/api/call-tracking/records?${params.toString()}`, { credentials: "include" }),
        fetch(`${BASE}/api/call-tracking/config`, { credentials: "include" }),
      ]);
      const nextRecords = await recordsResponse.json();
      const nextConfig = await configResponse.json();
      if (!recordsResponse.ok) throw new Error(nextRecords.error || "No se pudieron cargar las llamadas.");
      setRecords(Array.isArray(nextRecords) ? nextRecords : []);
      if (configResponse.ok) setConfig(nextConfig);
    } catch (error) {
      toast({
        title: "No se pudieron cargar las llamadas",
        description: error instanceof Error ? error.message : "Error desconocido.",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  }, [outcome, source, status, toast]);

  useEffect(() => {
    void load();
  }, [load]);

  const updateDraft = (id: number, values: Partial<CallRecord>) => {
    setDrafts((current) => ({ ...current, [id]: { ...current[id], ...values } }));
  };

  const save = async (record: CallRecord) => {
    const draft = drafts[record.id];
    if (!draft) return;
    setSavingId(record.id);
    try {
      const response = await fetch(`${BASE}/api/call-tracking/records/${record.id}`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          outcome: draft.outcome,
          qualificationStatus: draft.qualificationStatus,
          notes: draft.notes,
          customerName: draft.customerName,
          customerId: draft.customerId ? Number(draft.customerId) : null,
          quoteId: draft.quoteId ? Number(draft.quoteId) : null,
        }),
      });
      const updated = await response.json();
      if (!response.ok) throw new Error(updated.error || "No se pudo guardar la llamada.");
      setRecords((current) => current.map((item) => item.id === record.id ? updated : item));
      setDrafts((current) => {
        const next = { ...current };
        delete next[record.id];
        return next;
      });
      toast({ title: "Llamada actualizada" });
    } catch (error) {
      toast({ title: "No se pudo guardar", description: error instanceof Error ? error.message : "Error desconocido.", variant: "destructive" });
    } finally {
      setSavingId(null);
    }
  };

  const pending = useMemo(() => records.filter((record) => record.qualificationStatus === "unreviewed").length, [records]);

  return (
    <div className="space-y-8">
      <section className="relative overflow-hidden border border-border bg-card p-6 sm:p-8">
        <div className="pointer-events-none absolute right-0 top-0 h-full w-1/3 bg-[linear-gradient(120deg,transparent,hsl(var(--primary)/0.12))]" />
        <div className="relative flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.28em] text-primary">Adquisición y ventas</p>
            <h1 className="mt-3 text-4xl font-display font-bold tracking-tight">Llamadas y conversiones</h1>
            <p className="mt-3 max-w-2xl text-sm leading-6 text-muted-foreground">
              Las llamadas de Google Voice se gestionan en Google Voice. Los registros históricos se conservan aquí; los teléfonos se guardan cifrados y aquí solo se muestra una versión protegida.
            </p>
            <GoogleVoiceActions compact />
          </div>
          <button type="button" onClick={() => void load()} className="inline-flex items-center justify-center gap-2 border border-border px-4 py-2.5 text-xs font-bold uppercase tracking-widest hover:bg-secondary">
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} /> Actualizar
          </button>
        </div>
        <div className="relative mt-7 grid gap-3 sm:grid-cols-3">
          <div className="border border-border bg-background/60 p-4"><p className="text-[10px] uppercase tracking-widest text-muted-foreground">Registros visibles</p><p className="mt-2 text-2xl font-bold">{records.length}</p></div>
          <div className="border border-border bg-background/60 p-4"><p className="text-[10px] uppercase tracking-widest text-muted-foreground">Pendientes de revisión</p><p className="mt-2 text-2xl font-bold">{pending}</p></div>
          <div className="border border-border bg-background/60 p-4"><p className="text-[10px] uppercase tracking-widest text-muted-foreground">Umbral calificado</p><p className="mt-2 text-2xl font-bold">{config?.qualificationSeconds ?? 60}s</p></div>
        </div>
      </section>

      <section className="border border-border bg-card p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest"><Filter className="h-4 w-4 text-primary" /> Filtros</div>
          <div className="grid gap-3 sm:grid-cols-3">
            {[
              { value: source, set: setSource, options: [["all", "Todas las fuentes"], ["site", "Sitio"], ["google_ads", "Google Ads"]] },
              { value: status, set: setStatus, options: [["all", "Todos los estados"], ["completed", "Completadas"], ["no-answer", "No contestadas"], ["busy", "Ocupado"]] },
              { value: outcome, set: setOutcome, options: [["all", "Todos los resultados"], ["pending", "Pendientes"], ["won", "Ganadas"], ["lost", "No convertidas"], ["follow_up", "Seguimiento"]] },
            ].map((filter) => (
              <label key={filter.value + filter.options[0][0]} className="relative">
                <span className="sr-only">Filtro</span>
                <select value={filter.value} onChange={(event) => filter.set(event.target.value)} className="h-10 min-w-44 appearance-none border border-border bg-background px-3 pr-9 text-xs">
                  {filter.options.map(([optionValue, optionLabel]) => <option key={optionValue} value={optionValue}>{optionLabel}</option>)}
                </select>
                <ChevronDown className="pointer-events-none absolute right-2 top-3 h-4 w-4 text-muted-foreground" />
              </label>
            ))}
          </div>
        </div>
      </section>

      {!config?.enabled && (
        <section className="border border-amber-500/40 bg-amber-500/10 p-5 text-sm">
          <p className="font-semibold">El tracking de llamadas todavía está apagado.</p>
           <p className="mt-1 text-muted-foreground">Google Voice no entrega webhooks de llamadas a este sitio. Usa los accesos directos de Google Voice para gestionar la conversación.</p>
        </section>
      )}

      {config && (
        <section className="grid gap-3 border border-border bg-card p-5 text-xs sm:grid-cols-2 lg:grid-cols-4">
          <div><p className="uppercase tracking-widest text-muted-foreground">Número del sitio</p><p className="mt-2 font-semibold">{config.siteNumber || "Sin configurar"}</p></div>
          <div><p className="uppercase tracking-widest text-muted-foreground">Número Google Ads</p><p className="mt-2 font-semibold">{config.googleAdsNumber || "Sin configurar"}</p></div>
          <div><p className="uppercase tracking-widest text-muted-foreground">Desvío</p><p className="mt-2 font-semibold">{config.forwardTo || "Sin configurar"}</p></div>
          <div><p className="uppercase tracking-widest text-muted-foreground">Grabaciones</p><p className="mt-2 font-semibold">{config.recordCalls ? "Activas" : "Desactivadas"}</p></div>
        </section>
      )}

      <section className="space-y-4">
        {loading ? (
          <div className="flex items-center justify-center border border-border bg-card py-16 text-sm text-muted-foreground"><RefreshCw className="mr-2 h-4 w-4 animate-spin" /> Cargando llamadas…</div>
        ) : records.length === 0 ? (
           <div className="border border-dashed border-border bg-card px-6 py-16 text-center"><PhoneCall className="mx-auto h-8 w-8 text-muted-foreground" /><p className="mt-4 font-semibold">Todavía no hay llamadas documentadas</p><p className="mt-2 text-sm text-muted-foreground">Google Voice se gestiona desde su aplicación y no envía registros automáticos a este panel.</p></div>
        ) : records.map((record) => {
          const draft = drafts[record.id] || record;
          return (
            <article key={record.id} className="border border-border bg-card p-5">
              <div className="flex flex-col gap-5 xl:flex-row xl:items-start xl:justify-between">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 bg-primary/10 px-2 py-1 text-[10px] font-bold uppercase tracking-widest text-primary"><PhoneCall className="h-3 w-3" /> {record.phoneMasked || "Número oculto"}</span>
                    <span className="border border-border px-2 py-1 text-[10px] font-bold uppercase tracking-widest">{labelSource(record.source)}</span>
                    <span className="border border-border px-2 py-1 text-[10px] uppercase tracking-widest">{labelStatus(record.callStatus)}</span>
                    {record.qualificationStatus === "qualified" && <span className="inline-flex items-center gap-1 bg-emerald-500/10 px-2 py-1 text-[10px] font-bold uppercase tracking-widest text-emerald-700"><Check className="h-3 w-3" /> Calificada</span>}
                  </div>
                  <div className="mt-4 grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-4">
                    <div><p className="text-[10px] uppercase tracking-widest text-muted-foreground">Fecha</p><p className="mt-1 font-medium">{formatDate(record.callStartedAt || record.createdAt)}</p></div>
                    <div><p className="text-[10px] uppercase tracking-widest text-muted-foreground">Duración</p><p className="mt-1 flex items-center gap-1 font-medium"><Clock3 className="h-3.5 w-3.5 text-primary" />{formatDuration(record.durationSeconds)}</p></div>
                    <div><p className="text-[10px] uppercase tracking-widest text-muted-foreground">Campaña</p><p className="mt-1 font-medium">{record.campaign || "Orgánica / no asignada"}</p></div>
                    <div><p className="text-[10px] uppercase tracking-widest text-muted-foreground">Página / posición</p><p className="mt-1 truncate font-medium">{record.pagePath || record.landingPage || "No disponible"}{record.placement ? ` · ${record.placement}` : ""}</p></div>
                  </div>
                  {record.gclid && <p className="mt-4 text-xs text-muted-foreground">GCLID capturado para futura importación offline de conversiones.</p>}
                </div>
                <div className="grid gap-3 sm:grid-cols-2 xl:w-[430px]">
                  <label className="text-xs"><span className="mb-1.5 block font-bold uppercase tracking-widest text-muted-foreground">Resultado</span><select value={draft.outcome || "pending"} onChange={(event) => updateDraft(record.id, { outcome: event.target.value })} className="h-10 w-full border border-border bg-background px-3"><option value="pending">Pendiente</option><option value="follow_up">Seguimiento</option><option value="won">Ganada</option><option value="lost">No convertida</option></select></label>
                  <label className="text-xs"><span className="mb-1.5 block font-bold uppercase tracking-widest text-muted-foreground">Calificación</span><select value={draft.qualificationStatus || "unreviewed"} onChange={(event) => updateDraft(record.id, { qualificationStatus: event.target.value })} className="h-10 w-full border border-border bg-background px-3"><option value="unreviewed">Sin revisar</option><option value="qualified">Calificada</option><option value="unqualified">No calificada</option></select></label>
                  <label className="text-xs sm:col-span-2"><span className="mb-1.5 block font-bold uppercase tracking-widest text-muted-foreground">Nombre o referencia interna</span><input value={draft.customerName || ""} onChange={(event) => updateDraft(record.id, { customerName: event.target.value })} className="h-10 w-full border border-border bg-background px-3" placeholder="Opcional" /></label>
                  <label className="text-xs sm:col-span-2"><span className="mb-1.5 block font-bold uppercase tracking-widest text-muted-foreground">Notas</span><textarea value={draft.notes || ""} onChange={(event) => updateDraft(record.id, { notes: event.target.value })} className="min-h-20 w-full resize-y border border-border bg-background px-3 py-2" placeholder="Qué pidió, próximo paso o motivo de no conversión" /></label>
                  <div className="flex items-center justify-between gap-3 sm:col-span-2">
                    <div className="flex items-center gap-1 text-[10px] text-muted-foreground"><ShieldCheck className="h-3.5 w-3.5 text-primary" /> PII protegida</div>
                    <button type="button" disabled={!drafts[record.id] || savingId === record.id} onClick={() => void save(record)} className="inline-flex items-center gap-2 bg-primary px-4 py-2.5 text-xs font-bold uppercase tracking-widest text-primary-foreground disabled:opacity-40"><Save className="h-3.5 w-3.5" /> {savingId === record.id ? "Guardando…" : "Guardar"}</button>
                  </div>
                </div>
              </div>
            </article>
          );
        })}
      </section>
    </div>
  );
}