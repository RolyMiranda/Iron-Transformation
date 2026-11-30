import { useMemo, useState } from "react";
import { Link } from "wouter";
import { useTranslation } from "react-i18next";
import { ArrowRight, ArrowUpRight, RefreshCw, Search } from "lucide-react";
import { getGetShowroomQueryKey, getListShowroomProductsQueryKey, useGetShowroom, useListShowroomProducts } from "@workspace/api-client-react";
import { Button } from "@workspace/iron-transformation-design-system/components/ui/button";
import { Input } from "@workspace/iron-transformation-design-system/components/ui/input";
import { Skeleton } from "@workspace/iron-transformation-design-system/components/ui/skeleton";
import { Alert, AlertTitle, AlertDescription } from "@workspace/iron-transformation-design-system/components/ui/alert";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@workspace/iron-transformation-design-system/components/ui/dialog";
import { showroomProductPath, type ShowroomData, type ShowroomProduct } from "@/pages/showroom/model";
import { serviceDesignCatalog, searchServiceDesigns, type ServiceDesignCategory } from "@/lib/serviceDesignCatalog";

const TITLES: Record<ServiceDesignCategory, { en: string; es: string; anchor: string }> = {
  gates: { en: "Gate designs", es: "Diseños de portones", anchor: "gate-catalog" },
  fencing: { en: "Fence designs", es: "Diseños de cercas", anchor: "fence-catalog" },
  railings: { en: "Railing designs", es: "Diseños de barandales", anchor: "stair-railing-catalog" },
  stairs: { en: "Stair railing designs", es: "Diseños para escaleras", anchor: "stair-railing-catalog" },
  "iron-doors": { en: "Entrance door designs", es: "Diseños de puertas de entrada", anchor: "door-catalog" },
};

export default function ServiceDesignCatalog({ service }: { service: ServiceDesignCategory }) {
  const { i18n } = useTranslation();
  const es = i18n.language?.startsWith("es") ?? false;
  const catalog = useListShowroomProducts({ query: {
    queryKey: getListShowroomProductsQueryKey(), staleTime: 30_000, refetchInterval: 60_000, refetchOnWindowFocus: true,
  } });
  const showroom = useGetShowroom({ query: {
    queryKey: getGetShowroomQueryKey(), staleTime: 30_000, refetchInterval: 60_000, refetchOnWindowFocus: true, retry: false,
  } });
  const [search, setSearch] = useState("");
  const [style, setStyle] = useState("");
  const [selected, setSelected] = useState<ShowroomProduct | null>(null);
  const products = useMemo(() => serviceDesignCatalog(
    catalog.data ?? [], showroom.data as ShowroomData | undefined, service, es,
  ), [catalog.data, showroom.data, service, es]);
  const visible = useMemo(() => searchServiceDesigns(products, search, style), [products, search, style]);
  const styles = [...new Set(products.map((item) => item.style?.trim()).filter((item): item is string => Boolean(item)))];
  const title = TITLES[service];
  const loading = catalog.isLoading || showroom.isLoading;
  const quoteHref = (product: ShowroomProduct) => {
    const params = new URLSearchParams({
      service, project: product.name, reference: showroomProductPath(product),
      page_source: `${service}-design-catalog`,
    });
    if (product.imageUrls?.[0]) params.set("reference_image", product.imageUrls[0]);
    return `/quote?${params.toString()}`;
  };

  return (
    <section id={title.anchor} className="scroll-mt-28 border-y border-border bg-secondary/30 px-5 py-12 text-foreground sm:px-8 lg:px-12 lg:py-16" data-testid={`section-service-designs-${service}`}>
      <div className="mx-auto max-w-7xl">
        <div className="flex flex-col justify-between gap-5 border-b border-border pb-6 md:flex-row md:items-end">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-widest text-primary">{es ? "Catálogo completo de diseños activos" : "Complete active design catalog"}</p>
            <h2 className="mt-3 font-display text-4xl leading-tight sm:text-5xl">{es ? title.es : title.en}</h2>
            <p className="mt-3 max-w-xl text-sm leading-6 text-muted-foreground">{es
              ? "Explora los diseños disponibles. Podemos adaptar medidas, materiales y acabados a tu proyecto."
              : "Explore the available designs. Dimensions, materials and finishes can be adapted to your project."}</p>
          </div>
          <Link href="/virtual-showroom" className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold hover:text-primary" data-testid={`link-${service}-virtual-showroom`}>
            {es ? "Explorar como alternativa: showroom virtual" : "Explore the virtual showroom instead"} <ArrowUpRight className="h-4 w-4" />
          </Link>
        </div>
        <div className="my-6 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative w-full lg:max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-muted-foreground" aria-hidden="true" />
            <Input type="search" value={search} onChange={(event) => setSearch(event.target.value)} className="min-h-11 bg-background pl-10 text-base" placeholder={es ? "Buscar por diseño o material..." : "Search design or material..."} aria-label={es ? "Buscar diseños" : "Search designs"} data-testid={`input-design-search-${service}`} />
          </div>
          <div className="flex flex-wrap items-center gap-2" role="group" aria-label={es ? "Filtrar por estilo" : "Filter by style"}>
            <Button variant={style ? "outline" : "default"} size="sm" className="min-h-11" aria-pressed={!style} onClick={() => setStyle("")} data-testid={`button-design-all-${service}`}>{es ? "Todos" : "All"}</Button>
            {styles.map((item) => <Button key={item} size="sm" className="min-h-11" variant={style === item ? "default" : "outline"} aria-pressed={style === item} onClick={() => setStyle(item)} data-testid={`button-design-style-${service}-${item}`}>{item}</Button>)}
          </div>
        </div>
        <p className="mb-5 font-mono text-xs text-muted-foreground" aria-live="polite" data-testid={`text-design-count-${service}`}>
          {loading ? (es ? "Cargando diseños..." : "Loading designs...") : `${visible.length} / ${products.length} ${es ? "diseños · los más recientes primero" : "designs · newest first"}`}
        </p>
        {catalog.isError ? (
          <Alert variant="destructive"><AlertTitle>{es ? "No se pudieron cargar los diseños" : "Designs could not be loaded"}</AlertTitle><AlertDescription className="mt-3"><Button variant="outline" onClick={() => void catalog.refetch()} data-testid={`button-retry-designs-${service}`}><RefreshCw className="h-4 w-4" /> {es ? "Reintentar" : "Retry"}</Button></AlertDescription></Alert>
        ) : loading ? (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{[0, 1, 2].map((item) => <Skeleton key={item} className="aspect-[4/3] w-full" />)}</div>
        ) : visible.length ? (
          <div className="grid items-stretch gap-5 sm:grid-cols-2 lg:grid-cols-3" data-testid={`grid-service-designs-${service}`}>
            {visible.map((product) => (
              <article key={product.id} className="group flex min-w-0 flex-col border border-border bg-background" data-testid={`card-service-design-${service}-${product.id}`}>
                <button type="button" onClick={() => setSelected(product)} className="relative flex aspect-[4/3] w-full items-center justify-center overflow-hidden border-b border-border bg-background p-3" aria-label={es ? `Ver ${product.name}` : `View ${product.name}`} data-testid={`button-design-preview-${service}-${product.id}`}>
                  {product.imageUrls?.[0] ? <img src={product.imageUrls[0]} alt={product.imageAltEn || product.name} width={800} height={600} loading="lazy" decoding="async" className="h-full w-full object-contain transition-transform duration-300 motion-safe:group-hover:scale-105" /> : <span className="text-sm text-muted-foreground">{es ? "Imagen no disponible" : "Image unavailable"}</span>}
                </button>
                <div className="flex flex-1 flex-col p-5">
                  <p className="text-xs font-medium text-muted-foreground">{[product.style, product.material].filter(Boolean).join(" · ")}</p>
                  <h3 className="mt-2 font-sans text-base font-semibold leading-6"><button type="button" onClick={() => setSelected(product)} className="text-left hover:text-primary" data-testid={`button-design-title-${service}-${product.id}`}>{product.name}</button></h3>
                  <p className="mt-3 line-clamp-3 text-sm leading-6 text-muted-foreground">{product.description}</p>
                  <div className="mt-auto flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
                    <Button type="button" variant="ghost" size="sm" className="px-0 text-sm" onClick={() => setSelected(product)} data-testid={`button-design-details-${service}-${product.id}`}>{es ? "Ver diseño" : "View design"} <ArrowUpRight className="h-4 w-4" /></Button>
                    <Link href={quoteHref(product)} className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-primary" data-testid={`link-quote-design-${service}-${product.id}`}>{es ? "Cotizar" : "Get a quote"} <ArrowRight className="h-4 w-4" /></Link>
                  </div>
                </div>
              </article>
            ))}
          </div>
        ) : <div className="border border-dashed border-border px-5 py-12 text-center" data-testid={`empty-designs-${service}`}><p className="text-sm text-muted-foreground">{products.length ? (es ? "Ningún diseño coincide con estos filtros." : "No designs match these filters.") : (es ? "No hay diseños activos en esta colección." : "There are no active designs in this collection.")}</p>{products.length > 0 && <Button variant="outline" className="mt-4" onClick={() => { setSearch(""); setStyle(""); }} data-testid={`button-clear-design-filters-${service}`}>{es ? "Quitar filtros" : "Clear filters"}</Button>}</div>}
      </div>
      <Dialog open={Boolean(selected)} onOpenChange={(open) => !open && setSelected(null)}>
        <DialogContent className="max-h-[90dvh] max-w-4xl overflow-y-auto bg-background p-5 sm:p-8">
          <DialogTitle className="pr-8 font-sans text-xl leading-7">{selected?.name}</DialogTitle>
          <DialogDescription className="text-sm leading-6">{selected?.description}</DialogDescription>
          {selected && <>
            <div className="grid gap-4 sm:grid-cols-2">{selected.imageUrls?.map((image, index) => <img key={`${image}-${index}`} src={image} alt={selected.imageAltEn || selected.name} className={`w-full border border-border bg-background object-contain p-2 ${index === 0 ? "max-h-[55dvh] sm:col-span-2" : "aspect-[4/3]"}`} loading={index ? "lazy" : "eager"} />)}</div>
            <div className="flex flex-col gap-3 border-t border-border pt-5 sm:flex-row">
              <Button asChild className="min-h-12"><Link href={quoteHref(selected)} data-testid={`link-quote-selected-${service}`}>{es ? "Cotizar este diseño" : "Get a quote for this design"} <ArrowRight className="h-4 w-4" /></Link></Button>
              <Button asChild variant="outline" className="min-h-12"><Link href={showroomProductPath(selected)} data-testid={`link-selected-design-details-${service}`}>{es ? "Ver ficha completa" : "View full details"} <ArrowUpRight className="h-4 w-4" /></Link></Button>
            </div>
          </>}
        </DialogContent>
      </Dialog>
    </section>
  );
}
