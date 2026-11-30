import { useEffect, useMemo, useState, useRef, useCallback, type ChangeEvent } from "react";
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
  Printer,
  FilePlus,
  ArrowLeft,
  Table2,
  Filter,
  Maximize2,
  Minimize2,
  X,
  ArrowRightLeft,
  CloudCog
} from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { QuoteFinishDisplay } from "@/components/admin/QuoteFinishDisplay";
import {
  useListProjectDossiers,
  useGetProjectDossier,
  useCreateManualProjectDossier,
  useUpdateProjectDossier,
  useCreateProjectDossierCall,
  getListProjectDossiersQueryKey,
  getGetProjectDossierQueryKey,
  type ProjectDossier,
  type ProjectDossierDetail,
  type ProjectCall,
  type Quote
} from "@workspace/api-client-react";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

const STATUS_OPTIONS = [
  ["new", "Nuevo / Cotización"],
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
const TABLE_STATUSES = new Set([
  "pending",
  "new",
  "contacting",
  "site_visit",
  "estimating",
  "approved",
  "design",
  "fabrication",
  "welding",
  "production",
  "installation",
  "install",
  "blocked",
  "on_hold",
  "complete",
]);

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

type TableDraft = {
  receivedDate: string;
  workOrder: string;
  finalDate: string;
  planNumber: string;
  welder: string;
  price: string;
  quantity: string;
  total: string;
  status: string;
  measurementStatus: string;
  priority: string;
  productionOwner: string;
  material: string;
  finish: string;
  plannedInstallDate: string;
  completionPercent: string;
  blocker: string;
  productionNotes: string;
};

type DossierFormValues = {
  notes: string;
  status: string;
  nextFollowUpAt: string;
  constructionForm: Omit<TableDraft, "status">;
};

type ProductionLine = {
  id: number;
  sourceRowNumber: number;
  workOrder: string | null;
  startedDate: string | null;
  finalDate: string | null;
  customerName: string | null;
  planNumber: string | null;
  itemName: string | null;
  welder: string | null;
  price: number | null;
  quantity: number | null;
  total: number | null;
  process: string | null;
  nom: string | null;
  updatedAt: string;
};

type ProductionBoardRow = {
  dossier: ProjectDossier;
  productionLine: ProductionLine | null;
};

type ProductionLineDraft = {
  nom: string;
  startedDate: string;
  workOrder: string;
  finalDate: string;
  customerName: string;
  planNumber: string;
  itemName: string;
  welder: string;
  price: string;
  quantity: string;
  total: string;
  process: string;
};

type SheetSyncSummary = {
  spreadsheetId: string;
  spreadsheetUrl: string;
  spreadsheetTitle: string | null;
  selectedSheet: string;
  availableSheets: Array<{ title: string; rowCount: number; columnCount: number }>;
  sourceRows: number;
  skippedRows: number;
  groups: number;
  created: number;
  updated: number;
  linesUpserted: number;
  warnings: string[];
  dryRun: boolean;
};

function tableDraftFromItem(item: ProjectDossier): TableDraft {
  return {
    receivedDate: formatDateInput(item.receivedDate),
    workOrder: item.workOrder ?? "",
    finalDate: formatDateInput(item.finalDate),
    planNumber: item.planNumber ?? "",
    welder: item.welder ?? "",
    price: item.price === null || item.price === undefined ? "" : String(item.price),
    quantity: item.quantity === null || item.quantity === undefined ? "" : String(item.quantity),
    total: item.total === null || item.total === undefined ? "" : String(item.total),
    status: item.status,
    measurementStatus: item.measurementStatus ?? "pending",
    priority: item.priority ?? "normal",
    productionOwner: item.productionOwner ?? "",
    material: item.material ?? item.quote?.material ?? "",
    finish: item.finish ?? item.quote?.finish ?? "",
    plannedInstallDate: formatDateInput(item.plannedInstallDate),
    completionPercent: String(item.completionPercent ?? 0),
    blocker: item.blocker ?? "",
    productionNotes: item.productionNotes ?? "",
  };
}

function dossierFormValuesFromItem(item: ProjectDossier): DossierFormValues {
  const { status, ...constructionForm } = tableDraftFromItem(item);
  return {
    notes: item.internalNotes ?? "",
    status,
    nextFollowUpAt: formatDateTimeLocal(item.nextFollowUpAt),
    constructionForm,
  };
}

function sameDossierFormValues(left: DossierFormValues, right: DossierFormValues) {
  return JSON.stringify(left) === JSON.stringify(right);
}

function productionLineDraftFromItem(line: ProductionLine): ProductionLineDraft {
  return {
    nom: line.nom ?? "",
    startedDate: formatDateInput(line.startedDate),
    workOrder: line.workOrder ?? "",
    finalDate: formatDateInput(line.finalDate),
    customerName: line.customerName ?? "",
    planNumber: line.planNumber ?? "",
    itemName: line.itemName ?? "",
    welder: line.welder ?? "",
    price: line.price === null || line.price === undefined ? "" : String(line.price),
    quantity: line.quantity === null || line.quantity === undefined ? "" : String(line.quantity),
    total: line.total === null || line.total === undefined ? "" : String(line.total),
    process: line.process ?? "",
  };
}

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
    const error = new Error((payload as { error?: string } | null)?.error ?? "No se pudo completar la operación.") as Error & { status: number };
    error.status = response.status;
    throw error;
  }
  return payload as T;
}

function requestErrorMessage(error: unknown, fallback: string) {
  if (error && typeof error === "object" && "data" in error) {
    const data = (error as { data?: { error?: unknown } | null }).data;
    if (typeof data?.error === "string" && data.error) return data.error;
  }
  return error instanceof Error && error.message ? error.message : fallback;
}

function isConflictError(error: unknown) {
  return Boolean(error && typeof error === "object" && "status" in error && (error as { status?: number }).status === 409);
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

function formatDateInput(value: string | null | undefined) {
  if (!value) return "";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "" : date.toISOString().slice(0, 10);
}

function sheetDate(value: string | null | undefined) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-US", {
    month: "2-digit",
    day: "2-digit",
    year: "numeric",
  }).format(date);
}

function sheetMoney(value: number | null | undefined) {
  if (value === null || value === undefined || !Number.isFinite(Number(value))) return "—";
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 2,
  }).format(Number(value));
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
const tableInputClass = "h-8 min-w-[86px] border border-[#b7c4bc] bg-white px-1.5 text-[10px] text-[#26332e] outline-none focus:border-[#386951]";

export default function AdminProjects() {
  const queryClient = useQueryClient();
  const [selectedId, setSelectedId] = useState<number | null>(() => {
    const value = new URLSearchParams(window.location.search).get("projectId");
    const id = value ? Number(value) : NaN;
    return Number.isInteger(id) && id > 0 ? id : null;
  });

  const [viewMode, setViewMode] = useState<"list" | "create_manual">("list");
  const [productionTableOpen, setProductionTableOpen] = useState(false);
  const [sheetSyncOpen, setSheetSyncOpen] = useState(false);
  const [sheetSyncUrl, setSheetSyncUrl] = useState("https://docs.google.com/spreadsheets/d/1jsv6Rk8WF_q0vWsZ7WoKFJOA13u0dMU8cQqWQRVhZNc/edit");
  const [sheetSyncSheet, setSheetSyncSheet] = useState("CONTROL DE PRODUCCION");
  const [sheetSyncSummary, setSheetSyncSummary] = useState<SheetSyncSummary | null>(null);
  const [sheetSyncLoading, setSheetSyncLoading] = useState(false);
  const tableScrollRef = useRef<HTMLDivElement | null>(null);
  const [statusFilter, setStatusFilter] = useState("");
  const [search, setSearch] = useState("");
  const [tab, setTab] = useState<"summary" | "calls" | "files" | "activity">(() => {
    const requested = new URLSearchParams(window.location.search).get("tab");
    return requested === "calls" || requested === "files" || requested === "activity"
      ? requested
      : "summary";
  });

  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [notes, setNotes] = useState("");
  const [status, setStatus] = useState("new");
  const [nextFollowUpAt, setNextFollowUpAt] = useState("");

  const [callOutcome, setCallOutcome] = useState("answered");
  const [callSummary, setCallSummary] = useState("");
  const [callNextAction, setCallNextAction] = useState("");
  const [callNextContactAt, setCallNextContactAt] = useState("");

  const [fileCategory, setFileCategory] = useState("document");
  const [uploading, setUploading] = useState(false);

  // Manual Project State
  const [manualName, setManualName] = useState("");
  const [manualPhone, setManualPhone] = useState("");
  const [manualEmail, setManualEmail] = useState("");
  const [manualCity, setManualCity] = useState("");
  const [manualTitle, setManualTitle] = useState("");
  const [manualDesc, setManualDesc] = useState("");
  const [manualStatus, setManualStatus] = useState("new");
  const [manualFollowUp, setManualFollowUp] = useState("");
  const [manualNotes, setManualNotes] = useState("");
  const [tableDrafts, setTableDrafts] = useState<Record<number, TableDraft>>({});
  const [tableDraftBaseUpdatedAts, setTableDraftBaseUpdatedAts] = useState<Record<number, string>>({});
  const [tableSavingId, setTableSavingId] = useState<number | null>(null);
  const [productionBoardRows, setProductionBoardRows] = useState<ProductionBoardRow[]>([]);
  const [productionBoardLoading, setProductionBoardLoading] = useState(false);
  const [productionLineDrafts, setProductionLineDrafts] = useState<Record<number, ProductionLineDraft>>({});
  const [productionLineDraftBaseUpdatedAts, setProductionLineDraftBaseUpdatedAts] = useState<Record<number, string>>({});
  const [productionLineSavingId, setProductionLineSavingId] = useState<number | null>(null);
  const [dossierBaseUpdatedAt, setDossierBaseUpdatedAt] = useState<string | null>(null);
  const [dossierRemoteChange, setDossierRemoteChange] = useState(false);
  const [realtimeConnected, setRealtimeConnected] = useState(false);
  const dossierDraftBaselineRef = useRef<{ id: number; updatedAt: string; values: DossierFormValues } | null>(null);
  const [productionTableSearch, setProductionTableSearch] = useState("");
  const [productionTableStatus, setProductionTableStatus] = useState("");
  const [productionTableCity, setProductionTableCity] = useState("");
  const [productionTableWelder, setProductionTableWelder] = useState("");
  const [productionTableStartDate, setProductionTableStartDate] = useState("");
  const [productionTableEndDate, setProductionTableEndDate] = useState("");
  const [productionTableOnlyBlocked, setProductionTableOnlyBlocked] = useState(false);
  const [productionTableOnlyMissingFinal, setProductionTableOnlyMissingFinal] = useState(false);
  const [constructionForm, setConstructionForm] = useState({
    receivedDate: "",
    workOrder: "",
    finalDate: "",
    planNumber: "",
    welder: "",
    price: "",
    quantity: "",
    total: "",
    measurementStatus: "pending",
    priority: "normal",
    productionOwner: "",
    material: "",
    finish: "",
    plannedInstallDate: "",
    completionPercent: "0",
    blocker: "",
    productionNotes: "",
  });

  const {
    data: listData,
    isLoading: listLoading,
    error: listRequestError,
    refetch: refetchList,
  } = useListProjectDossiers();
  const items = listData?.items || [];

  useEffect(() => {
    requestJson<{ items: Array<{ spreadsheetUrl: string; sheetName: string }> }>("/project-dossiers/google-sheet-sync")
      .then((response) => {
        const latest = response.items?.[response.items.length - 1];
        if (latest) {
          setSheetSyncUrl(latest.spreadsheetUrl);
          setSheetSyncSheet(latest.sheetName);
        }
      })
      .catch(() => undefined);
  }, []);

  const { data: detail, isLoading: detailLoading, refetch: refetchDetail } = useGetProjectDossier(selectedId!, {
    query: {
      enabled: !!selectedId && viewMode === "list",
      queryKey: getGetProjectDossierQueryKey(selectedId!)
    }
  });

  const applyDossierForm = useCallback((values: DossierFormValues) => {
    setNotes(values.notes);
    setStatus(values.status);
    setNextFollowUpAt(values.nextFollowUpAt);
    setConstructionForm(values.constructionForm);
  }, []);

  useEffect(() => {
    if (!detail) return;
    const incoming = dossierFormValuesFromItem(detail);
    const baseline = dossierDraftBaselineRef.current;
    if (!baseline || baseline.id !== detail.id) {
      dossierDraftBaselineRef.current = { id: detail.id, updatedAt: detail.updatedAt, values: incoming };
      setDossierBaseUpdatedAt(detail.updatedAt);
      setDossierRemoteChange(false);
      applyDossierForm(incoming);
      return;
    }
    if (baseline.updatedAt === detail.updatedAt) return;

    const current: DossierFormValues = { notes, status, nextFollowUpAt, constructionForm };
    if (!sameDossierFormValues(current, baseline.values)) {
      setDossierRemoteChange(true);
      return;
    }

    dossierDraftBaselineRef.current = { id: detail.id, updatedAt: detail.updatedAt, values: incoming };
    setDossierBaseUpdatedAt(detail.updatedAt);
    setDossierRemoteChange(false);
    applyDossierForm(incoming);
  }, [detail, notes, status, nextFollowUpAt, constructionForm, applyDossierForm]);

  const updateDossier = useUpdateProjectDossier();
  const createCall = useCreateProjectDossierCall();
  const createManual = useCreateManualProjectDossier();

  const filteredItems = useMemo(() => {
    const normalized = search.trim().toLowerCase();
    return items.filter((item) => {
      if (statusFilter && item.status !== statusFilter) return false;
      if (!normalized) return true;
      const cName = item.customerName || item.quote?.customerName || "";
      const pTitle = item.projectTitle || item.quote?.projectType || "";
      const cCity = item.city || item.quote?.city || "";
      return [item.projectNumber, cName, pTitle, cCity]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(normalized));
    });
  }, [items, search, statusFilter]);

  const productionItems = useMemo(
    () => items.filter((item) => TABLE_STATUSES.has(item.status)),
    [items],
  );

  const loadProductionBoard = useCallback(async () => {
    setProductionBoardLoading(true);
    try {
      const response = await requestJson<{ items: ProductionBoardRow[] }>("/project-dossiers/production-board");
      setProductionBoardRows(Array.isArray(response.items) ? response.items : []);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "No se pudieron cargar las líneas de producción.");
    } finally {
      setProductionBoardLoading(false);
    }
  }, []);

  const productionLines = useMemo(
    () => productionBoardRows.filter((row) => row.productionLine).map((row) => ({ ...row, productionLine: row.productionLine as ProductionLine })),
    [productionBoardRows],
  );

  const productionTableCities = useMemo(
    () => Array.from(new Set(productionItems.map((item) => item.city || item.quote?.city).filter(Boolean).map(String))).sort((a, b) => a.localeCompare(b)),
    [productionItems],
  );

  const productionTableWelders = useMemo(
    () => Array.from(new Set(productionItems.map((item) => item.welder).filter(Boolean).map(String))).sort((a, b) => a.localeCompare(b)),
    [productionItems],
  );

  const filteredProductionItems = useMemo(() => {
    const normalized = productionTableSearch.trim().toLowerCase();
    return productionItems.filter((item) => {
      const customer = item.customerName || item.quote?.customerName || "";
      const city = item.city || item.quote?.city || "";
      const haystack = [
        item.projectNumber,
        item.workOrder,
        customer,
        item.customerPhone,
        city,
        item.planNumber,
        item.projectTitle || item.quote?.projectType,
        item.welder,
        item.productionOwner,
        item.material,
        item.finish,
        item.status,
      ].filter(Boolean).join(" ").toLowerCase();
      const receivedDate = formatDateInput(item.receivedDate);
      const hasBlocker = Boolean(item.blocker?.trim());
      return (
        (!normalized || haystack.includes(normalized)) &&
        (!productionTableStatus || item.status === productionTableStatus) &&
        (!productionTableCity || city === productionTableCity) &&
        (!productionTableWelder || item.welder === productionTableWelder) &&
        (!productionTableStartDate || (receivedDate && receivedDate >= productionTableStartDate)) &&
        (!productionTableEndDate || (receivedDate && receivedDate <= productionTableEndDate)) &&
        (!productionTableOnlyBlocked || hasBlocker) &&
        (!productionTableOnlyMissingFinal || !item.finalDate)
      );
    });
  }, [
    productionItems,
    productionTableSearch,
    productionTableStatus,
    productionTableCity,
    productionTableWelder,
    productionTableStartDate,
    productionTableEndDate,
    productionTableOnlyBlocked,
    productionTableOnlyMissingFinal,
  ]);

  const filteredProductionLines = useMemo(() => {
    const allowed = new Set(filteredProductionItems.map((item) => item.id));
    return productionLines.filter((row) => allowed.has(row.dossier.id));
  }, [filteredProductionItems, productionLines]);

  useEffect(() => {
    if (!productionTableOpen) return;
    void loadProductionBoard();
  }, [loadProductionBoard, productionTableOpen]);

  useEffect(() => {
    if (!productionTableOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    if (tableScrollRef.current) tableScrollRef.current.scrollLeft = 0;
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [productionTableOpen]);

  const tableDraftConflictIds = Object.entries(tableDraftBaseUpdatedAts).filter(([rawId, baseUpdatedAt]) => {
    const item = items.find((candidate) => candidate.id === Number(rawId));
    return Boolean(item && item.updatedAt !== baseUpdatedAt);
  }).map(([rawId]) => Number(rawId));
  const productionLineDraftConflictIds = Object.entries(productionLineDraftBaseUpdatedAts).filter(([rawId, baseUpdatedAt]) => {
    const row = productionBoardRows.find((candidate) => candidate.productionLine?.id === Number(rawId));
    return Boolean(row && row.dossier.updatedAt !== baseUpdatedAt);
  }).map(([rawId]) => Number(rawId));
  const hasTableDraftConflict = tableDraftConflictIds.length > 0;
  const hasProductionLineDraftConflict = productionLineDraftConflictIds.length > 0;
  const hasUnsavedConflict = dossierRemoteChange || hasTableDraftConflict || hasProductionLineDraftConflict;

  useEffect(() => {
    const refreshOpenData = () => {
      void refetchList();
      if (selectedId) {
        void queryClient.invalidateQueries({ queryKey: getGetProjectDossierQueryKey(selectedId) });
      }
      if (productionTableOpen) void loadProductionBoard();
    };
    const handleDossierChange = () => refreshOpenData();
    const handleStreamStatus = (event: Event) => {
      const connected = Boolean((event as CustomEvent<{ connected?: boolean }>).detail?.connected);
      setRealtimeConnected(connected);
      if (connected) refreshOpenData();
    };

    window.addEventListener("admin:project-dossier-change", handleDossierChange);
    window.addEventListener("admin:project-dossier-stream", handleStreamStatus);
    const alreadyConnected = document.documentElement.dataset.projectDossierStreamConnected === "true";
    setRealtimeConnected(alreadyConnected);
    if (alreadyConnected) refreshOpenData();
    return () => {
      window.removeEventListener("admin:project-dossier-change", handleDossierChange);
      window.removeEventListener("admin:project-dossier-stream", handleStreamStatus);
    };
  }, [loadProductionBoard, productionTableOpen, queryClient, refetchList, selectedId]);

  const updateConstructionField = (key: keyof typeof constructionForm, value: string) => {
    setConstructionForm((current) => ({ ...current, [key]: value }));
  };

  const updateTableDraft = (id: number, key: keyof TableDraft, value: string) => {
    const item = items.find((candidate) => candidate.id === id);
    if (item) {
      setTableDraftBaseUpdatedAts((current) => current[id] ? current : { ...current, [id]: item.updatedAt });
    }
    setTableDrafts((current) => ({
      ...current,
      [id]: { ...(current[id] ?? (item ? tableDraftFromItem(item) : {} as TableDraft)), [key]: value },
    }));
  };

  const updateProductionLineDraft = (id: number, key: keyof ProductionLineDraft, value: string) => {
    const row = productionBoardRows.find((candidate) => candidate.productionLine?.id === id);
    if (row) {
      setProductionLineDraftBaseUpdatedAts((current) => current[id] ? current : { ...current, [id]: row.dossier.updatedAt });
    }
    setProductionLineDrafts((current) => ({
      ...current,
      [id]: {
        ...(current[id] ?? (row?.productionLine ? productionLineDraftFromItem(row.productionLine) : {} as ProductionLineDraft)),
        [key]: value,
      },
    }));
  };

  const saveProductionLine = async (row: ProductionBoardRow & { productionLine: ProductionLine }) => {
    const line = row.productionLine;
    const draft = productionLineDrafts[line.id] ?? productionLineDraftFromItem(line);
    setProductionLineSavingId(line.id);
    setError("");
    setNotice("");
    try {
      const updated = await requestJson<{ dossier: ProjectDossier; productionLine: ProductionLine }>(`/project-dossiers/production-lines/${line.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          nom: draft.nom.trim() || null,
          startedDate: draft.startedDate ? `${draft.startedDate}T00:00:00.000Z` : null,
          workOrder: draft.workOrder.trim() || null,
          finalDate: draft.finalDate ? `${draft.finalDate}T00:00:00.000Z` : null,
          customerName: draft.customerName.trim() || null,
          planNumber: draft.planNumber.trim() || null,
          itemName: draft.itemName.trim() || null,
          welder: draft.welder.trim() || null,
          price: draft.price === "" ? null : Number(draft.price),
          quantity: draft.quantity === "" ? null : Number(draft.quantity),
          total: draft.total === "" ? null : Number(draft.total),
          process: draft.process.trim() || null,
          updatedAt: productionLineDraftBaseUpdatedAts[line.id] ?? row.dossier.updatedAt,
        }),
      });
      setProductionLineDrafts((current) => {
        const next = { ...current };
        delete next[line.id];
        return next;
      });
      setProductionLineDraftBaseUpdatedAts((current) => {
        const next = { ...current };
        delete next[line.id];
        return next;
      });
      setNotice(`Línea ${line.sourceRowNumber} actualizada. La exportación a Google Sheets solo se realiza para instalaciones completadas y omite datos del cliente.`);
      queryClient.setQueryData(getGetProjectDossierQueryKey(row.dossier.id), updated.dossier);
      queryClient.invalidateQueries({ queryKey: getListProjectDossiersQueryKey() });
      await loadProductionBoard();
    } catch (caught: any) {
      setError(requestErrorMessage(caught, "No se pudo guardar la línea de producción."));
      if (isConflictError(caught)) void loadProductionBoard();
    } finally {
      setProductionLineSavingId(null);
    }
  };

  const saveTableRow = (item: ProjectDossier) => {
    const draft = tableDrafts[item.id] ?? tableDraftFromItem(item);
    setTableSavingId(item.id);
    setError("");
    setNotice("");
    updateDossier.mutate({
      id: item.id,
      data: {
        status: draft.status as any,
        receivedDate: draft.receivedDate ? `${draft.receivedDate}T00:00:00.000Z` : null,
        workOrder: draft.workOrder.trim() || null,
        finalDate: draft.finalDate ? `${draft.finalDate}T00:00:00.000Z` : null,
        planNumber: draft.planNumber.trim() || null,
        welder: draft.welder.trim() || null,
        price: draft.price === "" ? null : Number(draft.price),
        quantity: draft.quantity === "" ? null : Number(draft.quantity),
        total: draft.total === "" ? null : Number(draft.total),
        measurementStatus: draft.measurementStatus.trim() || "pending",
        priority: draft.priority.trim() || "normal",
        productionOwner: draft.productionOwner.trim() || null,
        material: draft.material.trim() || null,
        finish: draft.finish.trim() || null,
        plannedInstallDate: draft.plannedInstallDate ? `${draft.plannedInstallDate}T00:00:00.000Z` : null,
        completionPercent: draft.completionPercent === "" ? 0 : Number(draft.completionPercent),
        blocker: draft.blocker.trim() || null,
        productionNotes: draft.productionNotes.trim() || null,
        updatedAt: tableDraftBaseUpdatedAts[item.id] ?? item.updatedAt,
      },
    }, {
      onSuccess: (updated) => {
        setTableDrafts((current) => {
          const next = { ...current };
          delete next[item.id];
          return next;
        });
        setTableDraftBaseUpdatedAts((current) => {
          const next = { ...current };
          delete next[item.id];
          return next;
        });
        queryClient.setQueryData(getGetProjectDossierQueryKey(item.id), updated);
        queryClient.invalidateQueries({ queryKey: getListProjectDossiersQueryKey() });
        const updatedValues = dossierFormValuesFromItem(updated);
        if (selectedId === item.id) {
          dossierDraftBaselineRef.current = { id: item.id, updatedAt: updated.updatedAt, values: updatedValues };
          setDossierBaseUpdatedAt(updated.updatedAt);
          setDossierRemoteChange(false);
          setStatus(updated.status);
          setConstructionForm(updatedValues.constructionForm);
        }
        setNotice(`Datos de construcción guardados para ${item.projectNumber}.`);
      },
      onError: (caught: any) => {
        setError(requestErrorMessage(caught, "No se pudieron guardar los datos de esta fila."));
        if (isConflictError(caught)) {
          void refetchList();
          if (selectedId === item.id) {
            void queryClient.invalidateQueries({ queryKey: getGetProjectDossierQueryKey(item.id) });
          }
        }
      },
      onSettled: () => setTableSavingId(null),
    });
  };

  const discardAndReloadDossier = async () => {
    if (!detail || !window.confirm("Descartar el borrador de este expediente y cargar la versión actualizada?")) return;
    setError("");
    try {
      const result = await refetchDetail();
      if (!result.data) {
        setError("No se pudo cargar la versión actualizada.");
        return;
      }
      const values = dossierFormValuesFromItem(result.data);
      dossierDraftBaselineRef.current = {
        id: result.data.id,
        updatedAt: result.data.updatedAt,
        values,
      };
      setDossierBaseUpdatedAt(result.data.updatedAt);
      setDossierRemoteChange(false);
      applyDossierForm(values);
    } catch (caught) {
      setError(requestErrorMessage(caught, "No se pudo cargar la versión actualizada."));
    }
  };

  const discardConflictingTableDrafts = () => {
    if (!tableDraftConflictIds.length || !window.confirm("Descartar los borradores de las filas que cambiaron en otra sesión?")) return;
    setTableDrafts((current) => {
      const next = { ...current };
      tableDraftConflictIds.forEach((id) => delete next[id]);
      return next;
    });
    setTableDraftBaseUpdatedAts((current) => {
      const next = { ...current };
      tableDraftConflictIds.forEach((id) => delete next[id]);
      return next;
    });
  };

  const discardConflictingProductionLineDrafts = () => {
    if (!productionLineDraftConflictIds.length || !window.confirm("Descartar los borradores de líneas que cambiaron en otra sesión?")) return;
    setProductionLineDrafts((current) => {
      const next = { ...current };
      productionLineDraftConflictIds.forEach((id) => delete next[id]);
      return next;
    });
    setProductionLineDraftBaseUpdatedAts((current) => {
      const next = { ...current };
      productionLineDraftConflictIds.forEach((id) => delete next[id]);
      return next;
    });
  };

  const saveDossier = () => {
    if (!detail) return;
    setError("");
    setNotice("");
    updateDossier.mutate({
      id: detail.id,
      data: {
        status: status as any,
        internalNotes: notes.trim() || null,
        nextFollowUpAt: parseDateTimeLocal(nextFollowUpAt),
        receivedDate: constructionForm.receivedDate ? `${constructionForm.receivedDate}T00:00:00.000Z` : null,
        workOrder: constructionForm.workOrder.trim() || null,
        finalDate: constructionForm.finalDate ? `${constructionForm.finalDate}T00:00:00.000Z` : null,
        planNumber: constructionForm.planNumber.trim() || null,
        welder: constructionForm.welder.trim() || null,
        price: constructionForm.price === "" ? null : Number(constructionForm.price),
        quantity: constructionForm.quantity === "" ? null : Number(constructionForm.quantity),
        total: constructionForm.total === "" ? null : Number(constructionForm.total),
        measurementStatus: constructionForm.measurementStatus.trim() || "pending",
        priority: constructionForm.priority.trim() || "normal",
        productionOwner: constructionForm.productionOwner.trim() || null,
        material: constructionForm.material.trim() || null,
        finish: constructionForm.finish.trim() || null,
        plannedInstallDate: constructionForm.plannedInstallDate ? `${constructionForm.plannedInstallDate}T00:00:00.000Z` : null,
        completionPercent: constructionForm.completionPercent === "" ? 0 : Number(constructionForm.completionPercent),
        blocker: constructionForm.blocker.trim() || null,
        productionNotes: constructionForm.productionNotes.trim() || null,
        updatedAt: dossierBaseUpdatedAt ?? detail.updatedAt,
      }
    }, {
      onSuccess: (updated) => {
        const updatedValues = dossierFormValuesFromItem(updated);
        dossierDraftBaselineRef.current = { id: detail.id, updatedAt: updated.updatedAt, values: updatedValues };
        setDossierBaseUpdatedAt(updated.updatedAt);
        setDossierRemoteChange(false);
        queryClient.setQueryData(getGetProjectDossierQueryKey(detail.id), updated);
        queryClient.invalidateQueries({ queryKey: getListProjectDossiersQueryKey() });
        setNotice(`Guardado correctamente.`);
      },
      onError: (err: any) => {
        setError(requestErrorMessage(err, "No se pudo guardar el expediente."));
        if (isConflictError(err)) {
          setDossierRemoteChange(true);
          void queryClient.invalidateQueries({ queryKey: getGetProjectDossierQueryKey(detail.id) });
          void refetchList();
        }
      }
    });
  };

  const saveCall = () => {
    if (!detail) return;
    setError("");
    setNotice("");
    createCall.mutate({
      id: detail.id,
      data: {
        outcome: callOutcome as any,
        summary: callSummary.trim() || null,
        nextAction: callNextAction.trim() || null,
        nextContactAt: parseDateTimeLocal(callNextContactAt),
      }
    }, {
      onSuccess: () => {
        setCallSummary("");
        setCallNextAction("");
        setCallNextContactAt("");
        setNotice("La llamada quedó registrada en el expediente.");
        queryClient.invalidateQueries({ queryKey: getGetProjectDossierQueryKey(detail.id) });
      },
      onError: (err: any) => {
        setError(err.message || err.error || "No se pudo registrar la llamada.");
      }
    });
  };

  const handleCreateManual = (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualName || !manualPhone) {
      setError("El nombre y el teléfono son obligatorios para un registro manual.");
      return;
    }
    setError("");
    setNotice("");

    createManual.mutate({
      data: {
        source: "phone",
        customerName: manualName,
        customerPhone: manualPhone,
        customerEmail: manualEmail || null,
        city: manualCity || null,
        projectTitle: manualTitle || null,
        projectDescription: manualDesc || null,
        status: manualStatus as any,
        nextFollowUpAt: parseDateTimeLocal(manualFollowUp),
        internalNotes: manualNotes || null,
      }
    }, {
      onSuccess: (res) => {
        queryClient.invalidateQueries({ queryKey: getListProjectDossiersQueryKey() });
        setSelectedId(res.id);
        setViewMode("list");
        setTab("summary");
        setNotice("Expediente telefónico creado con éxito.");

        setManualName("");
        setManualPhone("");
        setManualEmail("");
        setManualCity("");
        setManualTitle("");
        setManualDesc("");
        setManualStatus("new");
        setManualFollowUp("");
        setManualNotes("");
      },
      onError: (err: any) => {
        setError(err.message || err.error || "Error al crear el proyecto manual.");
      }
    });
  };

  const uploadFiles = async (event: ChangeEvent<HTMLInputElement>) => {
    if (!detail || !event.target.files?.length) return;
    setUploading(true);
    setError("");
    setNotice("");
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
      queryClient.invalidateQueries({ queryKey: getGetProjectDossierQueryKey(detail.id) });
    } catch (caught: any) {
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
      queryClient.invalidateQueries({ queryKey: getGetProjectDossierQueryKey(detail.id) });
    } catch (caught: any) {
      setError(caught instanceof Error ? caught.message : "No se pudo archivar el archivo.");
    }
  };

  const previewSheetSync = async () => {
    setSheetSyncLoading(true);
    setError("");
    setNotice("");
    try {
      const summary = await requestJson<SheetSyncSummary>("/project-dossiers/google-sheet-sync/preview", {
        method: "POST",
        body: JSON.stringify({ spreadsheetUrl: sheetSyncUrl.trim(), sheetName: sheetSyncSheet.trim() }),
      });
      setSheetSyncSummary(summary);
      setNotice("Análisis completado. No se modificaron expedientes.");
    } catch (caught: any) {
      setError(caught instanceof Error ? caught.message : "No se pudo analizar la hoja.");
    } finally {
      setSheetSyncLoading(false);
    }
  };

  const applySheetSync = async () => {
    setSheetSyncLoading(true);
    setError("");
    setNotice("");
    try {
      const summary = await requestJson<SheetSyncSummary>("/project-dossiers/google-sheet-sync/sync", {
        method: "POST",
        body: JSON.stringify({ spreadsheetUrl: sheetSyncUrl.trim(), sheetName: sheetSyncSheet.trim() }),
      });
      setSheetSyncSummary(summary);
      setNotice(`Sincronización completada: ${summary.created} expedientes nuevos, ${summary.updated} actualizados y ${summary.linesUpserted} líneas conservadas.`);
      await refetchList();
    } catch (caught: any) {
      setError(caught instanceof Error ? caught.message : "No se pudo sincronizar la hoja.");
    } finally {
      setSheetSyncLoading(false);
    }
  };

  const files = detail?.files as unknown as ProjectFile[] | undefined;
  const activity = detail?.activity as unknown as Activity[] | undefined;

  return (
    <>
      <div className="space-y-6 print:hidden" data-testid="admin-projects-page">
        <header className="flex flex-col justify-between gap-4 border-b border-border pb-6 lg:flex-row lg:items-end">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-primary">Operación del estudio</p>
            <h1 className="mt-3 text-3xl font-semibold tracking-[-0.04em] text-foreground sm:text-4xl">Expedientes de proyectos</h1>
            <p className="mt-3 max-w-2xl text-sm leading-6 text-muted-foreground">
              Cuando una cotización entra en revisión o se aprueba, puedes abrir su expediente. El primer paso siempre es una llamada; después quedan registradas las decisiones, archivos y actividad por cuenta administrativa.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex h-10 items-center gap-2 border px-3 text-[9px] font-bold uppercase tracking-widest ${realtimeConnected ? "border-primary/30 bg-primary/5 text-primary" : "border-border text-muted-foreground"}`}
              aria-live="polite"
              data-testid="dossier-realtime-status"
            >
              <span className={`h-1.5 w-1.5 ${realtimeConnected ? "bg-primary" : "bg-muted-foreground"}`} />
              {realtimeConnected ? "En vivo" : "Reconectando"}
            </span>
            <button
              type="button"
              onClick={() => setSheetSyncOpen((open) => !open)}
              className={`inline-flex h-10 items-center justify-center gap-2 border px-4 text-[10px] font-bold uppercase tracking-widest transition-colors ${sheetSyncOpen ? "border-primary bg-primary/10 text-primary" : "border-border text-muted-foreground hover:border-primary hover:text-primary"}`}
              data-testid="button-open-sheet-sync"
              aria-expanded={sheetSyncOpen}
            >
              <CloudCog className="h-3.5 w-3.5" /> Google Sheets
              <ArrowRightLeft className="h-3 w-3 opacity-70" />
            </button>
            <button
              type="button"
              onClick={() => setProductionTableOpen((open) => !open)}
              className={`inline-flex h-10 items-center justify-center gap-2 border px-4 text-[10px] font-bold uppercase tracking-widest transition-colors ${productionTableOpen ? "border-primary bg-primary/10 text-primary" : "border-primary text-primary hover:bg-primary/5"}`}
              data-testid="button-open-production-table"
              aria-expanded={productionTableOpen}
            >
              <Table2 className="h-3.5 w-3.5" />
              {productionTableOpen ? "Ocultar tabla" : "Ver tabla de construcción"}
              <span className="font-mono text-[9px] opacity-70">({productionItems.length})</span>
            </button>
            <button type="button" onClick={() => { setNotice(""); refetchList(); }} className="inline-flex h-10 items-center justify-center gap-2 border border-border px-4 text-[10px] font-bold uppercase tracking-widest text-muted-foreground hover:border-primary hover:text-primary transition-colors">
              <RefreshCw className="h-3.5 w-3.5" /> Actualizar
            </button>
          </div>
        </header>

        {error && <div className="border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">{error}</div>}
        {notice && <div className="border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-300">{notice}</div>}
        {hasUnsavedConflict && (
          <div role="alert" className="border border-primary/30 bg-primary/5 px-4 py-3 text-sm text-foreground">
            <p>Un expediente cambió en otra sesión. Tus borradores siguen en pantalla; no se guardarán sobre una versión nueva.</p>
            <div className="mt-3 flex flex-wrap gap-2">
              {dossierRemoteChange && detail && (
                <button type="button" onClick={() => void discardAndReloadDossier()} className="h-9 border border-primary px-3 text-[9px] font-bold uppercase tracking-widest text-primary hover:bg-primary/10">
                  Descartar este borrador y recargar
                </button>
              )}
              {hasTableDraftConflict && (
                <button type="button" onClick={discardConflictingTableDrafts} className="h-9 border border-border px-3 text-[9px] font-bold uppercase tracking-widest text-muted-foreground hover:border-primary hover:text-primary">
                  Descartar filas en conflicto
                </button>
              )}
              {hasProductionLineDraftConflict && (
                <button type="button" onClick={discardConflictingProductionLineDrafts} className="h-9 border border-border px-3 text-[9px] font-bold uppercase tracking-widest text-muted-foreground hover:border-primary hover:text-primary">
                  Descartar líneas en conflicto
                </button>
              )}
            </div>
          </div>
        )}

        {sheetSyncOpen && (
          <section className="border border-primary/30 bg-card p-5" data-testid="google-sheet-sync-panel">
            <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-start">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-primary">Fuente de producción</p>
                 <h2 className="mt-2 text-xl font-semibold">Producción y exportación segura a Google Sheets</h2>
                <p className="mt-2 max-w-3xl text-sm leading-6 text-muted-foreground">
                   La importación agrupa por WO + cliente y conserva cada línea de fabricación. La escritura de regreso solo ocurre cuando el expediente tiene status completado y fecha final, y nunca incluye datos del cliente.
                </p>
              </div>
              <span className="inline-flex shrink-0 items-center gap-2 border border-primary/30 bg-primary/5 px-3 py-2 text-[9px] font-bold uppercase tracking-widest text-primary">
                 <ArrowRightLeft className="h-3.5 w-3.5" /> Lectura + exportación segura
              </span>
            </div>
            <div className="mt-5 grid gap-4 lg:grid-cols-[minmax(0,1fr)_260px_auto]">
              <label className="block">
                <span className="mb-2 block text-[9px] font-bold uppercase tracking-widest text-muted-foreground">Enlace de la hoja</span>
                <input value={sheetSyncUrl} onChange={(event) => setSheetSyncUrl(event.target.value)} className={fieldClass} placeholder="https://docs.google.com/spreadsheets/d/…" />
              </label>
              <label className="block">
                <span className="mb-2 block text-[9px] font-bold uppercase tracking-widest text-muted-foreground">Pestaña de proyectos</span>
                <input value={sheetSyncSheet} onChange={(event) => setSheetSyncSheet(event.target.value)} className={fieldClass} placeholder="CONTROL DE PRODUCCION" />
              </label>
              <div className="flex items-end gap-2">
                <button type="button" onClick={previewSheetSync} disabled={sheetSyncLoading || !sheetSyncUrl.trim()} className="inline-flex h-11 items-center justify-center gap-2 border border-primary px-4 text-[10px] font-bold uppercase tracking-widest text-primary hover:bg-primary/10 disabled:opacity-50">
                  {sheetSyncLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Search className="h-3.5 w-3.5" />} Analizar
                </button>
                <button type="button" onClick={applySheetSync} disabled={sheetSyncLoading || !sheetSyncSummary?.dryRun} className="inline-flex h-11 items-center justify-center gap-2 bg-primary px-4 text-[10px] font-bold uppercase tracking-widest text-primary-foreground hover:bg-primary/90 disabled:opacity-50">
                  {sheetSyncLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ArrowRightLeft className="h-3.5 w-3.5" />} Sincronizar
                </button>
              </div>
            </div>
            {sheetSyncSummary && (
              <div className="mt-5 grid gap-3 border-t border-border pt-5 sm:grid-cols-2 lg:grid-cols-4">
                <div><span className="block text-[9px] font-bold uppercase tracking-widest text-muted-foreground">Filas con datos</span><span className="mt-1 block text-lg font-semibold">{sheetSyncSummary.sourceRows}</span></div>
                <div><span className="block text-[9px] font-bold uppercase tracking-widest text-muted-foreground">Proyectos por WO + cliente</span><span className="mt-1 block text-lg font-semibold">{sheetSyncSummary.groups}</span></div>
                <div><span className="block text-[9px] font-bold uppercase tracking-widest text-muted-foreground">Pestañas encontradas</span><span className="mt-1 block text-lg font-semibold">{sheetSyncSummary.availableSheets.length}</span></div>
                <div><span className="block text-[9px] font-bold uppercase tracking-widest text-muted-foreground">Estado</span><span className="mt-1 block text-sm font-semibold text-primary">{sheetSyncSummary.dryRun ? "Análisis listo" : "Sincronizado"}</span></div>
                <div className="sm:col-span-2 lg:col-span-4 text-xs leading-5 text-muted-foreground">
                  {sheetSyncSummary.availableSheets.map((sheet) => `${sheet.title} (${sheet.rowCount}×${sheet.columnCount})`).join(" · ")}
                </div>
                {sheetSyncSummary.warnings.map((warning) => <p key={warning} className="sm:col-span-2 lg:col-span-4 border border-yellow-500/30 bg-yellow-500/10 px-3 py-2 text-xs text-yellow-200">{warning}</p>)}
              </div>
            )}
          </section>
        )}

        {productionTableOpen && (
          <section className={`${productionTableOpen ? "fixed inset-0 z-[70] m-0 flex h-[100dvh] w-screen max-w-none flex-col border-0 shadow-2xl" : ""} overflow-hidden border border-[#b8c4bc] bg-[#f6f8f7] shadow-sm`} data-testid="production-table">
            <div className="flex flex-col justify-between gap-3 border-b border-[#cbd4cf] bg-[#edf2ef] px-4 py-3 sm:flex-row sm:items-center">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#386951]">Operación de construcción</p>
                <h2 className="mt-1 text-lg font-semibold text-[#26332e]">Tabla de expedientes cotizados y en revisión</h2>
                <p className="mt-1 text-xs text-[#617069]">Aquí aparecen las fichas desde cotización hasta construcción. Todos los datos se guardan en el mismo expediente.</p>
              </div>
              <div className="flex items-center gap-3">
                <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.12em] text-[#617069]">
                   <Filter className="h-3 w-3" /> {productionItems.length} expedientes · {productionLines.length} líneas
                </span>
                <button type="button" onClick={() => setProductionTableOpen(false)} className="inline-flex h-8 items-center gap-1.5 border border-[#8da298] px-2.5 text-[9px] font-bold uppercase tracking-[0.1em] text-[#386951] hover:bg-white" data-testid="button-close-production-table">
                  {productionTableOpen ? <Minimize2 className="h-3 w-3" /> : <X className="h-3 w-3" />} Cerrar
                </button>
              </div>
            </div>
            <div className="border-b border-[#cbd4cf] bg-white px-4 py-3" data-testid="production-table-filters">
              <div className="grid gap-2 lg:grid-cols-[minmax(220px,1fr)_170px_170px_170px]">
                <label className="relative">
                  <span className="sr-only">Buscar en la tabla de producción</span>
                  <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#7c8982]" />
                  <input
                    value={productionTableSearch}
                    onChange={(event) => setProductionTableSearch(event.target.value)}
                    placeholder="Buscar cliente, WO, plano, ciudad..."
                    className={`${tableInputClass} h-9 w-full pl-8 text-[11px]`}
                    data-testid="input-production-table-search"
                  />
                </label>
                <select value={productionTableStatus} onChange={(event) => setProductionTableStatus(event.target.value)} className={`${tableInputClass} h-9 text-[11px]`} data-testid="select-production-table-status">
                  <option value="">Todos los estados</option>
                  {Array.from(new Set(productionItems.map((item) => item.status).filter(Boolean))).sort().map((value) => <option key={value} value={value}>{value}</option>)}
                </select>
                <select value={productionTableCity} onChange={(event) => setProductionTableCity(event.target.value)} className={`${tableInputClass} h-9 text-[11px]`} data-testid="select-production-table-city">
                  <option value="">Todas las ciudades</option>
                  {productionTableCities.map((city) => <option key={city} value={city}>{city}</option>)}
                </select>
                <select value={productionTableWelder} onChange={(event) => setProductionTableWelder(event.target.value)} className={`${tableInputClass} h-9 text-[11px]`} data-testid="select-production-table-welder">
                  <option value="">Todos los soldadores</option>
                  {productionTableWelders.map((welder) => <option key={welder} value={welder}>{welder}</option>)}
                </select>
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-2">
                <label className="inline-flex items-center gap-2 text-[10px] font-semibold text-[#386951]">
                  <span>Fecha IN desde</span>
                  <input type="date" value={productionTableStartDate} onChange={(event) => setProductionTableStartDate(event.target.value)} className={`${tableInputClass} h-8 min-w-[130px]`} data-testid="input-production-table-start-date" />
                </label>
                <label className="inline-flex items-center gap-2 text-[10px] font-semibold text-[#386951]">
                  <span>hasta</span>
                  <input type="date" value={productionTableEndDate} onChange={(event) => setProductionTableEndDate(event.target.value)} className={`${tableInputClass} h-8 min-w-[130px]`} data-testid="input-production-table-end-date" />
                </label>
                <label className="inline-flex h-8 items-center gap-2 border border-[#b7c4bc] px-2 text-[10px] font-semibold text-[#386951]">
                  <input type="checkbox" checked={productionTableOnlyBlocked} onChange={(event) => setProductionTableOnlyBlocked(event.target.checked)} />
                  Solo con bloqueo
                </label>
                <label className="inline-flex h-8 items-center gap-2 border border-[#b7c4bc] px-2 text-[10px] font-semibold text-[#386951]">
                  <input type="checkbox" checked={productionTableOnlyMissingFinal} onChange={(event) => setProductionTableOnlyMissingFinal(event.target.checked)} />
                  Sin fecha final
                </label>
                <span className="ml-auto text-[10px] font-bold uppercase tracking-[0.1em] text-[#617069]">
                  {filteredProductionItems.length} de {productionItems.length} expedientes · {filteredProductionLines.length} líneas
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setProductionTableSearch("");
                    setProductionTableStatus("");
                    setProductionTableCity("");
                    setProductionTableWelder("");
                    setProductionTableStartDate("");
                    setProductionTableEndDate("");
                    setProductionTableOnlyBlocked(false);
                    setProductionTableOnlyMissingFinal(false);
                  }}
                  className="inline-flex h-8 items-center border border-[#8da298] px-2.5 text-[9px] font-bold uppercase tracking-[0.1em] text-[#386951] hover:bg-[#edf2ef]"
                  data-testid="button-clear-production-table-filters"
                >
                  Limpiar filtros
                </button>
              </div>
            </div>
            {filteredProductionItems.length === 0 ? (
              <div className="px-5 py-12 text-center text-sm text-[#617069]">
                {productionItems.length === 0 ? "No hay expedientes cotizados o en revisión para mostrar en la tabla." : "No hay expedientes que coincidan con los filtros actuales."}
              </div>
            ) : (
              <div ref={tableScrollRef} className={productionTableOpen ? "min-h-0 flex-1 overflow-auto" : "overflow-x-auto"}>
                <table className="w-full min-w-[2320px] border-collapse text-left font-mono text-[10px]">
                  <thead>
                    <tr className="sticky top-0 z-10 border-b border-[#29493d] bg-[#4c705f] text-white">
                      {["#", "Fecha IN", "WO", "Fecha final", "Cliente", "Teléfono", "Ciudad", "No Plano", "Nombre", "Soldador", "Precio", "Cantidad", "Total", "Proceso", "Medir", "Prioridad", "Responsable", "Material", "Acabado", "Instalación", "Avance", "Bloqueo", "Notas", "Guardar"].map((heading) => (
                        <th key={heading} className="whitespace-nowrap border-r border-[#769486] px-2 py-2 text-[9px] font-bold uppercase tracking-[0.05em]">{heading}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {filteredProductionItems.map((item, index) => {
                      const draft = tableDrafts[item.id] ?? tableDraftFromItem(item);
                      return (
                        <tr key={item.id} className="border-b border-[#cbd4cf] bg-[#f7f9f8] text-[#26332e] hover:bg-[#e7efea]">
                          <td className="border-r border-[#cbd4cf] px-2 py-2 text-center text-[#7c8982]">{index + 1}</td>
                          <td className="border-r border-[#cbd4cf] px-2 py-2"><input type="date" value={draft.receivedDate} onChange={(event) => updateTableDraft(item.id, "receivedDate", event.target.value)} className={`${tableInputClass} min-w-[116px]`} /></td>
                          <td className="border-r border-[#cbd4cf] px-2 py-2"><input value={draft.workOrder} onChange={(event) => updateTableDraft(item.id, "workOrder", event.target.value)} className={`${tableInputClass} min-w-[72px]`} placeholder="106" /></td>
                          <td className="border-r border-[#cbd4cf] px-2 py-2"><input type="date" value={draft.finalDate} onChange={(event) => updateTableDraft(item.id, "finalDate", event.target.value)} className={`${tableInputClass} min-w-[116px]`} /></td>
                          <td className="max-w-[150px] border-r border-[#cbd4cf] px-2 py-2">
                            <button type="button" onClick={() => { setSelectedId(item.id); setViewMode("list"); setTab("summary"); }} className="block max-w-full truncate text-left font-semibold hover:text-[#386951]" data-testid={`button-table-project-${item.id}`}>
                              {item.customerName || item.quote?.customerName || "Sin nombre"}
                            </button>
                          </td>
                          <td className="whitespace-nowrap border-r border-[#cbd4cf] px-2 py-2">{item.customerPhone || "—"}</td>
                          <td className="whitespace-nowrap border-r border-[#cbd4cf] px-2 py-2">{item.city || item.quote?.city || "—"}</td>
                          <td className="border-r border-[#cbd4cf] px-2 py-2"><input value={draft.planNumber} onChange={(event) => updateTableDraft(item.id, "planNumber", event.target.value)} className={`${tableInputClass} min-w-[96px]`} placeholder="PL-001" /></td>
                          <td className="max-w-[170px] border-r border-[#cbd4cf] px-2 py-2"><span className="block truncate">{item.projectTitle || item.quote?.projectType || "—"}</span></td>
                          <td className="border-r border-[#cbd4cf] px-2 py-2"><input value={draft.welder} onChange={(event) => updateTableDraft(item.id, "welder", event.target.value)} className={`${tableInputClass} min-w-[110px]`} placeholder="Soldador" /></td>
                          <td className="border-r border-[#cbd4cf] px-2 py-2"><input type="number" min="0" step="0.01" value={draft.price} onChange={(event) => updateTableDraft(item.id, "price", event.target.value)} className={`${tableInputClass} min-w-[92px] text-right`} placeholder="0.00" /></td>
                          <td className="border-r border-[#cbd4cf] px-2 py-2"><input type="number" min="0" step="1" value={draft.quantity} onChange={(event) => updateTableDraft(item.id, "quantity", event.target.value)} className={`${tableInputClass} min-w-[78px] text-right`} placeholder="0" /></td>
                          <td className="border-r border-[#cbd4cf] px-2 py-2"><input type="number" min="0" step="0.01" value={draft.total} onChange={(event) => updateTableDraft(item.id, "total", event.target.value)} className={`${tableInputClass} min-w-[92px] text-right`} placeholder="0.00" /></td>
                          <td className="border-r border-[#cbd4cf] px-2 py-2"><select value={draft.status} onChange={(event) => updateTableDraft(item.id, "status", event.target.value)} className={`${tableInputClass} min-w-[132px]`}><option value="pending">Pendiente</option>{STATUS_OPTIONS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}<option value="design">Diseño</option><option value="fabrication">Fabricación</option><option value="welding">Soldadura</option><option value="install">Instalación</option><option value="blocked">Bloqueado</option></select></td>
                          <td className="border-r border-[#cbd4cf] px-2 py-2"><select value={draft.measurementStatus} onChange={(event) => updateTableDraft(item.id, "measurementStatus", event.target.value)} className={`${tableInputClass} min-w-[106px]`}><option value="pending">MEDIR</option><option value="measured">MEDIDO</option><option value="approved">APROBADO</option><option value="not_required">NO REQUERIDO</option></select></td>
                          <td className="border-r border-[#cbd4cf] px-2 py-2"><select value={draft.priority} onChange={(event) => updateTableDraft(item.id, "priority", event.target.value)} className={`${tableInputClass} min-w-[94px]`}><option value="normal">Normal</option><option value="high">Alta</option><option value="urgent">Urgente</option></select></td>
                          <td className="border-r border-[#cbd4cf] px-2 py-2"><input value={draft.productionOwner} onChange={(event) => updateTableDraft(item.id, "productionOwner", event.target.value)} className={`${tableInputClass} min-w-[110px]`} placeholder="Responsable" /></td>
                          <td className="border-r border-[#cbd4cf] px-2 py-2"><input value={draft.material} onChange={(event) => updateTableDraft(item.id, "material", event.target.value)} className={`${tableInputClass} min-w-[110px]`} placeholder="Material" /></td>
                          <td className="border-r border-[#cbd4cf] px-2 py-2"><input value={draft.finish} onChange={(event) => updateTableDraft(item.id, "finish", event.target.value)} className={`${tableInputClass} min-w-[110px]`} placeholder="Acabado" /></td>
                          <td className="border-r border-[#cbd4cf] px-2 py-2"><input type="date" value={draft.plannedInstallDate} onChange={(event) => updateTableDraft(item.id, "plannedInstallDate", event.target.value)} className={`${tableInputClass} min-w-[116px]`} /></td>
                          <td className="border-r border-[#cbd4cf] px-2 py-2"><input type="number" min="0" max="100" step="1" value={draft.completionPercent} onChange={(event) => updateTableDraft(item.id, "completionPercent", event.target.value)} className={`${tableInputClass} min-w-[62px] text-right`} /></td>
                          <td className="border-r border-[#cbd4cf] px-2 py-2"><input value={draft.blocker} onChange={(event) => updateTableDraft(item.id, "blocker", event.target.value)} className={`${tableInputClass} min-w-[130px]`} placeholder="Sin bloqueo" /></td>
                          <td className="border-r border-[#cbd4cf] px-2 py-2"><input value={draft.productionNotes} onChange={(event) => updateTableDraft(item.id, "productionNotes", event.target.value)} className={`${tableInputClass} min-w-[180px]`} placeholder="Notas" /></td>
                          <td className="px-2 py-2"><button type="button" onClick={() => saveTableRow(item)} disabled={tableSavingId === item.id} className="inline-flex h-8 items-center gap-1.5 bg-[#386951] px-2.5 text-[9px] font-bold uppercase tracking-[0.08em] text-white hover:bg-[#29493d] disabled:opacity-50" data-testid={`button-save-table-row-${item.id}`}>{tableSavingId === item.id ? <Loader2 className="h-3 w-3 animate-spin" /> : <Save className="h-3 w-3" />} Guardar</button></td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
                <section className="border-t-4 border-[#29493d] bg-[#edf2ef]" data-testid="production-lines-table">
                 <div className="flex flex-col justify-between gap-2 border-b border-[#cbd4cf] px-3 py-3 sm:flex-row sm:items-center">
                   <div>
                     <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#386951]">Líneas importadas de Google Sheets</p>
                     <p className="mt-1 text-[10px] text-[#617069]">Edita una fila de fabricación; el servidor recalcula el expediente agrupado y devuelve el cambio a la hoja.</p>
                   </div>
                   {productionBoardLoading && <Loader2 className="h-4 w-4 animate-spin text-[#386951]" />}
                 </div>
                  {filteredProductionLines.length === 0 ? (
                   <p className="px-4 py-8 text-center text-xs text-[#617069]">
                      {productionBoardLoading ? "Cargando líneas importadas…" : "No hay líneas importadas para los expedientes filtrados."}
                   </p>
                 ) : (
                   <table className="w-full min-w-[1700px] border-collapse text-left font-mono text-[10px]">
                     <thead>
                       <tr className="border-b border-[#29493d] bg-[#4c705f] text-white">
                         {["#", "Expediente", "NOM", "Fecha IN", "WO", "Fecha final", "Cliente", "No Plano", "Pieza", "Soldador", "Precio", "Cantidad", "Total", "Proceso", "Guardar"].map((heading) => (
                           <th key={heading} className="whitespace-nowrap border-r border-[#769486] px-2 py-2 text-[9px] font-bold uppercase tracking-[0.05em]">{heading}</th>
                         ))}
                       </tr>
                     </thead>
                     <tbody>
                        {filteredProductionLines.map((row, index) => {
                         const line = row.productionLine;
                         const draft = productionLineDrafts[line.id] ?? productionLineDraftFromItem(line);
                         return (
                           <tr key={line.id} className="border-b border-[#cbd4cf] bg-white text-[#26332e] hover:bg-[#e7efea]">
                             <td className="border-r border-[#cbd4cf] px-2 py-2 text-center text-[#7c8982]">{line.sourceRowNumber || index + 1}</td>
                             <td className="max-w-[150px] border-r border-[#cbd4cf] px-2 py-2">
                               <button type="button" onClick={() => { setSelectedId(row.dossier.id); setViewMode("list"); setTab("summary"); }} className="block max-w-full text-left" data-testid={`button-production-line-dossier-${line.id}`}>
                                 <span className="block truncate font-semibold text-[#386951]">{row.dossier.customerName || row.dossier.quote?.customerName || "Sin nombre"}</span>
                                 <span className="mt-0.5 block truncate text-[9px] text-[#617069]">{row.dossier.workOrder || "Sin WO"}</span>
                               </button>
                             </td>
                             <td className="border-r border-[#cbd4cf] px-2 py-2"><input value={draft.nom} onChange={(event) => updateProductionLineDraft(line.id, "nom", event.target.value)} className={`${tableInputClass} min-w-[86px]`} /></td>
                             <td className="border-r border-[#cbd4cf] px-2 py-2"><input type="date" value={draft.startedDate} onChange={(event) => updateProductionLineDraft(line.id, "startedDate", event.target.value)} className={`${tableInputClass} min-w-[116px]`} /></td>
                             <td className="border-r border-[#cbd4cf] px-2 py-2"><input value={draft.workOrder} onChange={(event) => updateProductionLineDraft(line.id, "workOrder", event.target.value)} className={`${tableInputClass} min-w-[72px]`} /></td>
                             <td className="border-r border-[#cbd4cf] px-2 py-2"><input type="date" value={draft.finalDate} onChange={(event) => updateProductionLineDraft(line.id, "finalDate", event.target.value)} className={`${tableInputClass} min-w-[116px]`} /></td>
                             <td className="border-r border-[#cbd4cf] px-2 py-2"><input value={draft.customerName} onChange={(event) => updateProductionLineDraft(line.id, "customerName", event.target.value)} className={`${tableInputClass} min-w-[140px]`} /></td>
                             <td className="border-r border-[#cbd4cf] px-2 py-2"><input value={draft.planNumber} onChange={(event) => updateProductionLineDraft(line.id, "planNumber", event.target.value)} className={`${tableInputClass} min-w-[96px]`} /></td>
                             <td className="border-r border-[#cbd4cf] px-2 py-2"><input value={draft.itemName} onChange={(event) => updateProductionLineDraft(line.id, "itemName", event.target.value)} className={`${tableInputClass} min-w-[150px]`} /></td>
                             <td className="border-r border-[#cbd4cf] px-2 py-2"><input value={draft.welder} onChange={(event) => updateProductionLineDraft(line.id, "welder", event.target.value)} className={`${tableInputClass} min-w-[110px]`} /></td>
                             <td className="border-r border-[#cbd4cf] px-2 py-2"><input type="number" min="0" step="0.01" value={draft.price} onChange={(event) => updateProductionLineDraft(line.id, "price", event.target.value)} className={`${tableInputClass} min-w-[92px] text-right`} /></td>
                             <td className="border-r border-[#cbd4cf] px-2 py-2"><input type="number" min="0" step="1" value={draft.quantity} onChange={(event) => updateProductionLineDraft(line.id, "quantity", event.target.value)} className={`${tableInputClass} min-w-[78px] text-right`} /></td>
                             <td className="border-r border-[#cbd4cf] px-2 py-2"><input type="number" min="0" step="0.01" value={draft.total} onChange={(event) => updateProductionLineDraft(line.id, "total", event.target.value)} className={`${tableInputClass} min-w-[92px] text-right`} /></td>
                             <td className="border-r border-[#cbd4cf] px-2 py-2"><input value={draft.process} onChange={(event) => updateProductionLineDraft(line.id, "process", event.target.value)} className={`${tableInputClass} min-w-[110px]`} /></td>
                             <td className="px-2 py-2"><button type="button" onClick={() => void saveProductionLine(row)} disabled={productionLineSavingId === line.id} className="inline-flex h-8 items-center gap-1.5 bg-[#386951] px-2.5 text-[9px] font-bold uppercase tracking-[0.08em] text-white hover:bg-[#29493d] disabled:opacity-50" data-testid={`button-save-production-line-${line.id}`}>{productionLineSavingId === line.id ? <Loader2 className="h-3 w-3 animate-spin" /> : <Save className="h-3 w-3" />} Guardar</button></td>
                           </tr>
                         );
                       })}
                     </tbody>
                   </table>
                 )}
               </section>
              </div>
            )}
          </section>
        )}

        <div className="grid gap-5 xl:grid-cols-[340px_minmax(0,1fr)]">
          <aside className={`border border-border bg-card flex flex-col max-h-[780px] ${selectedId || viewMode === "create_manual" ? "hidden xl:flex" : "flex"}`}>
            <div className="border-b border-border p-4 shrink-0">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Buscar cliente o proyecto" className={`${fieldClass} pl-10`} />
              </div>
              <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} className={`${fieldClass} mt-3`}>
                <option value="">Todas las etapas</option>
                {STATUS_OPTIONS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
            </div>

            <div className="p-4 border-b border-border bg-card shrink-0">
              <button
                type="button"
                onClick={() => setViewMode("create_manual")}
                className={`w-full inline-flex h-10 items-center justify-center gap-2 border px-4 text-[10px] font-bold uppercase tracking-widest transition-colors ${viewMode === 'create_manual' ? 'border-primary bg-primary/10 text-primary' : 'border-primary text-primary hover:bg-primary/5'}`}
              >
                <FilePlus className="h-3.5 w-3.5" /> Nuevo proyecto por llamada
              </button>
            </div>

            <div className="overflow-y-auto flex-1">
              {listLoading ? (
                <div className="flex items-center gap-2 p-5 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" /> Cargando expedientes…</div>
              ) : listRequestError ? (
                <div className="border-t border-red-500/20 bg-red-500/5 p-5 text-sm leading-6 text-red-700">
                  No se pudieron cargar los expedientes. Pulsa “Actualizar” para intentarlo de nuevo.
                  <span className="mt-1 block text-xs opacity-80">{listRequestError instanceof Error ? listRequestError.message : "Error del servidor"}</span>
                </div>
              ) : filteredItems.length === 0 ? (
                <div className="p-5 text-sm leading-6 text-muted-foreground">No hay expedientes para este filtro. Las cotizaciones siguen en Cotizaciones hasta que se aceptan; aquí aparecen los proyectos operativos existentes.</div>
              ) : filteredItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => { setSelectedId(item.id); setViewMode("list"); setTab("summary"); setNotice(""); }}
                  className={`w-full border-b border-border p-4 text-left transition-colors hover:bg-secondary/60 ${selectedId === item.id && viewMode === "list" ? "border-l-2 border-l-primary bg-primary/5" : ""}`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <span className="font-mono text-[10px] tracking-[0.12em] text-primary">{item.projectNumber}</span>
                    <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
                  </div>
                  <p className="mt-3 truncate text-sm font-semibold text-foreground">{item.customerName || item.quote?.customerName || "Sin nombre"}</p>
                  <p className="mt-1 truncate text-xs text-muted-foreground">
                    {item.projectTitle || item.quote?.projectType || "Proyecto"}
                    {item.city || item.quote?.city ? ` · ${item.city || item.quote?.city}` : ""}
                  </p>
                  <div className="mt-3 flex items-center gap-2">
                    <span className={`inline-flex border px-2 py-1 text-[9px] font-bold uppercase tracking-widest ${statusClass(item.status)}`}>{STATUS_LABELS[item.status] ?? item.status}</span>
                     {item.source !== 'quote' && <span className="inline-flex border border-muted-foreground/30 px-2 py-1 text-[9px] font-bold uppercase tracking-widest text-muted-foreground">{(item.source as string) === "google_sheet" ? "Google Sheets" : "Manual"}</span>}
                  </div>
                </button>
              ))}
            </div>
          </aside>

          <section className="min-w-0">
            {(selectedId || viewMode === "create_manual") && (
              <button
                type="button"
                onClick={() => {
                  setSelectedId(null);
                  setViewMode("list");
                  setTab("summary");
                }}
                className="mb-4 inline-flex min-h-11 items-center gap-2 border border-border px-3 text-xs font-bold uppercase tracking-wider text-muted-foreground hover:border-primary hover:text-primary xl:hidden"
                data-testid="button-mobile-back-to-project-list"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                Volver a expedientes
              </button>
            )}
            {viewMode === "create_manual" ? (
              <div className="space-y-5 animate-in fade-in slide-in-from-bottom-2 duration-300">
                <div className="flex items-center justify-between border-b border-border pb-4">
                  <h2 className="text-xl font-semibold">Registrar proyecto por llamada</h2>
                  <button onClick={() => setViewMode("list")} className="text-[10px] uppercase font-bold tracking-widest text-muted-foreground hover:text-foreground inline-flex items-center gap-1">
                    <ArrowLeft className="h-3 w-3" /> Volver al listado
                  </button>
                </div>

                <form onSubmit={handleCreateManual} className="border border-border bg-card p-6 grid gap-6 md:grid-cols-2">
                  <div className="md:col-span-2 pb-4 border-b border-border">
                    <p className="text-sm text-muted-foreground leading-relaxed">
                      Utiliza este formulario para registrar un proyecto que inició mediante llamada telefónica o visita directa, sin pasar por el formulario de cotización de la web.
                    </p>
                  </div>

                  <label className="block">
                    <span className="mb-2 block text-[9px] font-bold uppercase tracking-widest text-muted-foreground">Nombre del cliente *</span>
                    <input required value={manualName} onChange={(e) => setManualName(e.target.value)} className={fieldClass} placeholder="Ej. Juan Pérez" />
                  </label>

                  <label className="block">
                    <span className="mb-2 block text-[9px] font-bold uppercase tracking-widest text-muted-foreground">Teléfono *</span>
                    <input required type="tel" pattern="^\+?[0-9().\-\s]+$" value={manualPhone} onChange={(e) => setManualPhone(e.target.value)} className={fieldClass} placeholder="Ej. 555-123-4567" />
                  </label>

                  <label className="block">
                    <span className="mb-2 block text-[9px] font-bold uppercase tracking-widest text-muted-foreground">Correo electrónico</span>
                    <input type="email" value={manualEmail} onChange={(e) => setManualEmail(e.target.value)} className={fieldClass} placeholder="Ej. juan@correo.com" />
                  </label>

                  <label className="block">
                    <span className="mb-2 block text-[9px] font-bold uppercase tracking-widest text-muted-foreground">Ciudad</span>
                    <input value={manualCity} onChange={(e) => setManualCity(e.target.value)} className={fieldClass} placeholder="Ej. Miami" />
                  </label>

                  <label className="block md:col-span-2">
                    <span className="mb-2 block text-[9px] font-bold uppercase tracking-widest text-muted-foreground">Título del proyecto</span>
                    <input value={manualTitle} onChange={(e) => setManualTitle(e.target.value)} className={fieldClass} placeholder="Ej. Portón de entrada principal residencial" />
                  </label>

                  <label className="block md:col-span-2">
                    <span className="mb-2 block text-[9px] font-bold uppercase tracking-widest text-muted-foreground">Descripción detallada</span>
                    <textarea rows={4} value={manualDesc} onChange={(e) => setManualDesc(e.target.value)} className={textareaClass} placeholder="Detalles solicitados por el cliente, especificaciones iniciales..." />
                  </label>

                  <div className="md:col-span-2 grid gap-6 sm:grid-cols-2 p-5 border border-primary/20 bg-primary/5">
                    <label className="block">
                      <span className="mb-2 block text-[9px] font-bold uppercase tracking-widest text-primary">Etapa inicial</span>
                      <select value={manualStatus} onChange={(event) => setManualStatus(event.target.value)} className={fieldClass}>
                        {STATUS_OPTIONS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                      </select>
                    </label>
                    <label className="block">
                      <span className="mb-2 flex items-center gap-1.5 text-[9px] font-bold uppercase tracking-widest text-primary">
                        <CalendarClock className="h-3 w-3" /> Seguimiento general del proyecto
                      </span>
                      <input type="datetime-local" value={manualFollowUp} onChange={(event) => setManualFollowUp(event.target.value)} className={fieldClass} />
                    </label>
                  </div>

                  <label className="block md:col-span-2">
                    <span className="mb-2 block text-[9px] font-bold uppercase tracking-widest text-muted-foreground">Notas internas</span>
                    <textarea rows={3} value={manualNotes} onChange={(e) => setManualNotes(e.target.value)} className={textareaClass} placeholder="Notas visibles solo para administradores..." />
                  </label>

                  <div className="md:col-span-2 pt-4 border-t border-border flex justify-end">
                    <button type="submit" disabled={createManual.isPending} className="inline-flex h-11 items-center gap-2 bg-primary px-6 text-[10px] font-bold uppercase tracking-widest text-primary-foreground hover:bg-primary/90 disabled:opacity-50 transition-colors">
                      {createManual.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                      {createManual.isPending ? "Guardando..." : "Crear expediente telefónico"}
                    </button>
                  </div>
                </form>
              </div>
            ) : detailLoading || (selectedId && !detail) ? (
              <div className="flex min-h-[420px] items-center justify-center border border-border bg-card text-sm text-muted-foreground"><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Cargando expediente…</div>
            ) : !detail ? (
              <div className="flex min-h-[420px] flex-col items-center justify-center border border-dashed border-border bg-card px-6 text-center">
                <FolderKanban className="h-10 w-10 text-primary/60" />
                <h2 className="mt-4 text-xl font-semibold">Selecciona un expediente</h2>
                <p className="mt-2 max-w-sm text-sm leading-6 text-muted-foreground">Las cotizaciones web y registros manuales aparecen aquí para su gestión operativa.</p>
              </div>
            ) : (
              <div className="space-y-5 animate-in fade-in slide-in-from-bottom-2 duration-300">
                {dossierRemoteChange && (
                  <div role="alert" className="border border-primary/30 bg-primary/5 px-4 py-3 text-sm text-foreground">
                    Este expediente se actualizó en otra sesión. Tu texto local se conserva; al guardar, el servidor mostrará el conflicto en vez de reemplazar los cambios nuevos.
                    <button type="button" onClick={() => void discardAndReloadDossier()} className="ml-3 border border-primary px-3 py-1.5 text-[9px] font-bold uppercase tracking-widest text-primary hover:bg-primary/10">
                      Descartar borrador y recargar
                    </button>
                  </div>
                )}
                <div className="border border-border bg-card p-5 sm:p-6">
                  <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-start">
                    <div>
                      <div className="flex flex-wrap items-center gap-3">
                        <span className="font-mono text-xs tracking-[0.14em] text-primary">{detail.projectNumber}</span>
                        <span className={`border px-2 py-1 text-[9px] font-bold uppercase tracking-widest ${statusClass(detail.status)}`}>{STATUS_LABELS[detail.status] ?? detail.status}</span>
                        <span className="border border-muted-foreground/30 px-2 py-1 text-[9px] font-bold uppercase tracking-widest text-muted-foreground">
                          {detail.source === 'manual' || detail.source === 'phone' ? "Llamada" : "Cotización"}
                        </span>
                      </div>
                      <h2 className="mt-3 text-2xl font-semibold tracking-[-0.04em]">{detail.customerName || detail.quote?.customerName || "Sin nombre"}</h2>
                      <p className="mt-1 text-sm text-muted-foreground">{detail.projectTitle || detail.quote?.projectType || "Proyecto"}{detail.orderNumber ? ` · Pedido ${detail.orderNumber}` : ""}</p>
                    </div>
                    <div className="flex flex-col items-end gap-3 text-xs text-muted-foreground">
                      <div className="text-right">
                        <p>Creado {formatDate(detail.createdAt)}</p>
                        <p className="mt-1">Actualizado {formatDate(detail.updatedAt, true)}</p>
                      </div>
                      <button type="button" onClick={() => window.print()} className="inline-flex h-8 items-center gap-2 border border-border px-3 hover:border-primary hover:text-primary transition-colors text-[10px] font-bold uppercase tracking-widest">
                        <Printer className="h-3 w-3" /> Imprimir resumen
                      </button>
                    </div>
                  </div>
                  <div className="mt-6 grid gap-3 sm:grid-cols-3">
                    <a href={(detail.customerPhone || detail.quote?.customerPhone) ? `tel:${detail.customerPhone || detail.quote?.customerPhone}` : undefined} className="border border-border p-3 text-sm hover:border-primary transition-colors">
                      <span className="block text-[9px] font-bold uppercase tracking-widest text-muted-foreground">Teléfono</span><span className="mt-2 block truncate font-medium">{detail.customerPhone || detail.quote?.customerPhone || "No indicado"}</span>
                    </a>
                    <a href={(detail.customerEmail || detail.quote?.customerEmail) ? `mailto:${detail.customerEmail || detail.quote?.customerEmail}` : undefined} className="border border-border p-3 text-sm hover:border-primary transition-colors">
                      <span className="block text-[9px] font-bold uppercase tracking-widest text-muted-foreground">Correo</span><span className="mt-2 block truncate font-medium">{detail.customerEmail || detail.quote?.customerEmail || "No indicado"}</span>
                    </a>
                    <div className="border border-border p-3 text-sm"><span className="block text-[9px] font-bold uppercase tracking-widest text-muted-foreground">Ciudad</span><span className="mt-2 block truncate font-medium">{detail.city || detail.quote?.city || "No indicada"}</span></div>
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
                    <button type="button" onClick={() => setTab("calls")} className="inline-flex h-10 shrink-0 items-center justify-center gap-2 border border-primary px-4 text-[10px] font-bold uppercase tracking-widest text-primary hover:bg-primary/10 transition-colors"><Phone className="h-3.5 w-3.5" /> Registrar llamada</button>
                  </div>
                </div>

                <nav className="flex overflow-x-auto border-b border-border" aria-label="Secciones del expediente">
                  {([
                    ["summary", "Resumen", FolderKanban],
                    ["calls", `Llamadas (${detail.calls?.length || 0})`, Phone],
                    ["files", `Archivos (${files?.length || 0})`, FileText],
                    ["activity", "Actividad", History],
                  ] as const).map(([value, label, Icon]) => (
                    <button key={value} type="button" onClick={() => setTab(value as any)} className={`inline-flex shrink-0 items-center gap-2 border-b-2 px-4 py-3 text-[10px] font-bold uppercase tracking-widest transition-colors ${tab === value ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground"}`}>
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
                          <label className="block"><span className="mb-2 block text-[9px] font-bold uppercase tracking-widest text-muted-foreground">Etapa general</span><select value={status} onChange={(event) => setStatus(event.target.value)} className={fieldClass}>{STATUS_OPTIONS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
                          <label className="block">
                            <span className="mb-2 flex items-center gap-1.5 text-[9px] font-bold uppercase tracking-widest text-muted-foreground">
                              <CalendarClock className="h-3 w-3" /> Seguimiento general del proyecto
                            </span>
                            <input type="datetime-local" value={nextFollowUpAt} onChange={(event) => setNextFollowUpAt(event.target.value)} className={fieldClass} />
                          </label>
                        </div>
                        <label className="mt-4 block"><span className="mb-2 block text-[9px] font-bold uppercase tracking-widest text-muted-foreground">Notas internas operativas</span><textarea rows={7} value={notes} onChange={(event) => setNotes(event.target.value)} className={textareaClass} placeholder="Decisiones, medidas pendientes, próximos pasos…" /></label>
                        <button type="button" onClick={() => saveDossier()} disabled={updateDossier.isPending} className="mt-4 inline-flex h-11 items-center gap-2 bg-primary px-5 text-[10px] font-bold uppercase tracking-widest text-primary-foreground hover:bg-primary/90 disabled:opacity-50 transition-colors">
                          {updateDossier.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                          {updateDossier.isPending ? "Guardando…" : "Guardar expediente"}
                        </button>
                      </section>

                      <section className="border border-primary/30 bg-card p-5" data-testid="construction-data-form">
                        <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-start">
                          <div>
                            <div className="flex items-center gap-2"><FolderKanban className="h-4 w-4 text-primary" /><h3 className="text-sm font-semibold">Datos de construcción y medición</h3></div>
                            <p className="mt-2 text-xs leading-5 text-muted-foreground">Captura aquí los datos de la hoja: WO, plano, medidas, soldador, precio, cantidad, fechas y avance. Todo queda guardado en esta ficha.</p>
                          </div>
                          <span className="shrink-0 border border-primary/30 bg-primary/5 px-2 py-1 text-[9px] font-bold uppercase tracking-widest text-primary">Se sincroniza con la tabla</span>
                        </div>
                        <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                          <label className="block"><span className="mb-2 block text-[9px] font-bold uppercase tracking-widest text-muted-foreground">Fecha IN</span><input type="date" value={constructionForm.receivedDate} onChange={(event) => updateConstructionField("receivedDate", event.target.value)} className={fieldClass} /></label>
                          <label className="block"><span className="mb-2 block text-[9px] font-bold uppercase tracking-widest text-muted-foreground">WO</span><input value={constructionForm.workOrder} onChange={(event) => updateConstructionField("workOrder", event.target.value)} className={fieldClass} placeholder="106" /></label>
                          <label className="block"><span className="mb-2 block text-[9px] font-bold uppercase tracking-widest text-muted-foreground">Fecha final</span><input type="date" value={constructionForm.finalDate} onChange={(event) => updateConstructionField("finalDate", event.target.value)} className={fieldClass} /></label>
                          <label className="block"><span className="mb-2 block text-[9px] font-bold uppercase tracking-widest text-muted-foreground">No Plano</span><input value={constructionForm.planNumber} onChange={(event) => updateConstructionField("planNumber", event.target.value)} className={fieldClass} placeholder="PL-001" /></label>
                          <label className="block"><span className="mb-2 block text-[9px] font-bold uppercase tracking-widest text-muted-foreground">Soldador</span><input value={constructionForm.welder} onChange={(event) => updateConstructionField("welder", event.target.value)} className={fieldClass} placeholder="Nombre del soldador" /></label>
                          <label className="block"><span className="mb-2 block text-[9px] font-bold uppercase tracking-widest text-muted-foreground">Proceso</span><select value={status} onChange={(event) => setStatus(event.target.value)} className={fieldClass}>{STATUS_OPTIONS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
                          <label className="block"><span className="mb-2 block text-[9px] font-bold uppercase tracking-widest text-muted-foreground">Precio</span><input type="number" min="0" step="0.01" value={constructionForm.price} onChange={(event) => updateConstructionField("price", event.target.value)} className={fieldClass} placeholder="0.00" /></label>
                          <label className="block"><span className="mb-2 block text-[9px] font-bold uppercase tracking-widest text-muted-foreground">Cantidad</span><input type="number" min="0" step="1" value={constructionForm.quantity} onChange={(event) => updateConstructionField("quantity", event.target.value)} className={fieldClass} placeholder="872" /></label>
                          <label className="block"><span className="mb-2 block text-[9px] font-bold uppercase tracking-widest text-muted-foreground">Total</span><input type="number" min="0" step="0.01" value={constructionForm.total} onChange={(event) => updateConstructionField("total", event.target.value)} className={fieldClass} placeholder="0.00" /></label>
                          <label className="block"><span className="mb-2 block text-[9px] font-bold uppercase tracking-widest text-muted-foreground">Columna 2 / Medir</span><select value={constructionForm.measurementStatus} onChange={(event) => updateConstructionField("measurementStatus", event.target.value)} className={fieldClass}><option value="pending">MEDIR</option><option value="measured">MEDIDO</option><option value="approved">APROBADO</option><option value="not_required">NO REQUERIDO</option></select></label>
                          <label className="block"><span className="mb-2 block text-[9px] font-bold uppercase tracking-widest text-muted-foreground">Prioridad</span><select value={constructionForm.priority} onChange={(event) => updateConstructionField("priority", event.target.value)} className={fieldClass}><option value="normal">Normal</option><option value="high">Alta</option><option value="urgent">Urgente</option></select></label>
                          <label className="block"><span className="mb-2 block text-[9px] font-bold uppercase tracking-widest text-muted-foreground">Responsable</span><input value={constructionForm.productionOwner} onChange={(event) => updateConstructionField("productionOwner", event.target.value)} className={fieldClass} placeholder="Responsable de producción" /></label>
                          <label className="block"><span className="mb-2 block text-[9px] font-bold uppercase tracking-widest text-muted-foreground">Material</span><input value={constructionForm.material} onChange={(event) => updateConstructionField("material", event.target.value)} className={fieldClass} placeholder="Acero, aluminio…" /></label>
                          <label className="block"><span className="mb-2 block text-[9px] font-bold uppercase tracking-widest text-muted-foreground">Acabado</span><input value={constructionForm.finish} onChange={(event) => updateConstructionField("finish", event.target.value)} className={fieldClass} placeholder="Powder coat…" /></label>
                          <label className="block"><span className="mb-2 block text-[9px] font-bold uppercase tracking-widest text-muted-foreground">Instalación</span><input type="date" value={constructionForm.plannedInstallDate} onChange={(event) => updateConstructionField("plannedInstallDate", event.target.value)} className={fieldClass} /></label>
                          <label className="block"><span className="mb-2 block text-[9px] font-bold uppercase tracking-widest text-muted-foreground">Avance (%)</span><input type="number" min="0" max="100" step="1" value={constructionForm.completionPercent} onChange={(event) => updateConstructionField("completionPercent", event.target.value)} className={fieldClass} /></label>
                          <label className="block sm:col-span-2 lg:col-span-2"><span className="mb-2 block text-[9px] font-bold uppercase tracking-widest text-muted-foreground">Bloqueo</span><input value={constructionForm.blocker} onChange={(event) => updateConstructionField("blocker", event.target.value)} className={fieldClass} placeholder="Sin bloqueo" /></label>
                          <label className="block sm:col-span-2 lg:col-span-3"><span className="mb-2 block text-[9px] font-bold uppercase tracking-widest text-muted-foreground">Notas de construcción</span><textarea rows={4} value={constructionForm.productionNotes} onChange={(event) => updateConstructionField("productionNotes", event.target.value)} className={textareaClass} placeholder="Medidas, decisiones del taller, instrucciones y pendientes…" /></label>
                        </div>
                        <button type="button" onClick={() => saveDossier()} disabled={updateDossier.isPending} className="mt-5 inline-flex h-11 items-center gap-2 bg-primary px-5 text-[10px] font-bold uppercase tracking-widest text-primary-foreground hover:bg-primary/90 disabled:opacity-50 transition-colors">
                          {updateDossier.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                          {updateDossier.isPending ? "Guardando…" : "Guardar datos de construcción"}
                        </button>
                      </section>

                      {detail.quote ? (
                        <section className="border border-border bg-card p-5">
                          <h3 className="text-sm font-semibold">Datos de la cotización web</h3>
                          <dl className="mt-4 grid gap-x-5 gap-y-4 text-sm sm:grid-cols-2">
                            <div><dt className="text-[9px] font-bold uppercase tracking-widest text-muted-foreground">Material</dt><dd className="mt-1">{detail.quote.material || "Por definir"}</dd></div>
                            <div><dt className="text-[9px] font-bold uppercase tracking-widest text-muted-foreground">Acabado</dt><dd className="mt-1"><QuoteFinishDisplay finish={detail.quote.finish} colorHex={detail.quote.finishColorHex} fallback="Por definir" testId={`project-dossier-finish-${detail.id}`} /></dd></div>
                            <div><dt className="text-[9px] font-bold uppercase tracking-widest text-muted-foreground">Medidas</dt><dd className="mt-1">{detail.quote.width || "—"} × {detail.quote.height || "—"}</dd></div>
                            <div><dt className="text-[9px] font-bold uppercase tracking-widest text-muted-foreground">Cotización recibida</dt><dd className="mt-1">{formatDate(detail.quote.createdAt)}</dd></div>
                          </dl>
                          {detail.quote.notes && <p className="mt-5 border-t border-border pt-4 text-sm leading-6 text-muted-foreground">{detail.quote.notes}</p>}
                        </section>
                      ) : (
                        <section className="border border-border bg-card p-5">
                          <h3 className="text-sm font-semibold">Descripción del proyecto (Manual)</h3>
                          <p className="mt-4 text-sm leading-6 text-muted-foreground whitespace-pre-wrap">
                            {detail.projectDescription || "No se ha provisto una descripción detallada para este proyecto."}
                          </p>
                        </section>
                      )}
                    </div>
                    <aside className="space-y-5">
                      <div className="border border-border bg-card p-5">
                        <p className="text-[9px] font-bold uppercase tracking-widest text-muted-foreground">Último contacto telefónico</p>
                        {detail.calls?.[0] ? <><p className="mt-3 text-sm font-semibold">{detail.calls[0].outcome === "answered" ? "Contestó" : "No contestó"}</p><p className="mt-1 text-xs text-muted-foreground">{formatDate(detail.calls[0].contactedAt, true)}</p><p className="mt-3 text-sm leading-6 text-muted-foreground">{detail.calls[0].summary || "Sin resumen."}</p></> : <p className="mt-3 text-sm leading-6 text-muted-foreground">Aún no hay llamadas registradas.</p>}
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
                      <label className="mt-4 block"><span className="mb-2 block text-[9px] font-bold uppercase tracking-widest text-muted-foreground">Siguiente acción operativa</span><input value={callNextAction} onChange={(event) => setCallNextAction(event.target.value)} className={fieldClass} placeholder="Enviar propuesta, volver a llamar…" /></label>
                      <label className="mt-4 block">
                        <span className="mb-2 flex items-center gap-1.5 text-[9px] font-bold uppercase tracking-widest text-primary">
                          <Phone className="h-3 w-3" /> Próximo contacto de la llamada
                        </span>
                        <input type="datetime-local" value={callNextContactAt} onChange={(event) => setCallNextContactAt(event.target.value)} className={fieldClass} />
                      </label>
                      <button type="button" onClick={() => saveCall()} disabled={createCall.isPending} className="mt-5 inline-flex h-11 items-center gap-2 bg-primary px-5 text-[10px] font-bold uppercase tracking-widest text-primary-foreground hover:bg-primary/90 disabled:opacity-50 transition-colors">
                        {createCall.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
                        {createCall.isPending ? "Guardando…" : "Guardar llamada"}
                      </button>
                    </section>
                    <section className="border border-border bg-card p-5">
                      <h3 className="text-sm font-semibold">Historial de llamadas</h3>
                      <div className="mt-5 space-y-4">
                        {!detail.calls?.length ? <p className="text-sm text-muted-foreground">Todavía no hay contactos registrados.</p> : detail.calls.map((call) => (
                          <article key={call.id} className="border-l-2 border-primary/50 pl-4 py-1">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <p className="text-sm font-semibold">{call.outcome === "answered" ? "Contestó" : call.outcome === "no-answer" ? "No contestó" : call.outcome}</p>
                              <span className="text-xs text-muted-foreground">{formatDate(call.contactedAt, true)}</span>
                            </div>
                            {call.summary && <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-muted-foreground">{call.summary}</p>}
                            {call.nextAction && <p className="mt-2 text-xs text-foreground font-medium">Siguiente: {call.nextAction}</p>}
                            {call.nextContactAt && (
                              <p className="mt-2 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-widest text-primary">
                                <CalendarClock className="h-3 w-3" /> Contactar el: {formatDate(call.nextContactAt, true)}
                              </p>
                            )}
                            <p className="mt-3 flex items-center gap-1 text-[10px] uppercase tracking-widest text-muted-foreground"><UserRound className="h-3 w-3" /> Registrado por {call.createdByName}</p>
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
                      <div className="flex items-center gap-3">
                        <select value={fileCategory} onChange={(event) => setFileCategory(event.target.value)} className={`${fieldClass} !h-9 w-auto text-xs`}><option value="document">Documento</option><option value="drawing">Plano / Medidas</option><option value="photo">Fotografía</option><option value="contract">Contrato firmado</option></select>
                        <label className="inline-flex h-9 cursor-pointer items-center justify-center gap-2 bg-primary px-4 text-[10px] font-bold uppercase tracking-widest text-primary-foreground hover:bg-primary/90 aria-disabled:cursor-not-allowed aria-disabled:opacity-50 transition-colors" aria-disabled={uploading}>
                          {uploading ? <><Loader2 className="h-3.5 w-3.5 animate-spin" /> Subiendo…</> : <><Plus className="h-3.5 w-3.5" /> Subir archivo</>}
                          <input type="file" multiple className="hidden" onChange={(e) => void uploadFiles(e)} disabled={uploading} />
                        </label>
                      </div>
                    </div>
                    <div className="mt-6 border-t border-border">
                      {!files?.length ? <p className="pt-6 text-center text-sm text-muted-foreground">No hay archivos en el expediente. Los planos o fotos de referencia de la cotización deben subirse aquí para el archivo permanente.</p> : <div className="divide-y divide-border">
                        {files.map((file) => (
                          <article key={file.id} className="flex flex-col justify-between gap-4 py-4 sm:flex-row sm:items-center">
                            <div className="flex items-start gap-4">
                              <div className="mt-1 shrink-0 text-muted-foreground">{file.category === "photo" ? <FileImage className="h-5 w-5" /> : <FileText className="h-5 w-5" />}</div>
                              <div className="min-w-0"><p className="truncate text-sm font-semibold">{file.originalFilename}</p><p className="mt-1 text-xs text-muted-foreground">{file.category === "photo" ? "Fotografía" : file.category === "drawing" ? "Plano" : file.category === "contract" ? "Contrato" : "Documento"} · {bytesLabel(file.size)}</p><p className="mt-2 text-[10px] uppercase tracking-widest text-muted-foreground">Subido por {file.uploadedByName} el {formatDate(file.createdAt)}</p></div>
                            </div>
                            <div className="flex shrink-0 items-center gap-2 sm:flex-col sm:items-end">
                              <a href={file.downloadUrl} download className="inline-flex h-8 items-center gap-2 border border-border px-3 text-[10px] font-bold uppercase tracking-widest hover:border-primary hover:text-primary transition-colors"><Download className="h-3 w-3" /> Bajar</a>
                              <button type="button" onClick={() => { if (window.confirm("¿Archivar este archivo?")) void archiveFile(file.id); }} className="inline-flex h-8 items-center gap-2 border border-border px-3 text-[10px] font-bold uppercase tracking-widest text-muted-foreground hover:border-destructive hover:text-destructive transition-colors"><Archive className="h-3 w-3" /> Archivar</button>
                            </div>
                          </article>
                        ))}
                      </div>}
                    </div>
                  </section>
                )}

                {tab === "activity" && (
                  <section className="border border-border bg-card p-5">
                    <div className="flex items-center gap-2"><History className="h-4 w-4 text-primary" /><h3 className="text-sm font-semibold">Registro de actividad</h3></div>
                    <div className="mt-6 border-l border-border pl-5">
                      {!activity?.length ? <p className="text-sm text-muted-foreground">No hay actividad registrada aún.</p> : <div className="space-y-6">
                        {activity.map((act) => (
                          <article key={act.id} className="relative">
                            <span className="absolute -left-[25px] flex h-2 w-2 items-center justify-center rounded-full bg-primary ring-4 ring-background" />
                            <p className="text-sm font-semibold">{act.action}</p>
                            <p className="mt-1 text-sm text-muted-foreground">{act.description}</p>
                            <p className="mt-2 text-[10px] uppercase tracking-widest text-muted-foreground">{formatDate(act.createdAt, true)} · {act.adminName}</p>
                          </article>
                        ))}
                      </div>}
                    </div>
                  </section>
                )}
              </div>
            )}
          </section>
        </div>
      </div>

      {/* PRINT VIEW */}
      {detail && (
        <div className="hidden print:block absolute inset-0 z-[100] bg-white text-black p-10 font-sans w-full max-w-none m-0 overflow-visible">
          <style dangerouslySetInnerHTML={{__html: `
            @page { margin: 1cm; }
            .print-break-inside-avoid { break-inside: avoid; }
          `}} />

          <div className="border-b-2 border-black pb-6 mb-8 flex justify-between items-end">
            <div>
              <h1 className="text-3xl font-display font-bold">Iron Transformation</h1>
              <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-neutral-500 mt-2">Expediente Operativo</p>
            </div>
            <div className="text-right">
              <p className="text-xl font-mono tracking-wider font-bold">{detail.projectNumber}</p>
              <p className="text-xs text-neutral-500 mt-1">Generado: {formatDate(new Date().toISOString(), true)}</p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-12 mb-10">
            <div>
              <h2 className="text-[10px] font-bold uppercase tracking-widest text-neutral-400 mb-3 border-b border-neutral-200 pb-2">Datos del Cliente</h2>
              <p className="text-lg font-bold">{detail.customerName || detail.quote?.customerName || "No indicado"}</p>
              <p className="text-sm mt-2 flex gap-2 items-center"><Phone className="h-4 w-4 text-neutral-400" /> {detail.customerPhone || detail.quote?.customerPhone || "Sin teléfono"}</p>
              <p className="text-sm mt-1 flex gap-2 items-center"><FileText className="h-4 w-4 text-neutral-400" /> {detail.customerEmail || detail.quote?.customerEmail || "Sin correo"}</p>
              <p className="text-sm mt-1 flex gap-2 items-center"><FolderKanban className="h-4 w-4 text-neutral-400" /> {detail.city || detail.quote?.city || "Sin ciudad"}</p>
            </div>
            <div>
              <h2 className="text-[10px] font-bold uppercase tracking-widest text-neutral-400 mb-3 border-b border-neutral-200 pb-2">Estado del Proyecto</h2>
              <p className="text-lg font-bold">{detail.projectTitle || detail.quote?.projectType || "Sin título"}</p>
              <div className="mt-3 grid grid-cols-2 gap-4 text-sm">
                <div>
                  <p className="text-[9px] font-bold uppercase tracking-widest text-neutral-400">Origen</p>
                  <p className="mt-0.5">{detail.source === 'manual' || detail.source === 'phone' ? 'Ingreso Manual' : 'Cotización Web'}</p>
                </div>
                <div>
                  <p className="text-[9px] font-bold uppercase tracking-widest text-neutral-400">Etapa</p>
                  <p className="mt-0.5">{STATUS_LABELS[detail.status] ?? detail.status}</p>
                </div>
                <div className="col-span-2">
                  <p className="text-[9px] font-bold uppercase tracking-widest text-neutral-400 flex items-center gap-1.5"><CalendarClock className="h-3 w-3" /> Próximo Seguimiento General</p>
                  <p className="mt-0.5 font-medium">{formatDate(detail.nextFollowUpAt, true)}</p>
                </div>
              </div>
            </div>
          </div>

          <div className="mb-10 print-break-inside-avoid">
            <h2 className="text-[10px] font-bold uppercase tracking-widest text-neutral-400 mb-3 border-b border-neutral-200 pb-2">Descripción y Notas Internas</h2>
            <div className="text-sm leading-relaxed whitespace-pre-wrap bg-neutral-50 p-4 border border-neutral-100">
              {detail.projectDescription ? `${detail.projectDescription}\n\n` : ''}
              {detail.internalNotes || "No hay notas internas registradas en el expediente principal."}
            </div>
          </div>

          {detail.quote && (
            <div className="mb-10 print-break-inside-avoid">
              <h2 className="text-[10px] font-bold uppercase tracking-widest text-neutral-400 mb-3 border-b border-neutral-200 pb-2">Especificaciones de Cotización</h2>
              <div className="grid grid-cols-3 gap-6 text-sm">
                <div><p className="text-[9px] font-bold uppercase tracking-widest text-neutral-400">Material</p><p className="mt-1">{detail.quote.material || "—"}</p></div>
                <div><p className="text-[9px] font-bold uppercase tracking-widest text-neutral-400">Acabado</p><p className="mt-1"><QuoteFinishDisplay finish={detail.quote.finish} colorHex={detail.quote.finishColorHex} testId={`project-dossier-print-finish-${detail.id}`} /></p></div>
                <div><p className="text-[9px] font-bold uppercase tracking-widest text-neutral-400">Medidas</p><p className="mt-1">{detail.quote.width || "—"} × {detail.quote.height || "—"}</p></div>
              </div>
              {detail.quote.notes && (
                <p className="mt-4 text-sm text-neutral-600 italic">"{detail.quote.notes}"</p>
              )}
            </div>
          )}

          <div className="print-break-inside-avoid">
            <h2 className="text-[10px] font-bold uppercase tracking-widest text-neutral-400 mb-3 border-b border-neutral-200 pb-2">Historial de Contacto ({detail.calls?.length || 0})</h2>
            {!detail.calls?.length ? (
              <p className="text-sm text-neutral-500">No hay llamadas registradas.</p>
            ) : (
              <div className="space-y-4">
                {detail.calls.map(call => (
                  <div key={call.id} className="border-l-2 border-neutral-300 pl-4 py-1">
                    <div className="flex justify-between items-center">
                      <p className="text-sm font-bold">{call.outcome === "answered" ? "Contestó" : call.outcome === "no-answer" ? "No contestó" : call.outcome}</p>
                      <span className="text-[10px] font-medium text-neutral-500">{formatDate(call.contactedAt, true)}</span>
                    </div>
                    {call.summary && <p className="text-sm mt-1 text-neutral-700">{call.summary}</p>}
                    {call.nextContactAt && <p className="text-[10px] font-bold text-black mt-2 flex items-center gap-1.5"><Phone className="h-3 w-3" /> SIGUIENTE CONTACTO DE LLAMADA: {formatDate(call.nextContactAt, true)}</p>}
                  </div>
                ))}

              </div>
            )}
          </div>

          <div className="mt-10 pt-4 border-t border-neutral-200 text-right print-break-inside-avoid">
            <p className="text-[10px] font-bold uppercase tracking-widest text-neutral-400">Resumen de Archivos</p>
            <p className="text-sm font-medium mt-1">{files?.length || 0} archivo(s) digital(es) adjunto(s) al expediente.</p>
          </div>
        </div>
      )}
    </>
  );
}
