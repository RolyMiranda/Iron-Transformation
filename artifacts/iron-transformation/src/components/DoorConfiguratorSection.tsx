import { useEffect, useMemo, useState } from "react";
import { ArrowRight, Check, Loader2 } from "lucide-react";
import { Link } from "wouter";
import { useTranslation } from "react-i18next";

const BASE = import.meta.env.BASE_URL?.replace(/\/$/, "") || "";

type DoorModel = {
  id: number;
  name: string;
  doorType: string;
  descriptionEn?: string | null;
  descriptionEs?: string | null;
  imageUrls: string[];
  basePrice?: number | null;
  isFeatured: boolean;
};

type DoorOption = {
  id: number;
  optionType: "glass" | "ornament";
  name: string;
  descriptionEn?: string | null;
  descriptionEs?: string | null;
  thickness?: string | null;
  priceAdjustment?: number | null;
};

type CatalogResponse = {
  doors: DoorModel[];
  glassOptions: DoorOption[];
  ornaments: DoorOption[];
};

type QuoteResponse = {
  price: number | null;
  priceConfigured: boolean;
  currency: "USD";
};

function money(value: number | null) {
  if (value == null) return null;
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(value);
}

export default function DoorConfiguratorSection({ compact = false }: { compact?: boolean }) {
  const { i18n } = useTranslation();
  const isSpanish = i18n.language?.startsWith("es");
  const [catalog, setCatalog] = useState<CatalogResponse | null>(null);
  const [selectedDoorId, setSelectedDoorId] = useState<number | null>(null);
  const [selectedGlassId, setSelectedGlassId] = useState<number | null>(null);
  const [quote, setQuote] = useState<QuoteResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [quoteLoading, setQuoteLoading] = useState(false);

  useEffect(() => {
    let active = true;
    fetch(`${BASE}/api/door-catalog`)
      .then((response) => response.ok ? response.json() as Promise<CatalogResponse> : Promise.reject(new Error("Catalog unavailable")))
      .then((data) => {
        if (!active) return;
        setCatalog(data);
        setSelectedDoorId(data.doors[0]?.id ?? null);
        setSelectedGlassId(data.glassOptions[0]?.id ?? null);
      })
      .catch(() => {
        if (active) setCatalog({ doors: [], glassOptions: [], ornaments: [] });
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const selectedDoor = catalog?.doors.find((door) => door.id === selectedDoorId) ?? null;
  const selectedGlass = catalog?.glassOptions.find((option) => option.id === selectedGlassId) ?? null;
  const selectedImage = selectedDoor?.imageUrls[0];

  useEffect(() => {
    if (!selectedDoorId || !selectedGlassId) {
      setQuote(null);
      return;
    }
    let active = true;
    setQuoteLoading(true);
    fetch(`${BASE}/api/door-catalog/quote`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ doorId: selectedDoorId, glassOptionId: selectedGlassId, ornamentOptionIds: [] }),
    })
      .then((response) => response.ok ? response.json() as Promise<QuoteResponse> : Promise.reject(new Error("Quote unavailable")))
      .then((data) => { if (active) setQuote(data); })
      .catch(() => { if (active) setQuote(null); })
      .finally(() => { if (active) setQuoteLoading(false); });
    return () => { active = false; };
  }, [selectedDoorId, selectedGlassId]);

  const glassByType = useMemo(() => {
    const groups = new Map<string, DoorOption[]>();
    for (const option of catalog?.glassOptions ?? []) {
      const label = option.name.split(" — ")[0] ?? option.name;
      groups.set(label, [...(groups.get(label) ?? []), option]);
    }
    return [...groups.entries()];
  }, [catalog?.glassOptions]);

  if (!loading && !catalog?.doors.length) return null;

  return (
    <section
      id={compact ? "home-door-shop" : "door-configurator"}
      className={`border-y border-[#d7d0c4] ${compact ? "bg-[#292a26] text-[#f2eee6]" : "bg-[#e8e1d7] text-[#292a26]"}`}
      data-testid={compact ? "section-home-door-shop" : "section-door-configurator"}
    >
      <div className="mx-auto max-w-[1480px] px-5 py-16 sm:px-8 lg:px-12 lg:py-24">
        <div className="grid gap-10 lg:grid-cols-[0.82fr_1.18fr] lg:items-start">
          <div>
            <div className={`text-[10px] font-bold uppercase tracking-[0.24em] ${compact ? "text-[#e5a05e]" : "text-[#a27250]"}`}>
              {isSpanish ? "Puertas disponibles · configura tu entrada" : "Doors available · configure your entrance"}
            </div>
            <h2 className="mt-5 max-w-xl text-5xl font-semibold leading-[0.92] tracking-[-0.07em] sm:text-7xl" style={{ fontFamily: "Georgia, 'Times New Roman', serif" }}>
              {isSpanish ? <>Elige la puerta.{" "}<em className={`font-normal ${compact ? "text-[#e5a05e]" : "text-[#c87c3e]"}`}>Define el vidrio.</em></> : <>Choose the door.{" "}<em className={`font-normal ${compact ? "text-[#e5a05e]" : "text-[#c87c3e]"}`}>Define the glass.</em></>}
            </h2>
            <p className={`mt-6 max-w-lg text-sm leading-7 ${compact ? "text-[#b9b5aa]" : "text-[#68645d]"}`}>
              {isSpanish
                ? "Selecciona un diseño y el tipo de cristal. El precio se actualiza con la combinación guardada en nuestro catálogo."
                : "Select a design and glass specification. The price updates from the combination saved in our catalog."}
            </p>
            <div className={`mt-8 border-t pt-5 text-[10px] font-bold uppercase tracking-[0.16em] ${compact ? "border-[#5d5f56] text-[#aaa69b]" : "border-[#cfc6b8] text-[#777067]"}`}>
              <span className={compact ? "text-[#e5a05e]" : "text-[#c87c3e]"}>01</span> {isSpanish ? "modelo" : "model"}
              <span className="mx-3 opacity-50">/</span>
              <span className={compact ? "text-[#e5a05e]" : "text-[#c87c3e]"}>02</span> {isSpanish ? "cristal" : "glass"}
              <span className="mx-3 opacity-50">/</span>
              <span className={compact ? "text-[#e5a05e]" : "text-[#c87c3e]"}>03</span> {isSpanish ? "precio" : "price"}
            </div>
          </div>

          <div className={`border p-3 sm:p-5 ${compact ? "border-[#5d5f56] bg-[#343630]" : "border-[#d0c7b9] bg-[#f2eee6]"}`}>
            {loading ? (
              <div className="flex min-h-[360px] items-center justify-center text-sm text-[#777067]"><Loader2 className="mr-2 h-5 w-5 animate-spin" /> {isSpanish ? "Cargando catálogo…" : "Loading catalog…"}</div>
            ) : (
              <>
                <div className="grid gap-5 md:grid-cols-[0.92fr_1.08fr]">
                  <div className="relative aspect-[4/5] overflow-hidden bg-[#c4bdb1]">
                    {selectedImage && <img src={`${selectedImage.startsWith("/") ? BASE + selectedImage : selectedImage}`} alt={selectedDoor?.name ?? "Custom iron door"} className="h-full w-full object-cover" />}
                    <div className="absolute left-4 top-4 bg-[#292a26] px-3 py-2 text-[9px] font-bold uppercase tracking-[0.16em] text-[#f2eee6]">
                      {selectedDoor?.doorType === "single" ? (isSpanish ? "Puerta individual" : "Single door") : (isSpanish ? "Puerta doble" : "Double door")}
                    </div>
                  </div>
                  <div className="flex flex-col">
                    <div className="text-[9px] font-bold uppercase tracking-[0.18em] text-[#c87c3e]">{isSpanish ? "01 / Diseño" : "01 / Door design"}</div>
                    <div className="mt-3 grid gap-2">
                      {catalog?.doors.map((door) => (
                        <button key={door.id} type="button" onClick={() => setSelectedDoorId(door.id)} className={`flex items-center justify-between gap-3 border px-4 py-3 text-left text-xs font-bold uppercase tracking-[0.08em] transition-colors ${door.id === selectedDoorId ? "border-[#c87c3e] bg-[#c87c3e] text-[#292a26]" : compact ? "border-[#5d5f56] text-[#f2eee6] hover:border-[#e5a05e]" : "border-[#d0c7b9] text-[#292a26] hover:border-[#c87c3e]"}`}>
                          <span>{door.name}</span>
                          {door.id === selectedDoorId && <Check className="h-4 w-4 shrink-0" />}
                        </button>
                      ))}
                    </div>
                    {selectedDoor && <p className={`mt-4 text-xs leading-5 ${compact ? "text-[#b9b5aa]" : "text-[#68645d]"}`}>{isSpanish ? selectedDoor.descriptionEs ?? selectedDoor.descriptionEn : selectedDoor.descriptionEn ?? selectedDoor.descriptionEs}</p>}

                    <div className="mt-7 text-[9px] font-bold uppercase tracking-[0.18em] text-[#c87c3e]">{isSpanish ? "02 / Tipo y espesor del cristal" : "02 / Glass type and thickness"}</div>
                    <div className="mt-3 grid gap-2">
                      {glassByType.map(([type, options]) => (
                        <div key={type} className={`grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 border px-3 py-2 ${compact ? "border-[#5d5f56]" : "border-[#d0c7b9]"}`}>
                          <span className={`text-xs font-bold uppercase tracking-[0.08em] ${compact ? "text-[#f2eee6]" : "text-[#292a26]"}`}>{type}</span>
                          <select value={options.some((option) => option.id === selectedGlassId) ? selectedGlassId ?? "" : ""} onChange={(event) => setSelectedGlassId(Number(event.target.value))} className={`min-h-9 border bg-transparent px-2 text-[11px] font-bold ${compact ? "border-[#5d5f56] text-[#f2eee6]" : "border-[#d0c7b9] text-[#292a26]"}`}>
                            <option value="" disabled>{isSpanish ? "Elegir" : "Choose"}</option>
                            {options.map((option) => <option key={option.id} value={option.id}>{option.thickness ?? option.name}</option>)}
                          </select>
                        </div>
                      ))}
                    </div>

                    <div className={`mt-7 flex items-end justify-between gap-4 border-t pt-5 ${compact ? "border-[#5d5f56]" : "border-[#d0c7b9]"}`}>
                      <div>
                        <div className={`text-[9px] font-bold uppercase tracking-[0.16em] ${compact ? "text-[#aaa69b]" : "text-[#777067]"}`}>{isSpanish ? "Precio estimado" : "Estimated price"}</div>
                        <div className={`mt-1 text-3xl font-semibold tracking-[-0.04em] ${compact ? "text-[#f2eee6]" : "text-[#292a26]"}`} style={{ fontFamily: "Georgia, serif" }}>
                          {quoteLoading ? "…" : quote?.priceConfigured ? money(quote.price) : (isSpanish ? "Por configurar" : "To be configured")}
                        </div>
                      </div>
                      <Link href="/quote" className={`inline-flex min-h-11 items-center gap-2 px-4 text-[9px] font-bold uppercase tracking-[0.14em] ${compact ? "bg-[#e5a05e] text-[#292a26]" : "bg-[#292a26] text-[#f2eee6]"}`}>
                        {isSpanish ? "Cotizar esta puerta" : "Quote this door"} <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    </div>
                    {!quote?.priceConfigured && <p className={`mt-3 text-[10px] leading-4 ${compact ? "text-[#aaa69b]" : "text-[#777067]"}`}>{isSpanish ? "El administrador debe completar los precios base y ajustes antes de mostrar un total." : "An admin must complete the base and option prices before a total is shown."}</p>}
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}