import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "wouter";
import { useAiSearch, type Product } from "@workspace/api-client-react";
import { ArrowDownRight, ArrowUpRight, Search, Sparkles } from "lucide-react";
import { Badge } from "@workspace/iron-transformation-design-system/components/ui/badge";
import { Button } from "@workspace/iron-transformation-design-system/components/ui/button";
import { Input } from "@workspace/iron-transformation-design-system/components/ui/input";
import { Skeleton } from "@workspace/iron-transformation-design-system/components/ui/skeleton";
import { productPath } from "@/lib/seoPaths";

type HomeShowroomProps = {
  products: Product[];
  isLoading: boolean;
  language: "en" | "es";
  imageAlts: Record<string, string>;
};

const copy = {
  en: {
    eyebrow: "Iron Transformation · AI-guided collection",
    titleLead: "Made by hand.",
    titleAccent: "Made to last.",
    intro: "Explore finished ironwork from our working studio. Search by style, material, or finish and let AI surface the closest real products.",
    searchLabel: "Search the collection",
    searchPlaceholder: "Try a style, material, finish…",
    all: "All pieces",
    results: "Pieces",
    localMatch: "Studio matches",
    aiWorking: "Refining matches",
    aiReady: "AI refined",
    aiUnavailable: "Showing local matches",
    emptyTitle: "No pieces found",
    emptyBody: "Try another phrase or clear the category filter to explore the collection.",
    aiSearchingTitle: "Looking for a closer match",
    aiSearchingBody: "The local search found no exact match. AI is checking the real collection for products related to your idea.",
    clear: "Clear filters",
    loading: "Exploring the collection",
    upcoming: "Coming soon · not for purchase yet",
    pickup: "Available for workshop pickup",
    outOfStock: "Currently out of stock",
    preorder: "Available for pre-order",
    backorder: "Available on backorder",
    available: "Available",
    descriptionFallback: "A finished piece from our ironwork studio.",
    viewPiece: "Explore piece",
    details: "Piece details",
    material: "Material",
    finish: "Finish",
    style: "Style",
    category: "Category",
    collectionNote: "Designed and fabricated in our working studio",
    resultSingular: "piece",
    resultPlural: "pieces",
  },
  es: {
    eyebrow: "Iron Transformation · Colección guiada con IA",
    titleLead: "Hecho a mano.",
    titleAccent: "Hecho para durar.",
    intro: "Explora piezas de hierro terminadas de nuestro taller. Busca por estilo, material o acabado y deja que la IA encuentre productos reales relacionados.",
    searchLabel: "Buscar en la colección",
    searchPlaceholder: "Prueba un estilo, material o acabado…",
    all: "Todas las piezas",
    results: "Piezas",
    localMatch: "Coincidencias del taller",
    aiWorking: "Afinando coincidencias",
    aiReady: "Afinado con IA",
    aiUnavailable: "Coincidencias locales",
    emptyTitle: "No encontramos piezas",
    emptyBody: "Prueba otra búsqueda o elimina el filtro de categoría para explorar la colección.",
    aiSearchingTitle: "Buscando una coincidencia",
    aiSearchingBody: "La búsqueda local no encontró una coincidencia exacta. La IA está revisando la colección real para encontrar piezas relacionadas con tu idea.",
    clear: "Limpiar filtros",
    loading: "Explorando la colección",
    upcoming: "Próximamente · todavía no disponible para compra",
    pickup: "Disponible para recoger en el taller",
    outOfStock: "Agotado por el momento",
    preorder: "Disponible para reservar",
    backorder: "Disponible bajo pedido",
    available: "Disponible",
    descriptionFallback: "Una pieza terminada de nuestro taller de hierro.",
    viewPiece: "Explorar pieza",
    details: "Detalles de la pieza",
    material: "Material",
    finish: "Acabado",
    style: "Estilo",
    category: "Categoría",
    collectionNote: "Diseñado y fabricado en nuestro taller",
    resultSingular: "pieza",
    resultPlural: "piezas",
  },
} as const;

function normalize(value: string) {
  return value.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
}

function localizedDescription(product: Product, language: "en" | "es") {
  const translated = language === "es" ? product.descriptionEs : product.descriptionEn;
  return translated?.trim() || product.description?.trim() || "";
}

function productStatus(
  product: Product,
  words: { upcoming: string; outOfStock: string; pickup: string; preorder: string; backorder: string; available: string },
) {
  if (product.isUpcoming) return [words.upcoming, ...(product.pickupOnly ? [words.pickup] : [])].join(" · ");
  if (product.availability === "out_of_stock" || (typeof product.inventoryQuantity === "number" && product.inventoryQuantity <= 0)) {
    return [words.outOfStock, ...(product.pickupOnly ? [words.pickup] : [])].join(" · ");
  }
  if (product.availability === "preorder") return words.preorder;
  if (product.availability === "backorder") return words.backorder;
  if (product.pickupOnly) return words.pickup;
  return words.available;
}

function formatPrice(value: number, language: "en" | "es") {
  return new Intl.NumberFormat(language === "es" ? "es-US" : "en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 2,
  }).format(value);
}

function ProductImage({
  product,
  imageAlts,
  className,
}: {
  product: Product;
  imageAlts: Record<string, string>;
  className: string;
}) {
  const image = product.imageUrls?.[0];
  if (!image) {
    return (
      <div className={`${className} flex items-center justify-center bg-secondary text-muted-foreground`}>
        <span className="font-mono text-xs uppercase tracking-widest">Iron Transformation</span>
      </div>
    );
  }
  return (
    <img
      src={image}
      alt={imageAlts[image] ?? `${product.name} ironwork`}
      loading="lazy"
      decoding="async"
      className={`${className} object-cover`}
    />
  );
}

export function HomeShowroom({ products, isLoading, language, imageAlts }: HomeShowroomProps) {
  const words = copy[language];
  const [query, setQuery] = useState("");
  const [activeCategory, setActiveCategory] = useState("all");
  const [aiOrder, setAiOrder] = useState<string[] | null>(null);
  const [aiState, setAiState] = useState<"idle" | "loading" | "ready" | "error">("idle");
  const { mutateAsync } = useAiSearch();
  const mutateAsyncRef = useRef(mutateAsync);
  mutateAsyncRef.current = mutateAsync;
  const requestSequence = useRef(0);

  const categories = useMemo(
    () => [...new Set(products.map((product) => product.category.trim()).filter(Boolean))]
      .sort((a, b) => a.localeCompare(b, language)),
    [language, products],
  );
  const candidateProducts = useMemo(
    () => products.filter((product) => activeCategory === "all" || product.category.trim() === activeCategory),
    [activeCategory, products],
  );
  const localProducts = useMemo(() => {
    const normalizedQuery = normalize(query);
    return products.filter((product) => {
      if (activeCategory !== "all" && product.category.trim() !== activeCategory) return false;
      if (!normalizedQuery) return true;
      const searchableText = normalize([
        product.name,
        product.category,
        product.style,
        product.material,
        product.finish,
        localizedDescription(product, language),
        product.description,
      ].filter(Boolean).join(" "));
      return normalizedQuery.split(/\s+/).every((token) => searchableText.includes(token));
    });
  }, [activeCategory, language, products, query]);

  useEffect(() => {
    const sequence = ++requestSequence.current;
    const trimmedQuery = query.trim();
    if (trimmedQuery.length < 2 || candidateProducts.length === 0) {
      setAiOrder(null);
      setAiState("idle");
      return;
    }
    setAiOrder(null);
    setAiState("idle");
    const timer = window.setTimeout(() => {
      setAiState("loading");
      const candidates = candidateProducts.slice(0, 100).map((product) => ({
        id: `product-${product.id}`,
        kind: "product" as const,
        title: product.name.slice(0, 240) || product.category.slice(0, 240) || "Ironwork",
        description: [
          `Category: ${product.category}`,
          `Style: ${product.style}`,
          `Material: ${product.material}`,
          `Finish: ${product.finish}`,
          `Description: ${localizedDescription(product, language) || product.description || ""}`,
        ].join(". ").slice(0, 500),
        meta: [product.category, product.style, product.material, product.finish].filter(Boolean).join(" · ").slice(0, 160),
        terms: [product.name, product.category, product.style, product.material, product.finish, localizedDescription(product, language)]
          .filter(Boolean).join(" ").slice(0, 700),
      }));
      void mutateAsyncRef.current({
        data: { query: trimmedQuery.slice(0, 160), language, candidates },
      }).then((response) => {
        if (requestSequence.current !== sequence) return;
        const permittedIds = new Set(candidateProducts.map((product) => `product-${product.id}`));
        setAiOrder(response.rankedIds.filter((id) => permittedIds.has(id)));
        setAiState("ready");
      }).catch(() => {
        if (requestSequence.current === sequence) {
          setAiOrder(null);
          setAiState("error");
        }
      });
    }, 350);
    return () => {
      window.clearTimeout(timer);
      if (requestSequence.current === sequence) requestSequence.current += 1;
    };
  }, [candidateProducts, language, query]);

  const visibleProducts = useMemo(() => {
    if (!aiOrder?.length) return localProducts;
    const byId = new Map(candidateProducts.map((product) => [`product-${product.id}`, product]));
    const ranked = aiOrder.map((id) => byId.get(id)).filter((product): product is Product => Boolean(product));
    const rankedSet = new Set(ranked.map((product) => product.id));
    return [...ranked, ...localProducts.filter((product) => !rankedSet.has(product.id))];
  }, [aiOrder, candidateProducts, localProducts]);

  const clearFilters = () => {
    setQuery("");
    setActiveCategory("all");
  };
  const featured = visibleProducts[0];
  const supporting = visibleProducts.slice(1);

  return (
    <section
      id="home-showroom"
      className="overflow-hidden border-y border-border bg-background text-foreground"
      aria-labelledby="home-showroom-title"
      data-testid="section-home-showroom"
    >
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8 lg:py-20">
        <div className="grid gap-9 border-b border-border pb-10 lg:grid-cols-2 lg:items-end lg:gap-12 lg:pb-12">
          <div>
            <div className="mb-5 flex items-center gap-3 text-xs font-bold uppercase tracking-widest text-primary">
              <span className="h-px w-8 bg-primary" />
              {words.eyebrow}
            </div>
            <h2 id="home-showroom-title" className="max-w-2xl font-serif text-5xl leading-none tracking-tight sm:text-6xl lg:text-7xl">
              {words.titleLead} <span className="italic text-primary">{words.titleAccent}</span>
            </h2>
          </div>
          <div className="flex flex-col gap-6 lg:items-end">
            <p className="max-w-xl text-base leading-7 text-muted-foreground lg:text-right">{words.intro}</p>
            <div className="flex w-full max-w-xl items-center gap-3 border-b border-border pb-3">
              <Search className="h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
              <label htmlFor="home-showroom-search" className="sr-only">{words.searchLabel}</label>
              <Input
                id="home-showroom-search"
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder={words.searchPlaceholder}
                className="h-10 border-0 bg-transparent px-0 shadow-none focus-visible:ring-0"
                data-testid="input-showroom-search"
              />
              <span className="hidden shrink-0 font-mono text-xs uppercase tracking-widest text-muted-foreground sm:block">
                {words.results} {visibleProducts.length.toString().padStart(2, "0")}
              </span>
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-4 border-b border-border py-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap gap-2" aria-label={words.category}>
            <Button
              type="button"
              size="sm"
              variant={activeCategory === "all" ? "default" : "outline"}
              onClick={() => setActiveCategory("all")}
              data-testid="button-showroom-category-all"
            >
              {words.all}
            </Button>
            {categories.map((category) => (
              <Button
                key={category}
                type="button"
                size="sm"
                variant={activeCategory === category ? "default" : "outline"}
                onClick={() => setActiveCategory(category)}
                data-testid={`button-showroom-category-${category.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`}
              >
                {category}
              </Button>
            ))}
          </div>
          <div className="flex min-h-6 items-center gap-2 text-xs text-muted-foreground" aria-live="polite" data-testid="status-showroom-search">
            {aiState === "loading" ? (
              <>
                <Sparkles className="h-4 w-4 text-primary" aria-hidden="true" />
                {words.aiWorking}
              </>
            ) : aiState === "ready" ? (
              <>
                <Sparkles className="h-4 w-4 text-primary" aria-hidden="true" />
                {words.aiReady}
              </>
            ) : aiState === "error" ? words.aiUnavailable : words.localMatch}
          </div>
        </div>

        {isLoading ? (
          <div className="grid gap-5 pt-7 lg:grid-cols-12" aria-label={words.loading} data-testid="showroom-loading">
            <Skeleton className="aspect-square lg:col-span-7" />
            <div className="grid gap-5 sm:grid-cols-2 lg:col-span-5 lg:grid-cols-1">
              <Skeleton className="aspect-video" />
              <Skeleton className="aspect-video" />
            </div>
          </div>
        ) : featured ? (
          <div className="grid gap-x-7 gap-y-8 pt-7 lg:grid-cols-12">
            <Link
              href={productPath(featured)}
              className="group relative block min-h-96 overflow-hidden bg-secondary text-foreground lg:col-span-7"
              data-testid={`link-showroom-featured-${featured.id}`}
            >
              <ProductImage
                product={featured}
                imageAlts={imageAlts}
                className="absolute inset-0 h-full w-full transition-transform duration-700 group-hover:scale-105"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-foreground/90 via-foreground/15 to-transparent" />
              <div className="absolute left-4 top-4 flex flex-wrap gap-2 sm:left-6 sm:top-6">
                <Badge variant="secondary">
                  {featured.category}
                </Badge>
                {featured.isFeatured && (
                  <Badge variant="default">
                    {language === "es" ? "Pieza destacada" : "Studio selection"}
                  </Badge>
                )}
              </div>
              <div className="absolute inset-x-0 bottom-0 flex flex-col gap-5 p-5 text-background sm:p-8 md:flex-row md:items-end md:justify-between">
                <div className="max-w-2xl">
                  <p className="mb-3 font-mono text-xs uppercase tracking-widest text-primary">
                    {words.collectionNote}
                  </p>
                  <h3 className="font-serif text-4xl leading-none sm:text-5xl">{featured.name}</h3>
                  <p className="mt-3 max-w-xl text-sm leading-6 text-background/80">
                    {localizedDescription(featured, language) || words.descriptionFallback}
                  </p>
                </div>
                <span className="inline-flex shrink-0 items-center gap-2 text-xs font-bold uppercase tracking-widest text-primary">
                  {words.viewPiece} <ArrowUpRight className="h-4 w-4 transition-transform group-hover:-translate-y-1 group-hover:translate-x-1" />
                </span>
              </div>
            </Link>

            <div className="flex flex-col border-y border-border lg:col-span-5 lg:border-y-0">
              <div className="flex items-center justify-between gap-3 border-b border-border py-4">
                <span className="font-mono text-xs uppercase tracking-widest text-muted-foreground">{words.details}</span>
                <span className="font-mono text-xs text-muted-foreground">
                  {visibleProducts.length} {visibleProducts.length === 1 ? words.resultSingular : words.resultPlural}
                </span>
              </div>
              <div className="grid flex-1 content-start grid-cols-2 gap-x-5 gap-y-5 py-5">
                {[
                  [words.style, featured.style],
                  [words.material, featured.material],
                  [words.finish, featured.finish],
                  [words.category, featured.category],
                ].map(([label, value]) => (
                  <div key={label}>
                    <p className="mb-2 font-mono text-xs uppercase tracking-widest text-muted-foreground">{label}</p>
                    <p className="text-sm font-semibold">{value || "—"}</p>
                  </div>
                ))}
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border py-4">
                <Badge variant={featured.isUpcoming ? "outline" : "secondary"} className="whitespace-normal">
                  {productStatus(featured, words)}
                </Badge>
                {typeof featured.price === "number" && featured.price > 0 && !featured.isUpcoming ? (
                  <span className="font-mono text-sm font-bold">{formatPrice(featured.price, language)}</span>
                ) : typeof featured.pricePerFt === "number" && featured.pricePerFt > 0 && !featured.isUpcoming ? (
                  <span className="font-mono text-xs font-bold">{formatPrice(featured.pricePerFt, language)} / ft</span>
                ) : null}
              </div>
              <Link
                href={productPath(featured)}
                className="group mt-2 flex items-center justify-between border-t border-border py-4 text-sm font-semibold transition-colors hover:text-primary"
                data-testid={`link-showroom-featured-details-${featured.id}`}
              >
                {words.viewPiece}
                <ArrowDownRight className="h-4 w-4 transition-transform group-hover:translate-x-1 group-hover:translate-y-1" />
              </Link>
            </div>

            {supporting.length > 0 && (
              <div className="grid gap-x-5 gap-y-8 sm:grid-cols-2 lg:col-span-12 lg:grid-cols-3">
                {supporting.map((product) => (
                  <Link
                    key={product.id}
                    href={productPath(product)}
                    className="group grid grid-cols-2 border-t border-border pt-4 sm:grid-cols-1"
                    data-testid={`link-showroom-product-${product.id}`}
                  >
                    <div className="relative aspect-square overflow-hidden bg-secondary sm:aspect-video">
                      <ProductImage
                        product={product}
                        imageAlts={imageAlts}
                        className="h-full w-full transition-transform duration-700 group-hover:scale-105"
                      />
                      <span className="absolute left-3 top-3">
                        <Badge variant="secondary">{product.category}</Badge>
                      </span>
                    </div>
                    <div className="flex flex-col justify-between gap-4 py-1 pl-4 sm:py-4 sm:pl-0">
                      <div>
                        <h3 className="font-serif text-2xl leading-tight sm:text-3xl">{product.name}</h3>
                        <p className="mt-2 line-clamp-2 text-xs leading-5 text-muted-foreground">
                          {localizedDescription(product, language) || words.descriptionFallback}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-end justify-between gap-2 border-t border-border pt-3">
                        <span className="max-w-full text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                          {productStatus(product, words)}
                        </span>
                        <span className="inline-flex items-center gap-1 text-xs font-bold uppercase tracking-widest text-primary">
                          {words.viewPiece}<ArrowUpRight className="h-3 w-3" />
                        </span>
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>
        ) : (
          <div className="flex flex-col items-start gap-4 py-16" data-testid="empty-showroom-results">
            <span className="font-mono text-xs uppercase tracking-widest text-primary">{words.localMatch}</span>
            <h3 className="font-serif text-4xl">{aiState === "loading" ? words.aiSearchingTitle : words.emptyTitle}</h3>
            <p className="max-w-lg text-sm leading-6 text-muted-foreground">{aiState === "loading" ? words.aiSearchingBody : words.emptyBody}</p>
            <Button type="button" variant="outline" onClick={clearFilters} data-testid="button-showroom-clear-filters">
              {words.clear}
            </Button>
          </div>
        )}
      </div>
    </section>
  );
}

export default HomeShowroom;
