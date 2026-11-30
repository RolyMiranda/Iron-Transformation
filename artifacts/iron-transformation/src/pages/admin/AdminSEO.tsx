import { useState, useEffect, useRef } from "react";
import {
  Search, Globe, FileText, Image as ImageIcon, Settings,
  Sparkles, Download, ExternalLink, CheckCircle, ChevronDown,
  ChevronRight, RefreshCw, Copy, Save, AlertCircle, Zap, Bot,
  ShieldCheck, History, RotateCcw, ThumbsUp, ThumbsDown, Play,
  ListChecks, Target, Upload, X, Loader2,
} from "lucide-react";
import { invalidateManagedImageAlts } from "@/lib/imageAlt";
import { SERVICE_AREA_SUMMARY_EN } from "@workspace/service-area";
import { Checkbox } from "@workspace/iron-transformation-design-system/components/ui/checkbox";

const BASE = import.meta.env.BASE_URL?.replace(/\/$/, "") || "";

// ── types ─────────────────────────────────────────────────────────────────
interface SeoPage {
  slug: string;
  path: string;
  category: string;
  source?: string;
  isDynamic?: boolean;
  entityId?: number;
  isConfigured?: boolean;
  pageTitle: string;
  metaTitle?: string | null;
  metaDescription?: string | null;
  keywords?: string | null;
  ogTitle?: string | null;
  ogDescription?: string | null;
  ogImage?: string | null;
  canonical?: string | null;
  robotsDirective: string;
  schemaMarkup?: string | null;
  h1?: string | null;
  customNotes?: string | null;
  updatedAt?: string | null;
}

interface SeoSettings {
  siteName: string;
  siteDescription?: string | null;
  siteUrl?: string | null;
  defaultOgImage?: string | null;
  faviconUrl?: string | null;
  showShopOnHome: boolean;
  shopEnabled: boolean;
  googleSearchConsoleCode?: string | null;
  bingWebmasterCode?: string | null;
  bingVerifiedViaGsc?: boolean;
  googleAnalyticsId?: string | null;
  googleAdsConversionId?: string | null;
  googleAdsPhoneConversionLabel?: string | null;
  googleAdsLeadConversionLabel?: string | null;
  primaryKeywords?: string | null;
  serviceArea: string;
  businessPhone?: string | null;
  businessAddress?: string | null;
  businessHours?: string | null;
  targetAudience?: string | null;
  licenseNumber?: string | null;
  googleReviewsUrl?: string | null;
  googleReviewsRating?: string | null;
  googleReviewsCount?: string | null;
  gatePriceRangeEn?: string | null;
  gatePriceRangeEs?: string | null;
  doorPriceRangeEn?: string | null;
  doorPriceRangeEs?: string | null;
  hiringBannerEnabled?: boolean;
  seasonalPromoEnabled?: boolean;
  seasonalPromoLabelEn?: string | null;
  seasonalPromoLabelEs?: string | null;
  seasonalPromoTextEn?: string | null;
  seasonalPromoTextEs?: string | null;
  seasonalPromoCtaEn?: string | null;
  seasonalPromoCtaEs?: string | null;
}

interface ImageAlt {
  id: number;
  imageUrl: string;
  altText: string;
  context?: string | null;
  updatedAt: string;
}

type Tab = "agent" | "keywords" | "pages" | "settings" | "images" | "sitemap" | "checklist";

interface SeoAgentSettings {
  id?: number | null;
  autonomyMode: "suggest" | "limited" | "automatic";
  scanFrequency: "manual" | "daily" | "weekly" | "monthly";
  targetServices: string[];
  targetCities: string[];
  targetKeywords: string[];
  competitors: string[];
  aiRules?: string | null;
  lastRunAt?: string | null;
}

interface SeoAgentRun {
  id: number;
  status: string;
  sourceStatus: string;
  summary?: string | null;
  pagesScanned: number;
  competitorsScanned: number;
  recommendationsCreated: number;
  startedAt: string;
  completedAt?: string | null;
}

interface SeoRecommendation {
  id: number;
  runId?: number | null;
  status: string;
  riskLevel: string;
  kind: string;
  pageSlug?: string | null;
  field?: string | null;
  title: string;
  rationale: string;
  currentValue?: string | null;
  proposedValue?: string | null;
  evidence?: Record<string, any>;
  createdAt: string;
  appliedAt?: string | null;
}

interface BulkApplyResult {
  total: number;
  verified: number;
  failed: number;
  skipped: number;
  results: Array<{
    id: number;
    title: string;
    pageSlug?: string | null;
    field?: string | null;
    applied: boolean;
    verified: boolean;
    reason?: string;
  }>;
}

interface KeywordTarget {
  id: number;
  keyword: string;
  language: "en" | "es";
  intent: "commercial" | "local" | "informational" | "brand";
  serviceSlug?: string;
  city?: string | null;
  pageSlug: string;
  priority: "high" | "medium";
  role: "primary" | "supporting";
  source: "strategy" | "manual" | "ai" | string;
  sourceRecommendationId?: number | null;
  isActive: boolean;
  pageType: "service" | "city" | "other";
  path: string;
  pageTitle: string;
  normalizedKeyword: string;
}

interface KeywordConflict {
  keyword: string;
  pageSlugs: string[];
  languages: string[];
  intents: string[];
  severity: "high" | "medium";
  message: string;
}

interface KeywordStrategyPage {
  pageSlug: string;
  path: string;
  pageTitle: string;
  plannedKeywords: string[];
  missingKeywords: string[];
  configuredKeywords: string[];
  isConfigured: boolean;
  pageType: "service" | "city" | "other";
  serviceSlug?: string | null;
  city?: string | null;
  languages: Array<{
    language: "en" | "es";
    count: number;
    primaryCount: number;
    keywords: string[];
    needsCoverage: boolean;
  }>;
  conflictCount: number;
}

interface KeywordStrategyResponse {
  rankingSource: string;
  targetCount: number;
  targets: KeywordTarget[];
  pages: KeywordStrategyPage[];
  conflicts: KeywordConflict[];
  proposals: SeoRecommendation[];
}

// ── helpers ───────────────────────────────────────────────────────────────
function charBadge(count: number, min: number, max: number) {
  const ok = count >= min && count <= max;
  const close = count > 0 && (count < min ? count >= min - 15 : count <= max + 15);
  const color = ok ? "text-green-400" : close ? "text-yellow-400" : "text-red-400";
  return <span className={`text-xs font-mono ${color}`}>{count} / {max}</span>;
}

async function readJsonResponse<T>(response: Response, fallbackMessage: string): Promise<T> {
  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(
      typeof payload?.error === "string" ? payload.error : `${fallbackMessage} (${response.status})`,
    );
  }
  return payload as T;
}

function Field({
  label, value, onChange, multiline = false, min = 0, max = 999,
  placeholder, hint, onGenerate, generating,
}: {
  label: string; value: string; onChange: (v: string) => void;
  multiline?: boolean; min?: number; max?: number; placeholder?: string;
  hint?: string; onGenerate?: () => void; generating?: boolean;
}) {
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between">
        <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">{label}</label>
        <div className="flex items-center gap-2">
          {charBadge(value.length, min, max)}
          {onGenerate && (
            <button
              onClick={onGenerate}
              disabled={generating}
              className="flex items-center gap-1 text-xs px-2 py-0.5 rounded bg-primary/10 text-primary hover:bg-primary/20 disabled:opacity-50 transition-colors"
            >
              <Sparkles className="w-3 h-3" />
              {generating ? "Generando…" : "IA"}
            </button>
          )}
        </div>
      </div>
      {multiline ? (
        <textarea
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          rows={3}
          className="w-full bg-secondary border border-border rounded px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary resize-none"
        />
      ) : (
        <input
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className="w-full bg-secondary border border-border rounded px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary"
        />
      )}
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

// ── Page SEO editor ────────────────────────────────────────────────────────
function PageEditor({
  page, settings, onSaved,
}: {
  page: SeoPage; settings: SeoSettings; onSaved: () => void;
}) {
  const [form, setForm] = useState<SeoPage>(page);
  const [saving, setSaving] = useState(false);
  const [generatingAll, setGeneratingAll] = useState(false);
  const [generatingField, setGeneratingField] = useState<string | null>(null);
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [section, setSection] = useState<"basic" | "social" | "schema">("basic");

  useEffect(() => setForm(page), [page]);

  const f = (key: keyof SeoPage) => (v: string) =>
    setForm((prev) => ({ ...prev, [key]: v }));

  async function readSSE(
    body: ReadableStream<Uint8Array>,
    onChunk: (data: Record<string, any>) => boolean | void // return true to stop
  ) {
    const reader = body.getReader();
    const dec = new TextDecoder();
    let buf = "";
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buf += dec.decode(value, { stream: true });
      const lines = buf.split("\n\n");
      buf = lines.pop() ?? "";
      for (const line of lines) {
        if (!line.startsWith("data: ")) continue;
        try {
          const data = JSON.parse(line.slice(6));
          if (onChunk(data)) return;
        } catch { /* malformed line, skip */ }
      }
    }
  }

  function parseAiError(msg: string): string {
    try {
      const inner = JSON.parse(msg);
      return inner?.error?.message ?? msg;
    } catch {
      return msg;
    }
  }

  async function streamField(field: string) {
    setGeneratingField(field);
    setAiError(null);
    try {
      const r = await fetch(`${BASE}/api/seo/generate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ slug: form.slug, pageTitle: form.pageTitle, h1: form.h1, settings, field }),
      });
      if (!r.ok || !r.body) {
        await readJsonResponse(r, "No se pudo generar el contenido");
      }
      let result = "";
      await readSSE(r.body!, (data) => {
        if (data.error) { setAiError(parseAiError(data.error)); return true; }
        if (data.content) result += data.content;
        if (data.done) setForm((prev) => ({ ...prev, [field]: result.trim() }));
        return;
      });
    } catch (e: any) {
      setAiError(e.message ?? "Error de red");
    } finally {
      setGeneratingField(null);
    }
  }

  async function generateAll() {
    setGeneratingAll(true);
    setAiError(null);
    try {
      const r = await fetch(`${BASE}/api/seo/generate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ slug: form.slug, pageTitle: form.pageTitle, h1: form.h1, settings }),
      });
      if (!r.ok || !r.body) {
        await readJsonResponse(r, "No se pudo generar el SEO");
      }
      let full = "";
      await readSSE(r.body!, (data) => {
        if (data.error) { setAiError(parseAiError(data.error)); return true; }
        if (data.content) full += data.content;
        if (data.done) {
          try {
            const parsed = JSON.parse(full);
            setForm((prev) => ({ ...prev, ...parsed }));
          } catch {
            setAiError("La IA devolvió un formato inesperado. Intenta de nuevo.");
          }
        }
        return;
      });
    } catch (e: any) {
      setAiError(e.message ?? "Error de red");
    } finally {
      setGeneratingAll(false);
    }
  }

  async function save() {
    setSaving(true);
    setSaveError(null);
    try {
      const response = await fetch(`${BASE}/api/seo/page`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          slug: form.slug,
          pageTitle: form.pageTitle,
          metaTitle: form.metaTitle ?? null,
          metaDescription: form.metaDescription ?? null,
          keywords: form.keywords ?? null,
          ogTitle: form.ogTitle ?? null,
          ogDescription: form.ogDescription ?? null,
          ogImage: form.ogImage ?? null,
          canonical: form.canonical ?? null,
          robotsDirective: form.robotsDirective,
          schemaMarkup: form.schemaMarkup ?? null,
          h1: form.h1 ?? null,
          customNotes: form.customNotes ?? null,
        }),
      });
      if (!response.ok) {
        const payload = await response.json().catch(() => null);
        throw new Error(payload?.error ?? `No se pudo guardar el SEO (${response.status})`);
      }
      setSavedAt(new Date().toLocaleTimeString());
      onSaved();
    } catch (error: any) {
      setSaveError(error?.message ?? "No se pudo guardar el SEO");
    } finally {
      setSaving(false);
    }
  }

  const scoreItems = [
    { ok: (form.metaTitle?.length ?? 0) >= 50 && (form.metaTitle?.length ?? 0) <= 60, label: "Meta title 50-60 chars" },
    { ok: (form.metaDescription?.length ?? 0) >= 150 && (form.metaDescription?.length ?? 0) <= 160, label: "Meta description 150-160 chars" },
    { ok: (form.keywords?.split(",").length ?? 0) >= 5, label: "5+ keywords" },
    { ok: !!(form.ogTitle && form.ogDescription), label: "Open Graph configurado" },
    { ok: !!(form.h1), label: "H1 definido" },
    { ok: !!(form.schemaMarkup), label: "Schema markup presente" },
  ];
  const score = Math.round((scoreItems.filter((i) => i.ok).length / scoreItems.length) * 100);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-foreground">{form.pageTitle}</h2>
          <p className="text-sm text-muted-foreground">{form.path}</p>
        </div>
        <div className="flex items-center gap-3">
          {savedAt && (
            <span className="text-xs text-green-400 flex items-center gap-1">
              <CheckCircle className="w-3 h-3" /> Guardado {savedAt}
            </span>
          )}
          <button
            onClick={generateAll}
            disabled={generatingAll}
            className="flex items-center gap-2 px-4 py-2 rounded bg-primary/10 border border-primary/30 text-primary text-sm font-medium hover:bg-primary/20 disabled:opacity-50 transition-colors"
          >
            <Zap className="w-4 h-4" />
            {generatingAll ? "Generando con IA…" : "Generar todo con IA"}
          </button>
          <button
            onClick={save}
            disabled={saving}
            className="flex items-center gap-2 px-4 py-2 rounded bg-primary text-primary-foreground text-sm font-semibold hover:bg-primary/90 disabled:opacity-50 transition-colors"
          >
            <Save className="w-4 h-4" />
            {saving ? "Guardando…" : "Guardar"}
          </button>
        </div>
      </div>

      {/* AI error banner */}
      {aiError && (
        <div className="flex items-start gap-3 p-4 rounded-lg border border-red-500/30 bg-red-500/10">
          <AlertCircle className="w-5 h-5 text-red-400 flex-shrink-0 mt-0.5" />
          <div className="flex-1 min-w-0">
            <p className="text-sm font-semibold text-red-400 mb-0.5">Error de IA</p>
            <p className="text-xs text-red-300/80 break-words">{aiError}</p>
            {aiError.toLowerCase().includes("credit") && (
              <a
                href="https://console.anthropic.com/settings/billing"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-xs text-red-400 hover:underline mt-1"
              >
                <ExternalLink className="w-3 h-3" /> Recargar créditos en console.anthropic.com
              </a>
            )}
          </div>
          <button onClick={() => setAiError(null)} className="text-red-400/60 hover:text-red-400 text-xs">✕</button>
        </div>
      )}
      {saveError && (
        <div className="flex items-start gap-3 p-4 rounded-lg border border-red-500/30 bg-red-500/10">
          <AlertCircle className="w-5 h-5 text-red-400 flex-shrink-0 mt-0.5" />
          <div>
            <p className="text-sm font-semibold text-red-400 mb-0.5">No se pudo guardar</p>
            <p className="text-xs text-red-300/80 break-words">{saveError}</p>
          </div>
          <button onClick={() => setSaveError(null)} className="ml-auto text-red-400/60 hover:text-red-400 text-xs">✕</button>
        </div>
      )}

      {/* Score bar */}
      <div className="bg-card border border-border rounded-lg p-4">
        <div className="flex items-center justify-between mb-2">
          <span className="text-sm font-semibold text-foreground">SEO Score</span>
          <span className={`text-sm font-bold ${score >= 80 ? "text-green-400" : score >= 50 ? "text-yellow-400" : "text-red-400"}`}>{score}%</span>
        </div>
        <div className="w-full bg-secondary rounded-full h-2 mb-3">
          <div
            className={`h-2 rounded-full transition-all ${score >= 80 ? "bg-green-500" : score >= 50 ? "bg-yellow-500" : "bg-red-500"}`}
            style={{ width: `${score}%` }}
          />
        </div>
        <div className="grid grid-cols-2 gap-1">
          {scoreItems.map((item) => (
            <div key={item.label} className="flex items-center gap-1.5">
              <div className={`w-1.5 h-1.5 rounded-full ${item.ok ? "bg-green-400" : "bg-muted-foreground/40"}`} />
              <span className={`text-xs ${item.ok ? "text-foreground" : "text-muted-foreground"}`}>{item.label}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 border-b border-border">
        {(["basic", "social", "schema"] as const).map((t) => (
          <button
            key={t}
            onClick={() => setSection(t)}
            className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${section === t ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground"}`}
          >
            {t === "basic" ? "Básico" : t === "social" ? "Open Graph / Social" : "Schema Markup"}
          </button>
        ))}
      </div>

      {section === "basic" && (
        <div className="space-y-5">
          <Field
            label="H1 Principal"
            value={form.h1 ?? ""}
            onChange={f("h1")}
            placeholder="Titular principal de la página"
            min={20} max={70}
            onGenerate={() => streamField("h1")}
            generating={generatingField === "h1"}
          />
          <Field
            label="Meta Title"
            value={form.metaTitle ?? ""}
            onChange={f("metaTitle")}
            placeholder="Título para motores de búsqueda"
            hint="50-60 caracteres ideal. Incluye keyword principal + marca."
            min={50} max={60}
            onGenerate={() => streamField("metaTitle")}
            generating={generatingField === "metaTitle"}
          />
          <Field
            label="Meta Description"
            value={form.metaDescription ?? ""}
            onChange={f("metaDescription")}
            placeholder="Descripción que aparece en Google"
            hint="150-160 caracteres. Incluye keyword + llamado a la acción."
            multiline
            min={150} max={160}
            onGenerate={() => streamField("metaDescription")}
            generating={generatingField === "metaDescription"}
          />
          <Field
            label="Palabras clave"
            value={form.keywords ?? ""}
            onChange={f("keywords")}
            placeholder="iron railings Tampa, custom gates Florida, ..."
            hint="Separadas por comas. 10-15 términos."
            multiline
            onGenerate={() => streamField("keywords")}
            generating={generatingField === "keywords"}
          />
          <div className="grid grid-cols-2 gap-5">
            <Field
              label="URL Canónica"
              value={form.canonical ?? ""}
              onChange={f("canonical")}
              placeholder="https://yourdomain.com/..."
            />
            <div className="space-y-1">
              <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Robots</label>
              <select
                value={form.robotsDirective}
                onChange={(e) => setForm((p) => ({ ...p, robotsDirective: e.target.value }))}
                className="w-full bg-secondary border border-border rounded px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
              >
                <option>index, follow</option>
                <option>noindex, follow</option>
                <option>index, nofollow</option>
                <option>noindex, nofollow</option>
              </select>
            </div>
          </div>
          <Field
            label="Notas / Contexto para IA"
            value={form.customNotes ?? ""}
            onChange={f("customNotes")}
            placeholder="Notas adicionales para que la IA genere mejor contenido..."
            multiline
          />
        </div>
      )}

      {section === "social" && (
        <div className="space-y-5">
          <p className="text-sm text-muted-foreground">Controla cómo se ve tu página cuando alguien la comparte en Facebook, Twitter, WhatsApp, etc.</p>
          <Field
            label="OG Title"
            value={form.ogTitle ?? ""}
            onChange={f("ogTitle")}
            placeholder="Título para redes sociales"
            min={60} max={90}
            onGenerate={() => streamField("ogTitle")}
            generating={generatingField === "ogTitle"}
          />
          <Field
            label="OG Description"
            value={form.ogDescription ?? ""}
            onChange={f("ogDescription")}
            placeholder="Descripción para redes sociales"
            multiline
            min={200} max={300}
            onGenerate={() => streamField("ogDescription")}
            generating={generatingField === "ogDescription"}
          />
          <Field
            label="OG Image URL"
            value={form.ogImage ?? ""}
            onChange={f("ogImage")}
            placeholder="https://yourdomain.com/og-image.jpg (1200×630px)"
            hint="Recomendado: 1200×630px. Si está vacío, se usa la imagen OG por defecto."
          />
          {/* Preview card */}
          {(form.ogTitle || form.ogDescription) && (
            <div className="border border-border rounded-lg overflow-hidden">
              <div className="bg-secondary/40 px-3 py-1.5 text-xs text-muted-foreground">Vista previa social</div>
              <div className="p-4 bg-[#1c1c1e] border-t border-border">
                {form.ogImage && (
                  <div className="w-full h-32 bg-secondary rounded mb-3 overflow-hidden">
                    <img src={form.ogImage} alt="" className="w-full h-full object-cover" onError={() => {}} />
                  </div>
                )}
                <div className="text-xs text-muted-foreground uppercase mb-1">yourdomain.com</div>
                <div className="text-sm font-semibold text-foreground mb-1">{form.ogTitle}</div>
                <div className="text-xs text-muted-foreground line-clamp-2">{form.ogDescription}</div>
              </div>
            </div>
          )}
        </div>
      )}

      {section === "schema" && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <p className="text-sm text-muted-foreground">JSON-LD que Google usa para rich results (negocio local, reseñas, productos, etc.)</p>
            <button
              onClick={() => streamField("schemaMarkup")}
              disabled={generatingField === "schemaMarkup"}
              className="flex items-center gap-2 px-3 py-1.5 rounded bg-primary/10 border border-primary/30 text-primary text-sm hover:bg-primary/20 disabled:opacity-50 transition-colors"
            >
              <Sparkles className="w-3.5 h-3.5" />
              {generatingField === "schemaMarkup" ? "Generando…" : "Generar Schema con IA"}
            </button>
          </div>
          <textarea
            value={form.schemaMarkup ?? ""}
            onChange={(e) => setForm((p) => ({ ...p, schemaMarkup: e.target.value }))}
            rows={14}
            placeholder='<script type="application/ld+json">{ ... }</script>'
            className="w-full font-mono text-xs bg-secondary border border-border rounded px-3 py-2 text-foreground focus:outline-none focus:ring-1 focus:ring-primary resize-none"
          />
          {form.schemaMarkup && (
            <a
              href={`https://validator.schema.org/#url=${encodeURIComponent(form.canonical ?? "")}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-xs text-primary hover:underline"
            >
              <ExternalLink className="w-3 h-3" /> Validar en schema.org
            </a>
          )}
        </div>
      )}
    </div>
  );
}

// ── Sitemap tab ───────────────────────────────────────────────────────────
const SITEMAP_GROUPS = [
  { key: "pages", label: "Páginas", description: "Home, información, tienda y conversión." },
  { key: "services", label: "Servicios y landings", description: "Landings principales de cada servicio." },
  { key: "locations", label: "Landings locales", description: "Páginas por ciudad y área de servicio." },
  { key: "portfolio", label: "Portafolio", description: "Proyectos publicados con slug propio." },
  { key: "products", label: "Productos", description: "Productos activos disponibles en la tienda." },
  { key: "legal", label: "Legales", description: "Políticas y páginas legales indexables." },
] as const;

function SitemapTab({ settings }: { settings: SeoSettings }) {
  const [xmlByGroup, setXmlByGroup] = useState<Record<string, string>>({});
  const [activeGroup, setActiveGroup] = useState("index");
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const indexResponse = await fetch(`${BASE}/api/seo/sitemap`, { credentials: "include" });
      if (!indexResponse.ok) throw new Error(`No se pudo cargar el índice del sitemap (${indexResponse.status})`);
      const indexXml = await indexResponse.text();
      const availableGroups = SITEMAP_GROUPS.filter((group) =>
        indexXml.includes(`/sitemap-${group.key}.xml`),
      );
      const groupEntries = await Promise.all(
        availableGroups.map(async (group) => {
          const response = await fetch(`${BASE}/api/seo/sitemap?group=${group.key}`, { credentials: "include" });
          return [group.key, response.ok ? await response.text() : ""] as const;
        }),
      );
      setXmlByGroup({ index: indexXml, ...Object.fromEntries(groupEntries) });
    } catch (error: any) {
      setError(error?.message ?? "No se pudo cargar el sitemap");
      setXmlByGroup({});
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); }, []);

  function download() {
    const xml = xmlByGroup[activeGroup] ?? "";
    if (!xml) return;
    const blob = new Blob([xml], { type: "application/xml" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = activeGroup === "index" ? "sitemap.xml" : `sitemap-${activeGroup}.xml`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  function copy() {
    const xml = xmlByGroup[activeGroup] ?? "";
    navigator.clipboard.writeText(xml);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  const xml = xmlByGroup[activeGroup] ?? "";
  const urlCount = (xml.match(/<url>/g) || []).length;
  const availableGroups = SITEMAP_GROUPS.filter((group) => Boolean(xmlByGroup[group.key]));

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-foreground">Sitemap XML por secciones</h2>
          <p className="text-sm text-muted-foreground">
            {activeGroup === "index" ? `${availableGroups.length} sitemaps hijos` : `${urlCount} URLs en este grupo`}
          </p>
        </div>
        <div className="flex gap-2">
          <button onClick={load} disabled={loading} className="flex items-center gap-1.5 px-3 py-2 rounded bg-secondary border border-border text-sm text-foreground hover:bg-secondary/80 disabled:opacity-50">
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} /> Actualizar
          </button>
          <button onClick={copy} className="flex items-center gap-1.5 px-3 py-2 rounded bg-secondary border border-border text-sm text-foreground hover:bg-secondary/80">
            <Copy className="w-4 h-4" /> {copied ? "Copiado!" : "Copiar"}
          </button>
          <button onClick={download} className="flex items-center gap-1.5 px-3 py-2 rounded bg-primary text-primary-foreground text-sm font-medium hover:bg-primary/90">
            <Download className="w-4 h-4" /> Descargar {activeGroup === "index" ? "índice" : "grupo"}
          </button>
        </div>
      </div>
      {error && (
        <div className="flex items-center gap-2 rounded border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-300">
          <AlertCircle className="h-4 w-4 shrink-0" /> {error}
        </div>
      )}

      {/* Submit instructions */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-card border border-border rounded-lg p-4 space-y-3">
          <div className="flex items-center gap-2 font-semibold text-foreground">
            <Globe className="w-4 h-4 text-primary" /> Google Search Console
          </div>
          <ol className="text-sm text-muted-foreground space-y-1 list-decimal list-inside">
            <li>Ve a <a href="https://search.google.com/search-console" target="_blank" className="text-primary hover:underline">search.google.com/search-console</a></li>
            <li>Agrega y verifica tu propiedad</li>
            <li>Sitemaps → Enviar nuevo sitemap</li>
            <li>Ingresa: <code className="text-xs bg-secondary px-1 rounded">{settings.siteUrl || "https://yourdomain.com"}/sitemap.xml</code></li>
          </ol>
          <a href="https://search.google.com/search-console" target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-xs text-primary hover:underline">
            <ExternalLink className="w-3 h-3" /> Abrir Search Console
          </a>
        </div>
        <div className="bg-card border border-border rounded-lg p-4 space-y-3">
          <div className="flex items-center gap-2 font-semibold text-foreground">
            <Globe className="w-4 h-4 text-blue-400" /> Bing Webmaster Tools
          </div>
          <ol className="text-sm text-muted-foreground space-y-1 list-decimal list-inside">
            <li>Ve a <a href="https://www.bing.com/webmasters" target="_blank" className="text-primary hover:underline">bing.com/webmasters</a></li>
            <li>Agrega y verifica tu sitio</li>
            <li>Sitemaps → Enviar sitemap</li>
            <li>Ingresa la URL del sitemap</li>
          </ol>
          <a href="https://www.bing.com/webmasters" target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-xs text-blue-400 hover:underline">
            <ExternalLink className="w-3 h-3" /> Abrir Bing Webmaster
          </a>
        </div>
      </div>

      <div className="rounded-lg border border-primary/30 bg-primary/5 p-4">
        <div className="flex items-start gap-3">
          <Globe className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
          <div>
            <p className="font-semibold text-foreground">Un solo envío para Google y Bing</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Envía únicamente <code className="rounded bg-secondary px-1.5 py-0.5 text-xs">{settings.siteUrl || "https://yourdomain.com"}/sitemap.xml</code>.
              Ese archivo índice enlaza automáticamente las secciones y evita tener que registrar cada sitemap por separado.
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <button
          type="button"
          onClick={() => setActiveGroup("index")}
          className={`rounded-lg border p-4 text-left transition-colors ${activeGroup === "index" ? "border-primary bg-primary/10" : "border-border bg-card hover:border-primary/40"}`}
        >
          <p className="text-sm font-semibold text-foreground">Índice principal</p>
          <p className="mt-1 text-xs text-muted-foreground">Entrada recomendada para buscadores.</p>
          <p className="mt-3 text-xs font-medium text-primary">{availableGroups.length} secciones</p>
        </button>
        {availableGroups.map((group) => (
          <button
            key={group.key}
            type="button"
            onClick={() => setActiveGroup(group.key)}
            className={`rounded-lg border p-4 text-left transition-colors ${activeGroup === group.key ? "border-primary bg-primary/10" : "border-border bg-card hover:border-primary/40"}`}
          >
            <p className="text-sm font-semibold text-foreground">{group.label}</p>
            <p className="mt-1 text-xs text-muted-foreground">{group.description}</p>
            <p className="mt-3 text-xs font-medium text-primary">{(xmlByGroup[group.key].match(/<url>/g) || []).length} URLs</p>
          </button>
        ))}
      </div>

      <div className="relative">
        <textarea
          value={xml}
          readOnly
          rows={22}
          className="w-full font-mono text-xs bg-secondary border border-border rounded px-3 py-2 text-muted-foreground resize-none focus:outline-none"
        />
      </div>
    </div>
  );
}

// ── Image Alts tab ─────────────────────────────────────────────────────────
function ImageAltsTab() {
  const [alts, setAlts] = useState<ImageAlt[]>([]);
  const [generating, setGenerating] = useState(false);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editValue, setEditValue] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function loadAlts() {
    try {
      const r = await fetch(`${BASE}/api/seo/image-alts`, { credentials: "include" });
      const payload = await readJsonResponse<ImageAlt[]>(r, "No se pudieron cargar los alt text");
      setAlts(Array.isArray(payload) ? payload : []);
      setError(null);
    } catch (error: any) {
      setError(error?.message ?? "No se pudieron cargar los alt text");
    }
  }

  useEffect(() => { loadAlts(); }, []);

  async function generateAll() {
    setGenerating(true);
    setProgress({ done: 0, total: 0 });
    setError(null);
    setNotice(null);
      let total = 0;
    let generatedCount = 0;
    const failedUrls = new Set<string>();
    let failedBatches = 0;
      let lastBatchFailureMessage: string | null = null;

    try {
      const batchSize = 12;
      for (let start = 0; start === 0 || start < total; start += batchSize) {
        let batchFinished = false;
        let lastBatchError: Error | null = null;

        for (let attempt = 0; attempt < 2 && !batchFinished; attempt++) {
          try {
            const response = await fetch(`${BASE}/api/seo/generate-alts`, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              credentials: "include",
              body: JSON.stringify({ start, limit: batchSize }),
            });
            if (!response.ok || !response.body) {
              const errorPayload = await readJsonResponse<{ error?: string }>(
                response,
                "No se pudo generar este lote",
              );
              throw new Error(errorPayload?.error ?? "No se pudo generar este lote");
            }

            const reader = response.body.getReader();
            const decoder = new TextDecoder();
            let buffer = "";
            let receivedDone = false;
            while (true) {
              const { done, value } = await reader.read();
              if (done) break;
              buffer += decoder.decode(value, { stream: true });
              const events = buffer.split("\n\n");
              buffer = events.pop() ?? "";
              for (const event of events) {
                if (!event.startsWith("data: ")) continue;
                let data: any;
                try {
                  data = JSON.parse(event.slice(6));
                } catch {
                  continue;
                }
                if (data.progress !== undefined) {
                  total = Number(data.total) || total;
                  setProgress({ done: data.progress, total: Number(data.total) || 0 });
                }
                if (data.generated) generatedCount++;
                if (data.failed && typeof data.url === "string") failedUrls.add(data.url);
                if (data.fatal) throw new Error(data.error ?? "Falló la generación de este lote.");
                if (data.done) {
                  total = Number(data.total) || 0;
                  receivedDone = true;
                }
              }
            }
            if (!receivedDone) throw new Error("La respuesta del lote quedó incompleta.");
            batchFinished = true;
          } catch (batchError) {
            lastBatchError = batchError instanceof Error ? batchError : new Error("Error de red.");
            lastBatchFailureMessage = lastBatchError.message;
            if (attempt === 0) await new Promise((resolve) => setTimeout(resolve, 900));
          }
        }

        if (!batchFinished) failedBatches++;
      }

      invalidateManagedImageAlts();
      await loadAlts();
      const failures = failedUrls.size + failedBatches;
      setNotice(
        failures
          ? `Revisión terminada: ${generatedCount} textos nuevos o corregidos; ${failures} pendientes. Pulsa de nuevo para reintentar lo que falló.`
          : `Revisión terminada: ${generatedCount} textos nuevos o corregidos. Los textos descriptivos existentes se conservaron.`,
      );
      if (failedBatches > 0) {
        setError(`No se pudo completar ${failedBatches} lote(s). ${lastBatchFailureMessage ?? "Vuelve a ejecutar para reintentar."}`);
      }
    } catch (error: any) {
      setError(error?.message ?? "No se pudieron generar los alt text");
    } finally {
      setGenerating(false);
      setProgress(null);
    }
  }

  async function saveAlt(id: number) {
    try {
      const response = await fetch(`${BASE}/api/seo/image-alts/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ altText: editValue }),
      });
      await readJsonResponse(response, "No se pudo guardar el alt text");
      invalidateManagedImageAlts();
      setEditingId(null);
      await loadAlts();
    } catch (error: any) {
      setError(error?.message ?? "No se pudo guardar el texto alternativo");
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-foreground">Texto alternativo de imágenes</h2>
          <p className="text-sm text-muted-foreground">{alts.length} imágenes con texto alternativo</p>
        </div>
        <button
          onClick={generateAll}
          disabled={generating}
          className="flex items-center gap-2 px-4 py-2 rounded bg-primary text-primary-foreground text-sm font-semibold hover:bg-primary/90 disabled:opacity-50 transition-colors"
        >
          <Sparkles className="w-4 h-4" />
          {generating ? "Generando con IA…" : "Generar texto alternativo con IA"}
        </button>
      </div>
      {error && (
        <div className="flex items-center gap-2 rounded border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-300">
          <AlertCircle className="h-4 w-4 shrink-0" /> {error}
        </div>
      )}
      {notice && (
        <div className="rounded border border-green-500/30 bg-green-500/5 p-4 text-sm text-green-300">
          {notice}
        </div>
      )}

      {progress && (
        <div className="bg-card border border-border rounded-lg p-4 space-y-2">
          <div className="flex items-center justify-between text-sm">
            <span className="text-foreground font-medium">Procesando imágenes…</span>
            <span className="text-muted-foreground">{progress.done} / {progress.total}</span>
          </div>
          <div className="w-full bg-secondary rounded-full h-2">
            <div
              className="h-2 bg-primary rounded-full transition-all"
              style={{ width: progress.total ? `${(progress.done / progress.total) * 100}%` : "0%" }}
            />
          </div>
        </div>
      )}

      {alts.length === 0 && !generating ? (
        <div className="text-center py-16 text-muted-foreground">
          <ImageIcon className="w-10 h-10 mx-auto mb-3 opacity-30" />
          <p>Haz clic en "Generar alt text con IA" para procesar todas las imágenes de productos y portafolio.</p>
        </div>
      ) : (
        <div className="divide-y divide-border border border-border rounded-lg overflow-hidden">
          {alts.map((a) => (
            <div key={a.id} className="flex items-start gap-4 p-4 bg-card hover:bg-secondary/30 transition-colors">
              <div className="w-16 h-12 rounded bg-secondary overflow-hidden flex-shrink-0">
                <img src={`${BASE}/${a.imageUrl.replace(/^\//, "")}`} alt="" className="w-full h-full object-cover" onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; }} />
              </div>
              <div className="flex-1 min-w-0">
                <div className="text-xs text-muted-foreground truncate mb-1">{a.imageUrl}</div>
                {editingId === a.id ? (
                  <div className="flex gap-2">
                    <input
                      value={editValue}
                      onChange={(e) => setEditValue(e.target.value)}
                      className="flex-1 bg-secondary border border-primary rounded px-2 py-1 text-sm text-foreground focus:outline-none"
                      autoFocus
                    />
                    <button onClick={() => saveAlt(a.id)} className="px-3 py-1 bg-primary text-primary-foreground text-xs rounded hover:bg-primary/90">Guardar</button>
                    <button onClick={() => setEditingId(null)} className="px-3 py-1 bg-secondary text-muted-foreground text-xs rounded hover:bg-secondary/80">Cancelar</button>
                  </div>
                ) : (
                  <div className="flex items-center gap-2">
                    <span className="text-sm text-foreground">{a.altText}</span>
                    <button
                      onClick={() => { setEditingId(a.id); setEditValue(a.altText); }}
                      className="text-xs text-primary hover:underline flex-shrink-0"
                    >Editar</button>
                  </div>
                )}
              </div>
              <span className={`text-xs px-1.5 py-0.5 rounded flex-shrink-0 ${a.context === "product" ? "bg-orange-500/10 text-orange-400" : "bg-blue-500/10 text-blue-400"}`}>
                {a.context ?? "general"}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ── Settings tab ──────────────────────────────────────────────────────────
function FaviconUploader({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function upload(file: File) {
    setError(null);
    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) {
      setError("Usa una imagen PNG, JPG o WebP. La guardaremos como PNG optimizado.");
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setError("El archivo debe pesar menos de 10 MB.");
      return;
    }

    setUploading(true);
    const sourceUrl = URL.createObjectURL(file);
    try {
      const image = await new Promise<HTMLImageElement>((resolve, reject) => {
        const element = new Image();
        element.onload = () => resolve(element);
        element.onerror = () => reject(new Error("No se pudo leer la imagen seleccionada."));
        element.src = sourceUrl;
      });

      // Normalize every upload to a transparent square. This gives browsers,
      // pinned tabs, and mobile home-screen shortcuts one reliable asset.
      const canvas = document.createElement("canvas");
      canvas.width = 512;
      canvas.height = 512;
      const context = canvas.getContext("2d");
      if (!context) throw new Error("Tu navegador no permite preparar el icono.");
      context.clearRect(0, 0, 512, 512);
      const padding = 48;
      const scale = Math.min((512 - padding * 2) / image.width, (512 - padding * 2) / image.height);
      const width = Math.max(1, Math.round(image.width * scale));
      const height = Math.max(1, Math.round(image.height * scale));
      context.drawImage(image, Math.round((512 - width) / 2), Math.round((512 - height) / 2), width, height);

      const normalized = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("No se pudo preparar el PNG."))), "image/png");
      });

      const urlResponse = await fetch(`${BASE}/api/admin/storage/uploads/request-url`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          name: `favicon-${Date.now()}.png`,
          size: normalized.size,
          contentType: "image/png",
        }),
      });
      if (!urlResponse.ok) throw new Error("No se pudo preparar la carga.");
      const { uploadURL, objectPath, uploadToken } = await urlResponse.json() as { uploadURL?: string; objectPath?: string; uploadToken?: string };
      if (!uploadURL || !objectPath || !uploadToken) throw new Error("El almacenamiento no devolvió una autorización válida.");

      const putResponse = await fetch(uploadURL, {
        method: "PUT",
        body: normalized,
        headers: { "Content-Type": "image/png" },
      });
      if (!putResponse.ok) throw new Error("La carga del icono falló.");

      const confirmResponse = await fetch(`${BASE}/api/admin/storage/uploads/confirm`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ uploadToken, objectPath }),
      });
      if (!confirmResponse.ok) throw new Error("No se pudo verificar el contenido del icono.");
      onChange(objectPath.startsWith("http") ? objectPath : `${BASE}/api/storage${objectPath}`);
    } catch (uploadError) {
      setError(uploadError instanceof Error ? uploadError.message : "No se pudo subir el favicon.");
    } finally {
      URL.revokeObjectURL(sourceUrl);
      setUploading(false);
    }
  }

  return (
    <div className="space-y-3 md:col-span-2">
      <div>
        <label className="text-sm font-medium text-foreground">Favicon del sitio</label>
        <p className="mt-1 text-xs text-muted-foreground">
          Sube una imagen desde tu PC. La convertimos a un PNG cuadrado de 512×512 px,
          con transparencia y espacio seguro para que se vea bien en pestañas, favoritos y móviles.
        </p>
      </div>
      <div className="flex flex-col gap-4 rounded-lg border border-border bg-card p-4 sm:flex-row sm:items-center">
        <div className="flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-border bg-secondary/60">
          {value ? (
            <img src={value} alt="Vista previa del favicon" className="h-full w-full object-contain p-2" />
          ) : (
            <ImageIcon className="h-8 w-8 text-muted-foreground/50" />
          )}
        </div>
        <div className="min-w-0 flex-1 space-y-2">
          <input
            ref={inputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="sr-only"
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) void upload(file);
              event.target.value = "";
            }}
          />
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={uploading}
              onClick={() => inputRef.current?.click()}
              className="inline-flex items-center gap-2 rounded bg-primary px-3 py-2 text-xs font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
            >
              {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
              {uploading ? "Preparando icono…" : "Subir desde la PC"}
            </button>
            {value && (
              <button
                type="button"
                onClick={() => onChange("")}
                className="inline-flex items-center gap-2 rounded border border-border px-3 py-2 text-xs text-muted-foreground hover:border-destructive hover:text-destructive"
              >
                <X className="h-4 w-4" /> Quitar
              </button>
            )}
          </div>
          <p className="break-all text-[11px] text-muted-foreground">
            {value ? "Listo para guardar. El cambio se aplicará al sitio después de pulsar Guardar." : "PNG, JPG o WebP · máximo 10 MB"}
          </p>
          {error && <p className="text-xs text-red-400">{error}</p>}
        </div>
      </div>
    </div>
  );
}

function SettingsTab({ settings, onSaved }: { settings: SeoSettings; onSaved: (s: SeoSettings) => void }) {
  const [form, setForm] = useState<SeoSettings>(settings);
  const [saving, setSaving] = useState(false);
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => setForm(settings), [settings]);

  const f = (key: keyof SeoSettings) => (v: string) => setForm((p) => ({ ...p, [key]: v }));

  async function save() {
    setSaving(true);
    setError(null);
    try {
      const r = await fetch(`${BASE}/api/seo/settings`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(form),
      });
      const updated = await readJsonResponse<SeoSettings>(r, "No se pudo guardar la configuración SEO");
      onSaved(updated);
      window.dispatchEvent(new CustomEvent("it-favicon-updated", {
        detail: { faviconUrl: updated.faviconUrl ?? null },
      }));
      setSavedAt(new Date().toLocaleTimeString());
    } catch (error: any) {
      setError(error?.message ?? "No se pudo guardar la configuración SEO");
    } finally {
      setSaving(false);
    }
  }

  const hasValidGoogleAdsId = /^AW-\d+$/i.test(form.googleAdsConversionId?.trim() ?? "");
  const hasPhoneConversionLabel = !!form.googleAdsPhoneConversionLabel?.trim();
  const hasLeadConversionLabel = !!form.googleAdsLeadConversionLabel?.trim();
  const googleAdsConversionsReady = hasValidGoogleAdsId && hasPhoneConversionLabel && hasLeadConversionLabel;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-bold text-foreground">Configuración Global SEO</h2>
        <div className="flex items-center gap-3">
          {savedAt && <span className="text-xs text-green-400 flex items-center gap-1"><CheckCircle className="w-3 h-3" /> Guardado {savedAt}</span>}
          <button onClick={save} disabled={saving} className="flex items-center gap-2 px-4 py-2 rounded bg-primary text-primary-foreground text-sm font-semibold hover:bg-primary/90 disabled:opacity-50">
            <Save className="w-4 h-4" />{saving ? "Guardando…" : "Guardar"}
          </button>
        </div>
      </div>
      {error && (
        <div className="flex items-center gap-2 rounded border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-300">
          <AlertCircle className="h-4 w-4 shrink-0" /> {error}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <Field label="Nombre del sitio" value={form.siteName} onChange={f("siteName")} placeholder="Iron Transformation" />
        <Field label="URL del sitio" value={form.siteUrl ?? ""} onChange={f("siteUrl")} placeholder="https://www.irontransformation.com" />
        <Field label="Área de servicio" value={form.serviceArea} onChange={f("serviceArea")} placeholder="Clearwater, St. Petersburg, Tampa, Lakeland, Orlando, and nearby areas." />
         <Field label="Teléfono" value={form.businessPhone ?? ""} onChange={f("businessPhone")} placeholder="+1 813 797 2316" />
        <Field label="Dirección" value={form.businessAddress ?? ""} onChange={f("businessAddress")} placeholder="123 Main St, Clearwater, FL 33755" />
         <Field label="Horario de atención" value={form.businessHours ?? ""} onChange={f("businessHours")} placeholder="Lun–Vie 8AM–5PM · Sáb 9AM–2PM" />
        <Field label="Licencia de Florida" value={form.licenseNumber ?? ""} onChange={f("licenseNumber")} placeholder="Número de licencia (cuando esté confirmado)" />
        <Field label="Imagen OG por defecto" value={form.defaultOgImage ?? ""} onChange={f("defaultOgImage")} placeholder="https://...og-default.jpg" />
        <FaviconUploader value={form.faviconUrl ?? ""} onChange={f("faviconUrl")} />
      </div>
      <div className="border border-border bg-card p-4 flex items-start gap-3">
        <input
          id="show-shop-on-home"
          type="checkbox"
          checked={form.showShopOnHome ?? true}
          onChange={(e) => setForm((p) => ({ ...p, showShopOnHome: e.target.checked }))}
          className="mt-1 h-4 w-4 accent-primary"
        />
        <div>
          <label htmlFor="show-shop-on-home" className="text-sm font-semibold text-foreground cursor-pointer">
            Mostrar productos de la tienda en Home
          </label>
          <p className="text-xs text-muted-foreground mt-1">
            Muestra hasta tres artículos activos de /shop. Los proyectos de cotización no se mezclan en esta sección.
          </p>
        </div>
      </div>
      <div className="border border-primary/40 bg-primary/5 p-4 flex items-start gap-3">
        <input
          id="shop-enabled"
          type="checkbox"
          checked={form.shopEnabled ?? true}
          onChange={(e) => setForm((p) => ({ ...p, shopEnabled: e.target.checked }))}
          className="mt-1 h-4 w-4 accent-primary"
        />
        <div>
          <label htmlFor="shop-enabled" className="text-sm font-semibold text-foreground cursor-pointer">
            Tienda activa
          </label>
          <p className="text-xs text-muted-foreground mt-1">
            Apaga toda la experiencia pública de tienda, catálogo, carrito y checkout sin borrar productos ni órdenes.
          </p>
        </div>
      </div>
      <Field
        label="Descripción del sitio"
        value={form.siteDescription ?? ""}
        onChange={f("siteDescription")}
        placeholder={`Clearwater-based custom iron fabrication. ${SERVICE_AREA_SUMMARY_EN}`}
        multiline
      />
      <Field
        label="Palabras clave principales del negocio"
        value={form.primaryKeywords ?? ""}
        onChange={f("primaryKeywords")}
        placeholder="custom iron railings Florida, iron gates Clearwater FL, ornamental ironwork Pinellas County, iron doors Florida, ..."
        multiline
        hint="Estas keywords se usan como contexto cuando la IA genera SEO para cada página."
      />
      <Field
        label="Audiencia objetivo"
        value={form.targetAudience ?? ""}
        onChange={f("targetAudience")}
        placeholder="Homeowners and commercial property owners in our service area looking for custom iron fabrication..."
        multiline
      />

      <div className="space-y-5 border-t border-border pt-5">
        <div>
          <h3 className="text-sm font-bold uppercase tracking-wider text-foreground">Conversión y confianza</h3>
          <p className="mt-1 text-xs text-muted-foreground">
            Estos valores son opcionales. El sitio no mostrará números, reseñas ni rangos hasta que los confirmes aquí.
          </p>
        </div>
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          <Field label="URL de reseñas de Google" value={form.googleReviewsUrl ?? ""} onChange={f("googleReviewsUrl")} placeholder="https://g.page/r/..." />
          <Field label="Calificación de Google" value={form.googleReviewsRating ?? ""} onChange={f("googleReviewsRating")} placeholder="4.9" />
          <Field label="Cantidad de reseñas" value={form.googleReviewsCount ?? ""} onChange={f("googleReviewsCount")} placeholder="120" />
          <Field label="Rango de precio de portones (EN)" value={form.gatePriceRangeEn ?? ""} onChange={f("gatePriceRangeEn")} placeholder="Typical driveway gates: $X–$Y installed" />
          <Field label="Rango de precio de portones (ES)" value={form.gatePriceRangeEs ?? ""} onChange={f("gatePriceRangeEs")} placeholder="Portones típicos: $X–$Y instalados" />
          <Field label="Rango de precio de puertas (EN)" value={form.doorPriceRangeEn ?? ""} onChange={f("doorPriceRangeEn")} placeholder="Typical iron doors: $X–$Y installed" />
          <Field label="Rango de precio de puertas (ES)" value={form.doorPriceRangeEs ?? ""} onChange={f("doorPriceRangeEs")} placeholder="Puertas de hierro típicas: $X–$Y instaladas" />
        </div>
        <div className="border border-border bg-card p-4">
          <label className="flex items-start gap-3">
            <input
              type="checkbox"
              checked={form.hiringBannerEnabled ?? false}
              onChange={(e) => setForm((p) => ({ ...p, hiringBannerEnabled: e.target.checked }))}
              className="mt-1 h-4 w-4 accent-primary"
            />
            <span>
              <span className="block text-sm font-semibold text-foreground">Mostrar aviso de contratación</span>
              <span className="mt-1 block text-xs text-muted-foreground">Desactivado por defecto para que no compita con la cotización.</span>
            </span>
          </label>
        </div>
      </div>

      <div className="space-y-5 border-t border-border pt-5">
        <div>
          <h3 className="text-sm font-bold uppercase tracking-wider text-foreground">Promoción temporal</h3>
          <p className="mt-1 text-xs text-muted-foreground">Actívala solo con una promoción vigente y desactívala cuando termine.</p>
        </div>
        <label className="flex items-start gap-3 border border-border bg-card p-4">
          <input
            type="checkbox"
            checked={form.seasonalPromoEnabled ?? false}
            onChange={(e) => setForm((p) => ({ ...p, seasonalPromoEnabled: e.target.checked }))}
            className="mt-1 h-4 w-4 accent-primary"
          />
          <span className="text-sm font-semibold text-foreground">Mostrar promoción en Home</span>
        </label>
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          <Field label="Etiqueta de promoción (EN)" value={form.seasonalPromoLabelEn ?? ""} onChange={f("seasonalPromoLabelEn")} placeholder="Seasonal offer" />
          <Field label="Etiqueta de promoción (ES)" value={form.seasonalPromoLabelEs ?? ""} onChange={f("seasonalPromoLabelEs")} placeholder="Promoción de temporada" />
          <Field label="Texto de promoción (EN)" value={form.seasonalPromoTextEn ?? ""} onChange={f("seasonalPromoTextEn")} placeholder="Describe the active offer." multiline />
          <Field label="Texto de promoción (ES)" value={form.seasonalPromoTextEs ?? ""} onChange={f("seasonalPromoTextEs")} placeholder="Describe la oferta vigente." multiline />
          <Field label="CTA de promoción (EN)" value={form.seasonalPromoCtaEn ?? ""} onChange={f("seasonalPromoCtaEn")} placeholder="See the offer" />
          <Field label="CTA de promoción (ES)" value={form.seasonalPromoCtaEs ?? ""} onChange={f("seasonalPromoCtaEs")} placeholder="Ver la promoción" />
        </div>
      </div>

      <div className="border-t border-border pt-5 space-y-5">
        <h3 className="text-sm font-bold text-foreground uppercase tracking-wider">Verificación de motores de búsqueda</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <Field
            label="Google Search Console (meta tag)"
            value={form.googleSearchConsoleCode ?? ""}
            onChange={f("googleSearchConsoleCode")}
            placeholder={'<meta name="google-site-verification" content="..." />'}

            hint="Copia el meta tag de verificación de Google."
          />
          <Field
            label="Bing Webmaster Tools (meta tag)"
            value={form.bingWebmasterCode ?? ""}
            onChange={f("bingWebmasterCode")}
            placeholder={'<meta name="msvalidate.01" content="..." />'}

            hint="Pégalo solo si Bing te entregó un código. La verificación importada desde Search Console no requiere este campo."
          />
          <label className="flex items-start gap-3 border border-border bg-card p-4 md:col-span-2">
            <Checkbox
              id="bing-verified-from-gsc"
              checked={form.bingVerifiedViaGsc ?? false}
              onCheckedChange={(checked) => setForm((previous) => ({
                ...previous,
                bingVerifiedViaGsc: checked === true,
              }))}
              className="mt-1"
            />
            <span>
              <span className="block text-sm font-semibold text-foreground">
                Bing ya está verificado mediante importación desde Google Search Console
              </span>
              <span className="mt-1 block text-xs text-muted-foreground">
                Marca esta opción solo si la propiedad aparece verificada en Bing Webmaster Tools. No agrega una metaetiqueta.
              </span>
            </span>
          </label>
          <Field
            label="Google Analytics ID"
            value={form.googleAnalyticsId ?? ""}
            onChange={f("googleAnalyticsId")}
            placeholder="G-XXXXXXXXXX"
          />
        </div>
      </div>
      <div className="border-t border-border pt-5 space-y-5">
        <div>
          <h3 className="text-sm font-bold text-foreground uppercase tracking-wider">Google Ads · conversiones</h3>
          <p className="text-xs text-muted-foreground mt-1">
            Estos valores se copian desde Google Ads. El sitio solo dispara conversiones después del consentimiento de analytics.
          </p>
        </div>
        <div className={`rounded border p-4 ${googleAdsConversionsReady ? "border-green-500/30 bg-green-500/5" : "border-amber-500/30 bg-amber-500/5"}`}>
          <div className="flex items-center gap-2 text-sm font-semibold">
            {googleAdsConversionsReady
              ? <CheckCircle className="h-4 w-4 text-green-400" />
              : <AlertCircle className="h-4 w-4 text-amber-400" />}
            <span className={googleAdsConversionsReady ? "text-green-300" : "text-amber-300"}>
              {googleAdsConversionsReady ? "Tracking de Google Ads listo para llamadas y formularios" : "Faltan datos de conversiones de Google Ads"}
            </span>
          </div>
          <p className="mt-1 text-xs text-muted-foreground">
            {googleAdsConversionsReady
              ? "El ID y las dos etiquetas están guardados. Las conversiones se enviarán después del consentimiento."
              : "Pega aquí el ID AW- y las etiquetas que Google Ads muestra en las acciones de conversión. No inventes etiquetas ni uses el ID de cliente."}
          </p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <Field
            label="Google Ads Conversion ID"
            value={form.googleAdsConversionId ?? ""}
            onChange={f("googleAdsConversionId")}
            placeholder="AW-123456789"
            hint="ID de etiqueta de Google Ads, no el ID de cliente."
          />
          <Field
            label="Etiqueta de conversión · llamada"
            value={form.googleAdsPhoneConversionLabel ?? ""}
            onChange={f("googleAdsPhoneConversionLabel")}
            placeholder="AbCdEFghIJk"
            hint="Conversión principal para clics en números telefónicos."
          />
          <Field
            label="Etiqueta de conversión · lead"
            value={form.googleAdsLeadConversionLabel ?? ""}
            onChange={f("googleAdsLeadConversionLabel")}
            placeholder="LmNoPQrStUv"
            hint="Conversión secundaria para formularios de cotización enviados."
          />
        </div>
      </div>
    </div>
  );
}

// ── Checklist tab ─────────────────────────────────────────────────────────
function ChecklistTab({ pages, settings }: { pages: SeoPage[]; settings: SeoSettings }) {
  type EmailStatus = {
    provider: "resend" | "smtp";
    ready: boolean;
    missing: string[];
    domainStatus: string;
    domainMessage: string;
    resendWebhookConfigured: boolean;
  };
  type GoogleAdsStatus = {
    configured: boolean;
    connected: boolean;
    customerId: string | null;
    missingConfiguration: string[];
  };
  type GoogleBusinessProfileStatus = {
    configured: boolean;
    connected: boolean;
    accountName: string | null;
    locationName: string | null;
    missingConfiguration: string[];
  };
  type StatusResult<T> = { data: T | null; error: string | null };
  const [connectionLoading, setConnectionLoading] = useState(true);
  const [emailStatus, setEmailStatus] = useState<StatusResult<EmailStatus>>({ data: null, error: null });
  const [googleAdsStatus, setGoogleAdsStatus] = useState<StatusResult<GoogleAdsStatus>>({ data: null, error: null });
  const [businessProfileStatus, setBusinessProfileStatus] = useState<StatusResult<GoogleBusinessProfileStatus>>({ data: null, error: null });

  useEffect(() => {
    let cancelled = false;
    const loadStatus = async <T,>(path: string, label: string): Promise<StatusResult<T>> => {
      try {
        const response = await fetch(`${BASE}${path}`, { credentials: "include", cache: "no-store" });
        return { data: await readJsonResponse<T>(response, `No se pudo consultar ${label}`), error: null };
      } catch (error) {
        return { data: null, error: error instanceof Error ? error.message : `No se pudo consultar ${label}` };
      }
    };
    void Promise.all([
      loadStatus<EmailStatus>("/api/email-marketing/status", "el proveedor de correo"),
      loadStatus<GoogleAdsStatus>("/api/google-ads/status", "Google Ads"),
      loadStatus<GoogleBusinessProfileStatus>("/api/google-business-profile/status", "Google Business Profile"),
    ]).then(([email, ads, businessProfile]) => {
      if (cancelled) return;
      setEmailStatus(email);
      setGoogleAdsStatus(ads);
      setBusinessProfileStatus(businessProfile);
      setConnectionLoading(false);
    });
    return () => { cancelled = true; };
  }, []);

  const checks = [
    { cat: "Configuración", label: "URL del sitio configurada", ok: !!settings.siteUrl },
    { cat: "Configuración", label: "Palabras clave principales definidas", ok: !!(settings.primaryKeywords && settings.primaryKeywords.length > 10) },
    { cat: "Configuración", label: "Descripción del sitio", ok: !!settings.siteDescription },
    { cat: "Páginas", label: "Home: meta title y description", ok: !!(pages.find(p => p.slug === "home")?.metaTitle && pages.find(p => p.slug === "home")?.metaDescription) },
    { cat: "Páginas", label: "Catalog: meta title y description", ok: !!(pages.find(p => p.slug === "catalog")?.metaTitle && pages.find(p => p.slug === "catalog")?.metaDescription) },
    { cat: "Páginas", label: "Portfolio: meta title y description", ok: !!(pages.find(p => p.slug === "portfolio")?.metaTitle && pages.find(p => p.slug === "portfolio")?.metaDescription) },
    { cat: "Páginas", label: "Cotización: título y descripción meta", ok: !!(pages.find(p => p.slug === "quote")?.metaTitle && pages.find(p => p.slug === "quote")?.metaDescription) },
    { cat: "Páginas", label: "Open Graph configurado en Home", ok: !!(pages.find(p => p.slug === "home")?.ogTitle && pages.find(p => p.slug === "home")?.ogDescription) },
    { cat: "Páginas", label: "Schema markup en Home", ok: !!(pages.find(p => p.slug === "home")?.schemaMarkup) },
    { cat: "Motores de búsqueda", label: "Código de verificación Google", ok: !!settings.googleSearchConsoleCode },
    { cat: "Motores de búsqueda", label: "Verificación de Bing", ok: !!settings.bingWebmasterCode || !!settings.bingVerifiedViaGsc },
    { cat: "Analytics", label: "Google Analytics configurado", ok: !!settings.googleAnalyticsId },
    { cat: "Google Ads", label: "Google Ads conversion tag has AW- format", ok: /^AW-\d+$/i.test(settings.googleAdsConversionId?.trim() ?? "") },
    { cat: "Google Ads", label: "Etiqueta de conversión de llamadas", ok: !!settings.googleAdsPhoneConversionLabel?.trim() },
    { cat: "Google Ads", label: "Etiqueta de conversión de formularios", ok: !!settings.googleAdsLeadConversionLabel?.trim() },
  ];

  const passed = checks.filter(c => c.ok).length;
  const pct = Math.round((passed / checks.length) * 100);
  const categories = [...new Set(checks.map(c => c.cat))];
  const connectionRows = [
    {
      label: "Proveedor de correo",
      state: connectionLoading ? "Consultando…" : emailStatus.data
        ? `${emailStatus.data.provider.toUpperCase()} · ${emailStatus.data.ready ? "configurado" : "bloqueado"}`
        : "No verificado",
      detail: connectionLoading
        ? "Leyendo el estado del servidor."
        : emailStatus.data
          ? emailStatus.data.missing.length
            ? emailStatus.data.missing.join(" · ")
            : emailStatus.data.provider === "resend"
              ? `${emailStatus.data.domainStatus}: ${emailStatus.data.domainMessage}`
              : "SMTP está configurado; la entrega individual requiere eventos del proveedor."
          : emailStatus.error,
      ok: Boolean(emailStatus.data?.ready),
    },
    {
      label: "Seguimiento de entrega por Resend",
      state: connectionLoading ? "Consultando…" : !emailStatus.data
        ? "No verificado"
        : emailStatus.data.provider !== "resend"
          ? "No aplica al proveedor activo"
          : emailStatus.data.resendWebhookConfigured ? "Webhook firmado configurado" : "Webhook pendiente",
      detail: connectionLoading
        ? "Leyendo el estado del servidor."
        : !emailStatus.data
          ? emailStatus.error || "No se pudo verificar el proveedor."
          : emailStatus.data.provider === "resend"
            ? emailStatus.data.resendWebhookConfigured
              ? "Los estados de entrega, rebote y queja dependen de eventos autenticados."
              : "Sin el secreto del webhook no se confirman entregas, rebotes ni quejas."
            : "SMTP no aporta eventos de entrega mediante Resend.",
      ok: emailStatus.data?.provider === "resend" ? emailStatus.data.resendWebhookConfigured : false,
    },
    {
      label: "Google Ads OAuth",
      state: connectionLoading ? "Consultando…" : googleAdsStatus.data
        ? googleAdsStatus.data.connected
          ? googleAdsStatus.data.customerId ? "Conectado · cuenta seleccionada" : "Conectado · falta seleccionar cuenta"
          : "No conectado"
        : "No verificado",
      detail: connectionLoading
        ? "Leyendo la conexión guardada."
        : googleAdsStatus.data
          ? googleAdsStatus.data.missingConfiguration.length
            ? `Falta configuración externa: ${googleAdsStatus.data.missingConfiguration.join(", ")}`
            : googleAdsStatus.data.connected
              ? "La conexión OAuth está activa; esto no confirma conversiones."
              : "Completa OAuth desde Configuración de API para habilitar reportes."
          : googleAdsStatus.error,
      ok: Boolean(googleAdsStatus.data?.connected && googleAdsStatus.data.customerId),
    },
    {
      label: "Google Business Profile",
      state: connectionLoading ? "Consultando…" : businessProfileStatus.data
        ? businessProfileStatus.data.connected
          ? businessProfileStatus.data.locationName ? "Conectado · ubicación seleccionada" : "Conectado · falta elegir ubicación"
          : "No conectado"
        : "No verificado",
      detail: connectionLoading
        ? "Leyendo la conexión guardada."
        : businessProfileStatus.data
          ? businessProfileStatus.data.missingConfiguration.length
            ? `Falta configuración externa: ${businessProfileStatus.data.missingConfiguration.join(", ")}`
            : businessProfileStatus.data.connected
              ? businessProfileStatus.data.accountName || "La cuenta está autorizada; confirma la ficha comercial."
              : "La conexión OAuth y la ficha se configuran desde Configuración de API."
          : businessProfileStatus.error,
      ok: Boolean(businessProfileStatus.data?.connected && businessProfileStatus.data.locationName),
    },
    {
      label: "Google Analytics y Search Console",
      state: settings.googleAnalyticsId || settings.googleSearchConsoleCode ? "Códigos guardados · conexión no verificada" : "Sin códigos guardados",
      detail: "El panel guarda el ID de medición y el código de verificación; no consulta cuentas ni reportes de Google.",
      ok: false,
    },
    {
      label: "Rankings reales de Google",
      state: "Fuente no conectada",
      detail: "El mapa editorial no representa posiciones. No se muestran rankings hasta conectar una fuente autorizada.",
      ok: false,
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-foreground mb-1">Lista de comprobación SEO</h2>
        <p className="text-sm text-muted-foreground">{passed} de {checks.length} items completados ({pct}%)</p>
        <p className="mt-2 max-w-3xl text-xs leading-relaxed text-muted-foreground">
          El porcentaje refleja únicamente configuración y metadata guardadas. Las conexiones OAuth, los códigos de medición y los eventos de entrega se muestran por separado.
        </p>
      </div>
      <div className="w-full bg-secondary rounded-full h-3">
        <div
          className={`h-3 rounded-full transition-all ${pct >= 80 ? "bg-green-500" : pct >= 50 ? "bg-yellow-500" : "bg-red-500"}`}
          style={{ width: `${pct}%` }}
        />
      </div>
      <div className="space-y-4">
        {categories.map(cat => (
          <div key={cat}>
            <h3 className="text-xs font-bold text-muted-foreground uppercase tracking-wider mb-2">{cat}</h3>
            <div className="space-y-1">
              {checks.filter(c => c.cat === cat).map(c => (
                <div key={c.label} className={`flex items-center gap-3 p-3 rounded-lg border ${c.ok ? "border-green-500/20 bg-green-500/5" : "border-border bg-secondary/30"}`}>
                  <div className={`w-5 h-5 rounded-full flex items-center justify-center flex-shrink-0 ${c.ok ? "bg-green-500/20 text-green-400" : "bg-muted text-muted-foreground"}`}>
                    {c.ok ? <CheckCircle className="w-3 h-3" /> : <AlertCircle className="w-3 h-3" />}
                  </div>
                  <span className={`text-sm ${c.ok ? "text-foreground" : "text-muted-foreground"}`}>{c.label}</span>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
      <section className="space-y-3 border border-border bg-card p-4" aria-labelledby="seo-connection-status">
        <div>
          <h3 id="seo-connection-status" className="text-sm font-bold uppercase tracking-widest">Conexiones y bloqueos comprobados</h3>
          <p className="mt-1 text-xs text-muted-foreground">Solo lectura; consultar estados no envía mensajes ni modifica cuentas.</p>
        </div>
        <div className="space-y-2">
          {connectionRows.map((row) => (
            <div key={row.label} className="grid gap-2 border border-border p-3 sm:grid-cols-[220px_220px_1fr] sm:items-start">
              <span className="text-sm font-semibold">{row.label}</span>
              <span className={`text-xs font-bold ${row.ok ? "text-green-700" : "text-amber-700"}`}>{row.state}</span>
              <span className="text-xs leading-relaxed text-muted-foreground">{row.detail || "No se pudo verificar el estado con esta sesión."}</span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

// ── Keyword strategy tab ───────────────────────────────────────────────────
function KeywordStrategyTab() {
  const [strategy, setStrategy] = useState<KeywordStrategyResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [applying, setApplying] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [actionId, setActionId] = useState<number | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pageTypeFilter, setPageTypeFilter] = useState<"all" | "service" | "city">("all");
  const [languageFilter, setLanguageFilter] = useState<"all" | "en" | "es">("all");
  const [targetSearch, setTargetSearch] = useState("");
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editDraft, setEditDraft] = useState<Partial<KeywordTarget>>({});
  const [newTarget, setNewTarget] = useState({
    keyword: "",
    language: "en" as "en" | "es",
    intent: "commercial" as KeywordTarget["intent"],
    priority: "medium" as KeywordTarget["priority"],
    role: "supporting" as KeywordTarget["role"],
    pageSlug: "",
  });
  const [suggestionPage, setSuggestionPage] = useState("");
  const [suggestionLanguage, setSuggestionLanguage] = useState<"en" | "es">("en");

  async function loadStrategy() {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch(`${BASE}/api/seo/keyword-strategy`, { credentials: "include" });
      const next = await readJsonResponse<KeywordStrategyResponse>(response, "No se pudo cargar el mapa de keywords");
      setStrategy(next);
      const firstPage = next.pages.find((page) => page.pageType === "service" || page.pageType === "city")?.pageSlug
        ?? next.pages[0]?.pageSlug
        ?? "";
      setNewTarget((current) => ({ ...current, pageSlug: current.pageSlug || firstPage }));
      setSuggestionPage((current) => current || firstPage);
    } catch (e: any) {
      setError(e?.message ?? "No se pudo cargar el mapa de keywords");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { void loadStrategy(); }, []);

  async function applyStrategy() {
    if (!window.confirm("¿Aplicar la selección aprobada al SEO? Se conservarán las keywords existentes y se añadirá un registro al historial.")) return;
    setApplying(true);
    setMessage(null);
    setError(null);
    try {
      const response = await fetch(`${BASE}/api/seo/keyword-strategy/apply`, { method: "POST", credentials: "include" });
      const result = await readJsonResponse<{ pagesUpdated: number; keywordsAdded: number; settingsUpdated: boolean }>(
        response,
        "No se pudo aplicar el mapa de keywords",
      );
      setMessage(`Selección aplicada: ${result.keywordsAdded} keywords añadidas en ${result.pagesUpdated} páginas${result.settingsUpdated ? " y configuración principal actualizada" : ""}.`);
      await loadStrategy();
    } catch (e: any) {
      setError(e?.message ?? "No se pudo aplicar el mapa de keywords");
    } finally {
      setApplying(false);
    }
  }

  async function createTarget() {
    if (!newTarget.keyword.trim() || !newTarget.pageSlug) {
      setError("Escribe una keyword y selecciona una página.");
      return;
    }
    setSaving(true);
    setError(null);
    setMessage(null);
    try {
      const response = await fetch(`${BASE}/api/seo/keyword-targets`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(newTarget),
      });
      await readJsonResponse(response, "No se pudo guardar la keyword");
      setNewTarget((current) => ({ ...current, keyword: "" }));
      setMessage("Keyword guardada. Revisa los conflictos antes de aplicarla.");
      await loadStrategy();
    } catch (e: any) {
      setError(e?.message ?? "No se pudo guardar la keyword");
    } finally {
      setSaving(false);
    }
  }

  function beginEdit(target: KeywordTarget) {
    setEditingId(target.id);
    setEditDraft({
      keyword: target.keyword,
      language: target.language,
      intent: target.intent,
      priority: target.priority,
      role: target.role,
      pageSlug: target.pageSlug,
      isActive: target.isActive,
    });
  }

  async function saveTarget(id: number) {
    setActionId(id);
    setError(null);
    try {
      const response = await fetch(`${BASE}/api/seo/keyword-targets/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(editDraft),
      });
      await readJsonResponse(response, "No se pudo actualizar la keyword");
      setEditingId(null);
      setMessage("Keyword actualizada.");
      await loadStrategy();
    } catch (e: any) {
      setError(e?.message ?? "No se pudo actualizar la keyword");
    } finally {
      setActionId(null);
    }
  }

  async function toggleTarget(target: KeywordTarget) {
    setActionId(target.id);
    setError(null);
    try {
      const response = await fetch(`${BASE}/api/seo/keyword-targets/${target.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ isActive: !target.isActive }),
      });
      await readJsonResponse(response, "No se pudo cambiar el estado de la keyword");
      setMessage(target.isActive ? "Keyword desactivada; se conservará en el historial." : "Keyword activada.");
      await loadStrategy();
    } catch (e: any) {
      setError(e?.message ?? "No se pudo cambiar el estado de la keyword");
    } finally {
      setActionId(null);
    }
  }

  async function generateSuggestions() {
    if (!suggestionPage) {
      setError("Selecciona una página para generar sugerencias.");
      return;
    }
    setGenerating(true);
    setError(null);
    setMessage(null);
    try {
      const response = await fetch(`${BASE}/api/seo/keyword-targets/suggestions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ pageSlug: suggestionPage, language: suggestionLanguage, count: 8 }),
      });
      const result = await readJsonResponse<{ suggestions: SeoRecommendation[] }>(response, "No se pudieron generar sugerencias");
      setMessage(`${result.suggestions.length} sugerencias guardadas para revisión. La IA no consultó rankings ni volumen.`);
      await loadStrategy();
    } catch (e: any) {
      setError(e?.message ?? "No se pudieron generar sugerencias");
    } finally {
      setGenerating(false);
    }
  }

  async function updateProposal(id: number, status: "approved" | "rejected") {
    setActionId(id);
    setError(null);
    try {
      const response = await fetch(`${BASE}/api/seo/agent/recommendations/${id}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ status }),
      });
      await readJsonResponse(response, "No se pudo actualizar la propuesta");
      setMessage(status === "approved" ? "Propuesta aprobada. Ahora puedes guardarla como objetivo." : "Propuesta rechazada.");
      await loadStrategy();
    } catch (e: any) {
      setError(e?.message ?? "No se pudo actualizar la propuesta");
    } finally {
      setActionId(null);
    }
  }

  async function saveProposal(id: number) {
    setActionId(id);
    setError(null);
    try {
      const response = await fetch(`${BASE}/api/seo/keyword-targets/proposals/${id}/save`, {
        method: "POST",
        credentials: "include",
      });
      await readJsonResponse(response, "No se pudo guardar la propuesta");
      setMessage("Propuesta guardada como keyword activa. Puedes aplicar el mapa al SEO cuando termines de revisar.");
      await loadStrategy();
    } catch (e: any) {
      setError(e?.message ?? "No se pudo guardar la propuesta");
    } finally {
      setActionId(null);
    }
  }

  if (loading) {
    return <div className="flex items-center justify-center h-64"><RefreshCw className="w-6 h-6 animate-spin text-muted-foreground" /></div>;
  }

  if (error && !strategy) {
    return (
      <div className="border border-red-500/30 bg-red-500/5 rounded-lg p-6 text-center">
        <AlertCircle className="w-7 h-7 mx-auto text-red-400 mb-2" />
        <p className="text-sm text-red-800 dark:text-red-200">{error}</p>
        <button onClick={() => void loadStrategy()} className="mt-4 inline-flex items-center gap-2 px-3 py-2 rounded bg-primary text-primary-foreground text-sm font-semibold">
          <RefreshCw className="w-4 h-4" /> Reintentar
        </button>
      </div>
    );
  }

  const pages = strategy?.pages ?? [];
  const targets = strategy?.targets ?? [];
  const proposals = strategy?.proposals ?? [];
  const visiblePages = pages.filter((page) => pageTypeFilter === "all" || page.pageType === pageTypeFilter);
  const visibleTargets = targets.filter((target) =>
    (pageTypeFilter === "all" || target.pageType === pageTypeFilter)
    && (languageFilter === "all" || target.language === languageFilter)
    && (!targetSearch.trim() || `${target.keyword} ${target.pageTitle} ${target.pageSlug}`.toLowerCase().includes(targetSearch.trim().toLowerCase())),
  );
  const missingCount = visiblePages.reduce((total, page) =>
    total + page.languages.filter((item) => (languageFilter === "all" || item.language === languageFilter) && item.needsCoverage).length, 0);
  const highPriorityCount = targets.filter((target) => target.priority === "high").length;
  const pendingProposals = proposals.filter((proposal) => proposal.status === "pending").length;
  const pageOptions = pages.filter((page) => page.pageType === "service" || page.pageType === "city" || page.pageSlug === "home");

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-foreground">Keywords administrables</h2>
          <p className="text-sm text-muted-foreground mt-1 max-w-3xl">
            Objetivos editoriales separados por página e idioma. Generar, aprobar, guardar y aplicar son pasos distintos; las keywords no representan posiciones ni volumen de Google.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button onClick={() => void loadStrategy()} className="inline-flex items-center gap-2 px-3 py-2 rounded border border-border bg-secondary text-foreground text-sm hover:bg-secondary/80">
            <RefreshCw className="w-4 h-4" /> Actualizar
          </button>
          <button
            onClick={() => void applyStrategy()}
            disabled={applying}
            className="inline-flex items-center gap-2 px-4 py-2 rounded bg-primary text-primary-foreground text-sm font-semibold hover:bg-primary/90 disabled:opacity-50"
          >
            {applying ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Target className="w-4 h-4" />}
            {applying ? "Aplicando…" : "Aplicar al SEO"}
          </button>
        </div>
      </div>

      {message && <div className="border border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-500/30 dark:bg-emerald-500/5 dark:text-emerald-200 rounded-lg px-4 py-3 text-sm">{message}</div>}
      {error && <div className="border border-red-300 bg-red-50 text-red-800 dark:border-red-500/30 dark:bg-red-500/5 dark:text-red-200 rounded-lg px-4 py-3 text-sm">{error}</div>}

      <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
        {[
          [String(strategy?.targetCount ?? 0), "Objetivos activos"],
          [String(highPriorityCount), "Prioridad alta"],
          [String(strategy?.conflicts.length ?? 0), "Conflictos"],
          [String(pendingProposals), "Propuestas por revisar"],
        ].map(([value, label]) => (
          <div key={label} className="bg-card border border-border rounded-lg p-4">
            <div className="text-2xl font-bold text-foreground">{value}</div>
            <div className="text-xs text-muted-foreground uppercase tracking-wider mt-1">{label}</div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-card border border-border rounded-lg p-5 space-y-4">
          <div>
            <h3 className="font-semibold text-foreground">Añadir keyword manualmente</h3>
            <p className="text-xs text-muted-foreground mt-1">La fila queda activa y aparece en el análisis de conflictos antes de aplicarla.</p>
          </div>
          <input
            value={newTarget.keyword}
            onChange={(event) => setNewTarget((current) => ({ ...current, keyword: event.target.value }))}
            placeholder="custom iron gates Clearwater"
            className="w-full bg-secondary border border-border rounded px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
          />
          <div className="grid grid-cols-2 gap-2">
            <select value={newTarget.pageSlug} onChange={(event) => setNewTarget((current) => ({ ...current, pageSlug: event.target.value }))} className="bg-secondary border border-border rounded px-3 py-2 text-sm text-foreground">
              <option value="">Página objetivo</option>
              {pageOptions.map((page) => <option key={page.pageSlug} value={page.pageSlug}>{page.pageTitle} · {page.path}</option>)}
            </select>
            <select value={newTarget.language} onChange={(event) => setNewTarget((current) => ({ ...current, language: event.target.value as "en" | "es" }))} className="bg-secondary border border-border rounded px-3 py-2 text-sm text-foreground">
              <option value="en">English</option>
              <option value="es">Español</option>
            </select>
            <select value={newTarget.intent} onChange={(event) => setNewTarget((current) => ({ ...current, intent: event.target.value as KeywordTarget["intent"] }))} className="bg-secondary border border-border rounded px-3 py-2 text-sm text-foreground">
              <option value="commercial">Comercial</option>
              <option value="local">Local</option>
              <option value="informational">Informacional</option>
              <option value="brand">Marca</option>
            </select>
            <select value={newTarget.priority} onChange={(event) => setNewTarget((current) => ({ ...current, priority: event.target.value as KeywordTarget["priority"] }))} className="bg-secondary border border-border rounded px-3 py-2 text-sm text-foreground">
              <option value="high">Alta</option>
              <option value="medium">Media</option>
            </select>
          </div>
          <div className="flex items-center justify-between gap-3">
            <label className="flex items-center gap-2 text-xs text-muted-foreground">
              <input type="checkbox" checked={newTarget.role === "primary"} onChange={(event) => setNewTarget((current) => ({ ...current, role: event.target.checked ? "primary" : "supporting" }))} className="accent-primary" />
              Keyword principal
            </label>
            <button onClick={() => void createTarget()} disabled={saving} className="inline-flex items-center gap-2 px-3 py-2 rounded bg-primary text-primary-foreground text-sm font-semibold hover:bg-primary/90 disabled:opacity-50">
              <Save className="w-4 h-4" /> {saving ? "Guardando…" : "Guardar keyword"}
            </button>
          </div>
        </div>

        <div className="bg-card border border-border rounded-lg p-5 space-y-4">
          <div>
            <h3 className="font-semibold text-foreground">Sugerencias con IA</h3>
            <p className="text-xs text-muted-foreground mt-1">Usa el título, H1, descripción y área de la página. No consulta rankings ni inventa métricas.</p>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <select value={suggestionPage} onChange={(event) => setSuggestionPage(event.target.value)} className="bg-secondary border border-border rounded px-3 py-2 text-sm text-foreground">
              <option value="">Página objetivo</option>
              {pageOptions.map((page) => <option key={page.pageSlug} value={page.pageSlug}>{page.pageTitle}</option>)}
            </select>
            <select value={suggestionLanguage} onChange={(event) => setSuggestionLanguage(event.target.value as "en" | "es")} className="bg-secondary border border-border rounded px-3 py-2 text-sm text-foreground">
              <option value="en">English</option>
              <option value="es">Español</option>
            </select>
          </div>
          <button onClick={() => void generateSuggestions()} disabled={generating} className="inline-flex items-center gap-2 px-3 py-2 rounded border border-primary/40 bg-primary/10 text-primary text-sm font-semibold hover:bg-primary/20 disabled:opacity-50">
            {generating ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
            {generating ? "Generando…" : "Generar 8 sugerencias"}
          </button>
          <p className="text-xs text-muted-foreground">Después debes aprobar y guardar cada propuesta. Una propuesta aprobada todavía no cambia la página pública.</p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <select value={pageTypeFilter} onChange={(event) => setPageTypeFilter(event.target.value as "all" | "service" | "city")} className="bg-secondary border border-border rounded px-3 py-2 text-sm text-foreground">
          <option value="all">Servicios y ciudades</option>
          <option value="service">Solo servicios</option>
          <option value="city">Solo ciudades</option>
        </select>
        <select value={languageFilter} onChange={(event) => setLanguageFilter(event.target.value as "all" | "en" | "es")} className="bg-secondary border border-border rounded px-3 py-2 text-sm text-foreground">
          <option value="all">Todos los idiomas</option>
          <option value="en">English</option>
          <option value="es">Español</option>
        </select>
        <input value={targetSearch} onChange={(event) => setTargetSearch(event.target.value)} placeholder="Buscar keyword o página…" className="min-w-[220px] flex-1 bg-secondary border border-border rounded px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-primary" />
        <span className="text-xs text-muted-foreground">{visibleTargets.length} objetivos visibles · {missingCount} brechas de cobertura</span>
      </div>

      {(strategy?.conflicts.length ?? 0) > 0 && (
        <div className="bg-amber-500/5 border border-amber-500/30 rounded-lg p-5 space-y-3">
          <div className="flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-amber-300 mt-0.5 shrink-0" />
            <div>
              <h3 className="font-semibold text-foreground">Conflictos de canibalización</h3>
              <p className="text-xs text-muted-foreground mt-1">Revisa que una misma búsqueda no compita entre una landing general y una landing local.</p>
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
            {strategy?.conflicts.slice(0, 12).map((conflict) => (
              <div key={`${conflict.keyword}-${conflict.pageSlugs.join("|")}`} className="rounded border border-amber-500/20 bg-card p-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-foreground">{conflict.keyword}</span>
                  <span className="text-[10px] uppercase text-amber-300">{conflict.severity === "high" ? "Intención distinta" : "Compartida"}</span>
                </div>
                <p className="mt-1 text-xs text-muted-foreground">{conflict.message}</p>
                <p className="mt-2 text-[11px] text-primary">{conflict.pageSlugs.map((slug) => `/${slug}`).join(" · ")}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="bg-card border border-border rounded-lg overflow-hidden">
        <div className="px-4 py-3 border-b border-border">
          <h3 className="font-semibold text-foreground">Cobertura por página e idioma</h3>
          <p className="text-xs text-muted-foreground mt-1">Una brecha indica menos de tres objetivos en un idioma para servicios y ciudades; no es una medición de ranking.</p>
        </div>
        <div className="divide-y divide-border">
          {visiblePages.map((page) => (
            <div key={page.pageSlug} className="p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="font-semibold text-foreground">{page.pageTitle}</div>
                  <div className="text-xs text-primary mt-1">{page.path} · {page.pageType === "city" ? "Ciudad" : page.pageType === "service" ? "Servicio" : "Página"}</div>
                </div>
                <span className={`text-xs font-semibold ${page.missingKeywords.length || page.conflictCount ? "text-amber-700 dark:text-amber-300" : "text-emerald-700 dark:text-emerald-400"}`}>
                  {page.missingKeywords.length ? `${page.missingKeywords.length} sin aplicar` : page.conflictCount ? `${page.conflictCount} en conflicto` : "Cobertura lista"}
                </span>
              </div>
              <div className="mt-3 grid grid-cols-1 md:grid-cols-2 gap-2">
                {page.languages.map((item) => (
                  <div key={item.language} className={`rounded border p-3 ${item.needsCoverage ? "border-amber-500/30 bg-amber-500/5" : "border-border bg-secondary/20"}`}>
                    <div className="flex justify-between text-xs">
                      <span className="font-semibold text-foreground">{item.language === "es" ? "Español" : "English"}</span>
                      <span className={item.needsCoverage ? "text-amber-300" : "text-emerald-400"}>{item.count} objetivos · {item.primaryCount} principal</span>
                    </div>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {item.keywords.slice(0, 8).map((keyword) => <span key={keyword} className="text-[11px] rounded bg-secondary px-2 py-1 text-muted-foreground">{keyword}</span>)}
                      {item.keywords.length > 8 && <span className="text-[11px] px-2 py-1 text-muted-foreground">+{item.keywords.length - 8}</span>}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="bg-card border border-border rounded-lg overflow-hidden">
        <div className="px-4 py-3 border-b border-border">
          <h3 className="font-semibold text-foreground">Objetivos editables</h3>
          <p className="text-xs text-muted-foreground mt-1">Los objetivos de estrategia inicial se materializan para poder editarlos; desactivar conserva el registro y evita aplicarlo.</p>
        </div>
        <div className="divide-y divide-border">
          {visibleTargets.map((target) => {
            const editing = editingId === target.id;
            return (
              <div key={target.id} className={`p-4 ${target.isActive ? "" : "opacity-60"}`}>
                {editing ? (
                  <div className="grid grid-cols-1 md:grid-cols-6 gap-2 items-end">
                    <input value={String(editDraft.keyword ?? "")} onChange={(event) => setEditDraft((draft) => ({ ...draft, keyword: event.target.value }))} className="md:col-span-2 bg-secondary border border-primary rounded px-2 py-2 text-sm text-foreground" />
                    <select value={String(editDraft.pageSlug ?? "")} onChange={(event) => setEditDraft((draft) => ({ ...draft, pageSlug: event.target.value }))} className="bg-secondary border border-primary rounded px-2 py-2 text-sm text-foreground">
                      {pageOptions.map((page) => <option key={page.pageSlug} value={page.pageSlug}>{page.pageTitle}</option>)}
                    </select>
                    <select value={String(editDraft.language ?? "en")} onChange={(event) => setEditDraft((draft) => ({ ...draft, language: event.target.value as "en" | "es" }))} className="bg-secondary border border-primary rounded px-2 py-2 text-sm text-foreground">
                      <option value="en">EN</option><option value="es">ES</option>
                    </select>
                    <select value={String(editDraft.intent ?? "commercial")} onChange={(event) => setEditDraft((draft) => ({ ...draft, intent: event.target.value as KeywordTarget["intent"] }))} className="bg-secondary border border-primary rounded px-2 py-2 text-sm text-foreground">
                      <option value="commercial">Comercial</option><option value="local">Local</option><option value="informational">Info</option><option value="brand">Marca</option>
                    </select>
                    <select value={String(editDraft.priority ?? "medium")} onChange={(event) => setEditDraft((draft) => ({ ...draft, priority: event.target.value as KeywordTarget["priority"] }))} className="bg-secondary border border-primary rounded px-2 py-2 text-sm text-foreground">
                      <option value="high">Alta</option><option value="medium">Media</option>
                    </select>
                    <select value={String(editDraft.role ?? "supporting")} onChange={(event) => setEditDraft((draft) => ({ ...draft, role: event.target.value as KeywordTarget["role"] }))} className="bg-secondary border border-primary rounded px-2 py-2 text-sm text-foreground">
                      <option value="primary">Principal</option><option value="supporting">Apoyo</option>
                    </select>
                    <div className="flex gap-2">
                      <button onClick={() => void saveTarget(target.id)} disabled={actionId !== null} className="flex-1 rounded bg-primary px-2 py-2 text-xs font-semibold text-primary-foreground disabled:opacity-50">{actionId === target.id ? "…" : "Guardar"}</button>
                      <button onClick={() => setEditingId(null)} className="rounded border border-border px-2 py-2 text-xs text-muted-foreground">Cancelar</button>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center gap-3">
                    <div className="min-w-[220px] flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-medium text-foreground">{target.keyword}</span>
                        <span className={`text-[10px] rounded px-1.5 py-0.5 ${target.role === "primary" ? "bg-primary/10 text-primary" : "bg-secondary text-muted-foreground"}`}>{target.role === "primary" ? "principal" : "apoyo"}</span>
                        <span className="text-[10px] uppercase text-muted-foreground">{target.language}</span>
                      </div>
                      <div className="mt-1 text-[11px] text-muted-foreground">{target.pageTitle} · {target.intent} · prioridad {target.priority} · {target.source === "strategy" ? "mapa inicial" : target.source}</div>
                    </div>
                    <button onClick={() => beginEdit(target)} className="inline-flex items-center gap-1 rounded border border-border px-2.5 py-1.5 text-xs text-muted-foreground hover:text-foreground"><Save className="w-3 h-3" /> Editar</button>
                    <button onClick={() => void toggleTarget(target)} disabled={actionId !== null} className="inline-flex items-center gap-1 rounded border border-border px-2.5 py-1.5 text-xs text-muted-foreground hover:text-foreground disabled:opacity-50">{target.isActive ? "Desactivar" : "Activar"}</button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      <div className="bg-card border border-border rounded-lg overflow-hidden">
        <div className="px-4 py-3 border-b border-border">
          <h3 className="font-semibold text-foreground">Propuestas pendientes de revisión</h3>
          <p className="text-xs text-muted-foreground mt-1">Aprobar registra la decisión; guardar la convierte en objetivo. Ninguna de estas acciones publica o cambia metadata por sí sola.</p>
        </div>
        <div className="divide-y divide-border">
          {proposals.length === 0 && <div className="p-6 text-sm text-muted-foreground">Todavía no hay propuestas. Selecciona una página y genera sugerencias con IA.</div>}
          {proposals.slice(0, 24).map((proposal) => {
            const evidence = proposal.evidence ?? {};
            const duplicate = evidence.duplicate === true || evidence.conflict === true;
            return (
              <div key={proposal.id} className="p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-medium text-foreground">{proposal.proposedValue}</span>
                      <span className="text-[10px] uppercase text-muted-foreground">{String(evidence.language ?? "en")}</span>
                      <span className={`text-[10px] uppercase ${duplicate ? "text-amber-300" : "text-emerald-400"}`}>{duplicate ? "Revisar conflicto" : "Sin conflicto detectado"}</span>
                    </div>
                    <p className="mt-1 text-xs text-primary">/{proposal.pageSlug}</p>
                  </div>
                  <span className={`text-xs ${proposal.status === "pending" ? "text-amber-300" : proposal.status === "approved" ? "text-emerald-400" : proposal.status === "applied" ? "text-primary" : "text-red-300"}`}>
                    {proposal.status === "pending" ? "Pendiente" : proposal.status === "approved" ? "Aprobada" : proposal.status === "applied" ? "Guardada" : "Rechazada"}
                  </span>
                </div>
                <p className="mt-2 text-sm text-muted-foreground">{proposal.rationale}</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {proposal.status === "pending" && (
                    <>
                      <button onClick={() => void updateProposal(proposal.id, "approved")} disabled={actionId !== null} className="inline-flex items-center gap-1.5 rounded bg-green-500/10 px-3 py-1.5 text-xs text-green-300 hover:bg-green-500/20 disabled:opacity-50"><ThumbsUp className="w-3.5 h-3.5" /> Aprobar</button>
                      <button onClick={() => void updateProposal(proposal.id, "rejected")} disabled={actionId !== null} className="inline-flex items-center gap-1.5 rounded bg-red-500/10 px-3 py-1.5 text-xs text-red-300 hover:bg-red-500/20 disabled:opacity-50"><ThumbsDown className="w-3.5 h-3.5" /> Rechazar</button>
                    </>
                  )}
                  {proposal.status === "approved" && (
                    <button onClick={() => void saveProposal(proposal.id)} disabled={actionId !== null} className="inline-flex items-center gap-1.5 rounded bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-50"><Save className="w-3.5 h-3.5" /> Guardar como objetivo</button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="rounded-lg border border-blue-500/30 bg-blue-500/5 p-4 text-sm">
        <div className="flex items-start gap-3">
          <AlertCircle className="w-4 h-4 text-blue-300 mt-0.5 shrink-0" />
          <div>
            <p className="font-semibold text-blue-200">Fuente de rankings SERP no conectada</p>
            <p className="text-xs text-blue-200/70 mt-1">El mapa es una herramienta editorial. Las posiciones reales se mantienen separadas y no se inventan hasta conectar una fuente autorizada.</p>
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Pestaña de automatización SEO ─────────────────────────────────────────
function SeoAgentTab() {
  const [agentSettings, setAgentSettings] = useState<SeoAgentSettings>({
    autonomyMode: "suggest",
    scanFrequency: "manual",
    targetServices: ["gates", "fencing", "railings", "stairs", "iron-doors"],
    targetCities: ["Clearwater", "Tampa", "St. Petersburg"],
    targetKeywords: [],
    competitors: [],
    aiRules: "Usa solo hechos comprobables. No inventes premios, certificaciones, ubicaciones, reseñas ni proyectos.",
  });
  const [recommendations, setRecommendations] = useState<SeoRecommendation[]>([]);
  const [runs, setRuns] = useState<SeoAgentRun[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [running, setRunning] = useState(false);
  const [actionId, setActionId] = useState<number | null>(null);
  const [bulkApplying, setBulkApplying] = useState(false);
  const [bulkResult, setBulkResult] = useState<BulkApplyResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const [filter, setFilter] = useState("pending");

  async function loadAgent() {
    setLoading(true);
    setError(null);
    try {
      const [settingsRes, recsRes, runsRes] = await Promise.all([
        fetch(`${BASE}/api/seo/agent/settings`, { credentials: "include" }),
        fetch(`${BASE}/api/seo/agent/recommendations`, { credentials: "include" }),
        fetch(`${BASE}/api/seo/agent/runs`, { credentials: "include" }),
      ]);
      const [settings, recs, runRows] = await Promise.all([
        readJsonResponse<SeoAgentSettings>(settingsRes, "No se pudo cargar la configuración del agente"),
        readJsonResponse<SeoRecommendation[]>(recsRes, "No se pudieron cargar las recomendaciones"),
        readJsonResponse<SeoAgentRun[]>(runsRes, "No se pudo cargar el historial del agente"),
      ]);
      setAgentSettings(settings);
      setRecommendations(Array.isArray(recs) ? recs : []);
      setRuns(Array.isArray(runRows) ? runRows : []);
    } catch (e: any) {
      setError(e?.message ?? "No se pudo cargar la automatización SEO");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { void loadAgent(); }, []);

  async function saveAgentSettings() {
    setSaving(true);
    setError(null);
    try {
      const response = await fetch(`${BASE}/api/seo/agent/settings`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(agentSettings),
      });
      const updated = await readJsonResponse<SeoAgentSettings>(response, "No se pudo guardar la configuración del agente");
      setAgentSettings(updated);
      setSavedAt(new Date().toLocaleTimeString());
    } catch (e: any) {
      setError(e?.message ?? "No se pudo guardar la configuración del agente");
    } finally {
      setSaving(false);
    }
  }

  async function runAudit() {
    setRunning(true);
    setError(null);
    try {
      const response = await fetch(`${BASE}/api/seo/agent/run`, {
        method: "POST",
        credentials: "include",
      });
      await readJsonResponse<SeoAgentRun>(response, "No se pudo ejecutar la auditoría SEO");
      await loadAgent();
    } catch (e: any) {
      setError(e?.message ?? "No se pudo ejecutar la auditoría SEO");
    } finally {
      setRunning(false);
    }
  }

  async function updateRecommendation(id: number, status: "approved" | "rejected") {
    setActionId(id);
    setError(null);
    try {
      const response = await fetch(`${BASE}/api/seo/agent/recommendations/${id}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ status }),
      });
      await readJsonResponse(response, "No se pudo actualizar la recomendación");
      setFilter("all");
      await loadAgent();
    } catch (e: any) {
      setError(e?.message ?? "No se pudo actualizar la recomendación");
    } finally {
      setActionId(null);
    }
  }

  async function applyRecommendation(id: number) {
    setActionId(id);
    setError(null);
    try {
      const response = await fetch(`${BASE}/api/seo/agent/recommendations/${id}/apply`, {
        method: "POST",
        credentials: "include",
      });
      await readJsonResponse(response, "No se pudo aplicar la recomendación");
      setFilter("all");
      await loadAgent();
    } catch (e: any) {
      setError(e?.message ?? "No se pudo aplicar la recomendación");
    } finally {
      setActionId(null);
    }
  }

  async function applyAllRecommendations() {
    const actionableCount = recommendations.filter((recommendation) =>
      recommendation.status === "pending" || recommendation.status === "approved").length;
    if (actionableCount === 0) {
      setError("No hay recomendaciones pendientes o aprobadas para aplicar.");
      return;
    }
    if (!window.confirm(`Se aplicarán ${actionableCount} recomendaciones y se verificará cada una en la metadata pública. ¿Continuar?`)) {
      return;
    }
    setBulkApplying(true);
    setBulkResult(null);
    setError(null);
    try {
      const response = await fetch(`${BASE}/api/seo/agent/recommendations/apply-all`, {
        method: "POST",
        credentials: "include",
      });
      const result = await readJsonResponse<BulkApplyResult>(response, "No se pudieron aplicar las recomendaciones");
      setBulkResult(result);
      setFilter("all");
      await loadAgent();
    } catch (e: any) {
      setError(e?.message ?? "No se pudieron aplicar las recomendaciones");
    } finally {
      setBulkApplying(false);
    }
  }

  async function rollbackRecommendation(id: number) {
    setActionId(id);
    setError(null);
    try {
      const response = await fetch(`${BASE}/api/seo/agent/recommendations/${id}/rollback`, {
        method: "POST",
        credentials: "include",
      });
      await readJsonResponse(response, "No se pudo revertir el cambio");
      setFilter("all");
      await loadAgent();
    } catch (e: any) {
      setError(e?.message ?? "No se pudo revertir el cambio");
    } finally {
      setActionId(null);
    }
  }

  function listValue(value: string[] | undefined) {
    return (value ?? []).join("\n");
  }

  function parseList(value: string) {
    return value.split(/\n|,/).map((item) => item.trim()).filter(Boolean);
  }

  const visibleRecommendations = filter === "all"
    ? recommendations
    : recommendations.filter((recommendation) => recommendation.status === filter);
  const pendingCount = recommendations.filter((recommendation) => recommendation.status === "pending").length;
  const actionableCount = recommendations.filter((recommendation) =>
    recommendation.status === "pending" || recommendation.status === "approved").length;
  const latestRun = runs[0];

  if (loading) {
    return <div className="flex items-center justify-center h-64"><RefreshCw className="w-6 h-6 animate-spin text-muted-foreground" /></div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <Bot className="w-5 h-5 text-primary" />
            <h2 className="text-xl font-bold text-foreground">Automatización SEO</h2>
          </div>
          <p className="text-sm text-muted-foreground mt-1 max-w-2xl">
            Audita el sitio, compara páginas públicas configuradas y prepara cambios verificables. Los cambios de alto riesgo nunca se publican sin revisión.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {savedAt && <span className="text-xs text-green-400"><CheckCircle className="w-3 h-3 inline mr-1" />Guardado {savedAt}</span>}
          <button
            onClick={() => void applyAllRecommendations()}
            disabled={bulkApplying || actionId !== null || actionableCount === 0}
            className="inline-flex items-center gap-2 px-4 py-2 rounded border border-primary/40 bg-primary/10 text-primary text-sm font-semibold hover:bg-primary/20 disabled:opacity-50"
          >
            <ListChecks className={`w-4 h-4 ${bulkApplying ? "animate-pulse" : ""}`} />
            {bulkApplying ? "Aplicando y verificando…" : `Aplicar todo y verificar${actionableCount ? ` (${actionableCount})` : ""}`}
          </button>
          <button
            onClick={runAudit}
            disabled={running || bulkApplying}
            className="inline-flex items-center gap-2 px-4 py-2 rounded bg-primary text-primary-foreground text-sm font-semibold hover:bg-primary/90 disabled:opacity-50"
          >
            <Play className="w-4 h-4" />{running ? "Analizando…" : "Ejecutar auditoría"}
          </button>
        </div>
      </div>

      {bulkResult && (
        <div className={`rounded border p-4 ${bulkResult.failed === 0 ? "border-green-500/30 bg-green-500/5" : "border-amber-500/30 bg-amber-500/5"}`}>
          <div className="flex items-start gap-3">
            {bulkResult.failed === 0
              ? <CheckCircle className="w-5 h-5 text-green-400 mt-0.5 shrink-0" />
              : <AlertCircle className="w-5 h-5 text-amber-300 mt-0.5 shrink-0" />}
            <div className="min-w-0">
              <p className="font-semibold text-foreground">Aplicación y verificación terminadas</p>
              <p className="text-sm text-muted-foreground mt-1">
                {bulkResult.verified} de {bulkResult.total} cambios coinciden con la metadata pública.
                {bulkResult.skipped > 0 ? ` ${bulkResult.skipped} ya estaban aplicados o rechazados.` : ""}
              </p>
              {bulkResult.failed > 0 && (
                <div className="mt-3 space-y-1 text-xs text-amber-200">
                  {bulkResult.results.filter((result) => !result.verified).slice(0, 5).map((result) => (
                    <div key={result.id}>
                      <strong>{result.pageSlug ? `/${result.pageSlug}` : result.title}:</strong> {result.reason || "No verificado"}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {error && (
        <div className="flex items-start gap-2 rounded border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-300">
          <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" /> <span>{error}</span>
          <button onClick={() => setError(null)} className="ml-auto text-red-300/70 hover:text-red-300">×</button>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-card border border-border rounded-lg p-4">
          <div className="text-xs uppercase tracking-wider text-muted-foreground">Pendientes</div>
          <div className="text-2xl font-bold text-foreground mt-1">{pendingCount}</div>
          <div className="text-xs text-muted-foreground mt-1">Cambios esperando revisión</div>
        </div>
        <div className="bg-card border border-border rounded-lg p-4">
          <div className="text-xs uppercase tracking-wider text-muted-foreground">Última auditoría</div>
          <div className="text-sm font-semibold text-foreground mt-2">{latestRun ? new Date(latestRun.startedAt).toLocaleString() : "Todavía no ejecutada"}</div>
          <div className="text-xs text-muted-foreground mt-1">{latestRun ? `${latestRun.pagesScanned} páginas · ${latestRun.recommendationsCreated} propuestas` : "Ejecuta la primera revisión"}</div>
            <div className={`mt-2 text-xs leading-relaxed ${latestRun?.status === "completed" ? "text-green-700" : "text-amber-700"}`}>
              {latestRun
                ? latestRun.status === "failed"
                  ? `Bloqueo: ${latestRun.summary || "la última auditoría falló sin un detalle guardado."}`
                  : latestRun.status === "running"
                    ? "La última auditoría sigue en curso."
                    : latestRun.summary || `Estado real: ${latestRun.status}.`
                : "Bloqueo: no existe una ejecución guardada; aún no hay resultados reales."}
            </div>
        </div>
        <div className="bg-card border border-amber-500/30 rounded-lg p-4">
          <div className="flex items-center gap-2 text-xs uppercase tracking-wider text-amber-300"><ShieldCheck className="w-3.5 h-3.5" /> Protección</div>
          <div className="text-sm font-semibold text-foreground mt-2">Canonical, robots y redirects bloqueados</div>
          <div className="text-xs text-muted-foreground mt-1">La IA no puede cambiarlos automáticamente.</div>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-[340px_1fr] gap-6">
        <div className="bg-card border border-border rounded-lg p-5 space-y-5">
          <div>
            <h3 className="font-semibold text-foreground">Reglas del agente</h3>
            <p className="text-xs text-muted-foreground mt-1">Estos controles hacen que la estrategia sea mutable sin tocar código.</p>
          </div>
          <label className="block space-y-1">
            <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Modo deseado</span>
            <select
              value={agentSettings.autonomyMode}
              onChange={(e) => setAgentSettings((p) => ({ ...p, autonomyMode: e.target.value as SeoAgentSettings["autonomyMode"] }))}
              className="w-full bg-secondary border border-border rounded px-3 py-2 text-sm text-foreground"
            >
              <option value="suggest">Solo proponer</option>
              <option value="limited">Aplicar cambios de bajo riesgo</option>
              <option value="automatic">Automático protegido</option>
            </select>
            <span className="block text-xs leading-relaxed text-amber-700">
              Este modo se guarda como preferencia, pero no aplica cambios automáticamente. La auditoría crea propuestas; aplicar requiere una acción manual.
            </span>
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Frecuencia deseada</span>
            <select
              value={agentSettings.scanFrequency}
              onChange={(e) => setAgentSettings((p) => ({ ...p, scanFrequency: e.target.value as SeoAgentSettings["scanFrequency"] }))}
              className="w-full bg-secondary border border-border rounded px-3 py-2 text-sm text-foreground"
            >
              <option value="manual">Manual</option>
              <option value="daily">Diaria</option>
              <option value="weekly">Semanal</option>
              <option value="monthly">Mensual</option>
            </select>
            <span className="block text-xs leading-relaxed text-amber-700">
              Esta preferencia todavía no inicia un programador automático. La auditoría solo corre al presionar «Ejecutar auditoría».
            </span>
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Servicios prioritarios</span>
            <textarea
              value={listValue(agentSettings.targetServices)}
              onChange={(e) => setAgentSettings((p) => ({ ...p, targetServices: parseList(e.target.value) }))}
              rows={3}
              placeholder="gates&#10;railings&#10;iron-doors"
              className="w-full bg-secondary border border-border rounded px-3 py-2 text-sm text-foreground resize-none"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Ciudades prioritarias</span>
            <textarea
              value={listValue(agentSettings.targetCities)}
              onChange={(e) => setAgentSettings((p) => ({ ...p, targetCities: parseList(e.target.value) }))}
              rows={3}
              placeholder="Clearwater&#10;Tampa&#10;Sarasota"
              className="w-full bg-secondary border border-border rounded px-3 py-2 text-sm text-foreground resize-none"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Palabras clave</span>
            <textarea
              value={listValue(agentSettings.targetKeywords)}
              onChange={(e) => setAgentSettings((p) => ({ ...p, targetKeywords: parseList(e.target.value) }))}
              rows={4}
              placeholder="custom iron gates Tampa&#10;iron railings Clearwater"
              className="w-full bg-secondary border border-border rounded px-3 py-2 text-sm text-foreground resize-none"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">URLs públicas de competidores</span>
            <textarea
              value={listValue(agentSettings.competitors)}
              onChange={(e) => setAgentSettings((p) => ({ ...p, competitors: parseList(e.target.value) }))}
              rows={4}
              placeholder="https://competidor.com/gates&#10;https://otro.com/railings"
              className="w-full bg-secondary border border-border rounded px-3 py-2 text-sm text-foreground resize-none"
            />
            <span className="text-[11px] text-muted-foreground">Se observan títulos, headings, FAQs, schema y enlaces. No se copian textos completos.</span>
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Reglas para la IA</span>
            <textarea
              value={agentSettings.aiRules ?? ""}
              onChange={(e) => setAgentSettings((p) => ({ ...p, aiRules: e.target.value }))}
              rows={4}
              className="w-full bg-secondary border border-border rounded px-3 py-2 text-sm text-foreground resize-none"
            />
          </label>
          <button
            onClick={saveAgentSettings}
            disabled={saving}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 rounded bg-primary text-primary-foreground text-sm font-semibold hover:bg-primary/90 disabled:opacity-50"
          >
            <Save className="w-4 h-4" />{saving ? "Guardando…" : "Guardar reglas"}
          </button>
        </div>

        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-semibold text-foreground">Recomendaciones</h3>
              <p className="text-xs text-muted-foreground">Cada cambio conserva su evidencia y puede revertirse.</p>
            </div>
            <div className="flex items-center gap-1">
              {["pending", "applied", "rejected", "all"].map((value) => (
                <button
                  key={value}
                  onClick={() => setFilter(value)}
                  className={`px-3 py-1.5 rounded text-xs font-medium ${filter === value ? "bg-primary/15 text-primary" : "text-muted-foreground hover:bg-secondary"}`}
                >
                  {value === "pending" ? "Pendientes" : value === "applied" ? "Aplicadas" : value === "rejected" ? "Rechazadas" : "Todas"}
                </button>
              ))}
            </div>
          </div>
          {visibleRecommendations.length === 0 ? (
            <div className="bg-card border border-dashed border-border rounded-lg py-14 text-center">
              <Bot className="w-9 h-9 mx-auto text-muted-foreground/40 mb-3" />
              <p className="text-sm text-muted-foreground">No hay recomendaciones en este estado.</p>
              <p className="text-xs text-muted-foreground/70 mt-1">Ejecuta una auditoría para que el agente revise las páginas actuales.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {visibleRecommendations.map((recommendation) => (
                <div key={recommendation.id} className="bg-card border border-border rounded-lg p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2 mb-1">
                        <span className={`text-[10px] uppercase tracking-wider font-bold px-1.5 py-0.5 rounded ${recommendation.riskLevel === "low" ? "bg-green-500/10 text-green-400" : "bg-amber-500/10 text-amber-300"}`}>
                          {recommendation.riskLevel === "low" ? "Bajo riesgo" : "Revisión"}
                        </span>
                        <span className="text-[10px] uppercase tracking-wider text-muted-foreground">{recommendation.kind === "competitive_gap" ? "Brecha competitiva" : recommendation.field}</span>
                      </div>
                      <h4 className="text-sm font-semibold text-foreground">{recommendation.title}</h4>
                      {recommendation.pageSlug && <p className="text-xs text-primary mt-1">/{recommendation.pageSlug}</p>}
                    </div>
                    <span className={`text-xs font-medium ${recommendation.status === "applied" ? "text-green-400" : recommendation.status === "rejected" ? "text-red-300" : "text-muted-foreground"}`}>
                       {recommendation.status === "pending" ? "Pendiente" : recommendation.status === "approved" ? "Aprobada" : recommendation.status === "applied" ? "Aplicada" : recommendation.status === "rolled_back" ? "Revertida" : "Rechazada"}
                    </span>
                  </div>
                  <p className="text-sm text-muted-foreground mt-3">{recommendation.rationale}</p>
                  {(recommendation.currentValue || recommendation.proposedValue) && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mt-4">
                      <div className="rounded border border-border bg-secondary/40 p-3">
                        <div className="text-[10px] uppercase tracking-wider text-muted-foreground mb-1">Actual</div>
                        <div className="text-xs text-foreground break-words">{recommendation.currentValue || "Vacío"}</div>
                      </div>
                      <div className="rounded border border-primary/30 bg-primary/5 p-3">
                        <div className="text-[10px] uppercase tracking-wider text-primary mb-1">Propuesto</div>
                        <div className="text-xs text-foreground break-words">{recommendation.proposedValue || "Sin cambio directo"}</div>
                      </div>
                    </div>
                  )}
                  {recommendation.status === "pending" && (
                    <div className="flex flex-wrap gap-2 mt-4">
                      <button type="button" disabled={actionId !== null} onClick={() => void updateRecommendation(recommendation.id, "approved")} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-green-500/10 text-green-300 text-xs hover:bg-green-500/20 disabled:opacity-50">
                        <ThumbsUp className="w-3.5 h-3.5" /> {actionId === recommendation.id ? "Guardando…" : "Aprobar"}
                      </button>
                      <button type="button" disabled={actionId !== null} onClick={() => void applyRecommendation(recommendation.id)} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-primary text-primary-foreground text-xs font-semibold hover:bg-primary/90 disabled:opacity-50">
                        <Zap className="w-3.5 h-3.5" /> {actionId === recommendation.id ? "Guardando…" : "Aplicar ahora"}
                      </button>
                      <button type="button" disabled={actionId !== null} onClick={() => void updateRecommendation(recommendation.id, "rejected")} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-red-500/10 text-red-300 text-xs hover:bg-red-500/20 disabled:opacity-50">
                        <ThumbsDown className="w-3.5 h-3.5" /> Rechazar
                      </button>
                    </div>
                  )}
                  {recommendation.status === "approved" && (
                    <button type="button" disabled={actionId !== null} onClick={() => void applyRecommendation(recommendation.id)} className="mt-4 inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-primary text-primary-foreground text-xs font-semibold hover:bg-primary/90 disabled:opacity-50">
                      <Zap className="w-3.5 h-3.5" /> Aplicar cambio aprobado
                    </button>
                  )}
                  {recommendation.status === "applied" && (
                    <button type="button" disabled={actionId !== null} onClick={() => void rollbackRecommendation(recommendation.id)} className="mt-4 inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-secondary border border-border text-muted-foreground text-xs hover:text-foreground disabled:opacity-50">
                      <RotateCcw className="w-3.5 h-3.5" /> Revertir cambio
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}

          {runs.length > 0 && (
            <div className="bg-card border border-border rounded-lg p-4">
              <div className="flex items-center gap-2 mb-3">
                <History className="w-4 h-4 text-primary" />
                <h3 className="text-sm font-semibold text-foreground">Historial de auditorías</h3>
              </div>
              <div className="space-y-2">
                {runs.slice(0, 5).map((run) => (
                  <div key={run.id} className="flex flex-wrap items-center justify-between gap-2 text-xs border-t border-border pt-2 first:border-t-0 first:pt-0">
                    <span className="text-muted-foreground">{new Date(run.startedAt).toLocaleString()}</span>
                    <span className="text-foreground">{run.pagesScanned} páginas · {run.recommendationsCreated} propuestas</span>
                    <span className={run.status === "completed" ? "text-green-400" : "text-amber-300"}>{run.status}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="rounded-lg border border-blue-500/30 bg-blue-500/5 p-4 text-sm">
        <div className="flex items-start gap-3">
          <AlertCircle className="w-4 h-4 text-blue-300 mt-0.5 shrink-0" />
          <div>
            <p className="font-semibold text-blue-200">Fuente de rankings SERP no conectada</p>
            <p className="text-xs text-blue-200/70 mt-1">
              El agente no mostrará posiciones de Google inventadas. Por ahora compara tu sitio con URLs públicas configuradas y deja guardada la estructura para conectar una fuente de rankings cuando esté autorizada.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Main component ─────────────────────────────────────────────────────────
export default function AdminSEO() {
  // Open the page on the settings that users need most often. Previously the
  // favicon control existed under Configuración but SEO always opened on
  // Páginas, which made the new setting look like it had not been added.
  const [tab, setTab] = useState<Tab>("agent");
  const [pages, setPages] = useState<SeoPage[]>([]);
  const [settings, setSettings] = useState<SeoSettings>({
    siteName: "Iron Transformation",
    serviceArea: "Clearwater, St. Petersburg, Tampa, Lakeland, Orlando, and nearby areas.",
    showShopOnHome: true,
    shopEnabled: true,
  });
  const [selectedSlug, setSelectedSlug] = useState("home");
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    setLoadError(null);
    try {
      const [pRes, sRes] = await Promise.all([
        fetch(`${BASE}/api/seo/pages`, { credentials: "include" }),
        fetch(`${BASE}/api/seo/settings`, { credentials: "include" }),
      ]);
      const [pData, sData] = await Promise.all([
        readJsonResponse<SeoPage[]>(pRes, "No se pudieron cargar las páginas SEO"),
        readJsonResponse<SeoSettings>(sRes, "No se pudo cargar la configuración SEO"),
      ]);
      if (!Array.isArray(pData)) throw new Error("La respuesta de páginas SEO no es válida");
      setPages(pData);
      setSettings(sData);
    } catch (error: any) {
      setLoadError(error?.message ?? "No se pudo cargar el administrador SEO");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); }, []);

  const tabs: { id: Tab; label: string; icon: React.ElementType }[] = [
    { id: "agent", label: "Automatización SEO", icon: Bot },
    { id: "keywords", label: "Palabras clave", icon: Target },
    { id: "pages", label: "Páginas", icon: FileText },
    { id: "settings", label: "Configuración", icon: Settings },
    { id: "images", label: "Texto alternativo", icon: ImageIcon },
    { id: "sitemap", label: "Mapa del sitio", icon: Globe },
    { id: "checklist", label: "Lista de comprobación", icon: CheckCircle },
  ];

  const selectedPage = pages.find((p) => p.slug === selectedSlug);
  const categories = [...new Set(pages.map((page) => page.category || "Otras páginas"))];

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <RefreshCw className="w-6 h-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="flex min-h-64 flex-col items-center justify-center gap-4 text-center">
        <AlertCircle className="h-8 w-8 text-red-400" />
        <div>
          <p className="font-semibold text-foreground">No se pudo cargar el administrador SEO</p>
          <p className="mt-1 text-sm text-muted-foreground">{loadError}</p>
        </div>
        <button
          onClick={() => void load()}
          className="inline-flex items-center gap-2 rounded bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
        >
          <RefreshCw className="h-4 w-4" /> Reintentar
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-3 mb-2">
        <div className="w-10 h-10 bg-primary/10 rounded-lg flex items-center justify-center">
          <Search className="w-5 h-5 text-primary" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-foreground">Administrador SEO</h1>
          <p className="text-sm text-muted-foreground">Optimización de motores de búsqueda con IA — Iron Transformation</p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 border-b border-border">
        {tabs.map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 transition-colors ${tab === t.id ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground"}`}
            >
              <Icon className="w-4 h-4" />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* Content */}
      {tab === "agent" && <SeoAgentTab />}
      {tab === "keywords" && <KeywordStrategyTab />}
      {tab === "pages" && (
        <div className="grid grid-cols-[220px_1fr] gap-6 items-start">
          {/* Page list */}
          <div className="bg-card border border-border rounded-lg overflow-hidden">
            <div className="px-4 py-3 border-b border-border">
              <div className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Páginas del sitio</div>
              <div className="text-[11px] text-muted-foreground mt-1">{pages.length} rutas configurables</div>
            </div>
            <nav className="divide-y divide-border max-h-[calc(100vh-260px)] overflow-y-auto">
              {categories.map((category) => (
                <div key={category}>
                  <div className="px-4 py-2 bg-secondary/40 text-[10px] font-bold text-muted-foreground uppercase tracking-widest sticky top-0">
                    {category}
                  </div>
                  {pages.filter((page) => (page.category || "Otras páginas") === category).map((p) => {
                    const hasData = Boolean(p.isConfigured || (p.metaTitle && p.metaDescription));
                    return (
                      <button
                        key={p.slug}
                        onClick={() => setSelectedSlug(p.slug)}
                        className={`w-full text-left px-4 py-3 transition-colors ${selectedSlug === p.slug ? "bg-primary/10 text-primary" : "text-muted-foreground hover:bg-secondary hover:text-foreground"}`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-medium truncate">{p.pageTitle}</span>
                          <div className={`w-2 h-2 rounded-full shrink-0 ${hasData ? "bg-green-400" : "bg-muted-foreground/30"}`} />
                        </div>
                        <div className="text-[11px] text-muted-foreground truncate mt-1">{p.path}</div>
                      </button>
                    );
                  })}
                </div>
              ))}
            </nav>
          </div>

          {/* Editor */}
          <div className="bg-card border border-border rounded-lg p-6">
            {selectedPage ? (
              <PageEditor page={selectedPage} settings={settings} onSaved={load} />
            ) : (
              <div className="text-center py-16 text-muted-foreground">Selecciona una página</div>
            )}
          </div>
        </div>
      )}

      {tab === "settings" && <SettingsTab settings={settings} onSaved={(s) => setSettings(s)} />}
      {tab === "images" && <ImageAltsTab />}
      {tab === "sitemap" && <SitemapTab settings={settings} />}
      {tab === "checklist" && <ChecklistTab pages={pages} settings={settings} />}
    </div>
  );
}
