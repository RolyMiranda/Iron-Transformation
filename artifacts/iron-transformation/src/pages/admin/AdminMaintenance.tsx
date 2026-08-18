import { useEffect, useState } from "react";
import { AlertTriangle, CheckCircle2, Eye, Power, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/hooks/use-toast";

const BASE = import.meta.env.BASE_URL?.replace(/\/$/, "") || "";

type MaintenanceSettings = {
  enabled: boolean;
  message: string;
};

const DEFAULT_MESSAGE =
  "Estamos haciendo algunas mejoras en el sitio. Volveremos pronto. Gracias por tu paciencia.";

async function requestJSON(path: string, options?: RequestInit) {
  const response = await fetch(`${BASE}${path}`, {
    ...options,
    credentials: "include",
    headers: { "Content-Type": "application/json", ...(options?.headers ?? {}) },
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || "Request failed");
  return data;
}

export default function AdminMaintenance() {
  const { toast } = useToast();
  const [settings, setSettings] = useState<MaintenanceSettings>({
    enabled: false,
    message: DEFAULT_MESSAGE,
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    requestJSON("/api/maintenance/settings")
      .then((data) => setSettings({ enabled: Boolean(data.enabled), message: data.message || DEFAULT_MESSAGE }))
      .catch((error) => toast({
        title: "No se pudieron cargar los ajustes de mantenimiento",
        description: error instanceof Error ? error.message : "Inténtalo de nuevo.",
        variant: "destructive",
      }))
      .finally(() => setLoading(false));
  }, [toast]);

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    setSaving(true);
    try {
      const saved = await requestJSON("/api/maintenance/settings", {
        method: "PATCH",
        body: JSON.stringify(settings),
      });
      setSettings(saved);
      toast({
        title: saved.enabled ? "Modo mantenimiento activado" : "Modo mantenimiento desactivado",
        description: saved.enabled
          ? "Los visitantes públicos verán ahora el mensaje de mantenimiento."
          : "El sitio público vuelve a estar visible.",
      });
    } catch (error) {
      toast({
        title: "No se pudieron guardar los ajustes de mantenimiento",
        description: error instanceof Error ? error.message : "Inténtalo de nuevo.",
        variant: "destructive",
      });
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <div className="py-16 text-center text-muted-foreground">Cargando ajustes de mantenimiento…</div>;
  }

  return (
    <form onSubmit={save} className="space-y-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.3em] text-primary">Control del sitio</p>
          <h1 className="mt-2 text-3xl font-display font-bold uppercase tracking-tight">Modo de mantenimiento</h1>
          <p className="mt-2 max-w-2xl text-muted-foreground">
            Sustituye temporalmente el sitio público con un mensaje claro mientras mantienes el acceso de administración disponible.
          </p>
        </div>
        <div className={`inline-flex items-center gap-2 text-xs font-bold uppercase tracking-widest ${settings.enabled ? "text-amber-700" : "text-green-700"}`}>
          {settings.enabled ? <AlertTriangle className="h-4 w-4" /> : <CheckCircle2 className="h-4 w-4" />}
          {settings.enabled ? "Sitio público fuera de línea" : "Sitio público activo"}
        </div>
      </div>

      <section className={`border p-6 ${settings.enabled ? "border-amber-500/40 bg-amber-500/5" : "border-green-500/30 bg-green-500/5"}`}>
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex gap-4">
            <div className={`flex h-11 w-11 shrink-0 items-center justify-center ${settings.enabled ? "bg-amber-500/15 text-amber-700" : "bg-green-500/15 text-green-700"}`}>
              <Power className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-bold">Mostrar la página de mantenimiento a los visitantes</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Las rutas de administración siguen accesibles para que puedas volver a activar el sitio.
              </p>
            </div>
          </div>
          <Switch
            checked={settings.enabled}
            onCheckedChange={(enabled) => setSettings((current) => ({ ...current, enabled }))}
            aria-label="Activar modo de mantenimiento"
          />
        </div>
      </section>

      <section className="space-y-5 border border-border bg-card p-6">
        <div>
          <h2 className="font-bold uppercase tracking-widest text-sm">Mensaje público</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Los visitantes verán este mensaje claramente mientras el sitio esté en mantenimiento.
          </p>
        </div>
        <Textarea
          value={settings.message}
          onChange={(event) => setSettings((current) => ({ ...current, message: event.target.value }))}
          maxLength={1000}
          required
          className="min-h-36 rounded-none"
          placeholder="Explica a los visitantes qué está pasando y cuándo deberían volver."
        />
        <div className="flex items-center justify-between gap-4 text-xs text-muted-foreground">
          <span>{settings.message.length}/1000 caracteres</span>
          <span>Mantenlo breve, concreto y tranquilizador.</span>
        </div>
      </section>

      <section className="border border-border bg-[#242321] p-6 text-[#f4eee5]">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-[#c9a66b]">
          <Eye className="h-4 w-4" /> Vista previa para visitantes
        </div>
        <h2 className="mt-5 font-display text-3xl font-bold">Volveremos pronto.</h2>
        <p className="mt-4 max-w-2xl leading-7 text-[#d9d1c5]">{settings.message}</p>
        <p className="mt-5 text-sm text-white/50">La pantalla pública también ofrece una opción de llamada directa.</p>
      </section>

      <div className="flex justify-end">
        <Button type="submit" disabled={saving || !settings.message.trim()} className="rounded-none gap-2 uppercase tracking-widest text-xs font-bold">
          <Save className="h-4 w-4" />
          {saving ? "Guardando…" : "Guardar ajustes de mantenimiento"}
        </Button>
      </div>
    </form>
  );
}