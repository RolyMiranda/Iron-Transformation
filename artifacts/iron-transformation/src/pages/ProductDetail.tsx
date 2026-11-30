import { englishImageAlt } from "@/lib/englishImageAlt";
import { useLeadDraft } from "@/hooks/useLeadDraft";
import { useEffect, useState } from "react";
import { useParams, Link, useLocation } from "wouter";
import { useGetProduct, useCreateQuote, getGetProductQueryKey } from "@workspace/api-client-react";
import { useCart } from "@/context/CartContext";
import { useToast } from "@/hooks/use-toast";
import {
  ArrowLeft, Check, ChevronRight, ShoppingCart, ArrowRight,
  Phone, Mail, CalendarCheck, Loader2, MessageSquare, Truck, Star
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useTranslation } from "react-i18next";
import CatalogCrossReferences from "@/components/CatalogCrossReferences";
import { useSEO } from "@/hooks/useSEO";
import { ImagePreview } from "@/components/ImagePreview";
import { trackEvent } from "@/lib/analytics";
import { wasQuoteSubmissionFiltered } from "@/lib/quoteSubmission";
import ProductPromotionTools from "@/components/ProductPromotionTools";
import {
  DEFAULT_QUOTE_APPOINTMENT_SELECTION,
  isQuoteAppointmentSelectionReady,
  QuoteAppointmentChoice,
  quoteAppointmentPayload,
  type QuoteAppointmentSelection,
} from "@/components/QuoteAppointmentChoice";
import { QuoteSubmissionSummary } from "@/components/QuoteSubmissionSummary";
import { englishOrnamentName, translateOrnamentDetail } from "@/lib/ornamentEnglish";

function englishProductSpecs(specs: string | null | undefined) {
  if (!specs) return specs;
  return translateOrnamentDetail(specs)
    .replace(/\bancho\s+total\b/gi, "Overall Width")
    .replace(/\bancho\b/gi, "Width")
    .replace(/\blargo\b/gi, "Length")
    .replace(/\balto\b/gi, "Height")
    .replace(/\bprofundidad\b/gi, "Depth")
    .replace(/\bpies\b/gi, "ft")
    .replace(/\bpie\b/gi, "ft")
    .replace(/\bpulgadas\b/gi, "in")
    .replace(/\bpulgada\b/gi, "in");
}

const pickupSlaLabels: Record<string, { en: string; es: string }> = {
  same_day: { en: "the same day", es: "el mismo día" },
  next_day: { en: "the next day", es: "el día siguiente" },
  "2-day": { en: "within 2 days", es: "en 2 días" },
  "3-day": { en: "within 3 days", es: "en 3 días" },
  "4-day": { en: "within 4 days", es: "en 4 días" },
  "5-day": { en: "within 5 days", es: "en 5 días" },
  "6-day": { en: "within 6 days", es: "en 6 días" },
  "multi-week": { en: "within multiple weeks", es: "en varias semanas" },
};

function isOrnamentProduct(category: string, name: string) {
  return /ornament|ornamental|medallion|rosette|scroll/i.test(`${category} ${name}`);
}

type ProductReview = {
  id: number;
  customerName: string;
  rating: number;
  reviewText: string;
  createdAt: string;
};

type RelatedShopProduct = {
  id: number;
  name: string;
  slug: string;
  price: number | null;
  imageUrls: string[];
  pickupOnly: boolean;
};

export default function ProductDetail() {
  const { slug } = useParams<{ slug: string }>();
  const { data: product, isLoading } = useGetProduct(slug ?? "", {
    query: { enabled: !!slug, queryKey: getGetProductQueryKey(slug ?? "") },
  });
  const { addItem } = useCart();
  const { toast } = useToast();
  const [, setLocation] = useLocation();
  const { t, i18n } = useTranslation();
  const [activeImg, setActiveImg] = useState(0);
  const [added, setAdded] = useState(false);
  const [productReviews, setProductReviews] = useState<ProductReview[]>([]);
  const [relatedShopProducts, setRelatedShopProducts] = useState<RelatedShopProduct[]>([]);

  const [qName, setQName]     = useState("");
  const [qEmail, setQEmail]   = useState("");
  const [qPhone, setQPhone]   = useState("");
  const [qContact, setQContact] = useState<"call" | "email">("call");
  const [qNote, setQNote]     = useState("");
  const [quoteSubmitted, setQuoteSubmitted] = useState(false);
  const [quoteError, setQuoteError] = useState("");
  const [appointmentSelection, setAppointmentSelection] = useState<QuoteAppointmentSelection>(DEFAULT_QUOTE_APPOINTMENT_SELECTION);
  const createQuote = useCreateQuote();
  useLeadDraft({
    name: qName, phone: qPhone, email: qEmail,
    project: product?.name || "Product inquiry", source: "product-detail",
    contactPreference: qContact,
  }, quoteSubmitted);

  useEffect(() => {
    if (product?.slug && product.slug !== slug) setLocation(`/catalog/${product.slug}`);
  }, [product?.slug, setLocation, slug]);

  useEffect(() => {
    if (!product) return;
    trackEvent("product_view", {
      product_id: product.id,
      category: product.category,
      channel: product.isShopItem ? "shop" : "catalog",
    });
  }, [product]);

  useEffect(() => {
    if (!product?.slug || !product.isShopItem) {
      setProductReviews([]);
      return;
    }
    let active = true;
    fetch(`${import.meta.env.BASE_URL?.replace(/\/$/, "") || ""}/api/products/${encodeURIComponent(product.slug)}/reviews`)
      .then((response) => response.ok ? response.json() as Promise<ProductReview[]> : Promise.reject(new Error("Product reviews unavailable")))
      .then((reviews) => {
        if (active) setProductReviews(reviews);
      })
      .catch(() => {
        if (active) setProductReviews([]);
      });
    return () => {
      active = false;
    };
  }, [product?.isShopItem, product?.slug]);

  useEffect(() => {
    const isDoorProject = !!product && !product.isShopItem && product.category.toLowerCase().includes("door");
    if (!isDoorProject) {
      setRelatedShopProducts([]);
      return;
    }
    let active = true;
    fetch(`${import.meta.env.BASE_URL?.replace(/\/$/, "") || ""}/api/products?channel=shop&category=Decorative`)
      .then((response) => response.ok ? response.json() as Promise<RelatedShopProduct[]> : Promise.reject(new Error("Related products unavailable")))
      .then((products) => {
        if (active) {
          setRelatedShopProducts(products.filter((item) => item.slug && item.price != null && item.price > 0).slice(0, 3));
        }
      })
      .catch(() => {
        if (active) setRelatedShopProducts([]);
      });
    return () => {
      active = false;
    };
  }, [product?.category, product?.isShopItem]);

  const isShopItem = !!product?.isShopItem;
  const isUpcoming = product?.isUpcoming === true;
  const isOrnament = !!product && isOrnamentProduct(product.category, product.name);
  const storeProductName = product
    ? isOrnament ? englishOrnamentName(product.name) || "Ornamental ironwork" : product.name
    : "Product Details";
  const isOutOfStock = !isUpcoming && product?.inventoryQuantity != null && product.inventoryQuantity <= 0;
  const isSpanish = i18n.language.toLowerCase().startsWith("es");
  const pickupSlaLabel = product?.pickupSla ? pickupSlaLabels[product.pickupSla] : undefined;
  const localizedProductDescription = isOrnament
    ? product?.descriptionEn?.trim() || undefined
    : product?.descriptionEn || product?.descriptionEs
    ? (isSpanish ? (product.descriptionEs || product.descriptionEn) : (product.descriptionEn || product.descriptionEs))
    : product?.id === 53
    ? t(isSpanish ? "product.description_ornamental_floral_es" : "product.description_ornamental_floral_en")
    : product?.id === 54
      ? t(isSpanish ? "product.description_vinework_rosette_es" : "product.description_vinework_rosette_en")
      : product?.description ?? undefined;

  useSEO({
    title: product ? storeProductName : "Product Details",
    description: localizedProductDescription ?? undefined,
    seoSlug: product?.slug ? `catalog/${product.slug}` : slug ? `catalog/${slug}` : undefined,
    isUpcoming,
  });

  if (isLoading) {
    return <div className="min-h-screen bg-background pt-32 px-6"><div className="container mx-auto animate-pulse h-96 bg-card border border-border" /></div>;
  }
  if (!product) {
    return <div className="min-h-screen bg-background pt-32 px-6 text-center text-muted-foreground"><p>{t("common.no_image")}</p></div>;
  }

  const images = product.imageUrls ?? [];
  const backHref = isShopItem ? "/shop" : "/catalog";
  const ornamentSpecs = product.technicalSpecs;
  const ornamentDimensions = Object.entries(ornamentSpecs?.dimensions ?? {})
    .filter(([, value]) => typeof value === "number" && value > 0)
    .map(([key, value]) => `${translateOrnamentDetail(key)}: ${value} ${ornamentSpecs?.units ?? ""}`.trim());
  const ornamentMeasurements = (ornamentSpecs?.additionalMeasurements ?? [])
    .filter((measurement) => measurement.label.trim() && measurement.value.trim())
    .map((measurement) => `${translateOrnamentDetail(measurement.label)}: ${translateOrnamentDetail(measurement.value)}`);
  const ornamentDetailRows = [
    ...(ornamentSpecs?.pieceType ? [["Type", translateOrnamentDetail(ornamentSpecs.pieceType)] as const] : []),
    ...(ornamentDimensions.map((value) => ["Dimensions", value] as const)),
    ...(ornamentMeasurements.map((value) => ["Dimensions", value] as const)),
    ...(ornamentSpecs?.weight != null ? [["Weight", `${ornamentSpecs.weight} lbs`] as const] : []),
    ...(ornamentSpecs?.materials?.length ? [["Materials", translateOrnamentDetail(ornamentSpecs.materials.join(", "))] as const] : []),
    ...(ornamentSpecs?.finishes?.length ? [["Finishes", translateOrnamentDetail(ornamentSpecs.finishes.join(", "))] as const] : []),
  ];

  const handleAddToCart = () => {
    if (isUpcoming || isOutOfStock || !product.price || product.price <= 0) return;
    addItem({ id: `product-${product.id}`, productId: product.id, name: storeProductName, category: product.category, price: product.price, imageUrl: product.imageUrls?.[0], pickupOnly: product.pickupOnly, isUpcoming });
    trackEvent("product_added_to_cart", { product_id: product.id, category: product.category, placement: "product_detail" });
    setAdded(true);
    toast({ title: t("product.add_cart"), description: storeProductName });
    setTimeout(() => setAdded(false), 2500);
  };

  const handleQuickQuote = (e: React.FormEvent) => {
    e.preventDefault();
    setQuoteError("");
    if (!isQuoteAppointmentSelectionReady(appointmentSelection)) {
      setQuoteError(isSpanish ? "Elige un horario disponible o quita la propuesta para enviar sin horario." : "Choose an available time or remove the proposal to submit without a preferred time.");
      return;
    }
    createQuote.mutate({
      data: {
        projectType: isOrnament ? "Ornaments" : product.category,
        style: isOrnament ? translateOrnamentDetail(product.style) : product.style,
        material: isOrnament ? translateOrnamentDetail(product.material) : product.material,
        finish: isOrnament ? translateOrnamentDetail(product.finish) : product.finish,
        customerName: qName,
        customerEmail: qEmail.trim() || undefined,
        customerPhone: qPhone.trim() || undefined,
        notes: `Product reference: ${storeProductName}${qNote ? `\n${qNote}` : ""}\nPreferred contact: ${qContact}`,
        contactPreference: qContact,
        ...quoteAppointmentPayload(appointmentSelection),
      }
    }, {
      onSuccess: (response) => {
        if (!wasQuoteSubmissionFiltered(response)) {
          trackEvent("quote_submitted", { page_source: "product-detail", product: storeProductName }, {
            email: qEmail, phone: qPhone, transactionId: "id" in response ? response.id : undefined,
          });
        }
        setQuoteSubmitted(true);
      },
    });
  };

  return (
    <>
    <div className={`pt-32 pb-20 min-h-screen ${isOrnament ? "bg-wholesale-surface" : "bg-background"}`}>
      <div className="container mx-auto px-6 md:px-12">
        <Link href={backHref} className="inline-flex items-center gap-2 text-muted-foreground hover:text-primary transition-colors text-sm uppercase tracking-widest font-bold mb-10">
          <ArrowLeft className="w-4 h-4" /> {isShopItem ? t("product.back_shop") : t("product.back_catalog")}
        </Link>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-16">
          {/* Images */}
          <div className="space-y-4">
            <div className={`aspect-[4/5] border border-border relative overflow-hidden ${isOrnament ? "bg-wholesale-surface" : "bg-card"}`}>
              {images[activeImg] ? (
                <ImagePreview
                  src={images[activeImg]}
                  alt={englishImageAlt(product)}
                  descriptionEn={englishImageAlt(product)}
                  className="absolute inset-0 h-full w-full"
                  imageClassName={isOrnament ? "object-contain p-4" : undefined}
                />
              ) : (
                <div className="absolute inset-0 flex items-center justify-center text-muted-foreground/30 font-display text-4xl font-bold uppercase">IT</div>
              )}
            </div>
            {images.length > 1 && (
              <div className="grid grid-cols-4 gap-3">
                {images.map((img, idx) => (
                  <button key={idx} onClick={() => setActiveImg(idx)}
                    className={`aspect-square bg-card border overflow-hidden transition-all ${idx === activeImg ? "border-primary ring-1 ring-primary/50" : "border-border hover:border-primary/50"}`}>
                    <img
                      src={img}
                      alt={englishImageAlt(product)}
                      width={240}
                      height={240}
                      loading="lazy"
                      decoding="async"
                      className={`w-full h-full ${isOrnament ? "object-contain bg-wholesale-surface p-1" : "object-cover"}`}
                    />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Details */}
          <div className="flex flex-col">
            <div className="mb-8 border-b border-border pb-8">
              <div className="text-primary text-sm font-bold uppercase tracking-widest mb-4 flex items-center gap-2">
                {isOrnament ? "Ornaments" : product.category} <ChevronRight className="w-3 h-3 text-muted-foreground" /> {translateOrnamentDetail(product.style)}
              </div>
              <h1 className="mb-4 font-sans text-4xl font-semibold normal-case leading-tight tracking-[-0.03em] md:text-5xl">{storeProductName}</h1>
               {isShopItem && !isUpcoming && (
                 <div className="text-3xl font-bold">
                   {isOutOfStock
                     ? t("shop.out_of_stock")
                     : product.price ? `$${product.price.toLocaleString()}` : product.pricePerFt ? `$${product.pricePerFt} per foot` : "—"}
                </div>
              )}
               {isUpcoming && (
                 <div className="border border-primary/30 bg-primary/5 p-4" data-testid="product-coming-soon">
                   <div className="text-primary text-sm font-bold uppercase tracking-widest">
                     {t("product.coming_soon")}
                   </div>
                   <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                     {t("product.coming_soon_description")}
                   </p>
                 </div>
               )}
              {isShopItem && product.sku && (
                <div className="mt-3 inline-flex items-center gap-2 text-xs uppercase tracking-widest text-muted-foreground">
                  <span>{t("product.sku")}:</span>
                  <span className="font-bold text-foreground">{product.sku}</span>
                </div>
              )}
              {!isShopItem && (
                <div className="inline-flex items-center gap-2 border border-primary/30 text-primary text-xs font-bold uppercase tracking-widest px-3 py-1.5">
                  <CalendarCheck className="w-3.5 h-3.5" /> {t("product.price_after_visit")}
                </div>
              )}
            </div>

            <div className={`prose max-w-none mb-8 text-muted-foreground ${isOrnament ? "" : "prose-invert"}`}>
              <p className="text-base leading-relaxed">
                {localizedProductDescription || (isOrnament
                  ? "The English product description is being prepared."
                  : "Premium architectural ironwork fabricated in Clearwater, FL. Built to exact specifications with generational durability.")}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-y-5 mb-10">
              <div>
                <span className="block text-xs text-muted-foreground uppercase tracking-widest mb-1">{t("product.specs_material")}</span>
                <span className="font-bold text-foreground">{isOrnament ? translateOrnamentDetail(product.material) : product.material}</span>
              </div>
              <div>
                <span className="block text-xs text-muted-foreground uppercase tracking-widest mb-1">{t("product.specs_finish")}</span>
                <span className="font-bold text-foreground">{isOrnament ? translateOrnamentDetail(product.finish || "Powder Coated") : product.finish || "Powder Coated"}</span>
              </div>
              <div>
                <span className="block text-xs text-muted-foreground uppercase tracking-widest mb-1">{t("product.specs_style")}</span>
                <span className="font-bold text-foreground">{translateOrnamentDetail(product.style)}</span>
              </div>
              {product.specs && (
                <div className="col-span-2">
                  <span className="block text-xs text-muted-foreground uppercase tracking-widest mb-1">{t("product.specs_specs")}</span>
                  <span className="font-bold text-foreground text-sm">{englishProductSpecs(product.specs)}</span>
                </div>
              )}
            </div>

            {isOrnament && ornamentDetailRows.length > 0 && (
              <section className="mb-10 border-y border-border py-6" data-testid="ornament-product-details">
                <h2 className="mb-4 text-xs font-bold uppercase tracking-widest">Ornament details</h2>
                <dl className="grid grid-cols-1 gap-x-6 gap-y-4 text-sm sm:grid-cols-2">
                  {ornamentDetailRows.map(([label, value], index) => (
                    <div key={`${label}-${index}`}>
                      <dt className="text-xs text-muted-foreground">{label}</dt>
                      <dd className="mt-1 font-medium text-foreground">{value}</dd>
                    </div>
                  ))}
                </dl>
              </section>
            )}

            {isShopItem && (product.sku || product.brand || product.productType || product.condition || product.availability || product.gtin || product.mpn) && (
              <div className="border-t border-border pt-6 mb-8">
                <div className="text-primary text-xs uppercase tracking-widest font-bold mb-4">
                  {t("product.product_details")}
                </div>
                <div className="grid grid-cols-2 gap-x-6 gap-y-5 text-sm">
                  {product.sku && (
                    <div>
                      <span className="block text-[10px] text-muted-foreground uppercase tracking-widest mb-1">{t("product.sku")}</span>
                      <span className="font-bold text-foreground break-all">{product.sku}</span>
                    </div>
                  )}
                  {product.brand && (
                    <div>
                      <span className="block text-[10px] text-muted-foreground uppercase tracking-widest mb-1">{t("product.brand")}</span>
                      <span className="font-bold text-foreground">{product.brand}</span>
                    </div>
                  )}
                  {product.productType && (
                    <div>
                      <span className="block text-[10px] text-muted-foreground uppercase tracking-widest mb-1">{t("product.product_type")}</span>
                      <span className="font-bold text-foreground">{product.productType}</span>
                    </div>
                  )}
                  {product.condition && (
                    <div>
                      <span className="block text-[10px] text-muted-foreground uppercase tracking-widest mb-1">{t("product.condition")}</span>
                      <span className="font-bold text-foreground">{t(`product.condition_${product.condition}`, { defaultValue: product.condition })}</span>
                    </div>
                  )}
                   {product.availability && !isUpcoming && (
                    <div>
                      <span className="block text-[10px] text-muted-foreground uppercase tracking-widest mb-1">{t("product.availability")}</span>
                      <span className="font-bold text-foreground">{t(`product.availability_${product.availability}`, { defaultValue: product.availability })}</span>
                    </div>
                  )}
                  {product.gtin && (
                    <div>
                      <span className="block text-[10px] text-muted-foreground uppercase tracking-widest mb-1">{t("product.gtin")}</span>
                      <span className="font-bold text-foreground">{product.gtin}</span>
                    </div>
                  )}
                  {product.mpn && (
                    <div>
                      <span className="block text-[10px] text-muted-foreground uppercase tracking-widest mb-1">{t("product.mpn")}</span>
                      <span className="font-bold text-foreground">{product.mpn}</span>
                    </div>
                  )}
                </div>
              </div>
            )}

             {isShopItem && !isUpcoming && (
               productReviews.length > 0 && (
               <section className="border-t border-border pt-6 mb-8" data-testid="product-reviews">
                 <div className="flex items-center justify-between gap-4">
                   <div>
                     <div className="text-primary text-xs uppercase tracking-widest font-bold">
                       {isSpanish ? "Reseñas del producto" : "Product reviews"}
                     </div>
                     <h2 className="mt-2 font-display text-2xl font-bold tracking-tight">
                       {isSpanish ? "Lo que dicen los clientes" : "What customers say"}
                     </h2>
                   </div>
                   <div className="flex items-center gap-1 text-primary" aria-label={isSpanish ? "Reseñas verificadas" : "Verified reviews"}>
                     <Star className="h-4 w-4 fill-current" />
                     <span className="text-xs font-bold uppercase tracking-widest">
                       {isSpanish ? "Verificadas" : "Verified"}
                     </span>
                   </div>
                 </div>
                 <div className="mt-5 grid gap-4 md:grid-cols-2">
                   {productReviews.map((review) => (
                     <article key={review.id} className="border border-border bg-card p-5">
                       <div className="flex items-center gap-1 text-primary">
                         {Array.from({ length: Math.min(5, Math.max(0, review.rating)) }).map((_, index) => (
                           <Star key={index} className="h-3.5 w-3.5 fill-current" />
                         ))}
                       </div>
                       <blockquote className="mt-4 text-sm leading-6 text-muted-foreground">“{review.reviewText}”</blockquote>
                       <div className="mt-5 flex items-center justify-between gap-3 border-t border-border pt-3 text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                         <span>{review.customerName}</span>
                         <time dateTime={review.createdAt}>
                           {new Date(review.createdAt).toLocaleDateString(isSpanish ? "es-US" : "en-US", { month: "short", year: "numeric" })}
                         </time>
                       </div>
                     </article>
                   ))}
                 </div>
               </section>
               )
             )}

             {isShopItem && !isUpcoming && (
              <div className="border-t border-border pt-6 mb-8">
                  <div className="flex items-center gap-2 text-primary text-xs uppercase tracking-widest font-bold mb-4">
                    <Truck className="w-4 h-4" /> {product.pickupOnly ? "Workshop pickup" : "Shipping information"}
                </div>
                {product.pickupOnly ? (
                  <>
                  <p className="text-sm text-muted-foreground">
                    Request the item online, then coordinate a pickup time at the Iron Transformation workshop. Payment is made when you collect it; no delivery address or shipping fee is required.
                  </p>
                  {pickupSlaLabel && (
                    <p className="mt-2 text-sm font-medium text-foreground" data-testid="pickup-sla">
                      {isSpanish ? `Plazo de recogida: ${pickupSlaLabel.es}.` : `Pickup ready: ${pickupSlaLabel.en}.`}
                    </p>
                  )}
                  </>
                ) : <div className="grid grid-cols-2 gap-y-4 text-sm">
                  {product.shippingPackageType && (
                    <div>
                      <span className="block text-[10px] text-muted-foreground uppercase tracking-widest mb-1">Package</span>
                      <span className="font-bold">{product.shippingPackageType.replace(/-/g, " ")}</span>
                    </div>
                  )}
                  {product.shippingWeightOz != null && (
                    <div>
                      <span className="block text-[10px] text-muted-foreground uppercase tracking-widest mb-1">Packed weight</span>
                      <span className="font-bold">{product.shippingWeightOz} oz</span>
                    </div>
                  )}
                  {(product.shippingLengthIn != null || product.shippingWidthIn != null || product.shippingHeightIn != null) && (
                    <div className="col-span-2">
                      <span className="block text-[10px] text-muted-foreground uppercase tracking-widest mb-1">Package dimensions</span>
                      <span className="font-bold">
                        {[product.shippingLengthIn, product.shippingWidthIn, product.shippingHeightIn].map((value) => value ?? "—").join(" × ")} in
                      </span>
                    </div>
                  )}
                </div>}
                {!product.pickupOnly && <p className="text-xs text-muted-foreground mt-4">
                  Shipping is prepared by our team for delivery within Florida. The carrier and tracking number are provided after your order ships.
                </p>}
              </div>
            )}

            {/* SHOP ITEM: Add to Cart */}
             {isShopItem && !isUpcoming && (
              <div className="mt-auto space-y-4">
                <ProductPromotionTools
                  name={storeProductName}
                  description={localizedProductDescription}
                  price={product.price}
                  imageUrl={images[activeImg] || images[0]}
                  pickupOnly={product.pickupOnly}
                />
                <div className="flex gap-4">
                  <Button onClick={handleAddToCart} disabled={isOutOfStock}
                    className={`flex-1 h-16 rounded-none uppercase tracking-widest text-base font-bold transition-all ${
                      added ? "bg-primary/20 text-primary border border-primary" : "bg-primary hover:bg-primary/90 text-primary-foreground"
                    }`}>
                    {isOutOfStock
                      ? t("shop.out_of_stock")
                      : added
                      ? <span className="flex items-center gap-2"><Check className="w-5 h-5" /> {t("product.added")}</span>
                      : <span className="flex items-center gap-2"><ShoppingCart className="w-5 h-5" /> {t("product.add_cart")}</span>}
                  </Button>
                  <Link href="/cart" className="inline-flex">
                    <Button variant="outline" className="h-16 w-16 rounded-none border-border" title="View cart">
                      <ArrowRight className="w-5 h-5" />
                    </Button>
                  </Link>
                </div>
                <div className="flex items-center justify-center gap-2 text-sm text-muted-foreground">
                   <Check className="w-4 h-4 text-primary" /> {product.pickupOnly ? "Pickup at workshop" : t("product.ships_florida")}
                </div>
              </div>
            )}

             {!isShopItem && relatedShopProducts.length > 0 && (
               <section className="mt-8 border-t border-border pt-6" data-testid="door-cross-sell">
                 <div className="text-primary text-xs uppercase tracking-widest font-bold">
                   {isSpanish ? "Completa la entrada" : "Complete the entry"}
                 </div>
                 <h2 className="mt-2 font-display text-2xl font-bold tracking-tight">
                   {isSpanish ? "Detalles ornamentales del taller" : "Hand-forged details from the shop"}
                 </h2>
                 <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                   {isSpanish
                     ? "Explora piezas reales del catálogo que pueden acompañar tu puerta. La disponibilidad y el precio se muestran desde la tienda."
                     : "Explore real catalog pieces that can complement your door. Availability and pricing come directly from the shop."}
                 </p>
                 <div className="mt-5 grid gap-3 sm:grid-cols-3">
                   {relatedShopProducts.map((item) => (
                     <Link key={item.id} href={`/catalog/${item.slug}`} className="group border border-border bg-card transition-colors hover:border-primary/60">
                       {item.imageUrls[0] && (
                         <img src={item.imageUrls[0]} alt={englishImageAlt(item)} className="aspect-square w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]" />
                       )}
                       <div className="p-3">
                         <div className="text-sm font-bold leading-tight">{item.name}</div>
                         <div className="mt-2 flex items-center justify-between gap-2 text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                           <span>${item.price?.toLocaleString()}</span>
                           <span className="text-primary">{isSpanish ? "Ver" : "View"} <ChevronRight className="inline h-3 w-3" /></span>
                         </div>
                       </div>
                     </Link>
                   ))}
                 </div>
               </section>
             )}

             {isUpcoming && (
               <div className="mt-auto border border-primary/30 bg-primary/5 p-6" data-testid="product-coming-soon-explanation">
                 <div className="text-xs uppercase tracking-widest font-bold text-primary">{t("product.coming_soon")}</div>
                 <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{t("product.coming_soon_description")}</p>
               </div>
             )}

            {/* LARGE PROJECT: Quick Quote Form */}
            {!isShopItem && (
              <div className="mt-auto">
                {quoteSubmitted ? (
                  <div className="border border-primary/30 bg-primary/5 p-6 text-center space-y-3">
                    <div className="w-12 h-12 bg-primary/20 flex items-center justify-center mx-auto">
                      <Check className="w-6 h-6 text-primary" />
                    </div>
                    <h3 className="font-display font-bold uppercase tracking-tight text-xl">{t("product.success_title")}</h3>
                    <p className="text-sm text-muted-foreground">{t("product.success_sub")}</p>
                    <QuoteSubmissionSummary
                      className="text-left"
                      appointmentSelection={appointmentSelection}
                      items={[
                        { label: isSpanish ? "Producto de referencia" : "Product reference", value: storeProductName },
                        { label: isSpanish ? "Tipo de proyecto" : "Project type", value: isOrnament ? "Ornaments" : product.category },
                        { label: isSpanish ? "Estilo" : "Style", value: isOrnament ? translateOrnamentDetail(product.style) : product.style },
                        { label: isSpanish ? "Material" : "Material", value: isOrnament ? translateOrnamentDetail(product.material) : product.material },
                        { label: isSpanish ? "Acabado" : "Finish", value: isOrnament ? translateOrnamentDetail(product.finish) : product.finish },
                        { label: isSpanish ? "Ciudad del proyecto" : "Project city", value: qNote },
                        { label: isSpanish ? "Nombre" : "Name", value: qName },
                        { label: isSpanish ? "Correo electrónico" : "Email", value: qEmail },
                        { label: isSpanish ? "Teléfono" : "Phone", value: qPhone },
                        {
                          label: isSpanish ? "Preferencia de contacto" : "Preferred contact",
                          value: qContact === "call"
                            ? (isSpanish ? "Llamada telefónica" : "Phone call")
                            : (isSpanish ? "Correo electrónico" : "Email"),
                        },
                      ]}
                      images={images[activeImg] ? [{ src: images[activeImg], alt: englishImageAlt(product) }] : []}
                    />
                    <button onClick={() => setLocation("/")} className="text-xs text-primary hover:underline uppercase tracking-widest font-bold">
                      {t("product.success_back")}
                    </button>
                  </div>
                ) : (
                  <form onSubmit={handleQuickQuote} className="border border-border bg-card p-6 space-y-4">
                    <div>
                      <div className="text-xs uppercase tracking-widest font-bold text-muted-foreground mb-1">{t("product.quick_quote_title")}</div>
                      <p className="text-xs text-muted-foreground">{t("product.quick_quote_sub")}</p>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <Input required placeholder={t("product.form_name")} value={qName} onChange={(e) => setQName(e.target.value)}
                        className="h-11 bg-background border-border rounded-none focus-visible:ring-primary text-sm" />
                      {qContact === "call" ? (
                        <Input required minLength={7} maxLength={40} type="tel" autoComplete="tel" placeholder={t("product.form_phone")} value={qPhone} onChange={(e) => setQPhone(e.target.value)}
                          className="h-11 bg-background border-border rounded-none focus-visible:ring-primary text-sm" />
                      ) : (
                        <Input required maxLength={254} type="email" autoComplete="email" placeholder={t("product.form_email")} value={qEmail} onChange={(e) => setQEmail(e.target.value)}
                          className="h-11 bg-background border-border rounded-none focus-visible:ring-primary text-sm" />
                      )}
                      <input placeholder={t("product.form_city")} value={qNote} onChange={(e) => setQNote(e.target.value)}
                        className="h-11 px-3 bg-background border border-border text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary" />
                    </div>
                    <div className="flex gap-3">
                      {[
                        { id: "call" as const, icon: Phone, label: t("product.contact_call") },
                        { id: "email" as const, icon: Mail, label: t("product.contact_email") },
                      ].map(({ id: cid, icon: Icon, label }) => (
                        <button key={cid} type="button" onClick={() => setQContact(cid)}
                          className={`flex-1 flex items-center justify-center gap-2 h-10 border text-xs font-bold uppercase tracking-widest transition-colors ${
                            qContact === cid ? "border-primary bg-primary/10 text-primary" : "border-border text-muted-foreground hover:border-primary/50"
                          }`}>
                          <Icon className="w-3.5 h-3.5" /> {label}
                        </button>
                      ))}
                    </div>
                    <QuoteAppointmentChoice
                      compact
                      selection={appointmentSelection}
                      onChange={setAppointmentSelection}
                    />
                    {quoteError && <p className="text-xs font-semibold text-destructive" role="alert">{quoteError}</p>}
                     <Button type="submit" disabled={createQuote.isPending || !isQuoteAppointmentSelectionReady(appointmentSelection)}
                      className="w-full h-12 rounded-none bg-primary hover:bg-primary/90 text-primary-foreground uppercase tracking-widest font-bold text-sm">
                      {createQuote.isPending
                        ? <span className="flex items-center gap-2"><Loader2 className="w-4 h-4 animate-spin" /> {t("product.submitting")}</span>
                        : <span className="flex items-center gap-2"><MessageSquare className="w-4 h-4" /> {t("product.submit_quote")}</span>}
                    </Button>
                  </form>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
    <CatalogCrossReferences sourceType="product" sourceSlug={product.slug} />
    </>
  );
}
