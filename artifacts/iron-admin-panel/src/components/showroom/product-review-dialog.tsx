import { useEffect, useState, type KeyboardEvent } from "react";
import { ChevronLeft, ChevronRight, ImageOff } from "lucide-react";
import { Button } from "@workspace/iron-transformation-design-system/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@workspace/iron-transformation-design-system/components/ui/dialog";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  subtitle: string;
  pinLabels: string[];
  imageUrls: string[];
  initialIndex?: number;
};

export function ProductReviewDialog({ open, onOpenChange, title, subtitle, pinLabels, imageUrls, initialIndex = 0 }: Props) {
  const [index, setIndex] = useState(initialIndex);
  useEffect(() => {
    if (open) setIndex(Math.min(Math.max(initialIndex, 0), Math.max(imageUrls.length - 1, 0)));
  }, [open, initialIndex, imageUrls.length]);

  const total = imageUrls.length;
  const current = imageUrls[index];
  const go = (delta: number) => total > 1 && setIndex((value) => (value + delta + total) % total);
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "ArrowRight") { event.preventDefault(); go(1); }
    if (event.key === "ArrowLeft") { event.preventDefault(); go(-1); }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[100dvh] max-w-6xl overflow-y-auto p-4 sm:p-6" onKeyDown={onKeyDown} data-testid="dialog-product-review">
        <DialogHeader className="pr-8 text-left">
          <DialogTitle className="text-xl sm:text-2xl">{title}</DialogTitle>
          <DialogDescription className="text-base">{subtitle}</DialogDescription>
          <p className="text-sm font-semibold text-primary" data-testid="text-review-pins">
            {pinLabels.length ? `Pines: ${pinLabels.join(", ")}` : "Sin pines asignados"}
          </p>
        </DialogHeader>

        <div className="relative flex aspect-[4/3] w-full items-center justify-center overflow-hidden border border-border bg-muted sm:aspect-video">
          {current
            ? <img src={current} alt={`${title} — imagen ${index + 1} de ${total}`} className="h-full w-full object-contain" data-testid="img-review-current" />
            : <div className="flex flex-col items-center gap-2 text-muted-foreground"><ImageOff className="h-10 w-10" /><p className="text-base">Este trabajo no tiene imágenes.</p></div>}
          {total > 1 && (
            <>
              <Button type="button" size="icon" variant="outline" className="absolute left-2 top-1/2 -translate-y-1/2 bg-background" onClick={() => go(-1)} aria-label="Imagen anterior" data-testid="button-review-prev"><ChevronLeft /></Button>
              <Button type="button" size="icon" variant="outline" className="absolute right-2 top-1/2 -translate-y-1/2 bg-background" onClick={() => go(1)} aria-label="Imagen siguiente" data-testid="button-review-next"><ChevronRight /></Button>
            </>
          )}
        </div>

        {total > 0 && (
          <div className="space-y-2">
            <p className="text-sm text-muted-foreground" aria-live="polite">
              Imagen {index + 1} de {total}{index === 0 ? " · portada" : ""}
              {current && <a href={current} target="_blank" rel="noreferrer" className="ml-3 font-semibold text-primary underline">Abrir original</a>}
            </p>
            {total > 1 && (
              <div className="flex gap-2 overflow-x-auto pb-1" role="list" aria-label="Galería de imágenes">
                {imageUrls.map((url, thumbIndex) => (
                  <button
                    key={`${url}-${thumbIndex}`}
                    type="button"
                    role="listitem"
                    onClick={() => setIndex(thumbIndex)}
                    aria-label={`Ver imagen ${thumbIndex + 1}`}
                    aria-current={thumbIndex === index}
                    className={`h-20 w-24 shrink-0 overflow-hidden border-2 bg-muted sm:h-24 sm:w-32 ${thumbIndex === index ? "border-primary" : "border-border opacity-70 hover:opacity-100"}`}
                    data-testid={`button-review-thumb-${thumbIndex}`}
                  >
                    <img src={url} alt="" className="h-full w-full object-cover" />
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
