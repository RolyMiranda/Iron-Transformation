import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  CalendarDays,
  Check,
  ChevronRight,
  FileText,
  Filter,
  Hammer,
  LoaderCircle,
  Phone,
  Plus,
  RefreshCw,
  Search,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { adminApiUrl } from "@/lib/admin-api";

type ProjectValue = string | number | null | undefined;

type ProjectDossier = {
  id: number | string;
  receivedDate?: ProjectValue;
  workOrder?: ProjectValue;
  finalDate?: ProjectValue;
  planNumber?: ProjectValue;
  customer?: ProjectValue;
  customerName?: ProjectValue;
  customerPhone?: ProjectValue;
  customerEmail?: ProjectValue;
  city?: ProjectValue;
  projectName?: ProjectValue;
  projectTitle?: ProjectValue;
  welder?: ProjectValue;
  price?: ProjectValue;
  quantity?: ProjectValue;
  total?: ProjectValue;
  status?: ProjectValue;
  process?: ProjectValue;
  measurementStatus?: ProjectValue;
  priority?: ProjectValue;
  productionOwner?: ProjectValue;
  material?: ProjectValue;
  finish?: ProjectValue;
  plannedInstallDate?: ProjectValue;
  completionPercent?: ProjectValue;
  blocker?: ProjectValue;
  productionNotes?: ProjectValue;
  updatedAt?: ProjectValue;
  createdAt?: ProjectValue;
};

type ProjectDetail = ProjectDossier & {
  calls?: ProjectCall[];
  files?: ProjectFile[];
  activity?: ProjectActivity[];
};

type ProductionLine = {
  id: number | string;
  projectDossierId: number | string;
  sourceRowNumber?: ProjectValue;
  sourceKey?: ProjectValue;
  nom?: ProjectValue;
  startedDate?: ProjectValue;
  workOrder?: ProjectValue;
  finalDate?: ProjectValue;
  customerName?: ProjectValue;
  planNumber?: ProjectValue;
  itemName?: ProjectValue;
  welder?: ProjectValue;
  price?: ProjectValue;
  quantity?: ProjectValue;
  total?: ProjectValue;
  process?: ProjectValue;
  updatedAt?: ProjectValue;
};

type ProductionBoardRow = {
  dossier: ProjectDossier;
  productionLine: ProductionLine | null;
};

type ProjectCall = {
  id?: number | string;
  note?: ProjectValue;
  body?: ProjectValue;
  summary?: ProjectValue;
  calledAt?: ProjectValue;
  createdAt?: ProjectValue;
  createdBy?: ProjectValue;
};

type ProjectFile = {
  id?: number | string;
  name?: ProjectValue;
  filename?: ProjectValue;
  url?: ProjectValue;
  createdAt?: ProjectValue;
};

type ProjectActivity = {
  id?: number | string;
  action?: ProjectValue;
  description?: ProjectValue;
  createdAt?: ProjectValue;
  actor?: ProjectValue;
};

type BoardResponse = {
  statuses?: unknown;
  items?: unknown;
};

type ProjectProductionBoardProps = {
  onSessionExpired: () => void;
};

type FormState = Record<string, string>;
type LineFormState = Record<string, string>;

type FieldDefinition = {
  key: string;
  label: string;
  type?: "date" | "number" | "textarea";
  placeholder?: string;
};

const EDIT_FIELDS: FieldDefinition[] = [
  { key: "receivedDate", label: "Received date", type: "date" },
  { key: "workOrder", label: "Work order", placeholder: "WO-1048" },
  { key: "finalDate", label: "Final date", type: "date" },
  { key: "planNumber", label: "Plan number", placeholder: "PLAN-204" },
  { key: "customerName", label: "Customer", placeholder: "Customer name" },
  { key: "customerPhone", label: "Phone", placeholder: "+1 555 000 0000" },
  { key: "customerEmail", label: "Email", placeholder: "customer@example.com" },
  { key: "city", label: "City", placeholder: "City" },
  { key: "projectTitle", label: "Project name", placeholder: "Project name" },
  { key: "welder", label: "Welder", placeholder: "Assign welder" },
  { key: "price", label: "Price", type: "number", placeholder: "0.00" },
  { key: "quantity", label: "Quantity", type: "number", placeholder: "0" },
  { key: "total", label: "Total", type: "number", placeholder: "0.00" },
  { key: "status", label: "Process / status", placeholder: "Design" },
  { key: "measurementStatus", label: "Measurement status", placeholder: "Pending" },
  { key: "priority", label: "Priority", placeholder: "Normal" },
  { key: "productionOwner", label: "Production owner", placeholder: "Assign owner" },
  { key: "material", label: "Material", placeholder: "Steel, aluminum..." },
  { key: "finish", label: "Finish", placeholder: "Powder coat..." },
  { key: "plannedInstallDate", label: "Planned install date", type: "date" },
  { key: "completionPercent", label: "Completion percent", type: "number", placeholder: "0" },
  { key: "blocker", label: "Blocker", placeholder: "No blocker" },
  { key: "productionNotes", label: "Production notes", type: "textarea", placeholder: "Notes for the shop floor" },
];

const EMPTY_FORM: FormState = Object.fromEntries(EDIT_FIELDS.map((field) => [field.key, ""]));

const LINE_EDIT_FIELDS: FieldDefinition[] = [
  { key: "nom", label: "Nom", placeholder: "Código o referencia" },
  { key: "startedDate", label: "Fecha IN", type: "date" },
  { key: "workOrder", label: "WO", placeholder: "106" },
  { key: "finalDate", label: "Fecha final", type: "date" },
  { key: "customerName", label: "Cliente", placeholder: "Cliente" },
  { key: "planNumber", label: "No Plano", placeholder: "Plano" },
  { key: "itemName", label: "Pieza", placeholder: "Nombre de la pieza" },
  { key: "welder", label: "Soldador", placeholder: "Soldador" },
  { key: "price", label: "Precio", type: "number", placeholder: "0.00" },
  { key: "quantity", label: "Cantidad", type: "number", placeholder: "0" },
  { key: "total", label: "Total", type: "number", placeholder: "0.00" },
  { key: "process", label: "Proceso", placeholder: "PROCESO" },
];

const statusTone: Record<string, string> = {
  pending: "border-[#806a45] bg-[#332b20] text-[#d9b878]",
  design: "border-[#586f7d] bg-[#243038] text-[#a5c2d0]",
  fabrication: "border-[#806a45] bg-[#332b20] text-[#d9b878]",
  welding: "border-[#8a5d4c] bg-[#352520] text-[#d99b80]",
  install: "border-[#55765d] bg-[#25332a] text-[#a9c7aa]",
  complete: "border-[#55765d] bg-[#25332a] text-[#a9c7aa]",
  blocked: "border-[#8a4743] bg-[#38201e] text-[#e49a91]",
};

function valueOf(value: ProjectValue): string {
  if (value === null || value === undefined) return "";
  return String(value);
}

function displayValue(value: ProjectValue, fallback = "—"): string {
  const text = valueOf(value).trim();
  return text || fallback;
}

function getCustomer(project: ProjectDossier): string {
  return displayValue(project.customer ?? project.customerName);
}

function getProjectName(project: ProjectDossier): string {
  return displayValue(project.projectTitle ?? project.projectName);
}

function getStatus(project: ProjectDossier): string {
  return displayValue(project.status ?? project.process, "Unassigned");
}

function getProjectField(project: ProjectDossier | null | undefined, key: string): ProjectValue {
  if (!project) return "";
  return (project as unknown as Record<string, ProjectValue>)[key];
}

function formatDate(value: ProjectValue): string {
  const text = valueOf(value);
  if (!text) return "—";
  const parsed = new Date(text);
  if (Number.isNaN(parsed.getTime())) return text;
  return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric" }).format(parsed);
}

function formatMoney(value: ProjectValue): string {
  const number = Number(value);
  if (!valueOf(value) || !Number.isFinite(number)) return "—";
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 2 }).format(number);
}

function formatSheetDate(value: ProjectValue): string {
  const text = valueOf(value);
  if (!text) return "";
  const parsed = new Date(text);
  if (Number.isNaN(parsed.getTime())) return text;
  return new Intl.DateTimeFormat("en-US", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(parsed);
}

function sheetWorkOrder(value: ProjectValue): string {
  const text = displayValue(value, "");
  return text.replace(/^WO[-\s]*/i, "").replace(/^0+(?=\d)/, "") || text;
}

function sheetMeasurement(value: ProjectValue): string {
  const text = displayValue(value, "MEDIR");
  return text.toLowerCase() === "pending" ? "MEDIR" : text.toUpperCase();
}

function sheetProcess(value: ProjectValue): string {
  const text = displayValue(value, "PROCESO");
  return ["new", "pending"].includes(text.toLowerCase()) ? "PROCESO" : text.toUpperCase();
}

function normalizeStatus(value: unknown): string {
  if (typeof value === "string") return value;
  if (value && typeof value === "object") {
    const record = value as Record<string, unknown>;
    return String(record.label ?? record.name ?? record.status ?? record.value ?? "");
  }
  return "";
}

function normalizeProject(value: unknown): ProjectDossier | null {
  if (!value || typeof value !== "object") return null;
  const record = value as Record<string, unknown>;
  const source = (
    record.item && typeof record.item === "object"
      ? record.item
      : record.project && typeof record.project === "object"
        ? record.project
        : record
  ) as Record<string, unknown>;
  if (source.id === undefined || source.id === null) return null;
  return source as ProjectDossier;
}

function normalizeProductionLine(value: unknown): ProductionLine | null {
  if (!value || typeof value !== "object") return null;
  const line = value as Record<string, unknown>;
  if (line.id === undefined || line.id === null) return null;
  return line as ProductionLine;
}

function normalizeProductionBoardRow(value: unknown): ProductionBoardRow | null {
  if (!value || typeof value !== "object") return null;
  const record = value as Record<string, unknown>;
  const dossier = normalizeProject(record.dossier);
  if (!dossier) return null;
  return {
    dossier,
    productionLine: normalizeProductionLine(record.productionLine),
  };
}

function lineFormFromProductionLine(line?: ProductionLine | null): LineFormState {
  return Object.fromEntries(
    LINE_EDIT_FIELDS.map((field) => {
      const value = valueOf(line ? (line as unknown as Record<string, ProjectValue>)[field.key] : "");
      return [field.key, field.type === "date" && value ? value.slice(0, 10) : value];
    }),
  );
}

function formFromProject(project?: ProjectDossier | null): FormState {
  return Object.fromEntries(
    EDIT_FIELDS.map((field) => {
      const sourceKey = field.key === "customerName" ? (project?.customer ?? project?.customerName) : getProjectField(project, field.key);
      const value = valueOf(sourceKey);
      return [field.key, field.type === "date" && value ? value.slice(0, 10) : value];
    }),
  );
}

async function readError(response: Response): Promise<string> {
  const payload = (await response.json().catch(() => null)) as { error?: string; message?: string } | null;
  return payload?.error ?? payload?.message ?? `Request failed (${response.status})`;
}

function StatusPill({ status }: { status: string }) {
  const tone = statusTone[status.toLowerCase().replaceAll(" ", "-")] ?? "border-[#5d574e] bg-[#292722] text-[#bdb4a6]";
  return (
    <span className={`inline-flex max-w-[130px] items-center truncate border px-2 py-1 text-[9px] font-bold uppercase tracking-[0.12em] ${tone}`} data-testid={`status-project-${status}`}>
      {status}
    </span>
  );
}

function FieldInput({
  field,
  value,
  onChange,
  compact = false,
}: {
  field: FieldDefinition;
  value: string;
  onChange: (value: string) => void;
  compact?: boolean;
}) {
  const inputClass = `w-full border border-[#4b463e] bg-[#1e1b18] text-[#f4ede3] outline-none transition-colors placeholder:text-[#716a5f] focus:border-[#c9a66b] ${compact ? "h-8 px-2 text-[11px]" : "h-9 px-2.5 text-[12px]"}`;
  return (
    <label className={field.type === "textarea" ? "sm:col-span-2" : ""}>
      <span className="mb-1.5 block text-[9px] font-bold uppercase tracking-[0.13em] text-[#8a8070]">{field.label}</span>
      {field.type === "textarea" ? (
        <textarea
          data-testid={`input-project-${field.key}`}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder={field.placeholder}
          rows={compact ? 2 : 3}
          className={`w-full resize-y border border-[#4b463e] bg-[#1e1b18] px-2.5 py-2 text-[12px] text-[#f4ede3] outline-none transition-colors placeholder:text-[#716a5f] focus:border-[#c9a66b]`}
        />
      ) : (
        <input
          data-testid={`input-project-${field.key}`}
          type={field.type ?? "text"}
          min={field.type === "number" ? 0 : undefined}
          max={field.key === "completionPercent" ? 100 : undefined}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder={field.placeholder}
          className={inputClass}
        />
      )}
    </label>
  );
}

function LoadingRows() {
  return (
    <div className="space-y-2 p-3" data-testid="project-board-loading" aria-label="Loading projects">
      {[0, 1, 2, 3, 4].map((row) => (
        <div key={row} className="h-11 animate-pulse border border-[#38342e] bg-[#292722]" />
      ))}
    </div>
  );
}

export default function ProjectProductionBoard({ onSessionExpired }: ProjectProductionBoardProps) {
  const [projects, setProjects] = useState<ProjectDossier[]>([]);
  const [productionRows, setProductionRows] = useState<ProductionBoardRow[]>([]);
  const [lineDrafts, setLineDrafts] = useState<Record<string, LineFormState>>({});
  const [statuses, setStatuses] = useState<string[]>([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [cityFilter, setCityFilter] = useState("");
  const [welderFilter, setWelderFilter] = useState("");
  const [startDateFilter, setStartDateFilter] = useState("");
  const [endDateFilter, setEndDateFilter] = useState("");
  const [onlyBlocked, setOnlyBlocked] = useState(false);
  const [onlyMissingFinalDate, setOnlyMissingFinalDate] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [lineSavingId, setLineSavingId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState<{ kind: "success" | "error"; text: string } | null>(null);
  const [selectedProject, setSelectedProject] = useState<ProjectDossier | null>(null);
  const [detail, setDetail] = useState<ProjectDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [editorOpen, setEditorOpen] = useState(false);
  const [quoteDialogOpen, setQuoteDialogOpen] = useState(false);
  const [quoteId, setQuoteId] = useState("");
  const [editorMode, setEditorMode] = useState<"create" | "edit">("edit");
  const [editorProject, setEditorProject] = useState<ProjectDossier | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [callNote, setCallNote] = useState("");
  const [loggingCall, setLoggingCall] = useState(false);

  const request = useCallback(
    async <T,>(path: string, init?: RequestInit): Promise<T> => {
      const response = await fetch(adminApiUrl(path), {
        credentials: "include",
        cache: "no-store",
        headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
        ...init,
      });
      if (response.status === 401) {
        onSessionExpired();
        throw new Error("SESSION_EXPIRED");
      }
      if (!response.ok) {
        const message = await readError(response);
        const failure = new Error(message);
        (failure as Error & { status?: number }).status = response.status;
        throw failure;
      }
      if (response.status === 204) return undefined as T;
      return (await response.json()) as T;
    },
    [onSessionExpired],
  );

  const loadBoard = useCallback(
    async (background = false) => {
      if (background) setRefreshing(true);
      else setLoading(true);
      setError("");
      try {
        const [payload, productionPayload] = await Promise.all([
          request<BoardResponse>("/project-dossiers?productionOnly=true"),
          request<{ items?: unknown[] }>("/project-dossiers/production-board"),
        ]);
        const items = Array.isArray(payload.items) ? payload.items.map(normalizeProject).filter((item): item is ProjectDossier => Boolean(item)) : [];
        const boardRows = Array.isArray(productionPayload.items)
          ? productionPayload.items.map(normalizeProductionBoardRow).filter((item): item is ProductionBoardRow => Boolean(item))
          : [];
        const apiStatuses = Array.isArray(payload.statuses) ? payload.statuses.map(normalizeStatus).filter(Boolean) : [];
        setProjects(items);
        setProductionRows(boardRows);
        setStatuses(Array.from(new Set([...apiStatuses, ...items.map(getStatus).filter((status) => status !== "Unassigned")])));
      } catch (loadError) {
        if (loadError instanceof Error && loadError.message === "SESSION_EXPIRED") return;
        setError("Could not load the production board. Check the connection and try again.");
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [request],
  );

  useEffect(() => {
    void loadBoard();
  }, [loadBoard]);

  useEffect(() => {
    setLineDrafts((current) => {
      const next = { ...current };
      for (const row of productionRows) {
        if (!row.productionLine) continue;
        const key = String(row.productionLine.id);
        if (!next[key]) next[key] = lineFormFromProductionLine(row.productionLine);
      }
      return next;
    });
  }, [productionRows]);

  const cityOptions = useMemo(
    () => Array.from(new Set(projects.map((project) => valueOf(project.city)).filter(Boolean))).sort((a, b) => a.localeCompare(b)),
    [projects],
  );

  const welderOptions = useMemo(
    () => Array.from(new Set(projects.map((project) => valueOf(project.welder)).filter(Boolean))).sort((a, b) => a.localeCompare(b)),
    [projects],
  );

  const filteredProjects = useMemo(() => {
    const query = search.trim().toLowerCase();
    return projects.filter((project) => {
      const matchesStatus = statusFilter === "all" || getStatus(project).toLowerCase() === statusFilter.toLowerCase();
      const receivedDate = valueOf(project.receivedDate).slice(0, 10);
      const matchesDateRange =
        (!startDateFilter || (receivedDate && receivedDate >= startDateFilter)) &&
        (!endDateFilter || (receivedDate && receivedDate <= endDateFilter));
      const haystack = [
        getCustomer(project),
        project.projectTitle ?? project.projectName,
        project.workOrder,
        project.planNumber,
        project.city,
        project.productionOwner,
        project.welder,
        project.material,
      ].map(valueOf).join(" ").toLowerCase();
      return (
        matchesStatus &&
        (!cityFilter || valueOf(project.city) === cityFilter) &&
        (!welderFilter || valueOf(project.welder) === welderFilter) &&
        matchesDateRange &&
        (!onlyBlocked || Boolean(valueOf(project.blocker).trim())) &&
        (!onlyMissingFinalDate || !valueOf(project.finalDate).trim()) &&
        (!query || haystack.includes(query))
      );
    });
  }, [projects, search, statusFilter, cityFilter, welderFilter, startDateFilter, endDateFilter, onlyBlocked, onlyMissingFinalDate]);

  const filteredProductionRows = useMemo(() => {
    const allowed = new Set(filteredProjects.map((project) => String(project.id)));
    return productionRows.filter((row) => allowed.has(String(row.dossier.id)) && row.productionLine);
  }, [filteredProjects, productionRows]);

  const openDetail = async (project: ProjectDossier) => {
    setSelectedProject(project);
    setDetail(project);
    setDetailLoading(true);
    try {
      const payload = await request<ProjectDetail | { item?: ProjectDetail }>("/project-dossiers/" + encodeURIComponent(String(project.id)));
      const loaded = normalizeProject(payload) as ProjectDetail | null;
      setDetail(loaded ? { ...loaded, calls: (payload as ProjectDetail).calls ?? [], files: (payload as ProjectDetail).files ?? [], activity: (payload as ProjectDetail).activity ?? [] } : project);
    } catch (loadError) {
      if (loadError instanceof Error && loadError.message === "SESSION_EXPIRED") return;
      setNotice({ kind: "error", text: "Could not load the project detail." });
    } finally {
      setDetailLoading(false);
    }
  };

  const openCreate = () => {
    setEditorMode("create");
    setEditorProject(null);
    setForm({ ...EMPTY_FORM });
    setEditorOpen(true);
    setNotice(null);
  };

  const openEdit = (project: ProjectDossier) => {
    setEditorMode("edit");
    setEditorProject(project);
    setForm(formFromProject(project));
    setEditorOpen(true);
    setNotice(null);
  };

  const createFromQuote = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmedQuoteId = quoteId.trim();
    if (!trimmedQuoteId) return;
    setSaving(true);
    setNotice(null);
    try {
      const result = await request<unknown>(`/project-dossiers/from-quote/${encodeURIComponent(trimmedQuoteId)}`, { method: "POST" });
      const created = normalizeProject(result);
      if (created) {
        setProjects((current) => [created, ...current.filter((item) => String(item.id) !== String(created.id))]);
        setStatuses((current) => Array.from(new Set([...current, getStatus(created)])));
        setQuoteDialogOpen(false);
        setQuoteId("");
        setNotice({ kind: "success", text: "Project loaded from quote." });
        void openDetail(created);
      } else {
        await loadBoard(true);
        setQuoteDialogOpen(false);
        setNotice({ kind: "success", text: "Quote project created. The board has been refreshed." });
      }
    } catch (quoteError) {
      if (quoteError instanceof Error && quoteError.message === "SESSION_EXPIRED") return;
      setNotice({ kind: "error", text: "Could not create a project from that quote." });
    } finally {
      setSaving(false);
    }
  };

  const updateForm = (key: string, value: string) => setForm((current) => ({ ...current, [key]: value }));

  const updateLineDraft = (lineId: number | string, key: string, value: string) => {
    const draftKey = String(lineId);
    setLineDrafts((current) => ({
      ...current,
      [draftKey]: { ...(current[draftKey] ?? lineFormFromProductionLine()), [key]: value },
    }));
  };

  const submitProject = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaving(true);
    setNotice(null);
    const payload: Record<string, string | number | null> = { ...form };
    for (const field of EDIT_FIELDS) {
      if (field.type === "number") payload[field.key] = form[field.key] === "" ? null : Number(form[field.key]);
      else if (field.type === "date") payload[field.key] = form[field.key] ? `${form[field.key]}T00:00:00.000Z` : null;
      else payload[field.key] = form[field.key].trim() || null;
    }

    try {
      if (editorMode === "create") {
        const result = await request<unknown>("/project-dossiers/manual", {
          method: "POST",
          body: JSON.stringify({ ...payload, source: "phone", status: payload.status || "approved" }),
        });
        const created = normalizeProject(result);
        if (created) {
          setProjects((current) => [created, ...current.filter((item) => String(item.id) !== String(created.id))]);
          setStatuses((current) => Array.from(new Set([...current, getStatus(created)])));
        } else {
          await loadBoard(true);
        }
        setEditorOpen(false);
        setNotice({ kind: "success", text: "Manual project created." });
      } else if (editorProject) {
        const result = await request<unknown>("/project-dossiers/" + encodeURIComponent(String(editorProject.id)), {
          method: "PATCH",
          body: JSON.stringify({ ...payload, updatedAt: editorProject.updatedAt ?? null }),
        });
        const updated = normalizeProject(result) ?? { ...editorProject, ...payload };
        setProjects((current) => current.map((item) => String(item.id) === String(updated.id) ? updated : item));
        setSelectedProject((current) => current && String(current.id) === String(updated.id) ? updated : current);
        setDetail((current) => current && String(current.id) === String(updated.id) ? { ...current, ...updated } : current);
        setEditorOpen(false);
        setNotice({ kind: "success", text: "Project changes saved." });
      }
    } catch (saveError) {
      if (saveError instanceof Error && saveError.message === "SESSION_EXPIRED") return;
      const status = (saveError as Error & { status?: number }).status;
      setNotice({
        kind: "error",
        text: status === 409
          ? "This project changed in another session. Close the editor, refresh, and review the latest values before saving."
          : "Could not save the project. Your edits are still in the form.",
      });
    } finally {
      setSaving(false);
    }
  };

  const saveProductionLine = async (row: ProductionBoardRow) => {
    const line = row.productionLine;
    if (!line) return;
    const draft = lineDrafts[String(line.id)] ?? lineFormFromProductionLine(line);
    setLineSavingId(String(line.id));
    setNotice(null);
    const payload: Record<string, string | number | null> = {};
    for (const field of LINE_EDIT_FIELDS) {
      if (field.type === "number") payload[field.key] = draft[field.key] === "" ? null : Number(draft[field.key]);
      else if (field.type === "date") payload[field.key] = draft[field.key] ? `${draft[field.key]}T00:00:00.000Z` : null;
      else payload[field.key] = draft[field.key]?.trim() || null;
    }
    payload.updatedAt = valueOf(row.dossier.updatedAt) || null;
    try {
      await request(`/project-dossiers/production-lines/${encodeURIComponent(String(line.id))}`, {
        method: "PATCH",
        body: JSON.stringify(payload),
      });
      setNotice({ kind: "success", text: "Línea actualizada. El expediente y Google Sheets recibirán los cambios." });
      await loadBoard(true);
      if (selectedProject && String(selectedProject.id) === String(row.dossier.id)) {
        await openDetail(row.dossier);
      }
    } catch (saveError) {
      if (saveError instanceof Error && saveError.message === "SESSION_EXPIRED") return;
      const status = (saveError as Error & { status?: number }).status;
      setNotice({
        kind: "error",
        text: status === 409
          ? "El expediente cambió en otra sesión. Actualiza la tabla antes de guardar."
          : "No se pudo guardar la línea de producción.",
      });
    } finally {
      setLineSavingId(null);
    }
  };

  const submitCall = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selectedProject || !callNote.trim()) return;
    setLoggingCall(true);
    try {
      const call = await request<ProjectCall>("/project-dossiers/" + encodeURIComponent(String(selectedProject.id)) + "/calls", {
        method: "POST",
          body: JSON.stringify({ outcome: "answered", summary: callNote.trim() }),
      });
      setDetail((current) => current ? { ...current, calls: [call, ...(current.calls ?? [])] } : current);
      setCallNote("");
      setNotice({ kind: "success", text: "Call logged." });
    } catch (callError) {
      if (callError instanceof Error && callError.message === "SESSION_EXPIRED") return;
      setNotice({ kind: "error", text: "Could not log the call." });
    } finally {
      setLoggingCall(false);
    }
  };

  return (
    <div className="space-y-4" data-testid="project-production-board">
      <section className="border border-[#c9a66b]/45 bg-[#292722] p-4 sm:p-5">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
          <div>
            <div className="flex items-center gap-2 text-[#c9a66b]">
              <Hammer className="h-4 w-4" strokeWidth={1.6} />
              <p className="font-mono text-[9px] font-bold uppercase tracking-[0.24em]">Production control</p>
            </div>
            <h2 className="mt-2 text-2xl font-medium tracking-[-0.04em] text-[#f4ede3]">Project dossiers</h2>
            <p className="mt-1 max-w-2xl text-[11px] leading-5 text-[#8a8070]">La tabla resume los expedientes y el detalle importado de Google Sheets. Abre cualquier cliente para ver su expediente completo y guarda cambios desde cualquiera de las dos tablas.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => void loadBoard(true)} disabled={refreshing || loading} className="inline-flex h-9 items-center gap-2 border border-[#5d574e] px-3 text-[9px] font-bold uppercase tracking-[0.15em] text-[#c9a66b] hover:border-[#c9a66b] disabled:opacity-50" data-testid="button-refresh-projects">
              <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} strokeWidth={1.7} /> Refresh
            </button>
            <button type="button" onClick={openCreate} className="inline-flex h-9 items-center gap-2 bg-[#c9a66b] px-3 text-[9px] font-bold uppercase tracking-[0.15em] text-[#1a1714] hover:bg-[#e0bf83]" data-testid="button-create-manual-project">
              <Plus className="h-3.5 w-3.5" strokeWidth={2} /> New manual project
            </button>
            <button type="button" onClick={() => { setQuoteDialogOpen(true); setNotice(null); }} className="inline-flex h-9 items-center gap-2 border border-[#5d574e] px-3 text-[9px] font-bold uppercase tracking-[0.15em] text-[#bdb4a6] hover:border-[#c9a66b] hover:text-[#c9a66b]" data-testid="button-create-from-quote">
              <FileText className="h-3.5 w-3.5" strokeWidth={1.7} /> From quote
            </button>
          </div>
        </div>
        <div className="mt-5 border-t border-[#38342e] pt-4">
          <div className="grid gap-2 lg:grid-cols-[minmax(220px,1fr)_170px_170px_170px]">
          <label className="relative block">
            <span className="sr-only">Search projects</span>
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#716a5f]" strokeWidth={1.8} />
            <input data-testid="input-search-projects" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search customer, work order, plan..." className="h-9 w-full border border-[#4b463e] bg-[#1e1b18] pl-8 pr-3 text-[11px] text-[#f4ede3] outline-none placeholder:text-[#716a5f] focus:border-[#c9a66b]" />
          </label>
          <label className="relative block">
            <span className="sr-only">Filter by status</span>
            <SlidersHorizontal className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#716a5f]" strokeWidth={1.8} />
            <select data-testid="select-project-status" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} className="h-9 w-full appearance-none border border-[#4b463e] bg-[#1e1b18] pl-8 pr-7 text-[11px] text-[#f4ede3] outline-none focus:border-[#c9a66b]">
              <option value="all">All statuses</option>
              {statuses.map((status) => <option key={status} value={status}>{status}</option>)}
            </select>
            <ChevronRight className="pointer-events-none absolute right-2 top-1/2 h-3 w-3 -translate-y-1/2 rotate-90 text-[#716a5f]" />
          </label>
          <select data-testid="select-project-city" value={cityFilter} onChange={(event) => setCityFilter(event.target.value)} className="h-9 w-full border border-[#4b463e] bg-[#1e1b18] px-3 text-[11px] text-[#f4ede3] outline-none focus:border-[#c9a66b]">
            <option value="">All cities</option>
            {cityOptions.map((city) => <option key={city} value={city}>{city}</option>)}
          </select>
          <select data-testid="select-project-welder" value={welderFilter} onChange={(event) => setWelderFilter(event.target.value)} className="h-9 w-full border border-[#4b463e] bg-[#1e1b18] px-3 text-[11px] text-[#f4ede3] outline-none focus:border-[#c9a66b]">
            <option value="">All welders</option>
            {welderOptions.map((welder) => <option key={welder} value={welder}>{welder}</option>)}
          </select>
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-2">
            <label className="inline-flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.1em] text-[#8a8070]">
              <span>Received from</span>
              <input type="date" value={startDateFilter} onChange={(event) => setStartDateFilter(event.target.value)} className="h-8 border border-[#4b463e] bg-[#1e1b18] px-2 text-[10px] text-[#f4ede3] outline-none focus:border-[#c9a66b]" data-testid="input-project-start-date" />
            </label>
            <label className="inline-flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.1em] text-[#8a8070]">
              <span>to</span>
              <input type="date" value={endDateFilter} onChange={(event) => setEndDateFilter(event.target.value)} className="h-8 border border-[#4b463e] bg-[#1e1b18] px-2 text-[10px] text-[#f4ede3] outline-none focus:border-[#c9a66b]" data-testid="input-project-end-date" />
            </label>
            <label className="inline-flex h-8 items-center gap-2 border border-[#4b463e] px-2 text-[10px] font-bold uppercase tracking-[0.1em] text-[#8a8070]">
              <input type="checkbox" checked={onlyBlocked} onChange={(event) => setOnlyBlocked(event.target.checked)} />
              With blocker
            </label>
            <label className="inline-flex h-8 items-center gap-2 border border-[#4b463e] px-2 text-[10px] font-bold uppercase tracking-[0.1em] text-[#8a8070]">
              <input type="checkbox" checked={onlyMissingFinalDate} onChange={(event) => setOnlyMissingFinalDate(event.target.checked)} />
              Missing final date
            </label>
            <div className="ml-auto flex items-center gap-2">
              <div className="flex items-center justify-end border border-[#38342e] px-3 font-mono text-[9px] uppercase tracking-[0.13em] text-[#8a8070]" data-testid="text-project-count">
                {filteredProjects.length} of {projects.length} projects · {filteredProductionRows.length} lines
              </div>
              <button
                type="button"
                onClick={() => {
                  setSearch("");
                  setStatusFilter("all");
                  setCityFilter("");
                  setWelderFilter("");
                  setStartDateFilter("");
                  setEndDateFilter("");
                  setOnlyBlocked(false);
                  setOnlyMissingFinalDate(false);
                }}
                className="inline-flex h-8 items-center gap-1.5 border border-[#5d574e] px-2.5 text-[9px] font-bold uppercase tracking-[0.1em] text-[#bdb4a6] hover:border-[#c9a66b] hover:text-[#c9a66b]"
                data-testid="button-clear-project-filters"
              >
                <X className="h-3 w-3" /> Clear
              </button>
            </div>
          </div>
        </div>
      </section>

      {notice && (
        <div role="status" data-testid={`project-board-notice-${notice.kind}`} className={`flex items-start justify-between gap-3 border px-3 py-2.5 text-[11px] ${notice.kind === "success" ? "border-[#55765d]/70 bg-[#25332a] text-[#a9c7aa]" : "border-[#8a4743]/70 bg-[#38201e] text-[#e49a91]"}`}>
          <span>{notice.text}</span>
          <button type="button" onClick={() => setNotice(null)} className="shrink-0 text-current opacity-75 hover:opacity-100" aria-label="Dismiss message" data-testid="button-dismiss-project-notice"><X className="h-3.5 w-3.5" /></button>
        </div>
      )}

      {error && (
        <div role="alert" data-testid="project-board-error" className="flex flex-col justify-between gap-3 border border-[#8a4743]/70 bg-[#38201e] px-4 py-3 text-[11px] text-[#e49a91] sm:flex-row sm:items-center">
          <span>{error}</span>
          <button type="button" onClick={() => void loadBoard()} className="self-start font-bold uppercase tracking-[0.12em] text-[#f1a49c] hover:text-[#f4ede3] sm:self-auto" data-testid="button-retry-projects">Retry</button>
        </div>
      )}

      <section className="overflow-hidden border border-[#aab6af] bg-[#f6f8f7] shadow-[0_12px_30px_rgba(0,0,0,0.18)]" aria-label="Production projects">
        {loading ? <LoadingRows /> : filteredProjects.length === 0 ? (
          <div className="px-5 py-16 text-center" data-testid="project-board-empty">
            <FileText className="mx-auto h-6 w-6 text-[#716a5f]" strokeWidth={1.4} />
            <p className="mt-3 text-[12px] font-semibold text-[#f4ede3]">{projects.length === 0 ? "No project dossiers yet." : "No projects match this view."}</p>
            <p className="mx-auto mt-1 max-w-sm text-[11px] leading-5 text-[#8a8070]">{projects.length === 0 ? "Create a manual project to start the production record." : "Clear the search or choose a different status."}</p>
            {projects.length === 0 && <button type="button" onClick={openCreate} className="mt-5 inline-flex items-center gap-2 border border-[#c9a66b] px-3 py-2 text-[9px] font-bold uppercase tracking-[0.14em] text-[#c9a66b] hover:bg-[#332b20]" data-testid="button-empty-create-project"><Plus className="h-3.5 w-3.5" /> Create project</button>}
          </div>
        ) : (
          <div className="overflow-x-auto">
             <table className="w-full min-w-[1420px] border-collapse text-left font-mono">
              <thead>
                <tr className="border-b border-[#29493d] bg-[#4c705f]">
                  {["", "Fecha IN", "WO", "Fecha final", "Cliente", "No Plano", "Nombre", "Soldador", "Precio", "Cantidad", "Total", "Proceso", "Columna 2", "Prioridad", "Responsable", "Material", "Acabado", "Instalación", "Avance", "Bloqueo", "Notas"].map((heading, headingIndex) => (
                    <th key={`${heading}-${headingIndex}`} scope="col" className={`whitespace-nowrap border-r border-[#769486] px-2 py-2 text-[9px] font-bold uppercase tracking-[0.06em] text-[#f3f7f4] ${headingIndex === 0 ? "w-9 text-center" : ""}`}>
                      <span className="inline-flex items-center gap-1">{heading || "#"}{headingIndex > 0 && <Filter className="h-2.5 w-2.5 opacity-80" strokeWidth={2.2} />}</span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filteredProjects.map((project, index) => {
                  const completion = Math.max(0, Math.min(100, Number(project.completionPercent) || 0));
                  return (
                    <tr key={String(project.id)} className="group border-b border-[#cbd4cf] bg-[#f7f9f8] transition-colors hover:bg-[#e7efea]" data-testid={`row-project-${project.id}`}>
                      <td className="border-r border-[#cbd4cf] px-2 py-2 text-center text-[10px] text-[#7c8982]">{index + 1}</td>
                      <td className="whitespace-nowrap border-r border-[#cbd4cf] px-2 py-2 text-[10px] text-[#26332e]">{formatSheetDate(project.receivedDate)}</td>
                      <td className="whitespace-nowrap border-r border-[#cbd4cf] px-2 py-2 text-[10px] font-semibold text-[#26332e]">{sheetWorkOrder(project.workOrder)}</td>
                      <td className="whitespace-nowrap border-r border-[#cbd4cf] px-2 py-2 text-[10px] text-[#26332e]">{formatSheetDate(project.finalDate)}</td>
                      <td className="max-w-[150px] border-r border-[#cbd4cf] px-2 py-2">
                        <button type="button" onClick={() => void openDetail(project)} className="block max-w-full text-left" data-testid={`button-open-project-${project.id}`}>
                          <span className="block truncate text-[10px] font-semibold text-[#26332e] hover:text-[#386951]">{getCustomer(project)}</span>
                        </button>
                      </td>
                      <td className="whitespace-nowrap border-r border-[#cbd4cf] px-2 py-2 text-[10px] text-[#26332e]">{displayValue(project.planNumber)}</td>
                      <td className="max-w-[190px] border-r border-[#cbd4cf] px-2 py-2">
                        <button type="button" onClick={() => void openDetail(project)} className="block max-w-full text-left" data-testid={`button-open-project-name-${project.id}`}>
                          <span className="block truncate text-[10px] font-semibold text-[#26332e] hover:text-[#386951]">{getProjectName(project)}</span>
                        </button>
                      </td>
                      <td className="whitespace-nowrap border-r border-[#cbd4cf] px-2 py-2 text-[10px] text-[#26332e]">{displayValue(project.welder)}</td>
                      <td className="whitespace-nowrap border-r border-[#cbd4cf] px-2 py-2 text-right text-[10px] text-[#26332e]">{formatMoney(project.price)}</td>
                      <td className="whitespace-nowrap border-r border-[#cbd4cf] px-2 py-2 text-right text-[10px] text-[#26332e]">{displayValue(project.quantity)}</td>
                      <td className="whitespace-nowrap border-r border-[#cbd4cf] px-2 py-2 text-right text-[10px] text-[#26332e]">{formatMoney(project.total)}</td>
                      <td className="border-r border-[#cbd4cf] px-2 py-2"><span className="inline-flex rounded-[4px] bg-[#b62f2f] px-2 py-1 text-[9px] font-bold uppercase tracking-[0.04em] text-white">{sheetProcess(project.status ?? project.process)}</span></td>
                      <td className="whitespace-nowrap px-2 py-2 text-[10px] font-semibold uppercase text-[#26332e]">{sheetMeasurement(project.measurementStatus)}</td>
                      <td className="whitespace-nowrap border-l border-[#cbd4cf] px-2 py-2 text-[10px] font-semibold uppercase text-[#26332e]">{displayValue(project.priority)}</td>
                      <td className="whitespace-nowrap border-l border-[#cbd4cf] px-2 py-2 text-[10px] text-[#26332e]">{displayValue(project.productionOwner)}</td>
                      <td className="whitespace-nowrap border-l border-[#cbd4cf] px-2 py-2 text-[10px] text-[#26332e]">{displayValue(project.material)}</td>
                      <td className="whitespace-nowrap border-l border-[#cbd4cf] px-2 py-2 text-[10px] text-[#26332e]">{displayValue(project.finish)}</td>
                      <td className="whitespace-nowrap border-l border-[#cbd4cf] px-2 py-2 text-[10px] text-[#26332e]">{formatSheetDate(project.plannedInstallDate)}</td>
                      <td className="whitespace-nowrap border-l border-[#cbd4cf] px-2 py-2 text-[10px] text-[#26332e]">{completion}%</td>
                      <td className="max-w-[160px] border-l border-[#cbd4cf] px-2 py-2 text-[10px] text-[#a52e2e]"><span className="block truncate">{displayValue(project.blocker, "")}</span></td>
                      <td className="max-w-[220px] border-l border-[#cbd4cf] px-2 py-2 text-[10px] text-[#26332e]"><span className="block truncate">{displayValue(project.productionNotes, "")}</span></td>
                    </tr>
                  );
                })}
              </tbody>
             </table>
             {filteredProductionRows.length > 0 && (
               <div className="border-t-4 border-[#29493d] bg-[#edf2ef]">
                 <div className="flex items-center justify-between gap-3 border-b border-[#cbd4cf] px-3 py-3">
                   <div>
                     <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#386951]">Detalle de fabricación importado</p>
                     <p className="mt-1 text-[10px] text-[#617069]">Cada fila corresponde a una línea real de la hoja. Guardar actualiza la línea, recalcula el expediente y devuelve el cambio a Google Sheets.</p>
                   </div>
                   <span className="shrink-0 font-mono text-[9px] uppercase tracking-[0.12em] text-[#617069]">{filteredProductionRows.length} líneas</span>
                 </div>
                 <table className="w-full min-w-[1760px] border-collapse text-left font-mono">
                   <thead>
                     <tr className="border-b border-[#29493d] bg-[#4c705f] text-white">
                       {["#", "Expediente", "NOM", "Fecha IN", "WO", "Fecha final", "Cliente", "No Plano", "Pieza", "Soldador", "Precio", "Cantidad", "Total", "Proceso", "Guardar"].map((heading) => (
                         <th key={heading} className="whitespace-nowrap border-r border-[#769486] px-2 py-2 text-[9px] font-bold uppercase tracking-[0.05em]">{heading}</th>
                       ))}
                     </tr>
                   </thead>
                   <tbody>
                     {filteredProductionRows.map((row, index) => {
                       const line = row.productionLine;
                       if (!line) return null;
                       const draft = lineDrafts[String(line.id)] ?? lineFormFromProductionLine(line);
                       const inputClass = "h-8 min-w-[86px] border border-[#b7c4bc] bg-white px-1.5 text-[10px] text-[#26332e] outline-none focus:border-[#386951]";
                       return (
                         <tr key={String(line.id)} className="border-b border-[#cbd4cf] bg-white text-[#26332e] hover:bg-[#e7efea]">
                           <td className="border-r border-[#cbd4cf] px-2 py-2 text-center text-[#7c8982]">{index + 1}</td>
                           <td className="max-w-[150px] border-r border-[#cbd4cf] px-2 py-2">
                             <button type="button" onClick={() => void openDetail(row.dossier)} className="block max-w-full text-left" data-testid={`button-open-line-dossier-${line.id}`}>
                               <span className="block truncate text-[10px] font-semibold text-[#386951]">{getCustomer(row.dossier)}</span>
                               <span className="mt-0.5 block truncate text-[9px] text-[#617069]">WO {sheetWorkOrder(row.dossier.workOrder)}</span>
                             </button>
                           </td>
                           {LINE_EDIT_FIELDS.map((field) => (
                             <td key={field.key} className="border-r border-[#cbd4cf] px-2 py-2">
                               <input
                                 type={field.type ?? "text"}
                                 min={field.type === "number" ? 0 : undefined}
                                 value={draft[field.key] ?? ""}
                                 onChange={(event) => updateLineDraft(line.id, field.key, event.target.value)}
                                 className={`${inputClass} ${field.key === "itemName" ? "min-w-[150px]" : ""} ${field.key === "customerName" ? "min-w-[140px]" : ""} ${field.key === "process" ? "min-w-[110px]" : ""}`}
                                 placeholder={field.placeholder}
                               />
                             </td>
                           ))}
                           <td className="px-2 py-2">
                             <button type="button" onClick={() => void saveProductionLine(row)} disabled={lineSavingId === String(line.id)} className="inline-flex h-8 items-center gap-1.5 bg-[#386951] px-2.5 text-[9px] font-bold uppercase tracking-[0.08em] text-white hover:bg-[#29493d] disabled:opacity-50" data-testid={`button-save-production-line-${line.id}`}>
                               {lineSavingId === String(line.id) ? <LoaderCircle className="h-3 w-3 animate-spin" /> : <Check className="h-3 w-3" />} Guardar
                             </button>
                           </td>
                         </tr>
                       );
                     })}
                   </tbody>
                 </table>
               </div>
             )}
          </div>
        )}
      </section>

      {editorOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-[#0f0d0b]/80 p-0 backdrop-blur-[2px] sm:items-center sm:p-5" role="dialog" aria-modal="true" aria-labelledby="project-editor-title" data-testid="project-editor-dialog">
          <div className="max-h-[94dvh] w-full max-w-3xl overflow-y-auto border border-[#5d574e] bg-[#242321] shadow-2xl shadow-black/50">
            <div className="sticky top-0 z-10 flex items-center justify-between border-b border-[#38342e] bg-[#242321] px-4 py-4 sm:px-5">
              <div>
                <p className="font-mono text-[9px] font-bold uppercase tracking-[0.2em] text-[#c9a66b]">{editorMode === "create" ? "Manual intake" : "Production edit"}</p>
                <h2 id="project-editor-title" className="mt-1 text-lg font-medium text-[#f4ede3]">{editorMode === "create" ? "Create project dossier" : `Edit ${displayValue(editorProject?.workOrder, "project")}`}</h2>
              </div>
              <button type="button" onClick={() => setEditorOpen(false)} className="flex h-8 w-8 items-center justify-center text-[#8a8070] hover:text-[#f4ede3]" aria-label="Close project editor" data-testid="button-close-project-editor"><X className="h-4 w-4" /></button>
            </div>
            <form onSubmit={submitProject} className="p-4 sm:p-5">
              <div className="grid gap-4 sm:grid-cols-2">
                {EDIT_FIELDS.map((field) => <FieldInput key={field.key} field={field} value={form[field.key] ?? ""} onChange={(value) => updateForm(field.key, value)} />)}
              </div>
              <div className="mt-5 flex flex-col-reverse justify-end gap-2 border-t border-[#38342e] pt-4 sm:flex-row">
                <button type="button" onClick={() => setEditorOpen(false)} className="h-9 border border-[#4b463e] px-4 text-[9px] font-bold uppercase tracking-[0.14em] text-[#bdb4a6] hover:border-[#8a8070] hover:text-[#f4ede3]" data-testid="button-cancel-project-edit">Cancel</button>
                <button type="submit" disabled={saving} className="inline-flex h-9 items-center justify-center gap-2 bg-[#c9a66b] px-4 text-[9px] font-bold uppercase tracking-[0.14em] text-[#1a1714] hover:bg-[#e0bf83] disabled:cursor-wait disabled:opacity-60" data-testid="button-save-project">
                  {saving && <LoaderCircle className="h-3.5 w-3.5 animate-spin" />} {saving ? "Saving..." : editorMode === "create" ? "Create project" : "Save changes"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {quoteDialogOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0f0d0b]/80 p-4 backdrop-blur-[2px]" role="dialog" aria-modal="true" aria-labelledby="quote-project-title" data-testid="quote-project-dialog">
          <form onSubmit={createFromQuote} className="w-full max-w-md border border-[#5d574e] bg-[#242321] p-5 shadow-2xl shadow-black/50">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="font-mono text-[9px] font-bold uppercase tracking-[0.2em] text-[#c9a66b]">Quote intake</p>
                <h2 id="quote-project-title" className="mt-1 text-lg font-medium text-[#f4ede3]">Create from quote</h2>
                <p className="mt-1 text-[11px] leading-5 text-[#8a8070]">Use the quote identifier to create or retrieve its production dossier.</p>
              </div>
              <button type="button" onClick={() => setQuoteDialogOpen(false)} className="flex h-8 w-8 shrink-0 items-center justify-center text-[#8a8070] hover:text-[#f4ede3]" aria-label="Close quote project dialog" data-testid="button-close-quote-project"><X className="h-4 w-4" /></button>
            </div>
            <label className="mt-5 block">
              <span className="mb-1.5 block text-[9px] font-bold uppercase tracking-[0.13em] text-[#8a8070]">Quote ID</span>
              <input autoFocus data-testid="input-quote-id" value={quoteId} onChange={(event) => setQuoteId(event.target.value)} placeholder="e.g. 1048" className="h-10 w-full border border-[#4b463e] bg-[#1e1b18] px-3 text-[12px] text-[#f4ede3] outline-none placeholder:text-[#716a5f] focus:border-[#c9a66b]" />
            </label>
            <div className="mt-5 flex justify-end gap-2 border-t border-[#38342e] pt-4">
              <button type="button" onClick={() => setQuoteDialogOpen(false)} className="h-9 border border-[#4b463e] px-4 text-[9px] font-bold uppercase tracking-[0.14em] text-[#bdb4a6] hover:border-[#8a8070] hover:text-[#f4ede3]" data-testid="button-cancel-quote-project">Cancel</button>
              <button type="submit" disabled={saving || !quoteId.trim()} className="inline-flex h-9 items-center gap-2 bg-[#c9a66b] px-4 text-[9px] font-bold uppercase tracking-[0.14em] text-[#1a1714] hover:bg-[#e0bf83] disabled:opacity-60" data-testid="button-submit-quote-project">{saving && <LoaderCircle className="h-3.5 w-3.5 animate-spin" />} Create dossier</button>
            </div>
          </form>
        </div>
      )}

      {selectedProject && (
        <div className="fixed inset-0 z-40 flex justify-end bg-[#0f0d0b]/70 backdrop-blur-[2px]" role="dialog" aria-modal="true" aria-labelledby="project-detail-title" data-testid="project-detail-dialog">
          <aside className="h-full w-full max-w-xl overflow-y-auto border-l border-[#5d574e] bg-[#242321] shadow-2xl shadow-black/50">
            <div className="sticky top-0 z-10 flex items-start justify-between border-b border-[#38342e] bg-[#242321] px-5 py-5">
              <div>
                <p className="font-mono text-[9px] font-bold uppercase tracking-[0.2em] text-[#c9a66b]">Project dossier</p>
                <h2 id="project-detail-title" className="mt-1 text-xl font-medium tracking-[-0.03em] text-[#f4ede3]">{getCustomer(detail ?? selectedProject)}</h2>
                <p className="mt-1 text-[11px] text-[#8a8070]">{getProjectName(detail ?? selectedProject)} · {displayValue((detail ?? selectedProject).workOrder)}</p>
              </div>
              <button type="button" onClick={() => { setSelectedProject(null); setDetail(null); }} className="flex h-8 w-8 items-center justify-center text-[#8a8070] hover:text-[#f4ede3]" aria-label="Close project detail" data-testid="button-close-project-detail"><X className="h-4 w-4" /></button>
            </div>
            <div className="space-y-5 p-5">
              {detailLoading ? <div className="space-y-2" data-testid="project-detail-loading">{[0, 1, 2].map((item) => <div key={item} className="h-16 animate-pulse border border-[#38342e] bg-[#292722]" />)}</div> : (
                <>
                  <div className="flex items-center justify-between border border-[#38342e] bg-[#1e1b18] px-3 py-3">
                    <div><p className="font-mono text-[9px] uppercase tracking-[0.14em] text-[#716a5f]">Current status</p><div className="mt-2"><StatusPill status={getStatus(detail ?? selectedProject)} /></div></div>
                    <button type="button" onClick={() => openEdit(detail ?? selectedProject)} className="border border-[#c9a66b] px-3 py-2 text-[9px] font-bold uppercase tracking-[0.13em] text-[#c9a66b] hover:bg-[#332b20]" data-testid="button-detail-edit-project">Edit production fields</button>
                  </div>
                  <section className="border border-[#38342e] bg-[#1e1b18] p-4">
                    <div className="flex items-center gap-2"><CalendarDays className="h-3.5 w-3.5 text-[#c9a66b]" /><p className="font-mono text-[9px] font-bold uppercase tracking-[0.17em] text-[#c9a66b]">Production snapshot</p></div>
                    <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-4">
                      {[
                        ["Received date", formatDate((detail ?? selectedProject).receivedDate)],
                        ["Final date", formatDate((detail ?? selectedProject).finalDate)],
                        ["Plan number", displayValue((detail ?? selectedProject).planNumber)],
                        ["Welder", displayValue((detail ?? selectedProject).welder)],
                        ["Owner", displayValue((detail ?? selectedProject).productionOwner)],
                        ["Material", displayValue((detail ?? selectedProject).material)],
                        ["Finish", displayValue((detail ?? selectedProject).finish)],
                        ["Install date", formatDate((detail ?? selectedProject).plannedInstallDate)],
                        ["Measurements", displayValue((detail ?? selectedProject).measurementStatus)],
                        ["Priority", displayValue((detail ?? selectedProject).priority)],
                      ].map(([label, value]) => <div key={label}><dt className="text-[9px] uppercase tracking-[0.12em] text-[#716a5f]">{label}</dt><dd className="mt-1 text-[11px] text-[#f4ede3]">{value}</dd></div>)}
                    </dl>
                    <div className="mt-5 border-t border-[#38342e] pt-4"><div className="flex justify-between text-[10px]"><span className="text-[#8a8070]">Completion</span><span className="font-mono text-[#c9a66b]">{Math.max(0, Math.min(100, Number((detail ?? selectedProject).completionPercent) || 0))}%</span></div><div className="mt-2 h-2 bg-[#38342e]"><div className="h-full bg-[#c9a66b]" style={{ width: `${Math.max(0, Math.min(100, Number((detail ?? selectedProject).completionPercent) || 0))}%` }} /></div></div>
                    {displayValue((detail ?? selectedProject).blocker, "") && <div className="mt-4 flex gap-2 border-l-2 border-[#b84b43] bg-[#38201e] px-3 py-2.5 text-[11px] text-[#e49a91]"><AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" /><span>{displayValue((detail ?? selectedProject).blocker)}</span></div>}
                    {displayValue((detail ?? selectedProject).productionNotes, "") && <div className="mt-4 border-t border-[#38342e] pt-4"><p className="text-[9px] uppercase tracking-[0.12em] text-[#716a5f]">Production notes</p><p className="mt-1 whitespace-pre-wrap text-[11px] leading-5 text-[#bdb4a6]">{displayValue((detail ?? selectedProject).productionNotes)}</p></div>}
                  </section>
                  <section className="border border-[#38342e] bg-[#1e1b18] p-4">
                    <div className="flex items-center gap-2"><Phone className="h-3.5 w-3.5 text-[#c9a66b]" /><p className="font-mono text-[9px] font-bold uppercase tracking-[0.17em] text-[#c9a66b]">Call log</p></div>
                    <form onSubmit={submitCall} className="mt-4 flex gap-2">
                      <label className="sr-only" htmlFor="project-call-note">Call note</label>
                      <input id="project-call-note" data-testid="input-project-call-note" value={callNote} onChange={(event) => setCallNote(event.target.value)} placeholder="Add a call note..." className="h-9 min-w-0 flex-1 border border-[#4b463e] bg-[#242321] px-2.5 text-[11px] text-[#f4ede3] outline-none placeholder:text-[#716a5f] focus:border-[#c9a66b]" />
                      <button type="submit" disabled={loggingCall || !callNote.trim()} className="inline-flex h-9 items-center gap-1.5 border border-[#c9a66b] px-3 text-[9px] font-bold uppercase tracking-[0.12em] text-[#c9a66b] hover:bg-[#332b20] disabled:opacity-50" data-testid="button-log-project-call">{loggingCall ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />} Log call</button>
                    </form>
                    <div className="mt-4 space-y-2">
                      {(detail?.calls ?? []).length === 0 ? <p className="border border-dashed border-[#4b463e] px-3 py-5 text-center text-[10px] text-[#716a5f]" data-testid="project-calls-empty">No calls logged for this project.</p> : (detail?.calls ?? []).map((call, index) => <div key={String(call.id ?? index)} className="border-l-2 border-[#5d574e] px-3 py-2"><p className="text-[11px] leading-5 text-[#bdb4a6]">{displayValue(call.note ?? call.body ?? call.summary)}</p><p className="mt-1 font-mono text-[9px] uppercase tracking-[0.1em] text-[#716a5f]">{formatDate(call.calledAt ?? call.createdAt)} · {displayValue(call.createdBy, "Admin")}</p></div>)}
                    </div>
                  </section>
                  <section className="border border-[#38342e] bg-[#1e1b18] p-4">
                    <p className="font-mono text-[9px] font-bold uppercase tracking-[0.17em] text-[#c9a66b]">Files and activity</p>
                    <div className="mt-3 space-y-2">
                      {(detail?.files ?? []).map((file, index) => <div key={String(file.id ?? index)} className="flex items-center gap-2 text-[10px] text-[#bdb4a6]"><FileText className="h-3.5 w-3.5 text-[#8a8070]" /><span>{displayValue(file.name ?? file.filename)}</span></div>)}
                      {(detail?.activity ?? []).slice(0, 6).map((entry, index) => <div key={String(entry.id ?? index)} className="border-t border-[#38342e] pt-2 text-[10px] text-[#8a8070]"><span className="text-[#bdb4a6]">{displayValue(entry.action ?? entry.description)}</span><span className="ml-2 font-mono text-[9px]">{formatDate(entry.createdAt)}</span></div>)}
                      {(detail?.files ?? []).length === 0 && (detail?.activity ?? []).length === 0 && <p className="text-[10px] text-[#716a5f]">No files or activity recorded.</p>}
                    </div>
                  </section>
                </>
              )}
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}