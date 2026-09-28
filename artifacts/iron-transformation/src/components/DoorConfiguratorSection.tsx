import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { ArrowLeft, ArrowRight, Check, ChevronLeft, ChevronRight, Expand, Loader2, X } from "lucide-react";
import { Link } from "wouter";
import { useTranslation } from "react-i18next";
import CatalogCrossReferences from "@/components/CatalogCrossReferences";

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
  const [selectedOrnamentIds, setSelectedOrnamentIds] = useState<number[]>([]);
  const [selectedImageIndex, setSelectedImageIndex] = useState(0);
  const [previewOpen, setPreviewOpen] = useState(false);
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
  const selectedImage = selectedDoor?.imageUrls[selectedImageIndex] ?? selectedDoor?.imageUrls[0];

  useEffect(() => {
    setSelectedImageIndex(0);
    setPreviewOpen(false);
  }, [selectedDoorId]);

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
      body: JSON.stringify({ doorId: selectedDoorId, glassOptionId: selectedGlassId, ornamentOptionIds: selectedOrnamentIds }),
    })
      .then((response) => response.ok ? response.json() as Promise<QuoteResponse> : Promise.reject(new Error("Quote unavailable")))
      .then((data) => { if (active) setQuote(data); })
      .catch(() => { if (active) setQuote(null); })
      .finally(() => { if (active) setQuoteLoading(false); });
    return () => { active = false; };
  }, [selectedDoorId, selectedGlassId, selectedOrnamentIds]);

  useEffect(() => {
    if (!previewOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setPreviewOpen(false);
    };
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [previewOpen]);

  const glassByType = useMemo(() => {
    const groups = new Map<string, DoorOption[]>();
    for (const option of catalog?.glassOptions ?? []) {
      const label = option.name.split(" — ")[0] ?? option.name;
      groups.set(label, [...(groups.get(label) ?? []), option]);
    }
    return [...groups.entries()];
  }, [catalog?.glassOptions]);

  const imageUrl = (url: string) => (url.startsWith("/") ? `${BASE}${url}` : url);
  const moveImage = (direction: -1 | 1) => {
    if (!selectedDoor?.imageUrls.length) return;
    setSelectedImageIndex((current) => (current + direction + selectedDoor.imageUrls.length) % selectedDoor.imageUrls.length);
  };

  if (!loading && !catalog?.doors.length) return null;

  return (
    <>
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
                  <div>
                    <div className="group relative aspect-[4/5] overflow-hidden bg-[#c4bdb1]">
                      {selectedImage && <img src={imageUrl(selectedImage)} alt={`${selectedDoor?.name ?? "Custom iron door"}${selectedImageIndex > 0 ? " detail" : ""}`} className="h-full w-full object-cover" />}
                      {selectedDoor && selectedDoor.imageUrls.length > 1 && (
                        <>
                          <button type="button" onClick={() => moveImage(-1)} aria-label={isSpanish ? "Imagen anterior" : "Previous image"} className="absolute left-3 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center bg-[#292a26]/90 text-[#f2eee6] transition-opacity lg:opacity-0 lg:group-hover:opacity-100 focus:opacity-100">
                            <ChevronLeft className="h-4 w-4" />
                          </button>
                          <button type="button" onClick={() => moveImage(1)} aria-label={isSpanish ? "Imagen siguiente" : "Next image"} className="absolute right-3 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center bg-[#292a26]/90 text-[#f2eee6] transition-opacity lg:opacity-0 lg:group-hover:opacity-100 focus:opacity-100">
                            <ChevronRight className="h-4 w-4" />
                          </button>
                        </>
                      )}
                      {selectedImage && (
                        <button type="button" onClick={() => setPreviewOpen(true)} className="absolute bottom-3 right-3 inline-flex items-center gap-2 bg-[#292a26]/90 px-3 py-2 text-[9px] font-bold uppercase tracking-[0.14em] text-[#f2eee6] transition-opacity lg:opacity-0 lg:group-hover:opacity-100 focus:opacity-100">
                          <Expand className="h-3.5 w-3.5" /> {isSpanish ? "Ver imagen" : "View image"}
                        </button>
                      )}
                    <div className="absolute left-4 top-4 bg-[#292a26] px-3 py-2 text-[9px] font-bold uppercase tracking-[0.16em] text-[#f2eee6]">
                      {selectedDoor?.doorType === "single" ? (isSpanish ? "Puerta individual" : "Single door") : (isSpanish ? "Puerta doble" : "Double door")}
                    </div>
                    </div>
                    {selectedDoor && selectedDoor.imageUrls.length > 1 && (
                      <div className="mt-3 grid grid-cols-4 gap-2">
                        {selectedDoor.imageUrls.map((url, index) => (
                          <button key={url} type="button" onClick={() => setSelectedImageIndex(index)} aria-label={`${isSpanish ? "Ver imagen" : "View image"} ${index + 1}`} className={`relative aspect-[4/3] overflow-hidden border-2 transition-colors ${index === selectedImageIndex ? "border-[#c87c3e]" : compact ? "border-[#5d5f56]" : "border-[#d0c7b9]"}`}>
                            <img src={imageUrl(url)} alt="" className="h-full w-full object-cover" />
                            {index > 0 && <span className="absolute bottom-1 left-1 bg-[#292a26]/85 px-1.5 py-1 text-[8px] font-bold uppercase tracking-[0.1em] text-[#f2eee6]">{isSpanish ? "Detalle" : "Detail"}</span>}
                          </button>
                        ))}
                      </div>
                    )}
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
                        <div key={type} className={`border px-3 py-3 ${compact ? "border-[#5d5f56]" : "border-[#d0c7b9]"}`}>
                          <span className={`text-xs font-bold uppercase tracking-[0.08em] ${compact ? "text-[#f2eee6]" : "text-[#292a26]"}`}>{type}</span>
                          <div className="mt-2 grid gap-2 sm:grid-cols-2">
                            {options.map((option) => {
                              const selected = option.id === selectedGlassId;
                              return (
                                <button
                                  key={option.id}
                                  type="button"
                                  onClick={() => setSelectedGlassId(option.id)}
                                  aria-pressed={selected}
                                  className={`flex min-h-10 items-center justify-between gap-3 border px-3 py-2 text-left text-[11px] font-bold transition-colors ${selected ? compact ? "border-[#e5a05e] bg-[#e5a05e] text-[#292a26]" : "border-[#c87c3e] bg-[#c87c3e] text-[#292a26]" : compact ? "border-[#77786e] text-[#f2eee6] hover:border-[#e5a05e]" : "border-[#d0c7b9] text-[#292a26] hover:border-[#c87c3e]"}`}
                                >
                                  <span>{option.thickness ?? option.name}</span>
                                  {selected && <Check className="h-3.5 w-3.5 shrink-0" />}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      ))}
                    </div>

                    {catalog?.ornaments.length ? (
                      <>
                        <div className="mt-7 text-[9px] font-bold uppercase tracking-[0.18em] text-[#c87c3e]">
                          {isSpanish ? "03 / Detalles ornamentales" : "03 / Ornamental details"}
                        </div>
                        <div className="mt-3 grid gap-2">
                          {catalog.ornaments.map((option) => {
                            const selected = selectedOrnamentIds.includes(option.id);
                            return (
                              <button
                                key={option.id}
                                type="button"
                                aria-pressed={selected}
                                onClick={() => setSelectedOrnamentIds((current) => selected
                                  ? current.filter((id) => id !== option.id)
                                  : [...current, option.id])}
                                className={`flex min-h-10 items-center justify-between gap-3 border px-3 py-2 text-left text-[11px] font-bold transition-colors ${selected ? compact ? "border-[#e5a05e] bg-[#e5a05e] text-[#292a26]" : "border-[#c87c3e] bg-[#c87c3e] text-[#292a26]" : compact ? "border-[#77786e] text-[#f2eee6] hover:border-[#e5a05e]" : "border-[#d0c7b9] text-[#292a26] hover:border-[#c87c3e]"}`}
                              >
                                <span>
                                  {isSpanish ? option.name : option.name}
                                  {option.priceAdjustment != null ? ` · ${money(option.priceAdjustment)}` : ""}
                                </span>
                                {selected && <Check className="h-3.5 w-3.5 shrink-0" />}
                              </button>
                            );
                          })}
                        </div>
                      </>
                    ) : null}

                    <div className={`mt-7 flex items-end justify-between gap-4 border-t pt-5 ${compact ? "border-[#5d5f56]" : "border-[#d0c7b9]"}`}>
                      <div>
                        <div className={`text-[9px] font-bold uppercase tracking-[0.16em] ${compact ? "text-[#aaa69b]" : "text-[#777067]"}`}>{isSpanish ? "Precio estimado" : "Estimated price"}</div>
                        <div className={`mt-1 text-3xl font-semibold tracking-[-0.04em] ${compact ? "text-[#f2eee6]" : "text-[#292a26]"}`} style={{ fontFamily: "Georgia, serif" }}>
                          {quoteLoading ? "…" : quote?.priceConfigured ? money(quote.price) : (isSpanish ? "Por configurar" : "To be configured")}
                        </div>
                      </div>
                      <Link href={selectedDoor && selectedGlass ? `/quote?service=iron-doors&door_id=${selectedDoor.id}&glass_option_id=${selectedGlass.id}${selectedOrnamentIds.map((id) => `&ornament_option_id=${id}`).join("")}&page_source=door-configurator` : "/quote?service=iron-doors"} className={`inline-flex min-h-11 items-center gap-2 px-4 text-[9px] font-bold uppercase tracking-[0.14em] ${compact ? "bg-[#e5a05e] text-[#292a26]" : "bg-[#292a26] text-[#f2eee6]"}`}>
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
      {previewOpen && selectedDoor && selectedImage && typeof document !== "undefined" && createPortal(
        <div
          className="fixed inset-0 z-[9999] flex items-center justify-center bg-[#171815]/95 p-5 sm:p-10"
          role="dialog"
          aria-modal="true"
          aria-label={isSpanish ? "Vista previa de la puerta" : "Door image preview"}
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setPreviewOpen(false);
          }}
        >
          <button type="button" onClick={() => setPreviewOpen(false)} aria-label={isSpanish ? "Cerrar vista previa" : "Close preview"} className="absolute right-5 top-5 z-20 flex h-11 w-11 items-center justify-center border border-[#77786e] bg-[#292a26] text-[#f2eee6] transition-colors hover:border-[#e5a05e] hover:text-[#e5a05e]">
            <X className="h-5 w-5" />
          </button>
          <div className="relative z-10 flex max-h-[calc(100dvh-2.5rem)] w-full max-w-6xl flex-col items-center gap-4">
            <div className="flex min-h-0 w-full flex-1 items-center justify-center">
              <img src={imageUrl(selectedImage)} alt={`${selectedDoor.name}${selectedImageIndex > 0 ? " detail" : ""}`} className="block max-h-[calc(100dvh-6rem)] max-w-full object-contain" />
            </div>
            <div className="flex shrink-0 items-center gap-4 text-[#f2eee6]">
              {selectedDoor.imageUrls.length > 1 && <button type="button" onClick={() => moveImage(-1)} aria-label={isSpanish ? "Imagen anterior" : "Previous image"} className="flex h-10 w-10 items-center justify-center border border-[#77786e] hover:border-[#e5a05e]"><ArrowLeft className="h-4 w-4" /></button>}
              <span className="text-center text-[10px] font-bold uppercase tracking-[0.18em]">{selectedDoor.name} · {selectedImageIndex + 1} / {selectedDoor.imageUrls.length}</span>
              {selectedDoor.imageUrls.length > 1 && <button type="button" onClick={() => moveImage(1)} aria-label={isSpanish ? "Imagen siguiente" : "Next image"} className="flex h-10 w-10 items-center justify-center border border-[#77786e] hover:border-[#e5a05e]"><ChevronRight className="h-4 w-4" /></button>}
            </div>
          </div>
        </div>,
        document.body,
      )}
    </section>
    <CatalogCrossReferences sourceType="door-ornaments" />
    </>
  );
}