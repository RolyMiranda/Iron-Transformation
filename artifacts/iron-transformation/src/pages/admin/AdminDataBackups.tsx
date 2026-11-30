import { useRef, useState } from "react";
import { AlertTriangle, CheckCircle2, Download, FileJson, LockKeyhole, Upload } from "lucide-react";
import { useLocation } from "wouter";
import { Button } from "@workspace/iron-transformation-design-system/components/ui/button";

const BASE = import.meta.env.BASE_URL?.replace(/\/$/, "") || "";

function filenameFromHeader(value: string | null, fallback = "iron-transformation-data-backup.json") {
  const match = value?.match(/filename="([^"]+)"/i);
  return match?.[1] || fallback;
}

const BACKUP_SECTIONS = [
  { group: "operations", label: "Operación", description: "Productos, clientes, cotizaciones y órdenes." },
  { group: "portfolio", label: "Portafolio y mapa", description: "Proyectos, colecciones y galería del Home." },
  { group: "content", label: "Contenido del sitio", description: "Heroes, páginas, publicaciones y redirecciones." },
  { group: "marketing", label: "Marketing y reseñas", description: "Contactos, campañas y reseñas." },
  { group: "seo", label: "SEO", description: "Páginas, keywords, recomendaciones e historial." },
  { group: "communications", label: "Conversaciones", description: "Chats, avisos y publicaciones externas." },
  { group: "administration", label: "Administración", description: "Metadatos de administradores y configuración pública." },
] as const;

export default function AdminDataBackups() {
  const [, setLocation] = useLocation();
  const fileInput = useRef<HTMLInputElement>(null);
  const sectionFileInput = useRef<HTMLInputElement>(null);
  const [status, setStatus] = useState<"idle" | "downloading" | "importing" | "success" | "error">("idle");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [downloadGroup, setDownloadGroup] = useState<string | null>(null);
  const [importGroup, setImportGroup] = useState<string | null>(null);

  async function downloadBackup(group?: string) {
    setStatus("downloading");
    setDownloadGroup(group ?? "full");
    setError("");
    setNotice("");

    try {
      const query = group ? `?group=${encodeURIComponent(group)}` : "";
      const response = await fetch(`${BASE}/api/admin/data-backup${query}`, {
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
      const sectionLabel = BACKUP_SECTIONS.find((section) => section.group === group)?.label;
      setNotice(`${sectionLabel ? `La copia de ${sectionLabel.toLowerCase()}` : "La copia completa"} se descargó correctamente.`);
      setStatus("success");
    } catch (downloadError) {
      setStatus("error");
      setError(downloadError instanceof Error ? downloadError.message : "No se pudo descargar el respaldo.");
    } finally {
      setDownloadGroup(null);
    }
  }

  async function downloadCatalogExport() {
    setStatus("downloading");
    setDownloadGroup("catalogs");
    setError("");
    setNotice("");

    try {
      const response = await fetch(`${BASE}/api/admin/catalog-export`, {
        credentials: "include",
        cache: "no-store",
      });

      if (response.status === 401) {
        setStatus("idle");
        setLocation("/admin/login");
        return;
      }
      if (!response.ok) {
        const result = await response.json().catch(() => ({})) as {
          error?: string;
          missingAssets?: Array<{ catalog?: string; record?: string; field?: string; reason?: string }>;
        };
        const firstMissing = result.missingAssets?.[0];
        const detail = firstMissing
          ? ` ${firstMissing.catalog ?? "Catálogo"} / ${firstMissing.record ?? "registro"} — ${firstMissing.field ?? "imagen"}: ${firstMissing.reason ?? "no disponible"}.`
          : "";
        throw new Error(`${result.error ?? "No se pudo preparar el ZIP de catálogos."}${detail}`);
      }

      const blob = await response.blob();
      const objectUrl = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = objectUrl;
      anchor.download = filenameFromHeader(response.headers.get("content-disposition"), "iron-transformation-catalogs.zip");
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
      setNotice("El ZIP con todos los catálogos e imágenes se descargó correctamente.");
      setStatus("success");
    } catch (downloadError) {
      setStatus("error");
      setError(downloadError instanceof Error ? downloadError.message : "No se pudo descargar el ZIP de catálogos.");
    } finally {
      setDownloadGroup(null);
    }
  }

  async function importBackup(file: File, expectedGroup?: string) {
    const sectionLabel = BACKUP_SECTIONS.find((section) => section.group === expectedGroup)?.label;
    if (!window.confirm(`${sectionLabel ? `La importación de ${sectionLabel}` : "La restauración"} agregará los registros que no existan y no borrará los actuales. ¿Deseas continuar?`)) {
      if (expectedGroup ? sectionFileInput.current : fileInput.current) {
        (expectedGroup ? sectionFileInput.current : fileInput.current)!.value = "";
      }
      return;
    }

    setStatus("importing");
    setError("");
    setNotice("");
    try {
      const payload = JSON.parse(await file.text()) as unknown;
      if (expectedGroup) {
        const backupGroup = payload && typeof payload === "object" && "backupGroup" in payload
          ? (payload as { backupGroup?: unknown }).backupGroup
          : null;
        if (backupGroup !== expectedGroup) {
          throw new Error(`Selecciona el archivo parcial de ${sectionLabel ?? "esta sección"}.`);
        }
      }
      const response = await fetch(`${BASE}/api/admin/data-backup/import`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (response.status === 401) {
        setLocation("/admin/login");
        return;
      }
      const result = await response.json().catch(() => ({})) as {
        error?: string;
        imported?: Record<string, number>;
        administratorsPendingReset?: number;
      };
      if (!response.ok) throw new Error(result.error || "No se pudo restaurar el respaldo.");
      const imported = result.imported ?? {};
      const total = Object.entries(imported)
         .filter(([key]) => key !== "administratorsPendingReset" && key !== "portfolioMapUpdated")
        .reduce((sum, [, count]) => sum + (typeof count === "number" ? count : 0), 0);
       const mapUpdated = imported.portfolioMapUpdated ?? 0;
        setNotice(`${sectionLabel ? `Importación de ${sectionLabel.toLowerCase()} completada` : "Restauración completada"}: ${total} registros procesados.${mapUpdated ? ` ${mapUpdated} pines del mapa actualizados.` : ""} ${result.administratorsPendingReset ?? 0} administradores requieren restablecer su contraseña.`);
      setStatus("success");
    } catch (importError) {
      setStatus("error");
      setError(importError instanceof Error ? importError.message : "No se pudo restaurar el respaldo.");
    } finally {
      if (fileInput.current) fileInput.current.value = "";
      if (sectionFileInput.current) sectionFileInput.current.value = "";
      setImportGroup(null);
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
          <span>{notice || "El respaldo se descargó correctamente. Guárdalo en un lugar privado y seguro."}</span>
        </div>
      )}

      <section className="flex flex-col gap-6 border border-primary/30 bg-card p-6 sm:flex-row sm:items-center sm:justify-between sm:p-8" data-testid="catalog-export-card">
        <div className="flex items-start gap-4">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center bg-primary/10 text-primary">
            <Download className="h-5 w-5" />
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-primary">Archivo ZIP</p>
            <h2 className="mt-2 text-xl font-bold">Descargar todos los catálogos e imágenes</h2>
            <p className="mt-2 max-w-3xl text-sm leading-6 text-muted-foreground">
              Productos, puertas y opciones, portones, cercas, barandales y fichas técnicas. Incluye registros activos e inactivos.
            </p>
          </div>
        </div>
        <Button
          type="button"
          onClick={() => void downloadCatalogExport()}
          disabled={downloadGroup !== null || status === "importing"}
          className="h-11 shrink-0 gap-2 rounded-none px-5 text-xs font-bold uppercase tracking-widest"
          data-testid="button-download-catalogs-zip"
          aria-busy={status === "downloading" && downloadGroup === "catalogs"}
        >
          <Download className="h-4 w-4" />
          {downloadGroup === "catalogs" ? "Preparando ZIP…" : "Descargar ZIP"}
        </Button>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="border border-primary/30 bg-card p-6 sm:p-8">
          <div className="flex h-11 w-11 items-center justify-center bg-primary/10 text-primary">
            <Download className="h-5 w-5" />
          </div>
          <h2 className="mt-6 text-xl font-bold">Exportar información del estudio</h2>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            Genera un archivo JSON con los registros necesarios para conservar la operación y el contenido durante una migración.
          </p>
          <Button
            type="button"
             onClick={() => void downloadBackup()}
            disabled={status !== "idle" && status !== "success" && status !== "error"}
            className="mt-7 h-11 gap-2 rounded-none px-5 text-xs font-bold uppercase tracking-widest"
            data-testid="button-download-admin-backup"
          >
            <Download className="h-4 w-4" />
            {status === "downloading" ? "Preparando respaldo…" : "Descargar respaldo completo"}
          </Button>
        </section>

        <section className="border border-border bg-card p-6 sm:p-8">
          <div className="flex h-11 w-11 items-center justify-center bg-secondary text-primary">
            <FileJson className="h-5 w-5" />
          </div>
          <h2 className="mt-6 text-xl font-bold">Importar respaldo</h2>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
             Selecciona un JSON generado por este panel. La restauración es idempotente: agrega lo que no exista, no borra los datos actuales y puede sincronizar únicamente los metadatos públicos del mapa.
          </p>
          <input
            ref={fileInput}
            type="file"
            accept="application/json,.json"
            className="sr-only"
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) void importBackup(file);
            }}
          />
          <input
            ref={sectionFileInput}
            type="file"
            accept="application/json,.json"
            className="sr-only"
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file && importGroup) void importBackup(file, importGroup);
            }}
          />
          <Button
            type="button"
            variant="outline"
            onClick={() => fileInput.current?.click()}
            disabled={status !== "idle" && status !== "success" && status !== "error"}
            className="mt-7 h-11 gap-2 rounded-none px-5 text-xs font-bold uppercase tracking-widest"
            data-testid="button-import-admin-backup"
          >
            <Upload className="h-4 w-4" />
            {status === "importing" ? "Restaurando…" : "Elegir respaldo JSON"}
          </Button>
        </section>
      </div>

       <section className="border border-border bg-card p-6 sm:p-8">
         <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
           <div>
             <h2 className="text-xl font-bold">Guardar por partes</h2>
             <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">
               Descarga solo la sección que necesitas. Cada archivo parcial se puede importar después sin reemplazar las demás secciones.
             </p>
           </div>
           <span className="text-xs font-bold uppercase tracking-widest text-primary">Copias parciales</span>
         </div>
         <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
           {BACKUP_SECTIONS.map((section) => (
             <div key={section.group} className="border border-border/80 p-4">
               <h3 className="text-sm font-bold">{section.label}</h3>
               <p className="mt-1 min-h-10 text-xs leading-5 text-muted-foreground">{section.description}</p>
               <Button
                 type="button"
                 variant="outline"
                 onClick={() => void downloadBackup(section.group)}
                 disabled={downloadGroup !== null || status === "importing"}
                 className="mt-4 h-9 w-full gap-2 rounded-none px-3 text-[10px] font-bold uppercase tracking-widest"
               >
                 <Download className="h-3.5 w-3.5" />
                 {downloadGroup === section.group ? "Preparando…" : "Guardar sección"}
               </Button>
                 <Button
                   type="button"
                   variant="ghost"
                   onClick={() => {
                     setImportGroup(section.group);
                     sectionFileInput.current?.click();
                   }}
                   disabled={downloadGroup !== null || status === "importing"}
                   className="mt-1 h-8 w-full gap-2 rounded-none px-3 text-[10px] font-bold uppercase tracking-widest"
                 >
                   <Upload className="h-3.5 w-3.5" />
                   Importar sección
                 </Button>
             </div>
           ))}
         </div>
       </section>

      <section className="border border-border bg-card p-6 sm:p-8">
        <div className="grid gap-6 md:grid-cols-2">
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
               identificadores privados de proveedores, datos de pago ni enlaces de grabaciones.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}