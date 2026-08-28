import { useEffect, useState } from "react";
import QRCode from "qrcode";
import {
  Check,
  CheckCircle2,
  Clipboard,
  Download,
  ExternalLink,
  MoreVertical,
  Share,
  Smartphone,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";

const BASE = import.meta.env.BASE_URL?.replace(/\/$/, "") || "";

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

function isStandalone() {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    Boolean((navigator as Navigator & { standalone?: boolean }).standalone)
  );
}

export default function AdminInstallApp() {
  const { toast } = useToast();
  const [appUrl, setAppUrl] = useState("");
  const [qrCode, setQrCode] = useState("");
  const [qrError, setQrError] = useState(false);
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const url = new URL(`${BASE}/admin`, window.location.origin).toString();
    setAppUrl(url);
    setInstalled(isStandalone());

    void QRCode.toDataURL(url, {
      width: 320,
      margin: 2,
      errorCorrectionLevel: "M",
      color: { dark: "#242321", light: "#ffffff" },
    })
      .then(setQrCode)
      .catch(() => setQrError(true));

    const handleBeforeInstallPrompt = (event: Event) => {
      event.preventDefault();
      setDeferredPrompt(event as BeforeInstallPromptEvent);
    };
    const handleAppInstalled = () => {
      setInstalled(true);
      setDeferredPrompt(null);
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
    window.addEventListener("appinstalled", handleAppInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
      window.removeEventListener("appinstalled", handleAppInstalled);
    };
  }, []);

  const installOnThisDevice = async () => {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    const choice = await deferredPrompt.userChoice;
    setDeferredPrompt(null);
    if (choice.outcome === "accepted") setInstalled(true);
  };

  const copyInstallLink = async () => {
    if (!appUrl) return;
    try {
      await navigator.clipboard.writeText(appUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
      toast({ title: "Enlace copiado", description: "Puedes enviarlo por mensaje al teléfono." });
    } catch {
      toast({
        title: "No se pudo copiar el enlace",
        description: "Mantén pulsado el enlace para copiarlo manualmente.",
        variant: "destructive",
      });
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.3em] text-primary">Acceso móvil privado</p>
          <h1 className="mt-2 text-3xl font-display font-bold uppercase tracking-tight">Instalar app</h1>
          <p className="mt-2 max-w-2xl text-muted-foreground">
            Instala este panel en tu teléfono para abrirlo como una app, conservar el acceso administrativo y recibir avisos móviles.
          </p>
        </div>
        {installed && (
          <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-green-700">
            <CheckCircle2 className="h-4 w-4" /> App instalada
          </div>
        )}
      </div>

      <section className="grid gap-6 lg:grid-cols-[minmax(240px,320px)_1fr]">
        <div className="flex flex-col items-center border border-border bg-card p-6 text-center">
          <div className="flex h-64 w-64 items-center justify-center bg-white p-3">
            {qrCode ? (
              <img src={qrCode} alt="Código QR para instalar el panel administrativo" className="h-full w-full" />
            ) : qrError ? (
              <span className="px-5 text-sm text-muted-foreground">No se pudo generar el QR. Usa el enlace de abajo.</span>
            ) : (
              <span className="text-sm text-muted-foreground">Generando QR…</span>
            )}
          </div>
          <p className="mt-5 text-sm font-semibold">Escanea con la cámara del teléfono</p>
          <p className="mt-1 text-xs leading-5 text-muted-foreground">
            El código siempre apunta al dominio desde el que estás viendo este panel.
          </p>
        </div>

        <div className="space-y-6">
          <section className="border border-border bg-card p-6">
            <div className="flex items-start gap-4">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center bg-primary/10 text-primary">
                <Smartphone className="h-5 w-5" />
              </div>
              <div className="min-w-0 flex-1">
                <h2 className="font-bold">Enlace directo al panel</h2>
                <p className="mt-1 text-sm text-muted-foreground">También puedes enviártelo por SMS, email o WhatsApp.</p>
                <div className="mt-4 flex flex-col gap-2 sm:flex-row">
                  <div className="min-w-0 flex-1 border border-border bg-background px-3 py-2 text-xs text-muted-foreground">
                    <span className="block truncate">{appUrl || "Generando enlace…"}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => void copyInstallLink()}
                    disabled={!appUrl}
                    className="inline-flex h-10 items-center justify-center gap-2 border border-border px-3 text-xs font-bold uppercase tracking-widest transition-colors hover:border-primary hover:text-primary disabled:opacity-50"
                    data-testid="button-copy-install-link"
                  >
                    {copied ? <Check className="h-4 w-4" /> : <Clipboard className="h-4 w-4" />}
                    {copied ? "Copiado" : "Copiar"}
                  </button>
                </div>
              </div>
            </div>
          </section>

          <section className="border border-border bg-card p-6">
            <div className="flex items-start gap-4">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center bg-primary/10 text-primary">
                <Download className="h-5 w-5" />
              </div>
              <div>
                <h2 className="font-bold">Android</h2>
                <p className="mt-1 text-sm leading-6 text-muted-foreground">
                  Abre el enlace con Chrome. Si el navegador ofrece instalar la app, usa el botón de abajo; si no, abre el menú ⋮ y elige <strong>Instalar app</strong> o <strong>Añadir a pantalla de inicio</strong>.
                </p>
                {deferredPrompt && (
                  <button
                    type="button"
                    onClick={() => void installOnThisDevice()}
                    className="mt-4 inline-flex items-center gap-2 bg-primary px-4 py-3 text-xs font-bold uppercase tracking-widest text-primary-foreground transition-opacity hover:opacity-90"
                    data-testid="button-install-android"
                  >
                    <Download className="h-4 w-4" /> Instalar en este dispositivo
                  </button>
                )}
              </div>
            </div>
          </section>

          <section className="border border-border bg-card p-6">
            <div className="flex items-start gap-4">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center bg-primary/10 text-primary">
                <Share className="h-5 w-5" />
              </div>
              <div>
                <h2 className="font-bold">iPhone / iPad</h2>
                <p className="mt-1 text-sm leading-6 text-muted-foreground">
                  Abre el enlace con <strong>Safari</strong>, toca <Share className="mx-0.5 inline h-3.5 w-3.5 align-[-2px]" aria-label="Compartir" />, desplázate y elige <strong>Agregar a pantalla de inicio</strong>. Confirma con <strong>Agregar</strong>.
                </p>
                <p className="mt-3 inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                  <MoreVertical className="h-3.5 w-3.5" /> En otros navegadores, busca la opción de compartir o añadir a inicio.
                </p>
              </div>
            </div>
          </section>
        </div>
      </section>

      <section className="border border-[#3b3428] bg-[#242321] p-6 text-[#f4eee5]">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.28em] text-[#c9a66b]">Último paso</p>
            <h2 className="mt-2 text-xl font-bold">Activa los avisos móviles</h2>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-[#d9d1c5]">
              Después de instalar, abre el panel desde el icono nuevo y toca <strong>Activar avisos</strong> en la barra superior. Solo se enviarán avisos genéricos; el contenido del chat nunca aparece en la pantalla bloqueada.
            </p>
          </div>
          <ExternalLink className="hidden h-5 w-5 shrink-0 text-[#c9a66b] sm:block" />
        </div>
      </section>
    </div>
  );
}