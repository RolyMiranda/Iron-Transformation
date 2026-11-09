import { useEffect, useState } from "react";
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from "@workspace/iron-transformation-design-system/components/ui/dialog";
import { cn } from "@workspace/iron-transformation-design-system/lib/utils";
import { getManagedImageAlt } from "@/lib/imageAlt";
import ProjectShareActions from "@/components/ProjectShareActions";
import { Link } from "wouter";
import { useTranslation } from "react-i18next";
import { trackEvent } from "@/lib/analytics";

export interface ImagePreviewQuoteCta {
  service: string;
  project: string;
  reference?: string | number | null;
  pageSource?: string;
}

interface ImagePreviewProps {
  src: string;
  alt: string;
  descriptionEn?: string;
  className?: string;
  imageClassName?: string;
  onTriggerClick?: (event: React.MouseEvent<HTMLButtonElement>) => void;
  share?: {
    title: string;
    description?: string | null;
    url?: string;
  };
  quoteCta?: ImagePreviewQuoteCta;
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
  descriptionEn,
  className,
  imageClassName,
  onTriggerClick,
  share,
  quoteCta,
}: ImagePreviewProps) {
  const normalizedSrc = normalizeImageSrc(src);
  const [managedAlt, setManagedAlt] = useState<string | null>(null);
  const { t } = useTranslation();

  useEffect(() => {
    let active = true;
    setManagedAlt(null);
    if (descriptionEn?.trim()) return;
    void getManagedImageAlt(src).then((value) => {
      if (active && value) setManagedAlt(value);
    });
    return () => {
      active = false;
    };
  }, [src, descriptionEn]);

  const resolvedAlt = descriptionEn?.trim() || managedAlt || alt;
  const quoteParams = quoteCta
    ? new URLSearchParams({
        service: quoteCta.service,
        project: quoteCta.project,
        page_source: quoteCta.pageSource ?? "image-preview",
      })
    : null;
  if (quoteParams && quoteCta?.reference !== undefined && quoteCta.reference !== null) {
    quoteParams.set("reference", String(quoteCta.reference));
  }
  if (quoteParams) quoteParams.set("reference_image", normalizedSrc);
  const quoteHref = quoteParams ? `/quote?${quoteParams.toString()}` : null;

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
        {quoteCta && quoteHref && (
          <div className="mt-3 flex flex-col gap-4 border border-primary/35 bg-primary/10 p-4 text-left sm:flex-row sm:items-center sm:justify-between sm:p-5">
            <div className="min-w-0">
              <div className="text-xs font-bold uppercase tracking-[0.16em] text-primary">
                {t("projectDetail.want_similar")}
              </div>
              <p className="mt-1 max-w-2xl text-sm leading-relaxed text-white/75">
                {t("projectDetail.want_similar_sub")}
              </p>
            </div>
            <Link
              href={quoteHref}
              onClick={() =>
                trackEvent("quote_started", {
                  page_source: quoteCta.pageSource ?? "image-preview",
                  placement: "image_preview",
                  service: quoteCta.service,
                  project: quoteCta.project,
                })
              }
              className="inline-flex shrink-0 items-center justify-center bg-primary px-5 py-3 text-center text-[10px] font-bold uppercase tracking-[0.14em] text-primary-foreground transition-colors hover:bg-primary/90"
            >
              {t("projectDetail.start_quote")}
            </Link>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}