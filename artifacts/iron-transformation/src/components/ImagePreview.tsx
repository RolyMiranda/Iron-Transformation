import { Dialog, DialogContent, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

interface ImagePreviewProps {
  src: string;
  alt: string;
  className?: string;
  imageClassName?: string;
  onTriggerClick?: (event: React.MouseEvent<HTMLButtonElement>) => void;
}

export function ImagePreview({
  src,
  alt,
  className,
  imageClassName,
  onTriggerClick,
}: ImagePreviewProps) {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <button
          type="button"
          className={cn("group block cursor-zoom-in overflow-hidden", className)}
          onClick={onTriggerClick}
          aria-label={`Open larger preview of ${alt}`}
        >
          <img
            src={src}
            alt={alt}
            className={cn("h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.02]", imageClassName)}
            width={1200}
            height={900}
            loading="lazy"
            decoding="async"
          />
        </button>
      </DialogTrigger>
      <DialogContent className="max-w-[min(96vw,1200px)] border-white/15 bg-black/95 p-3 sm:rounded-none">
        <DialogTitle className="sr-only">{alt}</DialogTitle>
        <div className="flex max-h-[85vh] items-center justify-center overflow-hidden">
          <img src={src} alt={alt} width={1600} height={1200} decoding="async" className="max-h-[82vh] w-auto max-w-full object-contain" />
        </div>
      </DialogContent>
    </Dialog>
  );
}