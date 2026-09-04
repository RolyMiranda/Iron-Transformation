import { useCallback, useEffect, useState } from "react";
import { Check, Clock3, PhoneCall, RefreshCw, ShieldCheck } from "lucide-react";
import { adminApiUrl } from "@/lib/admin-api";

type CallRecord = {
  id: number;
  phoneMasked: string | null;
  source: string;
  callStatus: string;
  qualificationStatus: string;
  outcome: string;
  durationSeconds: number | null;
  campaign: string | null;
  pagePath: string | null;
  createdAt: string;
};

export default function CallConversionPanel({ onSessionExpired }: { onSessionExpired: () => void }) {
  const [records, setRecords] = useState<CallRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch(adminApiUrl("/call-tracking/records?limit=8"), { credentials: "include", cache: "no-store" });
      if (response.status === 401) {
        onSessionExpired();
        return;
      }
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "No se pudieron cargar las llamadas.");
      setRecords(Array.isArray(data) ? data : []);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "No se pudieron cargar las llamadas.");
    } finally {
      setLoading(false);
    }
  }, [onSessionExpired]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <section className="space-y-4" data-testid="call-conversion-panel">
      <div className="flex items-end justify-between gap-4">
        <div>
          <p className="text-[9px] font-bold uppercase tracking-[0.2em] text-[#c9a66b]">Adquisición</p>
          <h2 className="mt-1 text-lg font-medium text-[#f4ede3]">Llamadas y conversiones</h2>
          <p className="mt-1 text-[11px] text-[#8a8070]">Llamadas reales separadas de los clics de teléfono.</p>
        </div>
        <button type="button" onClick={() => void load()} className="inline-flex items-center gap-2 border border-[#5d574e] px-3 py-2 text-[9px] font-bold uppercase tracking-[0.14em] text-[#c9a66b] hover:border-[#c9a66b]"><RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} /> Actualizar</button>
      </div>
      {error && <p className="border border-[#b84b43]/60 bg-[#3a211f] px-4 py-3 text-[11px] text-[#e18a82]">{error}</p>}
      {loading ? (
        <div className="space-y-2">{[0, 1, 2].map((item) => <div key={item} className="h-16 animate-pulse border border-[#38342e] bg-[#292722]" />)}</div>
      ) : records.length === 0 ? (
        <div className="border border-dashed border-[#5d574e] px-5 py-10 text-center"><PhoneCall className="mx-auto h-5 w-5 text-[#716a5f]" /><p className="mt-3 text-[12px] text-[#8a8070]">No hay llamadas documentadas todavía.</p></div>
      ) : (
        <div className="space-y-2">
          {records.map((record) => (
            <div key={record.id} className="border border-[#38342e] bg-[#242321] p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2"><PhoneCall className="h-3.5 w-3.5 text-[#c9a66b]" /><span className="text-[12px] font-semibold text-[#f4ede3]">{record.phoneMasked || "Número oculto"}</span><span className="border border-[#5d574e] px-2 py-1 text-[9px] uppercase tracking-wider text-[#8a8070]">{record.source === "google_ads" ? "Google Ads" : record.source === "site" ? "Sitio" : "Sin asignar"}</span></div>
                {record.qualificationStatus === "qualified" && <span className="inline-flex items-center gap-1 text-[9px] font-bold uppercase tracking-wider text-[#8fba93]"><Check className="h-3 w-3" /> Calificada</span>}
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-[10px] text-[#8a8070]">
                <span className="inline-flex items-center gap-1"><Clock3 className="h-3 w-3" /> {record.durationSeconds == null ? "En curso" : `${Math.floor(record.durationSeconds / 60)}:${String(record.durationSeconds % 60).padStart(2, "0")}`}</span>
                <span>{record.outcome === "pending" ? "Pendiente de resultado" : record.outcome}</span>
                <span>{record.campaign || record.pagePath || "Sin atribución"}</span>
                <span className="inline-flex items-center gap-1"><ShieldCheck className="h-3 w-3 text-[#c9a66b]" /> teléfono protegido</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}