import { englishImageAlt } from "@/lib/englishImageAlt";
import { useState } from "react";
import { Link } from "wouter";
import {
  getGetWholesaleAdminQueryKey,
  getListOrnamentTechnicalSheetsQueryKey,
  useGetWholesaleAdmin,
  useListOrnamentTechnicalSheets,
  useListProducts,
  type OrnamentTechnicalSheet,
  type Product,
} from "@workspace/api-client-react";
import { useCart } from "@/context/CartContext";
import { useToast } from "@/hooks/use-toast";
import { ShoppingCart, Check, ArrowRight, Search, Package } from "lucide-react";
import { Input } from "@/components/ui/input";
import { useTranslation } from "react-i18next";
import { useSEO } from "@/hooks/useSEO";
import { productPath } from "@/lib/seoPaths";
import { trackEvent } from "@/lib/analytics";
import ShopOrnamentSheetPreviewDialog from "@/components/admin/ShopOrnamentSheetPreviewDialog";
import ShopProductPreviewDialog from "@/components/admin/ShopProductPreviewDialog";
import { englishOrnamentName, translateOrnamentDetail } from "@/lib/ornamentEnglish";

function isOrnamentProduct(product: Pick<Product, "category" | "name">) {
  return /ornament|ornamental|medallion|rosette|scroll/i.test(`${product.category} ${product.name}`);
}

export default function Shop({ previewMode = false }: { previewMode?: boolean }) {
  const translation = useTranslation();
  const t = previewMode ? translation.i18n.getFixedT("en") : translation.t;
  useSEO({
    title: previewMode ? "Private Store Preview" : "Shop the Collection",
    description: "Shop Iron Transformation's ready-to-order collection of premium ironwork, designed and fabricated in Florida.",
    noindex: previewMode,
  });
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [addedIds, setAddedIds] = useState<Set<number>>(new Set());
  const [selectedSheet, setSelectedSheet] = useState<OrnamentTechnicalSheet | null>(null);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const { addItem } = useCart();
  const { toast } = useToast();

  const productsQuery = useListProducts({
    channel: "shop",
    ...(previewMode ? { includeInactive: true } : {}),
  });
  const ornamentSheetsQuery = useListOrnamentTechnicalSheets({
    query: { enabled: previewMode, queryKey: getListOrnamentTechnicalSheetsQueryKey() },
  });
  const wholesaleAdminQuery = useGetWholesaleAdmin({
    query: { enabled: previewMode, queryKey: getGetWholesaleAdminQueryKey() },
  });
  const allProducts = productsQuery.data;
  const isLoading = productsQuery.isLoading || (previewMode && ornamentSheetsQuery.isLoading);

  const products = allProducts?.filter((p) => {
    if (search && !p.name.toLowerCase().includes(search.toLowerCase())) return false;
    if (category && p.category !== category) return false;
    return true;
  });

  const linkedProductIds = new Set((allProducts ?? []).map((product) => product.id));
  const wholesaleVariants = wholesaleAdminQuery.data?.variants ?? [];
  const previewSheets = previewMode
    ? (ornamentSheetsQuery.data ?? []).filter((sheet) => {
        if (sheet.relatedProductId != null && linkedProductIds.has(sheet.relatedProductId)) return false;
        if (search && ![sheet.name, sheet.internalCode, sheet.pieceType, ...(sheet.materials ?? [])]
          .some((value) => value?.toLowerCase().includes(search.toLowerCase()))) return false;
        if (category && category !== "Ornamentos") return false;
        return true;
      })
    : [];
  const shopCategories = [...new Set([
    ...(allProducts ?? []).map((product) => product.category),
    ...(previewSheets.length ? ["Ornamentos"] : []),
  ])];

  const handleAdd = (e: React.MouseEvent, p: NonNullable<typeof products>[0]) => {
    e.preventDefault();
    e.stopPropagation();
    if (previewMode) return;
    const isOutOfStock = !p.isUpcoming && p.inventoryQuantity != null && p.inventoryQuantity <= 0;
    if (p.isUpcoming || !p.price || p.price <= 0 || isOutOfStock) return;
    const productName = isOrnamentProduct(p) ? englishOrnamentName(p.name) || "Ornamental ironwork" : p.name;
    addItem({ id: `product-${p.id}`, productId: p.id, name: productName, category: p.category, price: p.price, imageUrl: p.imageUrls?.[0], pickupOnly: p.pickupOnly, isUpcoming: p.isUpcoming });
    trackEvent("product_added_to_cart", { product_id: p.id, category: p.category, placement: "shop_grid" });
    setAddedIds((prev) => new Set(prev).add(p.id));
    toast({ title: t("shop.title_1"), description: productName });
    setTimeout(() => setAddedIds((prev) => { const s = new Set(prev); s.delete(p.id); return s; }), 2000);
  };

  return (
    <div className={`${previewMode ? "pt-8 pb-12 min-h-0" : "pt-32 pb-20 min-h-screen"} bg-wholesale-surface`} data-shop-preview={previewMode || undefined}>
      <div className="container mx-auto px-6 md:px-12">
        {/* Header */}
        <div className="mb-12">
          <div className="text-primary text-xs font-bold uppercase tracking-widest mb-4">{t("shop.label")}</div>
          <h1 className="text-4xl sm:text-5xl md:text-7xl font-display font-bold uppercase tracking-tighter mb-6">
            {t("shop.title_1")}<br />{t("shop.title_2")}
          </h1>
          <p className="text-muted-foreground text-xl max-w-2xl font-light">{t("shop.subtitle")}</p>
        </div>

        {/* Banner: large projects */}
        <div className="flex flex-col gap-4 bg-wholesale-surface border border-border p-5 mb-10 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="text-xs font-bold uppercase tracking-widest text-muted-foreground mb-1">{t("shop.banner_large")}</div>
            <div className="text-sm text-foreground">{t("shop.banner_sub")}</div>
          </div>
          {previewMode ? (
            <>
              <span className="min-h-11 w-full shrink-0 inline-flex items-center justify-center gap-2 bg-primary/70 text-primary-foreground px-5 py-2.5 text-xs font-bold uppercase tracking-widest sm:w-auto">
                {t("shop.banner_btn")} <ArrowRight className="w-4 h-4" />
              </span>
              <span className="min-h-11 w-full shrink-0 inline-flex items-center justify-center gap-2 border border-border px-5 py-2.5 text-xs font-bold uppercase tracking-widest text-muted-foreground sm:w-auto">
                {t("shop.wholesale_link", { defaultValue: "Wholesale ornaments" })} <ArrowRight className="w-4 h-4" />
              </span>
            </>
          ) : (
            <>
              <Link href="/catalog" className="min-h-11 w-full shrink-0 inline-flex items-center justify-center gap-2 bg-primary text-primary-foreground px-5 py-2.5 text-xs font-bold uppercase tracking-widest hover:bg-primary/90 transition-colors sm:w-auto">
                {t("shop.banner_btn")} <ArrowRight className="w-4 h-4" />
              </Link>
              <Link href="/wholesale" className="min-h-11 w-full shrink-0 inline-flex items-center justify-center gap-2 border border-border px-5 py-2.5 text-xs font-bold uppercase tracking-widest hover:text-primary transition-colors sm:w-auto" data-testid="link-shop-wholesale">
                {t("shop.wholesale_link", { defaultValue: "Wholesale ornaments" })} <ArrowRight className="w-4 h-4" />
              </Link>
            </>
          )}
        </div>

        {/* Filters */}
        <div className="mb-10 grid grid-cols-1 gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,0.55fr)] sm:items-center">
          <div className="relative flex-1">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              placeholder={t("shop.filter_search")}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-11 h-12 bg-wholesale-surface border-border rounded-none focus-visible:ring-primary text-base"
            />
          </div>
          <select
            value={category}
             onChange={(e) => {
               setCategory(e.target.value);
               if (e.target.value && !previewMode) trackEvent("catalog_filter_used", { filter: "category", value: e.target.value, page_source: "shop" });
             }}
            className="h-12 w-full min-w-0 px-4 bg-wholesale-surface border border-border rounded-none text-foreground text-xs font-bold uppercase tracking-widest focus:outline-none focus:border-primary"
          >
            <option value="">{t("shop.filter_cat_all")}</option>
            {shopCategories.map((c) => <option key={c} value={c}>{c === "Ornamentos" ? "Ornaments" : c}</option>)}
          </select>
          {(search || category) && (
            <button onClick={() => { setSearch(""); setCategory(""); }}
              className="min-h-11 justify-self-start px-2 text-left text-xs text-primary hover:underline uppercase tracking-widest font-bold sm:col-span-2">
              {t("shop.filter_clear")}
            </button>
          )}
        </div>

        {/* Grid */}
        {isLoading ? (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="aspect-square bg-card animate-pulse border border-border" />
            ))}
          </div>
        ) : productsQuery.isError ? (
          <div className="border border-border bg-wholesale-surface p-8 text-center">
            <p className="text-sm text-muted-foreground">The store products could not be loaded.</p>
            <button type="button" onClick={() => void productsQuery.refetch()} className="mt-4 min-h-11 border border-border px-4 text-xs font-bold uppercase tracking-widest hover:border-primary">
              Try again
            </button>
          </div>
              ) : previewMode && ornamentSheetsQuery.isError && !products?.length ? (
          <div className="border border-border bg-wholesale-surface p-8 text-center">
            <p className="text-sm text-muted-foreground">Saved ornament sheets could not be loaded.</p>
            <button type="button" onClick={() => void ornamentSheetsQuery.refetch()} className="mt-4 min-h-11 border border-border px-4 text-xs font-bold uppercase tracking-widest hover:border-primary">
              Retry ornaments
            </button>
          </div>
        ) : !products?.length && !previewSheets.length ? (
          <div className="py-24 text-center border border-border bg-card">
            <Package className="w-12 h-12 mx-auto mb-4 text-muted-foreground/30" />
            <p className="text-muted-foreground text-lg mb-2">{t("shop.empty_title")}</p>
            <p className="text-muted-foreground/60 text-sm">{t("shop.empty_sub")}</p>
          </div>
        ) : (
          <>
          {!!products?.length || (previewMode && previewSheets.length > 0) ? <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
            {products?.map((p) => {
              const ornament = isOrnamentProduct(p);
              const productName = ornament ? englishOrnamentName(p.name) || "Ornamental ironwork" : p.name;
              const englishNamePending = ornament && !englishOrnamentName(p.name);
              const card = (
                <>
                <div className={`aspect-square relative overflow-hidden ${ornament ? "bg-wholesale-surface" : "bg-secondary/30"}`}>
                  {previewMode && (
                    <span className={`absolute left-3 top-3 z-10 border px-2 py-1 text-[9px] font-bold uppercase tracking-widest ${
                      p.isActive
                        ? "border-primary/30 bg-background/90 text-primary"
                        : "border-border bg-background/95 text-muted-foreground"
                    }`}>
                      {p.isActive ? "Active in store" : "Draft · private"}
                    </span>
                  )}
                  {p.imageUrls?.[0] ? (
                    <img
                      src={p.imageUrls[0]}
                      alt={englishImageAlt({ ...p, name: productName })}
                      width={1200}
                      height={1200}
                      loading="lazy"
                      decoding="async"
                      className={`absolute inset-0 h-full w-full transition-transform duration-500 group-hover:scale-105 ${ornament ? "object-contain p-3" : "object-cover"}`}
                    />
                  ) : (
                    <div className="absolute inset-0 flex items-center justify-center text-muted-foreground/20 font-display text-3xl font-bold uppercase">IT</div>
                  )}
                </div>
                <div className="p-4 flex flex-col flex-1 bg-wholesale-surface">
                  <div className="text-[10px] uppercase tracking-widest text-muted-foreground mb-1">{ornament ? "Ornaments" : p.category}</div>
                  <h3 className="mb-3 flex-1 font-sans text-base font-semibold normal-case leading-snug tracking-[-0.01em]">{productName}</h3>
                  {previewMode && englishNamePending && <span className="mb-3 text-[10px] font-semibold text-muted-foreground">English store name needs review</span>}
                   {p.isUpcoming && (
                     <div className="mb-3 border border-primary/30 bg-primary/5 px-3 py-2" data-testid={`status-coming-soon-${p.id}`}>
                       <div className="text-[10px] font-bold uppercase tracking-widest text-primary">
                         {t("shop.coming_soon")}
                       </div>
                       <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                         {t("shop.coming_soon_description")}
                       </p>
                     </div>
                   )}
                  <div className="flex items-center justify-between gap-2 mt-auto">
                     <span className="text-lg font-bold text-foreground" data-testid={`price-or-status-${p.id}`}>
                       {p.isUpcoming
                         ? t("shop.coming_soon")
                         : p.inventoryQuantity != null && p.inventoryQuantity <= 0
                           ? t("shop.out_of_stock")
                           : p.price ? `$${p.price.toLocaleString()}` : p.pricePerFt ? `$${p.pricePerFt}/ft` : "—"}
                    </span>
                      {previewMode ? (
                        <span className="shrink-0 text-xs font-semibold text-primary">View details</span>
                      ) : !p.isUpcoming && (
                       <button
                          type="button"
                         onClick={(e) => handleAdd(e, p)}
                          disabled={previewMode || !p.price || p.price <= 0 || (p.inventoryQuantity != null && p.inventoryQuantity <= 0)}
                         className={`h-11 w-11 shrink-0 flex items-center justify-center border transition-all active:scale-95 disabled:cursor-not-allowed disabled:opacity-40 ${
                           addedIds.has(p.id)
                             ? "border-primary bg-primary/20 text-primary"
                             : "border-border hover:border-primary hover:bg-primary/10 hover:text-primary text-muted-foreground"
                         }`}
                          title={previewMode ? "Vista previa: compras desactivadas" : !p.price || p.price <= 0 || (p.inventoryQuantity != null && p.inventoryQuantity <= 0) ? t("shop.out_of_stock") : t("product.add_cart")}
                           aria-label={`${previewMode ? "Vista previa" : !p.price || p.price <= 0 || (p.inventoryQuantity != null && p.inventoryQuantity <= 0) ? t("shop.out_of_stock") : t("product.add_cart")}: ${productName}`}
                       >
                         {addedIds.has(p.id) ? <Check className="w-4 h-4" /> : <ShoppingCart className="w-4 h-4" />}
                       </button>
                     )}
                  </div>
                </div>
                </>
              );
              return previewMode ? (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setSelectedProduct(p)}
                  className="group flex flex-col border border-border bg-wholesale-surface text-left transition-colors hover:border-primary/50"
                  data-testid={`shop-preview-product-${p.id}`}
                  aria-label={`View ${productName} details`}
                >
                  {card}
                </button>
              ) : (
                <Link key={p.id} href={productPath(p)} className="group flex flex-col bg-wholesale-surface border border-border hover:border-primary/50 transition-all">
                  {card}
                </Link>
              );
            })}
            {previewMode && previewSheets.map((sheet) => {
              const variant = wholesaleVariants.find((item) => item.technicalSheetId === sheet.id);
              const productName = variant?.name?.trim() || englishOrnamentName(sheet.name) || "English store name pending";
              const englishNamePending = productName === "English store name pending";
              return (
                <button
                  key={`sheet-${sheet.id}`}
                  type="button"
                  onClick={() => setSelectedSheet(sheet)}
                  className="group flex min-w-0 flex-col border border-border bg-wholesale-surface text-left transition-colors hover:border-primary/50"
                  data-testid={`shop-preview-ornament-${sheet.id}`}
                  aria-label={`View ${productName} details`}
                >
                  <div className="relative flex aspect-square items-center justify-center overflow-hidden bg-wholesale-surface p-3">
                    {sheet.imageUrls?.[0] ? (
                      <img src={sheet.imageUrls[0]} alt={productName} loading="lazy" className="h-full w-full object-contain transition-transform duration-300 group-hover:scale-[1.02]" />
                    ) : (
                      <Package className="h-10 w-10 text-muted-foreground/30" aria-hidden="true" />
                    )}
                    <span className="absolute left-2 top-2 border border-border bg-wholesale-surface px-2 py-1 text-[9px] font-bold uppercase tracking-widest text-muted-foreground">Private preview</span>
                  </div>
                  <div className="flex flex-1 flex-col p-4">
                    <span className="text-[10px] uppercase tracking-widest text-muted-foreground">{translateOrnamentDetail(sheet.pieceType || "Ornament")}</span>
                    <span className="mt-1 line-clamp-2 font-sans text-base font-semibold leading-snug">{productName}</span>
                    {englishNamePending && <span className="mt-2 text-[10px] font-semibold text-muted-foreground">English store name needs review</span>}
                    {sheet.internalCode && <span className="mt-2 font-mono text-[10px] text-muted-foreground">{sheet.internalCode}</span>}
                    <span className="mt-3 text-xs font-semibold text-primary">View product details</span>
                  </div>
                </button>
              );
            })}
          </div> : null}
          {previewMode && ornamentSheetsQuery.isError && (!!products?.length || previewSheets.length > 0) && (
            <div className="mt-8 border border-border bg-wholesale-surface p-5 text-sm text-muted-foreground">
              Saved ornament sheets could not be loaded.
              <button type="button" onClick={() => void ornamentSheetsQuery.refetch()} className="ml-3 min-h-11 border border-border px-4 text-xs font-bold uppercase tracking-widest hover:border-primary">
                Retry ornaments
              </button>
            </div>
          )}

          </>
        )}
      </div>
      <ShopOrnamentSheetPreviewDialog
        sheet={selectedSheet}
        displayName={wholesaleVariants.find((variant) => variant.technicalSheetId === selectedSheet?.id)?.name}
        displayDescription={wholesaleVariants.find((variant) => variant.technicalSheetId === selectedSheet?.id)?.description}
        open={selectedSheet !== null}
        onOpenChange={(open) => { if (!open) setSelectedSheet(null); }}
      />
      <ShopProductPreviewDialog product={selectedProduct} open={selectedProduct !== null} onOpenChange={(open) => { if (!open) setSelectedProduct(null); }} />
    </div>
  );
}
