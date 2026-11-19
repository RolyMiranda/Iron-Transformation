import { useCallback } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useLocation, useSearch } from "wouter";
import { notifyFailed, notifySaved } from "@/lib/adminFeedback";
import {
  createAdminOperationsAppointment,
  createAdminOperationsQuote,
  getAdminOperationsInbox,
  getAdminOperationsPreview,
  getGetAdminOperationsInboxQueryKey,
  getGetAdminOperationsPreviewQueryKey,
  updateAdminOperationsInbox,
  type QuoteAppointment,
} from "@workspace/api-client-react";

export type InboxKind = "quote" | "call" | "appointment";
export type InboxActionState = "open" | "done" | "snoozed";

export type InboxItem = {
  key: string;
  kind: InboxKind;
  entityId: number;
  quoteId: number | null;
  customerName: string;
  phone: string | null;
  email: string | null;
  title: string;
  summary: string | null;
  source: string | null;
  status: string;
  date: string;
  dueAt: string | null;
  overdue: boolean;
  relatedKeys: string[];
  relatedKinds?: InboxKind[];
  sourceVersion?: string | null;
  actionState: InboxActionState;
  snoozedUntil: string | null;
};

export type QuoteDraftRecord = {
  id: number;
  projectId: string;
  contextId: string;
  step: number;
  formData: Record<string, string | boolean>;
  uploadedPhotos?: Array<{ name: string; url: string }>;
  updatedAt: string;
};

export type AdminInboxPayload = {
  items: InboxItem[];
  drafts: QuoteDraftRecord[];
  workshop: Array<Record<string, unknown>>;
  appointments: QuoteAppointment[];
  metrics: { leads: number; calls: number; visits: number; overdue: number };
  rulesPreview: { requiresApproval: boolean; unacceptedOrders: number; unacceptedDossiers: number };
};

export const ADMIN_INBOX_QUERY_KEY = getGetAdminOperationsInboxQueryKey();
export const OPERATIONS_PREVIEW_QUERY_KEY = getGetAdminOperationsPreviewQueryKey();

export type OperationsPreview = {
  orders?: Array<{ id: number; orderNumber: string; quoteId: number | null }>;
  dossiers?: Array<{ id: number; projectNumber: string; quoteId: number | null }>;
  changedRecords?: number;
  message?: string;
} & Record<string, unknown>;

export function itemHasKind(item: InboxItem, kind: InboxKind) {
  return item.kind === kind || (item.relatedKinds ?? []).includes(kind) || item.relatedKeys.some((key) => key.startsWith(`${kind}-`));
}

export function useAdminInbox() {
  return useQuery({
    queryKey: ADMIN_INBOX_QUERY_KEY,
    queryFn: async () => (await getAdminOperationsInbox()) as unknown as AdminInboxPayload,
    refetchInterval: 60_000,
    refetchOnWindowFocus: true,
  });
}

export function useOperationsPreview(enabled: boolean) {
  return useQuery({
    queryKey: OPERATIONS_PREVIEW_QUERY_KEY,
    queryFn: async () => (await getAdminOperationsPreview()) as OperationsPreview,
    enabled,
  });
}

/** Invalidate every list that the operations center derives from. */
export function useInvalidateOperations() {
  const queryClient = useQueryClient();
  return useCallback(() => {
    for (const key of ["/api/admin/inbox", "/api/quotes", "/api/admin/stats", "/api/project-dossiers", "/api/quote-appointments", "/api/admin/quote-appointments", "/api/laura/voice-calls", "/api/admin/laura/voice-calls"]) {
      void queryClient.invalidateQueries({ queryKey: [key] });
    }
    void queryClient.invalidateQueries({
      predicate: (query) => typeof query.queryKey[0] === "string" && /appointment|voice|dossier|quote|inbox/i.test(query.queryKey[0]),
    });
  }, [queryClient]);
}

type InboxActionVars = { key: string; action: "done" | "snooze" | "reopen"; snoozedUntil?: string };

/** Optimistic done / snooze / reopen with rollback, Reintentar and a 5 s Deshacer. */
export function useInboxAction() {
  const queryClient = useQueryClient();
  const mutation = useMutation({
    networkMode: "always",
    mutationFn: ({ key, action, snoozedUntil }: InboxActionVars) =>
      updateAdminOperationsInbox(key, snoozedUntil ? { action, snoozedUntil } : { action }),
    onMutate: async (vars: InboxActionVars) => {
      await queryClient.cancelQueries({ queryKey: ADMIN_INBOX_QUERY_KEY });
      const previous = queryClient.getQueryData<AdminInboxPayload>(ADMIN_INBOX_QUERY_KEY);
      queryClient.setQueryData<AdminInboxPayload>(ADMIN_INBOX_QUERY_KEY, (old) => old ? {
        ...old,
        items: old.items.map((item) => item.key === vars.key ? {
          ...item,
          actionState: vars.action === "done" ? "done" : vars.action === "snooze" ? "snoozed" : "open",
          snoozedUntil: vars.action === "snooze" ? vars.snoozedUntil ?? null : null,
        } : item),
      } : old);
      return { previous };
    },
    onError: (error, vars, context) => {
      if (context?.previous) queryClient.setQueryData(ADMIN_INBOX_QUERY_KEY, context.previous);
      notifyFailed(error, () => mutation.mutate(vars));
    },
    onSuccess: (_data, vars) => {
      if (vars.action === "reopen") {
        notifySaved("Elemento reabierto.");
      } else {
        notifySaved(vars.action === "done" ? "Marcado como hecho." : "Pospuesto.", () => mutation.mutate({ key: vars.key, action: "reopen" }));
      }
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: ADMIN_INBOX_QUERY_KEY });
    },
  });
  return mutation;
}

export type OperationsQuoteInput = {
  customerName: string;
  customerPhone?: string;
  customerEmail?: string;
  projectType: string;
  notes?: string;
};

export function useCreateOperationsQuote() {
  const invalidate = useInvalidateOperations();
  return useMutation({
    networkMode: "always",
    mutationFn: (data: OperationsQuoteInput) =>
      createAdminOperationsQuote(data) as Promise<{ id?: number; quote?: { id: number } }>,
    onSuccess: invalidate,
  });
}

export function useScheduleOperationsAppointment() {
  const invalidate = useInvalidateOperations();
  return useMutation({
    networkMode: "always",
    mutationFn: (data: { quoteId: number; date: string; startTime: string }) =>
      createAdminOperationsAppointment(data),
    onSuccess: invalidate,
  });
}

export function tomorrowMorningIso() {
  const date = new Date();
  date.setDate(date.getDate() + 1);
  date.setHours(9, 0, 0, 0);
  return date.toISOString();
}

export function normalizePhone(value: string | null | undefined) {
  return (value ?? "").replace(/\D/g, "").slice(-10);
}

export function normalizeEmail(value: string | null | undefined) {
  return (value ?? "").trim().toLowerCase();
}

/* ── Shared record drawer deep links ───────────────────────────────────── */

export type RecordKind = "quote" | "call" | "appointment" | "project";

export const RECORD_PARAMS: Record<RecordKind, string> = {
  quote: "quoteId",
  call: "callId",
  appointment: "appointmentId",
  project: "projectId",
};

export function readOpenRecord(search: string): { kind: RecordKind; id: number } | null {
  const params = new URLSearchParams(search);
  for (const kind of Object.keys(RECORD_PARAMS) as RecordKind[]) {
    const id = Number(params.get(RECORD_PARAMS[kind]));
    if (Number.isSafeInteger(id) && id > 0) return { kind, id };
  }
  return null;
}

export function useRecordDrawer() {
  const [path, setLocation] = useLocation();
  const search = useSearch();
  const buildSearch = useCallback((next: { kind: RecordKind; id: number } | null) => {
    const params = new URLSearchParams(search);
    for (const param of Object.values(RECORD_PARAMS)) params.delete(param);
    if (next) params.set(RECORD_PARAMS[next.kind], String(next.id));
    const query = params.toString();
    return `${path}${query ? `?${query}` : ""}`;
  }, [path, search]);
  const open = useCallback((kind: RecordKind, id: number) => setLocation(buildSearch({ kind, id })), [buildSearch, setLocation]);
  const close = useCallback(() => setLocation(buildSearch(null)), [buildSearch, setLocation]);
  return { current: readOpenRecord(search), open, close };
}

export function inboxKindToRecord(kind: InboxKind): RecordKind {
  return kind;
}

export function downloadCsv(filename: string, rows: Array<Record<string, string | number | null | undefined>>) {
  if (!rows.length) return;
  const headers = Object.keys(rows[0]);
  const escape = (value: string | number | null | undefined) => `"${String(value ?? "").replace(/"/g, '""')}"`;
  const csv = [headers.map(escape).join(","), ...rows.map((row) => headers.map((header) => escape(row[header])).join(","))].join("\n");
  const blob = new Blob([`\uFEFF${csv}`], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

export const OPEN_NEW_QUOTE_EVENT = "admin:open-new-quote";

export function openNewQuoteFromDraft(draft: QuoteDraftRecord) {
  window.dispatchEvent(new CustomEvent<QuoteDraftRecord>(OPEN_NEW_QUOTE_EVENT, { detail: draft }));
}
export const OPEN_ASSISTANT_EVENT = "admin:open-assistant";

export function formatShortDate(value: string | null | undefined) {
  if (!value) return "Sin fecha";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Sin fecha";
  return date.toLocaleString("es-US", { dateStyle: "medium", timeStyle: "short" });
}

/**
 * Convert a record href (search, notifications, customer timeline) into the
 * current screen plus a drawer param, so records open in the shared drawer.
 */
export function toDrawerLocation(href: string, currentPath: string): string {
  try {
    const url = new URL(href, "http://local");
    const params = url.searchParams;
    let match: { kind: RecordKind; id: number } | null = readOpenRecord(url.search);
    if (!match) {
      const legacy = Number(params.get("focusQuoteId") ?? params.get("quote") ?? NaN);
      if (url.pathname.startsWith("/admin/quotes") && Number.isSafeInteger(legacy) && legacy > 0) match = { kind: "quote", id: legacy };
      const path = url.pathname.match(/^\/admin\/(quotes|projects)\/(\d+)$/);
      if (path) match = { kind: path[1] === "quotes" ? "quote" : "project", id: Number(path[2]) };
    }
    if (!match) return href;
    const base = currentPath.startsWith("/admin") ? currentPath.split("?")[0] : "/admin";
    return `${base}?${RECORD_PARAMS[match.kind]}=${match.id}`;
  } catch {
    return href;
  }
}
