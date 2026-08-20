import { useEffect, useState } from "react";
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

interface SocialDefaults {
  autoIncludeUrl: boolean;
  defaultHashtags: string;
  defaultCaption: string;
  defaultCta: string;
}

const FALLBACK_SOCIAL_DEFAULTS: SocialDefaults = {
  autoIncludeUrl: true,
  defaultHashtags: "#IronTransformation #TampaBay #CustomIronwork",
  defaultCaption: "",
  defaultCta: "See the full project",
};

const BASE = import.meta.env.BASE_URL?.replace(/\/$/, "") || "";

function normalizedHashtags(value: string) {
  return value
    .split(/[\s,]+/)
    .map((tag) => tag.trim())
    .filter(Boolean)
    .map((tag) => `#${tag.replace(/^#+/, "")}`)
    .filter((tag, index, tags) => tags.indexOf(tag) === index)
    .join(" ");
}

function plainDescription(description: string | null | undefined) {
  let plainDescription = description?.trim();
  try {
    const localized = plainDescription ? JSON.parse(plainDescription) as { en?: unknown; es?: unknown } : null;
    plainDescription = typeof localized?.en === "string" ? localized.en : typeof localized?.es === "string" ? localized.es : plainDescription;
  } catch {
    // Descriptions created before bilingual editing are plain text.
  }
  return plainDescription || "";
}

function projectCaption(
  title: string,
  description: string | null | undefined,
  url: string,
  defaults: SocialDefaults,
) {
  const hashtags = normalizedHashtags(defaults.defaultHashtags);
  return [
    defaults.defaultCaption.trim(),
    title.trim(),
    plainDescription(description),
    defaults.defaultCta.trim(),
    hashtags,
    defaults.autoIncludeUrl ? url : "",
  ].filter(Boolean).join("\n\n");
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

function shareUrlForImage(url: string, imageUrl?: string | null) {
  if (!imageUrl) return url;
  try {
    const parsed = new URL(url);
    parsed.searchParams.set("share-image", imageUrl);
    return parsed.toString();
  } catch {
    return url;
  }
}

function normalizedImageUrl(imageUrl: string) {
  if (/^(?:https?:|data:|blob:)/i.test(imageUrl)) return imageUrl;
  if (imageUrl.startsWith("objects/")) return `/api/storage/${imageUrl}`;
  if (imageUrl.startsWith("images/")) return `/${imageUrl}`;
  return imageUrl;
}

function isMobileDevice() {
  if (typeof navigator === "undefined") return false;
  const userAgentIsMobile = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
  const iPadDesktopMode = navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1;
  return userAgentIsMobile || iPadDesktopMode;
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
  const [mobileFacebookUrl, setMobileFacebookUrl] = useState<string | null>(null);
  const [socialDefaults, setSocialDefaults] = useState<SocialDefaults>(FALLBACK_SOCIAL_DEFAULTS);
  useEffect(() => {
    let active = true;
    fetch(`${BASE}/api/social/public`)
      .then((response) => response.ok ? response.json() : null)
      .then((settings) => {
        if (!active || !settings) return;
        setSocialDefaults({
          autoIncludeUrl: settings.autoIncludeUrl !== false,
          defaultHashtags: typeof settings.defaultHashtags === "string" ? settings.defaultHashtags : "",
          defaultCaption: typeof settings.defaultCaption === "string" ? settings.defaultCaption : "",
          defaultCta: typeof settings.defaultCta === "string" ? settings.defaultCta : "",
        });
      })
      .catch(() => {
        // The built-in defaults keep sharing useful if the API is temporarily unavailable.
      });
    return () => {
      active = false;
    };
  }, []);
  // Facebook's crawler cannot access a workspace preview URL. Always share
  // the public canonical URL when an admin clicks from the preview.
  const shareUrl = shareUrlForImage(getPublicShareUrl(url), imageUrl);
  const caption = projectCaption(title, description, shareUrl, socialDefaults);
  const hashtags = normalizedHashtags(socialDefaults.defaultHashtags);
  const facebookQuote = caption.replace(`\n\n${shareUrl}`, "").trim();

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
    const facebookUrl = new URL("https://www.facebook.com/sharer/sharer.php");
    facebookUrl.searchParams.set("u", shareUrl);
    facebookUrl.searchParams.set("quote", facebookQuote);

    // On iOS, assigning the URL is more reliable than window.open: Safari
    // hands the Facebook sharer directly to the installed Facebook app.
    if (isMobileDevice()) {
      // Facebook's native composer currently ignores `quote` on mobile. Copy
      // the complete caption first, then let the user explicitly open the app.
      // iOS can switch apps before an awaited clipboard write is complete.
      await copyCaption();
      setMobileFacebookUrl(facebookUrl.toString());
      return;
    }

    if (hashtags) facebookUrl.searchParams.set("hashtag", hashtags.split(" ")[0]);
    window.open(facebookUrl.toString(), "_blank", "noopener,noreferrer,width=640,height=640");
  };

  const shareToInstagram = async () => {
    trackEvent("social_instagram_click", { project: title, placement: compact ? "admin_portfolio" : "project_detail" });
    if (typeof navigator.share === "function") {
      try {
        const shareData: ShareData = { title, text: caption, url: shareUrl };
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
      <>
        <div className="flex items-center gap-1">
          <button type="button" onClick={shareToFacebook} className="p-2 text-muted-foreground transition-colors hover:text-primary" title="Compartir en Facebook" aria-label={`Compartir ${title} en Facebook`}>
            <Facebook className="h-4 w-4" />
          </button>
          <button type="button" onClick={shareToInstagram} className="p-2 text-muted-foreground transition-colors hover:text-primary" title="Compartir en Instagram" aria-label={`Compartir ${title} en Instagram`}>
            <Instagram className="h-4 w-4" />
          </button>
          {status && <span className="sr-only" role="status">{status}</span>}
        </div>
        {mobileFacebookUrl && <MobileFacebookPrompt caption={caption} onCopy={copyCaption} onOpen={() => window.location.assign(mobileFacebookUrl)} />}
      </>
    );
  }

  return (
    <section className={overlay ? "border border-white/20 bg-black/70 p-3 text-white backdrop-blur-sm" : "border border-border bg-card p-6"} aria-label="Share this project">
      <div className="flex items-start gap-3">
        <Share2 className={`mt-0.5 h-5 w-5 shrink-0 ${overlay ? "text-[#e5a05e]" : "text-primary"}`} />
        <div className="min-w-0">
          <h2 className="text-sm font-bold uppercase tracking-widest">{overlay ? "Share this image" : "Share this project"}</h2>
          <p className={`mt-2 text-sm leading-relaxed ${overlay ? "text-white/70" : "text-muted-foreground"}`}>
             Share the project image with its title and description on your social channels. On mobile, paste the caption copied automatically into Facebook if its composer opens without text.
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
      {mobileFacebookUrl && <MobileFacebookPrompt caption={caption} onCopy={copyCaption} onOpen={() => window.location.assign(mobileFacebookUrl)} />}
    </section>
  );
}

function MobileFacebookPrompt({
  caption,
  onCopy,
  onOpen,
}: {
  caption: string;
  onCopy: () => Promise<void>;
  onOpen: () => void;
}) {
  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 p-4" role="dialog" aria-modal="true" aria-labelledby="mobile-facebook-caption-title">
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto border border-border bg-card p-6 shadow-2xl">
        <h3 id="mobile-facebook-caption-title" className="text-sm font-bold uppercase tracking-widest">Caption listo para Facebook</h3>
        <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
          iPhone no permite que Facebook rellene este texto automáticamente. El caption ya se copió; en Facebook toca el campo de texto y selecciona <strong>Pegar</strong>.
        </p>
        <pre className="mt-4 max-h-48 overflow-y-auto whitespace-pre-wrap border border-border bg-background p-3 text-sm font-sans leading-relaxed">{caption}</pre>
        <div className="mt-5 flex flex-wrap justify-end gap-2">
          <button type="button" onClick={() => void onCopy()} className="border border-border px-4 py-2 text-[10px] font-bold uppercase tracking-widest hover:border-primary hover:text-primary">
            Copiar caption
          </button>
          <button type="button" onClick={onOpen} className="bg-primary px-4 py-2 text-[10px] font-bold uppercase tracking-widest text-primary-foreground hover:bg-primary/90">
            Abrir Facebook
          </button>
        </div>
      </div>
    </div>
  );
}