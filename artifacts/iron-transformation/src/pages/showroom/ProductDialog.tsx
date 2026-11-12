import { englishImageAlt } from "@/lib/englishImageAlt";
import { lazy, Suspense, useEffect, useState, Component, type ReactNode } from "react";
import { Link } from "wouter";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ChevronLeft, ChevronRight, DoorOpen, Image as ImageIcon, Send } from "lucide-react";
import type { Product } from "@workspace/api-client-react";
import { Button } from "@workspace/iron-transformation-design-system/components/ui/button";
import { Input } from "@workspace/iron-transformation-design-system/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@workspace/iron-transformation-design-system/components/ui/tabs";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@workspace/iron-transformation-design-system/components/ui/dialog";
import { finishOptions, showroomProductPath, type PilotConfig, type ProductTechnicalDetails, type SelectionItem, type ShowroomProduct } from "./model";
import { resolveFamilyAnimation, type FamilyAnimation } from "@workspace/showroom-animations";
import { ProductPartsExplorer } from "./ProductPartsExplorer";

const GatePilotViewer = lazy(() => import("./GatePilotViewer"));
const FamilyAnimationViewer = lazy(() => import("./family-animations/FamilyAnimationViewer"));

class ViewerBoundary extends Component<{ children: ReactNode; fallback: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() { return this.state.failed ? this.props.fallback : this.props.children; }
}

type Props = {
  product: ShowroomProduct | null;
  existing?: SelectionItem;
  onClose: () => void;
  onQuote: (item: SelectionItem) => void;
  onPreviewInShowroom?: (product: ShowroomProduct) => void;
  locale?: "en" | "es";
  onVisualize?: (product: Product) => void;
  pilot?: PilotConfig;
  animations?: FamilyAnimation[];
  technicalDetails?: ProductTechnicalDetails;
};

function ProductInspector({ product, width, height }: { product: Product; width: string; height: string }) {
  const reduce = useReducedMotion();
  const images = (product.imageUrls ?? []).filter(Boolean);
  const [index, setIndex] = useState(0);
  const [failedImage, setFailedImage] = useState("");
  useEffect(() => { setIndex(0); setFailedImage(""); }, [product.id, images.length]);

  const currentImage = images[index];
  const dims = width || height;

  return (
    <div className="flex h-full min-h-0 min-w-0 flex-col gap-3">
      <div className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden bg-card p-3 sm:p-5">
        <AnimatePresence mode="wait" initial={false}>
          {currentImage && currentImage !== failedImage ? (
            <motion.img
              key={currentImage}
              src={currentImage}
              alt={englishImageAlt(product)}
              data-testid="img-product-main"
              className="h-full w-full object-contain"
              initial={reduce ? false : { opacity: 0, scale: 0.97 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.97 }}
              transition={{ duration: reduce ? 0 : 0.3, ease: "easeOut" }}
              onError={() => setFailedImage(currentImage)}
            />
          ) : (
            <div className="flex max-w-xs flex-col items-center gap-3 text-center text-muted-foreground" role="status">
              <ImageIcon aria-hidden="true" className="size-10" />
              <p className="text-sm font-medium">Product photos are not available yet.</p>
              <p className="text-xs">The catalog can be updated with images for this design.</p>
            </div>
          )}
        </AnimatePresence>
        {images.length > 1 && (
          <div className="pointer-events-none absolute inset-x-3 top-1/2 z-10 flex -translate-y-1/2 justify-between">
            <Button
              type="button"
              size="icon"
              variant="secondary"
              className="pointer-events-auto rounded-full"
              aria-label="Previous product image"
              data-testid="button-gallery-previous"
              onClick={() => { setFailedImage(""); setIndex((i) => (i - 1 + images.length) % images.length); }}
            >
              <ChevronLeft aria-hidden="true" />
            </Button>
            <Button
              type="button"
              size="icon"
              variant="secondary"
              className="pointer-events-auto rounded-full"
              aria-label="Next product image"
              data-testid="button-gallery-next"
              onClick={() => { setFailedImage(""); setIndex((i) => (i + 1) % images.length); }}
            >
              <ChevronRight aria-hidden="true" />
            </Button>
          </div>
        )}
        {dims && (
          <div className="absolute bottom-3 left-3 bg-background px-2 py-1 text-xs shadow-sm" data-testid="text-requested-dimensions">
            <span className="block font-semibold uppercase tracking-widest text-muted-foreground">Requested dimensions</span>
            <span className="font-mono">{width || "—"} in W × {height || "—"} in H</span>
          </div>
        )}
        {images.length > 1 && (
          <span className="absolute bottom-3 right-3 bg-background px-2 py-1 text-xs font-medium" aria-live="polite">
            {index + 1} / {images.length}
          </span>
        )}
      </div>
      {images.length > 1 && (
        <div className="flex min-w-0 items-center gap-2 overflow-x-auto pb-1" role="group" aria-label="Product image views" data-testid="product-detail-gallery">
          {images.map((src, i) => (
            <Button
              key={`${src}-${i}`}
              type="button"
              size="sm"
              variant={index === i ? "secondary" : "outline"}
              aria-label={`Show product image ${i + 1}`}
              aria-pressed={index === i}
              data-testid={`button-thumb-${i}`}
              onClick={() => { setIndex(i); setFailedImage(""); }}
              className="h-16 w-20 shrink-0 p-1"
            >
              {src === failedImage ? (
                <ImageIcon aria-hidden="true" className="size-5" />
              ) : (
                <img
                  src={src}
                  alt=""
                  aria-hidden="true"
                  className="h-full w-full object-contain"
                  onError={() => setFailedImage(src)}
                />
              )}
            </Button>
          ))}
        </div>
      )}
    </div>
  );
}

export function ProductDialog({ product, existing, onClose, onQuote, onPreviewInShowroom, locale = "en", onVisualize, pilot, animations, technicalDetails }: Props) {
  const reduce = useReducedMotion();
  const spanish = locale === "es";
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
  const detailImageUrls = (product as ShowroomProduct).detailImageUrls?.filter(Boolean) ?? [];
  const formatLabels: Record<NonNullable<ShowroomProduct["showroomFormat"]>, string> = {
    simple: spanish ? "Una hoja" : "Single panel",
    "double-leaf": spanish ? "Doble hoja" : "Double leaf",
    panel: spanish ? "Panel" : "Panel",
    luminaire: spanish ? "Luminaria" : "Light fixture",
    staircase: spanish ? "Escalera" : "Staircase",
  };
  const sourceLabels: Record<NonNullable<ShowroomProduct["showroomSource"]>, string> = {
    supplied: spanish ? "Producto del catálogo" : "Catalog product",
    reference: spanish ? "Referencia" : "Reference",
    concept: spanish ? "Concepto visual" : "Visual concept",
  };
  const material = product.technicalSpecs?.materials?.filter(Boolean).join(", ") || product.material || "";
  const finishSummary = options.join(", ") || product.finish || "";
  const specificationRows = [
    { label: "Material", value: material },
    { label: "Finish", value: finishSummary },
    { label: "Hardware", value: product.technicalSpecs?.hardware?.filter(Boolean).join(", ") || "" },
  ].filter((row): row is { label: string; value: string } => Boolean(row.value));
  const fade = reduce ? {} : { initial: { opacity: 0, y: 4 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.18 } };

  return (
    <Dialog open onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent className="top-[calc(50%_+_3.25rem)] h-[calc(100dvh_-_7.5rem)] max-h-[calc(100dvh_-_7.5rem)] w-[calc(100vw-1rem)] max-w-7xl overflow-hidden p-0 sm:w-[calc(100vw-2rem)]">
        <div className="grid h-full min-h-0 min-w-0 grid-rows-[minmax(21rem,0.86fr)_minmax(0,1fr)] md:grid-cols-[1.05fr_0.95fr] md:grid-rows-1">
          <div className="min-h-0 min-w-0 p-3 sm:p-5">
            {tab === "details" && animation ? (
              <ViewerBoundary key={`${product.id}-${animation.id}-${animation.revision}`} fallback={<ProductInspector product={product} width={width.trim()} height={height.trim()} />}>
                <Suspense fallback={<div role="status" className="flex h-full min-h-64 items-center justify-center bg-card p-5 text-sm text-muted-foreground">Loading interactive design…</div>}>
                  <FamilyAnimationViewer config={animation} />
                </Suspense>
              </ViewerBoundary>
            ) : tab === "details" && pilot?.productId === product.id ? (
              <ViewerBoundary key={product.id} fallback={<><p role="alert" className="text-xs text-muted-foreground">Interactive view unavailable. Photo views remain available.</p><ProductInspector product={product} width={width.trim()} height={height.trim()} /></>}>
                <Suspense fallback={<div className="flex h-full min-h-64 items-center justify-center bg-card p-5 text-sm text-muted-foreground">Loading interactive gate…</div>}>
                  <GatePilotViewer pilot={pilot} />
                </Suspense>
              </ViewerBoundary>
            ) : <ProductInspector product={product} width={width.trim()} height={height.trim()} />}
          </div>
          <div className="flex min-h-0 min-w-0 flex-col border-t border-border md:border-l md:border-t-0">
            <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-4 sm:p-6">
              <div className="pr-8">
                <DialogTitle className="font-sans text-xl font-semibold leading-tight sm:text-2xl" data-testid="text-product-name">{product.name}</DialogTitle>
                <DialogDescription className="mt-2 text-sm text-primary">
                  {product.category}
                  {product.showroomSubcategory ? ` · ${product.showroomSubcategory}` : ""}
                  {product.style ? ` · ${product.style}` : ""}
                  {product.showroomFormat ? ` · ${formatLabels[product.showroomFormat]}` : ""}
                  {product.showroomSource ? ` · ${sourceLabels[product.showroomSource]}` : ""}
                </DialogDescription>
              </div>
              <Tabs value={tab} onValueChange={setTab}>
                <TabsList className="w-full">
                  <TabsTrigger value="overview" data-testid="tab-overview">Overview</TabsTrigger>
                  <TabsTrigger value="details" data-testid="tab-details">Details</TabsTrigger>
                  <TabsTrigger value="installation" data-testid="tab-installation">Installation</TabsTrigger>
                </TabsList>
                <TabsContent value="overview">
                  <motion.p key="o" {...fade} className="whitespace-pre-line text-sm leading-relaxed text-muted-foreground sm:text-base">
                    {product.description || product.technicalSpecs?.technicalDescription || "Contact us for more information about this design."}
                  </motion.p>
                  {product.technicalSpecs?.technicalDescription && product.description !== product.technicalSpecs.technicalDescription && (
                    <div className="mt-5 border-t border-border pt-4">
                      <p className="mb-2 text-xs font-semibold uppercase tracking-widest text-muted-foreground">Design and construction</p>
                      <p className="whitespace-pre-line text-sm leading-relaxed text-muted-foreground">
                        {product.technicalSpecs.technicalDescription}
                      </p>
                    </div>
                  )}
                  {specificationRows.length > 0 && (
                    <dl className="mt-5 grid grid-cols-2 gap-3 border border-border bg-card p-4 text-sm" data-testid="product-summary-facts">
                      {specificationRows.map((row) => (
                        <div key={row.label} className="min-w-0">
                          <dt className="text-xs font-medium text-muted-foreground">{row.label}</dt>
                          <dd className="mt-1 break-words font-medium">{row.value}</dd>
                        </div>
                      ))}
                    </dl>
                  )}
                </TabsContent>
                <TabsContent value="details">
                  <motion.div key="d" {...fade} className="space-y-4 text-sm">
                    {specificationRows.length > 0 ? (
                      <dl className="grid grid-cols-[minmax(5rem,0.7fr)_minmax(0,1.3fr)] gap-x-4 gap-y-3">
                        {specificationRows.map((row) => (
                          <div key={row.label} className="contents">
                            <dt className="text-muted-foreground">{row.label}</dt>
                            <dd className="break-words">{row.value}</dd>
                          </div>
                        ))}
                      </dl>
                    ) : (
                      <p className="text-muted-foreground">Additional specifications have not been added to the catalog yet.</p>
                    )}
                  </motion.div>
                  <div className="mt-6 border-t border-border pt-5">
                    <ProductPartsExplorer product={product} technicalDetails={technicalDetails} locale={locale} />
                  </div>
                  <section className="mt-6 space-y-3 border-t border-border pt-5" aria-labelledby="product-detail-photos-title">
                    <div>
                      <h3 id="product-detail-photos-title" className="text-sm font-semibold">{spanish ? "Fotos de detalles" : "Detail photos"}</h3>
                      <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{spanish ? "Fotos de cerca de los componentes, administradas en el catálogo del producto." : "Close-up photos of product components, managed in the catalog."}</p>
                    </div>
                    {detailImageUrls.length > 0 ? (
                      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                        {detailImageUrls.map((src, i) => (
                          <motion.figure
                            key={`${src}-${i}`}
                            initial={reduce ? false : { opacity: 0, y: 5 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ duration: reduce ? 0 : 0.18, delay: reduce ? 0 : Math.min(i * 0.035, 0.2) }}
                            className="group min-w-0 overflow-hidden border border-border bg-card"
                          >
                            <img src={src} alt={englishImageAlt(product)} loading="lazy" className="aspect-[4/3] w-full object-contain p-2" />
                            <figcaption className="border-t border-border px-2 py-1.5 text-xs font-medium text-muted-foreground">{spanish ? `Vista de detalle ${i + 1}` : `Detail view ${i + 1}`}</figcaption>
                          </motion.figure>
                        ))}
                      </div>
                    ) : (
                      <div className="border border-dashed border-border bg-card/50 p-4">
                        <p className="text-sm font-medium">{spanish ? "Aún no hay fotos de detalles." : "No detail photos yet."}</p>
                        <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{spanish ? "Agrega fotos reales de cerca o de las piezas en el catálogo del producto. Aparecerán aquí automáticamente." : "Add real close-up or parts photos in this product’s catalog entry. They will appear here automatically."}</p>
                      </div>
                    )}
                  </section>
                </TabsContent>
                <TabsContent value="installation">
                  <motion.p key="i" {...fade} className="whitespace-pre-line text-sm leading-relaxed text-muted-foreground">
                    {product.technicalSpecs?.installationNotes || "Installation details will be confirmed during the quote process."}
                  </motion.p>
                </TabsContent>
              </Tabs>
              {options.length > 0 && (
                <div>
                  <p className="mb-2 text-sm font-semibold">Available finishes</p>
                  <div className="flex flex-wrap gap-2">
                    {options.map((o) => (
                      <Button key={o} type="button" size="sm" variant={finish === o ? "default" : "outline"} aria-pressed={finish === o} data-testid={`button-finish-${o}`} onClick={() => setFinish(o)}>{o}</Button>
                    ))}
                  </div>
                </div>
              )}
              <div className="grid grid-cols-2 gap-3">
                <label className="text-sm font-medium">Width (in) <span className="text-muted-foreground">Optional</span>
                  <Input type="number" min="0" step="any" inputMode="decimal" value={width} onChange={(e) => setWidth(e.target.value)} placeholder="Enter width" className="mt-2" data-testid="input-width" />
                </label>
                <label className="text-sm font-medium">Height (in) <span className="text-muted-foreground">Optional</span>
                  <Input type="number" min="0" step="any" inputMode="decimal" value={height} onChange={(e) => setHeight(e.target.value)} placeholder="Enter height" className="mt-2" data-testid="input-height" />
                </label>
              </div>
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-semibold">Quantity</p>
                <div className="flex items-center gap-2">
                  <Button type="button" variant="outline" size="icon" aria-label="Decrease quantity" data-testid="button-qty-decrease" onClick={() => setQuantity((q) => Math.max(1, q - 1))}>-</Button>
                  <span className="w-8 text-center font-mono" data-testid="text-quantity">{quantity}</span>
                  <Button type="button" variant="outline" size="icon" aria-label="Increase quantity" data-testid="button-qty-increase" onClick={() => setQuantity((q) => Math.min(99, q + 1))}>+</Button>
                </div>
              </div>
            </div>
            <div className="shrink-0 space-y-2 border-t border-border bg-background p-4 sm:px-6">
              {onPreviewInShowroom && product.category.toLowerCase().includes("door") && product.imageUrls?.some(Boolean) && (
                <Button type="button" variant="outline" size="lg" className="min-h-12 w-full whitespace-normal text-sm" onClick={() => onPreviewInShowroom(product)}>
                  <DoorOpen aria-hidden="true" />{spanish ? "Ver esta puerta en el showroom" : "Preview this door in the showroom"}
                </Button>
              )}
              <div className="grid grid-cols-2 gap-2">
                <Button type="button" size="lg" variant="outline" className="min-h-12 whitespace-normal text-sm" disabled={!onVisualize || !product.imageUrls?.some(Boolean)} onClick={() => onVisualize?.(product)}>
                  <ImageIcon aria-hidden="true" /> Try in your space
                </Button>
                <Button
                  type="button"
                  size="lg"
                  className="min-h-12 whitespace-normal text-sm"
                  data-testid="button-request-quote"
                  onClick={() => onQuote({
                    productId: product.id, quantity, finish, width: width.trim(), height: height.trim(),
                    revision: animation?.revision ?? (pilot?.productId === product.id ? pilot.revision : undefined),
                    animationId: animation?.id, generator: animation?.generator,
                  })}
                >
                  <Send aria-hidden="true" /> Request a quote
                </Button>
              </div>
              <Button asChild variant="link" size="sm" className="w-full">
                <Link href={showroomProductPath(product)} data-testid="link-catalog-details">Catalog options and full details</Link>
              </Button>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
