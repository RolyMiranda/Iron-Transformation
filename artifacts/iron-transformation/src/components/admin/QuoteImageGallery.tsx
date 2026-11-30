import { useEffect, useId, useState } from "react";
import { ChevronLeft, ChevronRight, FileText } from "lucide-react";
import { Button } from "@workspace/iron-transformation-design-system/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@workspace/iron-transformation-design-system/components/ui/dialog";

export type QuoteGalleryImage = { src: string; label: string; pdf?: boolean };

export function QuoteImageGallery({ images, compact = false }: { images: QuoteGalleryImage[]; compact?: boolean }) {
  const id = useId();
  const [selected, setSelected] = useState<number | null>(null);
  const [failed, setFailed] = useState<Record<string, boolean>>({});
  useEffect(() => {
    const onBack = () => setSelected(null);
    window.addEventListener("popstate", onBack);
    return () => {
      window.removeEventListener("popstate", onBack);
      if (history.state?.quoteImagePreview === id) {
        const state = { ...history.state };
        delete state.quoteImagePreview;
        history.replaceState(state, "");
      }
    };
  }, [id]);
  const open = (index: number) => {
    if (selected === null) history.pushState({ ...history.state, quoteImagePreview: id }, "");
    setSelected(index);
  };
  const close = () => {
    setSelected(null);
    if (history.state?.quoteImagePreview === id) history.back();
  };
  const current = selected === null ? null : images[selected];
  if (!images.length) return null;
  return (
    <>
      <div className={compact ? "flex flex-wrap gap-2" : "grid grid-cols-1 gap-4 md:grid-cols-2"}>
        {(compact ? images.slice(0, 3) : images).map((image, index) => (
          image.pdf ? (
            <a key={`${image.src}-${index}`} href={image.src} target="_blank" rel="noopener noreferrer" aria-label={image.label} className="flex h-20 w-24 items-center justify-center border border-border bg-secondary text-xs font-bold">
              <FileText className="mr-1 h-4 w-4" /> PDF
            </a>
          ) : (
            <button key={`${image.src}-${index}`} type="button" onClick={() => open(index)} aria-label={`Ampliar ${image.label}`} className={`overflow-hidden border border-border bg-secondary hover:border-primary ${compact ? "h-12 w-12" : "w-full text-left"}`}>
              {failed[image.src]
                ? <span className="text-xs text-muted-foreground">Imagen no disponible</span>
                : <img src={image.src} alt={image.label} loading="lazy" className={compact ? "h-full w-full object-cover" : "h-56 w-full object-contain sm:h-64"} onError={() => setFailed((previous) => ({ ...previous, [image.src]: true }))} />}
              {!compact && <span className="flex items-center justify-between gap-2 border-t border-border px-3 py-2 text-sm"><span>{image.label}</span><span className="font-semibold text-primary">Ampliar foto</span></span>}
            </button>
          )
        ))}
      </div>
      <Dialog open={selected !== null} onOpenChange={(open) => { if (!open) close(); }}>
        <DialogContent className="max-h-[94dvh] w-[calc(100%-1rem)] max-w-5xl overflow-y-auto bg-background p-4 sm:p-6">
          <DialogHeader>
            <DialogTitle className="pr-8">{current?.label || "Imagen de referencia"}</DialogTitle>
            <DialogDescription>Vista ampliada · {selected === null ? 0 : selected + 1} de {images.length}</DialogDescription>
          </DialogHeader>
          {current && (current.pdf
            ? <a href={current.src} target="_blank" rel="noopener noreferrer" className="text-primary underline">Abrir PDF</a>
            : failed[current.src]
              ? <p role="alert">No se pudo cargar esta imagen.</p>
              : <img src={current.src} alt={current.label} className="max-h-[65dvh] w-full object-contain" onError={() => setFailed((previous) => ({ ...previous, [current.src]: true }))} />)}
          <div className="flex items-center justify-between gap-2">
            <Button variant="outline" size="sm" disabled={selected === null || selected === 0} onClick={() => setSelected((value) => value === null ? null : value - 1)}><ChevronLeft className="mr-1 h-4 w-4" />Anterior</Button>
            <Button variant="outline" size="sm" onClick={close}>Cerrar</Button>
            <Button variant="outline" size="sm" disabled={selected === null || selected >= images.length - 1} onClick={() => setSelected((value) => value === null ? null : value + 1)}>Siguiente<ChevronRight className="ml-1 h-4 w-4" /></Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
