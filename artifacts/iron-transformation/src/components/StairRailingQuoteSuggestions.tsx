import { Check, Loader2, Sparkles } from "lucide-react";
import { Button } from "@workspace/iron-transformation-design-system/components/ui/button";

export type StairRailingQuoteDesign = {
  id: number;
  code: string;
  name: string;
  nameEn?: string | null;
  nameEs?: string | null;
  descriptionEn?: string | null;
  descriptionEs?: string | null;
  material?: string | null;
  imageUrl: string;
  detailImageUrls: string[];
  isFeatured?: boolean;
  sortOrder: number;
};

type Props = {
  designs: StairRailingQuoteDesign[];
  selectedCode: string;
  isLoading: boolean;
  isError: boolean;
  onRetry: () => void;
  onSelect: (design: StairRailingQuoteDesign) => void;
  onClear: () => void;
  onBrowseCatalog: () => void;
  imageSource: (value: string) => string;
  isSpanish: boolean;
};

function getName(design: StairRailingQuoteDesign, isSpanish: boolean) {
  return isSpanish
    ? design.nameEs ?? design.nameEn ?? design.name
    : design.nameEn ?? design.nameEs ?? design.name;
}

function getDescription(design: StairRailingQuoteDesign, isSpanish: boolean) {
  return isSpanish
    ? design.descriptionEs ?? design.descriptionEn ?? ""
    : design.descriptionEn ?? design.descriptionEs ?? "";
}

export function StairRailingQuoteSuggestions({
  designs,
  selectedCode,
  isLoading,
  isError,
  onRetry,
  onSelect,
  onClear,
  onBrowseCatalog,
  imageSource,
  isSpanish,
}: Props) {
  const recommendations = [...designs]
    .sort((left, right) => Number(right.isFeatured) - Number(left.isFeatured) || left.sortOrder - right.sortOrder)
    .slice(0, 6);

  return (
    <section
      className="mt-8 border border-border bg-card p-5 text-card-foreground sm:p-6"
      aria-labelledby="stair-railing-quote-suggestions-title"
      data-testid="stair-railing-quote-suggestions"
    >
      <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.18em] text-primary">
        <Sparkles className="h-3.5 w-3.5" />
        {isSpanish ? "Referencias del catálogo" : "Catalog references"}
      </div>
      <div className="mt-3 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h3 id="stair-railing-quote-suggestions-title" className="font-display text-2xl font-bold leading-tight">
            {isSpanish ? "Elige un estilo de barandal" : "Choose a staircase railing style"}
          </h3>
          <p className="mt-2 max-w-2xl text-sm leading-5 text-muted-foreground">
            {isSpanish
              ? "Son diseños reales del catálogo, con sus imágenes de detalle. La selección es opcional; también puedes pedir un diseño personalizado."
              : "These are real catalog designs with their detail images. Choosing one is optional; you can also request a custom design."}
          </p>
        </div>
        <Button type="button" variant="outline" onClick={onBrowseCatalog} className="shrink-0 rounded-none">
          {isSpanish ? "Ver todos los diseños" : "View all designs"}
        </Button>
      </div>

      {isLoading ? (
        <div className="mt-5 flex items-center gap-2 text-sm text-muted-foreground" role="status">
          <Loader2 className="h-4 w-4 animate-spin" />
          {isSpanish ? "Cargando diseños…" : "Loading designs…"}
        </div>
      ) : isError ? (
        <div className="mt-5 flex flex-wrap items-center gap-3 border border-destructive/40 bg-destructive/5 p-3">
          <p className="text-sm text-destructive" role="alert">
            {isSpanish ? "No se pudieron cargar los diseños de escaleras." : "Stair railing designs could not be loaded."}
          </p>
          <Button type="button" variant="outline" onClick={onRetry} className="rounded-none" data-testid="button-retry-stair-railing-suggestions">
            {isSpanish ? "Reintentar" : "Retry"}
          </Button>
        </div>
      ) : recommendations.length === 0 ? (
        <p className="mt-5 border border-dashed border-border p-4 text-sm text-muted-foreground" role="status">
          {isSpanish
            ? "No hay diseños publicados por ahora. Puedes continuar con una solicitud personalizada."
            : "There are no published designs right now. You can continue with a custom request."}
        </p>
      ) : (
        <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {recommendations.map((design) => {
            const isSelected = selectedCode === design.code;
            const name = getName(design, isSpanish);
            const detailImages = design.detailImageUrls.filter(Boolean).slice(0, 2);
            return (
              <button
                key={design.id}
                type="button"
                aria-pressed={isSelected}
                onClick={() => isSelected ? onClear() : onSelect(design)}
                className={`overflow-hidden border text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 ${
                  isSelected ? "border-primary bg-primary/5" : "border-border bg-background hover:border-primary"
                }`}
                data-testid={`button-stair-railing-recommendation-${design.id}`}
              >
                <div className={`grid aspect-[4/3] gap-1 bg-muted p-1 ${detailImages.length ? "grid-cols-[2fr_1fr] grid-rows-2" : "grid-cols-1 grid-rows-1"}`}>
                  <img
                    src={imageSource(design.imageUrl)}
                    alt={`${name} — ${isSpanish ? "imagen principal" : "main image"}`}
                    loading="lazy"
                    decoding="async"
                    className={`h-full min-h-0 w-full bg-background object-contain ${detailImages.length ? "row-span-2" : ""}`}
                  />
                  {detailImages.map((image, index) => (
                    <img
                      key={`${image}-${index}`}
                      src={imageSource(image)}
                      alt={`${name} — ${isSpanish ? "detalle" : "detail"} ${index + 1}`}
                      loading="lazy"
                      decoding="async"
                      className="h-full min-h-0 w-full bg-background object-contain"
                    />
                  ))}
                </div>
                <div className="p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-primary">{design.code}</div>
                      <h4 className="mt-2 font-display text-xl font-bold leading-tight">{name}</h4>
                    </div>
                    {isSelected && <Check className="mt-1 h-4 w-4 shrink-0 text-primary" aria-label={isSpanish ? "Seleccionado" : "Selected"} />}
                  </div>
                  {design.material && (
                    <p className="mt-2 text-[10px] font-bold uppercase tracking-[0.12em] text-muted-foreground">{design.material}</p>
                  )}
                  {getDescription(design, isSpanish) && (
                    <p className="mt-2 line-clamp-3 text-xs leading-5 text-muted-foreground">{getDescription(design, isSpanish)}</p>
                  )}
                  {design.detailImageUrls.length > 0 && (
                    <p className="mt-3 text-[10px] text-muted-foreground">
                      {isSpanish
                        ? `${design.detailImageUrls.length} imágenes de detalle`
                        : `${design.detailImageUrls.length} detail images`}
                    </p>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      )}

      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
        <p className="text-xs text-muted-foreground" role="status">
          {selectedCode
            ? (isSpanish ? `Diseño seleccionado: ${selectedCode}` : `Selected design: ${selectedCode}`)
            : (isSpanish ? "Sin selección: continuaremos como diseño personalizado." : "No selection: we will continue as a custom design.")}
        </p>
        {selectedCode && (
          <Button
            type="button"
            variant="ghost"
            onClick={onClear}
            className="rounded-none text-muted-foreground"
            data-testid="button-clear-stair-railing-recommendation"
          >
            {isSpanish ? "Quitar selección" : "Clear selection"}
          </Button>
        )}
      </div>
    </section>
  );
}