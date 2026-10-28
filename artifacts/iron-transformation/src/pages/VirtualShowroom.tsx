import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { Link } from "wouter";
import { useGetShowroom, useListShowroomProducts, type Product } from "@workspace/api-client-react";
import { Alert, AlertDescription, AlertTitle } from "@workspace/iron-transformation-design-system/components/ui/alert";
import { Button } from "@workspace/iron-transformation-design-system/components/ui/button";
import { Input } from "@workspace/iron-transformation-design-system/components/ui/input";
import { Skeleton } from "@workspace/iron-transformation-design-system/components/ui/skeleton";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@workspace/iron-transformation-design-system/components/ui/dialog";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@workspace/iron-transformation-design-system/components/ui/sheet";
import { ArrowDown, ChevronLeft, CircleHelp, DoorOpen, Fence, Lamp, RefreshCw, Search, TrendingUp } from "lucide-react";

import { useSEO } from "@/hooks/useSEO";
import PublicLayout from "@/components/layout/PublicLayout";
import { SceneViewer } from "./showroom/SceneViewer";
import { ProductDialog } from "./showroom/ProductDialog";
import { QuotePanel } from "./showroom/QuotePanel";
import { loadSelection, productMatchesHotspot, saveSelection, type SelectionItem, type ShowroomData } from "./showroom/model";

const isPreview = typeof window !== "undefined" && new URLSearchParams(window.location.search).get("preview") === "1";
const showroomCategories = [
  { label: "Railings", icon: TrendingUp },
  { label: "Doors", icon: DoorOpen },
  { label: "Gates", icon: Fence },
  { label: "Lighting", icon: Lamp },
  { label: "Fencing", icon: Fence },
] as const;

function normalized(value: string) {
  return value.trim().toLowerCase().replace(/[^a-z0-9]+/g, " ");
}

function smoothStep(start: number, end: number, value: number) {
  const t = Math.max(0, Math.min(1, (value - start) / (end - start)));
  return t * t * (3 - 2 * t);
}

function usePreviewDraft() {
  const [state, setState] = useState<{ data?: ShowroomData; error?: string; loading: boolean }>({ loading: isPreview });
  useEffect(() => {
    if (!isPreview) return;
    fetch("/api/admin/showroom", { credentials: "include" })
      .then(async (r) => {
        if (!r.ok) throw new Error(r.status === 401 ? "Sign in to the admin panel to preview the draft." : "Draft could not be loaded.");
        return r.json() as Promise<{ draft: ShowroomData }>;
      })
      .then((j) => setState({ data: j.draft, loading: false }))
      .catch((e: Error) => setState({ error: e.message, loading: false }));
  }, []);
  return state;
}

export default function VirtualShowroom() {
  useSEO({
    title: "Virtual Showroom",
    description: "Explore Iron Transformation's real gates, railings, doors, and custom ironwork in an interactive virtual showroom.",
    canonical: "https://irontransformation.com/virtual-showroom",
  });
  const reducedMotion = useReducedMotion();
  const showroomQuery = useGetShowroom();
  const preview = usePreviewDraft();
  const catalogQuery = useListShowroomProducts();

  const [sceneId, setSceneId] = useState("");
  const [hotspotId, setHotspotId] = useState("");
  const [cameraFocusId, setCameraFocusId] = useState("");
  const [search, setSearch] = useState("");
  const [detail, setDetail] = useState<Product | null>(null);
  const [helpOpen, setHelpOpen] = useState(false);
  const [quoteCategory, setQuoteCategory] = useState("Gates");
  const [activeCategoryLabel, setActiveCategoryLabel] = useState("Gates");
  const [quoteMobileExpanded, setQuoteMobileExpanded] = useState(true);
  const [selection, setSelection] = useState<SelectionItem[]>(() => loadSelection());
  const journeyRef = useRef<HTMLDivElement>(null);
  const scrollFrame = useRef<number | null>(null);
  const [journeyHeight, setJourneyHeight] = useState(0);
  const [journeyWidth, setJourneyWidth] = useState(0);
  const [journeyProgress, setJourneyProgress] = useState(0);

  const showroom = (isPreview ? preview.data : (showroomQuery.data as unknown as ShowroomData | undefined));
  const scenes = showroom?.scenes ?? [];
  const scene = scenes.find((s) => s.id === sceneId) ?? scenes[0];
  const scenePosition = journeyProgress * Math.max(0, scenes.length - 1);
  const layerBaseIndex = scenes.length > 1 ? Math.min(scenes.length - 2, Math.floor(scenePosition)) : 0;
  const layerProgress = scenes.length > 1 ? Math.max(0, Math.min(1, scenePosition - layerBaseIndex)) : 0;
  const activeSceneIndex = scenes.length > 1
    ? Math.min(scenes.length - 1, layerBaseIndex + (layerProgress > 0.42 ? 1 : 0))
    : 0;
  const sceneLayers = scenes.length > 1
    ? [
        {
          scene: scenes[layerBaseIndex],
          index: layerBaseIndex,
          opacity: reducedMotion ? (layerProgress > 0.42 ? 0 : 1) : 1 - smoothStep(0.20, 0.62, layerProgress),
          scale: reducedMotion ? 1 : 1 + smoothStep(0, 0.52, layerProgress) * 0.15,
          transformOrigin: "65% 51%",
        },
        {
          scene: scenes[layerBaseIndex + 1],
          index: layerBaseIndex + 1,
          opacity: reducedMotion ? (layerProgress > 0.42 ? 1 : 0) : smoothStep(0.22, 0.57, layerProgress),
          scale: reducedMotion ? 1 : 1.065 - smoothStep(0.25, 0.63, layerProgress) * 0.065,
          transformOrigin: "50% 50%",
        },
      ]
    : scenes.map((item, index) => ({ scene: item, index, opacity: 1, scale: 1, transformOrigin: "50% 50%" }));
  const hotspots = scene?.hotspots.filter((h) => h.visible) ?? [];
  const categoryDestinations = showroomCategories.map((category) => {
    const key = normalized(category.label);
    const match = hotspots.find((item) => {
      const values = [normalized(item.label), normalized(item.category)];
      return values.some((value) => value === key || value.includes(key) || key.includes(value));
    });
    return {
      ...category,
      id: match?.id ?? `showroom-category-${key.replace(/\s+/g, "-")}`,
      category: match?.category ?? category.label,
      productIds: match?.productIds ?? [],
      x: match?.x ?? 0,
      y: match?.y ?? 0,
      visible: true,
    };
  });
  const activeHotspot = hotspots.find((item) => item.id === hotspotId) ?? categoryDestinations.find((item) => item.id === hotspotId);
  const activeCategory = categoryDestinations.find((item) => item.id === hotspotId)?.label ?? activeHotspot?.label ?? activeCategoryLabel;
  const activeScene = scenes[activeSceneIndex] ?? scene;

  useEffect(() => {
    const viewport = journeyRef.current;
    if (!viewport) return;
    const measure = () => {
      setJourneyHeight(viewport.clientHeight);
      setJourneyWidth(viewport.clientWidth);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(viewport);
    return () => observer.disconnect();
  }, [scenes.length]);

  useEffect(() => {
    const viewport = journeyRef.current;
    if (!viewport) return;
    const syncProgress = () => {
      if (scrollFrame.current !== null) return;
      scrollFrame.current = requestAnimationFrame(() => {
        scrollFrame.current = null;
        const range = Math.max(1, viewport.scrollHeight - viewport.clientHeight);
        const progress = Math.max(0, Math.min(1, viewport.scrollTop / range));
        setJourneyProgress(progress);
        const position = progress * Math.max(0, scenes.length - 1);
        const baseIndex = scenes.length > 1 ? Math.min(scenes.length - 2, Math.floor(position)) : 0;
        const localProgress = scenes.length > 1 ? Math.max(0, Math.min(1, position - baseIndex)) : 0;
        const nextIndex = scenes.length > 1
          ? Math.min(scenes.length - 1, baseIndex + (localProgress > 0.42 ? 1 : 0))
          : 0;
        const nextId = scenes[nextIndex]?.id;
        if (nextId) setSceneId((current) => current === nextId ? current : nextId);
      });
    };
    viewport.addEventListener("scroll", syncProgress, { passive: true });
    syncProgress();
    return () => {
      viewport.removeEventListener("scroll", syncProgress);
      if (scrollFrame.current !== null) cancelAnimationFrame(scrollFrame.current);
      scrollFrame.current = null;
    };
  }, [scenes.map((item) => item.id).join("|"), journeyHeight]);

  useEffect(() => {
    setHotspotId("");
    setCameraFocusId("");
    setActiveCategoryLabel("Gates");
    setQuoteCategory("Gates");
  }, [scene?.id]);

  const allProducts = useMemo(() => {
    const list = (catalogQuery.data ?? []).filter((p) => p.isActive !== false);
    return new Map(list.map((p) => [p.id, p]));
  }, [catalogQuery.data]);
  const productsReady = !catalogQuery.isLoading;
  const productsFailed = catalogQuery.isError;

  // revalidate stored product IDs against current active products
  useEffect(() => {
    if (!productsReady || catalogQuery.isError) return;
    setSelection((cur) => {
      const next = cur.filter((i) => allProducts.has(i.productId));
      return next.length === cur.length ? cur : next;
    });
  }, [productsReady, productsFailed, allProducts]);
  useEffect(() => { saveSelection(selection); }, [selection]);

  const validSelection = useMemo(() => selection.filter((i) => allProducts.has(i.productId)), [selection, allProducts]);
  const categoryProducts = useMemo(() => {
    if (!activeHotspot) return [];
    return Array.from(allProducts.values()).filter((p) => productMatchesHotspot(p, activeHotspot));
  }, [activeHotspot, allProducts]);
  const drawerProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return categoryProducts.filter((p) => !q || p.name.toLowerCase().includes(q));
  }, [categoryProducts, search]);

  const quoteItem = useCallback((item: SelectionItem) => {
    setSelection([item]);
    const product = allProducts.get(item.productId);
    setQuoteCategory(product?.category ?? "");
    setQuoteMobileExpanded(true);
    setDetail(null);
    setHotspotId("");
  }, [allProducts]);
  const openHotspot = (id: string) => {
    setCameraFocusId("");
    setHotspotId(id);
    setSearch("");
    const category = categoryDestinations.find((item) => item.id === id);
    if (category) {
      setActiveCategoryLabel(category.label);
      setQuoteCategory(category.label);
    } else {
      const point = hotspots.find((item) => item.id === id);
      if (point) setActiveCategoryLabel(point.label);
    }
  };
  const openCategory = (id: string) => {
    setCameraFocusId(id);
    setHotspotId(id);
    setSearch("");
    const category = categoryDestinations.find((item) => item.id === id);
    if (category) {
      setActiveCategoryLabel(category.label);
      setQuoteCategory(category.label);
    }
  };
  const navigateToScene = useCallback((id: string) => {
    const index = scenes.findIndex((item) => item.id === id);
    if (index < 0) return;
    setHotspotId("");
    setCameraFocusId("");
    const viewport = journeyRef.current;
    const maxScroll = viewport ? viewport.scrollHeight - viewport.clientHeight : 0;
    const targetProgress = index === 0 ? 0 : (index / (scenes.length - 1)) * 0.74;
    if (viewport && maxScroll > 0) {
      viewport.scrollTo({
        top: targetProgress * maxScroll,
        behavior: reducedMotion ? "auto" : "smooth",
      });
    } else {
      setJourneyProgress(targetProgress);
      setSceneId(id);
    }
  }, [scenes, reducedMotion]);

  const shell = (children: React.ReactNode) => (
    <PublicLayout immersive><div className="flex flex-1 items-center justify-center p-4">{children}</div></PublicLayout>
  );

  if (isPreview ? preview.loading : showroomQuery.isLoading) {
    return shell(<Skeleton className="h-64 w-full max-w-3xl" />);
  }
  if (isPreview ? !!preview.error : showroomQuery.isError) {
    return shell(
      <Alert variant="destructive" className="max-w-xl">
        <AlertTitle>Showroom unavailable</AlertTitle>
        <AlertDescription className="mt-2 flex flex-col items-start gap-3">
          <span>{isPreview ? preview.error : "We could not load the showroom. Please try again."}</span>
          {!isPreview && <Button variant="outline" onClick={() => void showroomQuery.refetch()}><RefreshCw aria-hidden="true" /> Retry</Button>}
        </AlertDescription>
      </Alert>,
    );
  }
  if (!scene) {
    return shell(
      <div className="max-w-md border border-border bg-card p-8 text-center">
        <h1 className="font-display text-2xl">The showroom is coming soon</h1>
        <p className="mt-2 text-sm text-muted-foreground">Explore the current catalog in the meantime.</p>
        <Button asChild className="mt-4"><Link href="/catalog">Explore the catalog</Link></Button>
      </div>,
    );
  }

  const editing = detail ? selection.find((i) => i.productId === detail.id) : undefined;

  return (
    <PublicLayout immersive>
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden bg-background">
      <div ref={journeyRef} tabIndex={0} aria-label="Showroom scenes. Scroll, swipe, or use the arrow keys to explore." className="relative min-h-0 flex-1 overflow-x-hidden overflow-y-auto overscroll-contain">
        <div
          className="relative w-full"
          style={{
            height: journeyHeight > 0
              ? journeyHeight * (scenes.length < 2 ? 1 : journeyWidth < 768 ? 2.6 : 3.2)
              : "320dvh",
          }}
        >
          <div
            className="sticky top-0 w-full overflow-hidden"
            style={{ height: journeyHeight > 0 ? journeyHeight : "100%" }}
          >
            {sceneLayers.map(({ scene: layerScene, index, opacity, scale, transformOrigin }) => {
              const isInteractive = index === activeSceneIndex;
              return (
                <div
                  key={layerScene.id}
                  className="absolute inset-0"
                  style={{
                    opacity,
                    pointerEvents: isInteractive ? "auto" : "none",
                    transform: `scale(${scale})`,
                    transformOrigin,
                    willChange: reducedMotion ? undefined : "transform, opacity",
                  }}
                  aria-hidden={!isInteractive}
                >
                  <SceneViewer
                    scene={layerScene}
                    activeCategory={hotspotId}
                    cameraFocusId={cameraFocusId}
                    onHotspot={openHotspot}
                    interactive={isInteractive}
                    controlsVisible={isInteractive}
                  />
                </div>
              );
            })}

            {isPreview && <div className="absolute left-3 top-3 z-20 bg-primary px-3 py-1 text-xs font-bold uppercase tracking-widest text-primary-foreground">Draft preview</div>}

            {scenes.length > 1 && (
              <div className="absolute left-3 top-3 z-20 flex flex-wrap items-center justify-start gap-2 sm:left-4 sm:top-4" data-showroom-no-scene-step>
                <Button
                  type="button"
                  variant="outline"
                  className="h-auto min-h-12 justify-start gap-2 border-border bg-background/90 px-3 py-2 text-left shadow-lg backdrop-blur-md"
                  onClick={() => setHelpOpen(true)}
                >
                  <CircleHelp className="h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
                  <span className="flex flex-col items-start leading-tight">
                    <span className="font-semibold">Virtual showroom</span>
                    <span className="text-xs text-muted-foreground">Tap a point to explore.</span>
                  </span>
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  className="h-12 gap-2 border-border bg-background/90 px-3 shadow-lg backdrop-blur-md"
                  aria-label={`Go to ${activeSceneIndex < scenes.length - 1 ? scenes[activeSceneIndex + 1]?.title : scenes[0]?.title}`}
                  onClick={() => navigateToScene(scenes[activeSceneIndex < scenes.length - 1 ? activeSceneIndex + 1 : 0]?.id ?? scenes[0].id)}
                >
                  <ArrowDown className="h-4 w-4" aria-hidden="true" />
                  <span className="max-w-32 truncate text-sm">{activeSceneIndex < scenes.length - 1 ? scenes[activeSceneIndex + 1]?.title : "Back to entrance"}</span>
                </Button>
              </div>
            )}

            <motion.nav
              initial={reducedMotion ? false : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: reducedMotion ? 0 : 0.28, delay: reducedMotion ? 0 : 0.1 }}
              className="absolute bottom-3 left-2 right-2 z-20 flex max-w-none translate-x-0 items-center justify-between gap-0.5 overflow-x-auto border border-border/80 bg-background/90 p-1.5 shadow-xl backdrop-blur-md sm:left-1/2 sm:right-auto sm:max-w-[calc(100%-1.5rem)] sm:-translate-x-1/2 sm:gap-1 sm:px-2 lg:bottom-4 lg:left-[40%] xl:left-[44%]"
              aria-label="Showroom categories"
              data-showroom-no-scene-step
            >
              {categoryDestinations.map(({ id, label, icon: Icon }) => (
                <Button
                  key={id}
                  type="button"
                  size="sm"
                  variant={activeCategory === label ? "default" : "ghost"}
                  className="h-11 min-w-0 shrink-0 gap-1 px-1.5 text-[10px] sm:px-2 sm:text-xs"
                  aria-pressed={activeCategory === label}
                  onClick={() => openCategory(id)}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                  <span>{label}</span>
                </Button>
              ))}
            </motion.nav>

            <motion.aside
              initial={reducedMotion ? false : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: reducedMotion ? 0 : 0.25 }}
              className="pointer-events-none absolute inset-0 z-30 flex items-end justify-end px-3 pb-[5.25rem] pt-3 sm:px-4 lg:pb-4 lg:pr-16"
              aria-label="Request a quote"
              data-testid="showroom-quote-widget"
            >
              <QuotePanel
                items={validSelection}
                products={allProducts}
                categoryInterest={quoteCategory || activeCategory}
                mobileExpanded={quoteMobileExpanded}
                onMobileExpandedChange={setQuoteMobileExpanded}
                onHelp={() => setHelpOpen(true)}
                onEdit={(item) => { const p = allProducts.get(item.productId); if (p) setDetail(p); }}
                onQuantity={(id, q) => setSelection((cur) => cur.map((i) => i.productId === id ? { ...i, quantity: q } : i))}
                onRemove={(id) => setSelection((cur) => cur.filter((i) => i.productId !== id))}
                onClear={() => setSelection([])}
              />
            </motion.aside>
          </div>
        </div>
      </div>

      <Sheet open={!!activeHotspot} onOpenChange={(o) => { if (!o) setHotspotId(""); }}>
        <SheetContent side="right" className="flex w-full max-w-full flex-col gap-4 p-5 sm:max-w-sm">
          <Button variant="ghost" className="min-h-12 self-start px-2 text-base" onClick={() => setHotspotId("")}><ChevronLeft aria-hidden="true" /> Back</Button>
          <div>
            <SheetTitle className="font-sans text-xl font-bold">{activeHotspot?.label}</SheetTitle>
            <SheetDescription className="text-base">{productsReady ? `${drawerProducts.length} designs` : "Loading designs"}</SheetDescription>
          </div>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder={`Search ${activeHotspot?.label.toLowerCase() ?? ""}...`} aria-label="Search products" className="h-12 pl-10 text-base" />
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto">
            {productsFailed ? (
              <Alert variant="destructive">
                <AlertTitle>Products could not be loaded</AlertTitle>
                <AlertDescription className="mt-2">
                  <Button variant="outline" onClick={() => { void catalogQuery.refetch(); }}><RefreshCw aria-hidden="true" /> Retry</Button>
                </AlertDescription>
              </Alert>
            ) : !productsReady ? (
              <div className="grid grid-cols-2 gap-3"><Skeleton className="aspect-[3/4]" /><Skeleton className="aspect-[3/4]" /><Skeleton className="aspect-[3/4]" /><Skeleton className="aspect-[3/4]" /></div>
            ) : drawerProducts.length === 0 ? (
              <p className="border border-border bg-card p-4 text-sm text-muted-foreground">
                {categoryProducts.length === 0 ? "No active designs are available in this collection yet." : "No designs match your search."}
              </p>
            ) : (
              <div className="grid grid-cols-2 gap-3">
                {drawerProducts.map((p, index) => (
                  <motion.div key={p.id} initial={reducedMotion ? false : { opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: reducedMotion ? 0 : 0.2, delay: reducedMotion ? 0 : Math.min(index * 0.025, 0.15) }} whileHover={reducedMotion ? undefined : { y: -3 }} className="flex min-w-0 flex-col rounded-md border border-border bg-background p-2">
                    <button type="button" className="aspect-[3/4] overflow-hidden rounded-sm bg-card p-2" onClick={() => setDetail(p)} aria-label={`View ${p.name}`}>{p.imageUrls?.[0] && <img src={p.imageUrls[0]} alt={p.name} className="h-full w-full object-contain" loading="lazy" />}</button>
                    <p className="mt-2 truncate text-center text-base font-semibold">{p.name}</p>
                    <Button className="mt-2 min-h-11 text-sm" onClick={() => setDetail(p)}>View details</Button>
                  </motion.div>
                ))}
              </div>
            )}
          </div>
        </SheetContent>
      </Sheet>

      <ProductDialog product={detail} existing={editing} pilot={showroom?.interactivePilot} animations={showroom?.familyAnimations} onClose={() => setDetail(null)} onQuote={quoteItem} />

      <Dialog open={helpOpen} onOpenChange={setHelpOpen}>
        <DialogContent className="max-w-md">
          <div className="flex items-start justify-between gap-4">
            <div>
              <DialogTitle className="font-sans text-lg font-semibold">Explore the showroom</DialogTitle>
              <DialogDescription className="mt-1">A quick way to find the right design. Scroll to move between showroom rooms.</DialogDescription>
            </div>
          </div>
          <ol className="mt-2 space-y-4 text-base">
            {["Choose a category or a point on the room photo.", "Browse the real catalog and open a design for details.", "Request a quote with your product or category selected."].map((step, index) => (
              <li key={step} className="flex gap-3">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center bg-primary font-mono text-sm font-bold text-primary-foreground">{index + 1}</span>
                <span className="pt-0.5 text-muted-foreground">{step}</span>
              </li>
            ))}
          </ol>
        </DialogContent>
      </Dialog>
    </div>
    </PublicLayout>
  );
}
