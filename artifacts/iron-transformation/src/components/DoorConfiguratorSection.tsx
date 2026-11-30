import { englishImageAlt } from "@/lib/englishImageAlt";
import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { ArrowLeft, ArrowRight, Check, ChevronLeft, ChevronRight, Expand, Loader2, X } from "lucide-react";
import { Link } from "wouter";
import { useTranslation } from "react-i18next";
import CatalogCrossReferences from "@/components/CatalogCrossReferences";
import { Button } from "@workspace/iron-transformation-design-system/components/ui/button";

const BASE = import.meta.env.BASE_URL?.replace(/\/$/, "") || "";

type DoorModel = {
  id: number;
  slug: string;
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
        const requestedSlug = new URLSearchParams(window.location.search).get("door");
        setSelectedDoorId(data.doors.find((door) => door.slug === requestedSlug)?.id ?? data.doors[0]?.id ?? null);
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
      className={`border-y border-border ${compact ? "bg-foreground text-background" : "bg-background text-foreground"}`}
      data-testid={compact ? "section-home-door-shop" : "section-door-configurator"}
    >
      <div className="mx-auto max-w-[1480px] px-5 py-16 sm:px-8 lg:px-12 lg:py-24">
        <div className="space-y-10">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-[0.24em] text-primary">
              {isSpanish ? "Puertas disponibles · configura tu entrada" : "Doors available · configure your entrance"}
            </div>
            <h2 className="mt-5 max-w-xl font-display text-5xl font-semibold leading-[0.92] tracking-[-0.07em] sm:text-7xl">
              {isSpanish ? <>Elige la puerta.{" "}<em className="font-normal text-primary">Define el vidrio.</em></> : <>Choose the door.{" "}<em className="font-normal text-primary">Define the glass.</em></>}
            </h2>
            <p className={`mt-6 max-w-lg text-sm leading-7 ${compact ? "text-background/75" : "text-muted-foreground"}`}>
              {isSpanish
                ? "Elige un diseño y especifica el cristal. El precio aparece cuando se hayan configurado los precios del catálogo."
                : "Choose a design and glass specification. Pricing appears once catalog prices are configured."}
            </p>
            <div className={`mt-8 border-t border-border pt-5 text-[10px] font-bold uppercase tracking-[0.16em] ${compact ? "text-background/75" : "text-muted-foreground"}`}>
              <span className="text-primary">01</span> {isSpanish ? "modelo" : "model"}
              <span className="mx-3 opacity-50">/</span>
              <span className="text-primary">02</span> {isSpanish ? "cristal" : "glass"}
              <span className="mx-3 opacity-50">/</span>
              <span className="text-primary">03</span> {isSpanish ? "precio" : "price"}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-label={isSpanish ? "Modelos de puertas disponibles" : "Available door models"}>
            {catalog?.doors.map((door, index) => (
              <Button
                key={door.id}
                type="button"
                variant={door.id === selectedDoorId ? "secondary" : "outline"}
                aria-pressed={door.id === selectedDoorId}
                onClick={() => setSelectedDoorId(door.id)}
                className="h-auto min-h-0 w-full flex-col items-stretch gap-0 p-0 text-left whitespace-normal"
              >
                <span className="relative block aspect-[4/3] w-full overflow-hidden bg-secondary/40">
                  {door.imageUrls[0] && <img src={imageUrl(door.imageUrls[0])} alt={englishImageAlt(door)} className="h-full w-full object-contain" />}
                  <span className="absolute left-3 top-3 bg-background/90 px-2 py-1 font-mono text-[10px] uppercase tracking-wider text-foreground">
                    {String(index + 1).padStart(2, "0")} / {door.doorType === "single" ? (isSpanish ? "Individual" : "Single") : (isSpanish ? "Doble" : "Double")}
                  </span>
                </span>
                <span className="flex min-h-14 items-center justify-between gap-3 p-4">
                  <span className="text-xs font-bold uppercase tracking-wide">{door.name}</span>
                  {door.id === selectedDoorId && <Check className="h-4 w-4 shrink-0 text-primary" />}
                </span>
              </Button>
            ))}
          </div>

          <div className="border border-border bg-card p-3 text-card-foreground sm:p-5">
            {loading ? (
              <div className="flex min-h-[360px] items-center justify-center text-sm text-muted-foreground"><Loader2 className="mr-2 h-5 w-5 animate-spin" /> {isSpanish ? "Cargando catálogo…" : "Loading catalog…"}</div>
            ) : (
              <>
                <div className="grid gap-5 md:grid-cols-[0.92fr_1.08fr]">
                  <div>
                    <div className="group relative aspect-[4/5] overflow-hidden bg-muted">
                      {selectedImage && <img src={imageUrl(selectedImage)} alt={englishImageAlt(selectedDoor)} className="h-full w-full object-contain" />}
                      {selectedDoor && selectedDoor.imageUrls.length > 1 && (
                        <>
                          <Button type="button" variant="secondary" size="icon" onClick={() => moveImage(-1)} aria-label={isSpanish ? "Imagen anterior" : "Previous image"} className="absolute left-3 top-1/2 -translate-y-1/2 transition-opacity lg:opacity-0 lg:group-hover:opacity-100 focus:opacity-100">
                            <ChevronLeft className="h-4 w-4" />
                          </Button>
                          <Button type="button" variant="secondary" size="icon" onClick={() => moveImage(1)} aria-label={isSpanish ? "Imagen siguiente" : "Next image"} className="absolute right-3 top-1/2 -translate-y-1/2 transition-opacity lg:opacity-0 lg:group-hover:opacity-100 focus:opacity-100">
                            <ChevronRight className="h-4 w-4" />
                          </Button>
                        </>
                      )}
                      {selectedImage && (
                        <Button type="button" variant="secondary" onClick={() => setPreviewOpen(true)} className="absolute bottom-3 right-3 gap-2 text-[9px] uppercase tracking-[0.14em] transition-opacity lg:opacity-0 lg:group-hover:opacity-100 focus:opacity-100">
                          <Expand className="h-3.5 w-3.5" /> {isSpanish ? "Ver imagen" : "View image"}
                        </Button>
                      )}
                    <div className="absolute left-4 top-4 bg-foreground px-3 py-2 text-[9px] font-bold uppercase tracking-[0.16em] text-background">
                      {selectedDoor?.doorType === "single" ? (isSpanish ? "Puerta individual" : "Single door") : (isSpanish ? "Puerta doble" : "Double door")}
                    </div>
                    </div>
                    {selectedDoor && selectedDoor.imageUrls.length > 1 && (
                      <div className="mt-3 grid grid-cols-4 gap-2">
                        {selectedDoor.imageUrls.map((url, index) => (
                          <button key={url} type="button" onClick={() => setSelectedImageIndex(index)} aria-label={`${isSpanish ? "Ver imagen" : "View image"} ${index + 1}`} className={`relative aspect-[4/3] overflow-hidden border-2 transition-colors ${index === selectedImageIndex ? "border-primary" : "border-border"}`}>
                            <img src={imageUrl(url)} alt={englishImageAlt(selectedDoor)} className="h-full w-full object-cover" />
                            {index > 0 && <span className="absolute bottom-1 left-1 bg-foreground/85 px-1.5 py-1 text-[8px] font-bold uppercase tracking-[0.1em] text-background">{isSpanish ? "Detalle" : "Detail"}</span>}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                  <div className="flex flex-col">
                    <div className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-primary">{isSpanish ? "Tu modelo" : "Your model"}</div>
                    {selectedDoor && <h3 className="mt-2 font-display text-2xl font-semibold tracking-tight">{selectedDoor.name}</h3>}
                    {selectedDoor && (
                      <Button asChild className="mt-4 min-h-10 gap-2 text-[9px] uppercase tracking-[0.12em]">
                        <Link href={selectedGlass
                          ? `/quote?service=iron-doors&door_id=${selectedDoor.id}&glass_option_id=${selectedGlass.id}${selectedOrnamentIds.map((id) => `&ornament_option_id=${id}`).join("")}&page_source=door-configurator`
                          : "/quote?service=iron-doors"}>
                          {isSpanish ? "Presupuesto gratis" : "Free estimate"} <ArrowRight className="h-3.5 w-3.5" />
                        </Link>
                      </Button>
                    )}
                    {selectedDoor && <p className="mt-2 text-sm leading-6 text-muted-foreground">{isSpanish ? selectedDoor.descriptionEs ?? selectedDoor.descriptionEn : selectedDoor.descriptionEn ?? selectedDoor.descriptionEs}</p>}

                    <div className="mt-7 font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-primary">{isSpanish ? "Cristal y espesor" : "Glass and thickness"}</div>
                    <div className="mt-3 grid gap-3 lg:grid-cols-3">
                      {glassByType.map(([type, options]) => (
                        <div key={type} className="border border-border px-3 py-3">
                          <span className="text-xs font-bold uppercase tracking-[0.08em]">{type}</span>
                          <div className="mt-3 grid gap-2">
                            {options.map((option) => {
                              const selected = option.id === selectedGlassId;
                              return (
                                <Button
                                  key={option.id}
                                  type="button"
                                  variant={selected ? "secondary" : "outline"}
                                  onClick={() => setSelectedGlassId(option.id)}
                                  aria-pressed={selected}
                                  className="h-auto min-h-10 w-full justify-between gap-3 whitespace-normal text-left text-[11px]"
                                >
                                  <span>{option.thickness ?? option.name}</span>
                                  {selected && <Check className="h-3.5 w-3.5 shrink-0" />}
                                </Button>
                              );
                            })}
                          </div>
                        </div>
                      ))}
                    </div>

                    {catalog?.ornaments.length ? (
                      <>
                        <div className="mt-7 font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-primary">
                          {isSpanish ? "03 / Detalles ornamentales" : "03 / Ornamental details"}
                        </div>
                        <div className="mt-3 grid gap-2">
                          {catalog.ornaments.map((option) => {
                            const selected = selectedOrnamentIds.includes(option.id);
                            return (
                              <Button
                                key={option.id}
                                type="button"
                                variant={selected ? "secondary" : "outline"}
                                aria-pressed={selected}
                                onClick={() => setSelectedOrnamentIds((current) => selected
                                  ? current.filter((id) => id !== option.id)
                                  : [...current, option.id])}
                                className="h-auto min-h-10 w-full justify-between gap-3 whitespace-normal text-left text-[11px]"
                              >
                                <span>
                                  {isSpanish ? option.name : option.name}
                                  {option.priceAdjustment != null ? ` · ${money(option.priceAdjustment)}` : ""}
                                </span>
                                {selected && <Check className="h-3.5 w-3.5 shrink-0" />}
                              </Button>
                            );
                          })}
                        </div>
                      </>
                    ) : null}

                    <div className="mt-7 border-t border-border pt-5">
                      {quote?.priceConfigured && quote.price != null ? (
                        <div className="mb-4">
                          <div className="text-[9px] font-bold uppercase tracking-[0.16em] text-muted-foreground">{isSpanish ? "Precio estimado" : "Estimated price"}</div>
                          <div className="mt-1 font-display text-3xl font-semibold tracking-[-0.04em]">{money(quote.price)}</div>
                        </div>
                      ) : (
                        <p className="mb-4 max-w-md text-sm leading-6 text-muted-foreground">
                          {isSpanish ? "Solicita un presupuesto gratuito para este diseño. Confirmaremos el precio según las medidas y opciones de tu proyecto." : "Request a free estimate for this design. We’ll confirm pricing based on your project’s measurements and options."}
                        </p>
                      )}
                      {quoteLoading && <p className="text-xs text-muted-foreground">{isSpanish ? "Consultando precio…" : "Checking price…"}</p>}
                    </div>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
      {previewOpen && selectedDoor && selectedImage && typeof document !== "undefined" && createPortal(
        <div
          className="fixed inset-0 z-[9999] flex items-center justify-center bg-foreground/95 p-5 text-background sm:p-10"
          role="dialog"
          aria-modal="true"
          aria-label={isSpanish ? "Vista previa de la puerta" : "Door image preview"}
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setPreviewOpen(false);
          }}
        >
          <Button type="button" variant="secondary" size="icon" onClick={() => setPreviewOpen(false)} aria-label={isSpanish ? "Cerrar vista previa" : "Close preview"} className="absolute right-5 top-5 z-20">
            <X className="h-5 w-5" />
          </Button>
          <div className="relative z-10 flex max-h-[calc(100dvh-2.5rem)] w-full max-w-6xl flex-col items-center gap-4">
            <div className="flex min-h-0 w-full flex-1 items-center justify-center">
              <img src={imageUrl(selectedImage)} alt={englishImageAlt(selectedDoor)} className="block max-h-[calc(100dvh-6rem)] max-w-full object-contain" />
            </div>
            <div className="flex shrink-0 items-center gap-4 text-background">
              {selectedDoor.imageUrls.length > 1 && <Button type="button" variant="secondary" size="icon" onClick={() => moveImage(-1)} aria-label={isSpanish ? "Imagen anterior" : "Previous image"}><ArrowLeft className="h-4 w-4" /></Button>}
              <span className="text-center text-[10px] font-bold uppercase tracking-[0.18em]">{selectedDoor.name} · {selectedImageIndex + 1} / {selectedDoor.imageUrls.length}</span>
              {selectedDoor.imageUrls.length > 1 && <Button type="button" variant="secondary" size="icon" onClick={() => moveImage(1)} aria-label={isSpanish ? "Imagen siguiente" : "Next image"}><ChevronRight className="h-4 w-4" /></Button>}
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