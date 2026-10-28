import { useEffect, useRef, useState } from "react";
import type { PointerEvent as ReactPointerEvent } from "react";
import type { Product } from "@workspace/api-client-react";
import { Button } from "@workspace/iron-transformation-design-system/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@workspace/iron-transformation-design-system/components/ui/dialog";
import { Input } from "@workspace/iron-transformation-design-system/components/ui/input";
import { Slider } from "@workspace/iron-transformation-design-system/components/ui/slider";
import { Download, ImagePlus, Move, RotateCcw } from "lucide-react";

type PhotoVisualizerDialogProps = {
  product: Product | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  locale?: "en" | "es";
};

type Placement = {
  x: number;
  y: number;
  size: number;
  angle: number;
  opacity: number;
};

const INITIAL_PLACEMENT: Placement = { x: 50, y: 58, size: 42, angle: 0, opacity: 100 };
const MAX_UPLOAD_BYTES = 12 * 1024 * 1024;
const MAX_IMAGE_PIXELS = 50_000_000;

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

function loadImage(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.crossOrigin = "anonymous";
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("The image could not be loaded."));
    image.src = src;
  });
}

export function PhotoVisualizerDialog({ product, open, onOpenChange, locale = "en" }: PhotoVisualizerDialogProps) {
  const spanish = locale === "es";
  const productImage = product?.imageUrls?.find((url) => Boolean(url?.trim())) ?? "";
  const [photoUrl, setPhotoUrl] = useState("");
  const [placement, setPlacement] = useState<Placement>(INITIAL_PLACEMENT);
  const [imageFailed, setImageFailed] = useState(false);
  const [status, setStatus] = useState("");
  const uploadRef = useRef<HTMLInputElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const placementRef = useRef(placement);
  const dragOrigin = useRef<{ pointerX: number; pointerY: number; x: number; y: number } | null>(null);
  const previousPhotoUrl = useRef("");

  placementRef.current = placement;

  useEffect(() => {
    setImageFailed(false);
    setStatus("");
    setPlacement(INITIAL_PLACEMENT);
  }, [product?.id, productImage]);

  useEffect(() => {
    if (previousPhotoUrl.current && previousPhotoUrl.current !== photoUrl) {
      URL.revokeObjectURL(previousPhotoUrl.current);
    }
    previousPhotoUrl.current = photoUrl;
  }, [photoUrl]);

  useEffect(() => () => {
    if (previousPhotoUrl.current) URL.revokeObjectURL(previousPhotoUrl.current);
  }, []);

  function handleDragStart(event: ReactPointerEvent<HTMLImageElement>) {
    if (!photoUrl || !productImage || imageFailed) return;
    const current = placementRef.current;
    dragOrigin.current = { pointerX: event.clientX, pointerY: event.clientY, x: current.x, y: current.y };
    event.currentTarget.setPointerCapture(event.pointerId);
    event.preventDefault();
  }

  function handleDrag(event: ReactPointerEvent<HTMLImageElement>) {
    const origin = dragOrigin.current;
    const stage = stageRef.current;
    if (!origin || !stage) return;
    const bounds = stage.getBoundingClientRect();
    setPlacement((current) => ({
      ...current,
      x: clamp(origin.x + ((event.clientX - origin.pointerX) / bounds.width) * 100, 0, 100),
      y: clamp(origin.y + ((event.clientY - origin.pointerY) / bounds.height) * 100, 0, 100),
    }));
  }

  function updatePlacement(key: keyof Placement, value: number) {
    setPlacement((current) => ({ ...current, [key]: value }));
  }

  async function handleUpload(file?: File) {
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > MAX_UPLOAD_BYTES) {
      setStatus(spanish ? "Elige una foto JPG, PNG o WebP de menos de 12 MB." : "Choose a JPG, PNG or WebP photo under 12 MB.");
      if (uploadRef.current) uploadRef.current.value = "";
      return;
    }

    const localUrl = URL.createObjectURL(file);
    try {
      const image = await loadImage(localUrl);
      if (image.naturalWidth * image.naturalHeight > MAX_IMAGE_PIXELS) {
        throw new Error("This photo is too large to preview.");
      }
      setPhotoUrl(localUrl);
      setStatus(spanish ? "Foto lista. Se queda en este dispositivo; no se sube." : "Photo ready. It stays on this device and is not uploaded.");
    } catch {
      URL.revokeObjectURL(localUrl);
      setStatus(spanish ? "No se pudo abrir la foto. Prueba con otra imagen." : "This photo could not be opened. Try another image.");
    } finally {
      if (uploadRef.current) uploadRef.current.value = "";
    }
  }

  async function downloadPreview() {
    if (!photoUrl || !productImage || imageFailed) {
      setStatus(spanish ? "Agrega una foto y una imagen de producto disponible antes de descargar." : "Add a photo and an available product image before downloading.");
      return;
    }
    try {
      const [background, foreground] = await Promise.all([loadImage(photoUrl), loadImage(productImage)]);
      const longestEdge = 2000;
      const scale = Math.min(1, longestEdge / Math.max(background.naturalWidth, background.naturalHeight));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(background.naturalWidth * scale));
      canvas.height = Math.max(1, Math.round(background.naturalHeight * scale));
      const context = canvas.getContext("2d");
      if (!context) throw new Error("Canvas is unavailable.");

      const coverScale = Math.max(canvas.width / background.naturalWidth, canvas.height / background.naturalHeight);
      const coverWidth = background.naturalWidth * coverScale;
      const coverHeight = background.naturalHeight * coverScale;
      context.drawImage(background, (canvas.width - coverWidth) / 2, (canvas.height - coverHeight) / 2, coverWidth, coverHeight);

      const current = placementRef.current;
      const foregroundWidth = (canvas.width * current.size) / 100;
      const foregroundHeight = foregroundWidth * (foreground.naturalHeight / foreground.naturalWidth);
      context.save();
      context.translate((canvas.width * current.x) / 100, (canvas.height * current.y) / 100);
      context.rotate((current.angle * Math.PI) / 180);
      context.globalAlpha = current.opacity / 100;
      context.globalCompositeOperation = "multiply";
      context.drawImage(foreground, -foregroundWidth / 2, -foregroundHeight / 2, foregroundWidth, foregroundHeight);
      context.restore();

      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
      if (!blob) throw new Error("Could not create the image.");
      const downloadUrl = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = downloadUrl;
      link.download = "iron-transformation-design-preview.png";
      link.click();
      URL.revokeObjectURL(downloadUrl);
      setStatus(spanish ? "Vista previa descargada como PNG." : "Preview downloaded as a PNG.");
    } catch {
      setStatus(spanish ? "No se pudo exportar la imagen. El catálogo puede restringir la exportación local." : "Could not export this image. The catalog photo may not allow local canvas export.");
    }
  }

  const imageAvailable = Boolean(productImage) && !imageFailed;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="motion-reduce:animate-none motion-reduce:duration-0 flex h-[94dvh] max-h-[94dvh] w-[calc(100vw-1rem)] max-w-6xl flex-col gap-0 overflow-hidden p-0 sm:w-[calc(100vw-2rem)]">
        <header className="flex shrink-0 items-start justify-between gap-4 border-b border-border px-4 py-4 sm:px-6">
          <div className="min-w-0">
            <p className="label-eyebrow mb-1 text-muted-foreground">{spanish ? "VISUALIZA TU PROYECTO" : "VISUALIZE YOUR PROJECT"}</p>
            <DialogTitle className="font-display text-2xl font-medium leading-tight sm:text-3xl">{spanish ? "En tu espacio" : "In your space"}</DialogTitle>
            <DialogDescription className="mt-1 text-sm">
              {spanish ? "Vista previa visual privada. No es un plano de medidas ni de fabricación." : "A private, flat visual preview. Not a measurement or fabrication drawing."}
            </DialogDescription>
          </div>
          <Button type="button" variant="ghost" size="icon" aria-label={spanish ? "Cerrar visualizador" : "Close photo visualizer"} onClick={() => onOpenChange(false)}>
            <span aria-hidden="true" className="text-xl leading-none">×</span>
          </Button>
        </header>

        <div className="grid min-h-0 flex-1 grid-rows-[minmax(12rem,0.9fr)_minmax(0,1.1fr)] overflow-y-auto md:grid-cols-[minmax(0,1.5fr)_minmax(17rem,0.8fr)] md:grid-rows-1 md:overflow-hidden">
          <section className="flex min-h-0 flex-col gap-2 border-b border-border p-3 sm:p-5 md:border-b-0 md:border-r" aria-label="Photo preview">
            <div
              ref={stageRef}
              className="relative min-h-0 flex-1 overflow-hidden border border-border bg-card"
              aria-label={photoUrl ? (spanish ? "Tu foto con el producto seleccionado" : "Your uploaded photo with the selected product") : (spanish ? "Área de vista previa" : "Photo preview area")}
            >
              {photoUrl ? (
                  <img src={photoUrl} alt={spanish ? "Foto privada de tu espacio o proyecto" : "Your private room or project photo"} className="pointer-events-none absolute inset-0 h-full w-full select-none object-cover" />
              ) : (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-card px-6 text-center">
                  <ImagePlus aria-hidden="true" className="size-8 text-muted-foreground" />
                  <div>
                    <p className="text-sm font-semibold">{spanish ? "Empieza con una foto de tu espacio" : "Start with a photo of your space"}</p>
                    <p className="mt-1 max-w-sm text-xs leading-relaxed text-muted-foreground">{spanish ? "Sube una foto, coloca el diseño y mira cómo podría verse." : "Upload a photo to position this design and preview how it may look at home."}</p>
                  </div>
                </div>
              )}
              {imageAvailable && photoUrl && (
                <img
                  src={productImage}
                  alt={`${product?.name ?? (spanish ? "Diseño seleccionado" : "Selected design")} — ${spanish ? "vista previa arrastrable" : "draggable product preview"}`}
                  draggable={false}
                  onError={() => {
                    setImageFailed(true);
                    setStatus("This catalog product image is unavailable.");
                  }}
                  onPointerDown={handleDragStart}
                  onPointerMove={handleDrag}
                  onPointerUp={() => { dragOrigin.current = null; }}
                  onPointerCancel={() => { dragOrigin.current = null; }}
                  onKeyDown={(event) => {
                    const step = event.shiftKey ? 5 : 1;
                    if (event.key === "ArrowLeft") updatePlacement("x", clamp(placement.x - step, 0, 100));
                    else if (event.key === "ArrowRight") updatePlacement("x", clamp(placement.x + step, 0, 100));
                    else if (event.key === "ArrowUp") updatePlacement("y", clamp(placement.y - step, 0, 100));
                    else if (event.key === "ArrowDown") updatePlacement("y", clamp(placement.y + step, 0, 100));
                    else return;
                    event.preventDefault();
                  }}
                  tabIndex={0}
                  aria-label={`${product?.name ?? (spanish ? "Producto seleccionado" : "Selected product")} ${spanish ? "posición" : "position"} ${Math.round(placement.x)}% ${spanish ? "desde la izquierda y" : "from left and"} ${Math.round(placement.y)}% ${spanish ? "desde arriba. Usa las flechas para mover." : "from top. Use arrow keys to move."}`}
                  className="absolute z-10 max-h-[90%] max-w-[95%] cursor-move touch-none select-none object-contain drop-shadow-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
                  style={{
                    left: `${placement.x}%`,
                    top: `${placement.y}%`,
                    width: `${placement.size}%`,
                    opacity: placement.opacity / 100,
                    transform: `translate(-50%, -50%) rotate(${placement.angle}deg)`,
                    mixBlendMode: "multiply",
                  }}
                />
              )}
              {imageAvailable && photoUrl && (
                <span className="pointer-events-none absolute bottom-2 left-2 bg-background/90 px-2 py-1 text-[0.65rem] font-semibold tracking-widest text-foreground">
                  IRON TRANSFORMATION · DESIGN PREVIEW
                </span>
              )}
            </div>
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <Move aria-hidden="true" className="size-3.5 shrink-0" />
              <span>{spanish ? "Arrastra el diseño para colocarlo o selecciónalo y usa las flechas del teclado." : "Drag the design to position it, or focus it and use the arrow keys."}</span>
            </div>
          </section>

          <section className="min-h-0 overflow-y-auto p-4 sm:p-6" aria-label={spanish ? "Controles de visualización" : "Photo visualizer controls"}>
            <div className="space-y-5">
              <div className="border-b border-border pb-4">
                <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">{spanish ? "Diseño del catálogo" : "Selected catalog design"}</p>
                {product ? (
                  <div className="mt-3 flex items-center gap-3">
                    {imageAvailable ? (
                      <img src={productImage} alt="" aria-hidden="true" className="size-14 shrink-0 border border-border bg-card object-contain p-1" />
                    ) : (
                      <div className="flex size-14 shrink-0 items-center justify-center border border-border bg-card text-muted-foreground" aria-hidden="true">
                        <ImagePlus className="size-5" />
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold">{product.name}</p>
                      <p className="mt-1 text-xs text-muted-foreground">{product.category}{product.style ? ` · ${product.style}` : ""}</p>
                    </div>
                  </div>
                ) : (
                  <p className="mt-3 text-sm text-muted-foreground">{spanish ? "Elige un diseño del catálogo para comenzar." : "Choose a catalog design to begin."}</p>
                )}
              </div>

              <div className="space-y-2">
                <Button type="button" variant="secondary" className="w-full" onClick={() => uploadRef.current?.click()}>
                  <ImagePlus aria-hidden="true" /> {photoUrl ? (spanish ? "Elegir otra foto" : "Choose another photo") : (spanish ? "Subir tu foto" : "Upload your photo")}
                </Button>
                <Input
                  ref={uploadRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="sr-only"
                  aria-label={spanish ? "Subir foto JPG, PNG o WebP" : "Upload a JPG, PNG, or WebP photo"}
                  onChange={(event) => void handleUpload(event.target.files?.[0])}
                />
                <p className="text-xs leading-relaxed text-muted-foreground">{spanish ? "JPG, PNG o WebP · hasta 12 MB. La foto permanece en este navegador y no se envía al servidor." : "JPG, PNG or WebP · up to 12 MB. Your photo stays in this browser and is never sent to a server."}</p>
              </div>

              {product && !imageAvailable && (
                <div className="border border-border bg-card p-3" role="status">
                  <p className="text-sm font-semibold">{spanish ? "Foto del producto no disponible" : "Product photo unavailable"}</p>
                  <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                    {spanish ? "Este producto aún no tiene una imagen utilizable. Agrega una foto real en el catálogo antes de colocarlo en tu imagen." : "This catalog item has no usable image yet. Add a real product image to its catalog entry before placing it in your photo."}
                  </p>
                </div>
              )}

              <div className="space-y-4" aria-label={spanish ? "Ajustar apariencia del producto" : "Adjust product appearance"}>
                <SliderControl label={spanish ? "Tamaño" : "Size"} value={placement.size} min={10} max={95} suffix="%" onValueChange={(value) => updatePlacement("size", value)} />
                <SliderControl label={spanish ? "Rotación" : "Rotation"} value={placement.angle} min={-45} max={45} suffix="°" onValueChange={(value) => updatePlacement("angle", value)} />
                <SliderControl label={spanish ? "Opacidad" : "Opacity"} value={placement.opacity} min={35} max={100} suffix="%" onValueChange={(value) => updatePlacement("opacity", value)} />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <Button type="button" variant="outline" onClick={() => setPlacement(INITIAL_PLACEMENT)}>
                  <RotateCcw aria-hidden="true" /> {spanish ? "Restablecer" : "Reset"}
                </Button>
                <Button type="button" onClick={() => void downloadPreview()} disabled={!photoUrl || !imageAvailable}>
                  <Download aria-hidden="true" /> {spanish ? "Descargar PNG" : "Download PNG"}
                </Button>
              </div>
              <p className="text-xs leading-relaxed text-muted-foreground" role="status" aria-live="polite">
                {status || (spanish ? "La vista muestra proporciones aproximadas. Las medidas finales y la instalación deben confirmarse." : "Visualize proportions only. Final dimensions and installation details require confirmation.")}
              </p>
            </div>
          </section>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function SliderControl({
  label,
  value,
  min,
  max,
  suffix,
  onValueChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  suffix: string;
  onValueChange: (value: number) => void;
}) {
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <label className="text-sm font-medium">{label}</label>
        <output className="font-mono text-xs text-muted-foreground">{value}{suffix}</output>
      </div>
      <Slider
        value={[value]}
        min={min}
        max={max}
        step={1}
        aria-label={label}
        onValueChange={(next) => onValueChange(next[0] ?? value)}
      />
    </div>
  );
}
