import { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  Check,
  CircleHelp,
  Image as ImageIcon,
  Loader2,
  RotateCcw,
  Save,
  ShieldCheck,
  Upload,
  X,
} from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { resolveBrandAssetUrl } from "@/context/BrandSettingsContext";

const BASE = import.meta.env.BASE_URL?.replace(/\/$/, "") || "";
const MAX_FILE_SIZE = 10 * 1024 * 1024;
const ACCEPTED_TYPES = ["image/png", "image/jpeg", "image/webp"];
const DEFAULTS = {
  publicLogoUrl: "/logo.png",
  adminLogoUrl: "/logo.png",
  faviconUrl: "/favicon.svg",
};

export interface BrandSettings {
  siteName: string;
  publicLogoUrl: string | null;
  adminLogoUrl: string | null;
  faviconUrl: string | null;
  updatedAt: string | null;
}

type Notice = { kind: "success" | "error"; message: string } | null;
type AssetKey = "publicLogoUrl" | "adminLogoUrl" | "faviconUrl";

async function responseJson<T>(response: Response, fallback: string): Promise<T> {
  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    const error = typeof payload?.error === "string" ? payload.error : fallback;
    throw Object.assign(new Error(error), { status: response.status });
  }
  return payload as T;
}

function AssetPreview({
  label,
  description,
  url,
  compact = false,
}: {
  label: string;
  description: string;
  url: string | null;
  compact?: boolean;
}) {
  return (
    <div className="space-y-3" data-testid={`preview-${label.toLowerCase().replaceAll(" ", "-")}`}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-foreground">{label}</p>
          <p className="mt-1 max-w-xs text-xs leading-relaxed text-muted-foreground">{description}</p>
        </div>
        <Badge variant="outline" className="shrink-0 font-mono text-[10px] uppercase tracking-wide">
          {url ? "Activo" : "Sin configurar"}
        </Badge>
      </div>
      <div
        className={`flex items-center justify-center border border-border bg-secondary/50 ${
          compact ? "h-20 w-20" : "h-32 w-full"
        }`}
      >
        {url ? (
          <img
            src={resolveBrandAssetUrl(url)}
            alt={`Vista previa de ${label.toLowerCase()}`}
            className={compact ? "max-h-12 max-w-12 object-contain" : "max-h-24 max-w-[80%] object-contain"}
            data-testid={`img-preview-${label.toLowerCase().replaceAll(" ", "-")}`}
          />
        ) : (
          <div className="flex flex-col items-center gap-2 text-muted-foreground">
            <ImageIcon className="h-5 w-5" aria-hidden="true" />
            <span className="text-xs">No hay ningún archivo seleccionado</span>
          </div>
        )}
      </div>
      {url && <p className="truncate font-mono text-[10px] text-muted-foreground" title={url}>{url}</p>}
    </div>
  );
}

function UploadControl({
  asset,
  label,
  onUploaded,
  disabled,
  onStateChange,
}: {
  asset: AssetKey;
  label: string;
  onUploaded: (url: string) => void;
  disabled: boolean;
  onStateChange: (state: string | null) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);

  async function upload(file: File) {
    if (!ACCEPTED_TYPES.includes(file.type)) {
      onStateChange("Usa un archivo PNG, JPEG o WebP.");
      return;
    }
    if (file.size > MAX_FILE_SIZE) {
      onStateChange("El archivo debe pesar 10 MB o menos.");
      return;
    }
    onStateChange(`Preparando la carga de ${label.toLowerCase()}…`);
    try {
      const request = await fetch(`${BASE}/api/admin/storage/uploads/request-url`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: file.name, size: file.size, contentType: file.type }),
      });
      const uploadData = await responseJson<{ uploadURL: string; objectPath: string; uploadToken: string }>(
        request,
        "No se pudo preparar la carga.",
      );
      await new Promise<void>((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        const uploadUrl = uploadData.uploadURL.startsWith("/")
          ? `${BASE}${uploadData.uploadURL}`
          : uploadData.uploadURL;
        xhr.open("PUT", uploadUrl);
        xhr.setRequestHeader("Content-Type", file.type);
        xhr.upload.onprogress = (event) => {
          if (event.lengthComputable) {
            onStateChange(`Subiendo ${Math.round((event.loaded / event.total) * 100)}%`);
          }
        };
        xhr.onload = () => {
          if (xhr.status >= 200 && xhr.status < 300) resolve();
          else reject(new Error("La carga del archivo no se completó."));
        };
        xhr.onerror = () => reject(new Error("No se pudo completar la carga del archivo."));
        xhr.send(file);
      });
      const confirmed = await fetch(`${BASE}/api/admin/storage/uploads/confirm`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          uploadToken: uploadData.uploadToken,
          objectPath: uploadData.objectPath,
        }),
      });
      if (!confirmed.ok) throw new Error("No se pudo verificar el contenido de la carga.");
      onUploaded(`${BASE}/api/storage${uploadData.objectPath}`);
      onStateChange(null);
    } catch (error) {
      onStateChange(error instanceof Error ? error.message : "La carga del archivo falló.");
    } finally {
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  return (
    <>
      <input
        ref={inputRef}
        type="file"
        accept={ACCEPTED_TYPES.join(",")}
        className="hidden"
        disabled={disabled}
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) void upload(file);
        }}
        data-testid={`input-upload-${asset}`}
      />
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={disabled}
        onClick={() => inputRef.current?.click()}
        data-testid={`button-upload-${asset}`}
      >
        {disabled ? <Loader2 className="animate-spin" /> : <Upload />}
        {disabled ? "Subiendo" : "Elegir archivo"}
      </Button>
    </>
  );
}

export default function AdminBrandConfigurator() {
  const [settings, setSettings] = useState<BrandSettings | null>(null);
  const [draft, setDraft] = useState<BrandSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [forbidden, setForbidden] = useState(false);
  const [pageError, setPageError] = useState<string | null>(null);
  const [notice, setNotice] = useState<Notice>(null);
  const [saving, setSaving] = useState(false);
  const [uploadState, setUploadState] = useState<Record<AssetKey, string | null>>({
    publicLogoUrl: null,
    adminLogoUrl: null,
    faviconUrl: null,
  });

  const loadSettings = useCallback(async () => {
    setLoading(true);
    setPageError(null);
    setForbidden(false);
    try {
      const response = await fetch(`${BASE}/api/admin/brand-settings`, { credentials: "include" });
      if (response.status === 403) {
        setForbidden(true);
        return;
      }
      const result = await responseJson<BrandSettings>(response, "No se pudo cargar la configuración de marca.");
      setSettings(result);
      setDraft(result);
    } catch (error) {
      setPageError(error instanceof Error ? error.message : "No se pudo cargar la configuración de marca.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadSettings();
  }, [loadSettings]);

  function setAsset(key: AssetKey, value: string | null) {
    setDraft((current) => (current ? { ...current, [key]: value } : current));
    setNotice(null);
  }

  async function save() {
    if (!draft) return;
    setSaving(true);
    setNotice(null);
    try {
      const response = await fetch(`${BASE}/api/admin/brand-settings`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          siteName: draft.siteName,
          publicLogoUrl: draft.publicLogoUrl || null,
          adminLogoUrl: draft.adminLogoUrl || null,
          faviconUrl: draft.faviconUrl || null,
        }),
      });
      const saved = await responseJson<BrandSettings>(response, "No se pudo guardar la configuración de marca.");
      setSettings(saved);
      setDraft(saved);
      window.dispatchEvent(new CustomEvent("it-brand-settings-updated", { detail: saved }));
      setNotice({ kind: "success", message: "Configuración de marca guardada. Los datos del negocio no se modificaron." });
    } catch (error) {
      setNotice({ kind: "error", message: error instanceof Error ? error.message : "No se pudo guardar la configuración de marca." });
    } finally {
      setSaving(false);
    }
  }

  function resetDefaults() {
    if (!draft) return;
    setDraft({ ...draft, ...DEFAULTS });
    setNotice({ kind: "success", message: "Se cargaron los valores originales. Guarda para aplicarlos." });
  }

  const busy = saving || Object.values(uploadState).some(
    (state) => state?.startsWith("Preparando") || state?.startsWith("Subiendo"),
  );

  if (loading) {
    return (
      <main className="admin-dashboard min-h-[100dvh] p-4 sm:p-8" data-testid="brand-configurator-loading">
        <div className="mx-auto max-w-6xl space-y-6 animate-pulse">
          <div className="h-8 w-72 bg-muted" />
          <div className="h-4 w-96 max-w-full bg-muted" />
          <div className="grid gap-6 lg:grid-cols-2"><div className="h-72 bg-muted" /><div className="h-72 bg-muted" /></div>
        </div>
      </main>
    );
  }

  if (forbidden) {
    return (
      <main className="admin-dashboard min-h-[100dvh] p-4 sm:p-8" data-testid="brand-configurator-forbidden">
        <div className="mx-auto max-w-2xl">
          <Alert variant="destructive">
            <ShieldCheck className="h-4 w-4" />
            <AlertTitle>Se requiere acceso de super admin</AlertTitle>
            <AlertDescription>Este configurador está restringido. No se modificó ningún ajuste de marca.</AlertDescription>
          </Alert>
        </div>
      </main>
    );
  }

  if (pageError || !draft || !settings) {
    return (
      <main className="admin-dashboard min-h-[100dvh] p-4 sm:p-8" data-testid="brand-configurator-error">
        <div className="mx-auto max-w-2xl">
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertTitle>La configuración de marca no está disponible</AlertTitle>
            <AlertDescription className="flex flex-wrap items-center gap-3">
              <span>{pageError ?? "No se pudieron cargar los ajustes."}</span>
              <Button type="button" variant="outline" size="sm" onClick={() => void loadSettings()} data-testid="button-retry-brand-settings">Reintentar</Button>
            </AlertDescription>
          </Alert>
        </div>
      </main>
    );
  }

  return (
    <main className="admin-dashboard min-h-[100dvh] p-4 sm:p-8" data-testid="page-brand-configurator">
      <div className="mx-auto max-w-6xl space-y-6">
        <header className="flex flex-col justify-between gap-5 border-b border-border pb-6 md:flex-row md:items-end">
          <div>
            <p className="label-eyebrow text-primary">Panel de control / Identidad</p>
            <h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">Configurador de marca</h1>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">
              Administra los activos de identidad visual. Los cambios afectan únicamente la presentación de la marca, nunca los trabajos, clientes ni registros comerciales.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" disabled={busy} onClick={resetDefaults} data-testid="button-reset-brand-defaults">
              <RotateCcw /> Restaurar originales
            </Button>
            <Button type="button" disabled={busy} onClick={() => void save()} data-testid="button-save-brand-settings">
              {saving ? <Loader2 className="animate-spin" /> : <Save />}
              {saving ? "Guardando" : "Guardar cambios"}
            </Button>
          </div>
        </header>

        {notice && (
          <Alert variant={notice.kind === "error" ? "destructive" : "default"} data-testid={`status-brand-${notice.kind}`}>
            {notice.kind === "error" ? <X className="h-4 w-4" /> : <Check className="h-4 w-4" />}
            <AlertTitle>{notice.kind === "error" ? "No se completó la acción" : "Guardado"}</AlertTitle>
            <AlertDescription>{notice.message}</AlertDescription>
          </Alert>
        )}

        <Card className="border-primary/30 bg-primary/5">
          <CardContent className="flex items-start gap-3 p-4">
            <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
            <div className="space-y-1">
              <p className="text-sm font-semibold">Controles protegidos para activos</p>
              <p className="text-xs leading-relaxed text-muted-foreground">
                Las cargas se validan desde el panel. Se aceptan archivos PNG, JPEG y WebP de hasta 10 MB.
              </p>
            </div>
          </CardContent>
        </Card>

        <div className="grid gap-6 lg:grid-cols-[1.1fr_.9fr]">
          <Card>
            <CardHeader>
              <CardTitle>Archivos de marca</CardTitle>
              <CardDescription>Elige qué archivos utilizarán el sitio público y el panel administrativo.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="space-y-2">
                <Label htmlFor="brand-site-name">Nombre del sitio</Label>
                <Input id="brand-site-name" value={draft.siteName} onChange={(event) => setDraft({ ...draft, siteName: event.target.value })} data-testid="input-brand-site-name" />
                <p className="text-xs text-muted-foreground">Se usa en superficies visibles de la marca y en el panel.</p>
              </div>
              {([
                ["publicLogoUrl", "Logo público", "Se muestra a los clientes en el encabezado, el pie y la carga inicial del sitio."],
                ["adminLogoUrl", "Logo del admin", "Se muestra dentro del espacio protegido de operaciones."],
                ["faviconUrl", "Favicon", "Es el pequeño icono de la pestaña del navegador. Una imagen cuadrada funciona mejor."],
              ] as const).map(([key, label, description]) => (
                <div key={key} className="space-y-3 border-t border-border pt-5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2"><Label htmlFor={`brand-${key}`}>{label}</Label><CircleHelp className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" /></div>
                    <UploadControl asset={key} label={label} onUploaded={(url) => setAsset(key, url)} disabled={busy} onStateChange={(state) => setUploadState((current) => ({ ...current, [key]: state }))} />
                  </div>
                  <Input id={`brand-${key}`} value={draft[key] ?? ""} placeholder={key === "faviconUrl" ? "/favicon.svg" : "/logo.png"} onChange={(event) => setAsset(key, event.target.value)} data-testid={`input-brand-${key}`} />
                  {uploadState[key] && <p className="text-xs text-primary" data-testid={`status-upload-${key}`}>{uploadState[key]}</p>}
                </div>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Vista previa</CardTitle>
              <CardDescription>Revisa el borrador actual antes de guardarlo para todo el sitio.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-7">
              <AssetPreview label="Logo público" description="Identidad visible para los clientes en el sitio." url={draft.publicLogoUrl} />
              <AssetPreview label="Logo del admin" description="Identidad visible dentro del centro de operaciones." url={draft.adminLogoUrl} />
              <div className="flex items-start gap-4 border-t border-border pt-6">
                <AssetPreview label="Favicon" description="Identidad de la pestaña del navegador." url={draft.faviconUrl} compact />
                <div className="min-w-0 flex-1 rounded border border-border bg-secondary/40 p-3">
                  <p className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">Pestaña del navegador</p>
                  <div className="mt-3 flex items-center gap-2 truncate text-xs font-medium">
                    {draft.faviconUrl && <img src={resolveBrandAssetUrl(draft.faviconUrl)} alt="" className="h-4 w-4 object-contain" />}
                    <span className="truncate">{draft.siteName || "Iron Transformation"}</span>
                  </div>
                </div>
              </div>
              <div className="border-t border-border pt-4 text-xs text-muted-foreground">
                Último guardado: <span className="font-mono text-foreground">{settings.updatedAt ? new Date(settings.updatedAt).toLocaleString() : "Sin registro"}</span>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </main>
  );
}