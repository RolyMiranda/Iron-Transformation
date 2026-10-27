import { useCallback, useEffect, useMemo, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { Link } from "wouter";
import { useGetShowroom, useListShowroomProducts, type Product } from "@workspace/api-client-react";
import { Alert, AlertDescription, AlertTitle } from "@workspace/iron-transformation-design-system/components/ui/alert";
import { Button } from "@workspace/iron-transformation-design-system/components/ui/button";
import { Input } from "@workspace/iron-transformation-design-system/components/ui/input";
import { Skeleton } from "@workspace/iron-transformation-design-system/components/ui/skeleton";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@workspace/iron-transformation-design-system/components/ui/dialog";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@workspace/iron-transformation-design-system/components/ui/sheet";
import { ChevronLeft, CircleHelp, DoorOpen, Fence, Lamp, RefreshCw, Search, Send, TrendingUp } from "lucide-react";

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
  const [search, setSearch] = useState("");
  const [detail, setDetail] = useState<Product | null>(null);
  const [quoteOpen, setQuoteOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [quoteCategory, setQuoteCategory] = useState("");
  const [activeCategoryLabel, setActiveCategoryLabel] = useState("Gates");
  const [selection, setSelection] = useState<SelectionItem[]>(() => loadSelection());

  const showroom = (isPreview ? preview.data : (showroomQuery.data as unknown as ShowroomData | undefined));
  const scenes = showroom?.scenes ?? [];
  const scene = scenes.find((s) => s.id === sceneId) ?? scenes[0];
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
    setDetail(null);
    setHotspotId("");
    setQuoteOpen(true);
  }, [allProducts]);
  const openHotspot = (id: string) => {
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
    setHotspotId(id);
    setSearch("");
    const category = categoryDestinations.find((item) => item.id === id);
    if (category) {
      setActiveCategoryLabel(category.label);
      setQuoteCategory(category.label);
    }
  };
  const openCategoryQuote = () => {
    if (validSelection.length === 0) setQuoteCategory((current) => current || activeCategory || "Showroom project");
    setQuoteOpen(true);
  };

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
      <div className="relative min-h-0 flex-1">
        <SceneViewer scene={scene} activeCategory={hotspotId} onHotspot={openHotspot} />

        {isPreview && <div className="absolute left-3 top-3 z-20 bg-primary px-3 py-1 text-xs font-bold uppercase tracking-widest text-primary-foreground">Draft preview</div>}

        {scenes.length > 1 && (
          <div className="absolute left-3 top-3 z-20 flex max-w-[60%] flex-wrap gap-1">
            {scenes.map((s) => (
              <Button key={s.id} size="sm" variant={s.id === scene.id ? "default" : "outline"} onClick={() => { setSceneId(s.id); setHotspotId(""); }}>{s.title}</Button>
            ))}
          </div>
        )}

        <motion.div
          initial={reducedMotion ? false : { opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: reducedMotion ? 0 : 0.24 }}
          className="absolute right-3 top-3 z-20"
        >
          <Button size="sm" onClick={openCategoryQuote} className="min-h-11 gap-2 px-4 shadow-lg">
            <Send className="h-4 w-4" aria-hidden="true" />
            <span className="hidden sm:inline">{validSelection.length ? `Request a quote · ${validSelection.length}` : "Request a quote"}</span>
            <span className="sm:hidden">Quote</span>
          </Button>
        </motion.div>

        {!hotspotId && (
          <motion.div
            initial={reducedMotion ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: reducedMotion ? 0 : 0.24, delay: reducedMotion ? 0 : 0.08 }}
            className="absolute bottom-[5.25rem] left-3 z-20"
          >
            <button type="button" onClick={() => setHelpOpen(true)} className="flex items-center gap-2 border border-border bg-background/95 px-3 py-2.5 text-left shadow-lg backdrop-blur-sm transition-colors hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center bg-primary text-primary-foreground"><CircleHelp className="h-4 w-4" aria-hidden="true" /></span>
              <span className="min-w-0">
                <span className="block text-xs font-semibold">{showroom?.title || "Virtual showroom"}</span>
                <span className="block text-[11px] text-muted-foreground">Choose a point or category to explore.</span>
              </span>
            </button>
          </motion.div>
        )}

        <motion.nav
          initial={reducedMotion ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: reducedMotion ? 0 : 0.28, delay: reducedMotion ? 0 : 0.1 }}
          className="absolute bottom-2 left-1/2 z-20 flex max-w-[calc(100%-1rem)] -translate-x-1/2 items-center gap-1 overflow-x-auto border border-border/80 bg-background/95 p-1.5 shadow-xl backdrop-blur-md sm:bottom-4 sm:gap-2 sm:px-2"
          aria-label="Showroom categories"
        >
          {categoryDestinations.map(({ id, label, icon: Icon }) => (
            <Button
              key={id}
              type="button"
              size="sm"
              variant={activeCategory === label ? "default" : "ghost"}
              className="h-10 shrink-0 gap-2 px-3 text-xs sm:px-4 sm:text-sm"
              aria-pressed={activeCategory === label}
              onClick={() => openCategory(id)}
            >
              <Icon className="h-4 w-4" aria-hidden="true" />
              <span>{label}</span>
            </Button>
          ))}
        </motion.nav>
      </div>

      <Sheet open={!!activeHotspot} onOpenChange={(o) => { if (!o) setHotspotId(""); }}>
        <SheetContent side="right" className="flex w-full max-w-full flex-col gap-3 p-4 sm:max-w-sm">
          <Button variant="ghost" size="sm" className="self-start px-0" onClick={() => setHotspotId("")}><ChevronLeft aria-hidden="true" /> Back</Button>
          <div>
            <SheetTitle className="font-sans text-lg font-semibold">{activeHotspot?.label}</SheetTitle>
            <SheetDescription className="text-xs">{productsReady ? `${drawerProducts.length} designs` : "Loading designs"}</SheetDescription>
          </div>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder={`Search ${activeHotspot?.label.toLowerCase() ?? ""}...`} aria-label="Search products" className="pl-9" />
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
                    <p className="mt-2 truncate text-center text-xs font-semibold">{p.name}</p>
                    <Button size="sm" className="mt-1 h-7 text-xs" onClick={() => setDetail(p)}>View details</Button>
                  </motion.div>
                ))}
              </div>
            )}
          </div>
        </SheetContent>
      </Sheet>

      <ProductDialog product={detail} existing={editing} pilot={showroom?.interactivePilot} animations={showroom?.familyAnimations} onClose={() => setDetail(null)} onQuote={quoteItem} />

      <Dialog open={quoteOpen} onOpenChange={setQuoteOpen}>
        <DialogContent className="max-h-[100dvh] w-full max-w-5xl overflow-y-auto sm:max-h-[92dvh]">
          <DialogTitle className="font-sans text-xl font-semibold">Request a Quote</DialogTitle>
          <DialogDescription className="-mt-2 text-xs">Confirm this design and tell us about your project.</DialogDescription>
          <QuotePanel
            items={validSelection}
            products={allProducts}
            categoryInterest={quoteCategory}
            onEdit={(item) => { const p = allProducts.get(item.productId); if (p) { setQuoteOpen(false); setDetail(p); } }}
            onQuantity={(id, q) => setSelection((cur) => cur.map((i) => i.productId === id ? { ...i, quantity: q } : i))}
            onRemove={(id) => setSelection((cur) => cur.filter((i) => i.productId !== id))}
            onClear={() => setSelection([])}
          />
        </DialogContent>
      </Dialog>

      <Dialog open={helpOpen} onOpenChange={setHelpOpen}>
        <DialogContent className="max-w-md">
          <div className="flex items-start justify-between gap-4">
            <div>
              <DialogTitle className="font-sans text-lg font-semibold">Explore the showroom</DialogTitle>
              <DialogDescription className="mt-1">A quick way to find the right design.</DialogDescription>
            </div>
          </div>
          <ol className="mt-2 space-y-3 text-sm">
            {["Choose a category or a point on the room photo.", "Browse the real catalog and open a design for details.", "Request a quote with your product or category selected."].map((step, index) => (
              <li key={step} className="flex gap-3">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center bg-primary font-mono text-xs text-primary-foreground">{index + 1}</span>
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
