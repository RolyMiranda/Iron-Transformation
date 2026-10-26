import { lazy, Suspense, useEffect, useState, Component, type ReactNode } from "react";
import { Link } from "wouter";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Layers, Send } from "lucide-react";
import type { Product } from "@workspace/api-client-react";
import { Button } from "@workspace/iron-transformation-design-system/components/ui/button";
import { Input } from "@workspace/iron-transformation-design-system/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@workspace/iron-transformation-design-system/components/ui/tabs";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@workspace/iron-transformation-design-system/components/ui/dialog";
import { finishOptions, showroomProductPath, type PilotConfig, type SelectionItem } from "./model";
import { resolveFamilyAnimation, type FamilyAnimation } from "@workspace/showroom-animations";

const GatePilotViewer = lazy(() => import("./GatePilotViewer"));
const FamilyAnimationViewer = lazy(() => import("./family-animations/FamilyAnimationViewer"));

class ViewerBoundary extends Component<{ children: ReactNode; fallback: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() { return this.state.failed ? this.props.fallback : this.props.children; }
}

type Props = {
  product: Product | null;
  existing?: SelectionItem;
  onClose: () => void;
  onQuote: (item: SelectionItem) => void;
  pilot?: PilotConfig;
  animations?: FamilyAnimation[];
};

function ProductInspector({ product, width, height }: { product: Product; width: string; height: string }) {
  const reduce = useReducedMotion();
  const images = product.imageUrls ?? [];
  const [index, setIndex] = useState(0);
  const [open, setOpen] = useState(false);
  useEffect(() => { setIndex(0); setOpen(false); }, [product.id]);

  const secondary = images.map((src, i) => ({ src, i })).filter((x) => x.i !== index).slice(0, 4);
  const dims = width || height;

  return (
    <div className="flex min-w-0 flex-col gap-3">
      <div className="relative flex aspect-[4/5] items-center justify-center overflow-hidden bg-card p-6">
        <AnimatePresence mode="wait" initial={false}>
          {images[index] ? (
            <motion.img
              key={images[index]}
              src={images[index]}
              alt={product.name}
              data-testid="img-product-main"
              className="h-full w-full object-contain"
              initial={reduce ? false : { opacity: 0, scale: 0.97 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.97 }}
              transition={{ duration: reduce ? 0 : 0.3, ease: "easeOut" }}
            />
          ) : (
            <span className="font-display text-3xl text-muted-foreground">IT</span>
          )}
        </AnimatePresence>
        {dims && (
          <div className="absolute bottom-2 left-2 bg-background px-2 py-1 text-xs shadow-sm" data-testid="text-requested-dimensions">
            <span className="block font-semibold uppercase tracking-widest text-muted-foreground">Requested dimensions</span>
            <span className="font-mono">{width || "—"} in W × {height || "—"} in H</span>
          </div>
        )}
      </div>
      <div className="flex items-center justify-between gap-2">
        <Button
          type="button"
          size="sm"
          variant="outline"
          aria-pressed={open}
          disabled={secondary.length === 0}
          data-testid="button-inspect-views"
          onClick={() => setOpen((o) => !o)}
        >
          <Layers aria-hidden="true" />
          {open ? "Hide extra views" : `Show ${secondary.length} extra view${secondary.length === 1 ? "" : "s"}`}
        </Button>
        {secondary.length === 0 && <span className="text-xs text-muted-foreground">No extra catalog details</span>}
      </div>
      {open && secondary.length > 0 && (
        <div className="grid grid-cols-2 gap-2" data-testid="product-detail-gallery">
          {secondary.map(({ src, i }) => (
            <button
              key={`${src}-${i}`}
              type="button"
              aria-label={`Show catalog view ${i + 1}`}
              aria-pressed={false}
              data-testid={`button-thumb-${i}`}
              onClick={() => { setIndex(i); setOpen(false); }}
              className="group overflow-hidden border border-border bg-card p-2 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <img src={src} alt={`${product.name}, catalog detail ${i + 1}`} className="aspect-video w-full object-contain transition-transform motion-reduce:transition-none group-hover:scale-[1.025]" />
              <span className="mt-1 block text-xs text-muted-foreground">View {i + 1}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export function ProductDialog({ product, existing, onClose, onQuote, pilot, animations }: Props) {
  const reduce = useReducedMotion();
  const [tab, setTab] = useState("overview");
  const [finish, setFinish] = useState("");
  const [width, setWidth] = useState("");
  const [height, setHeight] = useState("");
  const [quantity, setQuantity] = useState(1);

  useEffect(() => {
    if (!product) return;
    const options = finishOptions(product);
    setTab("overview");
    setFinish(existing?.finish || options[0] || "");
    setWidth(existing?.width ?? "");
    setHeight(existing?.height ?? "");
    setQuantity(existing?.quantity ?? 1);
  }, [product, existing]);

  if (!product) return null;
  const options = finishOptions(product);
  const animation = resolveFamilyAnimation(animations, product);
  const fade = reduce ? {} : { initial: { opacity: 0, y: 4 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.18 } };

  return (
    <Dialog open onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent className="max-h-[100dvh] w-full max-w-3xl overflow-y-auto overflow-x-hidden p-0 sm:max-h-[90dvh]">
        <div className="grid min-w-0 gap-0 md:grid-cols-2">
          <div className="min-w-0 p-4">
            {tab === "details" && animation ? (
              <ViewerBoundary key={`${product.id}-${animation.id}-${animation.revision}`} fallback={<ProductInspector product={product} width={width.trim()} height={height.trim()} />}>
                <Suspense fallback={<div role="status" className="flex aspect-[4/5] items-center justify-center bg-card p-5 text-sm text-muted-foreground">Loading interactive design…</div>}>
                  <FamilyAnimationViewer config={animation} />
                </Suspense>
              </ViewerBoundary>
            ) : tab === "details" && pilot?.productId === product.id ? (
              <ViewerBoundary key={product.id} fallback={<><p role="alert" className="text-xs text-muted-foreground">Interactive view unavailable. Photo views remain available.</p><ProductInspector product={product} width={width.trim()} height={height.trim()} /></>}>
                <Suspense fallback={<div className="flex aspect-[4/5] items-center justify-center bg-card p-5 text-sm text-muted-foreground">Loading interactive gate…</div>}>
                  <GatePilotViewer pilot={pilot} />
                </Suspense>
              </ViewerBoundary>
            ) : <ProductInspector product={product} width={width.trim()} height={height.trim()} />}
          </div>
          <div className="min-w-0 space-y-4 p-4 pt-0 md:pt-6">
            <div className="pr-8">
              <DialogTitle className="font-sans text-lg font-semibold" data-testid="text-product-name">{product.name}</DialogTitle>
              <DialogDescription className="mt-1 text-xs text-primary">{product.category}{product.style ? ` · ${product.style}` : ""}</DialogDescription>
            </div>
            <Tabs value={tab} onValueChange={setTab}>
              <TabsList className="w-full">
                <TabsTrigger value="overview" data-testid="tab-overview">Overview</TabsTrigger>
                <TabsTrigger value="details" data-testid="tab-details">Details</TabsTrigger>
                <TabsTrigger value="installation" data-testid="tab-installation">Installation</TabsTrigger>
              </TabsList>
              <TabsContent value="overview">
                <motion.p key="o" {...fade} className="whitespace-pre-line text-sm text-muted-foreground">
                  {product.description || product.technicalSpecs?.technicalDescription || "Contact us for more information about this design."}
                </motion.p>
              </TabsContent>
              <TabsContent value="details">
                <motion.dl key="d" {...fade} className="grid grid-cols-2 gap-2 text-sm">
                  <dt className="text-muted-foreground">Material</dt><dd>{product.technicalSpecs?.materials?.join(", ") || product.material || "To be confirmed"}</dd>
                  <dt className="text-muted-foreground">Finish</dt><dd>{options.join(", ") || "To be confirmed"}</dd>
                  {product.technicalSpecs?.hardware?.length ? <><dt className="text-muted-foreground">Hardware</dt><dd>{product.technicalSpecs.hardware.join(", ")}</dd></> : null}
                </motion.dl>
              </TabsContent>
              <TabsContent value="installation">
                <motion.p key="i" {...fade} className="whitespace-pre-line text-sm text-muted-foreground">{product.technicalSpecs?.installationNotes || "Contact us to confirm installation requirements for this design."}</motion.p>
              </TabsContent>
            </Tabs>
            {options.length > 0 && (
              <div>
                <p className="mb-2 text-xs font-semibold">Finish</p>
                <div className="flex flex-wrap gap-2">
                  {options.map((o) => (
                    <Button key={o} type="button" size="sm" variant={finish === o ? "default" : "outline"} aria-pressed={finish === o} data-testid={`button-finish-${o}`} onClick={() => setFinish(o)}>{o}</Button>
                  ))}
                </div>
              </div>
            )}
            <div className="grid grid-cols-2 gap-3">
              <label className="text-xs font-medium">Width (in) <span className="text-muted-foreground">Optional</span>
                <Input type="number" min="0" step="any" inputMode="decimal" value={width} onChange={(e) => setWidth(e.target.value)} placeholder="Width" className="mt-1" data-testid="input-width" />
              </label>
              <label className="text-xs font-medium">Height (in) <span className="text-muted-foreground">Optional</span>
                <Input type="number" min="0" step="any" inputMode="decimal" value={height} onChange={(e) => setHeight(e.target.value)} placeholder="Height" className="mt-1" data-testid="input-height" />
              </label>
            </div>
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold">Quantity</p>
              <div className="flex items-center gap-2">
                <Button type="button" variant="outline" size="icon" aria-label="Decrease quantity" data-testid="button-qty-decrease" onClick={() => setQuantity((q) => Math.max(1, q - 1))}>-</Button>
                <span className="w-8 text-center font-mono" data-testid="text-quantity">{quantity}</span>
                <Button type="button" variant="outline" size="icon" aria-label="Increase quantity" data-testid="button-qty-increase" onClick={() => setQuantity((q) => Math.min(99, q + 1))}>+</Button>
              </div>
            </div>
            <Button
              type="button"
              size="lg"
              className="w-full"
              data-testid="button-request-quote"
              onClick={() => onQuote({
                productId: product.id, quantity, finish, width: width.trim(), height: height.trim(),
                revision: animation?.revision ?? (pilot?.productId === product.id ? pilot.revision : undefined),
                animationId: animation?.id, generator: animation?.generator,
              })}
            >
              <Send aria-hidden="true" /> Request a quote
            </Button>
            <Button asChild variant="link" size="sm" className="w-full">
              <Link href={showroomProductPath(product)} data-testid="link-catalog-details">Catalog options and full details</Link>
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
