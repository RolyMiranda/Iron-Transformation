import { useMemo, useState } from "react";
import { Copy, ExternalLink, ImageDown, MessageCircle, Share2, Check } from "lucide-react";
import { useTranslation } from "react-i18next";

type ProductPromotionToolsProps = {
  name: string;
  description?: string | null;
  price?: number | null;
  imageUrl?: string;
  pickupOnly?: boolean;
};

export default function ProductPromotionTools({
  name,
  description,
  price,
  imageUrl,
  pickupOnly,
}: ProductPromotionToolsProps) {
  const { t } = useTranslation();
  const [copied, setCopied] = useState<"caption" | "marketplace" | null>(null);

  const shareUrl = useMemo(() => {
    if (typeof window === "undefined") return "";
    const url = new URL(window.location.href);
    url.search = "";
    url.hash = "";
    return url.toString();
  }, []);

  const priceLabel = price != null ? `$${price.toLocaleString("en-US")}` : "";
  const pickupLine = pickupOnly
    ? `${t("product.promo_pickup_label")}: ${t("checkout.pickup_address")}`
    : "";
  const caption = [
    name,
    priceLabel,
    description,
    pickupLine,
    shareUrl,
  ].filter(Boolean).join("\n\n");
  const marketplaceListing = [
    name,
    priceLabel ? `${t("product.promo_price_label")}: ${priceLabel}` : "",
    description,
    pickupOnly ? t("product.promo_marketplace_pickup") : "",
    pickupOnly ? t("checkout.pickup_address") : "",
    shareUrl,
  ].filter(Boolean).join("\n");

  const copyText = async (value: string, kind: "caption" | "marketplace") => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(kind);
      window.setTimeout(() => setCopied(null), 2200);
    } catch {
      setCopied(null);
    }
  };

  const facebookUrl = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl)}&quote=${encodeURIComponent(caption)}`;
  const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(caption)}`;

  return (
    <section className="border border-primary/30 bg-primary/5 p-5 space-y-4" aria-labelledby="product-promotion-tools">
      <div>
        <p className="text-[10px] uppercase tracking-[0.2em] font-bold text-primary">{t("product.promo_eyebrow")}</p>
        <h2 id="product-promotion-tools" className="font-display text-xl font-bold uppercase tracking-tight mt-1">
          {t("product.promo_title")}
        </h2>
        <p className="text-sm text-muted-foreground mt-2">{t("product.promo_subtitle")}</p>
      </div>

      <div className="flex flex-wrap gap-2">
        <a
          href={facebookUrl}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-2 border border-border bg-background px-3 py-2 text-[10px] uppercase tracking-widest font-bold hover:border-primary hover:text-primary transition-colors"
        >
          <Share2 className="w-3.5 h-3.5" /> {t("product.promo_facebook")}
        </a>
        <a
          href={whatsappUrl}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-2 border border-border bg-background px-3 py-2 text-[10px] uppercase tracking-widest font-bold hover:border-primary hover:text-primary transition-colors"
        >
          <MessageCircle className="w-3.5 h-3.5" /> {t("product.promo_whatsapp")}
        </a>
        {typeof navigator !== "undefined" && typeof navigator.share === "function" && (
          <button
            type="button"
            onClick={() => void navigator.share({ title: name, text: caption, url: shareUrl })}
            className="inline-flex items-center gap-2 border border-border bg-background px-3 py-2 text-[10px] uppercase tracking-widest font-bold hover:border-primary hover:text-primary transition-colors"
          >
            <Share2 className="w-3.5 h-3.5" /> {t("product.promo_native")}
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => void copyText(caption, "caption")}
          className="inline-flex items-center justify-center gap-2 border border-primary/50 px-3 py-2 text-[10px] uppercase tracking-widest font-bold text-primary hover:bg-primary/10 transition-colors"
        >
          {copied === "caption" ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
          {copied === "caption" ? t("product.promo_copied") : t("product.promo_copy_caption")}
        </button>
        <button
          type="button"
          onClick={() => void copyText(marketplaceListing, "marketplace")}
          className="inline-flex items-center justify-center gap-2 border border-primary/50 px-3 py-2 text-[10px] uppercase tracking-widest font-bold text-primary hover:bg-primary/10 transition-colors"
        >
          {copied === "marketplace" ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
          {copied === "marketplace" ? t("product.promo_copied") : t("product.promo_copy_marketplace")}
        </button>
      </div>

      <div className="border-l-2 border-primary pl-3 text-xs text-muted-foreground">
        <p className="font-bold text-foreground">{t("product.promo_marketplace_title")}</p>
        <p className="mt-1">{t("product.promo_marketplace_note")}</p>
        <a
          href="https://www.facebook.com/marketplace/"
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-2 text-primary uppercase tracking-widest font-bold mt-2 hover:underline"
        >
          <ExternalLink className="w-3.5 h-3.5" /> {t("product.promo_open_marketplace")}
        </a>
      </div>

      {imageUrl && (
        <a
          href={imageUrl}
          target="_blank"
          rel="noreferrer"
          download
          className="inline-flex items-center gap-2 text-xs text-muted-foreground hover:text-primary transition-colors"
        >
          <ImageDown className="w-3.5 h-3.5" /> {t("product.promo_download_image")}
        </a>
      )}
    </section>
  );
}