import { useRef, useState } from "react";
import { Check, Download, FileJson, RefreshCw, Upload } from "lucide-react";
import { adminApiUrl } from "@/lib/admin-api";

type DataBackupsProps = {
  onSessionExpired: () => void;
};

async function downloadAdminFile(path: string, fallbackName: string) {
  const response = await fetch(adminApiUrl(path), { credentials: "include", cache: "no-store" });
  if (response.status === 401) throw new Error("SESSION_EXPIRED");
  if (!response.ok) throw new Error("No se pudo generar la copia de seguridad.");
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

export default function DataBackups({ onSessionExpired }: DataBackupsProps) {
  const fileInput = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState<"download" | "import" | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const downloadBackup = async () => {
    setBusy("download");
    setError("");
    setNotice("");
    try {
      await downloadAdminFile("/admin/data-backup", "iron-transformation-data-backup.json");
      setNotice("La copia general se descargó correctamente.");
    } catch (downloadError) {
      if (downloadError instanceof Error && downloadError.message === "SESSION_EXPIRED") {
        onSessionExpired();
        return;
      }
      setError(downloadError instanceof Error ? downloadError.message : "No se pudo descargar la copia.");
    } finally {
      setBusy(null);
    }
  };

  const importBackup = async (file: File) => {
    if (!window.confirm("La restauración agregará los registros que no existan y no borrará los actuales. ¿Deseas continuar?")) {
      if (fileInput.current) fileInput.current.value = "";
      return;
    }
    setBusy("import");
    setError("");
    setNotice("");
    try {
      const payload = JSON.parse(await file.text()) as unknown;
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
        .filter(([key]) => key !== "administratorsPendingReset")
        .reduce((sum, [, count]) => sum + (typeof count === "number" ? count : 0), 0);
      setNotice(`Respaldo restaurado: ${total} registros procesados. ${result.administratorsPendingReset ?? 0} administradores requieren restablecer su contraseña.`);
    } catch (importError) {
      if (importError instanceof Error && importError.message === "SESSION_EXPIRED") {
        onSessionExpired();
        return;
      }
      setError(importError instanceof Error ? importError.message : "No se pudo importar el archivo.");
    } finally {
      setBusy(null);
      if (fileInput.current) fileInput.current.value = "";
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
           <button type="button" onClick={() => fileInput.current?.click()} disabled={busy !== null} className="mt-6 inline-flex items-center gap-2 border border-[#c9a66b] px-4 py-3 text-[10px] font-bold uppercase tracking-[0.16em] text-[#c9a66b] hover:bg-[#c9a66b]/10 disabled:cursor-wait disabled:opacity-50"><Upload className="h-3.5 w-3.5" /> {busy === "import" ? "Restaurando..." : "Elegir respaldo JSON"}</button>
          {busy === "import" && <RefreshCw className="ml-3 inline h-3.5 w-3.5 animate-spin text-[#c9a66b]" />}
        </section>
      </div>
    </div>
  );
}