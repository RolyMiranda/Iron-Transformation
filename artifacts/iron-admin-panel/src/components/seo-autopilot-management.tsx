import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowDownToLine,
  Check,
  ChevronRight,
  CircleDot,
  Clock3,
  FileSearch,
  Globe2,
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

function statusClass(status: string): string {
  if (["approved", "applied", "completed", "success"].includes(status)) return "border-chart-3/60 bg-chart-3/10 text-chart-3";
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
      </Tabs>
    </section>
  );
}
