import { useMemo, useState } from "react";
import { Link } from "wouter";
import { useGetShowroom, useListProducts } from "@workspace/api-client-react";
import { Alert, AlertDescription, AlertTitle } from "@workspace/iron-transformation-design-system/components/ui/alert";
import { Badge } from "@workspace/iron-transformation-design-system/components/ui/badge";
import { Button } from "@workspace/iron-transformation-design-system/components/ui/button";
import { Skeleton } from "@workspace/iron-transformation-design-system/components/ui/skeleton";
import { ArrowRight, RefreshCw, ScanSearch } from "lucide-react";

import { useSEO } from "@/hooks/useSEO";
import { productPath } from "@/lib/seoPaths";

type ShowroomHotspot = {
  id: string;
  label: string;
  category: string;
  productIds: number[];
  x: number;
  y: number;
  visible: boolean;
};

type ShowroomScene = {
  id: string;
  title: string;
  imageUrl: string;
  hotspots: ShowroomHotspot[];
};

type ShowroomData = {
  title: string;
  description: string;
  scenes: ShowroomScene[];
};

function normalizeCategory(value: string) {
  return value.trim().toLowerCase().replace(/[^a-z0-9]+/g, " ");
}

export default function VirtualShowroom() {
  useSEO({
    title: "Virtual Showroom",
    description: "Explore Iron Transformation's real gates, railings, doors, and custom ironwork in an interactive virtual showroom.",
    canonical: "https://irontransformation.com/virtual-showroom",
  });

  const showroomQuery = useGetShowroom();
  const catalogQuery = useListProducts({ channel: "catalog" });
  const shopQuery = useListProducts({ channel: "shop" });
  const [activeSceneId, setActiveSceneId] = useState("");
  const [activeHotspotId, setActiveHotspotId] = useState("");

  const showroom = showroomQuery.data as unknown as ShowroomData | undefined;
  const scenes = showroom?.scenes ?? [];
  const activeScene = scenes.find((scene) => scene.id === activeSceneId) ?? scenes[0];
  const visibleHotspots = activeScene?.hotspots?.filter((hotspot) => hotspot.visible) ?? [];
  const activeHotspot = visibleHotspots.find((hotspot) => hotspot.id === activeHotspotId) ?? visibleHotspots[0];

  const products = useMemo(() => {
    const allProducts = [...(catalogQuery.data ?? []), ...(shopQuery.data ?? [])];
    const uniqueProducts = Array.from(new Map(allProducts.map((product) => [product.id, product])).values());
    if (!activeHotspot) return [];

    if (activeHotspot.productIds.length > 0) {
      const ids = new Set(activeHotspot.productIds);
      return uniqueProducts.filter((product) => ids.has(product.id));
    }

    const selectedCategory = normalizeCategory(activeHotspot.category);
    return uniqueProducts.filter((product) => {
      const productCategory = normalizeCategory(product.category);
      return productCategory === selectedCategory
        || productCategory.includes(selectedCategory)
        || selectedCategory.includes(productCategory);
    });
  }, [activeHotspot, catalogQuery.data, shopQuery.data]);

  if (showroomQuery.isLoading) {
    return (
      <main className="min-h-screen bg-background pb-20 pt-28">
        <div className="container mx-auto space-y-8 px-6 md:px-12">
          <div className="space-y-4">
            <Skeleton className="h-4 w-40" />
            <Skeleton className="h-12 w-2/3" />
            <Skeleton className="h-6 w-full max-w-2xl" />
          </div>
          <div className="grid gap-8 lg:grid-cols-[minmax(0,1.7fr)_minmax(18rem,0.8fr)]">
            <Skeleton className="aspect-video w-full" />
            <Skeleton className="min-h-80 w-full" />
          </div>
        </div>
      </main>
    );
  }

  if (showroomQuery.isError) {
    return (
      <main className="min-h-screen bg-background px-6 pb-20 pt-32 md:px-12">
        <div className="container mx-auto max-w-3xl">
          <Alert variant="destructive">
            <AlertTitle>Showroom unavailable</AlertTitle>
            <AlertDescription className="mt-2 flex flex-col items-start gap-4">
              <span>We could not load the published showroom. Please try again.</span>
              <Button variant="outline" onClick={() => void showroomQuery.refetch()}>
                <RefreshCw aria-hidden="true" />
                Retry
              </Button>
            </AlertDescription>
          </Alert>
        </div>
      </main>
    );
  }

  if (!showroom || scenes.length === 0) {
    return (
      <main className="min-h-screen bg-background px-6 pb-20 pt-32 md:px-12">
        <div className="container mx-auto max-w-3xl border border-border bg-card p-8 text-center md:p-12">
          <ScanSearch className="mx-auto h-8 w-8 text-primary" aria-hidden="true" />
          <p className="mt-5 text-xs font-bold uppercase tracking-widest text-primary">Virtual showroom</p>
          <h1 className="mt-3 font-display text-3xl font-bold tracking-tight">A closer look is coming soon</h1>
          <p className="mx-auto mt-3 max-w-xl text-sm leading-6 text-muted-foreground">
            Our interactive collection is being prepared. Explore the current catalog in the meantime.
          </p>
          <Button asChild className="mt-6">
            <Link href="/catalog">Explore the catalog <ArrowRight aria-hidden="true" /></Link>
          </Button>
        </div>
      </main>
    );
  }

  const productsLoading = catalogQuery.isLoading || shopQuery.isLoading;
  const productsError = catalogQuery.isError || shopQuery.isError;

  return (
    <main className="min-h-screen bg-background pb-20 pt-28">
      <div className="container mx-auto px-6 md:px-12">
        <header className="mb-10 max-w-3xl md:mb-12">
          <p className="mb-4 text-xs font-bold uppercase tracking-widest text-primary">Explore the collection</p>
          <h1 className="font-display text-4xl font-bold uppercase tracking-tight sm:text-5xl md:text-6xl">
            {showroom.title}
          </h1>
          {showroom.description && (
            <p className="mt-5 max-w-2xl text-base leading-7 text-muted-foreground md:text-lg">
              {showroom.description}
            </p>
          )}
        </header>

        {scenes.length > 1 && (
          <nav aria-label="Showroom scenes" className="mb-6 flex flex-wrap gap-2">
            {scenes.map((scene, index) => {
              const isActive = scene.id === activeScene.id;
              return (
                <Button
                  key={scene.id}
                  type="button"
                  variant={isActive ? "default" : "outline"}
                  aria-pressed={isActive}
                  onClick={() => {
                    setActiveSceneId(scene.id);
                    setActiveHotspotId("");
                  }}
                >
                  <span className="font-mono text-xs">{String(index + 1).padStart(2, "0")}</span>
                  {scene.title}
                </Button>
              );
            })}
          </nav>
        )}

        <section className="grid gap-6 lg:grid-cols-[minmax(0,1.75fr)_minmax(19rem,0.8fr)] lg:gap-8">
          <div className="min-w-0">
            <div className="relative aspect-video overflow-hidden border border-border bg-card">
              <img
                key={activeScene.id}
                src={activeScene.imageUrl}
                alt={`${activeScene.title} showroom scene`}
                className="absolute inset-0 h-full w-full object-cover"
                loading="eager"
              />
              {visibleHotspots.map((hotspot, index) => {
                const isActive = hotspot.id === activeHotspot?.id;
                const x = Math.max(0, Math.min(100, hotspot.x));
                const y = Math.max(0, Math.min(100, hotspot.y));
                return (
                  <Button
                    key={hotspot.id}
                    type="button"
                    variant={isActive ? "default" : "outline"}
                    size="icon"
                    aria-label={`Explore ${hotspot.label}`}
                    aria-pressed={isActive}
                    title={hotspot.label}
                    onClick={() => setActiveHotspotId(hotspot.id)}
                    className="absolute z-10 h-11 w-11 -translate-x-1/2 -translate-y-1/2 border-2 border-background shadow-md"
                    style={{ position: "absolute", left: `${x}%`, top: `${y}%` }}
                  >
                    <span className="font-mono text-xs">{String(index + 1).padStart(2, "0")}</span>
                  </Button>
                );
              })}
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-widest text-primary">Current scene</p>
                <h2 className="mt-1 font-display text-2xl font-bold tracking-tight">{activeScene.title}</h2>
              </div>
              <p className="text-xs font-mono uppercase tracking-widest text-muted-foreground">
                {visibleHotspots.length} {visibleHotspots.length === 1 ? "point" : "points"} to explore
              </p>
            </div>

            {visibleHotspots.length > 0 ? (
              <div className="mt-4 flex flex-wrap gap-2" aria-label="Scene products">
                {visibleHotspots.map((hotspot, index) => (
                  <Button
                    key={hotspot.id}
                    type="button"
                    variant={hotspot.id === activeHotspot?.id ? "secondary" : "ghost"}
                    aria-pressed={hotspot.id === activeHotspot?.id}
                    onClick={() => setActiveHotspotId(hotspot.id)}
                    className="justify-start whitespace-normal text-left"
                  >
                    <span className="font-mono text-xs text-primary">{String(index + 1).padStart(2, "0")}</span>
                    {hotspot.label}
                  </Button>
                ))}
              </div>
            ) : (
              <p className="mt-4 border border-border bg-card p-4 text-sm text-muted-foreground">
                This scene has no interactive products yet. Choose another scene to continue exploring.
              </p>
            )}
          </div>

          <aside className="min-w-0 border border-border bg-card p-5 md:p-6">
            {activeHotspot ? (
              <>
                <div className="flex items-start justify-between gap-4 border-b border-border pb-5">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-widest text-primary">Featured in this scene</p>
                    <h2 className="mt-2 font-display text-2xl font-bold tracking-tight">{activeHotspot.label}</h2>
                  </div>
                  <Badge variant="outline">{activeHotspot.category}</Badge>
                </div>

                {productsError ? (
                  <Alert variant="destructive" className="mt-5">
                    <AlertTitle>Products could not be loaded</AlertTitle>
                    <AlertDescription className="mt-2 flex flex-col items-start gap-3">
                      <span>Please retry to view the products connected to this scene.</span>
                      <Button
                        variant="outline"
                        onClick={() => {
                          void catalogQuery.refetch();
                          void shopQuery.refetch();
                        }}
                      >
                        <RefreshCw aria-hidden="true" />
                        Retry products
                      </Button>
                    </AlertDescription>
                  </Alert>
                ) : productsLoading ? (
                  <div className="mt-5 space-y-3" aria-label="Loading products">
                    <Skeleton className="h-24 w-full" />
                    <Skeleton className="h-24 w-full" />
                    <Skeleton className="h-24 w-full" />
                  </div>
                ) : products.length > 0 ? (
                  <div className="mt-5 space-y-3">
                    {products.map((product) => (
                      <Link
                        key={product.id}
                        href={productPath(product)}
                        className="group flex min-h-24 gap-4 border border-border bg-background p-3 transition-colors hover:border-primary"
                      >
                        <div className="h-20 w-20 shrink-0 overflow-hidden bg-secondary">
                          {product.imageUrls?.[0] ? (
                            <img
                              src={product.imageUrls[0]}
                              alt={product.name}
                              className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                              loading="lazy"
                            />
                          ) : (
                            <div className="flex h-full items-center justify-center font-display text-xl font-bold text-muted-foreground">
                              IT
                            </div>
                          )}
                        </div>
                        <div className="flex min-w-0 flex-1 flex-col justify-center">
                          <p className="text-xs font-bold uppercase tracking-widest text-muted-foreground">
                            {product.category}
                          </p>
                          <h3 className="mt-1 font-semibold leading-snug">{product.name}</h3>
                          <span className="mt-2 inline-flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-primary">
                            View details <ArrowRight aria-hidden="true" className="h-3.5 w-3.5" />
                          </span>
                        </div>
                      </Link>
                    ))}
                  </div>
                ) : (
                  <div className="mt-5 border border-border bg-background p-5">
                    <p className="text-sm leading-6 text-muted-foreground">
                      No catalog pieces are currently linked to this point. Browse the full collection to discover more.
                    </p>
                    <Button asChild variant="outline" className="mt-4">
                      <Link href="/catalog">Browse catalog <ArrowRight aria-hidden="true" /></Link>
                    </Button>
                  </div>
                )}
              </>
            ) : (
              <div className="flex min-h-64 flex-col justify-center">
                <ScanSearch className="h-8 w-8 text-primary" aria-hidden="true" />
                <p className="mt-5 text-xs font-bold uppercase tracking-widest text-primary">Explore this view</p>
                <h2 className="mt-2 font-display text-2xl font-bold tracking-tight">Select a point in the scene</h2>
                <p className="mt-3 text-sm leading-6 text-muted-foreground">
                  Choose one of the numbered points to see the existing catalog pieces featured here.
                </p>
              </div>
            )}
          </aside>
        </section>

        <div className="mt-10 flex flex-col gap-4 border border-border bg-secondary p-5 sm:flex-row sm:items-center sm:justify-between md:p-6">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-primary">Keep exploring</p>
            <p className="mt-1 text-sm text-muted-foreground">Browse every existing piece or request a custom project quote.</p>
          </div>
          <div className="flex flex-col gap-3 sm:flex-row">
            <Button asChild variant="outline">
              <Link href="/catalog">Full catalog <ArrowRight aria-hidden="true" /></Link>
            </Button>
            <Button asChild>
              <Link href="/quote">Request a quote <ArrowRight aria-hidden="true" /></Link>
            </Button>
          </div>
        </div>
      </div>
    </main>
  );
}
