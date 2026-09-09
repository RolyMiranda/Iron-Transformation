import { useState } from "react";
import { AlertTriangle, CheckCircle2, Download, LockKeyhole } from "lucide-react";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";

const BASE = import.meta.env.BASE_URL?.replace(/\/$/, "") || "";

function filenameFromHeader(value: string | null) {
  const match = value?.match(/filename="([^"]+)"/i);
  return match?.[1] || "iron-transformation-data-backup.json";
}

export default function AdminDataBackups() {
  const [, setLocation] = useLocation();
  const [status, setStatus] = useState<"idle" | "downloading" | "success" | "error">("idle");
  const [error, setError] = useState("");

  async function downloadBackup() {
    setStatus("downloading");
    setError("");

    try {
      const response = await fetch(`${BASE}/api/admin/data-backup`, {
        credentials: "include",
        cache: "no-store",
      });

      if (response.status === 401) {
        setLocation("/admin/login");
        return;
      }
      if (!response.ok) {
        throw new Error("No se pudo preparar el respaldo. Inténtalo de nuevo.");
      }

      const blob = await response.blob();
      const objectUrl = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = objectUrl;
      anchor.download = filenameFromHeader(response.headers.get("content-disposition"));
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
      setStatus("success");
    } catch (downloadError) {
      setStatus("error");
      setError(downloadError instanceof Error ? downloadError.message : "No se pudo descargar el respaldo.");
    }
  }

  return (
    <div className="space-y-8" data-testid="admin-data-backups">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.3em] text-primary">Continuidad del estudio</p>
          <h1 className="mt-2 text-3xl font-display font-bold uppercase tracking-tight">Copias de seguridad</h1>
          <p className="mt-2 max-w-2xl text-muted-foreground">
            Descarga una copia privada de los datos que necesitarás conservar antes de migrar la base de datos.
          </p>
        </div>
        <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-green-700">
          <LockKeyhole className="h-4 w-4" />
          Solo administradores
        </div>
      </div>

      {status === "error" && (
        <div className="flex items-start gap-3 border border-destructive/40 bg-destructive/5 px-4 py-3 text-sm text-destructive" role="alert">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}
      {status === "success" && (
        <div className="flex items-start gap-3 border border-green-600/30 bg-green-600/5 px-4 py-3 text-sm text-green-800" role="status">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          <span>El respaldo se descargó correctamente. Guárdalo en un lugar privado y seguro.</span>
        </div>
      )}

      <section className="border border-primary/30 bg-card p-6 sm:p-8">
        <div className="flex h-11 w-11 items-center justify-center bg-primary/10 text-primary">
          <Download className="h-5 w-5" />
        </div>
        <h2 className="mt-6 text-xl font-bold">Exportar información del estudio</h2>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">
          Genera un archivo JSON con los registros necesarios para conservar la operación y el contenido durante una migración.
          El archivo no muestra los registros en pantalla: se descarga directamente desde una sesión administrativa.
        </p>

        <div className="mt-7 grid gap-6 border-t border-border pt-6 md:grid-cols-2">
          <div>
            <h3 className="text-xs font-bold uppercase tracking-[0.2em] text-primary">Incluye</h3>
            <p className="mt-3 text-sm leading-6 text-muted-foreground">
              Administradores sin contraseñas, productos, cotizaciones, órdenes, clientes, portafolio, reseñas, contenido,
              SEO, marketing, redes sociales, redirecciones, configuraciones públicas, conversaciones y datos operativos.
            </p>
          </div>
          <div>
            <h3 className="text-xs font-bold uppercase tracking-[0.2em] text-primary">Protege</h3>
            <p className="mt-3 text-sm leading-6 text-muted-foreground">
              No incluye contraseñas, secretos, tokens, credenciales de APIs, sesiones, suscripciones push, analítica efímera,
              identificadores privados de proveedores, datos de Stripe ni enlaces de grabaciones.
            </p>
          </div>
        </div>

        <div className="mt-7 flex flex-wrap items-center gap-4">
          <Button
            type="button"
            onClick={() => void downloadBackup()}
            disabled={status === "downloading"}
            className="h-11 gap-2 rounded-none px-5 text-xs font-bold uppercase tracking-widest"
            data-testid="button-download-admin-backup"
          >
            <Download className="h-4 w-4" />
            {status === "downloading" ? "Preparando respaldo…" : "Descargar respaldo completo"}
          </Button>
          <span className="text-xs text-muted-foreground">Formato JSON · copia privada · sin importación automática</span>
        </div>
      </section>
    </div>
  );
}