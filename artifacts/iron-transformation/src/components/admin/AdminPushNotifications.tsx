import { useEffect, useState } from "react";
import { Bell, BellRing, Loader2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { registerPushSubscription, requestAndRegisterPushSubscription, revokePushSubscription } from "@/lib/pushNotifications";

type PushStatus = "idle" | "working" | "enabled" | "denied" | "unsupported" | "error";

export default function AdminPushNotifications() {
  const { toast } = useToast();
  const [status, setStatus] = useState<PushStatus>("idle");
  const [showPermissionHelp, setShowPermissionHelp] = useState(false);

  useEffect(() => {
    if (!("Notification" in window) || !("serviceWorker" in navigator) || !("PushManager" in window)) {
      setStatus("unsupported");
      return;
    }
    if (Notification.permission === "denied") {
      setStatus("denied");
      return;
    }
    if (Notification.permission === "granted" && window.localStorage.getItem("iron-transformation:admin-push-opt-out") !== "true") {
      setStatus("working");
      void registerPushSubscription("admin")
        .then(() => setStatus("enabled"))
        .catch(() => setStatus("error"));
    }
  }, []);

  const enable = async () => {
    setStatus("working");
    try {
      await requestAndRegisterPushSubscription("admin");
      window.localStorage.removeItem("iron-transformation:admin-push-opt-out");
      setStatus("enabled");
      toast({ title: "Avisos móviles activados", description: "Las llamadas, cotizaciones y otras actividades llegarán identificadas por tipo." });
    } catch (error) {
      const message = error instanceof Error ? error.message : "No se pudieron activar los avisos.";
      setStatus(message.includes("permission") || message.includes("Permission") ? "denied" : "error");
      toast({ title: "No se activaron los avisos", description: message, variant: "destructive" });
    }
  };

  const disable = async () => {
    setStatus("working");
    try {
      await revokePushSubscription("admin");
      window.localStorage.setItem("iron-transformation:admin-push-opt-out", "true");
      setStatus("idle");
      toast({ title: "Avisos móviles desactivados" });
    } catch (error) {
      setStatus("error");
      toast({ title: "No se desactivaron los avisos", description: error instanceof Error ? error.message : "Inténtalo de nuevo.", variant: "destructive" });
    }
  };

  if (status === "unsupported") return <p className="text-xs text-muted-foreground">Este navegador no admite avisos móviles. En iPhone, agrega el sitio a la pantalla de inicio, abre la aplicación instalada y activa los avisos desde allí.</p>;

  if (status === "enabled") {
    return (
      <button type="button" onClick={() => void disable()} className="flex h-8 items-center gap-1.5 px-1.5 text-[10px] uppercase tracking-widest text-primary transition-colors hover:text-primary/70" title="Desactivar avisos móviles en este dispositivo" data-testid="button-disable-admin-push">
        <BellRing className="h-4 w-4" />
        <span>Avisos activos</span>
      </button>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
    <button
      type="button"
      onClick={() => void enable()}
      disabled={status === "working" || status === "denied"}
      className="flex h-8 items-center gap-1.5 border border-border px-2 text-[10px] font-semibold uppercase tracking-widest text-muted-foreground transition-colors hover:border-primary hover:text-primary disabled:cursor-not-allowed disabled:opacity-60"
      title={status === "denied" ? "Permiso bloqueado: habilítalo en la configuración del navegador" : "Activar avisos móviles"}
      data-testid="button-enable-admin-push"
    >
      {status === "working" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Bell className="h-4 w-4" />}
      <span>{status === "denied" ? "Avisos bloqueados" : "Activar avisos"}</span>
    </button>
    {status === "denied" && (
      <button
        type="button"
        onClick={() => setShowPermissionHelp((open) => !open)}
        aria-expanded={showPermissionHelp}
        aria-controls="admin-push-permission-help"
        className="text-xs font-semibold text-primary underline underline-offset-2"
        data-testid="button-admin-push-help"
      >
        {showPermissionHelp ? "Ocultar guía" : "Cómo activarlos"}
      </button>
    )}
    {showPermissionHelp && status === "denied" && (
      <div id="admin-push-permission-help" className="basis-full border border-border bg-card p-3 text-xs leading-5 text-foreground sm:max-w-md" role="note">
        <strong className="block">Permite avisos para este sitio</strong>
        <ol className="mt-1 list-inside list-decimal text-muted-foreground">
          <li>Abre los ajustes o permisos del sitio desde el navegador.</li>
          <li>Cambia <strong className="text-foreground">Notificaciones</strong> a <strong className="text-foreground">Permitir</strong>.</li>
          <li>Recarga el panel y vuelve a pulsar “Activar avisos”.</li>
        </ol>
        <p className="mt-2 text-muted-foreground">En iPhone, primero agrega el sitio a la pantalla de inicio y abre esa app para habilitar avisos.</p>
      </div>
    )}
    </div>
  );
}