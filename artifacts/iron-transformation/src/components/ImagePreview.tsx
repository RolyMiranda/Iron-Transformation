import { useEffect, useState } from "react";
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { getManagedImageAlt } from "@/lib/imageAlt";
import ProjectShareActions from "@/components/ProjectShareActions";

interface ImagePreviewProps {
  src: string;
  alt: string;
  className?: string;
  imageClassName?: string;
  onTriggerClick?: (event: React.MouseEvent<HTMLButtonElement>) => void;
  share?: {
    title: string;
    description?: string | null;
    url?: string;
  };
}

function normalizeImageSrc(src: string): string {
  if (/^(?:https?:|data:|blob:)/i.test(src)) return src;
  if (src.startsWith("/")) return src;
  if (src.startsWith("objects/")) return `/api/storage/${src}`;
  if (src.startsWith("images/")) return `/${src}`;
  return src;
}

export function ImagePreview({
  src,
  alt,
  className,
  imageClassName,
  onTriggerClick,
  share,
}: ImagePreviewProps) {
  const normalizedSrc = normalizeImageSrc(src);
  const [managedAlt, setManagedAlt] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setManagedAlt(null);
    void getManagedImageAlt(src).then((value) => {
      if (active && value) setManagedAlt(value);
    });
    return () => {
      active = false;
    };
  }, [src]);

  const resolvedAlt = managedAlt || alt;

  return (
    <Dialog>
      <DialogTrigger asChild>
        <button
          type="button"
          className={cn("group block cursor-zoom-in overflow-hidden", className)}
          onClick={onTriggerClick}
          aria-label={`Open larger preview of ${resolvedAlt}`}
        >
          <img
            src={normalizedSrc}
            alt={resolvedAlt}
            className={cn("h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.02]", imageClassName)}
            width={1200}
            height={900}
            loading="lazy"
            decoding="async"
          />
        </button>
      </DialogTrigger>
      <DialogContent className="max-h-[92vh] max-w-[min(96vw,1200px)] overflow-y-auto border-white/15 bg-black/95 p-3 sm:rounded-none">
        <DialogTitle className="sr-only">{resolvedAlt}</DialogTitle>
        <div className={cn("flex items-center justify-center overflow-hidden", share ? "max-h-[58vh]" : "max-h-[85vh]")}>
          <img src={normalizedSrc} alt={resolvedAlt} width={1600} height={1200} decoding="async" className={cn("w-auto max-w-full object-contain", share ? "max-h-[56vh]" : "max-h-[82vh]")} />
        </div>
        {share && (
          <ProjectShareActions
            title={share.title}
            description={share.description}
            imageUrl={src}
            url={share.url}
            overlay
          />
        )}
      </DialogContent>
    </Dialog>
  );
}