import { useEffect, useMemo, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  ArrowRight,
  CalendarClock,
  Check,
  CheckCheck,
  Clock3,
  Languages,
  MapPin,
  PhoneCall,
  RefreshCw,
  Search,
  Star,
  Trash2,
  UserRound,
} from "lucide-react";
import { Link } from "wouter";
import {
  getGetAdminStatsQueryKey,
  getListCustomersQueryKey,
  getListLauraVoiceCallsQueryKey,
  getListOrdersQueryKey,
  getListQuotesQueryKey,
  useCreateLauraVoiceCallQuote,
  useListLauraVoiceCalls,
  useManageLauraVoiceCallsBulk,
  useSyncLauraVoiceCalls,
  useTranslateLauraVoiceCallSummaries,
  useUpdateLauraVoiceCallFollowUp,
  type LauraVoiceCallBulkActionRequest,
  type LauraVoiceCall,
  type LauraVoiceCallQuoteRequest,
} from "@workspace/api-client-react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@workspace/iron-transformation-design-system/components/ui/alert-dialog";
import { Badge } from "@workspace/iron-transformation-design-system/components/ui/badge";
import { Button } from "@workspace/iron-transformation-design-system/components/ui/button";
import { Checkbox } from "@workspace/iron-transformation-design-system/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@workspace/iron-transformation-design-system/components/ui/dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@workspace/iron-transformation-design-system/components/ui/form";
import { Input } from "@workspace/iron-transformation-design-system/components/ui/input";
import { Textarea } from "@workspace/iron-transformation-design-system/components/ui/textarea";

const INITIAL_CALLS_VISIBLE = 8;
const CALL_QUERY_PARAMS = { limit: 100 };
const QUICK_CALLBACK_QUERY_PARAMS = { filter: "quick-callbacks" } as const;
const quoteSchema = z.object({
  customerName: z.string().min(2, "Ingresa el nombre del cliente."),
  customerPhone: z.string().min(7, "Ingresa un teléfono válido."),
  projectType: z.string().min(2, "Describe el tipo de proyecto."),
  notes: z.string(),
  siteAddress: z.string(),
  city: z.string(),
  siteState: z.string(),
  zipCode: z.string(),
});
type QuoteFormValues = z.infer<typeof quoteSchema>;
type CallFilter = "attention" | "unreviewed" | "follow-up" | "quick-callbacks" | "quoted" | "all" | "important" | "missing-quote" | "proposed";

function isQuickCallbackCall(call: LauraVoiceCall) {
  return call.direction === "inbound" &&
    call.status === "ended" &&
    call.durationSeconds !== null &&
    call.durationSeconds >= 0 &&
    call.durationSeconds < 30 &&
    call.phone !== "unknown";
}

function formatDuration(seconds: number | null) {
  if (seconds === null) return "Duración pendiente";
  const minutes = Math.floor(seconds / 60);
  const remainder = seconds % 60;
  return minutes > 0 ? `${minutes} min ${String(remainder).padStart(2, "0")} s` : `${remainder} s`;
}

function formatDate(value: string | null, timeZone = "America/New_York") {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat("es-US", { dateStyle: "medium", timeStyle: "short", timeZone }).format(date);
}

function formatLocalDate(value: string | null) {
  return formatDate(value, Intl.DateTimeFormat().resolvedOptions().timeZone || "America/New_York");
}

function formatProposedDate(value: string) {
  const date = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("es-US", { dateStyle: "medium", timeZone: "UTC" }).format(date);
}

function toLocalDateTimeInput(value: string | null) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}

function statusLabel(status: string) {
  const labels: Record<string, string> = {
    queued: "En cola",
    starting: "Iniciando",
    "in-progress": "En curso",
    in_progress: "En curso",
    ended: "Finalizada",
    failed: "Fallida",
    cancelled: "Cancelada",
    canceled: "Cancelada",
  };
  return labels[status] ?? status.replace(/[-_]/g, " ");
}

function appointmentStatusLabel(status: string) {
  const labels: Record<string, string> = {
    booked: "Confirmada",
    queued: "Pendiente de invitación",
    sending: "Enviando invitación",
    cancelled: "Cancelada",
    failed: "Falló",
  };
  return labels[status] ?? status;
}

function errorMessage(error: unknown, fallback: string) {
  if (error instanceof Error) {
    const data = (error as Error & { data?: unknown }).data;
    if (data && typeof data === "object" && "error" in data) {
      const message = (data as { error?: unknown }).error;
      if (typeof message === "string" && message.trim()) return message;
    }
    if (error.message) return error.message;
  }
  return fallback;
}

function fieldValue(value: string | null | undefined) {
  return value?.trim() ?? "";
}

function hasQuoteSuggestionDetails(call: LauraVoiceCall) {
  const lead = call.lead;
  const name = fieldValue(lead?.customerName);
  const phone = fieldValue(lead?.phone) || fieldValue(call.phone);
  const phoneDigits = phone.replace(/\D/g, "");
  const hasValidPhone = /^\+?[0-9().\-\s]+$/.test(phone) && phoneDigits.length >= 7 && phoneDigits.length <= 15;
  const projectType = fieldValue(lead?.projectType);
  const siteAddress = fieldValue(lead?.siteAddress);
  const zipCode = fieldValue(lead?.zipCode);

  return name.length >= 2 &&
    hasValidPhone &&
    projectType.length >= 2 &&
    siteAddress.length > 0 &&
    /^\d{5}(?:-\d{4})?$/.test(zipCode);
}

export default function LauraVoiceCallsPanel() {
  const queryClient = useQueryClient();
  const callQuery = useListLauraVoiceCalls(CALL_QUERY_PARAMS, {
    query: {
      queryKey: getListLauraVoiceCallsQueryKey(CALL_QUERY_PARAMS),
      refetchInterval: 30_000,
    },
  });
  const quickCallbackQuery = useListLauraVoiceCalls(QUICK_CALLBACK_QUERY_PARAMS, {
    query: {
      queryKey: getListLauraVoiceCallsQueryKey(QUICK_CALLBACK_QUERY_PARAMS),
      refetchInterval: 30_000,
    },
  });
  const calls = callQuery.data ?? [];
  const quickCallbackCalls = quickCallbackQuery.data ?? [];
  const hasLoadedCalls = callQuery.data !== undefined;
  const syncCalls = useSyncLauraVoiceCalls();
  const manageCalls = useManageLauraVoiceCallsBulk();
  const updateFollowUp = useUpdateLauraVoiceCallFollowUp();
  const translateSummaries = useTranslateLauraVoiceCallSummaries();
  const translateSummariesMutate = translateSummaries.mutate;
  const translateSummariesMutateRef = useRef(translateSummariesMutate);
  translateSummariesMutateRef.current = translateSummariesMutate;
  const translationPending = translateSummaries.isPending;
  const createQuote = useCreateLauraVoiceCallQuote();
  const autoTranslateAttempted = useRef(new Map<number, string>());
  const [filter, setFilter] = useState<CallFilter>("attention");
  const [search, setSearch] = useState("");
  const [showAll, setShowAll] = useState(false);
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [quoteCall, setQuoteCall] = useState<LauraVoiceCall | null>(null);
  const [followUpCall, setFollowUpCall] = useState<LauraVoiceCall | null>(null);
  const [followUpDueAt, setFollowUpDueAt] = useState("");
  const [notice, setNotice] = useState("");
  const [actionError, setActionError] = useState("");
  const [translationErrors, setTranslationErrors] = useState<number[]>([]);
  const activeCalls = filter === "quick-callbacks" ? quickCallbackCalls : calls;
  const activeCallQuery = filter === "quick-callbacks" ? quickCallbackQuery : callQuery;
  const callIdSet = useMemo(() => new Set(activeCalls.map((call) => call.id)), [activeCalls]);
  const quoteForm = useForm<QuoteFormValues>({
    resolver: zodResolver(quoteSchema),
    defaultValues: {
      customerName: "",
      customerPhone: "",
      projectType: "",
      notes: "",
      siteAddress: "",
      city: "",
      siteState: "",
      zipCode: "",
    },
  });

  const filteredCalls = useMemo(() => {
    const term = search.trim().toLocaleLowerCase();
    const filtered = activeCalls.filter((call) => {
      const hasPendingFollowUp = Boolean(call.followUpDueAt && !call.followUpCompletedAt);
      if (filter === "attention" && call.reviewedAt && !hasPendingFollowUp && !call.isImportant) return false;
      if (filter === "unreviewed" && call.reviewedAt) return false;
      if (filter === "follow-up" && !hasPendingFollowUp) return false;
      if (filter === "quoted" && call.quoteId === null) return false;
      if (filter === "important" && !call.isImportant) return false;
      if (filter === "missing-quote" && call.quoteId !== null) return false;
      if (filter === "proposed" && (!call.proposedAppointment || call.appointment?.status === "booked")) return false;
      if (!term) return true;
      const lead = call.lead;
      const searchable = [
        call.phone,
        call.summary,
        call.summaryEs,
        call.outcome,
        lead?.customerName,
        lead?.projectType,
        lead?.phone,
        lead?.siteAddress,
        lead?.city,
        lead?.siteState,
        lead?.zipCode,
        lead?.notes,
      ].filter(Boolean).join(" ").toLocaleLowerCase();
      return searchable.includes(term);
    });
    if (filter !== "attention") return filtered;
    return filtered.sort((left, right) => {
      const leftDue = left.followUpDueAt && !left.followUpCompletedAt ? Date.parse(left.followUpDueAt) : null;
      const rightDue = right.followUpDueAt && !right.followUpCompletedAt ? Date.parse(right.followUpDueAt) : null;
      if (leftDue !== null && rightDue !== null && leftDue !== rightDue) return leftDue - rightDue;
      if (leftDue !== null) return -1;
      if (rightDue !== null) return 1;
      const leftUnreviewed = !left.reviewedAt;
      const rightUnreviewed = !right.reviewedAt;
      if (leftUnreviewed !== rightUnreviewed) return leftUnreviewed ? -1 : 1;
      if (left.isImportant !== right.isImportant) return left.isImportant ? -1 : 1;
      return Date.parse(right.createdAt) - Date.parse(left.createdAt);
    });
  }, [activeCalls, filter, search]);
  const unreviewedCount = calls.filter((call) => !call.reviewedAt).length;
  const pendingFollowUpCount = calls.filter((call) => call.followUpDueAt && !call.followUpCompletedAt).length;
  const quotedCount = calls.filter((call) => call.quoteId !== null).length;
  const visibleCalls = useMemo(
    () => showAll ? filteredCalls : filteredCalls.slice(0, INITIAL_CALLS_VISIBLE),
    [filteredCalls, showAll],
  );
  const visibleIds = useMemo(() => visibleCalls.map((call) => call.id), [visibleCalls]);
  const allVisibleSelected = visibleIds.length > 0 && visibleIds.every((id) => selectedIds.includes(id));
  const visibleSelectionState = allVisibleSelected
    ? true
    : visibleIds.some((id) => selectedIds.includes(id)) ? "indeterminate" : false;
  const missingTranslationCalls = useMemo(
    () => filter === "quick-callbacks" ? [] : visibleCalls.filter((call) => call.summary && !call.summaryEs),
    [filter, visibleCalls],
  );
  const selectedPendingFollowUpIds = activeCalls
    .filter((call) => selectedIds.includes(call.id) && call.followUpDueAt && !call.followUpCompletedAt)
    .map((call) => call.id);

  useEffect(() => {
    if (!hasLoadedCalls || translationPending) return;
    const candidates = missingTranslationCalls
      .filter((call) => call.summary && autoTranslateAttempted.current.get(call.id) !== call.summary)
      .slice(0, 8);
    const callIds = candidates.map((call) => call.id);
    if (callIds.length === 0) return;
    candidates.forEach((call) => {
      if (call.summary) autoTranslateAttempted.current.set(call.id, call.summary);
    });
    setTranslationErrors((ids) => ids.filter((id) => !callIds.includes(id)));
    translateSummariesMutateRef.current({ data: { callIds } }, {
      onSuccess: (result) => {
        setTranslationErrors((ids) => Array.from(new Set([
          ...ids.filter((id) => !callIds.includes(id)),
          ...result.failedCallIds,
        ])));
        setNotice(result.failedCallIds.length > 0
          ? `${result.translatedCount} resumen(es) traducido(s); ${result.failedCallIds.length} necesitan reintento.`
          : result.translatedCount > 0
            ? `Se tradujeron ${result.translatedCount} resúmenes al español.`
            : "No había resúmenes pendientes para traducir.");
        void queryClient.invalidateQueries({ queryKey: getListLauraVoiceCallsQueryKey(CALL_QUERY_PARAMS) });
      },
      onError: (failure) => {
        setTranslationErrors((ids) => Array.from(new Set([...ids, ...callIds])));
        setActionError(errorMessage(failure, "No se pudieron traducir los resúmenes."));
      },
    });
  }, [hasLoadedCalls, missingTranslationCalls, queryClient, translationPending]);

  useEffect(() => {
    setSelectedIds((current) => current.filter((id) => callIdSet.has(id)));
  }, [callIdSet]);

  useEffect(() => {
    if (window.location.hash !== "#dashboard-laura-calls") return;
    const frame = window.requestAnimationFrame(() => {
      document.getElementById("dashboard-laura-calls")?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
    return () => window.cancelAnimationFrame(frame);
  }, []);

  const refreshCalls = () => {
    void queryClient.invalidateQueries({ queryKey: getListLauraVoiceCallsQueryKey(CALL_QUERY_PARAMS) });
    void queryClient.invalidateQueries({ queryKey: getListLauraVoiceCallsQueryKey(QUICK_CALLBACK_QUERY_PARAMS) });
  };
  const handleSync = () => {
    setActionError("");
    setNotice("");
    syncCalls.mutate(undefined, {
      onSuccess: (result) => {
        setNotice(result.syncedCount === 0
          ? "Vapi no devolvió llamadas finalizadas para este asistente y número."
          : `Se sincronizaron ${result.syncedCount} llamadas de Vapi.`);
        void refreshCalls();
      },
      onError: (failure) => setActionError(errorMessage(failure, "No se pudieron sincronizar las llamadas desde Vapi.")),
    });
  };

  const runBulkAction = (action: LauraVoiceCallBulkActionRequest["action"], ids: number[]) => {
    if (ids.length === 0) return;
    setActionError("");
    setNotice("");
    manageCalls.mutate({ data: { callIds: ids, action } }, {
      onSuccess: (result) => {
        const actionMessages: Record<LauraVoiceCallBulkActionRequest["action"], string> = {
          delete: `Se eliminaron ${result.affectedCount} llamadas guardadas. Las cotizaciones vinculadas no se modificaron.`,
          mark_important: `Se marcaron ${result.affectedCount} llamadas como importantes.`,
          unmark_important: `Se quitó la importancia de ${result.affectedCount} llamadas.`,
          mark_reviewed: `Se marcaron ${result.affectedCount} llamadas como revisadas.`,
          unmark_reviewed: `Se marcaron ${result.affectedCount} llamadas como pendientes de revisión.`,
          complete_follow_up: `Se completó el seguimiento de ${result.affectedCount} llamadas.`,
        };
        const actionLabel = actionMessages[action];
        setNotice(actionLabel);
        setSelectedIds((current) => current.filter((id) => !ids.includes(id)));
        setDeleteOpen(false);
        void refreshCalls();
      },
      onError: (failure) => setActionError(errorMessage(failure, "No se pudo actualizar la selección de llamadas.")),
    });
  };

  const toggleImportant = (call: LauraVoiceCall) => {
    setActionError("");
    setNotice("");
    manageCalls.mutate({
      data: { callIds: [call.id], action: call.isImportant ? "unmark_important" : "mark_important" },
    }, {
      onSuccess: () => {
        setNotice(call.isImportant ? "Se quitó la marca de importante." : "La llamada se marcó como importante.");
        void refreshCalls();
      },
      onError: (failure) => setActionError(errorMessage(failure, "No se pudo cambiar la importancia de la llamada.")),
    });
  };

  const toggleReviewed = (call: LauraVoiceCall) => {
    setActionError("");
    setNotice("");
    const action = call.reviewedAt ? "unmark_reviewed" : "mark_reviewed";
    manageCalls.mutate({ data: { callIds: [call.id], action } }, {
      onSuccess: () => {
        setNotice(call.reviewedAt ? "La llamada volvió a quedar pendiente de revisión." : "La llamada se marcó como revisada.");
        void refreshCalls();
      },
      onError: (failure) => setActionError(errorMessage(failure, "No se pudo actualizar el estado de revisión.")),
    });
  };

  const completeFollowUp = (call: LauraVoiceCall) => {
    setActionError("");
    setNotice("");
    manageCalls.mutate({ data: { callIds: [call.id], action: "complete_follow_up" } }, {
      onSuccess: (result) => {
        setNotice(result.affectedCount ? "El seguimiento se marcó como completado." : "Este seguimiento ya estaba completado o no tiene fecha.");
        void refreshCalls();
      },
      onError: (failure) => setActionError(errorMessage(failure, "No se pudo completar el seguimiento.")),
    });
  };

  const openFollowUpForm = (call: LauraVoiceCall) => {
    setFollowUpCall(call);
    setFollowUpDueAt(toLocalDateTimeInput(call.followUpDueAt));
    setActionError("");
    setNotice("");
  };

  const saveFollowUp = () => {
    if (!followUpCall || !followUpDueAt) {
      setActionError("Elige una fecha y una hora para el seguimiento.");
      return;
    }
    const dueAt = new Date(followUpDueAt);
    if (Number.isNaN(dueAt.getTime())) {
      setActionError("La fecha del seguimiento no es válida.");
      return;
    }
    setActionError("");
    updateFollowUp.mutate({ callId: followUpCall.id, data: { dueAt: dueAt.toISOString() } }, {
      onSuccess: () => {
        setFollowUpCall(null);
        setFollowUpDueAt("");
        setNotice("Se guardó el recordatorio de seguimiento.");
        void refreshCalls();
      },
      onError: (failure) => setActionError(errorMessage(failure, "No se pudo guardar el seguimiento.")),
    });
  };

  const clearFollowUp = () => {
    if (!followUpCall) return;
    setActionError("");
    updateFollowUp.mutate({ callId: followUpCall.id, data: { dueAt: null } }, {
      onSuccess: () => {
        setFollowUpCall(null);
        setFollowUpDueAt("");
        setNotice("Se quitó el recordatorio de seguimiento.");
        void refreshCalls();
      },
      onError: (failure) => setActionError(errorMessage(failure, "No se pudo quitar el seguimiento.")),
    });
  };

  const translateCalls = (ids: number[]) => {
    if (ids.length === 0 || translateSummaries.isPending) return;
    const callIds = Array.from(new Set(ids)).slice(0, 8);
    if (callIds.length === 0) return;
    setActionError("");
    setNotice("");
    callIds.forEach((id) => {
      const call = calls.find((item) => item.id === id);
      if (call?.summary) autoTranslateAttempted.current.set(id, call.summary);
    });
    setTranslationErrors((current) => current.filter((id) => !callIds.includes(id)));
    translateSummaries.mutate({ data: { callIds } }, {
      onSuccess: (result) => {
        setTranslationErrors((current) => Array.from(new Set([
          ...current.filter((id) => !callIds.includes(id)),
          ...result.failedCallIds,
        ])));
        setNotice(result.failedCallIds.length > 0
          ? `${result.translatedCount} resumen(es) traducido(s); ${result.failedCallIds.length} necesitan reintento.`
          : result.translatedCount > 0
            ? `Se tradujeron ${result.translatedCount} resúmenes al español.`
            : "No había resúmenes pendientes para traducir.");
        void refreshCalls();
      },
      onError: (failure) => {
        setTranslationErrors((current) => Array.from(new Set([...current, ...callIds])));
        setActionError(errorMessage(failure, "No se pudieron traducir los resúmenes."));
      },
    });
  };

  const openQuoteForm = (call: LauraVoiceCall) => {
    const lead = call.lead;
    quoteForm.reset({
      customerName: fieldValue(lead?.customerName),
      customerPhone: fieldValue(lead?.phone) || fieldValue(call.phone),
      projectType: fieldValue(lead?.projectType),
      notes: fieldValue(lead?.notes) || fieldValue(call.summaryEs) || fieldValue(call.summary),
      siteAddress: fieldValue(lead?.siteAddress),
      city: fieldValue(lead?.city),
      siteState: fieldValue(lead?.siteState),
      zipCode: fieldValue(lead?.zipCode),
    });
    setQuoteCall(call);
    setActionError("");
    setNotice("");
  };

  const submitQuote = (values: QuoteFormValues) => {
    if (!quoteCall) return;
    const data: LauraVoiceCallQuoteRequest = {
      customerName: values.customerName.trim(),
      customerPhone: values.customerPhone.trim(),
      projectType: values.projectType.trim(),
      notes: values.notes.trim() || null,
      siteAddress: values.siteAddress.trim() || null,
      city: values.city.trim() || null,
      siteState: values.siteState.trim() || null,
      zipCode: values.zipCode.trim() || null,
    };
    setActionError("");
    createQuote.mutate({ callId: quoteCall.id, data }, {
      onSuccess: (result) => {
        setQuoteCall(null);
        quoteForm.reset();
        setNotice(result.created
          ? `Se creó la cotización #${result.quoteId} desde esta llamada.`
          : `La cotización #${result.quoteId} ya existía y se vinculó a esta llamada.`);
        void refreshCalls();
        void queryClient.invalidateQueries({ queryKey: getListQuotesQueryKey() });
        void queryClient.invalidateQueries({ queryKey: getListOrdersQueryKey() });
        void queryClient.invalidateQueries({ queryKey: getListCustomersQueryKey() });
        void queryClient.invalidateQueries({ queryKey: getGetAdminStatsQueryKey() });
      },
      onError: (failure) => setActionError(errorMessage(failure, "No se pudo crear la cotización.")),
    });
  };

  const toggleVisibleSelection = (checked: boolean | "indeterminate") => {
    setSelectedIds((current) => {
      if (checked === true) return Array.from(new Set([...current, ...visibleIds]));
      return current.filter((id) => !visibleIds.includes(id));
    });
  };

  const filterOptions: { id: CallFilter; label: string }[] = [
    { id: "attention", label: "Requieren atención" },
    { id: "unreviewed", label: "Sin revisar" },
    { id: "follow-up", label: "Seguimientos" },
    { id: "quick-callbacks", label: quickCallbackQuery.isSuccess ? `Llamadas cortas (<30 s) (${quickCallbackCalls.length})` : "Llamadas cortas (<30 s)" },
    { id: "quoted", label: "Con cotización" },
    { id: "important", label: "Importantes" },
    { id: "missing-quote", label: "Sin cotización" },
    { id: "proposed", label: "Cita propuesta" },
    { id: "all", label: "Todas" },
  ];

  return (
    <section id="dashboard-laura-calls" className="scroll-mt-24 space-y-4" aria-labelledby="dashboard-laura-calls-title" data-testid="dashboard-laura-calls">
      <div className="flex flex-col gap-3 border border-border bg-card p-4 md:flex-row md:items-center md:justify-between md:p-5">
        <div className="flex items-start gap-3">
          <span className="grid h-10 w-10 shrink-0 place-items-center border border-border bg-background text-primary">
            <PhoneCall className="h-4 w-4" aria-hidden="true" />
          </span>
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-primary">Actividad telefónica</p>
            <h2 id="dashboard-laura-calls-title" className="mt-1 text-xl font-semibold tracking-tight md:text-2xl">Llamadas de Laura</h2>
            <p className="mt-1 text-sm text-muted-foreground">Revisa necesidades, registra cotizaciones y da seguimiento a cada llamada.</p>
            <p className="mt-1 text-xs text-muted-foreground">Con Vapi configurado, las llamadas finalizadas se sincronizan automáticamente cada 5 minutos.</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" variant="outline" size="sm" onClick={handleSync} disabled={syncCalls.isPending} data-testid="button-sync-laura-calls">
            <RefreshCw className={`mr-2 h-4 w-4 ${syncCalls.isPending ? "animate-spin" : ""}`} aria-hidden="true" />
            {syncCalls.isPending ? "Consultando Vapi…" : "Sincronizar con Vapi"}
          </Button>
          <Button type="button" variant="outline" size="sm" onClick={() => { void callQuery.refetch(); void quickCallbackQuery.refetch(); }} disabled={callQuery.isFetching || quickCallbackQuery.isFetching} data-testid="button-refresh-laura-calls">
            <RefreshCw className={`mr-2 h-4 w-4 ${callQuery.isFetching || quickCallbackQuery.isFetching ? "animate-spin" : ""}`} aria-hidden="true" />
            Actualizar
          </Button>
        </div>
      </div>

      {actionError && <div className="border border-destructive/50 bg-card p-3 text-sm text-destructive" role="alert" data-testid="status-laura-calls-error">{actionError}</div>}
      {notice && <div className="border border-border bg-card p-3 text-sm" role="status" data-testid="status-laura-calls-result">{notice}</div>}

      {hasLoadedCalls && calls.length > 0 && (
        <dl className="grid grid-cols-1 gap-2 sm:grid-cols-3" aria-label="Resumen de llamadas recientes" data-testid="summary-laura-calls">
          <div className="border border-border bg-card px-4 py-3">
            <dt className="text-xs text-muted-foreground">Sin revisar</dt>
            <dd className="mt-1 text-2xl font-semibold tabular-nums">{unreviewedCount}</dd>
          </div>
          <div className="border border-border bg-card px-4 py-3">
            <dt className="text-xs text-muted-foreground">Seguimientos pendientes</dt>
            <dd className="mt-1 text-2xl font-semibold tabular-nums">{pendingFollowUpCount}</dd>
          </div>
          <div className="border border-border bg-card px-4 py-3">
            <dt className="text-xs text-muted-foreground">Con cotización</dt>
            <dd className="mt-1 text-2xl font-semibold tabular-nums">{quotedCount}</dd>
          </div>
        </dl>
      )}

      {activeCallQuery.isLoading ? (
        <div className="space-y-3" aria-label="Cargando llamadas" data-testid="state-dashboard-laura-calls-loading">
          {[0, 1, 2].map((item) => <div key={item} className="h-32 animate-pulse border border-border bg-card" />)}
        </div>
      ) : activeCallQuery.isError ? (
        <div className="border border-destructive/50 bg-card p-4 text-sm" role="alert" data-testid="state-dashboard-laura-calls-error">
          <p className="text-destructive">{errorMessage(activeCallQuery.error, "No se pudieron cargar las llamadas de Laura.")}</p>
                <Button type="button" variant="outline" size="sm" className="mt-3" onClick={() => void activeCallQuery.refetch()} data-testid="button-retry-laura-calls">Reintentar</Button>
        </div>
      ) : calls.length === 0 ? (
        <div className="border border-border bg-card p-5" data-testid="state-dashboard-laura-calls-empty">
          <p className="font-semibold">Todavía no hay llamadas registradas</p>
          <p className="mt-1 text-sm text-muted-foreground">Con Vapi configurado, las llamadas finalizadas se sincronizan automáticamente cada 5 minutos. También puedes iniciar una sincronización manual.</p>
          <Button type="button" variant="outline" size="sm" className="mt-3" onClick={handleSync} disabled={syncCalls.isPending}>Sincronizar con Vapi</Button>
        </div>
      ) : (
        <>
          <div className="space-y-3 border border-border bg-card p-3 md:p-4">
            <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
              <div className="relative w-full md:max-w-sm">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
                <Input value={search} onChange={(event) => { setSearch(event.target.value); setSelectedIds([]); }} placeholder="Buscar nombre, teléfono o solicitud" aria-label="Buscar llamadas" data-testid="input-search-laura-calls" className="pl-9" />
              </div>
              <p className="font-mono text-xs text-muted-foreground" aria-live="polite">{filteredCalls.length} de {activeCalls.length} llamadas</p>
            </div>
            <div className="flex flex-wrap gap-2" aria-label="Filtrar llamadas">
              {filterOptions.map((option) => (
                <Button
                  key={option.id}
                  type="button"
                  size="sm"
                  variant={filter === option.id ? "default" : "outline"}
                  onClick={() => { setFilter(option.id); setSelectedIds([]); }}
                  aria-pressed={filter === option.id}
                  data-testid={`button-filter-calls-${option.id}`}
                >
                  {option.label}
                  {option.id === "all" ? ` (${calls.length})` : ""}
                </Button>
              ))}
            </div>
            {filter === "quick-callbacks" && (
              <p className="border-t border-border pt-3 text-sm text-muted-foreground" data-testid="description-quick-callbacks">
                Llamadas entrantes finalizadas en menos de 30 segundos, recopiladas del historial sincronizado. Puedes revisar el número y programar una devolución; no se realizan llamadas ni mensajes automáticos.
              </p>
            )}
            <div className="flex flex-col gap-3 border-t border-border pt-3 md:flex-row md:items-center md:justify-between">
              <label className="flex items-center gap-2 text-sm font-medium">
                <Checkbox checked={visibleSelectionState} onCheckedChange={toggleVisibleSelection} aria-label="Seleccionar llamadas visibles" data-testid="checkbox-select-visible-calls" />
                Seleccionar visibles ({visibleCalls.length})
              </label>
              <div className="flex flex-wrap items-center gap-2">
                {selectedIds.length > 0 && (
                  <>
                    <span className="text-xs text-muted-foreground">{selectedIds.length} seleccionadas</span>
                    <Button type="button" size="sm" variant="outline" onClick={() => runBulkAction("mark_reviewed", selectedIds)} disabled={manageCalls.isPending}>
                      Marcar revisadas
                    </Button>
                    {selectedPendingFollowUpIds.length > 0 && (
                      <Button type="button" size="sm" variant="outline" onClick={() => runBulkAction("complete_follow_up", selectedPendingFollowUpIds)} disabled={manageCalls.isPending}>
                        <CheckCheck className="mr-2 h-4 w-4" aria-hidden="true" />Completar seguimiento ({selectedPendingFollowUpIds.length})
                      </Button>
                    )}
                    <Button type="button" size="sm" variant="outline" onClick={() => runBulkAction("mark_important", selectedIds)} disabled={manageCalls.isPending}>Marcar importantes</Button>
                    <Button type="button" size="sm" variant="outline" onClick={() => runBulkAction("unmark_important", selectedIds)} disabled={manageCalls.isPending}>Quitar importancia</Button>
                    <Button type="button" size="sm" variant="destructive" onClick={() => setDeleteOpen(true)} disabled={manageCalls.isPending}>
                      <Trash2 className="mr-2 h-4 w-4" aria-hidden="true" />Eliminar
                    </Button>
                  </>
                )}
                {missingTranslationCalls.length > 0 && (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => translateCalls(missingTranslationCalls.map((call) => call.id))}
                    disabled={translateSummaries.isPending}
                    data-testid="button-retry-all-translations"
                  >
                    <Languages className="mr-2 h-4 w-4" aria-hidden="true" />
                    {translateSummaries.isPending ? "Traduciendo…" : "Reintentar traducciones"}
                  </Button>
                )}
                {filteredCalls.length > INITIAL_CALLS_VISIBLE && (
                  <Button type="button" size="sm" variant="ghost" onClick={() => { setShowAll((current) => !current); setSelectedIds([]); }} data-testid="button-toggle-show-all-calls">
                    {showAll ? "Ver menos" : `Ver todas (${filteredCalls.length})`}
                  </Button>
                )}
              </div>
            </div>
          </div>

          {filteredCalls.length === 0 ? (
            <div className="border border-border bg-card p-5 text-sm text-muted-foreground" data-testid="state-dashboard-laura-calls-no-results">
              {filter === "quick-callbacks"
                ? "No hay llamadas cortas que coincidan con la búsqueda."
                : "No hay llamadas que coincidan con la búsqueda o el filtro actual."}
              <Button type="button" variant="outline" size="sm" className="ml-3" onClick={() => { setFilter("all"); setSearch(""); setSelectedIds([]); }}>
                Ver todas las llamadas
              </Button>
            </div>
          ) : (
            <div className="space-y-3">
              {visibleCalls.map((call) => {
                const lead = call.lead;
                const location = [lead?.city, lead?.siteState, lead?.zipCode].filter(Boolean).join(", ");
                const phoneToCall = (lead?.phone || call.phone).replace(/[^\d+]/g, "");
                const quickCallback = isQuickCallbackCall(call);
                const canSuggestQuote = hasQuoteSuggestionDetails(call);
                const pendingFollowUp = Boolean(call.followUpDueAt && !call.followUpCompletedAt);
                return (
                  <article key={call.id} className="border border-border bg-card p-4 md:p-5" data-testid={`card-laura-call-${call.id}`}>
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                      <div className="flex items-start gap-3">
                        <Checkbox
                          checked={selectedIds.includes(call.id)}
                          onCheckedChange={(checked) => setSelectedIds((current) => checked === true
                            ? Array.from(new Set([...current, call.id]))
                            : current.filter((id) => id !== call.id))}
                          aria-label={`Seleccionar llamada ${call.id}`}
                          data-testid={`checkbox-select-call-${call.id}`}
                        />
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="font-semibold">{lead?.customerName || call.phone}</h3>
                            <Badge variant="outline">{call.direction === "outbound" ? "Saliente" : "Entrante"}</Badge>
                            <Badge variant="secondary">{statusLabel(call.status)}</Badge>
                            {call.isImportant && <Badge>Importante</Badge>}
                            {call.reviewedAt
                              ? <Badge variant="outline">Revisada</Badge>
                              : <Badge variant="secondary">Sin revisar</Badge>}
                          </div>
                          <p className="mt-1 text-xs text-muted-foreground">
                            {call.phone} · {formatDate(call.startedAt ?? call.createdAt) ?? "Fecha pendiente"}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-1 self-end sm:self-auto">
                        <span className="mr-2 inline-flex items-center gap-1 text-xs text-muted-foreground">
                          <Clock3 className="h-3.5 w-3.5" aria-hidden="true" />{formatDuration(call.durationSeconds)}
                        </span>
                        <Button type="button" variant="ghost" size="icon" aria-label={call.isImportant ? "Quitar importancia" : "Marcar importante"} title={call.isImportant ? "Quitar importancia" : "Marcar importante"} onClick={() => toggleImportant(call)} disabled={manageCalls.isPending} data-testid={`button-toggle-important-${call.id}`}>
                          <Star className={`h-4 w-4 ${call.isImportant ? "fill-primary text-primary" : ""}`} aria-hidden="true" />
                        </Button>
                        <Button type="button" variant="ghost" size="icon" aria-label={call.reviewedAt ? "Marcar pendiente de revisión" : "Marcar revisada"} title={call.reviewedAt ? "Marcar pendiente de revisión" : "Marcar revisada"} onClick={() => toggleReviewed(call)} disabled={manageCalls.isPending} data-testid={`button-toggle-reviewed-${call.id}`}>
                          <Check className={`h-4 w-4 ${call.reviewedAt ? "text-primary" : ""}`} aria-hidden="true" />
                        </Button>
                      </div>
                    </div>

                    <div className="mt-4 grid gap-3 border-t border-border pt-3 md:grid-cols-2">
                      {lead?.customerName && (
                        <div className="flex items-start gap-2 text-sm">
                          <UserRound className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                          <div><p className="text-xs text-muted-foreground">Cliente</p><p className="font-medium">{lead.customerName}</p></div>
                        </div>
                      )}
                      {lead?.projectType && (
                        <div className="flex items-start gap-2 text-sm">
                          <PhoneCall className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                          <div><p className="text-xs text-muted-foreground">Solicitud</p><p className="font-medium">{lead.projectType}</p></div>
                        </div>
                      )}
                      {lead?.phone && (
                        <div className="flex items-start gap-2 text-sm">
                          <PhoneCall className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                          <div><p className="text-xs text-muted-foreground">Teléfono del cliente</p><p className="font-medium">{lead.phone}</p></div>
                        </div>
                      )}
                      {(lead?.siteAddress || location) && (
                        <div className="flex items-start gap-2 text-sm">
                          <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                          <div>
                            <p className="text-xs text-muted-foreground">Dirección / zona del proyecto</p>
                            <p className="font-medium">{[lead?.siteAddress, location].filter(Boolean).join(", ")}</p>
                          </div>
                        </div>
                      )}
                      {lead?.notes && (
                        <div className="text-sm sm:col-span-2">
                          <p className="text-xs text-muted-foreground">Detalles de la solicitud</p>
                          <p className="mt-1 whitespace-pre-wrap font-medium">{lead.notes}</p>
                        </div>
                      )}
                    </div>

                    <p className="mt-3 text-xs text-muted-foreground">
                      Inicio: {formatDate(call.startedAt) ?? "pendiente"} · Fin: {formatDate(call.endedAt) ?? "pendiente"} · Idioma: {call.language} · Intentos: {call.attempts}
                    </p>
                    {call.summaryEs ? (
                      <div className="mt-3 border-l-2 border-primary bg-background p-3">
                        <p className="text-xs font-semibold uppercase tracking-widest text-primary">Resumen en español</p>
                        <p className="mt-1 text-sm">{call.summaryEs}</p>
                      </div>
                    ) : call.summary ? (
                      <div className="mt-3 border-l-2 border-border bg-background p-3">
                        <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">Resumen original</p>
                        <p className="mt-1 text-sm">{call.summary}</p>
                        <p className="mt-2 text-xs text-muted-foreground">
                          {translateSummaries.isPending
                            ? "Preparando resumen en español…"
                            : translationErrors.includes(call.id)
                              ? "No se pudo traducir automáticamente."
                              : "Se intentará traducir este resumen al español."}
                        </p>
                        {(translationErrors.includes(call.id) || !translateSummaries.isPending) && (
                          <Button type="button" variant="outline" size="sm" className="mt-2" onClick={() => translateCalls([call.id])} disabled={translateSummaries.isPending} data-testid={`button-retry-call-translation-${call.id}`}>
                            <Languages className="mr-2 h-4 w-4" aria-hidden="true" />Reintentar traducción
                          </Button>
                        )}
                      </div>
                    ) : (
                      <p className="mt-3 text-sm text-muted-foreground">No hay un resumen disponible para esta llamada.</p>
                    )}
                    {call.summaryEs && call.summary && (
                      <details className="mt-2 border border-border">
                        <summary className="cursor-pointer px-3 py-2 text-xs font-semibold" data-testid={`disclosure-original-summary-${call.id}`}>Ver resumen original</summary>
                        <p className="border-t border-border px-3 py-3 text-sm text-muted-foreground">{call.summary}</p>
                      </details>
                    )}
                    {call.outcome && <p className="mt-2 text-xs text-muted-foreground">Resultado: {call.outcome}</p>}

                    {call.proposedAppointment && call.appointment?.status !== "booked" && (
                      <div className="mt-3 border border-border bg-background p-3 text-sm">
                        <p className="flex items-center gap-2 font-semibold"><CalendarClock className="h-4 w-4 text-primary" aria-hidden="true" />Horario propuesto, sin confirmar</p>
                        <p className="mt-1 text-muted-foreground">
                          {formatProposedDate(call.proposedAppointment.date)}
                          {call.proposedAppointment.startTime ? ` · ${call.proposedAppointment.startTime}` : " · hora por confirmar"}
                          {call.proposedAppointment.timezone ? ` · ${call.proposedAppointment.timezone}` : ""}
                        </p>
                      </div>
                    )}

                    {!call.quoteId && canSuggestQuote && (
                      <aside className="mt-3 flex flex-col gap-3 border border-primary bg-muted p-3 text-sm sm:flex-row sm:items-center sm:justify-between" aria-label="Sugerencia para crear una cotización" data-testid={`quote-suggestion-call-${call.id}`}>
                        <div>
                          <p className="font-semibold">La llamada tiene los datos para preparar una cotización.</p>
                          <p className="mt-1 text-muted-foreground">Revisa la información y confirma antes de crearla.</p>
                        </div>
                        <Button type="button" size="sm" onClick={() => openQuoteForm(call)} data-testid={`button-create-quote-call-${call.id}`}>
                          Revisar y crear cotización
                        </Button>
                      </aside>
                    )}

                    <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
                      {phoneToCall && (
                        <Button type="button" variant="outline" size="sm" asChild data-testid={`button-call-customer-${call.id}`}>
                          <a href={`tel:${phoneToCall}`} aria-label={`Llamar a ${lead?.customerName || phoneToCall}`}>
                            <PhoneCall className="mr-2 h-4 w-4" aria-hidden="true" />Llamar
                          </a>
                        </Button>
                      )}
                      {call.quoteId ? (
                        <Link href="/admin/quotes" className="inline-flex items-center gap-1 text-sm font-semibold text-primary hover:underline" data-testid={`link-quote-call-${call.id}`}>
                          Cotización #{call.quoteId} <ArrowRight className="h-3 w-3" aria-hidden="true" />
                        </Link>
                      ) : !canSuggestQuote ? (
                        <Button type="button" variant="outline" size="sm" onClick={() => openQuoteForm(call)} data-testid={`button-create-quote-call-${call.id}`}>
                          Crear cotización
                        </Button>
                      ) : null}
                      {call.appointment ? (
                        <div className="text-xs text-muted-foreground">
                          <p className="font-semibold text-foreground">Cita: {appointmentStatusLabel(call.appointment.status)}</p>
                          <p className="mt-1">
                            {formatDate(call.appointment.appointmentStart, call.appointment.timezone) ?? "Horario pendiente"}
                            {` · ${call.appointment.durationMinutes} min · ${call.appointment.timezone}`}
                          </p>
                          {call.appointment.calendarEventUrl && (
                            <a className="mt-1 inline-block text-primary underline" href={call.appointment.calendarEventUrl} target="_blank" rel="noreferrer" data-testid={`link-calendar-event-${call.id}`}>
                              Abrir evento de calendario
                            </a>
                          )}
                        </div>
                      ) : call.quoteId ? (
                        <p className="text-xs text-muted-foreground">Todavía no hay una cita registrada para esta cotización.</p>
                      ) : null}
                      <Button type="button" variant="outline" size="sm" onClick={() => openFollowUpForm(call)} data-testid={`button-schedule-follow-up-${call.id}`}>
                        <CalendarClock className="mr-2 h-4 w-4" aria-hidden="true" />
                        {quickCallback
                          ? call.followUpDueAt ? "Cambiar devolución de llamada" : "Programar devolución de llamada"
                          : call.followUpDueAt ? "Cambiar seguimiento" : "Programar seguimiento"}
                      </Button>
                      {pendingFollowUp && (
                        <Button type="button" variant="secondary" size="sm" onClick={() => completeFollowUp(call)} disabled={manageCalls.isPending} data-testid={`button-complete-follow-up-${call.id}`}>
                          <CheckCheck className="mr-2 h-4 w-4" aria-hidden="true" />Completar seguimiento
                        </Button>
                      )}
                    </div>
                    {call.followUpDueAt && (
                      <p className="mt-2 flex items-center gap-2 text-xs text-muted-foreground" data-testid={`status-follow-up-${call.id}`}>
                        <CalendarClock className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                        {call.followUpCompletedAt
                          ? `Seguimiento completado · vencía ${formatLocalDate(call.followUpDueAt) ?? "sin fecha"}`
                          : `Seguimiento pendiente · ${formatLocalDate(call.followUpDueAt) ?? "fecha no válida"}`}
                      </p>
                    )}

                    {call.transcript ? (
                      <details className="mt-3 border border-border">
                        <summary className="cursor-pointer px-3 py-2 text-xs font-semibold uppercase tracking-widest" data-testid={`disclosure-call-transcript-${call.id}`}>Ver transcripción</summary>
                        <pre className="whitespace-pre-wrap break-words border-t border-border px-3 py-3 text-sm font-sans">{call.transcript}</pre>
                      </details>
                    ) : call.endedAt ? (
                      <p className="mt-2 text-xs text-muted-foreground">Vapi no envió una transcripción para esta llamada.</p>
                    ) : null}
                  </article>
                );
              })}
            </div>
          )}
        </>
      )}

      <AlertDialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Eliminar llamadas seleccionadas</AlertDialogTitle>
            <AlertDialogDescription>
              Se borrarán los datos locales de {selectedIds.length} llamada(s), incluido el resumen y la transcripción. Las cotizaciones vinculadas permanecerán intactas y las llamadas no volverán al sincronizar con Vapi. Esto no modifica datos en Vapi y no se puede deshacer.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={manageCalls.isPending} data-testid="button-cancel-call-deletion">Cancelar</AlertDialogCancel>
            <Button type="button" variant="destructive" onClick={() => runBulkAction("delete", selectedIds)} disabled={manageCalls.isPending} data-testid="button-confirm-call-deletion">
              {manageCalls.isPending ? "Eliminando…" : "Confirmar eliminación"}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Dialog open={quoteCall !== null} onOpenChange={(open) => { if (!open && !createQuote.isPending) setQuoteCall(null); }}>
        <DialogContent className="max-h-screen overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Crear cotización desde la llamada</DialogTitle>
            <DialogDescription>Revisa y edita los datos reconocidos antes de continuar. La dirección es opcional y solo se incluye si se proporcionó.</DialogDescription>
          </DialogHeader>
          <Form {...quoteForm}>
            <form className="space-y-4" onSubmit={quoteForm.handleSubmit(submitQuote)}>
              <div className="grid gap-4 sm:grid-cols-2">
                {([
                  ["customerName", "Nombre del cliente"],
                  ["customerPhone", "Teléfono"],
                  ["projectType", "Tipo de proyecto"],
                  ["siteAddress", "Dirección del proyecto (opcional)"],
                  ["city", "Ciudad (opcional)"],
                  ["siteState", "Estado (opcional)"],
                  ["zipCode", "Código postal (opcional)"],
                ] as const).map(([name, label]) => (
                  <FormField
                    key={name}
                    control={quoteForm.control}
                    name={name}
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>{label}</FormLabel>
                        <FormControl><Input {...field} value={field.value ?? ""} data-testid={`input-quote-${name}`} /></FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                ))}
                <FormField
                  control={quoteForm.control}
                  name="notes"
                  render={({ field }) => (
                    <FormItem className="sm:col-span-2">
                      <FormLabel>Notas</FormLabel>
                      <FormControl><Textarea {...field} value={field.value ?? ""} rows={4} data-testid="textarea-quote-notes" /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setQuoteCall(null)} disabled={createQuote.isPending} data-testid="button-cancel-call-quote">Cancelar</Button>
                <Button type="submit" disabled={createQuote.isPending} data-testid="button-submit-call-quote">
                  {createQuote.isPending ? "Creando cotización…" : "Crear cotización"}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>

      <Dialog
        open={followUpCall !== null}
        onOpenChange={(open) => {
          if (!open && !updateFollowUp.isPending) {
            setFollowUpCall(null);
            setFollowUpDueAt("");
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Programar seguimiento</DialogTitle>
            <DialogDescription>
              Guarda un recordatorio interno para esta llamada. Esto no llama ni envía mensajes al cliente.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <label htmlFor="laura-call-follow-up-due-at" className="text-sm font-medium">Fecha y hora</label>
            <Input
              id="laura-call-follow-up-due-at"
              type="datetime-local"
              value={followUpDueAt}
              onChange={(event) => setFollowUpDueAt(event.target.value)}
              data-testid="input-follow-up-due-at"
            />
              <p className="text-xs text-muted-foreground">La hora se usa según la zona horaria local del navegador.</p>
          </div>
          <DialogFooter className="flex-col-reverse gap-2 sm:flex-row sm:justify-between">
            {followUpCall?.followUpDueAt ? (
              <Button type="button" variant="destructive" onClick={clearFollowUp} disabled={updateFollowUp.isPending} data-testid="button-clear-follow-up">
                Quitar seguimiento
              </Button>
            ) : <span />}
            <div className="flex gap-2">
              <Button type="button" variant="outline" onClick={() => setFollowUpCall(null)} disabled={updateFollowUp.isPending}>Cancelar</Button>
              <Button type="button" onClick={saveFollowUp} disabled={updateFollowUp.isPending} data-testid="button-save-follow-up">
                {updateFollowUp.isPending ? "Guardando…" : "Guardar"}
              </Button>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}