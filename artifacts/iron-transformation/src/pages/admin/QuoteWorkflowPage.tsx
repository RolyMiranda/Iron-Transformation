import { useCallback, useEffect, useRef, useState } from "react";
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
import { AlertCircle, ArrowRight, Check, Clock3, RotateCcw, ShieldCheck } from "lucide-react";
import { Badge } from "@workspace/iron-transformation-design-system/components/ui/badge";
import { Button } from "@workspace/iron-transformation-design-system/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@workspace/iron-transformation-design-system/components/ui/card";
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
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@workspace/iron-transformation-design-system/components/ui/sheet";
import { QuoteWorkflowHistory } from "@/components/admin/quote-workflow/QuoteWorkflowHistory";
import { QuoteWorkflowStageFields } from "@/components/admin/quote-workflow/QuoteWorkflowStageFields";
import { QuoteWorkflowDashboard } from "@/components/admin/quote-workflow/QuoteWorkflowDashboard";
import { QuoteImageGallery } from "@/components/admin/QuoteImageGallery";
import { useQuoteWorkflowActions } from "@/hooks/useQuoteWorkflowActions";
import { quoteDisplayNotes, quoteReferenceImages } from "@/lib/quoteReferenceImages";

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

const STEP_LABELS = ["Lead", "Contacto", "Visita", "Cotización", "Aprobado", "Producción", "Agenda", "Instalado", "Factura", "Pagado"] as const;

const STAGE_GUIDANCE: Record<number, { description: string; tasks: string[] }> = {
  0: { description: "Registra los datos principales y define el próximo contacto.", tasks: ["Confirmar tipo de cliente y proyecto", "Revisar ciudad y código postal", "Hacer el primer contacto"] },
  1: { description: "Anota lo conversado y cuándo el cliente necesita el trabajo.", tasks: ["Preguntar para cuándo lo necesita", "Agendar la visita en la misma llamada"] },
  2: { description: "Documenta las medidas y condiciones del lugar antes de cotizar.", tasks: ["Confirmar fecha y medidas", "Guardar fotos del sitio", "Anotar condiciones de instalación"] },
  3: { description: "Prepara y envía una propuesta clara; programa el seguimiento.", tasks: ["Registrar fecha de envío", "Revisar costos y vigencia", "Dar seguimiento en los días previstos"] },
  4: { description: "Confirma la aprobación y completa los requisitos de pago y contrato.", tasks: ["Registrar aprobación", "Confirmar contrato y depósito", "Enviar documentos correspondientes"] },
  5: { description: "Controla materiales, planos y revisión de calidad.", tasks: ["Aprobar dibujo de taller", "Confirmar compra de materiales", "Registrar fecha de producción"] },
  6: { description: "Coordina la instalación con el cliente y el equipo asignado.", tasks: ["Confirmar fecha con el cliente", "Asignar técnico responsable", "Verificar acceso al lugar"] },
  7: { description: "Deja constancia de que el trabajo quedó instalado y aceptado.", tasks: ["Tomar fotos finales", "Probar el trabajo con el cliente", "Registrar conformidad y cambios"] },
  8: { description: "Emite la factura y registra los documentos finales.", tasks: ["Registrar fecha de factura", "Enviar factura final", "Enviar lien waiver cuando aplique"] },
  9: { description: "Registra el pago y termina el expediente del cliente.", tasks: ["Confirmar monto y fecha de pago", "Enviar recibo y garantía", "Solicitar reseña al cliente"] },
};

const LOST_REASONS: QuoteWorkflowLostInputReason[] = [
  "Precio",
  "Tiempo de entrega",
  "Se fue con la competencia",
  "No contestó",
  "Fuera del área de servicio",
  "Otro",
];

type Notice = { kind: "error" | "success"; message: string } | null;

function errorMessage(error: unknown) {
  if (error instanceof Error) return error.message;
  if (typeof error === "string") return error;
  return "La solicitud no pudo completarse. Revisa los datos e inténtalo de nuevo.";
}

function money(value: number) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(value);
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
  const currentStage = Math.min(item.workflow.stage, STAGES.length - 1);
  const progressPercent = (currentStage / (STAGES.length - 1)) * 100;
  return (
    <nav aria-label="Etapas de la cotización" className="overflow-x-auto border border-border bg-card px-3 py-4" data-testid={`workflow-step-navigation-${item.quote.id}`}>
      <div className="relative min-w-[760px]">
        <div className="absolute left-[5%] right-[5%] top-4 h-0.5 bg-border">
          <div className="h-full bg-primary transition-[width]" style={{ width: `${progressPercent}%` }} />
        </div>
      <ol className="relative flex min-w-0 items-start">
        {STAGES.map((label, stage) => {
          const isCurrent = currentStage === stage && item.workflow.stage < 10;
          const isSelected = selectedStage === stage;
          const isComplete = stage < currentStage || item.workflow.stage >= 10;
          const locked = stage > item.workflow.stage;
          return (
            <li key={label} className="min-w-0 flex-1">
              <Button
                type="button"
                variant="ghost"
                className="relative z-10 flex h-auto w-full min-w-0 flex-col gap-1.5 whitespace-normal px-0 py-0 text-center hover:bg-transparent"
                disabled={locked || Boolean(item.workflow.lostAt)}
                aria-current={isSelected ? "step" : undefined}
                aria-label={`Paso ${stage + 1} de 10: ${STEP_LABELS[stage]}${locked ? ", bloqueado" : ""}`}
                data-testid={`button-workflow-stage-${stage}-${item.quote.id}`}
                onClick={() => onSelect(stage)}
              >
                <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full border text-xs transition-colors ${isComplete ? "border-primary bg-primary text-primary-foreground" : isSelected || isCurrent ? "border-primary bg-background text-primary ring-2 ring-primary/20" : "border-border bg-background text-muted-foreground"}`}>
                  {isComplete ? <Check className="h-4 w-4" /> : stage + 1}
                </span>
                <span className={`max-w-full whitespace-normal text-[10px] leading-tight ${isSelected || isCurrent ? "font-semibold text-primary" : "text-muted-foreground"}`}>{STEP_LABELS[stage]}</span>
              </Button>
            </li>
          );
        })}
      </ol>
      </div>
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
  const [selectedStage, setSelectedStage] = useState(Math.min(item.workflow.stage, STAGES.length - 1));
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
  const [advanceIncompleteOpen, setAdvanceIncompleteOpen] = useState(false);
  const [lostReason, setLostReason] = useState<QuoteWorkflowLostInputReason | "">("");
  const [lostNote, setLostNote] = useState("");
  const [lossPending, setLossPending] = useState(false);
  const [reactivatePending, setReactivatePending] = useState(false);
  const editorIdentity = String(item.quote.id);
  const initializedEditorRef = useRef(editorIdentity);
  const saveErrorRef = useRef<string | null>(null);
  const base = import.meta.env.BASE_URL.replace(/\/$/, "");
  const clientImages = (item.quote.imageUrls ?? []).map((url, index) => ({
    src: url.includes("/objects/") ? `${base}/api/quotes/${item.quote.id}/attachments/${index}` : url,
    label: `Foto del cliente ${index + 1}`,
    pdf: /\.pdf($|\?)/i.test(url),
  }));
  const referenceImages = quoteReferenceImages(item.quote.notes).map((src, index) => ({
    src,
    label: `Referencia del catálogo ${index + 1}`,
    pdf: /\.pdf($|\?)/i.test(src),
  }));
  const displayNotes = quoteDisplayNotes(item.quote.notes, item.quote.imageUrls ?? []);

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

  useEffect(() => () => {
    void flushQuoteSaveRef.current();
    void flushSaveRef.current();
  }, []);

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

  const advanceStage = async (allowIncomplete = false) => {
    setNotice(null);
    const saved = await flushAll();
    if (!saved) return;
    try {
      await actions.advance.mutateAsync({ id: item.quote.id, data: { allowIncomplete } });
      setAdvanceIncompleteOpen(false);
      dirtyRef.current = {};
      setSelectedStage(Math.min(item.workflow.stage + 1, 9));
      const successMessage = allowIncomplete
        ? "La cotización avanzó. Los datos que faltaban quedaron anotados en el historial."
        : item.workflow.stage === 9
        ? "La API aceptó el pago y cerró la cotización."
        : "La API aceptó la validación y avanzó la etapa.";
      await actions.refresh(item.quote.id);
      setNotice({ kind: "success", message: successMessage });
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
  const effectiveCurrentStage = Math.min(currentStage, STAGES.length - 1);
  const displayQuote = { ...item.quote, ...quoteDraft } as typeof item.quote;
  const isLocked = selectedStage > currentStage || Boolean(item.workflow.lostAt);
  const stageTitle = STAGES[selectedStage] ?? "Cerrada";
  const stageGuidance = STAGE_GUIDANCE[selectedStage] ?? STAGE_GUIDANCE[0];
  const serverMissingFields = item.workflow.missingFields ?? [];
  const customerTypeLabels: Record<string, string> = {
    homeowner: "Homeowner",
    contractor: "Contratista / builder",
    designer: "Diseñador / arquitecto",
    business: "Empresa / HOA",
  };
  const channelLabels: Record<string, string> = {
    web_form: "Formulario web",
    google_ads: "Google Ads",
    phone: "Llamada",
    web_chat: "Chat web",
    referral: "Referido",
    contractor: "Contratista",
    social: "Redes sociales",
  };
  const channelIsMissing = item.quote.pageSource === "admin-manual" && !item.workflow.data.manualChannel;
  const channelLabel = channelIsMissing
    ? "Sin especificar"
    : channelLabels[item.workflow.channel] ?? item.workflow.channel.replaceAll("_", " ");
  return (
    <div className="min-w-0 space-y-4" data-testid={`quote-workflow-editor-${item.quote.id}`}>
      <section className="flex flex-col justify-between gap-3 border border-border bg-card p-4 sm:flex-row sm:items-start">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <p className="font-mono text-xs text-muted-foreground">{item.workflow.quoteNumber || item.quote.orderNumber || `COT-${item.quote.id}`}</p>
            <Badge variant="secondary" data-testid={`workflow-current-stage-${item.quote.id}`}>Paso {effectiveCurrentStage + 1} de 10 · {currentStage >= 10 ? "Pagado" : STAGES[effectiveCurrentStage]}</Badge>
          </div>
          <h2 className="mt-1 text-xl font-semibold">{item.quote.customerName}</h2>
          <p className="mt-1 text-sm text-muted-foreground">{item.quote.projectType} · {channelLabel}</p>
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
        </div>
      </section>

      <WorkflowStepNavigation item={item} selectedStage={selectedStage} onSelect={(stage) => void chooseStage(stage)} />

      <div className="grid min-w-0 grid-cols-1 items-start gap-4 md:grid-cols-[minmax(0,1.65fr)_minmax(220px,0.9fr)]">
        <section className="min-w-0 border border-border bg-card p-4 sm:p-5" data-testid={`workflow-stage-panel-${item.quote.id}-${selectedStage}`}>
          <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-primary">
                Paso {selectedStage + 1} de 10
              </p>
              <h3 className="mt-1 text-2xl font-semibold">{stageTitle}</h3>
              <p className="mt-1 max-w-2xl text-sm leading-relaxed text-muted-foreground">{stageGuidance.description}</p>
              {selectedStage !== effectiveCurrentStage && (
                <p className="mt-2 text-xs text-muted-foreground">Etapa anterior · editable</p>
              )}
            </div>
            <div className="flex items-center gap-2 text-xs" role="status" data-testid={`workflow-save-state-${item.quote.id}`}>
              {saveState === "saving" ? <><Clock3 className="h-3.5 w-3.5" />Guardando cambios…</>
                : saveState === "error" ? <><AlertCircle className="h-3.5 w-3.5 text-destructive" />Error al guardar</>
                  : <><Check className="h-3.5 w-3.5 text-primary" />Guardado</>}
            </div>
          </div>

          {selectedStage === effectiveCurrentStage && currentStage < 10 && serverMissingFields.length > 0 && !item.workflow.lostAt && (
            <div className="mb-4 border border-primary/50 bg-primary/5 p-3" data-testid={`workflow-missing-fields-${item.quote.id}`}>
              <p className="text-sm font-semibold">Campos pendientes para avanzar</p>
              <ul className="mt-2 list-inside list-disc space-y-1 text-sm text-muted-foreground">
                {serverMissingFields.map((field) => <li key={field}>{field}</li>)}
              </ul>
            </div>
          )}

          {selectedStage === 9 && (
            <div className="mb-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
              <div className="border border-border p-3"><p className="text-xs font-semibold uppercase text-muted-foreground">Total de cotización</p><p className="mt-1 font-mono font-semibold">{money(item.workflow.quoteTotal)}</p></div>
              <div className="border border-border p-3"><p className="text-xs font-semibold uppercase text-muted-foreground">Saldo calculado</p><p className="mt-1 font-mono font-semibold">{money(item.workflow.balance)}</p></div>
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
          <div className="sticky bottom-0 z-20 -mx-4 -mb-4 mt-5 flex flex-col justify-between gap-3 border-t border-border bg-background/95 p-4 shadow-lg backdrop-blur sm:flex-row sm:items-center">
            <div className="min-w-0 text-xs text-muted-foreground" data-testid={`workflow-advance-guidance-${item.quote.id}`}>
              {isLocked ? (
                <p>Las etapas futuras se desbloquean al completar y avanzar la etapa actual.</p>
              ) : serverMissingFields.length > 0 ? (
                <>
                  <p className="font-semibold text-foreground">Completa los datos ahora o avanza dejando constancia.</p>
                  <p className="mt-1">{serverMissingFields.join(" · ")}</p>
                </>
              ) : (
                <p>Los cambios se guardan automáticamente. Puedes editar esta etapa o las anteriores.</p>
              )}
            </div>
            {selectedStage === effectiveCurrentStage && currentStage < 10 && !item.workflow.lostAt && (
              <div className="flex shrink-0 flex-col gap-2 sm:flex-row">
                <Button type="button" onClick={() => void advanceStage()} disabled={actions.advance.isPending || saveState === "saving" || serverMissingFields.length > 0} data-testid={`button-advance-workflow-${item.quote.id}`}>
                  {actions.advance.isPending ? "Validando…" : currentStage === 9 ? "Guardar pago y cerrar" : "Guardar y avanzar"}
                  <ArrowRight className="ml-2 h-4 w-4" />
                </Button>
                {currentStage === 0 && serverMissingFields.length > 0 && !serverMissingFields.includes("Teléfono o correo válido") && (
                  <Button type="button" variant="outline" onClick={() => setAdvanceIncompleteOpen(true)} disabled={actions.advance.isPending || saveState === "saving"} data-testid={`button-advance-incomplete-${item.quote.id}`}>
                    Avanzar con pendientes
                    <ArrowRight className="ml-2 h-4 w-4" />
                  </Button>
                )}
              </div>
            )}
            {currentStage >= 10 && <Badge variant="secondary" data-testid={`workflow-complete-${item.quote.id}`}>Proceso completado</Badge>}
          </div>
        </section>

        <aside className="min-w-0 space-y-3">
          <Card data-testid={`workflow-guidance-${item.quote.id}-${selectedStage}`}>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm uppercase tracking-wide text-muted-foreground">Qué hacer aquí</CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="space-y-2 text-sm">
                {stageGuidance.tasks.map((task) => (
                  <li key={task} className="flex gap-2 leading-relaxed">
                    <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" aria-hidden="true" />
                    <span>{task}</span>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>

          <Card data-testid={`workflow-summary-${item.quote.id}`}>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm uppercase tracking-wide text-muted-foreground">Resumen</CardTitle>
            </CardHeader>
            <CardContent>
              <dl className="space-y-2 text-sm">
                <div className="flex items-start justify-between gap-3">
                  <dt className="text-muted-foreground">Cliente</dt>
                  <dd className="text-right">{customerTypeLabels[item.quote.customerType ?? ""] ?? "Sin especificar"}</dd>
                </div>
                {item.quote.customerPhone && (
                  <div className="flex items-start justify-between gap-3">
                    <dt className="text-muted-foreground">Teléfono</dt>
                    <dd><a href={`tel:${item.quote.customerPhone}`} className="text-right text-primary underline-offset-4 hover:underline">{item.quote.customerPhone}</a></dd>
                  </div>
                )}
                {item.quote.customerEmail && (
                  <div className="flex items-start justify-between gap-3">
                    <dt className="text-muted-foreground">Correo</dt>
                    <dd className="min-w-0 text-right"><a href={`mailto:${item.quote.customerEmail}`} className="break-all text-primary underline-offset-4 hover:underline">{item.quote.customerEmail}</a></dd>
                  </div>
                )}
                {(item.quote.siteAddress || item.quote.city || item.quote.zipCode) && (
                  <div className="flex items-start justify-between gap-3">
                    <dt className="text-muted-foreground">Ubicación</dt>
                    <dd className="max-w-[65%] text-right">{[item.quote.siteAddress, item.quote.city, item.quote.siteState, item.quote.zipCode].filter(Boolean).join(", ")}</dd>
                  </div>
                )}
                <div className="flex items-start justify-between gap-3">
                  <dt className="text-muted-foreground">Canal</dt>
                  <dd className="text-right">{channelLabel}</dd>
                </div>
                <div className="flex items-start justify-between gap-3">
                  <dt className="text-muted-foreground">Total</dt>
                  <dd className="font-mono text-right">{item.workflow.quoteTotal > 0 ? money(item.workflow.quoteTotal) : "—"}</dd>
                </div>
                <div className="flex items-start justify-between gap-3">
                  <dt className="text-muted-foreground">En etapa</dt>
                  <dd className="text-right">{item.workflow.daysInStage} {item.workflow.daysInStage === 1 ? "día" : "días"}</dd>
                </div>
              </dl>
            </CardContent>
          </Card>

          {displayNotes && (
            <Card data-testid={`workflow-notes-${item.quote.id}`}>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm uppercase tracking-wide text-muted-foreground">Notas del cliente</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="whitespace-pre-wrap text-sm leading-relaxed">{displayNotes}</p>
              </CardContent>
            </Card>
          )}
          {clientImages.length > 0 && (
            <Card data-testid={`workflow-customer-photos-${item.quote.id}`}>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm uppercase tracking-wide text-muted-foreground">Fotos del cliente · {clientImages.length}</CardTitle>
              </CardHeader>
              <CardContent><QuoteImageGallery images={clientImages} /></CardContent>
            </Card>
          )}
          {referenceImages.length > 0 && (
            <Card data-testid={`workflow-reference-photos-${item.quote.id}`}>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm uppercase tracking-wide text-muted-foreground">Referencias · {referenceImages.length}</CardTitle>
              </CardHeader>
              <CardContent><QuoteImageGallery images={referenceImages} /></CardContent>
            </Card>
          )}

          <div className="max-h-80 overflow-y-auto">
            <QuoteWorkflowHistory quoteId={item.quote.id} />
          </div>
        </aside>
      </div>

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
      <Dialog open={advanceIncompleteOpen} onOpenChange={setAdvanceIncompleteOpen}>
        <DialogContent data-testid={`dialog-advance-incomplete-${item.quote.id}`}>
          <DialogHeader>
            <DialogTitle>Avanzar a Contactado con datos pendientes</DialogTitle>
            <DialogDescription>
              La cotización pasará al siguiente paso y se registrará hoy como fecha de contacto. Los datos faltantes quedarán anotados en el historial para completarlos después.
            </DialogDescription>
          </DialogHeader>
          <ul className="list-disc space-y-1 pl-5 text-sm text-muted-foreground">
            {serverMissingFields.map((field) => <li key={field}>{field}</li>)}
          </ul>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setAdvanceIncompleteOpen(false)} data-testid={`button-cancel-advance-incomplete-${item.quote.id}`}>Cancelar</Button>
            <Button type="button" onClick={() => void advanceStage(true)} disabled={actions.advance.isPending || saveState === "saving"} data-testid={`button-confirm-advance-incomplete-${item.quote.id}`}>
              {actions.advance.isPending ? "Avanzando…" : "Confirmar avance"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default function QuoteWorkflowPage() {
  const list = useListQuoteWorkflow();
  const search = useSearch();
  const requestedQuoteId = Number(new URLSearchParams(search).get("quoteId")) || null;
  const [selectedId, setSelectedId] = useState<number | null>(requestedQuoteId);
  const items = list.data?.items ?? [];
  const selected = items.find((item) => item.quote.id === selectedId);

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
        <QuoteWorkflowDashboard items={items} stageLabels={STAGES} onOpenQuote={setSelectedId} />
      )}
      <Sheet open={Boolean(selected)} onOpenChange={(open) => { if (!open) setSelectedId(null); }}>
        <SheetContent side="right" className="w-full overflow-y-auto sm:w-[90vw] sm:max-w-5xl">
          {selected && (
            <>
              <SheetHeader className="mb-4 pr-8 text-left">
                <SheetTitle>Detalle y avance de cotización</SheetTitle>
                <SheetDescription>
                  {selected.quote.customerName} · Etapa {selected.workflow.stage}: {STAGES[selected.workflow.stage] ?? "Cerrada"}
                </SheetDescription>
              </SheetHeader>
              <QuoteWorkflowEditor key={selected.quote.id} item={selected} />
            </>
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
}

function LegacyLinks() {
  return (
    <nav className="flex flex-wrap gap-2" aria-label="Borradores de cotización">
      <Button variant="outline" size="sm" asChild data-testid="link-saved-quote-drafts">
        <Link href="/admin/quote-drafts">Borradores guardados</Link>
      </Button>
    </nav>
  );
}
