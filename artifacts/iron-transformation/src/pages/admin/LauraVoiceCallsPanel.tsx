import { useEffect, useMemo, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  ArrowRight,
  CalendarClock,
  Check,
  CheckCheck,
  ChevronDown,
  Clock3,
  Languages,
  MapPin,
  PhoneCall,
  RefreshCw,
  Search,
  Star,
  Trash2,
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@workspace/iron-transformation-design-system/components/ui/tabs";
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

function callDayKey(value: string | null) {
  if (!value || Number.isNaN(new Date(value).getTime())) return "fecha-pendiente";
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/New_York",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date(value));
  const get = (type: Intl.DateTimeFormatPartTypes) => parts.find((part) => part.type === type)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}`;
}

function callDayLabel(value: string | null) {
  if (!value || Number.isNaN(new Date(value).getTime())) return "Fecha pendiente";
  return new Intl.DateTimeFormat("es-US", {
    dateStyle: "full",
    timeZone: "America/New_York",
  }).format(new Date(value));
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

  return name.length >= 2 &&
    hasValidPhone &&
    projectType.length >= 2;
}

function hasCustomerInformation(call: LauraVoiceCall) {
  const lead = call.lead;
  const leadValues = [
    lead?.customerName,
    lead?.projectType,
    lead?.phone,
    lead?.siteAddress,
    lead?.city,
    lead?.siteState,
    lead?.zipCode,
    lead?.notes,
  ];
  if (leadValues.some((value) => fieldValue(value) && fieldValue(value).toLowerCase() !== "unknown")) {
    return true;
  }
  const callPhone = fieldValue(call.phone);
  return callPhone !== "" && callPhone.toLowerCase() !== "unknown";
}

export default function LauraVoiceCallsPanel({
  initialFilter = "attention",
  initiallyExpanded = false,
}: {
  initialFilter?: CallFilter;
  initiallyExpanded?: boolean;
} = {}) {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const searchQuery = search.trim().length >= 2 ? search.trim() : undefined;
  const callQueryParams = useMemo(
    () => ({ ...CALL_QUERY_PARAMS, ...(searchQuery ? { search: searchQuery } : {}) }),
    [searchQuery],
  );
  const quickCallbackQueryParams = useMemo(
    () => ({ ...QUICK_CALLBACK_QUERY_PARAMS, ...(searchQuery ? { search: searchQuery } : {}) }),
    [searchQuery],
  );
  const callQuery = useListLauraVoiceCalls(callQueryParams, {
    query: {
      queryKey: getListLauraVoiceCallsQueryKey(callQueryParams),
      refetchInterval: 30_000,
    },
  });
  const quickCallbackQuery = useListLauraVoiceCalls(quickCallbackQueryParams, {
    query: {
      queryKey: getListLauraVoiceCallsQueryKey(quickCallbackQueryParams),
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
  const [filter, setFilter] = useState<CallFilter>(initialFilter);
  const [showAll, setShowAll] = useState(false);
  const [showAdditionalFilters, setShowAdditionalFilters] = useState(false);
  const [detailsOpen, setDetailsOpen] = useState(initiallyExpanded);
  const [callDataBucket, setCallDataBucket] = useState<"all" | "with-info" | "no-data">("all");
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [quoteCall, setQuoteCall] = useState<LauraVoiceCall | null>(null);
  const [selectedCallId, setSelectedCallId] = useState<number | null>(null);
  const [followUpCall, setFollowUpCall] = useState<LauraVoiceCall | null>(null);
  const [followUpDueAt, setFollowUpDueAt] = useState("");
  const [notice, setNotice] = useState("");
  const [actionError, setActionError] = useState("");
  const [translationErrors, setTranslationErrors] = useState<number[]>([]);
  const activeCalls = filter === "quick-callbacks" ? quickCallbackCalls : calls;
  const activeCallQuery = filter === "quick-callbacks" ? quickCallbackQuery : callQuery;
  const callsWithCustomerInfo = activeCalls.filter(hasCustomerInformation);
  const callsWithoutCustomerInfo = activeCalls.length - callsWithCustomerInfo.length;
  const callIdSet = useMemo(() => new Set(activeCalls.map((call) => call.id)), [activeCalls]);
  const selectedCall = useMemo(
    () => selectedCallId === null
      ? null
      : calls.find((call) => call.id === selectedCallId) ??
        quickCallbackCalls.find((call) => call.id === selectedCallId) ??
        null,
    [calls, quickCallbackCalls, selectedCallId],
  );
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
      const terms = search.trim().toLocaleLowerCase().split(/\s+/).filter(Boolean);
    const filtered = activeCalls.filter((call) => {
      if (callDataBucket === "with-info" && !hasCustomerInformation(call)) return false;
      if (callDataBucket === "no-data" && hasCustomerInformation(call)) return false;
      const hasPendingFollowUp = Boolean(call.followUpDueAt && !call.followUpCompletedAt);
      if (filter === "attention" && call.reviewedAt && !hasPendingFollowUp && !call.isImportant) return false;
      if (filter === "unreviewed" && call.reviewedAt) return false;
      if (filter === "follow-up" && !hasPendingFollowUp) return false;
      if (filter === "quoted" && call.quoteId === null) return false;
      if (filter === "important" && !call.isImportant) return false;
      if (filter === "missing-quote" && call.quoteId !== null) return false;
      if (filter === "proposed" && (!call.proposedAppointment || call.appointment?.status === "booked")) return false;
       if (terms.length === 0) return true;
      const lead = call.lead;
      const searchable = [
        call.phone,
        call.summary,
        call.summaryEs,
        call.outcome,
         call.transcript,
        lead?.customerName,
        lead?.projectType,
        lead?.phone,
        lead?.siteAddress,
        lead?.city,
        lead?.siteState,
        lead?.zipCode,
        lead?.notes,
      ].filter(Boolean).join(" ").toLocaleLowerCase();
       return terms.every((term) => searchable.includes(term));
    });
    return filtered.sort((left, right) => {
      const leftDate = left.startedAt ?? left.createdAt;
      const rightDate = right.startedAt ?? right.createdAt;
      const dayOrder = callDayKey(rightDate).localeCompare(callDayKey(leftDate));
      if (dayOrder !== 0) return dayOrder;
      if (filter === "attention") {
        const leftDue = left.followUpDueAt && !left.followUpCompletedAt ? Date.parse(left.followUpDueAt) : null;
        const rightDue = right.followUpDueAt && !right.followUpCompletedAt ? Date.parse(right.followUpDueAt) : null;
        if (leftDue !== null && rightDue !== null && leftDue !== rightDue) return leftDue - rightDue;
        if (leftDue !== null) return -1;
        if (rightDue !== null) return 1;
        const leftUnreviewed = !left.reviewedAt;
        const rightUnreviewed = !right.reviewedAt;
        if (leftUnreviewed !== rightUnreviewed) return leftUnreviewed ? -1 : 1;
        if (left.isImportant !== right.isImportant) return left.isImportant ? -1 : 1;
      }
      return Date.parse(rightDate) - Date.parse(leftDate);
    });
  }, [activeCalls, callDataBucket, filter, search]);
  const unreviewedCount = calls.filter((call) => !call.reviewedAt).length;
  const pendingFollowUpCount = calls.filter((call) => call.followUpDueAt && !call.followUpCompletedAt).length;
  const quotedCount = calls.filter((call) => call.quoteId !== null).length;
  const visibleCalls = useMemo(
    () => showAll ? filteredCalls : filteredCalls.slice(0, INITIAL_CALLS_VISIBLE),
    [filteredCalls, showAll],
  );
  const visibleCallGroups = useMemo(() => {
    const groups = new Map<string, { key: string; label: string; calls: LauraVoiceCall[] }>();
    for (const call of visibleCalls) {
      const date = call.startedAt ?? call.createdAt;
      const key = callDayKey(date);
      const group = groups.get(key) ?? {
        key,
        label: callDayLabel(date),
        calls: [],
      };
      group.calls.push(call);
      groups.set(key, group);
    }
    return Array.from(groups.values());
  }, [visibleCalls]);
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
        void queryClient.invalidateQueries({ queryKey: getListLauraVoiceCallsQueryKey(callQueryParams) });
      },
      onError: (failure) => {
        setTranslationErrors((ids) => Array.from(new Set([...ids, ...callIds])));
        setActionError(errorMessage(failure, "No se pudieron traducir los resúmenes."));
      },
    });
  }, [callQueryParams, hasLoadedCalls, missingTranslationCalls, queryClient, translationPending]);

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
    void queryClient.invalidateQueries({ queryKey: getListLauraVoiceCallsQueryKey(callQueryParams) });
    void queryClient.invalidateQueries({ queryKey: getListLauraVoiceCallsQueryKey(quickCallbackQueryParams) });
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
    setSelectedCallId(null);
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
    setSelectedCallId(null);
    quoteForm.reset({
      customerName: fieldValue(lead?.customerName),
      customerPhone: fieldValue(lead?.phone) || (call.phone === "unknown" ? "" : fieldValue(call.phone)),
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
    { id: "quick-callbacks", label: quickCallbackQuery.isSuccess ? `Devoluciones cortas (<30 s) (${quickCallbackCalls.length})` : "Devoluciones cortas (<30 s)" },
    { id: "quoted", label: "Con cotización" },
    { id: "important", label: "Importantes" },
    { id: "missing-quote", label: "Sin cotización" },
    { id: "proposed", label: "Cita propuesta" },
    { id: "all", label: "Todas" },
  ];
  const primaryFilterIds = new Set<CallFilter>(["attention", "unreviewed", "follow-up", "all"]);
  const primaryFilterOptions = filterOptions.filter((option) => primaryFilterIds.has(option.id));
  const additionalFilterOptions = filterOptions.filter((option) => !primaryFilterIds.has(option.id));
  const activeAdditionalFilter = additionalFilterOptions.find((option) => option.id === filter);

  return (
    <section id="dashboard-laura-calls" className="scroll-mt-24 space-y-4" aria-labelledby="dashboard-laura-calls-title" data-testid="dashboard-laura-calls">
      <article className="border border-border bg-card p-4 md:p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-start gap-3">
          <span className="grid h-10 w-10 shrink-0 place-items-center border border-border bg-background text-primary">
            <PhoneCall className="h-4 w-4" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="text-xs font-bold uppercase tracking-widest text-primary">Actividad telefónica</p>
            <h2 id="dashboard-laura-calls-title" className="mt-1 text-xl font-semibold tracking-tight">Bandeja de llamadas</h2>
            <p className="mt-1 text-sm text-muted-foreground">Busca palabras en todas las transcripciones y revisa cada llamada.</p>
            <div className="mt-3 flex flex-wrap gap-2" aria-label="Notificaciones de llamadas">
              <Badge variant={unreviewedCount > 0 ? "default" : "secondary"} data-testid="badge-laura-calls-unreviewed">
                {hasLoadedCalls ? unreviewedCount : "—"} sin revisar
              </Badge>
              <Badge variant={pendingFollowUpCount > 0 ? "default" : "secondary"} data-testid="badge-laura-calls-follow-up">
                {hasLoadedCalls ? pendingFollowUpCount : "—"} seguimientos pendientes
              </Badge>
              <Badge variant={quotedCount > 0 ? "default" : "secondary"} data-testid="badge-laura-calls-quoted">
                {hasLoadedCalls ? quotedCount : "—"} con cotización
              </Badge>
            </div>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 lg:justify-end">
          <Button type="button" variant="outline" size="sm" onClick={handleSync} disabled={syncCalls.isPending} data-testid="button-sync-laura-calls">
            <RefreshCw className={`mr-2 h-4 w-4 ${syncCalls.isPending ? "animate-spin" : ""}`} aria-hidden="true" />
            {syncCalls.isPending ? "Consultando Vapi…" : "Sincronizar con Vapi"}
          </Button>
          <Button type="button" variant="outline" size="sm" onClick={() => { void callQuery.refetch(); void quickCallbackQuery.refetch(); }} disabled={callQuery.isFetching || quickCallbackQuery.isFetching} data-testid="button-refresh-laura-calls">
            <RefreshCw className={`mr-2 h-4 w-4 ${callQuery.isFetching || quickCallbackQuery.isFetching ? "animate-spin" : ""}`} aria-hidden="true" />
            Actualizar
          </Button>
          <Button
            type="button"
            size="sm"
            variant={detailsOpen ? "secondary" : "default"}
            onClick={() => setDetailsOpen((current) => !current)}
            aria-expanded={detailsOpen}
            aria-controls="dashboard-laura-calls-details"
            data-testid="button-toggle-laura-calls-details"
          >
            {detailsOpen ? "Ocultar llamadas" : "Ver bandeja"}
            <ChevronDown className={`ml-2 h-4 w-4 transition-transform ${detailsOpen ? "rotate-180" : ""}`} aria-hidden="true" />
          </Button>
        </div>
      </div>
      </article>

      {actionError && <div className="border border-destructive/50 bg-card p-3 text-sm text-destructive" role="alert" data-testid="status-laura-calls-error">{actionError}</div>}
      {notice && <div className="border border-border bg-card p-3 text-sm" role="status" data-testid="status-laura-calls-result">{notice}</div>}

      <div id="dashboard-laura-calls-details" className={detailsOpen ? "space-y-4" : "hidden"}>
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
          <section aria-labelledby="calls-inbox-heading" className="space-y-3 border border-border bg-card p-3 md:p-4">
            <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
              <div>
                <p className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Bandeja telefónica</p>
                <h3 id="calls-inbox-heading" className="mt-1 text-lg font-semibold">Registro de llamadas</h3>
              </div>
              <div className="flex w-full flex-col gap-2 sm:flex-row md:w-auto md:items-center">
                <div className="relative w-full md:w-72">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
                  <Input
                    value={search}
                    onChange={(event) => {
                      const nextSearch = event.target.value;
                      setSearch(nextSearch);
                      setFilter("all");
                      setCallDataBucket("all");
                      setShowAll(Boolean(nextSearch.trim()));
                      setSelectedIds([]);
                    }}
                    placeholder="Buscar en transcripciones: barandillas taller dirección"
                    aria-label="Buscar en todas las transcripciones de llamadas"
                    data-testid="input-search-laura-calls"
                    className="pl-9"
                  />
                </div>
                <p className="shrink-0 font-mono text-xs text-muted-foreground" aria-live="polite">{filteredCalls.length} de {activeCalls.length} llamadas</p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 border-t border-border pt-3" role="group" aria-label="Filtros principales de llamadas">
              {primaryFilterOptions.map((option) => (
                <Button
                  key={option.id}
                  type="button"
                  size="sm"
                  variant={filter === option.id ? "default" : "outline"}
                  onClick={() => { setFilter(option.id); setSelectedIds([]); setShowAdditionalFilters(false); }}
                  aria-pressed={filter === option.id}
                  data-testid={`button-filter-calls-${option.id}`}
                >
                  {option.label}
                  {option.id === "all" ? ` (${calls.length})` : ""}
                </Button>
              ))}
              <Button
                type="button"
                size="sm"
                variant={activeAdditionalFilter ? "secondary" : "outline"}
                onClick={() => setShowAdditionalFilters((current) => !current)}
                aria-expanded={showAdditionalFilters}
                aria-controls="additional-call-filters"
                data-testid="button-toggle-additional-call-filters"
              >
                {activeAdditionalFilter ? `Más filtros · ${activeAdditionalFilter.label}` : "Más filtros"}
                <ChevronDown className={`ml-2 h-4 w-4 transition-transform ${showAdditionalFilters ? "rotate-180" : ""}`} aria-hidden="true" />
              </Button>
            </div>
            {showAdditionalFilters && (
              <div id="additional-call-filters" className="flex flex-col gap-3 border-t border-border pt-3 sm:flex-row sm:items-end sm:justify-between" aria-label="Filtros adicionales">
                <label className="grid gap-1.5 text-xs font-medium text-muted-foreground">
                  Mostrar llamadas
                  <select
                    value={callDataBucket}
                    onChange={(event) => { setCallDataBucket(event.target.value as typeof callDataBucket); setSelectedIds([]); }}
                    className="h-9 min-w-48 border border-input bg-background px-3 text-sm text-foreground"
                    aria-label="Filtrar por datos del cliente"
                    data-testid="select-call-data-bucket"
                  >
                    <option value="all">Con o sin datos ({activeCalls.length})</option>
                    <option value="with-info">Con datos ({callsWithCustomerInfo.length})</option>
                    <option value="no-data">Sin datos ({callsWithoutCustomerInfo})</option>
                  </select>
                </label>
                <div className="flex flex-wrap gap-2">
                  {additionalFilterOptions.map((option) => (
                    <Button
                      key={option.id}
                      type="button"
                      size="sm"
                      variant={filter === option.id ? "default" : "outline"}
                      onClick={() => { setFilter(option.id); setSelectedIds([]); setShowAdditionalFilters(false); }}
                      aria-pressed={filter === option.id}
                      data-testid={`button-filter-calls-${option.id}`}
                    >
                      {option.label}
                      {option.id === "quick-callbacks" && quickCallbackQuery.isSuccess ? ` (${quickCallbackCalls.length})` : ""}
                    </Button>
                  ))}
                </div>
              </div>
            )}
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
          </section>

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
            <div className="space-y-4">
              {visibleCallGroups.map((group) => (
                <section key={group.key} className="space-y-3" data-testid={`call-day-group-${group.key}`}>
                  <div className="flex flex-wrap items-center justify-between gap-2 border border-border bg-card px-4 py-3">
                    <h3 className="text-xs font-bold uppercase tracking-widest">{group.label}</h3>
                    <span className="font-mono text-[10px] text-muted-foreground">{group.calls.length} llamada{group.calls.length === 1 ? "" : "s"}</span>
                  </div>
                  <div className="grid gap-3 lg:grid-cols-2">
                    {group.calls.map((call) => {
                const lead = call.lead;
                const location = [lead?.city, lead?.siteState].filter(Boolean).join(", ");
                const canSuggestQuote = hasQuoteSuggestionDetails(call);
                const pendingFollowUp = Boolean(call.followUpDueAt && !call.followUpCompletedAt);
                const title = fieldValue(lead?.customerName) ||
                  (call.phone !== "unknown" ? call.phone : `Llamada ${call.id}`);
                const summary = fieldValue(call.summaryEs) ||
                  fieldValue(call.summary) ||
                  "Todavía no hay un resumen disponible.";
                return (
                  <article key={call.id} className="flex h-full flex-col border border-border bg-card p-4" data-testid={`card-laura-call-${call.id}`}>
                    <div className="flex items-start gap-3">
                      <div className="pt-1">
                        <Checkbox
                          checked={selectedIds.includes(call.id)}
                          onCheckedChange={(checked) => setSelectedIds((current) => checked === true
                            ? Array.from(new Set([...current, call.id]))
                            : current.filter((id) => id !== call.id))}
                          aria-label={`Seleccionar llamada ${call.id}`}
                          data-testid={`checkbox-select-call-${call.id}`}
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="truncate font-semibold" title={title}>{title}</h3>
                          <Badge variant="outline">{call.direction === "outbound" ? "Saliente" : "Entrante"}</Badge>
                          <Badge variant="secondary">{statusLabel(call.status)}</Badge>
                        </div>
                        <p className="mt-1 text-xs text-muted-foreground">
                          {call.phone === "unknown" ? "Teléfono no disponible" : call.phone}
                          {" · "}{formatDate(call.startedAt ?? call.createdAt) ?? "Fecha pendiente"}
                          {" · "}{formatDuration(call.durationSeconds)}
                        </p>
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {lead?.projectType && <Badge variant="outline">{lead.projectType}</Badge>}
                          {location && <Badge variant="outline"><MapPin className="mr-1 h-3 w-3" aria-hidden="true" />{location}</Badge>}
                          {call.reviewedAt
                            ? <Badge variant="outline">Revisada</Badge>
                            : <Badge variant="secondary">Requiere revisión</Badge>}
                          {pendingFollowUp && <Badge variant="secondary">Seguimiento pendiente</Badge>}
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-0.5">
                        <Button type="button" variant="ghost" size="icon" aria-label={call.isImportant ? "Quitar importancia" : "Marcar importante"} title={call.isImportant ? "Quitar importancia" : "Marcar importante"} onClick={() => toggleImportant(call)} disabled={manageCalls.isPending} data-testid={`button-toggle-important-${call.id}`}>
                          <Star className={`h-4 w-4 ${call.isImportant ? "fill-primary text-primary" : ""}`} aria-hidden="true" />
                        </Button>
                        <Button type="button" variant="ghost" size="icon" aria-label={call.reviewedAt ? "Marcar pendiente de revisión" : "Marcar revisada"} title={call.reviewedAt ? "Marcar pendiente de revisión" : "Marcar revisada"} onClick={() => toggleReviewed(call)} disabled={manageCalls.isPending} data-testid={`button-toggle-reviewed-${call.id}`}>
                          <Check className={`h-4 w-4 ${call.reviewedAt ? "text-primary" : ""}`} aria-hidden="true" />
                        </Button>
                    </div>
                    </div>
                    <div className="mt-3 grid gap-2 border-t border-border pt-3 sm:grid-cols-2">
                      <p className="text-sm"><span className="block text-xs font-semibold uppercase tracking-wide text-muted-foreground">Solicitud</span>{lead?.projectType || "Aún no identificada"}</p>
                      {location && <p className="text-sm"><span className="block text-xs font-semibold uppercase tracking-wide text-muted-foreground">Ubicación</span>{location}</p>}
                    </div>
                    <p className="mt-3 line-clamp-3 text-sm leading-6 text-foreground">{summary}</p>
                    {call.followUpDueAt && (
                      <p className="mt-1 text-xs text-muted-foreground">
                        {call.followUpCompletedAt
                          ? `Seguimiento completado · ${formatLocalDate(call.followUpDueAt) ?? "sin fecha"}`
                          : `Seguimiento pendiente · ${formatLocalDate(call.followUpDueAt) ?? "fecha no válida"}`}
                      </p>
                    )}
                    <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
                      <Button type="button" variant="outline" size="sm" onClick={() => setSelectedCallId(call.id)} data-testid={`button-view-call-${call.id}`}>
                        Ver llamada
                      </Button>
                      {call.quoteId ? (
                        <Link href="/admin/quotes" className="inline-flex items-center gap-1 text-sm font-semibold text-primary hover:underline" data-testid={`link-quote-call-${call.id}`}>
                          Cotización #{call.quoteId} <ArrowRight className="h-3 w-3" aria-hidden="true" />
                        </Link>
                      ) : (
                        <Button type="button" size="sm" onClick={() => openQuoteForm(call)} data-testid={`button-create-quote-call-${call.id}`}>
                          {canSuggestQuote ? "Revisar y crear cotización" : "Completar datos y crear cotización"}
                        </Button>
                      )}
                    </div>
                  </article>
                    );
                    })}
                  </div>
                </section>
              ))}
            </div>
          )}
        </>
      )}
      </div>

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

      <Dialog
        open={selectedCall !== null}
        onOpenChange={(open) => { if (!open) setSelectedCallId(null); }}
      >
        {selectedCall && (
          <DialogContent className="flex max-h-[90dvh] max-w-3xl flex-col gap-0 overflow-hidden p-0" data-testid={`dialog-call-details-${selectedCall.id}`}>
            <DialogHeader className="shrink-0 border-b border-border px-6 py-5 pr-12 text-left">
              <DialogTitle className="text-lg">
                {selectedCall.lead?.customerName ||
                  (selectedCall.lead?.phone && selectedCall.lead.phone !== "unknown"
                    ? selectedCall.lead.phone
                    : selectedCall.phone !== "unknown"
                      ? selectedCall.phone
                      : `Llamada ${selectedCall.id}`)}
              </DialogTitle>
              <DialogDescription>
                {selectedCall.direction === "outbound" ? "Llamada saliente" : "Llamada entrante"}
                {" · "}{formatDate(selectedCall.startedAt ?? selectedCall.createdAt) ?? "Fecha pendiente"}
                {" · "}{formatDuration(selectedCall.durationSeconds)}
              </DialogDescription>
            </DialogHeader>
            <Tabs defaultValue="summary" className="flex min-h-0 flex-1 flex-col">
              <div className="shrink-0 border-b border-border px-6 py-3">
                <TabsList>
                  <TabsTrigger value="summary">Resumen y datos</TabsTrigger>
                  <TabsTrigger value="transcript">Transcripción</TabsTrigger>
                </TabsList>
              </div>
              <TabsContent value="summary" className="m-0 min-h-0 flex-1 overflow-y-auto px-6 py-5">
                <div className="space-y-5">
                  <section>
                    <h3 className="mb-2 text-sm font-semibold">Datos reconocidos de la llamada</h3>
                    <dl className="grid gap-x-6 gap-y-3 border border-border bg-background p-4 sm:grid-cols-2">
                      {([
                        ["Nombre", selectedCall.lead?.customerName],
                        ["Teléfono", selectedCall.lead?.phone || (selectedCall.phone === "unknown" ? null : selectedCall.phone)],
                        ["Tipo de proyecto", selectedCall.lead?.projectType],
                        ["Dirección", selectedCall.lead?.siteAddress],
                        ["Ciudad", selectedCall.lead?.city],
                        ["Estado", selectedCall.lead?.siteState],
                        ["Código postal", selectedCall.lead?.zipCode],
                      ] as const).filter(([, value]) => Boolean(value)).map(([label, value]) => (
                        <div key={label} className="min-w-0">
                          <dt className="text-xs text-muted-foreground">{label}</dt>
                          <dd className="mt-0.5 break-words text-sm font-medium">{value}</dd>
                        </div>
                      ))}
                      {!selectedCall.lead?.customerName &&
                        !selectedCall.lead?.projectType &&
                        !selectedCall.lead?.siteAddress &&
                        !selectedCall.lead?.city &&
                        !selectedCall.lead?.siteState &&
                        !selectedCall.lead?.zipCode &&
                        (!selectedCall.lead?.phone || selectedCall.lead.phone === "unknown") &&
                        selectedCall.phone === "unknown" && (
                          <div className="sm:col-span-2">
                            <dt className="text-xs text-muted-foreground">Datos de la llamada</dt>
                            <dd className="mt-0.5 text-sm text-muted-foreground">No se reconocieron datos adicionales.</dd>
                          </div>
                        )}
                    </dl>
                  </section>

                  <section>
                    <h3 className="mb-2 text-sm font-semibold">Resumen</h3>
                    {selectedCall.summaryEs ? (
                      <div className="border-l-2 border-primary bg-background p-4">
                        <p className="whitespace-pre-wrap text-sm">{selectedCall.summaryEs}</p>
                      </div>
                    ) : selectedCall.summary ? (
                      <div className="border-l-2 border-border bg-background p-4">
                        <p className="whitespace-pre-wrap text-sm">{selectedCall.summary}</p>
                        <p className="mt-3 text-xs text-muted-foreground">
                          {translateSummaries.isPending
                            ? "Preparando resumen en español…"
                            : translationErrors.includes(selectedCall.id)
                              ? "No se pudo traducir automáticamente."
                              : "El resumen original está disponible; puedes intentar traducirlo."}
                        </p>
                        {!translateSummaries.isPending && (
                          <Button type="button" variant="outline" size="sm" className="mt-2" onClick={() => translateCalls([selectedCall.id])} data-testid={`button-retry-call-translation-${selectedCall.id}`}>
                            <Languages className="mr-2 h-4 w-4" aria-hidden="true" />Reintentar traducción
                          </Button>
                        )}
                      </div>
                    ) : (
                      <p className="border border-border bg-background p-4 text-sm text-muted-foreground">
                        No hay un resumen disponible para esta llamada.
                      </p>
                    )}
                    {selectedCall.summaryEs && selectedCall.summary && (
                      <details className="mt-2 border border-border">
                        <summary className="cursor-pointer px-3 py-2 text-xs font-semibold" data-testid={`disclosure-original-summary-${selectedCall.id}`}>
                          Ver resumen original
                        </summary>
                        <p className="whitespace-pre-wrap border-t border-border px-3 py-3 text-sm text-muted-foreground">
                          {selectedCall.summary}
                        </p>
                      </details>
                    )}
                  </section>

                  {selectedCall.lead?.notes && (
                    <section>
                      <h3 className="mb-2 text-sm font-semibold">Notas de la solicitud</h3>
                      <p className="whitespace-pre-wrap border border-border bg-background p-4 text-sm">{selectedCall.lead.notes}</p>
                    </section>
                  )}

                  <section className="grid gap-3 sm:grid-cols-2">
                    <div className="border border-border p-3 text-xs text-muted-foreground">
                      <p>Inicio: {formatDate(selectedCall.startedAt) ?? "pendiente"}</p>
                      <p className="mt-1">Fin: {formatDate(selectedCall.endedAt) ?? "pendiente"}</p>
                      <p className="mt-1">Idioma: {selectedCall.language} · Intentos: {selectedCall.attempts}</p>
                      {selectedCall.outcome && <p className="mt-1">Resultado: {selectedCall.outcome}</p>}
                    </div>
                    {selectedCall.proposedAppointment && selectedCall.appointment?.status !== "booked" && (
                      <div className="border border-border bg-background p-3 text-sm">
                        <p className="flex items-center gap-2 font-semibold">
                          <CalendarClock className="h-4 w-4 text-primary" aria-hidden="true" />
                          Horario propuesto, sin confirmar
                        </p>
                        <p className="mt-1 text-muted-foreground">
                          {formatProposedDate(selectedCall.proposedAppointment.date)}
                          {selectedCall.proposedAppointment.startTime ? ` · ${selectedCall.proposedAppointment.startTime}` : " · hora por confirmar"}
                          {selectedCall.proposedAppointment.timezone ? ` · ${selectedCall.proposedAppointment.timezone}` : ""}
                        </p>
                      </div>
                    )}
                    {selectedCall.appointment && (
                      <div className="border border-border p-3 text-sm">
                        <p className="font-semibold">Cita: {appointmentStatusLabel(selectedCall.appointment.status)}</p>
                        <p className="mt-1 text-muted-foreground">
                          {formatDate(selectedCall.appointment.appointmentStart, selectedCall.appointment.timezone) ?? "Horario pendiente"}
                          {` · ${selectedCall.appointment.durationMinutes} min · ${selectedCall.appointment.timezone}`}
                        </p>
                        {selectedCall.appointment.calendarEventUrl && (
                          <a className="mt-2 inline-block text-primary underline" href={selectedCall.appointment.calendarEventUrl} target="_blank" rel="noreferrer" data-testid={`link-calendar-event-${selectedCall.id}`}>
                            Abrir evento de calendario
                          </a>
                        )}
                      </div>
                    )}
                    {selectedCall.followUpDueAt && (
                      <div className="border border-border p-3 text-sm">
                        <p className="flex items-center gap-2 font-semibold">
                          <CalendarClock className="h-4 w-4 text-primary" aria-hidden="true" />
                          {selectedCall.followUpCompletedAt ? "Seguimiento completado" : "Seguimiento pendiente"}
                        </p>
                        <p className="mt-1 text-muted-foreground">{formatLocalDate(selectedCall.followUpDueAt) ?? "Fecha no válida"}</p>
                      </div>
                    )}
                  </section>
                </div>
              </TabsContent>
              <TabsContent value="transcript" className="m-0 min-h-0 flex-1 overflow-y-auto px-6 py-5">
                {selectedCall.transcript ? (
                  <pre className="whitespace-pre-wrap break-words border border-border bg-background p-4 text-sm font-sans">
                    {selectedCall.transcript}
                  </pre>
                ) : (
                  <p className="border border-border bg-background p-4 text-sm text-muted-foreground">
                    {selectedCall.endedAt
                      ? "Vapi no envió una transcripción para esta llamada."
                      : "La transcripción todavía no está disponible."}
                  </p>
                )}
              </TabsContent>
            </Tabs>
            <DialogFooter className="shrink-0 flex-row flex-wrap justify-between gap-2 border-t border-border px-6 py-4">
              <div className="flex flex-wrap gap-2">
                {(selectedCall.lead?.phone || selectedCall.phone) !== "unknown" && (
                  <Button type="button" variant="outline" size="sm" asChild data-testid={`button-call-customer-${selectedCall.id}`}>
                    <a
                      href={`tel:${(selectedCall.lead?.phone || selectedCall.phone).replace(/[^\d+]/g, "")}`}
                      aria-label={`Llamar a ${selectedCall.lead?.customerName || selectedCall.phone}`}
                    >
                      <PhoneCall className="mr-2 h-4 w-4" aria-hidden="true" />Llamar
                    </a>
                  </Button>
                )}
                <Button type="button" variant="outline" size="sm" onClick={() => openFollowUpForm(selectedCall)} data-testid={`button-schedule-follow-up-${selectedCall.id}`}>
                  <CalendarClock className="mr-2 h-4 w-4" aria-hidden="true" />
                  {isQuickCallbackCall(selectedCall)
                    ? selectedCall.followUpDueAt ? "Cambiar devolución" : "Programar devolución"
                    : selectedCall.followUpDueAt ? "Cambiar seguimiento" : "Programar seguimiento"}
                </Button>
                {selectedCall.followUpDueAt && !selectedCall.followUpCompletedAt && (
                  <Button type="button" variant="secondary" size="sm" onClick={() => completeFollowUp(selectedCall)} disabled={manageCalls.isPending} data-testid={`button-complete-follow-up-${selectedCall.id}`}>
                    <CheckCheck className="mr-2 h-4 w-4" aria-hidden="true" />Completar
                  </Button>
                )}
              </div>
              {selectedCall.quoteId ? (
                <Link href="/admin/quotes" className="inline-flex items-center gap-1 text-sm font-semibold text-primary hover:underline" data-testid={`link-quote-call-${selectedCall.id}`}>
                  Cotización #{selectedCall.quoteId} <ArrowRight className="h-3 w-3" aria-hidden="true" />
                </Link>
              ) : (
                <Button type="button" size="sm" onClick={() => openQuoteForm(selectedCall)} data-testid={`button-create-quote-call-${selectedCall.id}`}>
                  Crear cotización
                </Button>
              )}
            </DialogFooter>
          </DialogContent>
        )}
      </Dialog>

      <Dialog open={quoteCall !== null} onOpenChange={(open) => { if (!open && !createQuote.isPending) setQuoteCall(null); }}>
        <DialogContent className="flex max-h-[90dvh] max-w-2xl flex-col gap-0 overflow-hidden p-0">
          <Form {...quoteForm}>
            <form className="flex min-h-0 flex-1 flex-col" onSubmit={quoteForm.handleSubmit(submitQuote)}>
              <DialogHeader className="shrink-0 border-b border-border px-6 py-5 pr-12 text-left">
                <DialogTitle>Crear cotización desde la llamada</DialogTitle>
                <DialogDescription>
                  Los campos se completan con la información reconocida de esta llamada. Revisa y corrige los datos antes de crearla; la ubicación es opcional.
                </DialogDescription>
              </DialogHeader>
              <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-6 py-5">
                <p className="border border-border bg-background p-3 text-xs text-muted-foreground">
                  Se priorizan los datos estructurados y se completan con información explícita del resumen o la transcripción. Las inferencias quedan editables y no se guardan hasta confirmar.
                </p>
                <section>
                  <h3 className="mb-3 text-sm font-semibold">Contacto</h3>
                  <div className="grid gap-4 sm:grid-cols-2">
                    {([
                      ["customerName", "Nombre del cliente"],
                      ["customerPhone", "Teléfono"],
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
                  </div>
                </section>
                <section>
                  <h3 className="mb-3 text-sm font-semibold">Proyecto</h3>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <FormField
                      control={quoteForm.control}
                      name="projectType"
                      render={({ field }) => (
                        <FormItem className="sm:col-span-2">
                          <FormLabel>Tipo de proyecto</FormLabel>
                          <FormControl><Input {...field} value={field.value ?? ""} data-testid="input-quote-projectType" /></FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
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
                </section>
                <section>
                  <h3 className="mb-3 text-sm font-semibold">Ubicación (opcional)</h3>
                  <div className="grid gap-4 sm:grid-cols-2">
                    {([
                      ["siteAddress", "Dirección del proyecto"],
                      ["city", "Ciudad"],
                      ["siteState", "Estado"],
                      ["zipCode", "Código postal"],
                    ] as const).map(([name, label]) => (
                      <FormField
                        key={name}
                        control={quoteForm.control}
                        name={name}
                        render={({ field }) => (
                          <FormItem className={name === "siteAddress" ? "sm:col-span-2" : undefined}>
                            <FormLabel>{label}</FormLabel>
                            <FormControl><Input {...field} value={field.value ?? ""} data-testid={`input-quote-${name}`} /></FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    ))}
                  </div>
                </section>
              </div>
              <DialogFooter className="shrink-0 border-t border-border px-6 py-4">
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