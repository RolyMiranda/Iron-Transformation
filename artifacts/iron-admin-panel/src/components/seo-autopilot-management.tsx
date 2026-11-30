import { useCallback, useEffect, useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  ArrowDownToLine,
  Check,
  ChevronRight,
  CircleDot,
  Clock3,
  FileSearch,
  FileText,
  Globe2,
  GitBranch,
  History as HistoryIcon,
  KeyRound,
  LoaderCircle,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  ShieldCheck,
  Sparkles,
  Target,
  X,
} from "lucide-react";
import { adminApiUrl } from "@/lib/admin-api";
import { Badge } from "@workspace/iron-transformation-design-system/components/ui/badge";
import { Button } from "@workspace/iron-transformation-design-system/components/ui/button";
import { Card, CardContent } from "@workspace/iron-transformation-design-system/components/ui/card";
import { Input } from "@workspace/iron-transformation-design-system/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@workspace/iron-transformation-design-system/components/ui/select";
import { Skeleton } from "@workspace/iron-transformation-design-system/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@workspace/iron-transformation-design-system/components/ui/tabs";
import { Textarea } from "@workspace/iron-transformation-design-system/components/ui/textarea";
import {
  getGetSiteContentPageAdminQueryKey,
  getListSeoContentDraftsQueryKey,
  getListSiteContentPagesQueryKey,
  useApproveSeoContentDraft,
  useCreateSeoContentDraft,
  useGetSiteContentPageAdmin,
  useListSeoContentDrafts,
  useListSiteContentPages,
  usePublishSeoContentDraft,
  useRollbackSeoContentDraft,
  useUpdateSeoContentDraft,
} from "@workspace/api-client-react";
import type {
  SeoContentDraft,
  SeoContentDraftInput,
  SeoContentDraftUpdate,
  SiteContentPageSummary,
} from "@workspace/api-client-react";

type SeoPage = {
  slug: string;
  pageTitle: string;
  metaTitle: string | null;
  metaDescription: string | null;
  keywords: string | null;
  ogTitle: string | null;
  ogDescription: string | null;
  ogImage: string | null;
  canonical: string | null;
  robotsDirective: string | null;
  schemaMarkup: string | null;
  h1: string | null;
  customNotes: string | null;
  updatedAt: string | null;
  path: string;
  category: string;
};

type AgentSettings = {
  autonomyMode?: string | null;
  scanFrequency: "manual" | "daily" | "weekly" | "monthly";
  targetServices: string[] | null;
  targetCities: string[] | null;
  targetKeywords: string[] | null;
  competitors: string[] | null;
  aiRules: string | null;
};

type AgentRun = {
  id: number;
  status: string;
  sourceStatus: string | null;
  summary: string | null;
  pagesScanned: number | null;
  competitorsScanned: number | null;
  recommendationsCreated: number | null;
  startedAt: string;
  completedAt: string | null;
};

type Recommendation = {
  id: number;
  runId: number | null;
  status: string;
  riskLevel: string | null;
  kind: string;
  pageSlug: string | null;
  field: string | null;
  title: string;
  rationale: string;
  currentValue: string | null;
  proposedValue: string | null;
  evidence: Record<string, unknown> | null;
  createdAt: string;
  reviewedAt: string | null;
  appliedAt: string | null;
};

type KeywordTarget = {
  id: number;
  keyword: string;
  language: "en" | "es";
  intent: "commercial" | "local" | "informational" | "brand";
  serviceSlug: string | null;
  city: string | null;
  pageSlug: string;
  priority: "high" | "medium";
  role: "primary" | "supporting";
  source: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  path: string;
  pageTitle: string;
};

type KeywordStrategy = {
  rankingSource?: string;
  targetCount?: number;
  targets?: KeywordTarget[];
  pages?: Array<{
    pageSlug: string;
    path: string;
    pageTitle: string;
    pageType: string;
    plannedKeywords: string[];
    missingKeywords: string[];
    conflictCount: number;
    languages: Array<{ language: string; count: number; primaryCount: number; needsCoverage: boolean }>;
  }>;
  conflicts?: Array<{ keyword: string; pageSlugs: string[]; severity: string; message: string }>;
  proposals?: Recommendation[];
};

type TargetForm = {
  id?: number;
  keyword: string;
  language: "en" | "es";
  intent: KeywordTarget["intent"];
  priority: KeywordTarget["priority"];
  role: KeywordTarget["role"];
  pageSlug: string;
  serviceSlug: string;
  city: string;
};

type DraftEditor = {
  title: string;
  contentJson: string;
  evidenceText: string;
  seoTitleEn: string;
  seoTitleEs: string;
  seoDescriptionEn: string;
  seoDescriptionEs: string;
};

const PAGE_FIELDS: Array<{ key: keyof SeoPage; label: string; multiline?: boolean }> = [
  { key: "pageTitle", label: "Nombre de página" },
  { key: "metaTitle", label: "Meta title" },
  { key: "metaDescription", label: "Meta description", multiline: true },
  { key: "keywords", label: "Keywords guía", multiline: true },
  { key: "ogTitle", label: "Open Graph title" },
  { key: "ogDescription", label: "Open Graph description", multiline: true },
  { key: "ogImage", label: "Open Graph image" },
  { key: "canonical", label: "Canonical URL" },
  { key: "robotsDirective", label: "Robots directive" },
  { key: "h1", label: "H1" },
  { key: "schemaMarkup", label: "Schema markup (JSON-LD)", multiline: true },
  { key: "customNotes", label: "Notas internas", multiline: true },
];

const fieldInputClass = "border-border bg-background text-xs text-foreground placeholder:text-muted-foreground focus-visible:ring-primary";
const panelClass = "border-border bg-card shadow-none";

async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(adminApiUrl(path), {
    ...init,
    credentials: "include",
    cache: "no-store",
    headers: {
      ...(init?.body ? { "Content-Type": "application/json" } : {}),
      ...init?.headers,
    },
  });
  if (!response.ok) {
    const body = (await response.json().catch(() => ({}))) as { error?: string };
    const error = new Error(body.error || `Request failed (${response.status})`);
    (error as Error & { status?: number }).status = response.status;
    throw error;
  }
  if (response.status === 204) return undefined as T;
  return response.json() as Promise<T>;
}

function textList(value: string): string[] {
  return value.split(/\r?\n/).map((item) => item.trim()).filter(Boolean);
}

function dateLabel(value?: string | null): string {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
}

function apiErrorStatus(value: unknown): number | undefined {
  return value && typeof value === "object" && "status" in value
    ? Number((value as { status?: unknown }).status)
    : undefined;
}

function apiErrorMessage(value: unknown): string {
  if (value && typeof value === "object" && "data" in value) {
    const data = (value as { data?: unknown }).data;
    if (data && typeof data === "object" && "error" in data) {
      const message = (data as { error?: unknown }).error;
      if (typeof message === "string" && message.trim()) return message;
    }
  }
  return value instanceof Error ? value.message : "No se pudo completar la operación.";
}

function statusClass(status: string): string {
  if (["approved", "applied", "published", "completed", "success"].includes(status)) return "border-chart-3/60 bg-chart-3/10 text-chart-3";
  if (["rejected", "failed", "error"].includes(status)) return "border-destructive/60 bg-destructive/10 text-destructive";
  return "border-primary/50 bg-muted text-primary";
}

function ErrorNotice({ message, retry }: { message: string; retry?: () => void }) {
  return (
    <div className="flex flex-col gap-3 border border-destructive/60 bg-destructive/10 px-4 py-3 text-xs text-destructive sm:flex-row sm:items-center sm:justify-between" role="alert">
      <span className="flex items-start gap-2"><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />{message}</span>
      {retry && <Button type="button" variant="outline" size="sm" onClick={retry} className="border-destructive/60 text-destructive">Reintentar</Button>}
    </div>
  );
}

function SeoLoading() {
  return (
    <div className="space-y-4" aria-label="Cargando SEO">
      <Skeleton className="h-20 w-full bg-muted" />
      <div className="grid gap-3 lg:grid-cols-[260px_1fr]">
        <Skeleton className="h-72 w-full bg-muted" />
        <Skeleton className="h-72 w-full bg-muted" />
      </div>
      <Skeleton className="h-28 w-full bg-muted" />
    </div>
  );
}

export default function SeoAutopilotManagement({ onSessionExpired }: { onSessionExpired: () => void }) {
  const queryClient = useQueryClient();
  const siteContentPagesQuery = useListSiteContentPages();
  const eligibleContentPages = useMemo(
    () => (siteContentPagesQuery.data ?? []).filter((page) => page.configured && page.isActive),
    [siteContentPagesQuery.data],
  );
  const [draftPageSlug, setDraftPageSlug] = useState("");
  const draftListQuery = useListSeoContentDrafts(undefined, {
    query: { queryKey: getListSeoContentDraftsQueryKey() },
  });
  const pageAdminQuery = useGetSiteContentPageAdmin(draftPageSlug, {
    query: {
      enabled: Boolean(draftPageSlug),
      queryKey: getGetSiteContentPageAdminQueryKey(draftPageSlug),
    },
  });
  const createDraftMutation = useCreateSeoContentDraft();
  const updateDraftMutation = useUpdateSeoContentDraft();
  const approveDraftMutation = useApproveSeoContentDraft();
  const publishDraftMutation = usePublishSeoContentDraft();
  const rollbackDraftMutation = useRollbackSeoContentDraft();
  const [pages, setPages] = useState<SeoPage[]>([]);
  const [settings, setSettings] = useState<AgentSettings | null>(null);
  const [runs, setRuns] = useState<AgentRun[]>([]);
  const [recommendations, setRecommendations] = useState<Recommendation[]>([]);
  const [strategy, setStrategy] = useState<KeywordStrategy | null>(null);
  const [activeTab, setActiveTab] = useState("inventory");
  const [selectedSlug, setSelectedSlug] = useState("");
  const [pageSearch, setPageSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [sessionExpired, setSessionExpired] = useState(false);
  const [busyKey, setBusyKey] = useState("");
  const [notice, setNotice] = useState("");
  const [settingsDraft, setSettingsDraft] = useState<AgentSettings | null>(null);
  const [targetForm, setTargetForm] = useState<TargetForm | null>(null);
  const [suggestionPage, setSuggestionPage] = useState("");
  const [suggestionLanguage, setSuggestionLanguage] = useState<"en" | "es">("en");
  const [suggestions, setSuggestions] = useState<Recommendation[]>([]);
  const [draftEditor, setDraftEditor] = useState<DraftEditor | null>(null);
  const [selectedDraftId, setSelectedDraftId] = useState<number | null>(null);
  const [draftEditorDirty, setDraftEditorDirty] = useState(false);
  const [draftError, setDraftError] = useState("");
  const [draftNotice, setDraftNotice] = useState("");
  const [draftBusyAction, setDraftBusyAction] = useState("");

  const handleError = useCallback((reason: unknown) => {
    if (reason instanceof Error && (reason as Error & { status?: number }).status === 401) {
      setSessionExpired(true);
      onSessionExpired();
      return;
    }
    setError(reason instanceof Error ? reason.message : "No se pudo completar la operación.");
  }, [onSessionExpired]);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError("");
    setNotice("");
    try {
      const [pageRows, agentSettings, runRows, recRows, keywordData] = await Promise.all([
        requestJson<SeoPage[]>("/seo/pages"),
        requestJson<AgentSettings>("/seo/agent/settings"),
        requestJson<AgentRun[]>("/seo/agent/runs"),
        requestJson<Recommendation[]>("/seo/agent/recommendations"),
        requestJson<KeywordStrategy>("/seo/keyword-strategy"),
      ]);
      setPages(Array.isArray(pageRows) ? pageRows : []);
      setSettings(agentSettings);
      setSettingsDraft({ ...agentSettings, autonomyMode: "suggest" });
      setRuns(Array.isArray(runRows) ? runRows : []);
      setRecommendations(Array.isArray(recRows) ? recRows : []);
      setStrategy(keywordData ?? {});
      setSelectedSlug((current) => current && pageRows.some((page) => page.slug === current) ? current : pageRows[0]?.slug ?? "");
      setSuggestionPage((current) => current || pageRows[0]?.slug || "");
    } catch (reason) {
      handleError(reason);
    } finally {
      setLoading(false);
    }
  }, [handleError]);

  useEffect(() => { void loadAll(); }, [loadAll]);

  const selectedPage = useMemo(() => pages.find((page) => page.slug === selectedSlug) ?? null, [pages, selectedSlug]);
  const visiblePages = useMemo(() => {
    const query = pageSearch.trim().toLowerCase();
    return query ? pages.filter((page) => `${page.pageTitle} ${page.path} ${page.slug}`.toLowerCase().includes(query)) : pages;
  }, [pageSearch, pages]);
  const targets = strategy?.targets ?? [];
  const activeTargets = targets.filter((target) => target.isActive);
  const proposals = strategy?.proposals ?? [];
  const draftRows = draftListQuery.data ?? [];
  const visibleDrafts = useMemo(
    () => draftPageSlug ? draftRows.filter((draft) => draft.pageSlug === draftPageSlug) : draftRows,
    [draftPageSlug, draftRows],
  );
  const selectedDraft = draftRows.find((draft) => draft.id === selectedDraftId) ?? null;
  const latestDraftVersion = useMemo(() => {
    const versions = new Map<string, number>();
    for (const draft of draftRows) versions.set(draft.pageSlug, Math.max(versions.get(draft.pageSlug) ?? 0, draft.version));
    return versions;
  }, [draftRows]);
  const selectedDraftIsLatest = selectedDraft
    ? latestDraftVersion.get(selectedDraft.pageSlug) === selectedDraft.version
    : false;
  const draftPageConfiguredActive = eligibleContentPages.some((page) => page.slug === draftPageSlug);

  useEffect(() => {
    if (eligibleContentPages.length === 0) {
      if (draftPageSlug) setDraftPageSlug("");
      return;
    }
    if (!eligibleContentPages.some((page) => page.slug === draftPageSlug)) {
      setDraftPageSlug(eligibleContentPages[0].slug);
      setDraftEditor(null);
      setSelectedDraftId(null);
      setDraftEditorDirty(false);
    }
  }, [draftPageSlug, eligibleContentPages]);

  useEffect(() => {
    const queryError = siteContentPagesQuery.error ?? draftListQuery.error ?? pageAdminQuery.error;
    if (!queryError) return;
    if (apiErrorStatus(queryError) === 401) {
      setSessionExpired(true);
      onSessionExpired();
    }
  }, [siteContentPagesQuery.error, draftListQuery.error, pageAdminQuery.error, onSessionExpired]);

  const refreshDraftWorkflow = async (pageSlug = draftPageSlug) => {
    const invalidations = [
      queryClient.invalidateQueries({ queryKey: getListSeoContentDraftsQueryKey() }),
      queryClient.invalidateQueries({ queryKey: getListSiteContentPagesQueryKey() }),
    ];
    if (pageSlug) invalidations.push(queryClient.invalidateQueries({ queryKey: getGetSiteContentPageAdminQueryKey(pageSlug) }));
    await Promise.all(invalidations);
  };

  const handleDraftError = (reason: unknown) => {
    if (apiErrorStatus(reason) === 401) {
      setSessionExpired(true);
      onSessionExpired();
      return;
    }
    setDraftError(apiErrorMessage(reason));
    setDraftNotice("");
  };

  const openDraftForEditing = (draft: SeoContentDraft) => {
    if (draftEditorDirty && !window.confirm("Hay cambios locales sin guardar. ¿Descartarlos y abrir esta versión?")) return;
    setSelectedDraftId(draft.id);
    setDraftEditor({
      title: draft.title,
      contentJson: JSON.stringify(draft.content ?? {}, null, 2),
      evidenceText: draft.evidence.join("\n"),
      seoTitleEn: draft.seoTitleEn ?? "",
      seoTitleEs: draft.seoTitleEs ?? "",
      seoDescriptionEn: draft.seoDescriptionEn ?? "",
      seoDescriptionEs: draft.seoDescriptionEs ?? "",
    });
    setDraftEditorDirty(false);
    setDraftError("");
    setDraftNotice("");
  };

  const startNewDraftVersion = (sourceDraft?: SeoContentDraft) => {
    const page = pageAdminQuery.data?.page;
    if (!draftPageConfiguredActive || !page || !pageAdminQuery.data?.configured || !page.isActive) {
      setDraftError("Selecciona una página configurada y activa en Páginas del sitio antes de crear una versión.");
      return;
    }
    if (draftEditorDirty && !window.confirm("Hay cambios locales sin guardar. ¿Descartarlos y empezar una nueva versión?")) return;
    const priorVersion = latestDraftVersion.get(draftPageSlug);
    setSelectedDraftId(null);
    setDraftEditor({
      title: `Versión editorial ${priorVersion ? priorVersion + 1 : 1} · ${sourceDraft?.title ?? page.nameEn}`,
      contentJson: JSON.stringify(sourceDraft?.content ?? page.content ?? {}, null, 2),
      evidenceText: sourceDraft?.evidence.join("\n") ?? "",
      seoTitleEn: sourceDraft?.seoTitleEn ?? page.seoTitleEn ?? "",
      seoTitleEs: sourceDraft?.seoTitleEs ?? page.seoTitleEs ?? "",
      seoDescriptionEn: sourceDraft?.seoDescriptionEn ?? page.seoDescriptionEn ?? "",
      seoDescriptionEs: sourceDraft?.seoDescriptionEs ?? page.seoDescriptionEs ?? "",
    });
    setDraftEditorDirty(true);
    setDraftError("");
    setDraftNotice("Nueva versión local iniciada desde el contenido configurado actual. Guarda el borrador para crear su registro.");
  };

  const updateDraftEditor = (field: keyof DraftEditor, value: string) => {
    setDraftEditor((current) => current ? { ...current, [field]: value } : current);
    setDraftEditorDirty(true);
    setDraftError("");
    setDraftNotice("");
  };

  const parseDraftContent = (source: string): Record<string, unknown> => {
    let value: unknown;
    try {
      value = JSON.parse(source);
    } catch {
      throw new Error("El contenido debe ser JSON válido antes de guardar.");
    }
    if (!value || typeof value !== "object" || Array.isArray(value)) {
      throw new Error("El contenido debe ser un objeto JSON, no una lista ni un valor simple.");
    }
    return value as Record<string, unknown>;
  };

  const saveEditorialDraft = async () => {
    if (!draftEditor || !draftPageConfiguredActive) return;
    const evidence = textList(draftEditor.evidenceText);
    if (!draftEditor.title.trim()) {
      setDraftError("Escribe un título para esta versión.");
      return;
    }
    if (evidence.length < 1 || evidence.length > 20 || evidence.some((note) => note.length < 4 || note.length > 1000)) {
      setDraftError("Incluye de 1 a 20 notas de evidencia. Cada nota debe tener entre 4 y 1000 caracteres.");
      return;
    }
    let content: Record<string, unknown>;
    try {
      content = parseDraftContent(draftEditor.contentJson);
    } catch (reason) {
      setDraftError(reason instanceof Error ? reason.message : "JSON inválido.");
      return;
    }
    setDraftBusyAction("save");
    setDraftError("");
    setDraftNotice("");
    const editable = {
      title: draftEditor.title.trim(),
      content,
      seoTitleEn: draftEditor.seoTitleEn.trim() || null,
      seoTitleEs: draftEditor.seoTitleEs.trim() || null,
      seoDescriptionEn: draftEditor.seoDescriptionEn.trim() || null,
      seoDescriptionEs: draftEditor.seoDescriptionEs.trim() || null,
      evidence,
    };
    try {
      const saved = selectedDraftId
        ? await updateDraftMutation.mutateAsync({ id: selectedDraftId, data: editable satisfies SeoContentDraftUpdate })
        : await createDraftMutation.mutateAsync({ data: { pageSlug: draftPageSlug, ...editable } satisfies SeoContentDraftInput });
      setSelectedDraftId(saved.id);
      setDraftEditor({
        title: saved.title,
        contentJson: JSON.stringify(saved.content, null, 2),
        evidenceText: saved.evidence.join("\n"),
        seoTitleEn: saved.seoTitleEn ?? "",
        seoTitleEs: saved.seoTitleEs ?? "",
        seoDescriptionEn: saved.seoDescriptionEn ?? "",
        seoDescriptionEs: saved.seoDescriptionEs ?? "",
      });
      setDraftEditorDirty(false);
      await refreshDraftWorkflow(saved.pageSlug);
      setDraftNotice(`Borrador v${saved.version} guardado. Aún requiere aprobación explícita.`);
    } catch (reason) {
      handleDraftError(reason);
    } finally {
      setDraftBusyAction("");
    }
  };

  const approveEditorialDraft = async (draft: SeoContentDraft) => {
    if (draft.status !== "draft" || draft.evidence.length < 1 || draftEditorDirty) return;
    setDraftBusyAction(`approve-${draft.id}`);
    setDraftError("");
    setDraftNotice("");
    try {
      const approved = await approveDraftMutation.mutateAsync({ id: draft.id });
      await refreshDraftWorkflow(approved.pageSlug);
      setDraftNotice(`Versión v${approved.version} aprobada. La publicación sigue siendo una acción separada.`);
    } catch (reason) {
      handleDraftError(reason);
    } finally {
      setDraftBusyAction("");
    }
  };

  const publishEditorialDraft = async (draft: SeoContentDraft) => {
    if (draft.status !== "approved" || latestDraftVersion.get(draft.pageSlug) !== draft.version) return;
    setDraftBusyAction(`publish-${draft.id}`);
    setDraftError("");
    setDraftNotice("");
    try {
      const published = await publishDraftMutation.mutateAsync({ id: draft.id });
      await refreshDraftWorkflow(published.pageSlug);
      setDraftNotice(`Versión v${published.version} publicada explícitamente.`);
    } catch (reason) {
      handleDraftError(reason);
    } finally {
      setDraftBusyAction("");
    }
  };

  const rollbackEditorialDraft = async (draft: SeoContentDraft) => {
    if (draft.status !== "published") return;
    if (!window.confirm(`¿Revertir la versión publicada v${draft.version} de ${draft.pageSlug}? El servidor solo la revertirá si el contenido actual coincide con el hash publicado.`)) return;
    setDraftBusyAction(`rollback-${draft.id}`);
    setDraftError("");
    setDraftNotice("");
    try {
      const rolledBack = await rollbackDraftMutation.mutateAsync({ id: draft.id });
      await refreshDraftWorkflow(rolledBack.pageSlug);
      setDraftNotice(`Publicación v${rolledBack.version} revertida explícitamente.`);
    } catch (reason) {
      handleDraftError(reason);
    } finally {
      setDraftBusyAction("");
    }
  };

  const runRequest = async <T,>(key: string, fn: () => Promise<T>, success?: (result: T) => void | Promise<void>, message?: string) => {
    setBusyKey(key);
    setError("");
    setNotice("");
    try {
      const result = await fn();
      await success?.(result);
      if (message) setNotice(message);
      return result;
    } catch (reason) {
      handleError(reason);
      return undefined;
    } finally {
      setBusyKey("");
    }
  };

  const savePage = async () => {
    if (!selectedPage) return;
    const body = Object.fromEntries(PAGE_FIELDS.map(({ key }) => [key, selectedPage[key] || null]));
    const updated = await runRequest<Partial<SeoPage>>("page", () => requestJson("/seo/page", {
      method: "PATCH",
      body: JSON.stringify({ slug: selectedPage.slug, ...body }),
    }), (result) => {
      setPages((current) => current.map((page) => page.slug === selectedPage.slug ? { ...page, ...result } : page));
    }, "Metadata guardada. La publicación del sitio no se ejecuta desde esta acción.");
    return updated;
  };

  const saveSettings = async () => {
    if (!settingsDraft) return;
    const body = {
      autonomyMode: "suggest",
      scanFrequency: settingsDraft.scanFrequency,
      targetServices: settingsDraft.targetServices ?? [],
      targetCities: settingsDraft.targetCities ?? [],
      targetKeywords: settingsDraft.targetKeywords ?? [],
      competitors: settingsDraft.competitors ?? [],
      aiRules: settingsDraft.aiRules ?? null,
    };
    await runRequest<AgentSettings>("settings", () => requestJson("/seo/agent/settings", {
      method: "PATCH",
      body: JSON.stringify(body),
    }), (result) => {
      setSettings({ ...result, autonomyMode: "suggest" });
      setSettingsDraft({ ...result, autonomyMode: "suggest" });
    }, "Configuración guardada en modo de sugerencias.");
  };

  const runAudit = async () => {
    await runRequest("audit", () => requestJson<AgentRun>("/seo/agent/run", { method: "POST" }), async () => {
      const [newRuns, newRecommendations] = await Promise.all([
        requestJson<AgentRun[]>("/seo/agent/runs"),
        requestJson<Recommendation[]>("/seo/agent/recommendations"),
      ]);
      setRuns(newRuns);
      setRecommendations(newRecommendations);
    }, "Auditoría manual completada. Revisa la evidencia antes de aprobar cambios.");
  };

  const changeRecommendationStatus = async (item: Recommendation, status: "approved" | "rejected") => {
    await runRequest(`recommendation-${item.id}`, () => requestJson(`/seo/agent/recommendations/${item.id}/status`, {
      method: "PATCH",
      body: JSON.stringify({ status }),
    }), (updated: Recommendation) => setRecommendations((current) => current.map((row) => row.id === item.id ? updated : row)), status === "approved" ? "Recomendación aprobada. Aún requiere una acción explícita para aplicarse." : "Recomendación rechazada.");
  };

  const applyRecommendation = async (item: Recommendation) => {
    if (item.status !== "approved") return;
    await runRequest(`recommendation-${item.id}`, () => requestJson(`/seo/agent/recommendations/${item.id}/apply`, { method: "POST" }), async () => {
      const [newRecommendations, pageRows] = await Promise.all([
        requestJson<Recommendation[]>("/seo/agent/recommendations"),
        requestJson<SeoPage[]>("/seo/pages"),
      ]);
      setRecommendations(newRecommendations);
      setPages(pageRows);
    }, "Cambio aplicado y verificado por el servidor.");
  };

  const rollbackRecommendation = async (item: Recommendation) => {
    await runRequest(`recommendation-${item.id}`, () => requestJson(`/seo/agent/recommendations/${item.id}/rollback`, { method: "POST" }), async () => {
      const [newRecommendations, pageRows] = await Promise.all([
        requestJson<Recommendation[]>("/seo/agent/recommendations"),
        requestJson<SeoPage[]>("/seo/pages"),
      ]);
      setRecommendations(newRecommendations);
      setPages(pageRows);
    }, "Cambio revertido.");
  };

  const saveTarget = async () => {
    if (!targetForm) return;
    const payload = {
      keyword: targetForm.keyword.trim(),
      language: targetForm.language,
      intent: targetForm.intent,
      priority: targetForm.priority,
      role: targetForm.role,
      pageSlug: targetForm.pageSlug,
      serviceSlug: targetForm.serviceSlug.trim() || null,
      city: targetForm.city.trim() || null,
    };
    if (payload.keyword.length < 2 || !payload.pageSlug) {
      setError("Indica una keyword de al menos 2 caracteres y una página objetivo.");
      return;
    }
    const endpoint = targetForm.id ? `/seo/keyword-targets/${targetForm.id}` : "/seo/keyword-targets";
    await runRequest("target", () => requestJson(endpoint, {
      method: targetForm.id ? "PATCH" : "POST",
      body: JSON.stringify(payload),
    }), async () => {
      setTargetForm(null);
      const next = await requestJson<KeywordStrategy>("/seo/keyword-strategy");
      setStrategy(next);
    }, targetForm.id ? "Keyword actualizada." : "Keyword agregada.");
  };

  const deactivateTarget = async (target: KeywordTarget) => {
    if (!window.confirm(`¿Desactivar la keyword “${target.keyword}”?`)) return;
    await runRequest(`target-${target.id}`, () => requestJson(`/seo/keyword-targets/${target.id}`, { method: "DELETE" }), async () => {
      setStrategy(await requestJson<KeywordStrategy>("/seo/keyword-strategy"));
    }, "Keyword desactivada. El registro se conserva.");
  };

  const generateSuggestions = async () => {
    if (!suggestionPage) return;
    await runRequest("suggestions", async () => {
      const result = await requestJson<{ suggestions: Recommendation[] }>("/seo/keyword-targets/suggestions", {
        method: "POST",
        body: JSON.stringify({ pageSlug: suggestionPage, language: suggestionLanguage, count: 8 }),
      });
      setSuggestions(result.suggestions ?? []);
      return result;
    }, undefined, "Propuestas generadas con contexto de página. Revisa antes de guardar.");
  };

  const saveProposal = async (proposal: Recommendation) => {
    await runRequest(`proposal-${proposal.id}`, () => requestJson(`/seo/keyword-targets/proposals/${proposal.id}/save`, { method: "POST" }), async () => {
      setSuggestions((current) => current.filter((row) => row.id !== proposal.id));
      setStrategy(await requestJson<KeywordStrategy>("/seo/keyword-strategy"));
    }, "Propuesta guardada como keyword objetivo.");
  };

  const pageTextValue = (field: keyof SeoPage) => {
    const value = selectedPage?.[field];
    return typeof value === "string" ? value : "";
  };

  if (loading) return <SeoLoading />;
  if (sessionExpired) return <ErrorNotice message="La sesión administrativa expiró. Inicia sesión nuevamente para continuar." />;

  return (
    <section className="space-y-4" data-testid="seo-autopilot-management">
      <Card className={panelClass}>
        <CardContent className="p-4 sm:p-5">
          <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
            <div className="flex items-start gap-3">
              <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center border border-primary/40 bg-muted text-primary">
                <Search className="h-4 w-4" />
              </div>
              <div>
                <p className="font-mono text-[9px] font-bold uppercase tracking-[0.18em] text-primary">SEO Autopilot · espacio interno</p>
                <h2 className="mt-1 text-lg font-semibold tracking-tight text-foreground sm:text-xl">Inventario, auditoría y estrategia</h2>
                <p className="mt-1 max-w-2xl text-xs leading-5 text-muted-foreground">Evidencia del catálogo y del análisis configurado. No hay una fuente conectada de posiciones o tráfico; los cambios públicos requieren revisión y aplicación explícitas.</p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="outline" className="border-primary/50 text-primary"><ShieldCheck className="mr-1 h-3 w-3" /> Revisión manual</Badge>
              <Button type="button" variant="outline" size="sm" onClick={() => void loadAll()} disabled={busyKey !== ""} data-testid="button-refresh-seo">
                <RefreshCw className="h-3.5 w-3.5" /> Actualizar
              </Button>
            </div>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-2 border-t border-border pt-4 sm:grid-cols-4">
            {[
              ["Páginas", String(pages.length), <Globe2 key="p" className="h-3.5 w-3.5" />],
              ["Objetivos activos", String(activeTargets.length), <Target key="t" className="h-3.5 w-3.5" />],
              ["Pendientes revisión", String(recommendations.filter((item) => item.status === "pending").length), <CircleDot key="r" className="h-3.5 w-3.5" />],
              ["Última auditoría", dateLabel(runs[0]?.startedAt), <Clock3 key="d" className="h-3.5 w-3.5" />],
            ].map(([label, value, icon]) => (
              <div key={String(label)} className="border-l border-border pl-3 first:border-l-0 first:pl-0">
                <div className="flex items-center gap-1.5 text-[9px] font-bold uppercase tracking-[0.12em] text-muted-foreground">{icon}{label}</div>
                <div className="mt-1 truncate font-mono text-[11px] text-foreground" data-testid={`text-seo-summary-${String(label).toLowerCase().replaceAll(" ", "-")}`}>{value}</div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {error && <ErrorNotice message={error} retry={() => { setError(""); void loadAll(); }} />}
      {notice && <div className="flex items-start gap-2 border border-chart-3/60 bg-chart-3/10 px-4 py-3 text-xs text-chart-3" role="status"><Check className="mt-0.5 h-4 w-4 shrink-0" />{notice}</div>}

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="h-auto w-full justify-start gap-1 overflow-x-auto rounded-none border-b border-border bg-transparent p-0">
          <TabsTrigger value="inventory" className="rounded-none border-b-2 border-transparent px-3 py-2 text-[10px] font-bold uppercase tracking-[0.12em] text-muted-foreground data-[state=active]:border-primary data-[state=active]:bg-transparent data-[state=active]:text-primary data-[state=active]:shadow-none"><FileSearch className="mr-1.5 h-3.5 w-3.5" />Páginas</TabsTrigger>
          <TabsTrigger value="agent" className="rounded-none border-b-2 border-transparent px-3 py-2 text-[10px] font-bold uppercase tracking-[0.12em] text-muted-foreground data-[state=active]:border-primary data-[state=active]:bg-transparent data-[state=active]:text-primary data-[state=active]:shadow-none"><Sparkles className="mr-1.5 h-3.5 w-3.5" />Agente</TabsTrigger>
          <TabsTrigger value="keywords" className="rounded-none border-b-2 border-transparent px-3 py-2 text-[10px] font-bold uppercase tracking-[0.12em] text-muted-foreground data-[state=active]:border-primary data-[state=active]:bg-transparent data-[state=active]:text-primary data-[state=active]:shadow-none"><KeyRound className="mr-1.5 h-3.5 w-3.5" />Keywords</TabsTrigger>
          <TabsTrigger value="drafts" className="rounded-none border-b-2 border-transparent px-3 py-2 text-[10px] font-bold uppercase tracking-[0.12em] text-muted-foreground data-[state=active]:border-primary data-[state=active]:bg-transparent data-[state=active]:text-primary data-[state=active]:shadow-none"><FileText className="mr-1.5 h-3.5 w-3.5" />Borradores editoriales</TabsTrigger>
        </TabsList>

        <TabsContent value="inventory" className="mt-4">
          {pages.length === 0 ? (
            <Card className={panelClass}><CardContent className="p-8 text-center">
              <Globe2 className="mx-auto h-6 w-6 text-muted-foreground" /><h3 className="mt-3 text-sm font-semibold text-foreground">Inventario vacío</h3>
              <p className="mt-1 text-xs text-muted-foreground">La API no devolvió páginas SEO para esta sesión.</p>
            </CardContent></Card>
          ) : (
            <div className="grid gap-3 lg:grid-cols-3">
              <Card className={panelClass}>
                <CardContent className="p-3">
                  <div className="relative mb-3">
                    <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
                    <Input value={pageSearch} onChange={(event) => setPageSearch(event.target.value)} placeholder="Buscar por nombre o ruta" className={`pl-9 ${fieldInputClass}`} aria-label="Buscar página SEO" data-testid="input-search-seo-pages" />
                  </div>
                  <div className="max-h-96 space-y-1 overflow-y-auto">
                    {visiblePages.map((page) => (
                      <button key={page.slug} type="button" onClick={() => setSelectedSlug(page.slug)} className={`w-full border px-3 py-2.5 text-left transition-colors ${selectedSlug === page.slug ? "border-primary/60 bg-muted" : "border-transparent hover:border-border hover:bg-background"}`} data-testid={`button-select-seo-page-${page.slug.replaceAll("/", "-")}`}>
                        <span className="flex items-center justify-between gap-2 text-xs font-semibold text-foreground">{page.pageTitle}<ChevronRight className={`h-3.5 w-3.5 ${selectedSlug === page.slug ? "text-primary" : "text-muted-foreground"}`} /></span>
                        <span className="mt-1 block truncate font-mono text-[9px] text-muted-foreground">{page.path}</span>
                      </button>
                    ))}
                    {visiblePages.length === 0 && <p className="px-3 py-6 text-center text-xs text-muted-foreground">Sin coincidencias.</p>}
                  </div>
                </CardContent>
              </Card>
              {selectedPage && (
                <Card className={`${panelClass} lg:col-span-2`}>
                  <CardContent className="p-4 sm:p-5">
                    <div className="mb-4 flex flex-col justify-between gap-3 border-b border-border pb-4 sm:flex-row sm:items-start">
                      <div>
                        <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-primary">{selectedPage.category || "Página"} · {selectedPage.slug}</p>
                        <h3 className="mt-1 text-base font-semibold text-foreground">{selectedPage.pageTitle}</h3>
                        <p className="mt-1 font-mono text-[10px] text-muted-foreground">{selectedPage.path} · actualizado {dateLabel(selectedPage.updatedAt)}</p>
                      </div>
                      <Button type="button" onClick={() => void savePage()} disabled={busyKey === "page"} data-testid="button-save-seo-page">
                        {busyKey === "page" ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                        {busyKey === "page" ? "Guardando" : "Guardar metadata"}
                      </Button>
                    </div>
                    <div className="grid gap-3 sm:grid-cols-2">
                      {PAGE_FIELDS.map(({ key, label, multiline }) => (
                        <label key={key} className={`block ${multiline ? "sm:col-span-2" : ""}`}>
                          <span className="mb-1.5 block text-[9px] font-bold uppercase tracking-[0.13em] text-muted-foreground">{label}</span>
                          {multiline ? (
                            <Textarea value={pageTextValue(key)} onChange={(event) => setPages((current) => current.map((page) => page.slug === selectedPage.slug ? { ...page, [key]: event.target.value } : page))} rows={key === "schemaMarkup" ? 5 : 3} className={fieldInputClass} data-testid={`input-seo-page-${key}`} />
                          ) : (
                            <Input value={pageTextValue(key)} onChange={(event) => setPages((current) => current.map((page) => page.slug === selectedPage.slug ? { ...page, [key]: event.target.value } : page))} className={fieldInputClass} data-testid={`input-seo-page-${key}`} />
                          )}
                        </label>
                      ))}
                    </div>
                    <p className="mt-4 border-l-2 border-primary pl-3 text-[10px] leading-4 text-muted-foreground">Guardar metadata solo actualiza el registro SEO. No inicia publicación automática.</p>
                  </CardContent>
                </Card>
              )}
            </div>
          )}
        </TabsContent>

        <TabsContent value="agent" className="mt-4 space-y-4">
          <Card className={panelClass}>
            <CardContent className="p-4 sm:p-5">
              <div className="mb-4 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                <div>
                  <p className="font-mono text-[9px] uppercase tracking-[0.15em] text-primary">Control del agente</p>
                  <h3 className="mt-1 text-sm font-semibold text-foreground">Modo de sugerencias · aprobación humana obligatoria</h3>
                </div>
                <Button type="button" onClick={() => void runAudit()} disabled={busyKey === "audit"} data-testid="button-run-seo-audit">
                  {busyKey === "audit" ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
                  {busyKey === "audit" ? "Ejecutando auditoría" : "Ejecutar auditoría manual"}
                </Button>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <label>
                  <span className="mb-1.5 block text-[9px] font-bold uppercase tracking-[0.13em] text-muted-foreground">Frecuencia configurada</span>
                  <Select value={settingsDraft?.scanFrequency ?? "manual"} onValueChange={(value) => setSettingsDraft((current) => current ? { ...current, scanFrequency: value as AgentSettings["scanFrequency"] } : current)}>
                    <SelectTrigger className={fieldInputClass} data-testid="select-seo-scan-frequency"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="manual">Manual</SelectItem><SelectItem value="daily">Diaria</SelectItem><SelectItem value="weekly">Semanal</SelectItem><SelectItem value="monthly">Mensual</SelectItem>
                    </SelectContent>
                  </Select>
                </label>
                <label>
                  <span className="mb-1.5 block text-[9px] font-bold uppercase tracking-[0.13em] text-muted-foreground">Servicios objetivo · una línea cada uno</span>
                  <Textarea value={(settingsDraft?.targetServices ?? []).join("\n")} onChange={(event) => setSettingsDraft((current) => current ? { ...current, targetServices: textList(event.target.value) } : current)} rows={3} className={fieldInputClass} data-testid="input-seo-target-services" />
                </label>
                <label>
                  <span className="mb-1.5 block text-[9px] font-bold uppercase tracking-[0.13em] text-muted-foreground">Ciudades objetivo</span>
                  <Textarea value={(settingsDraft?.targetCities ?? []).join("\n")} onChange={(event) => setSettingsDraft((current) => current ? { ...current, targetCities: textList(event.target.value) } : current)} rows={3} className={fieldInputClass} data-testid="input-seo-target-cities" />
                </label>
                <label>
                  <span className="mb-1.5 block text-[9px] font-bold uppercase tracking-[0.13em] text-muted-foreground">Keywords objetivo</span>
                  <Textarea value={(settingsDraft?.targetKeywords ?? []).join("\n")} onChange={(event) => setSettingsDraft((current) => current ? { ...current, targetKeywords: textList(event.target.value) } : current)} rows={3} className={fieldInputClass} data-testid="input-seo-agent-keywords" />
                </label>
                <label className="sm:col-span-2">
                  <span className="mb-1.5 block text-[9px] font-bold uppercase tracking-[0.13em] text-muted-foreground">Competidores · URLs completas, una por línea</span>
                  <Textarea value={(settingsDraft?.competitors ?? []).join("\n")} onChange={(event) => setSettingsDraft((current) => current ? { ...current, competitors: textList(event.target.value) } : current)} rows={3} placeholder="https://example.com" className={fieldInputClass} data-testid="input-seo-competitors" />
                </label>
                <label className="sm:col-span-2">
                  <span className="mb-1.5 block text-[9px] font-bold uppercase tracking-[0.13em] text-muted-foreground">Reglas de IA</span>
                  <Textarea value={settingsDraft?.aiRules ?? ""} onChange={(event) => setSettingsDraft((current) => current ? { ...current, aiRules: event.target.value } : current)} rows={3} maxLength={5000} className={fieldInputClass} data-testid="input-seo-ai-rules" />
                </label>
              </div>
              <div className="mt-4 flex flex-col justify-between gap-3 border-t border-border pt-4 sm:flex-row sm:items-center">
                <p className="max-w-xl text-[10px] leading-4 text-muted-foreground">Las auditorías revisan metadata del sitio y URLs de competidores configuradas. Esto no es una medición de rankings de Google.</p>
                <Button type="button" variant="outline" onClick={() => void saveSettings()} disabled={busyKey === "settings"} data-testid="button-save-seo-agent-settings">
                  {busyKey === "settings" ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                  {busyKey === "settings" ? "Guardando" : "Guardar configuración"}
                </Button>
              </div>
            </CardContent>
          </Card>

          <div className="grid gap-4 xl:grid-cols-2">
            <Card className={panelClass}>
              <CardContent className="p-4">
                <div className="mb-3 flex items-center justify-between gap-2">
                  <div><p className="font-mono text-[9px] uppercase tracking-[0.15em] text-primary">Evidencia</p><h3 className="mt-1 text-sm font-semibold text-foreground">Recomendaciones</h3></div>
                  <Badge variant="outline" className="border-border text-muted-foreground">{recommendations.length} registros</Badge>
                </div>
                {recommendations.length === 0 ? (
                  <div className="border border-dashed border-border px-4 py-8 text-center"><FileSearch className="mx-auto h-5 w-5 text-muted-foreground" /><p className="mt-2 text-xs font-semibold text-foreground">No hay recomendaciones</p><p className="mt-1 text-[10px] text-muted-foreground">Ejecuta una auditoría manual para recibir hallazgos basados en el sitio.</p></div>
                ) : (
                  <div className="max-h-96 space-y-3 overflow-y-auto pr-1">
                    {recommendations.map((item) => (
                      <article key={item.id} className="border border-border bg-background p-3" data-testid={`card-seo-recommendation-${item.id}`}>
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <Badge variant="outline" className={statusClass(item.status)}>{item.status}</Badge>
                              <Badge variant="outline" className="border-border text-muted-foreground">{item.riskLevel ?? "sin nivel"} riesgo</Badge>
                              {item.kind === "keyword_suggestion" && <Badge variant="outline" className="border-border text-muted-foreground">keyword</Badge>}
                            </div>
                            <h4 className="mt-2 text-xs font-semibold leading-5 text-foreground">{item.title}</h4>
                            <p className="mt-1 text-[10px] leading-4 text-muted-foreground">{item.rationale}</p>
                            <p className="mt-2 font-mono text-[9px] text-muted-foreground">{item.pageSlug || "sin página"}{item.field ? ` · ${item.field}` : ""} · {dateLabel(item.createdAt)}</p>
                          </div>
                        </div>
                        <div className="mt-3 grid gap-2 sm:grid-cols-2">
                          <div className="min-w-0 border-l border-border pl-2"><p className="text-[8px] font-bold uppercase tracking-[0.12em] text-muted-foreground">Actual</p><p className="mt-1 break-words text-[10px] leading-4 text-muted-foreground">{item.currentValue || "Vacío"}</p></div>
                          <div className="min-w-0 border-l border-primary/70 pl-2"><p className="text-[8px] font-bold uppercase tracking-[0.12em] text-primary">Propuesto</p><p className="mt-1 break-words text-[10px] leading-4 text-foreground">{item.proposedValue || "Sin valor propuesto"}</p></div>
                        </div>
                        {item.evidence && Object.keys(item.evidence).length > 0 && <details className="mt-3 border-t border-border pt-2"><summary className="cursor-pointer text-[9px] font-bold uppercase tracking-[0.12em] text-muted-foreground">Ver evidencia</summary><pre className="mt-2 max-h-36 overflow-auto whitespace-pre-wrap break-words text-[9px] leading-4 text-muted-foreground">{JSON.stringify(item.evidence, null, 2)}</pre></details>}
                        <div className="mt-3 flex flex-wrap gap-1.5 border-t border-border pt-3">
                          {item.status === "pending" && <>
                            <Button type="button" size="sm" onClick={() => void changeRecommendationStatus(item, "approved")} disabled={busyKey === `recommendation-${item.id}`} data-testid={`button-approve-recommendation-${item.id}`}><Check className="h-3.5 w-3.5" />Aprobar</Button>
                            <Button type="button" variant="outline" size="sm" onClick={() => void changeRecommendationStatus(item, "rejected")} disabled={busyKey === `recommendation-${item.id}`} data-testid={`button-reject-recommendation-${item.id}`}><X className="h-3.5 w-3.5" />Rechazar</Button>
                          </>}
                          {item.status === "approved" && <Button type="button" size="sm" onClick={() => void applyRecommendation(item)} disabled={busyKey === `recommendation-${item.id}`} data-testid={`button-apply-recommendation-${item.id}`}><ArrowDownToLine className="h-3.5 w-3.5" />Aplicar cambio</Button>}
                          {item.status === "applied" && <Button type="button" variant="outline" size="sm" onClick={() => void rollbackRecommendation(item)} disabled={busyKey === `recommendation-${item.id}`} data-testid={`button-rollback-recommendation-${item.id}`}><RotateCcw className="h-3.5 w-3.5" />Revertir</Button>}
                          {busyKey === `recommendation-${item.id}` && <LoaderCircle className="h-4 w-4 animate-spin self-center text-primary" aria-label="Guardando" />}
                        </div>
                      </article>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

            <Card className={panelClass}>
              <CardContent className="p-4">
                <div className="mb-3"><p className="font-mono text-[9px] uppercase tracking-[0.15em] text-primary">Historial</p><h3 className="mt-1 text-sm font-semibold text-foreground">Ejecuciones recientes</h3></div>
                {runs.length === 0 ? <div className="border border-dashed border-border px-4 py-8 text-center"><Clock3 className="mx-auto h-5 w-5 text-muted-foreground" /><p className="mt-2 text-xs text-muted-foreground">Todavía no hay auditorías registradas.</p></div> : (
                  <div className="space-y-2">
                    {runs.map((run) => (
                      <div key={run.id} className="border border-border bg-background p-3" data-testid={`row-seo-run-${run.id}`}>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2"><Badge variant="outline" className={statusClass(run.status)}>{run.status}</Badge><span className="font-mono text-[9px] text-muted-foreground">#{run.id}</span></div>
                          <span className="font-mono text-[9px] text-muted-foreground">{dateLabel(run.startedAt)}</span>
                        </div>
                        <p className="mt-2 text-[10px] leading-4 text-foreground">{run.summary || "Auditoría del sitio"}</p>
                        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 font-mono text-[9px] text-muted-foreground">
                          <span>{run.pagesScanned ?? 0} páginas</span><span>{run.competitorsScanned ?? 0} competidores</span><span>{run.recommendationsCreated ?? 0} hallazgos</span><span>{run.sourceStatus || "fuente no indicada"}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="keywords" className="mt-4 space-y-4">
          <Card className={panelClass}>
            <CardContent className="p-4 sm:p-5">
              <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                <div>
                  <p className="font-mono text-[9px] uppercase tracking-[0.15em] text-primary">Mapa editorial</p>
                  <h3 className="mt-1 text-sm font-semibold text-foreground">Objetivos por página, idioma e intención</h3>
                  <p className="mt-1 text-[10px] leading-4 text-muted-foreground">Objetivos y cobertura son organización editorial. No son posiciones observadas ni datos de volumen.</p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="outline" className="border-primary/50 text-primary">{strategy?.rankingSource === "not-connected" ? "Fuente de rankings: no conectada" : "Estrategia de keywords"}</Badge>
                  <Button type="button" onClick={() => setTargetForm({ keyword: "", language: "en", intent: "commercial", priority: "medium", role: "supporting", pageSlug: pages[0]?.slug ?? "", serviceSlug: "", city: "" })} data-testid="button-add-keyword-target"><Plus className="h-4 w-4" />Agregar objetivo</Button>
                </div>
              </div>
              {strategy?.conflicts && strategy.conflicts.length > 0 && <div className="mt-4 space-y-2">{strategy.conflicts.map((conflict) => <div key={`${conflict.keyword}-${conflict.pageSlugs.join("-")}`} className="flex items-start gap-2 border border-primary/40 bg-muted px-3 py-2 text-[10px] leading-4 text-foreground"><AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" /><span><strong>{conflict.keyword}</strong> · {conflict.message} <span className="font-mono text-muted-foreground">{conflict.pageSlugs.join(", ")}</span></span></div>)}</div>}
            </CardContent>
          </Card>

          {targetForm && (
            <Card className={panelClass}>
              <CardContent className="p-4">
                <div className="mb-4 flex items-center justify-between gap-3"><div><p className="font-mono text-[9px] uppercase tracking-[0.15em] text-primary">{targetForm.id ? "Editar" : "Nuevo"} objetivo</p><h3 className="mt-1 text-sm font-semibold text-foreground">Datos del target</h3></div><Button type="button" variant="ghost" size="icon" onClick={() => setTargetForm(null)} aria-label="Cerrar formulario" data-testid="button-close-keyword-form"><X className="h-4 w-4" /></Button></div>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <label><span className="mb-1.5 block text-[9px] font-bold uppercase tracking-[0.13em] text-muted-foreground">Keyword</span><Input value={targetForm.keyword} onChange={(event) => setTargetForm({ ...targetForm, keyword: event.target.value })} className={fieldInputClass} data-testid="input-keyword" /></label>
                  <label><span className="mb-1.5 block text-[9px] font-bold uppercase tracking-[0.13em] text-muted-foreground">Página objetivo</span><Select value={targetForm.pageSlug} onValueChange={(value) => setTargetForm({ ...targetForm, pageSlug: value })}><SelectTrigger className={fieldInputClass} data-testid="select-keyword-page"><SelectValue placeholder="Seleccionar página" /></SelectTrigger><SelectContent>{pages.map((page) => <SelectItem key={page.slug} value={page.slug}>{page.pageTitle} · {page.path}</SelectItem>)}</SelectContent></Select></label>
                  <label><span className="mb-1.5 block text-[9px] font-bold uppercase tracking-[0.13em] text-muted-foreground">Idioma</span><Select value={targetForm.language} onValueChange={(value) => setTargetForm({ ...targetForm, language: value as "en" | "es" })}><SelectTrigger className={fieldInputClass} data-testid="select-keyword-language"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="en">English</SelectItem><SelectItem value="es">Español</SelectItem></SelectContent></Select></label>
                  <label><span className="mb-1.5 block text-[9px] font-bold uppercase tracking-[0.13em] text-muted-foreground">Intención</span><Select value={targetForm.intent} onValueChange={(value) => setTargetForm({ ...targetForm, intent: value as KeywordTarget["intent"] })}><SelectTrigger className={fieldInputClass} data-testid="select-keyword-intent"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="commercial">Commercial</SelectItem><SelectItem value="local">Local</SelectItem><SelectItem value="informational">Informational</SelectItem><SelectItem value="brand">Brand</SelectItem></SelectContent></Select></label>
                  <label><span className="mb-1.5 block text-[9px] font-bold uppercase tracking-[0.13em] text-muted-foreground">Prioridad</span><Select value={targetForm.priority} onValueChange={(value) => setTargetForm({ ...targetForm, priority: value as KeywordTarget["priority"] })}><SelectTrigger className={fieldInputClass} data-testid="select-keyword-priority"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="high">Alta</SelectItem><SelectItem value="medium">Media</SelectItem></SelectContent></Select></label>
                  <label><span className="mb-1.5 block text-[9px] font-bold uppercase tracking-[0.13em] text-muted-foreground">Rol</span><Select value={targetForm.role} onValueChange={(value) => setTargetForm({ ...targetForm, role: value as KeywordTarget["role"] })}><SelectTrigger className={fieldInputClass} data-testid="select-keyword-role"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="primary">Primary</SelectItem><SelectItem value="supporting">Supporting</SelectItem></SelectContent></Select></label>
                  <label><span className="mb-1.5 block text-[9px] font-bold uppercase tracking-[0.13em] text-muted-foreground">Service slug (opcional)</span><Input value={targetForm.serviceSlug} onChange={(event) => setTargetForm({ ...targetForm, serviceSlug: event.target.value })} className={fieldInputClass} data-testid="input-keyword-service" /></label>
                  <label><span className="mb-1.5 block text-[9px] font-bold uppercase tracking-[0.13em] text-muted-foreground">Ciudad (opcional)</span><Input value={targetForm.city} onChange={(event) => setTargetForm({ ...targetForm, city: event.target.value })} className={fieldInputClass} data-testid="input-keyword-city" /></label>
                </div>
                <div className="mt-4 flex justify-end"><Button type="button" onClick={() => void saveTarget()} disabled={busyKey === "target"} data-testid="button-save-keyword">{busyKey === "target" ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}{busyKey === "target" ? "Guardando" : "Guardar objetivo"}</Button></div>
              </CardContent>
            </Card>
          )}

          <Card className={panelClass}>
            <CardContent className="p-4">
              <div className="mb-3 flex items-center justify-between gap-2"><div><p className="font-mono text-[9px] uppercase tracking-[0.15em] text-primary">Listado</p><h3 className="mt-1 text-sm font-semibold text-foreground">Targets guardados</h3></div><span className="font-mono text-[10px] text-muted-foreground">{activeTargets.length} activos</span></div>
              {activeTargets.length === 0 ? <div className="border border-dashed border-border px-4 py-8 text-center"><Target className="mx-auto h-5 w-5 text-muted-foreground" /><p className="mt-2 text-xs font-semibold text-foreground">Sin objetivos activos</p><p className="mt-1 text-[10px] text-muted-foreground">Crea un target para ordenar la estrategia editorial por página.</p></div> : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-max text-left">
                    <thead><tr className="border-b border-border text-[8px] font-bold uppercase tracking-[0.13em] text-muted-foreground"><th className="px-2 py-2">Keyword / destino</th><th className="px-2 py-2">Idioma</th><th className="px-2 py-2">Intención</th><th className="px-2 py-2">Prioridad / rol</th><th className="px-2 py-2">Origen</th><th className="px-2 py-2">Acciones</th></tr></thead>
                    <tbody>{activeTargets.map((target) => <tr key={target.id} className="border-b border-border/70 align-top" data-testid={`row-keyword-target-${target.id}`}>
                      <td className="px-2 py-3"><p className="text-xs font-semibold text-foreground">{target.keyword}</p><p className="mt-1 font-mono text-[9px] text-muted-foreground">{target.pageTitle} · {target.path}</p></td>
                      <td className="px-2 py-3 text-[10px] text-foreground">{target.language.toUpperCase()}</td><td className="px-2 py-3 text-[10px] text-foreground">{target.intent}</td>
                      <td className="px-2 py-3"><Badge variant="outline" className="border-border text-muted-foreground">{target.priority} · {target.role}</Badge></td><td className="px-2 py-3 text-[10px] text-muted-foreground">{target.source}</td>
                      <td className="px-2 py-3"><div className="flex gap-1"><Button type="button" variant="ghost" size="icon" onClick={() => setTargetForm({ id: target.id, keyword: target.keyword, language: target.language, intent: target.intent, priority: target.priority, role: target.role, pageSlug: target.pageSlug, serviceSlug: target.serviceSlug ?? "", city: target.city ?? "" })} aria-label={`Editar ${target.keyword}`} data-testid={`button-edit-target-${target.id}`}><Pencil className="h-3.5 w-3.5" /></Button><Button type="button" variant="ghost" size="icon" onClick={() => void deactivateTarget(target)} disabled={busyKey === `target-${target.id}`} aria-label={`Desactivar ${target.keyword}`} data-testid={`button-deactivate-target-${target.id}`}><X className="h-3.5 w-3.5 text-destructive" /></Button></div></td>
                    </tr>)}</tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>

          <Card className={panelClass}>
            <CardContent className="p-4 sm:p-5">
              <div className="mb-4 flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                <div><p className="font-mono text-[9px] uppercase tracking-[0.15em] text-primary">Asistencia editorial</p><h3 className="mt-1 text-sm font-semibold text-foreground">Sugerencias de keywords con IA</h3><p className="mt-1 text-[10px] leading-4 text-muted-foreground">La API genera propuestas a partir del contexto de la página; cada propuesta debe guardarse explícitamente como objetivo.</p></div>
                <div className="flex flex-wrap gap-2">
                  <Select value={suggestionPage} onValueChange={setSuggestionPage}><SelectTrigger className={`w-52 ${fieldInputClass}`} data-testid="select-suggestion-page"><SelectValue placeholder="Página" /></SelectTrigger><SelectContent>{pages.map((page) => <SelectItem key={page.slug} value={page.slug}>{page.pageTitle} · {page.path}</SelectItem>)}</SelectContent></Select>
                  <Select value={suggestionLanguage} onValueChange={(value) => setSuggestionLanguage(value as "en" | "es")}><SelectTrigger className={`w-32 ${fieldInputClass}`} data-testid="select-suggestion-language"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="en">English</SelectItem><SelectItem value="es">Español</SelectItem></SelectContent></Select>
                  <Button type="button" variant="outline" onClick={() => void generateSuggestions()} disabled={busyKey === "suggestions" || !suggestionPage} data-testid="button-generate-keyword-suggestions">{busyKey === "suggestions" ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}{busyKey === "suggestions" ? "Generando" : "Generar propuestas"}</Button>
                </div>
              </div>
              {suggestions.length === 0 ? <div className="border border-dashed border-border px-4 py-6 text-center text-[10px] text-muted-foreground">Aún no hay propuestas para revisar en esta sesión.</div> : (
                <div className="grid gap-2 md:grid-cols-2">
                  {suggestions.map((item) => {
                    const evidence = item.evidence ?? {};
                    return <div key={item.id} className="border border-border bg-background p-3" data-testid={`card-keyword-proposal-${item.id}`}>
                      <div className="flex items-start justify-between gap-2"><div><Badge variant="outline" className={statusClass(item.status)}>{item.status}</Badge><h4 className="mt-2 text-xs font-semibold text-foreground">{item.proposedValue}</h4></div><Button type="button" size="sm" onClick={() => void saveProposal(item)} disabled={busyKey === `proposal-${item.id}`} data-testid={`button-save-proposal-${item.id}`}>{busyKey === `proposal-${item.id}` ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}Guardar</Button></div>
                      <p className="mt-1 text-[10px] leading-4 text-muted-foreground">{item.rationale}</p><p className="mt-2 font-mono text-[9px] text-muted-foreground">{String(evidence.language ?? "")} · {String(evidence.intent ?? "")} · {String(evidence.priority ?? "")} · {String(evidence.role ?? "")}</p>
                      {(evidence.duplicate === true || evidence.conflict === true) && <p className="mt-2 flex items-center gap-1 text-[9px] text-primary"><AlertTriangle className="h-3 w-3" />Revisar posible duplicado o conflicto antes de guardar.</p>}
                    </div>;
                  })}
                </div>
              )}
              {proposals.length > 0 && <div className="mt-4 border-t border-border pt-3"><p className="mb-2 text-[9px] font-bold uppercase tracking-[0.13em] text-muted-foreground">Propuestas previas de estrategia</p><div className="flex flex-wrap gap-2">{proposals.slice(0, 12).map((item) => <div key={item.id} className="flex items-center gap-2 border border-border px-2.5 py-2 text-[10px] text-foreground"><span>{item.proposedValue || item.title}</span>{item.status !== "applied" && item.status !== "rejected" && <Button type="button" variant="outline" size="sm" onClick={() => void saveProposal(item)} disabled={busyKey === `proposal-${item.id}`} data-testid={`button-save-old-proposal-${item.id}`}>Guardar</Button>}</div>)}</div></div>}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="drafts" className="mt-4 space-y-4">
          <Card className={panelClass}>
            <CardContent className="p-4 sm:p-5">
              <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
                <div className="flex items-start gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center border border-primary/40 bg-muted text-primary"><GitBranch className="h-4 w-4" /></div>
                  <div>
                    <p className="font-mono text-[9px] font-bold uppercase tracking-[0.15em] text-primary">Contenido editorial · versiones</p>
                    <h3 className="mt-1 text-sm font-semibold text-foreground">Borradores completos con control de publicación</h3>
                    <p className="mt-1 max-w-3xl text-[10px] leading-4 text-muted-foreground">Cada versión contiene contenido JSON, metadata SEO y notas de evidencia. Guardar, aprobar, publicar y revertir son acciones separadas; no se ejecuta ninguna automáticamente.</p>
                  </div>
                </div>
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                  <label className="min-w-48">
                    <span className="mb-1 block text-[9px] font-bold uppercase tracking-[0.13em] text-muted-foreground">Página configurada y activa</span>
                    <Select
                      value={draftPageSlug}
                      onValueChange={(slug) => {
                        if (draftEditorDirty && !window.confirm("Hay cambios locales sin guardar. ¿Descartarlos al cambiar de página?")) return;
                        setDraftPageSlug(slug);
                        setDraftEditor(null);
                        setSelectedDraftId(null);
                        setDraftEditorDirty(false);
                        setDraftError("");
                        setDraftNotice("");
                      }}
                      disabled={eligibleContentPages.length === 0}
                    >
                      <SelectTrigger className={fieldInputClass} data-testid="select-editorial-draft-page"><SelectValue placeholder="Selecciona una página" /></SelectTrigger>
                      <SelectContent>{eligibleContentPages.map((page: SiteContentPageSummary) => <SelectItem key={page.slug} value={page.slug}>{page.nameEn} · {page.canonicalPath}</SelectItem>)}</SelectContent>
                    </Select>
                  </label>
                  <Button type="button" onClick={() => startNewDraftVersion()} disabled={!draftPageConfiguredActive || pageAdminQuery.isLoading || !pageAdminQuery.data?.page} data-testid="button-new-editorial-draft">
                    <Plus className="h-4 w-4" />Nueva versión
                  </Button>
                </div>
              </div>
              {siteContentPagesQuery.isLoading && <div className="mt-4 grid gap-2 sm:grid-cols-2"><Skeleton className="h-10 bg-muted" /><Skeleton className="h-10 bg-muted" /></div>}
              {siteContentPagesQuery.isError && apiErrorStatus(siteContentPagesQuery.error) !== 401 && (
                <div className="mt-4"><ErrorNotice message={apiErrorMessage(siteContentPagesQuery.error)} retry={() => void siteContentPagesQuery.refetch()} /></div>
              )}
              {draftListQuery.isError && apiErrorStatus(draftListQuery.error) !== 401 && (
                <div className="mt-4"><ErrorNotice message={apiErrorMessage(draftListQuery.error)} retry={() => void draftListQuery.refetch()} /></div>
              )}
              {eligibleContentPages.length === 0 && !siteContentPagesQuery.isLoading && (
                <div className="mt-4 flex items-start gap-3 border border-dashed border-border bg-muted p-4">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                  <div><p className="text-xs font-semibold text-foreground">No hay páginas elegibles para borradores</p><p className="mt-1 text-[10px] leading-4 text-muted-foreground">Configura y activa una página en Páginas del sitio antes de crear contenido editorial.</p></div>
                </div>
              )}
              {draftNotice && <div className="mt-4 flex items-start gap-2 border border-chart-3/60 bg-chart-3/10 px-3 py-2 text-[10px] leading-4 text-chart-3" role="status"><Check className="mt-0.5 h-4 w-4 shrink-0" />{draftNotice}</div>}
              {draftError && <div className="mt-4"><ErrorNotice message={draftError} retry={draftListQuery.isError ? () => void draftListQuery.refetch() : undefined} /></div>}
            </CardContent>
          </Card>

          {draftPageSlug && pageAdminQuery.isLoading && <div className="grid gap-3 lg:grid-cols-2"><Skeleton className="h-64 bg-muted" /><Skeleton className="h-64 bg-muted" /></div>}
          {draftPageSlug && pageAdminQuery.isError && apiErrorStatus(pageAdminQuery.error) !== 401 && <ErrorNotice message={apiErrorMessage(pageAdminQuery.error)} retry={() => void pageAdminQuery.refetch()} />}
          {draftPageSlug && pageAdminQuery.data && (!pageAdminQuery.data.configured || !pageAdminQuery.data.page || !pageAdminQuery.data.page.isActive) && (
            <div className="border border-primary/40 bg-muted p-4 text-[10px] leading-4 text-foreground">Esta página no está configurada y activa. Configúrala y actívala en Páginas del sitio para preparar, aprobar o publicar una versión.</div>
          )}

          <div className="grid gap-4 xl:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
            <Card className={panelClass}>
              <CardContent className="p-4">
                <div className="mb-3 flex items-center justify-between gap-2">
                  <div><p className="font-mono text-[9px] uppercase tracking-[0.15em] text-primary">Historial versionado</p><h3 className="mt-1 text-sm font-semibold text-foreground">Borradores y publicaciones</h3></div>
                  <Badge variant="outline" className="border-border text-muted-foreground">{visibleDrafts.length} versiones</Badge>
                </div>
                {draftListQuery.isLoading ? (
                  <div className="space-y-2"><Skeleton className="h-24 bg-muted" /><Skeleton className="h-24 bg-muted" /><Skeleton className="h-24 bg-muted" /></div>
                ) : visibleDrafts.length === 0 ? (
                  <div className="border border-dashed border-border px-4 py-10 text-center">
                    <HistoryIcon className="mx-auto h-5 w-5 text-muted-foreground" />
                    <p className="mt-2 text-xs font-semibold text-foreground">No hay versiones registradas</p>
                    <p className="mt-1 text-[10px] leading-4 text-muted-foreground">Inicia una nueva versión desde el contenido de la página activa. La evidencia debe ser verificable y se guarda con cada versión.</p>
                  </div>
                ) : (
                  <div className="max-h-96 space-y-3 overflow-y-auto pr-1">
                    {visibleDrafts.map((draft) => {
                      const pageEligible = eligibleContentPages.some((page) => page.slug === draft.pageSlug);
                      const isLatest = latestDraftVersion.get(draft.pageSlug) === draft.version;
                      const isEditing = selectedDraftId === draft.id;
                      return (
                        <article key={draft.id} className={`border p-3 ${isEditing ? "border-primary/60 bg-muted/50" : "border-border bg-background"}`} data-testid={`card-editorial-draft-${draft.id}`}>
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <Badge variant="outline" className={statusClass(draft.status)}>{draft.status.replaceAll("_", " ")}</Badge>
                                <Badge variant="outline" className="border-border text-muted-foreground">v{draft.version}</Badge>
                                {isLatest && <Badge variant="outline" className="border-primary/50 text-primary">latest</Badge>}
                              </div>
                              <h4 className="mt-2 text-xs font-semibold text-foreground">{draft.title}</h4>
                              <p className="mt-1 font-mono text-[9px] text-muted-foreground">{draft.pageSlug} · #{draft.id} · creada {dateLabel(draft.createdAt)}</p>
                            </div>
                            {!pageEligible && <Badge variant="outline" className="border-destructive/50 text-destructive">página no activa</Badge>}
                          </div>
                          <div className="mt-3 grid gap-2 sm:grid-cols-2">
                            <div className="border-l border-border pl-2"><p className="text-[8px] font-bold uppercase tracking-[0.12em] text-muted-foreground">Base hash</p><p className="mt-1 break-all font-mono text-[9px] text-foreground">{draft.baseHash}</p></div>
                            <div className="border-l border-border pl-2"><p className="text-[8px] font-bold uppercase tracking-[0.12em] text-muted-foreground">Contenido hash</p><p className="mt-1 break-all font-mono text-[9px] text-foreground">{draft.contentHash}</p></div>
                          </div>
                          <div className="mt-3 border-t border-border pt-2">
                            <p className="text-[8px] font-bold uppercase tracking-[0.12em] text-muted-foreground">Evidencia · {draft.evidence.length} notas</p>
                            <ul className="mt-1 space-y-1">{draft.evidence.map((note, index) => <li key={`${draft.id}-${index}`} className="text-[10px] leading-4 text-foreground">• {note}</li>)}</ul>
                          </div>
                          <div className="mt-3 flex flex-wrap gap-1.5 border-t border-border pt-3">
                            {draft.status === "draft" && pageEligible && <Button type="button" variant="outline" size="sm" onClick={() => openDraftForEditing(draft)} data-testid={`button-edit-editorial-draft-${draft.id}`}><Pencil className="h-3.5 w-3.5" />Editar borrador</Button>}
                            {draft.status !== "draft" && pageEligible && <Button type="button" variant="outline" size="sm" onClick={() => {
                              if (draft.pageSlug !== draftPageSlug) {
                                setDraftError("Selecciona la página de esta versión antes de crear una versión derivada.");
                                return;
                              }
                              startNewDraftVersion(draft);
                            }} disabled={pageAdminQuery.isLoading || !pageAdminQuery.data?.page} data-testid={`button-new-version-from-${draft.id}`}><Plus className="h-3.5 w-3.5" />Nueva versión basada aquí</Button>}
                            {draft.status === "draft" && <Button type="button" size="sm" onClick={() => void approveEditorialDraft(draft)} disabled={!pageEligible || draftEditorDirty && selectedDraftId === draft.id || draft.evidence.length < 1 || draftBusyAction === `approve-${draft.id}`} data-testid={`button-approve-editorial-draft-${draft.id}`}>
                              {draftBusyAction === `approve-${draft.id}` ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}Aprobar versión
                            </Button>}
                            {draft.status === "approved" && <Button type="button" size="sm" onClick={() => void publishEditorialDraft(draft)} disabled={!pageEligible || !isLatest || draftBusyAction === `publish-${draft.id}`} data-testid={`button-publish-editorial-draft-${draft.id}`}>
                              {draftBusyAction === `publish-${draft.id}` ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" /> : <ArrowDownToLine className="h-3.5 w-3.5" />}Publicar versión aprobada
                            </Button>}
                            {draft.status === "published" && <Button type="button" variant="outline" size="sm" onClick={() => void rollbackEditorialDraft(draft)} disabled={!pageEligible || draftBusyAction === `rollback-${draft.id}`} data-testid={`button-rollback-editorial-draft-${draft.id}`}>
                              {draftBusyAction === `rollback-${draft.id}` ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" /> : <RotateCcw className="h-3.5 w-3.5" />}Revertir publicación
                            </Button>}
                          </div>
                          {draft.status === "approved" && !isLatest && <p className="mt-2 text-[9px] leading-4 text-primary">Existe una versión posterior. Crea y aprueba la versión más reciente antes de publicar.</p>}
                          {draft.status !== "draft" && <p className="mt-2 text-[9px] leading-4 text-muted-foreground">Las versiones aprobadas y publicadas son inmutables. Para cambiar contenido, crea una versión nueva.</p>}
                        </article>
                      );
                    })}
                  </div>
                )}
              </CardContent>
            </Card>

            <Card className={panelClass}>
              <CardContent className="p-4">
                <div className="mb-3 flex items-start justify-between gap-2">
                  <div><p className="font-mono text-[9px] uppercase tracking-[0.15em] text-primary">Editor de versión</p><h3 className="mt-1 text-sm font-semibold text-foreground">{selectedDraftId ? `Editar borrador #${selectedDraftId}` : "Nueva versión editorial"}</h3></div>
                  {draftEditor && <Button type="button" variant="ghost" size="icon" onClick={() => {
                    if (draftEditorDirty && !window.confirm("Descartar los cambios locales sin guardar?")) return;
                    setDraftEditor(null);
                    setSelectedDraftId(null);
                    setDraftEditorDirty(false);
                  }} aria-label="Cerrar editor de borrador" data-testid="button-close-draft-editor"><X className="h-4 w-4" /></Button>}
                </div>
                {!draftEditor ? (
                  <div className="border border-dashed border-border px-4 py-10 text-center">
                    <FileText className="mx-auto h-5 w-5 text-muted-foreground" />
                    <p className="mt-2 text-xs font-semibold text-foreground">Selecciona una versión editable o crea una nueva</p>
                    <p className="mt-1 text-[10px] leading-4 text-muted-foreground">El contenido JSON y los campos SEO se mantienen localmente hasta que guardes.</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {draftEditorDirty && <div className="border border-primary/40 bg-muted px-3 py-2 text-[10px] text-foreground" role="status">Cambios locales sin guardar. Actualizar datos no reemplaza este contenido.</div>}
                    <label className="block"><span className="mb-1.5 block text-[9px] font-bold uppercase tracking-[0.13em] text-muted-foreground">Título de versión</span><Input value={draftEditor.title} onChange={(event) => updateDraftEditor("title", event.target.value)} maxLength={180} className={fieldInputClass} data-testid="input-editorial-draft-title" /></label>
                    <label className="block">
                      <span className="mb-1.5 block text-[9px] font-bold uppercase tracking-[0.13em] text-muted-foreground">Contenido completo · objeto JSON</span>
                      <Textarea value={draftEditor.contentJson} onChange={(event) => updateDraftEditor("contentJson", event.target.value)} rows={14} spellCheck={false} className={`${fieldInputClass} font-mono text-[10px]`} data-testid="input-editorial-draft-content" />
                      <span className="mt-1 block text-[9px] leading-4 text-muted-foreground">Editor JSON heterogéneo. Conserva las claves existentes al editar; el contenido no se escribe en la página pública hasta publicar.</span>
                    </label>
                    <div className="grid gap-2 sm:grid-cols-2">
                      <label><span className="mb-1 block text-[9px] font-bold uppercase tracking-[0.12em] text-muted-foreground">SEO title EN</span><Input value={draftEditor.seoTitleEn} onChange={(event) => updateDraftEditor("seoTitleEn", event.target.value)} maxLength={300} className={fieldInputClass} data-testid="input-draft-seo-title-en" /></label>
                      <label><span className="mb-1 block text-[9px] font-bold uppercase tracking-[0.12em] text-muted-foreground">SEO title ES</span><Input value={draftEditor.seoTitleEs} onChange={(event) => updateDraftEditor("seoTitleEs", event.target.value)} maxLength={300} className={fieldInputClass} data-testid="input-draft-seo-title-es" /></label>
                      <label><span className="mb-1 block text-[9px] font-bold uppercase tracking-[0.12em] text-muted-foreground">SEO description EN</span><Textarea value={draftEditor.seoDescriptionEn} onChange={(event) => updateDraftEditor("seoDescriptionEn", event.target.value)} maxLength={1000} rows={3} className={fieldInputClass} data-testid="input-draft-seo-description-en" /></label>
                      <label><span className="mb-1 block text-[9px] font-bold uppercase tracking-[0.12em] text-muted-foreground">SEO description ES</span><Textarea value={draftEditor.seoDescriptionEs} onChange={(event) => updateDraftEditor("seoDescriptionEs", event.target.value)} maxLength={1000} rows={3} className={fieldInputClass} data-testid="input-draft-seo-description-es" /></label>
                    </div>
                    <label className="block"><span className="mb-1.5 block text-[9px] font-bold uppercase tracking-[0.13em] text-muted-foreground">Evidencia · 1–20 notas, una por línea</span><Textarea value={draftEditor.evidenceText} onChange={(event) => updateDraftEditor("evidenceText", event.target.value)} rows={4} placeholder="Indica la fuente verificable que respalda este cambio" className={fieldInputClass} data-testid="input-editorial-draft-evidence" /></label>
                    <div className="flex flex-col justify-between gap-2 border-t border-border pt-3 sm:flex-row sm:items-center">
                      <p className="text-[9px] leading-4 text-muted-foreground">Aprobar congela esta versión. Publicar solo aplica la última versión aprobada cuando el contenido base coincide.</p>
                      <Button type="button" onClick={() => void saveEditorialDraft()} disabled={!draftEditorDirty || !draftPageConfiguredActive || draftBusyAction === "save"} data-testid="button-save-editorial-draft">
                        {draftBusyAction === "save" ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}{selectedDraftId ? "Guardar cambios" : "Guardar borrador"}
                      </Button>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>
    </section>
  );
}
