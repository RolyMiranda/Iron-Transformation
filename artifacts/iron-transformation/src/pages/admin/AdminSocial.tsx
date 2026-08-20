import { useEffect, useState } from "react";
import { AlertCircle, CheckCircle2, ExternalLink, Facebook, Instagram, Save, Share2, Youtube } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/hooks/use-toast";

const BASE = import.meta.env.BASE_URL?.replace(/\/$/, "") || "";

type SocialSettings = {
  siteUrl: string | null;
  facebookEnabled: boolean;
  instagramEnabled: boolean;
  youtubeEnabled: boolean;
  facebookUrl: string | null;
  instagramUrl: string | null;
  youtubeUrl: string | null;
  autoIncludeUrl: boolean;
  defaultHashtags: string | null;
  defaultCaption: string | null;
  defaultCta: string;
  facebookConnected: boolean;
  instagramConnected: boolean;
};

const EMPTY_SETTINGS: SocialSettings = {
  siteUrl: "",
  facebookEnabled: false,
  instagramEnabled: false,
  youtubeEnabled: false,
  facebookUrl: "",
  instagramUrl: "",
  youtubeUrl: "",
  autoIncludeUrl: true,
  defaultHashtags: "#IronTransformation #TampaBay #CustomIronwork",
  defaultCaption: "",
  defaultCta: "See the full project",
  facebookConnected: false,
  instagramConnected: false,
};

async function requestJSON(path: string, options?: RequestInit) {
  const response = await fetch(`${BASE}${path}`, {
    ...options,
    credentials: "include",
    headers: { "Content-Type": "application/json", ...(options?.headers ?? {}) },
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || "La solicitud falló");
  return data;
}

function ConnectionCard({
  network,
  connected,
  enabled,
  onEnabledChange,
}: {
  network: "facebook" | "instagram" | "youtube";
  connected: boolean;
  enabled: boolean;
  onEnabledChange: (value: boolean) => void;
}) {
  const Icon = network === "facebook" ? Facebook : network === "instagram" ? Instagram : Youtube;
  const name = network === "facebook" ? "Página de Facebook" : network === "instagram" ? "Instagram Business" : "Canal de YouTube";

  return (
    <div className="bg-card border border-border p-6">
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 border border-border flex items-center justify-center text-primary">
            <Icon className="w-5 h-5" />
          </div>
          <div>
            <h2 className="font-bold">{name}</h2>
            <div className="flex items-center gap-2 mt-1 text-xs">
              <span className={`w-2 h-2 rounded-full ${connected ? "bg-green-500" : "bg-muted-foreground"}`} />
              <span className="text-muted-foreground">
                {connected ? "Conectada" : "No conectada"}
              </span>
            </div>
          </div>
        </div>
        <Switch checked={enabled} onCheckedChange={onEnabledChange} aria-label={`Activar ${name}`} />
      </div>
      <p className="text-sm text-muted-foreground mt-5">
        {connected
          ? "Esta cuenta puede recibir publicaciones de proyectos desde el estudio de publicación."
          : "Conecta esta cuenta más tarde para publicar directamente desde el panel de administración."}
      </p>
      <Button
        type="button"
        variant="outline"
        disabled
        className="mt-5 rounded-none uppercase tracking-widest text-[10px] font-bold"
         title="Los ajustes públicos de URL social se gestionan abajo"
      >
        <ExternalLink className="w-3.5 h-3.5" />
        {connected ? "Administrar conexión" : "Conectar cuenta"}
      </Button>
    </div>
  );
}

export default function AdminSocial() {
  const [form, setForm] = useState<SocialSettings>(EMPTY_SETTINGS);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    requestJSON("/api/social/settings")
      .then((settings) => setForm({ ...EMPTY_SETTINGS, ...settings }))
      .catch((error) => toast({ title: "No se pudieron cargar los ajustes sociales", description: error.message, variant: "destructive" }))
      .finally(() => setLoading(false));
  }, [toast]);

  const update = <K extends keyof SocialSettings>(key: K, value: SocialSettings[K]) =>
    setForm((current) => ({ ...current, [key]: value }));

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    setSaving(true);
    try {
      const saved = await requestJSON("/api/social/settings", {
        method: "PATCH",
        body: JSON.stringify({
          siteUrl: form.siteUrl,
          facebookEnabled: form.facebookEnabled,
          instagramEnabled: form.instagramEnabled,
          youtubeEnabled: form.youtubeEnabled,
          facebookUrl: form.facebookUrl,
          instagramUrl: form.instagramUrl,
          youtubeUrl: form.youtubeUrl,
          autoIncludeUrl: form.autoIncludeUrl,
          defaultHashtags: form.defaultHashtags,
          defaultCaption: form.defaultCaption,
          defaultCta: form.defaultCta,
        }),
      });
      setForm({ ...EMPTY_SETTINGS, ...saved });
      toast({ title: "Ajustes sociales guardados", description: "Tus valores predeterminados de publicación ya están listos." });
    } catch (error) {
      toast({ title: "No se pudieron guardar los ajustes", description: error instanceof Error ? error.message : "Inténtalo de nuevo.", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <div className="py-16 text-center text-muted-foreground">Cargando ajustes sociales…</div>;
  }

  return (
    <form onSubmit={save} className="space-y-8">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-display font-bold uppercase tracking-tight">Redes sociales</h1>
           <p className="text-muted-foreground">Configura los enlaces públicos de Facebook, Instagram y YouTube que aparecen en el pie de página.</p>
        </div>
        <Button type="submit" disabled={saving} className="rounded-none uppercase tracking-widest text-xs font-bold">
          <Save className="w-4 h-4" />
          {saving ? "Guardando…" : "Guardar ajustes"}
        </Button>
      </div>

      <div className="border border-primary/30 bg-primary/5 p-5 flex gap-3">
        <AlertCircle className="w-5 h-5 text-primary shrink-0 mt-0.5" />
        <div className="text-sm">
            <p className="font-bold">Configura tus enlaces sociales públicos</p>
          <p className="text-muted-foreground mt-1">
              Agrega cada URL pública, activa las redes que quieras mostrar y guarda. En este formulario no se almacenan tokens de acceso.
          </p>
        </div>
      </div>

      <section className="space-y-4">
        <div>
          <h2 className="text-xs uppercase tracking-widest font-bold text-muted-foreground">Cuentas</h2>
          <p className="text-sm text-muted-foreground mt-1">Elige qué redes estarán disponibles para futuras publicaciones.</p>
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <ConnectionCard
            network="facebook"
            connected={form.facebookConnected}
            enabled={form.facebookEnabled}
            onEnabledChange={(value) => update("facebookEnabled", value)}
          />
          <ConnectionCard
            network="instagram"
            connected={form.instagramConnected}
            enabled={form.instagramEnabled}
            onEnabledChange={(value) => update("instagramEnabled", value)}
          />
          <ConnectionCard
            network="youtube"
            connected={Boolean(form.youtubeUrl)}
            enabled={form.youtubeEnabled}
            onEnabledChange={(value) => update("youtubeEnabled", value)}
          />
        </div>
      </section>

      <section className="bg-card border border-border p-6 space-y-6">
        <div className="flex items-center gap-3">
          <Share2 className="w-5 h-5 text-primary" />
          <div>
            <h2 className="font-bold">Valores predeterminados de publicación</h2>
            <p className="text-sm text-muted-foreground">Se combinan automáticamente con el título, descripción, imagen y enlace propios de cada página o proyecto.</p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5 border-b border-border pb-6">
          {([
            ["facebookUrl", "URL de Facebook", "https://www.facebook.com/your-page"],
            ["instagramUrl", "URL de Instagram", "https://www.instagram.com/your-account"],
            ["youtubeUrl", "URL de YouTube", "https://www.youtube.com/@your-channel"],
          ] as const).map(([key, label, placeholder]) => (
            <label key={key} className="block space-y-2">
              <span className="text-xs uppercase tracking-widest font-bold text-muted-foreground">{label}</span>
              <input
                type="url"
                value={form[key] ?? ""}
                onChange={(event) => update(key, event.target.value)}
                placeholder={placeholder}
                className="w-full h-11 bg-background border border-border px-3 text-sm focus:outline-none focus:ring-1 focus:ring-primary"
              />
            </label>
          ))}
        </div>

        <label className="block space-y-2">
          <span className="text-xs uppercase tracking-widest font-bold text-muted-foreground">URL pública del sitio</span>
          <input
            type="url"
            value={form.siteUrl ?? ""}
            onChange={(event) => update("siteUrl", event.target.value)}
            placeholder="https://www.irontransformation.com"
            className="w-full h-11 bg-background border border-border px-3 text-sm focus:outline-none focus:ring-1 focus:ring-primary"
          />
          <span className="text-xs text-muted-foreground">Se usa para generar el enlace que lleva a los visitantes a la página del proyecto.</span>
        </label>

        <label className="flex items-center justify-between gap-4 border border-border p-4">
          <span>
            <span className="block text-sm font-bold">Incluir automáticamente la URL del proyecto</span>
            <span className="block text-xs text-muted-foreground mt-1">Añade la URL del portafolio correspondiente a cada pie de foto generado.</span>
          </span>
          <Switch checked={form.autoIncludeUrl} onCheckedChange={(value) => update("autoIncludeUrl", value)} />
        </label>

        <label className="block space-y-2">
          <span className="text-xs uppercase tracking-widest font-bold text-muted-foreground">Pie de foto predeterminado</span>
          <textarea
            value={form.defaultCaption ?? ""}
            onChange={(event) => update("defaultCaption", event.target.value)}
            placeholder="Una breve descripción del trabajo, los materiales y la transformación…"
            rows={4}
            className="w-full bg-background border border-border px-3 py-2 text-sm resize-none focus:outline-none focus:ring-1 focus:ring-primary"
          />
        </label>

        <label className="block space-y-2">
          <span className="text-xs uppercase tracking-widest font-bold text-muted-foreground">Hashtags predeterminados</span>
          <textarea
            value={form.defaultHashtags ?? ""}
            onChange={(event) => update("defaultHashtags", event.target.value)}
            placeholder="#IronTransformation #TampaBay #CustomIronwork"
            rows={2}
            className="w-full bg-background border border-border px-3 py-2 text-sm resize-none focus:outline-none focus:ring-1 focus:ring-primary"
          />
          <span className="text-xs text-muted-foreground">Separa los hashtags con espacios o comas. Si omites el signo #, el sistema lo añade automáticamente.</span>
        </label>

        <label className="block space-y-2">
          <span className="text-xs uppercase tracking-widest font-bold text-muted-foreground">Llamado a la acción predeterminado</span>
          <input
            value={form.defaultCta}
            onChange={(event) => update("defaultCta", event.target.value)}
            placeholder="Ver el proyecto completo"
            className="w-full h-11 bg-background border border-border px-3 text-sm focus:outline-none focus:ring-1 focus:ring-primary"
          />
        </label>
      </section>

      <div className="flex items-center gap-2 text-xs text-muted-foreground">
        <CheckCircle2 className="w-4 h-4 text-green-500" />
        Los ajustes se guardan de forma segura en el servidor y están protegidos por el inicio de sesión de administrador.
      </div>
    </form>
  );
}