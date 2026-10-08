import { useRef, useState } from "react";
import { Check, Download, FileJson, RefreshCw, Upload } from "lucide-react";
import { adminApiUrl } from "@/lib/admin-api";

type DataBackupsProps = {
  onSessionExpired: () => void;
};

async function downloadAdminFile(path: string, fallbackName: string) {
  const response = await fetch(adminApiUrl(path), { credentials: "include", cache: "no-store" });
  if (response.status === 401) throw new Error("SESSION_EXPIRED");
  if (!response.ok) {
    const payload = await response.json().catch(() => ({})) as {
      error?: string;
      missingAssets?: Array<{ catalog?: string; record?: string; field?: string; reason?: string }>;
    };
    const firstMissing = payload.missingAssets?.[0];
    const detail = firstMissing
      ? ` ${firstMissing.catalog ?? "Catálogo"} / ${firstMissing.record ?? "registro"} — ${firstMissing.field ?? "imagen"}: ${firstMissing.reason ?? "no disponible"}.`
      : "";
    throw new Error(`${payload.error ?? "No se pudo generar la copia de seguridad."}${detail}`);
  }
  const blob = await response.blob();
  const contentDisposition = response.headers.get("content-disposition") ?? "";
  const filename = contentDisposition.match(/filename="([^"]+)"/)?.[1] ?? fallbackName;
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

const BACKUP_SECTIONS = [
  { group: "operations", label: "Operación", description: "Productos, clientes, cotizaciones y órdenes." },
  { group: "portfolio", label: "Portafolio y mapa", description: "Proyectos, colecciones y galería del Home." },
  { group: "content", label: "Contenido del sitio", description: "Heroes, páginas, publicaciones y redirecciones." },
  { group: "marketing", label: "Marketing y reseñas", description: "Contactos, campañas y reseñas." },
  { group: "seo", label: "SEO", description: "Páginas, keywords, recomendaciones e historial." },
  { group: "communications", label: "Conversaciones", description: "Chats, avisos, llamadas y publicaciones externas." },
  { group: "administration", label: "Administración", description: "Metadatos de administradores y configuración pública." },
] as const;

export default function DataBackups({ onSessionExpired }: DataBackupsProps) {
  const fileInput = useRef<HTMLInputElement>(null);
  const sectionFileInput = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState<"download" | "import" | "catalog-export" | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [downloadGroup, setDownloadGroup] = useState<string | null>(null);
  const [importGroup, setImportGroup] = useState<string | null>(null);

  const downloadBackup = async (group?: string) => {
    setBusy("download");
    setDownloadGroup(group ?? "full");
    setError("");
    setNotice("");
    try {
      const query = group ? `?group=${encodeURIComponent(group)}` : "";
      await downloadAdminFile(`/admin/data-backup${query}`, `iron-transformation-data-backup-${group ?? "full"}.json`);
      const sectionLabel = BACKUP_SECTIONS.find((section) => section.group === group)?.label;
      setNotice(`${sectionLabel ? `La copia de ${sectionLabel.toLowerCase()}` : "La copia completa"} se descargó correctamente.`);
    } catch (downloadError) {
      if (downloadError instanceof Error && downloadError.message === "SESSION_EXPIRED") {
        onSessionExpired();
        return;
      }
      setError(downloadError instanceof Error ? downloadError.message : "No se pudo descargar la copia.");
    } finally {
      setBusy(null);
      setDownloadGroup(null);
    }
  };

  const downloadCatalogArchive = async () => {
    setBusy("catalog-export");
    setDownloadGroup("catalogs");
    setError("");
    setNotice("");
    try {
      await downloadAdminFile(
        "/admin/catalog-export",
        "iron-transformation-catalogs.zip",
      );
      setNotice("El ZIP de catálogos e imágenes se descargó correctamente.");
    } catch (downloadError) {
      if (downloadError instanceof Error && downloadError.message === "SESSION_EXPIRED") {
        onSessionExpired();
        return;
      }
      setError(downloadError instanceof Error ? downloadError.message : "No se pudo descargar el ZIP de catálogos.");
    } finally {
      setBusy(null);
      setDownloadGroup(null);
    }
  };

  const importBackup = async (file: File, expectedGroup?: string) => {
    const sectionLabel = BACKUP_SECTIONS.find((section) => section.group === expectedGroup)?.label;
    if (!window.confirm(`${sectionLabel ? `La importación de ${sectionLabel}` : "La restauración"} agregará los registros que no existan y no borrará los actuales. ¿Deseas continuar?`)) {
      if (expectedGroup ? sectionFileInput.current : fileInput.current) {
        (expectedGroup ? sectionFileInput.current : fileInput.current)!.value = "";
      }
      return;
    }
    setBusy("import");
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
      const isLegacyQuoteBackup = Boolean(
        payload &&
        typeof payload === "object" &&
        "backupVersion" in payload &&
        (payload as { backupVersion?: unknown }).backupVersion === 1,
      );
      const response = await fetch(adminApiUrl(isLegacyQuoteBackup ? "/quotes/backup/import" : "/admin/data-backup/import"), {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (response.status === 401) throw new Error("SESSION_EXPIRED");
      const result = await response.json().catch(() => ({})) as { error?: string; imported?: Record<string, number>; administratorsPendingReset?: number };
      if (!response.ok) throw new Error(result.error ?? "No se pudo importar el respaldo.");
      const imported = result.imported ?? {};
      const total = Object.entries(imported)
        .filter(([key]) => key !== "administratorsPendingReset" && key !== "portfolioMapUpdated")
        .reduce((sum, [, count]) => sum + (typeof count === "number" ? count : 0), 0);
      const mapUpdated = imported.portfolioMapUpdated ?? 0;
      setNotice(`${sectionLabel ? `Importación de ${sectionLabel.toLowerCase()} completada` : "Respaldo restaurado"}: ${total} registros procesados.${mapUpdated ? ` ${mapUpdated} pines del mapa actualizados.` : ""} ${result.administratorsPendingReset ?? 0} administradores requieren restablecer su contraseña.`);
    } catch (importError) {
      if (importError instanceof Error && importError.message === "SESSION_EXPIRED") {
        onSessionExpired();
        return;
      }
      setError(importError instanceof Error ? importError.message : "No se pudo importar el archivo.");
    } finally {
      setBusy(null);
      if (fileInput.current) fileInput.current.value = "";
      if (sectionFileInput.current) sectionFileInput.current.value = "";
      setImportGroup(null);
    }
  };

  return (
    <div className="space-y-5" data-testid="data-backups">
      <section className="border border-[#c9a66b]/45 bg-[#292722] p-5 sm:p-6">
        <p className="text-[9px] font-bold uppercase tracking-[0.22em] text-[#c9a66b]">Continuidad del estudio</p>
        <h2 className="mt-2 text-2xl font-medium tracking-[-0.04em] text-[#f4ede3]">Copias de seguridad</h2>
       <p className="mt-2 max-w-xl text-[12px] leading-5 text-[#8a8070]">Descarga una copia privada antes de publicar cambios o restaurar información. Los secretos, sesiones y contraseñas nunca se incluyen; los administradores se exportan como metadatos.</p>
      </section>
      {error && <div className="border border-[#b84b43]/60 bg-[#3a211f] px-4 py-3 text-[11px] leading-5 text-[#e18a82]" role="alert">{error}</div>}
      {notice && <div className="flex items-center gap-2 border border-[#6d9a73]/60 bg-[#213127] px-4 py-3 text-[11px] text-[#a8d0ad]" role="status"><Check className="h-4 w-4" /> {notice}</div>}
      <div className="grid gap-5 md:grid-cols-2">
        <section className="border border-[#38342e] bg-[#242321] p-5 sm:p-6">
          <Download className="h-5 w-5 text-[#c9a66b]" strokeWidth={1.5} />
          <h3 className="mt-6 text-lg font-medium text-[#f4ede3]">Guardar toda la información</h3>
          <p className="mt-2 text-[12px] leading-5 text-[#8a8070]">Incluye productos, cotizaciones, órdenes, clientes, portafolio, contenido, conversaciones y configuraciones públicas.</p>
          <button type="button" onClick={() => void downloadBackup()} disabled={busy !== null} className="mt-6 inline-flex items-center gap-2 bg-[#c9a66b] px-4 py-3 text-[10px] font-bold uppercase tracking-[0.16em] text-[#1a1714] hover:bg-[#d8bb84] disabled:cursor-wait disabled:opacity-50"><Download className="h-3.5 w-3.5" /> {busy === "download" ? "Preparando..." : "Descargar copia general"}</button>
        </section>
        <section className="border border-[#38342e] bg-[#242321] p-5 sm:p-6">
          <FileJson className="h-5 w-5 text-[#c9a66b]" strokeWidth={1.5} />
           <h3 className="mt-6 text-lg font-medium text-[#f4ede3]">Restaurar respaldo completo</h3>
            <p className="mt-2 text-[12px] leading-5 text-[#8a8070]">Importa un JSON generado por el panel. La restauración es idempotente: agrega lo que no exista, no borra los datos actuales y puede sincronizar los metadatos públicos del mapa.</p>
           <input ref={fileInput} type="file" accept="application/json,.json" className="sr-only" onChange={(event) => { const file = event.target.files?.[0]; if (file) void importBackup(file); }} />
            <input ref={sectionFileInput} type="file" accept="application/json,.json" className="sr-only" onChange={(event) => { const file = event.target.files?.[0]; if (file && importGroup) void importBackup(file, importGroup); }} />
           <button type="button" onClick={() => fileInput.current?.click()} disabled={busy !== null} className="mt-6 inline-flex items-center gap-2 border border-[#c9a66b] px-4 py-3 text-[10px] font-bold uppercase tracking-[0.16em] text-[#c9a66b] hover:bg-[#c9a66b]/10 disabled:cursor-wait disabled:opacity-50"><Upload className="h-3.5 w-3.5" /> {busy === "import" ? "Restaurando..." : "Elegir respaldo JSON"}</button>
          {busy === "import" && <RefreshCw className="ml-3 inline h-3.5 w-3.5 animate-spin text-[#c9a66b]" />}
        </section>
      </div>
       <section className="border border-[#c9a66b]/45 bg-[#292722] p-5 sm:p-6" data-testid="catalog-export">
         <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
           <div className="max-w-2xl">
             <p className="text-[9px] font-bold uppercase tracking-[0.2em] text-[#c9a66b]">Archivo ZIP</p>
             <h3 className="mt-2 text-lg font-medium text-[#f4ede3]">Exportar todos los catálogos</h3>
             <p className="mt-2 text-[12px] leading-5 text-[#8a8070]">
               Incluye productos, puertas y opciones, portones, cercas, barandales y fichas técnicas de ornamentos.
               Exporta registros activos e inactivos, con sus imágenes organizadas por diseño.
             </p>
           </div>
           <button
             type="button"
             onClick={() => void downloadCatalogArchive()}
             disabled={busy !== null}
             className="inline-flex shrink-0 items-center justify-center gap-2 bg-[#c9a66b] px-4 py-3 text-[10px] font-bold uppercase tracking-[0.16em] text-[#1a1714] hover:bg-[#d8bb84] disabled:cursor-wait disabled:opacity-50"
             data-testid="button-export-catalogs-zip"
           >
             {busy === "catalog-export" ? <RefreshCw className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
             {busy === "catalog-export" ? "Preparando ZIP..." : "Descargar ZIP"}
           </button>
         </div>
       </section>
       <section className="border border-[#38342e] bg-[#242321] p-5 sm:p-6">
         <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
           <div>
             <h3 className="text-lg font-medium text-[#f4ede3]">Guardar por partes</h3>
             <p className="mt-2 max-w-2xl text-[12px] leading-5 text-[#8a8070]">Descarga solo la sección que necesitas. Cada archivo parcial puede importarse sin reemplazar las demás secciones.</p>
           </div>
           <span className="text-[9px] font-bold uppercase tracking-[0.2em] text-[#c9a66b]">Copias parciales</span>
         </div>
         <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
           {BACKUP_SECTIONS.map((section) => (
             <div key={section.group} className="border border-[#38342e] p-4">
               <h4 className="text-sm font-medium text-[#f4ede3]">{section.label}</h4>
               <p className="mt-1 min-h-10 text-[11px] leading-5 text-[#8a8070]">{section.description}</p>
               <button type="button" onClick={() => void downloadBackup(section.group)} disabled={busy !== null} className="mt-4 inline-flex w-full items-center justify-center gap-2 border border-[#c9a66b] px-3 py-2.5 text-[9px] font-bold uppercase tracking-[0.14em] text-[#c9a66b] hover:bg-[#c9a66b]/10 disabled:cursor-wait disabled:opacity-50"><Download className="h-3.5 w-3.5" /> {downloadGroup === section.group ? "Preparando..." : "Guardar sección"}</button>
               <button type="button" onClick={() => { setImportGroup(section.group); sectionFileInput.current?.click(); }} disabled={busy !== null} className="mt-1 inline-flex w-full items-center justify-center gap-2 px-3 py-2 text-[9px] font-bold uppercase tracking-[0.14em] text-[#8a8070] hover:bg-[#38342e] hover:text-[#f4ede3] disabled:cursor-wait disabled:opacity-50"><Upload className="h-3.5 w-3.5" /> Importar sección</button>
             </div>
           ))}
         </div>
       </section>
    </div>
  );
}