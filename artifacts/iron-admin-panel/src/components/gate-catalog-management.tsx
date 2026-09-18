import { useEffect, useState } from "react";
import { Check, FileImage, LoaderCircle, RotateCcw, Sparkles, Trash2, Upload } from "lucide-react";
import { adminApiUrl } from "@/lib/admin-api";

type Gate = {
  id: number;
  code: string;
  name: string;
  nameEn: string | null;
  nameEs: string | null;
  descriptionEn: string | null;
  descriptionEs: string | null;
  detailsEn: string | null;
  detailsEs: string | null;
  material: string | null;
  imageUrl: string;
  detailImageUrls: string[];
  isActive: boolean;
};

type Analysis = {
  detailsEn: string;
  detailsEs: string;
  material: string | null;
  dimensions: string[];
  features: string[];
  hardware: string[];
};

async function readError(response: Response): Promise<string> {
  const payload = (await response.json().catch(() => ({}))) as { error?: string };
  return payload.error ?? "No se pudo completar la operación.";
}

export default function GateCatalogManagement({ onSessionExpired }: { onSessionExpired: () => void }) {
  const [gates, setGates] = useState<Gate[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [workingId, setWorkingId] = useState<number | null>(null);
  const [analysisById, setAnalysisById] = useState<Record<number, Analysis>>({});
  const [savedId, setSavedId] = useState<number | null>(null);

  const loadGates = async () => {
    setLoading(true);
    try {
      const response = await fetch(adminApiUrl("/admin/gate-catalog"), { credentials: "include", cache: "no-store" });
      if (response.status === 401) {
        onSessionExpired();
        return;
      }
      if (!response.ok) throw new Error(await readError(response));
      const payload = (await response.json()) as { gates: Gate[] };
      setGates(payload.gates);
      setError("");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "No se pudo cargar el catálogo de portones.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadGates();
  }, []);

  const analyzeFile = async (gate: Gate, file: File) => {
    if (!file.type.startsWith("image/")) {
      setError("Selecciona una imagen PNG, JPG o WebP.");
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      setError("La imagen debe pesar menos de 8 MB.");
      return;
    }

    setWorkingId(gate.id);
    setError("");
    setSavedId(null);
    try {
      const imageData = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onerror = () => reject(new Error("No se pudo leer la imagen."));
        reader.onload = () => {
          const value = String(reader.result);
          resolve(value.includes(",") ? value.slice(value.indexOf(",") + 1) : value);
        };
        reader.readAsDataURL(file);
      });
      const response = await fetch(adminApiUrl(`/admin/gate-catalog/${gate.id}/analyze-details`), {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ imageData, mimeType: file.type }),
      });
      if (response.status === 401) {
        onSessionExpired();
        return;
      }
      if (!response.ok) throw new Error(await readError(response));
      const result = (await response.json()) as Analysis;
      setAnalysisById((current) => ({ ...current, [gate.id]: result }));
      const saved = await saveAnalysis(gate, result);
      if (!saved) return;
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "No se pudo analizar la imagen.");
    } finally {
      setWorkingId(null);
    }
  };

  const saveAnalysis = async (gate: Gate, analysisOverride?: Analysis) => {
    const analysis = analysisOverride ?? analysisById[gate.id];
    if (!analysis) return;
    try {
      const response = await fetch(adminApiUrl(`/admin/gate-catalog/${gate.id}`), {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          detailsEn: analysis.detailsEn,
          detailsEs: analysis.detailsEs,
          ...(analysis.material ? { material: analysis.material } : {}),
        }),
      });
      if (response.status === 401) {
        onSessionExpired();
        return;
      }
      if (!response.ok) throw new Error(await readError(response));
      const updated = (await response.json()) as Gate;
      setGates((current) => current.map((item) => (item.id === updated.id ? updated : item)));
      setSavedId(gate.id);
      return true;
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "No se pudieron guardar los detalles.");
      return false;
    }
  };

  const removeFromCatalog = async (gate: Gate) => {
    if (!window.confirm(`¿Eliminar "${gate.nameEn || gate.name}" del catálogo público?`)) return;
    setWorkingId(gate.id);
    setError("");
    try {
      const response = await fetch(adminApiUrl(`/admin/gate-catalog/${gate.id}`), {
        method: "DELETE",
        credentials: "include",
      });
      if (response.status === 401) {
        onSessionExpired();
        return;
      }
      if (!response.ok) throw new Error(await readError(response));
      setGates((current) => current.map((item) => item.id === gate.id ? { ...item, isActive: false } : item));
      setSavedId(null);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "No se pudo eliminar el portón del catálogo.");
    } finally {
      setWorkingId(null);
    }
  };

  const restoreToCatalog = async (gate: Gate) => {
    setWorkingId(gate.id);
    setError("");
    try {
      const response = await fetch(adminApiUrl(`/admin/gate-catalog/${gate.id}`), {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: true }),
      });
      if (response.status === 401) {
        onSessionExpired();
        return;
      }
      if (!response.ok) throw new Error(await readError(response));
      const updated = (await response.json()) as Gate;
      setGates((current) => current.map((item) => item.id === updated.id ? updated : item));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "No se pudo restaurar el portón.");
    } finally {
      setWorkingId(null);
    }
  };

  return (
    <section className="space-y-5" data-testid="gate-catalog-management">
      <div className="border border-[#38342e] bg-[#242321] p-5 sm:p-6">
        <div className="flex items-start gap-3">
          <Sparkles className="mt-0.5 h-5 w-5 shrink-0 text-[#c9a66b]" strokeWidth={1.5} />
          <div>
            <h2 className="text-base font-semibold text-[#f4ede3]">Fichas de portones y análisis de detalles</h2>
            <p className="mt-2 max-w-2xl text-xs leading-5 text-[#8a8070]">
              Sube la lámina de detalle del mismo diseño. La IA describirá el portón, no el fondo ni la composición
              de la imagen: medidas, material, ornamentos, herrajes y automatización. Al terminar el análisis, el resultado se guarda automáticamente en la ficha.
            </p>
          </div>
        </div>
      </div>

      {error && (
        <div className="border border-[#b84b43]/60 bg-[#3a2422] px-4 py-3 text-xs text-[#f0b0a9]" role="alert">
          {error}
        </div>
      )}

      {loading ? (
        <div className="flex items-center gap-2 border border-[#38342e] bg-[#242321] p-6 text-xs text-[#8a8070]">
          <LoaderCircle className="h-4 w-4 animate-spin" /> Cargando fichas…
        </div>
      ) : (
        <div className="grid gap-4">
          {gates.map((gate) => {
            const analysis = analysisById[gate.id];
            const isWorking = workingId === gate.id;
            return (
              <article
                key={gate.id}
                className={`border bg-[#242321] p-5 ${gate.isActive ? "border-[#38342e]" : "border-[#b84b43]/50 opacity-70"}`}
                data-testid={`gate-card-${gate.code.replaceAll(" ", "-")}`}
              >
                <div className="flex flex-col justify-between gap-4 sm:flex-row">
                  <div>
                    <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#c9a66b]">{gate.code}</p>
                    <h3 className="mt-2 text-lg font-medium text-[#f4ede3]">{gate.nameEn || gate.name}</h3>
                    <p className="mt-1 text-xs text-[#8a8070]">{gate.nameEs || gate.name}</p>
                    {!gate.isActive && <p className="mt-2 text-[10px] font-bold uppercase tracking-[0.14em] text-[#d4776f]">Diseño fusionado / oculto</p>}
                  </div>
                  <div className="flex items-start gap-2 text-right text-[10px] text-[#716a5f]">
                    <FileImage className="mt-0.5 h-3.5 w-3.5" />
                    <span>{gate.detailImageUrls.length} imagen{gate.detailImageUrls.length === 1 ? "" : "es"} de detalle</span>
                  </div>
                </div>

                <div className="mt-4 border-t border-[#38342e] pt-4">
                  <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#8a8070]">Detalle guardado</p>
                  <p className="mt-2 text-xs leading-5 text-[#c6bcad]">{gate.detailsEs || "Todavía no hay una lectura detallada guardada."}</p>
                </div>

                <div className="mt-5 flex flex-col gap-3 border-t border-[#38342e] pt-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex flex-wrap gap-2">
                    {gate.isActive ? (
                      <label className="inline-flex cursor-pointer items-center gap-2 border border-[#c9a66b]/70 px-3 py-2 text-[10px] font-bold uppercase tracking-[0.12em] text-[#c9a66b] hover:bg-[#c9a66b]/10">
                        <Upload className="h-3.5 w-3.5" />
                        {isWorking ? "Analizando…" : "Analizar imagen de detalle"}
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/webp"
                          className="sr-only"
                          disabled={isWorking}
                          onChange={(event) => {
                            const file = event.target.files?.[0];
                            event.target.value = "";
                            if (file) void analyzeFile(gate, file);
                          }}
                        />
                      </label>
                    ) : (
                      <button
                        type="button"
                        className="inline-flex items-center gap-2 border border-[#8fba93]/70 px-3 py-2 text-[10px] font-bold uppercase tracking-[0.12em] text-[#8fba93] hover:bg-[#8fba93]/10 disabled:opacity-50"
                        disabled={isWorking}
                        onClick={() => void restoreToCatalog(gate)}
                      >
                        <RotateCcw className="h-3.5 w-3.5" /> Restaurar al catálogo
                      </button>
                    )}
                    {gate.isActive && (
                      <button
                        type="button"
                        className="inline-flex items-center gap-2 border border-[#b84b43]/70 px-3 py-2 text-[10px] font-bold uppercase tracking-[0.12em] text-[#d4776f] hover:bg-[#b84b43]/10 disabled:opacity-50"
                        disabled={isWorking}
                        onClick={() => void removeFromCatalog(gate)}
                      >
                        <Trash2 className="h-3.5 w-3.5" /> Eliminar del catálogo
                      </button>
                    )}
                  </div>
                  {savedId === gate.id && (
                    <span className="flex items-center gap-1.5 text-xs text-[#8fba93]">
                      <Check className="h-4 w-4" /> Detalles guardados automáticamente
                    </span>
                  )}
                </div>

                {analysis && (
                  <div className="mt-4 border border-[#c9a66b]/50 bg-[#2b2823] p-4">
                    <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#c9a66b]">Resultado guardado</p>
                    <p className="mt-3 text-xs leading-5 text-[#f4ede3]">{analysis.detailsEs}</p>
                    <div className="mt-3 grid gap-2 text-[11px] text-[#b7ad9d] sm:grid-cols-3">
                      <span><strong className="text-[#8a8070]">Material:</strong> {analysis.material || "No indicado"}</span>
                      <span><strong className="text-[#8a8070]">Medidas:</strong> {analysis.dimensions.join(", ") || "No indicadas"}</span>
                      <span><strong className="text-[#8a8070]">Herrajes:</strong> {analysis.hardware.join(", ") || "No indicados"}</span>
                    </div>
                    <div className="mt-4 flex flex-wrap gap-2">
                      <button
                        type="button"
                        className="border border-[#c9a66b] bg-[#c9a66b] px-3 py-2 text-[10px] font-bold uppercase tracking-[0.12em] text-[#1a1714] disabled:opacity-50"
                        disabled={isWorking}
                        onClick={() => {
                          setWorkingId(gate.id);
                          void saveAnalysis(gate).finally(() => setWorkingId(null));
                        }}
                      >
                        {isWorking ? "Guardando…" : "Guardar de nuevo en la ficha"}
                      </button>
                      <button
                        type="button"
                        className="border border-[#38342e] px-3 py-2 text-[10px] font-bold uppercase tracking-[0.12em] text-[#8a8070] hover:text-[#f4ede3]"
                        onClick={() => setAnalysisById((current) => {
                          const next = { ...current };
                          delete next[gate.id];
                          return next;
                        })}
                      >
                        Descartar
                      </button>
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}