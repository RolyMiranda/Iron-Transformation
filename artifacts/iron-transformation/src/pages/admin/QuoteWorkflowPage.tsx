import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useSearch } from "wouter";
import {
  getListQuoteWorkflowHistoryQueryKey,
  useGetQuoteWorkflowMigrationPreview,
  useListQuoteWorkflow,
  type QuoteWorkflowItem,
  type QuoteWorkflowLostInputReason,
  type QuoteUpdate,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { AlertCircle, ArrowRight, Check, Clock3, RotateCcw, Search, ShieldCheck } from "lucide-react";
import { Badge } from "@workspace/iron-transformation-design-system/components/ui/badge";
import { Button } from "@workspace/iron-transformation-design-system/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@workspace/iron-transformation-design-system/components/ui/card";
import { Input } from "@workspace/iron-transformation-design-system/components/ui/input";
import { Label } from "@workspace/iron-transformation-design-system/components/ui/label";
import { Skeleton } from "@workspace/iron-transformation-design-system/components/ui/skeleton";
import { Textarea } from "@workspace/iron-transformation-design-system/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@workspace/iron-transformation-design-system/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@workspace/iron-transformation-design-system/components/ui/dialog";
import { QuoteWorkflowHistory } from "@/components/admin/quote-workflow/QuoteWorkflowHistory";
import { QuoteSummary, QuoteWorkflowStageFields } from "@/components/admin/quote-workflow/QuoteWorkflowStageFields";
import { useQuoteWorkflowActions } from "@/hooks/useQuoteWorkflowActions";

const STAGES = [
  "Lead nuevo",
  "Contactado",
  "Visita y medidas",
  "Cotización enviada",
  "Aprobado y depósito",
  "En producción",
  "Instalación agendada",
  "Instalado",
  "Facturado",
  "Pagado",
] as const;

const LOST_REASONS: QuoteWorkflowLostInputReason[] = [
  "Precio",
  "Tiempo de entrega",
  "Se fue con la competencia",
  "No contestó",
  "Fuera del área de servicio",
  "Otro",
];

type ListFilter = "active" | "closed" | "reviewed" | "lost" | "all";
type Notice = { kind: "error" | "success"; message: string } | null;

function errorMessage(error: unknown) {
  if (error instanceof Error) return error.message;
  if (typeof error === "string") return error;
  return "La solicitud no pudo completarse. Revisa los datos e inténtalo de nuevo.";
}

function money(value: number) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(value);
}

function isLost(item: QuoteWorkflowItem) {
  return Boolean(item.workflow.lostAt);
}

function StageStatus({ item, reactivated }: { item: QuoteWorkflowItem; reactivated?: boolean }) {
  const { workflow } = item;
  return (
    <div className="flex flex-wrap gap-1.5" data-testid={`workflow-statuses-${item.quote.id}`}>
      {workflow.stage >= 10 && <Badge variant="secondary" data-testid={`status-closed-${item.quote.id}`}>Cerrada</Badge>}
      {workflow.overdue && <Badge variant="destructive" data-testid={`status-overdue-${item.quote.id}`}>Atrasada</Badge>}
      {workflow.mappedFromLegacy && <Badge variant="outline" data-testid={`status-mapped-${item.quote.id}`}>Mapeada automáticamente</Badge>}
      {workflow.autoReviewedAt && workflow.stage < 10 && <Badge variant="secondary" data-testid={`status-auto-reviewed-${item.quote.id}`}>Auto-revisada</Badge>}
      {workflow.lostAt && <Badge variant="destructive" data-testid={`status-lost-${item.quote.id}`}>Perdida</Badge>}
      {reactivated && <Badge variant="default" data-testid={`status-reactivated-${item.quote.id}`}>Reactivada</Badge>}
    </div>
  );
}

function MigrationPreview() {
  const preview = useGetQuoteWorkflowMigrationPreview();
  const { initialize, refresh } = useQuoteWorkflowActions();
  const [notice, setNotice] = useState<Notice>(null);
  const endpoint = "/api/quotes/workflow/migration-preview";

  const startInitialization = async () => {
    setNotice(null);
    try {
      await initialize.mutateAsync();
      await refresh();
      setNotice({ kind: "success", message: "El flujo quedó inicializado. Los leads sin contacto de más de siete días se marcarán como Cerrada." });
    } catch (error) {
      setNotice({ kind: "error", message: errorMessage(error) });
    }
  };

  if (preview.isLoading) {
    return (
      <Card data-testid="workflow-migration-loading">
        <CardHeader><Skeleton className="h-6 w-56" /><Skeleton className="h-4 w-full" /></CardHeader>
        <CardContent><Skeleton className="h-28 w-full" /></CardContent>
      </Card>
    );
  }
  if (preview.isError || !preview.data) {
    return (
      <Card className="border-destructive/50" data-testid="workflow-migration-error">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base"><AlertCircle className="h-4 w-4 text-destructive" />No se pudo cargar el resumen de migración</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <p className="text-sm text-muted-foreground">La inicialización queda deshabilitada hasta poder leer la vista previa.</p>
          <Button variant="outline" onClick={() => void preview.refetch()} data-testid="button-retry-migration-preview">Reintentar vista previa</Button>
        </CardContent>
      </Card>
    );
  }

  if (preview.data.initialized) return null;
  return (
    <Card className="border-primary/50" data-testid="workflow-migration-preview">
      <CardHeader>
        <div className="flex items-start gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center border border-primary/40 bg-primary/10 text-primary">
            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
          </div>
          <div>
            <CardTitle className="text-lg">Vista previa antes de inicializar</CardTitle>
            <p className="mt-1 text-sm text-muted-foreground">
              Se aplicará el mapeo automático aprobado y se conservará el historial. Los leads nuevos sin contacto con más de siete días se marcarán como Cerrada.
            </p>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-y border-border py-3 text-sm">
          <span><strong className="font-mono text-lg">{preview.data.total}</strong> cotizaciones incluidas</span>
          <span><strong className="font-mono text-lg">{preview.data.staleNewLeadCount}</strong> leads nuevos de más de siete días se cerrarán</span>
          <span className="text-xs text-muted-foreground">Endpoint de vista previa: <code className="break-all font-mono">{endpoint}</code></span>
        </div>
        {preview.data.groups.length ? (
          <div className="overflow-x-auto border border-border">
            <table className="w-full min-w-max text-left text-sm" data-testid="migration-preview-table">
              <thead className="bg-secondary text-xs text-muted-foreground">
                <tr>
                  <th className="p-3 font-semibold">Estado existente</th>
                  <th className="p-3 font-semibold">Seguimiento</th>
                  <th className="p-3 font-semibold">Expediente / pago</th>
                  <th className="p-3 font-semibold">Destino automático</th>
                  <th className="p-3 text-right font-semibold">Registros</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {preview.data.groups.map((group, index) => (
                  <tr key={`${group.quoteStatus}-${group.followUpStatus}-${index}`} data-testid={`migration-group-${index}`}>
                    <td className="p-3">{group.quoteStatus}</td>
                    <td className="p-3">{group.followUpStatus}</td>
                    <td className="p-3">{group.dossierStatus || "—"} / {group.paymentStatus || "—"}</td>
                    <td className="p-3">{group.targetStage} · {group.targetLabel}{group.lost ? " · Perdida" : ""}</td>
                    <td className="p-3 text-right font-mono">{group.count}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <p className="text-sm text-muted-foreground">No hay cotizaciones heredadas que mapear.</p>}
        {notice && <p role={notice.kind === "error" ? "alert" : "status"} className={notice.kind === "error" ? "text-sm text-destructive" : "text-sm text-primary"} data-testid="migration-notice">{notice.message}</p>}
        <Button onClick={() => void startInitialization()} disabled={initialize.isPending} data-testid="button-initialize-quote-workflow">
          {initialize.isPending ? "Inicializando…" : "Inicializar etapas con mapeo automático"}
        </Button>
      </CardContent>
    </Card>
  );
}

function WorkflowStepNavigation({
  item,
  selectedStage,
  onSelect,
}: {
  item: QuoteWorkflowItem;
  selectedStage: number;
  onSelect: (stage: number) => void;
}) {
  const currentStage = item.workflow.stage;
  return (
    <nav aria-label="Etapas de la cotización" className="border border-border bg-card p-3" data-testid={`workflow-step-navigation-${item.quote.id}`}>
      <ol className="grid min-w-0 grid-cols-1 gap-2 sm:grid-cols-2">
        {STAGES.map((label, stage) => {
          const isCurrent = currentStage === stage;
          const isComplete = stage < currentStage;
          const locked = stage > currentStage;
          return (
            <li key={label} className="min-w-0">
              <Button
                type="button"
                variant={selectedStage === stage ? "default" : "ghost"}
                className="h-auto min-h-12 w-full min-w-0 justify-start gap-2 whitespace-normal break-words px-2 py-2 text-left"
                disabled={locked || Boolean(item.workflow.lostAt)}
                aria-current={isCurrent ? "step" : undefined}
                aria-label={`Etapa ${stage}: ${label}${locked ? ", bloqueada" : ""}`}
                data-testid={`button-workflow-stage-${stage}-${item.quote.id}`}
                onClick={() => onSelect(stage)}
              >
                <span className={`flex h-6 w-6 shrink-0 items-center justify-center border text-xs ${isComplete ? "border-primary bg-primary text-primary-foreground" : "border-border"}`}>
                  {isComplete ? <Check className="h-3.5 w-3.5" /> : stage}
                </span>
                <span className="min-w-0 flex-1 whitespace-normal break-words text-xs leading-snug">{label}</span>
                {isCurrent && <span className="shrink-0 border border-primary/40 bg-primary/10 px-1.5 py-1 text-[9px] font-bold uppercase leading-none tracking-wider text-primary">Actual</span>}
                {locked && <span className="shrink-0 border border-border px-1.5 py-1 text-[9px] uppercase leading-none text-muted-foreground">Bloqueada</span>}
              </Button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

function QuoteWorkflowEditor({ item }: { item: QuoteWorkflowItem }) {
  const actions = useQuoteWorkflowActions();
  const dataMutation = actions.updateData;
  const queryClient = useQueryClient();
  const saveMutationRef = useRef(dataMutation.mutateAsync);
  saveMutationRef.current = dataMutation.mutateAsync;
  const quoteSaveMutationRef = useRef(actions.updateQuote.mutateAsync);
  quoteSaveMutationRef.current = actions.updateQuote.mutateAsync;
  const [selectedStage, setSelectedStage] = useState(item.workflow.stage);
  const [formData, setFormData] = useState<Record<string, unknown>>(() => ({ ...(item.workflow.data ?? {}) }));
  const [quoteDraft, setQuoteDraft] = useState<Partial<QuoteUpdate>>({});
  const formDataRef = useRef(formData);
  formDataRef.current = formData;
  const quoteDraftRef = useRef(quoteDraft);
  quoteDraftRef.current = quoteDraft;
  const dirtyRef = useRef<Record<string, unknown>>({});
  const quoteDirtyRef = useRef<Partial<QuoteUpdate>>({});
  const inFlightRef = useRef<Promise<boolean> | null>(null);
  const quoteInFlightRef = useRef<Promise<boolean> | null>(null);
  const [dirtyVersion, setDirtyVersion] = useState(0);
  const [saveState, setSaveState] = useState<"saved" | "saving" | "error">("saved");
  const [notice, setNotice] = useState<Notice>(null);
  const [lostOpen, setLostOpen] = useState(false);
  const [lostReason, setLostReason] = useState<QuoteWorkflowLostInputReason | "">("");
  const [lostNote, setLostNote] = useState("");
  const [lossPending, setLossPending] = useState(false);
  const [reactivatePending, setReactivatePending] = useState(false);
  const editorIdentity = String(item.quote.id);
  const initializedEditorRef = useRef(editorIdentity);
  const saveErrorRef = useRef<string | null>(null);

  useEffect(() => {
    if (initializedEditorRef.current === editorIdentity) return;
    initializedEditorRef.current = editorIdentity;
    const nextData = { ...(item.workflow.data ?? {}) };
    setFormData(nextData);
    formDataRef.current = nextData;
    dirtyRef.current = {};
    quoteDraftRef.current = {};
    quoteDirtyRef.current = {};
    setQuoteDraft({});
    setSaveState("saved");
    setNotice(null);
    saveErrorRef.current = null;
  }, [editorIdentity, item.workflow.data]);

  const flushSave = useCallback(async () => {
    if (inFlightRef.current) {
      const previousSave = await inFlightRef.current;
      if (!previousSave) return false;
      if (Object.keys(dirtyRef.current).length) return flushSave();
      return true;
    }
    const patch = { ...dirtyRef.current };
    const keys = Object.keys(patch);
    if (keys.length === 0) return true;
    setSaveState("saving");
    setNotice(null);
    const request = saveMutationRef.current({ id: item.quote.id, data: { data: patch } })
      .then(async () => {
        for (const key of keys) {
          if (Object.is(dirtyRef.current[key], patch[key])) delete dirtyRef.current[key];
        }
        await actions.refresh(item.quote.id);
        setSaveState(Object.keys(dirtyRef.current).length ? "saving" : "saved");
        saveErrorRef.current = null;
        return true;
      })
      .catch((error: unknown) => {
        const message = errorMessage(error);
        saveErrorRef.current = message;
        setSaveState("error");
        setNotice({ kind: "error", message: `No se guardaron los cambios: ${message}` });
        return false;
      })
      .finally(() => {
        inFlightRef.current = null;
      });
    inFlightRef.current = request;
    return request;
  }, [actions, item.quote.id]);

  const flushSaveRef = useRef(flushSave);
  flushSaveRef.current = flushSave;
  useEffect(() => {
    if (Object.keys(dirtyRef.current).length === 0) return;
    const timer = window.setTimeout(() => void flushSaveRef.current(), 550);
    return () => window.clearTimeout(timer);
  }, [dirtyVersion, item.quote.id, selectedStage]);

  const flushQuoteSave = useCallback(async () => {
    if (quoteInFlightRef.current) {
      const previousSave = await quoteInFlightRef.current;
      if (!previousSave) return false;
      if (Object.keys(quoteDirtyRef.current).length) return flushQuoteSave();
      return true;
    }
    const patch = { ...quoteDirtyRef.current };
    const keys = Object.keys(patch) as Array<keyof QuoteUpdate>;
    if (keys.length === 0) return true;
    setSaveState("saving");
    setNotice(null);
    const request = quoteSaveMutationRef.current({ id: item.quote.id, data: patch })
      .then(async () => {
        for (const key of keys) {
          if (Object.is(quoteDirtyRef.current[key], patch[key])) {
            delete quoteDirtyRef.current[key];
            const nextDraft = { ...quoteDraftRef.current };
            delete nextDraft[key];
            quoteDraftRef.current = nextDraft;
            setQuoteDraft(nextDraft);
          }
        }
        await actions.refresh(item.quote.id);
        setSaveState(Object.keys(quoteDirtyRef.current).length ? "saving" : "saved");
        return true;
      })
      .catch((error: unknown) => {
        setSaveState("error");
        setNotice({ kind: "error", message: `No se guardaron los datos del lead: ${errorMessage(error)}` });
        return false;
      })
      .finally(() => {
        quoteInFlightRef.current = null;
      });
    quoteInFlightRef.current = request;
    return request;
  }, [actions, item.quote.id]);

  const flushQuoteSaveRef = useRef(flushQuoteSave);
  flushQuoteSaveRef.current = flushQuoteSave;
  useEffect(() => {
    if (Object.keys(quoteDirtyRef.current).length === 0) return;
    const timer = window.setTimeout(() => void flushQuoteSaveRef.current(), 550);
    return () => window.clearTimeout(timer);
  }, [dirtyVersion, item.quote.id]);

  const flushAll = useCallback(async () => {
    const quoteSaved = await flushQuoteSaveRef.current();
    if (!quoteSaved) return false;
    return flushSaveRef.current();
  }, []);

  const onFieldChange = (key: string, value: unknown) => {
    const next = { ...formDataRef.current, [key]: value };
    formDataRef.current = next;
    setFormData(next);
    dirtyRef.current[key] = value;
    setDirtyVersion((version) => version + 1);
    setSaveState("saving");
    setNotice(null);
  };

  const onQuoteChange = (key: keyof QuoteUpdate, value: unknown) => {
    const next = { ...quoteDraftRef.current, [key]: value } as Partial<QuoteUpdate>;
    quoteDraftRef.current = next;
    setQuoteDraft(next);
    quoteDirtyRef.current[key] = value as never;
    setDirtyVersion((version) => version + 1);
    setSaveState("saving");
    setNotice(null);
  };

  const chooseStage = async (stage: number) => {
    const saved = await flushAll();
    if (saved) setSelectedStage(stage);
  };

  const advanceStage = async () => {
    setNotice(null);
    const saved = await flushAll();
    if (!saved) return;
    try {
      await actions.advance.mutateAsync({ id: item.quote.id });
      dirtyRef.current = {};
      setSelectedStage(Math.min(item.workflow.stage + 1, 9));
      setNotice({ kind: "success", message: item.workflow.stage === 9 ? "La API aceptó el pago y cerró la cotización." : "La API aceptó la validación y avanzó la etapa." });
      await actions.refresh(item.quote.id);
    } catch (error) {
      setNotice({ kind: "error", message: `No se pudo avanzar: ${errorMessage(error)}` });
      await queryClient.invalidateQueries({ queryKey: getListQuoteWorkflowHistoryQueryKey(item.quote.id) });
      await actions.refresh(item.quote.id);
    }
  };

  const submitLost = async () => {
    setLossPending(true);
    setNotice(null);
    try {
      await actions.markLost.mutateAsync({
        id: item.quote.id,
        data: { reason: lostReason as QuoteWorkflowLostInputReason, note: lostNote.trim() || null },
      });
      setLostOpen(false);
      setLostReason("");
      setLostNote("");
      setNotice({ kind: "success", message: "La cotización quedó marcada como perdida." });
      await actions.refresh(item.quote.id);
    } catch (error) {
      setNotice({ kind: "error", message: `No se pudo marcar como perdida: ${errorMessage(error)}` });
    } finally {
      setLossPending(false);
    }
  };

  const reactivate = async () => {
    setReactivatePending(true);
    setNotice(null);
    try {
      await actions.reactivate.mutateAsync({ id: item.quote.id });
      setNotice({ kind: "success", message: "La cotización fue reactivada por la API." });
      await actions.refresh(item.quote.id);
    } catch (error) {
      setNotice({ kind: "error", message: `No se pudo reactivar: ${errorMessage(error)}` });
    } finally {
      setReactivatePending(false);
    }
  };

  const currentStage = item.workflow.stage;
  const displayQuote = { ...item.quote, ...quoteDraft } as typeof item.quote;
  const isLocked = selectedStage > currentStage || Boolean(item.workflow.lostAt);
  const stageTitle = STAGES[selectedStage] ?? "Cerrada";
  const serverMissingFields = item.workflow.missingFields ?? [];
  return (
    <div className="min-w-0 space-y-4 xl:col-span-2" data-testid={`quote-workflow-editor-${item.quote.id}`}>
      <section className="flex flex-col justify-between gap-3 border border-border bg-card p-4 sm:flex-row sm:items-start">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <p className="font-mono text-xs text-muted-foreground">Cotización #{item.quote.id}</p>
            <Badge variant="secondary" data-testid={`workflow-current-stage-${item.quote.id}`}>Etapa {currentStage}: {STAGES[currentStage] ?? "Cerrada"}</Badge>
          </div>
          <h2 className="mt-1 text-xl font-semibold">{item.quote.customerName}</h2>
          <p className="mt-1 text-sm text-muted-foreground">{item.quote.projectType} · {item.workflow.channel.replaceAll("_", " ")}</p>
          {(item.workflow.quoteNumber || item.workflow.invoiceNumber) && (
            <p className="mt-1 flex flex-wrap gap-x-3 font-mono text-xs text-muted-foreground" data-testid={`workflow-documents-${item.quote.id}`}>
              {item.workflow.quoteNumber && <span>Cotización: {item.workflow.quoteNumber}</span>}
              {item.workflow.invoiceNumber && <span>Factura: {item.workflow.invoiceNumber}</span>}
            </p>
          )}
          <div className="mt-3"><StageStatus item={item} /></div>
        </div>
        <div className="flex flex-wrap gap-2">
          {item.workflow.lostAt ? (
            <Button type="button" variant="outline" onClick={() => void reactivate()} disabled={reactivatePending} data-testid={`button-reactivate-quote-${item.quote.id}`}>
              <RotateCcw className="mr-2 h-4 w-4" />{reactivatePending ? "Reactivando…" : "Reactivar"}
            </Button>
          ) : currentStage < 10 && (
            <Button type="button" variant="outline" onClick={() => setLostOpen(true)} data-testid={`button-mark-lost-${item.quote.id}`}>Marcar perdida</Button>
          )}
          <Button variant="outline" asChild data-testid={`link-open-classic-quote-${item.quote.id}`}>
            <Link href="/admin/quotes?view=classic">Abrir ficha completa</Link>
          </Button>
        </div>
      </section>

      <WorkflowStepNavigation item={item} selectedStage={selectedStage} onSelect={(stage) => void chooseStage(stage)} />

      <section className="border border-border bg-card p-4 sm:p-5" data-testid={`workflow-stage-panel-${item.quote.id}-${selectedStage}`}>
        <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              {selectedStage < currentStage ? "Etapa anterior · editable" : "Etapa actual"}
            </p>
            <h3 className="mt-1 text-lg font-semibold">{selectedStage}. {stageTitle}</h3>
          </div>
          <div className="flex items-center gap-2 text-xs" role="status" data-testid={`workflow-save-state-${item.quote.id}`}>
            {saveState === "saving" ? <><Clock3 className="h-3.5 w-3.5" />Guardando cambios…</>
              : saveState === "error" ? <><AlertCircle className="h-3.5 w-3.5 text-destructive" />Error al guardar</>
                : <><Check className="h-3.5 w-3.5 text-primary" />Guardado</>}
          </div>
        </div>

        {selectedStage === currentStage && serverMissingFields.length > 0 && !item.workflow.lostAt && (
          <div className="mb-4 border border-primary/50 bg-primary/5 p-3" data-testid={`workflow-missing-fields-${item.quote.id}`}>
            <p className="text-sm font-semibold">Campos pendientes informados por el servidor</p>
            <ul className="mt-2 list-inside list-disc space-y-1 text-sm text-muted-foreground">
              {serverMissingFields.map((field) => <li key={field}>{field}</li>)}
            </ul>
          </div>
        )}

        {selectedStage === 9 && (
          <div className="mb-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
            <div className="border border-border p-3"><p className="text-xs font-semibold uppercase text-muted-foreground">Total de cotización, calculado por API</p><p className="mt-1 font-mono font-semibold">{money(item.workflow.quoteTotal)}</p></div>
            <div className="border border-border p-3"><p className="text-xs font-semibold uppercase text-muted-foreground">Saldo, calculado por API</p><p className="mt-1 font-mono font-semibold">{money(item.workflow.balance)}</p></div>
          </div>
        )}

        <QuoteWorkflowStageFields
          quote={displayQuote}
          workflow={item.workflow}
          stage={selectedStage}
          values={formData}
          disabled={isLocked}
          onChange={onFieldChange}
          onBlur={() => void flushSaveRef.current()}
          onQuoteChange={onQuoteChange}
          onQuoteBlur={() => void flushQuoteSaveRef.current()}
        />
        {selectedStage === 9 && item.workflow.channel !== "google_ads" && (
          <p className="mt-3 text-xs text-muted-foreground">La carga de conversión offline solo aplica a cotizaciones del canal Google Ads.</p>
        )}
        {notice && (
          <div className={`mt-4 border p-3 text-sm ${notice.kind === "error" ? "border-destructive/50 text-destructive" : "border-primary/40 text-foreground"}`} role={notice.kind === "error" ? "alert" : "status"} data-testid={`workflow-notice-${item.quote.id}`}>
            {notice.message}
          </div>
        )}
        {saveState === "error" && (
          <Button type="button" className="mt-3" variant="outline" onClick={() => void flushAll()} data-testid={`button-retry-save-${item.quote.id}`}>Reintentar guardado</Button>
        )}
        <div className="mt-5 flex flex-col justify-between gap-3 border-t border-border pt-4 sm:flex-row sm:items-center">
          <p className="text-xs text-muted-foreground">
            {isLocked ? "Las etapas futuras permanecen bloqueadas hasta que el servidor acepte cada avance." : "Los cambios se guardan automáticamente. Puedes editar la etapa actual o etapas anteriores."}
          </p>
          {selectedStage === currentStage && currentStage < 10 && !item.workflow.lostAt && (
             <Button type="button" onClick={() => void advanceStage()} disabled={actions.advance.isPending || saveState === "saving" || serverMissingFields.length > 0} data-testid={`button-advance-workflow-${item.quote.id}`}>
              {actions.advance.isPending ? "Validando…" : currentStage === 9 ? "Validar y cerrar cotización" : "Validar y avanzar"}
              <ArrowRight className="ml-2 h-4 w-4" />
            </Button>
          )}
          {currentStage >= 10 && <Badge variant="secondary" data-testid={`workflow-complete-${item.quote.id}`}>Proceso completado</Badge>}
        </div>
      </section>

      <QuoteWorkflowHistory quoteId={item.quote.id} />

      <Dialog open={lostOpen} onOpenChange={(open) => { setLostOpen(open); if (!open) setLostReason(""); }}>
        <DialogContent data-testid={`dialog-mark-lost-${item.quote.id}`}>
          <DialogHeader>
            <DialogTitle>Marcar cotización como perdida</DialogTitle>
            <DialogDescription>Esta acción se guarda en el servidor y registra un evento en el historial. Selecciona el motivo real.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor={`lost-reason-${item.quote.id}`}>Motivo</Label>
              <Select value={lostReason || "__unset"} onValueChange={(value) => setLostReason(value === "__unset" ? "" : value as QuoteWorkflowLostInputReason)}>
                <SelectTrigger id={`lost-reason-${item.quote.id}`} data-testid={`select-lost-reason-${item.quote.id}`}><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="__unset">Elegir motivo</SelectItem>
                  {LOST_REASONS.map((reason) => <SelectItem key={reason} value={reason}>{reason}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor={`lost-note-${item.quote.id}`}>Nota opcional</Label>
              <Textarea id={`lost-note-${item.quote.id}`} value={lostNote} maxLength={2000} rows={3} onChange={(event) => setLostNote(event.target.value)} data-testid={`textarea-lost-note-${item.quote.id}`} />
            </div>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setLostOpen(false)} data-testid={`button-cancel-lost-${item.quote.id}`}>Cancelar</Button>
            <Button type="button" variant="destructive" onClick={() => void submitLost()} disabled={lossPending || !lostReason} data-testid={`button-confirm-lost-${item.quote.id}`}>{lossPending ? "Guardando…" : "Confirmar pérdida"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default function QuoteWorkflowPage() {
  const queryClient = useQueryClient();
  const list = useListQuoteWorkflow();
  const search = useSearch();
  const requestedQuoteId = Number(new URLSearchParams(search).get("quoteId")) || null;
  const [selectedId, setSelectedId] = useState<number | null>(requestedQuoteId);
  const [filter, setFilter] = useState<ListFilter>(requestedQuoteId ? "all" : "active");
  const [term, setTerm] = useState("");

  const items = list.data?.items ?? [];
  const filteredItems = useMemo(() => items.filter((item) => {
    const lost = isLost(item);
    const autoReviewed = Boolean(item.workflow.autoReviewedAt);
    const filterMatches = filter === "all"
      || (filter === "lost"
        ? lost
          : filter === "closed"
            ? item.workflow.stage >= 10 && !lost
        : filter === "reviewed"
          ? autoReviewed && !lost && item.workflow.stage < 10
          : !lost && !autoReviewed && item.workflow.stage < 10);
    const searchText = `${item.quote.id} ${item.workflow.quoteNumber ?? ""} ${item.quote.customerName} ${item.quote.customerPhone ?? ""} ${item.quote.customerEmail ?? ""} ${item.quote.projectType}`.toLowerCase();
    return filterMatches && searchText.includes(term.toLowerCase());
  }), [items, filter, term]);
  const selected = filteredItems.find((item) => item.quote.id === selectedId)
    ?? filteredItems.find((item) => item.quote.id === requestedQuoteId)
    ?? filteredItems[0];

  useEffect(() => {
    if (selected && selected.quote.id !== selectedId) setSelectedId(selected.quote.id);
  }, [selected, selectedId]);

  if (list.isLoading) {
    return (
      <div className="space-y-4" data-testid="quote-workflow-loading">
        <Skeleton className="h-16 w-full" />
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
          <Skeleton className="h-96 w-full" />
          <div className="space-y-4 xl:col-span-2"><Skeleton className="h-36 w-full" /><Skeleton className="h-64 w-full" /></div>
        </div>
      </div>
    );
  }

  if (list.isError) {
    return (
      <Card className="border-destructive/50" data-testid="quote-workflow-list-error">
        <CardHeader><CardTitle className="flex items-center gap-2"><AlertCircle className="h-5 w-5 text-destructive" />No se pudo cargar el flujo</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          <p className="text-sm text-muted-foreground">El servidor no respondió con las cotizaciones del flujo. No se realizaron cambios.</p>
          <Button variant="outline" onClick={() => void list.refetch()} data-testid="button-retry-quote-workflow">Reintentar</Button>
        </CardContent>
      </Card>
    );
  }

  if (list.data?.initialized === false) {
    return (
      <div className="space-y-4" data-testid="quote-workflow-not-initialized">
        <header className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-primary">Iron Transformation · Ventas y operaciones</p>
            <h1 className="mt-1 text-2xl font-semibold">Flujo de cotizaciones</h1>
            <p className="mt-1 max-w-2xl text-sm text-muted-foreground">Las cotizaciones guardadas aparecerán aquí después de revisar e inicializar el mapeo.</p>
          </div>
          <LegacyLinks />
        </header>
        <MigrationPreview />
      </div>
    );
  }

  const emptyAll = items.length === 0;
  return (
    <div className="space-y-4" data-testid="quote-workflow-page">
      <header className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-primary">Iron Transformation · Ventas y operaciones</p>
          <h1 className="mt-1 text-2xl font-semibold">Flujo de cotizaciones</h1>
          <p className="mt-1 text-sm text-muted-foreground">Seguimiento operativo desde el primer lead hasta el pago y cierre.</p>
        </div>
        <LegacyLinks />
      </header>
      <MigrationPreview />

      {emptyAll ? (
        <Card data-testid="quote-workflow-empty">
          <CardHeader><CardTitle>No hay cotizaciones en el flujo</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            <p className="text-sm text-muted-foreground">Todavía no hay cotizaciones guardadas. Los registros existentes y los leads nuevos se gestionan desde las pantallas heredadas.</p>
            <Button variant="outline" asChild data-testid="link-create-legacy-quote"><Link href="/admin/quotes?view=classic">Abrir gestión completa de cotizaciones</Link></Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-3">
          <aside className="min-w-0 border border-border bg-card" data-testid="quote-workflow-list">
            <div className="space-y-3 border-b border-border p-3">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
                <Input aria-label="Buscar cotización en el flujo" placeholder="Buscar cliente, teléfono o proyecto" value={term} onChange={(event) => setTerm(event.target.value)} className="pl-9" data-testid="input-search-workflow-quotes" />
              </div>
              <div
                className="grid grid-cols-2 gap-2"
                role="group"
                aria-label="Filtrar cotizaciones"
                aria-describedby="workflow-filter-help"
              >
                {[
                  { id: "active" as const, label: "Activas" },
                  { id: "closed" as const, label: "Cerradas", title: "Incluye los leads nuevos sin contacto cerrados después de siete días." },
                  { id: "reviewed" as const, label: "Auto-revisadas", title: "Registros antiguos marcados automáticamente para revisión." },
                  { id: "lost" as const, label: "Perdidas" },
                  { id: "all" as const, label: "Todas" },
                ].map((option) => (
                  <Button
                    key={option.id}
                    type="button"
                    variant={filter === option.id ? "default" : "outline"}
                    size="sm"
                    title={option.title}
                    onClick={() => setFilter(option.id)}
                    className="h-auto min-h-9 w-full min-w-0 justify-center whitespace-normal break-words px-2 py-2 text-center text-xs leading-tight"
                    data-testid={`button-filter-workflow-${option.id}`}
                  >
                    {option.label}
                  </Button>
                ))}
              </div>
              <p id="workflow-filter-help" className="text-xs leading-relaxed text-muted-foreground">
                Activas: en seguimiento. Cerradas: etapa final, incluidos los leads sin contacto tras siete días. Auto-revisadas: registros antiguos señalados por el sistema. Perdidas: oportunidades descartadas.
              </p>
              <p className="text-xs text-muted-foreground" data-testid="workflow-result-count">{filteredItems.length} de {items.length} cotizaciones</p>
            </div>
            <div className="max-h-96 space-y-1 overflow-y-auto p-2">
              {filteredItems.length === 0 ? (
                <div className="space-y-2 p-4 text-center" data-testid="quote-workflow-filter-empty">
                  <p className="text-sm font-semibold">Sin resultados</p>
                  <p className="text-xs text-muted-foreground">Cambia los filtros o el texto de búsqueda.</p>
                  <Button variant="outline" size="sm" onClick={() => { setFilter("all"); setTerm(""); }} data-testid="button-clear-workflow-filters">Limpiar filtros</Button>
                </div>
              ) : filteredItems.map((item) => (
                <Button
                  key={item.quote.id}
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setSelectedId(item.quote.id)}
                  className={`h-auto w-full justify-start whitespace-normal border p-3 text-left transition-colors ${selected?.quote.id === item.quote.id ? "border-primary bg-primary/10" : "border-transparent hover:border-border hover:bg-secondary/60"}`}
                  aria-current={selected?.quote.id === item.quote.id ? "true" : undefined}
                  data-testid={`workflow-quote-list-item-${item.quote.id}`}
                >
                  <div className="w-full min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold">{item.quote.customerName}</p>
                      <p className="mt-1 truncate text-xs text-muted-foreground">{item.quote.projectType}</p>
                    </div>
                    <span className="shrink-0 font-mono text-xs text-muted-foreground">#{item.quote.id}</span>
                  </div>
                  <div className="mt-2 flex items-center justify-between gap-2">
                    <Badge variant={item.workflow.overdue ? "destructive" : "secondary"}>Etapa {item.workflow.stage} · {item.workflow.stage >= 10 ? "Cerrada" : STAGES[item.workflow.stage]}</Badge>
                    <span className="whitespace-nowrap text-xs text-muted-foreground">{item.workflow.daysInStage} d</span>
                  </div>
                  <div className="mt-2"><StageStatus item={item} /></div>
                  </div>
                </Button>
              ))}
            </div>
          </aside>
          {selected ? <QuoteWorkflowEditor key={selected.quote.id} item={selected} /> : (
            <Card className="xl:col-span-2" data-testid="quote-workflow-select-empty">
              <CardHeader><CardTitle>Selecciona una cotización</CardTitle></CardHeader>
              <CardContent><p className="text-sm text-muted-foreground">Elige un registro del panel para revisar sus etapas, datos e historial.</p></CardContent>
            </Card>
          )}
        </div>
      )}
      <footer className="flex flex-wrap items-center gap-2 border-t border-border pt-3 text-xs text-muted-foreground" data-testid="workflow-legacy-links">
        <span>Las herramientas completas de ventas siguen disponibles en:</span>
        <Link href="/admin/quotes?view=classic" className="font-semibold text-primary underline underline-offset-4" data-testid="link-legacy-quotes-footer">Gestión clásica</Link>
        <Link href="/admin/quote-drafts" className="font-semibold text-primary underline underline-offset-4" data-testid="link-saved-quote-drafts-footer">Borradores guardados</Link>
      </footer>
    </div>
  );
}

function LegacyLinks() {
  return (
    <nav className="flex flex-wrap gap-2" aria-label="Herramientas heredadas de cotizaciones">
      <Button variant="outline" size="sm" asChild data-testid="link-saved-quote-drafts">
        <Link href="/admin/quote-drafts">Borradores guardados</Link>
      </Button>
      <Button variant="outline" size="sm" asChild data-testid="link-operations-quotes">
        <Link href="/admin/quotes?view=operations">Tabla de operaciones</Link>
      </Button>
      <Button variant="outline" size="sm" asChild data-testid="link-classic-quotes">
        <Link href="/admin/quotes?view=classic">Gestión completa</Link>
      </Button>
    </nav>
  );
}
