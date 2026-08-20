import { useState } from "react";
import { Check, Copy, Download, Facebook, Instagram, Share2 } from "lucide-react";
import { trackEvent } from "@/lib/analytics";

const PUBLIC_SITE_URL = "https://irontransformation.com";

interface ProjectShareActionsProps {
  title: string;
  description?: string | null;
  imageUrl?: string | null;
  url?: string;
  compact?: boolean;
  overlay?: boolean;
}

function projectCaption(title: string, description: string | null | undefined, url: string) {
  let plainDescription = description?.trim();
  try {
    const localized = plainDescription ? JSON.parse(plainDescription) as { en?: unknown; es?: unknown } : null;
    plainDescription = typeof localized?.en === "string" ? localized.en : typeof localized?.es === "string" ? localized.es : plainDescription;
  } catch {
    // Descriptions created before bilingual editing are plain text.
  }
  return [title.trim(), plainDescription, url].filter(Boolean).join("\n\n");
}

function getPublicShareUrl(candidate?: string) {
  const currentPath = typeof window !== "undefined"
    ? `${window.location.pathname}${window.location.search}`
    : "/";
  if (!candidate) return `${PUBLIC_SITE_URL}${currentPath}`;
  try {
    const parsed = new URL(candidate, PUBLIC_SITE_URL);
    const candidatePath = `${parsed.pathname}${parsed.search}`;
    // Project shares always use the canonical public domain. A Replit preview
    // URL may open Facebook, but it cannot provide the public page preview.
    return `${PUBLIC_SITE_URL}${candidatePath || currentPath}`;
  } catch {
    return `${PUBLIC_SITE_URL}${currentPath}`;
  }
}

function normalizedImageUrl(imageUrl: string) {
  if (/^(?:https?:|data:|blob:)/i.test(imageUrl)) return imageUrl;
  if (imageUrl.startsWith("objects/")) return `/api/storage/${imageUrl}`;
  if (imageUrl.startsWith("images/")) return `/${imageUrl}`;
  return imageUrl;
}

function isMobileDevice() {
  return typeof navigator !== "undefined"
    && (navigator.maxTouchPoints > 0 || /Android|iPhone|iPad|iPod/i.test(navigator.userAgent));
}

export default function ProjectShareActions({
  title,
  description,
  imageUrl,
  url,
  compact = false,
  overlay = false,
}: ProjectShareActionsProps) {
  const [status, setStatus] = useState("");
  // Facebook's crawler cannot access a workspace preview URL. Always share
  // the public canonical URL when an admin clicks from the preview.
  const shareUrl = getPublicShareUrl(url);
  const caption = projectCaption(title, description, shareUrl);

  const copyCaption = async () => {
    try {
      await navigator.clipboard.writeText(caption);
      setStatus("Caption copied");
    } catch {
      setStatus("Copy was not available");
    }
  };

  const downloadImage = async () => {
    if (!imageUrl) {
      setStatus("This project has no image yet");
      return;
    }
    try {
      const response = await fetch(normalizedImageUrl(imageUrl));
      if (!response.ok) throw new Error("Image unavailable");
      const blob = await response.blob();
      const objectUrl = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = objectUrl;
      anchor.download = `${title.toLowerCase().replace(/[^a-z0-9]+/g, "-") || "iron-transformation-project"}.jpg`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(objectUrl);
      setStatus("Image downloaded");
    } catch {
      setStatus("Image download was not available");
    }
  };

  const shareToFacebook = async () => {
    trackEvent("social_facebook_click", { project: title, placement: compact ? "admin_portfolio" : "project_detail" });

    // On phones, the Facebook web sharer opens the Facebook app without
    // carrying arbitrary caption text or an uploaded image. Use the native
    // share sheet so Facebook receives the actual title, description, URL,
    // and (when supported) the project image.
    if (isMobileDevice() && typeof navigator.share === "function") {
      try {
        const shareData: ShareData = {
          title: title.trim(),
          text: caption,
          url: shareUrl,
        };
        if (imageUrl) {
          const response = await fetch(normalizedImageUrl(imageUrl));
          if (response.ok) {
            const blob = await response.blob();
            const extension = blob.type.split("/")[1] || "jpg";
            const file = new File([blob], `${title.toLowerCase().replace(/[^a-z0-9]+/g, "-") || "iron-transformation-project"}.${extension}`, {
              type: blob.type || "image/jpeg",
            });
            if (navigator.canShare?.({ files: [file] })) shareData.files = [file];
          }
        }
        await navigator.share(shareData);
        setStatus("Shared from your phone");
        return;
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") return;
        // Some Android share targets reject file + URL together. Retry with
        // the caption and link before falling back to Facebook's web dialog.
        try {
          await navigator.share({ title: title.trim(), text: caption, url: shareUrl });
          setStatus("Shared from your phone");
          return;
        } catch (retryError) {
          if (retryError instanceof DOMException && retryError.name === "AbortError") return;
        }
      }
    }

    window.open(
      `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl)}`,
      "_blank",
      "noopener,noreferrer,width=640,height=640",
    );
  };

  const shareToInstagram = async () => {
    trackEvent("social_instagram_click", { project: title, placement: compact ? "admin_portfolio" : "project_detail" });
    if (typeof navigator.share === "function") {
      try {
        const shareData: ShareData = { title, text: description?.trim() || title, url: shareUrl };
        if (imageUrl) {
          const response = await fetch(normalizedImageUrl(imageUrl));
          if (response.ok) {
            const file = new File([await response.blob()], "iron-transformation-project.jpg", { type: "image/jpeg" });
            if (!navigator.canShare || navigator.canShare({ files: [file] })) shareData.files = [file];
          }
        }
        await navigator.share(shareData);
        setStatus("Shared from your device");
        return;
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") return;
      }
    }
    await copyCaption();
    window.open("https://www.instagram.com/", "_blank", "noopener,noreferrer");
    setStatus("Caption copied — attach the downloaded image on Instagram");
  };

  if (compact) {
    return (
      <div className="flex items-center gap-1">
        <button type="button" onClick={shareToFacebook} className="p-2 text-muted-foreground transition-colors hover:text-primary" title="Compartir en Facebook" aria-label={`Compartir ${title} en Facebook`}>
          <Facebook className="h-4 w-4" />
        </button>
        <button type="button" onClick={shareToInstagram} className="p-2 text-muted-foreground transition-colors hover:text-primary" title="Compartir en Instagram" aria-label={`Compartir ${title} en Instagram`}>
          <Instagram className="h-4 w-4" />
        </button>
        {status && <span className="sr-only" role="status">{status}</span>}
      </div>
    );
  }

  return (
    <section className={overlay ? "border border-white/20 bg-black/70 p-3 text-white backdrop-blur-sm" : "border border-border bg-card p-6"} aria-label="Share this project">
      <div className="flex items-start gap-3">
        <Share2 className={`mt-0.5 h-5 w-5 shrink-0 ${overlay ? "text-[#e5a05e]" : "text-primary"}`} />
        <div className="min-w-0">
          <h2 className="text-sm font-bold uppercase tracking-widest">{overlay ? "Share this image" : "Share this project"}</h2>
          <p className={`mt-2 text-sm leading-relaxed ${overlay ? "text-white/70" : "text-muted-foreground"}`}>
            Share the project image with its title and description on your social channels.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <button type="button" onClick={shareToFacebook} className={`inline-flex items-center gap-2 border px-3 py-2 text-[10px] font-bold uppercase tracking-widest transition-colors ${overlay ? "border-white/30 text-white hover:border-[#e5a05e] hover:text-[#e5a05e]" : "border-border hover:border-primary hover:text-primary"}`}>
              <Facebook className="h-3.5 w-3.5" /> Facebook
            </button>
            <button type="button" onClick={shareToInstagram} className={`inline-flex items-center gap-2 border px-3 py-2 text-[10px] font-bold uppercase tracking-widest transition-colors ${overlay ? "border-white/30 text-white hover:border-[#e5a05e] hover:text-[#e5a05e]" : "border-border hover:border-primary hover:text-primary"}`}>
              <Instagram className="h-3.5 w-3.5" /> Instagram
            </button>
            <button type="button" onClick={copyCaption} className={`inline-flex items-center gap-2 border px-3 py-2 text-[10px] font-bold uppercase tracking-widest transition-colors ${overlay ? "border-white/30 text-white hover:border-[#e5a05e] hover:text-[#e5a05e]" : "border-border hover:border-primary hover:text-primary"}`}>
              {status === "Caption copied" ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />} Copy caption
            </button>
            {imageUrl && (
              <button type="button" onClick={downloadImage} className={`inline-flex items-center gap-2 border px-3 py-2 text-[10px] font-bold uppercase tracking-widest transition-colors ${overlay ? "border-white/30 text-white hover:border-[#e5a05e] hover:text-[#e5a05e]" : "border-border hover:border-primary hover:text-primary"}`}>
                <Download className="h-3.5 w-3.5" /> Download image
              </button>
            )}
          </div>
          {status && <p className="mt-3 text-xs text-muted-foreground" role="status">{status}</p>}
        </div>
      </div>
    </section>
  );
}