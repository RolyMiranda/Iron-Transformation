import { useState, useEffect, useRef } from "react";
import {
  Search, Globe, FileText, Image as ImageIcon, Settings,
  Sparkles, Download, ExternalLink, CheckCircle, ChevronDown,
  ChevronRight, RefreshCw, Copy, Save, AlertCircle, Zap
} from "lucide-react";
import { invalidateManagedImageAlts } from "@/lib/imageAlt";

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
  googleAnalyticsId?: string | null;
  primaryKeywords?: string | null;
  serviceArea: string;
  businessPhone?: string | null;
  businessAddress?: string | null;
  businessHours?: string | null;
  targetAudience?: string | null;
}

interface ImageAlt {
  id: number;
  imageUrl: string;
  altText: string;
  context?: string | null;
  updatedAt: string;
}

type Tab = "pages" | "settings" | "images" | "sitemap" | "checklist";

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
            label="Keywords"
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
function SitemapTab({ settings }: { settings: SeoSettings }) {
  const [xml, setXml] = useState("");
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const r = await fetch(`${BASE}/api/seo/sitemap`, { credentials: "include" });
      if (!r.ok) {
        throw new Error(`No se pudo cargar el sitemap (${r.status})`);
      }
      setXml(await r.text());
    } catch (error: any) {
      setError(error?.message ?? "No se pudo cargar el sitemap");
      setXml("");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); }, []);

  function download() {
    const blob = new Blob([xml], { type: "application/xml" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "sitemap.xml";
    a.click();
  }

  function copy() {
    navigator.clipboard.writeText(xml);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  const urlCount = (xml.match(/<url>/g) || []).length;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-foreground">Sitemap XML</h2>
          <p className="text-sm text-muted-foreground">{urlCount} URLs indexadas</p>
        </div>
        <div className="flex gap-2">
          <button onClick={load} disabled={loading} className="flex items-center gap-1.5 px-3 py-2 rounded bg-secondary border border-border text-sm text-foreground hover:bg-secondary/80 disabled:opacity-50">
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} /> Actualizar
          </button>
          <button onClick={copy} className="flex items-center gap-1.5 px-3 py-2 rounded bg-secondary border border-border text-sm text-foreground hover:bg-secondary/80">
            <Copy className="w-4 h-4" /> {copied ? "Copiado!" : "Copiar"}
          </button>
          <button onClick={download} className="flex items-center gap-1.5 px-3 py-2 rounded bg-primary text-primary-foreground text-sm font-medium hover:bg-primary/90">
            <Download className="w-4 h-4" /> Descargar sitemap.xml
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
    try {
      const r = await fetch(`${BASE}/api/seo/generate-alts`, { method: "POST", credentials: "include" });
      if (!r.ok || !r.body) {
        await readJsonResponse(r, "No se pudieron generar los alt text");
      }
      const reader = r.body!.getReader();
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
          let data: any;
          try {
            data = JSON.parse(line.slice(6));
          } catch {
            continue;
          }
          if (data.progress !== undefined) setProgress({ done: data.progress, total: data.total });
          if (data.error) throw new Error(data.error);
          if (data.done) {
            invalidateManagedImageAlts();
            await loadAlts();
          }
        }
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
      setError(error?.message ?? "No se pudo guardar el alt text");
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-foreground">Alt Text de Imágenes</h2>
          <p className="text-sm text-muted-foreground">{alts.length} imágenes con alt text</p>
        </div>
        <button
          onClick={generateAll}
          disabled={generating}
          className="flex items-center gap-2 px-4 py-2 rounded bg-primary text-primary-foreground text-sm font-semibold hover:bg-primary/90 disabled:opacity-50 transition-colors"
        >
          <Sparkles className="w-4 h-4" />
          {generating ? "Generando con IA…" : "Generar alt text con IA"}
        </button>
      </div>
      {error && (
        <div className="flex items-center gap-2 rounded border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-300">
          <AlertCircle className="h-4 w-4 shrink-0" /> {error}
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
      setSavedAt(new Date().toLocaleTimeString());
    } catch (error: any) {
      setError(error?.message ?? "No se pudo guardar la configuración SEO");
    } finally {
      setSaving(false);
    }
  }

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
        <Field label="Área de servicio" value={form.serviceArea} onChange={f("serviceArea")} placeholder="All of Florida – based in Clearwater, FL" />
         <Field label="Teléfono" value={form.businessPhone ?? ""} onChange={f("businessPhone")} placeholder="+1 813 797 2316" />
        <Field label="Dirección" value={form.businessAddress ?? ""} onChange={f("businessAddress")} placeholder="123 Main St, Clearwater, FL 33755" />
         <Field label="Horario de atención" value={form.businessHours ?? ""} onChange={f("businessHours")} placeholder="Lun–Vie 8AM–5PM · Sáb 9AM–2PM" />
        <Field label="Imagen OG por defecto" value={form.defaultOgImage ?? ""} onChange={f("defaultOgImage")} placeholder="https://...og-default.jpg" />
        <Field
          label="Favicon del sitio"
          value={form.faviconUrl ?? ""}
          onChange={f("faviconUrl")}
          placeholder="/favicon.svg o https://.../favicon.png"
          hint="Usa una URL pública de un archivo .svg, .png o .ico. Se aplicará al sitio después de guardar."
        />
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
        placeholder="Clearwater-based custom iron fabrication serving all of Florida..."
        multiline
      />
      <Field
        label="Keywords principales del negocio"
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
        placeholder="Homeowners and commercial property owners across Florida looking for custom iron fabrication..."
        multiline
      />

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
            label="Bing Webmaster Tools"
            value={form.bingWebmasterCode ?? ""}
            onChange={f("bingWebmasterCode")}
            placeholder={'<meta name="msvalidate.01" content="..." />'}

            hint="Copia el meta tag de verificación de Bing."
          />
          <Field
            label="Google Analytics ID"
            value={form.googleAnalyticsId ?? ""}
            onChange={f("googleAnalyticsId")}
            placeholder="G-XXXXXXXXXX"
          />
        </div>
      </div>
    </div>
  );
}

// ── Checklist tab ─────────────────────────────────────────────────────────
function ChecklistTab({ pages, settings }: { pages: SeoPage[]; settings: SeoSettings }) {
  const checks = [
    { cat: "Configuración", label: "URL del sitio configurada", ok: !!settings.siteUrl },
    { cat: "Configuración", label: "Keywords principales definidas", ok: !!(settings.primaryKeywords && settings.primaryKeywords.length > 10) },
    { cat: "Configuración", label: "Descripción del sitio", ok: !!settings.siteDescription },
    { cat: "Páginas", label: "Home: meta title y description", ok: !!(pages.find(p => p.slug === "home")?.metaTitle && pages.find(p => p.slug === "home")?.metaDescription) },
    { cat: "Páginas", label: "Catalog: meta title y description", ok: !!(pages.find(p => p.slug === "catalog")?.metaTitle && pages.find(p => p.slug === "catalog")?.metaDescription) },
    { cat: "Páginas", label: "Portfolio: meta title y description", ok: !!(pages.find(p => p.slug === "portfolio")?.metaTitle && pages.find(p => p.slug === "portfolio")?.metaDescription) },
    { cat: "Páginas", label: "Quote: meta title y description", ok: !!(pages.find(p => p.slug === "quote")?.metaTitle && pages.find(p => p.slug === "quote")?.metaDescription) },
    { cat: "Páginas", label: "Open Graph configurado en Home", ok: !!(pages.find(p => p.slug === "home")?.ogTitle && pages.find(p => p.slug === "home")?.ogDescription) },
    { cat: "Páginas", label: "Schema markup en Home", ok: !!(pages.find(p => p.slug === "home")?.schemaMarkup) },
    { cat: "Motores de búsqueda", label: "Código de verificación Google", ok: !!settings.googleSearchConsoleCode },
    { cat: "Motores de búsqueda", label: "Código de verificación Bing", ok: !!settings.bingWebmasterCode },
    { cat: "Analytics", label: "Google Analytics configurado", ok: !!settings.googleAnalyticsId },
  ];

  const passed = checks.filter(c => c.ok).length;
  const pct = Math.round((passed / checks.length) * 100);
  const categories = [...new Set(checks.map(c => c.cat))];

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-foreground mb-1">Checklist SEO</h2>
        <p className="text-sm text-muted-foreground">{passed} de {checks.length} items completados ({pct}%)</p>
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
    </div>
  );
}

// ── Main component ─────────────────────────────────────────────────────────
export default function AdminSEO() {
  // Open the page on the settings that users need most often. Previously the
  // favicon control existed under Configuración but SEO always opened on
  // Páginas, which made the new setting look like it had not been added.
  const [tab, setTab] = useState<Tab>("settings");
  const [pages, setPages] = useState<SeoPage[]>([]);
  const [settings, setSettings] = useState<SeoSettings>({
    siteName: "Iron Transformation",
    serviceArea: "All of Florida – based in Clearwater, FL",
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
    { id: "pages", label: "Páginas", icon: FileText },
    { id: "settings", label: "Configuración", icon: Settings },
    { id: "images", label: "Alt Text", icon: ImageIcon },
    { id: "sitemap", label: "Sitemap", icon: Globe },
    { id: "checklist", label: "Checklist", icon: CheckCircle },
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
          <p className="font-semibold text-foreground">No se pudo cargar SEO Manager</p>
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
          <h1 className="text-2xl font-bold text-foreground">SEO Manager</h1>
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
