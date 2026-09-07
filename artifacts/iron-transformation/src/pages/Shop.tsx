import { useState } from "react";
import { Link } from "wouter";
import { useListProducts } from "@workspace/api-client-react";
import { useCart } from "@/context/CartContext";
import { useToast } from "@/hooks/use-toast";
import { ShoppingCart, Check, ArrowRight, Search, Package } from "lucide-react";
import { Input } from "@/components/ui/input";
import { useTranslation } from "react-i18next";
import { useSEO } from "@/hooks/useSEO";
import { productPath } from "@/lib/seoPaths";
import { ImagePreview } from "@/components/ImagePreview";
import { trackEvent } from "@/lib/analytics";

export default function Shop() {
  const { t } = useTranslation();
  useSEO({
    title: "Shop the Collection",
    description: "Shop Iron Transformation's ready-to-order collection of premium ironwork, designed and fabricated in Florida.",
  });
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [addedIds, setAddedIds] = useState<Set<number>>(new Set());
  const { addItem } = useCart();
  const { toast } = useToast();

  const { data: allProducts, isLoading } = useListProducts({});

  const products = allProducts?.filter((p) => {
    const isShop = (p as any).isShopItem === true;
    if (!isShop) return false;
    if (search && !p.name.toLowerCase().includes(search.toLowerCase())) return false;
    if (category && p.category !== category) return false;
    return true;
  });

  const shopCategories = [...new Set((allProducts ?? []).filter((p) => (p as any).isShopItem).map((p) => p.category))];

  const handleAdd = (e: React.MouseEvent, p: NonNullable<typeof products>[0]) => {
    e.preventDefault();
    e.stopPropagation();
    if (!p.price) return;
    addItem({ id: `product-${p.id}`, productId: p.id, name: p.name, category: p.category, price: p.price, imageUrl: p.imageUrls?.[0], pickupOnly: p.pickupOnly });
    trackEvent("product_added_to_cart", { product_id: p.id, category: p.category, placement: "shop_grid" });
    setAddedIds((prev) => new Set(prev).add(p.id));
    toast({ title: t("shop.title_1"), description: p.name });
    setTimeout(() => setAddedIds((prev) => { const s = new Set(prev); s.delete(p.id); return s; }), 2000);
  };

  return (
    <div className="pt-32 pb-20 min-h-screen bg-background">
      <div className="container mx-auto px-6 md:px-12">
        {/* Header */}
        <div className="mb-12">
          <div className="text-primary text-xs font-bold uppercase tracking-widest mb-4">{t("shop.label")}</div>
          <h1 className="text-5xl md:text-7xl font-display font-bold uppercase tracking-tighter mb-6">
            {t("shop.title_1")}<br />{t("shop.title_2")}
          </h1>
          <p className="text-muted-foreground text-xl max-w-2xl font-light">{t("shop.subtitle")}</p>
        </div>

        {/* Banner: large projects */}
        <div className="flex items-center justify-between bg-card border border-border p-5 mb-10">
          <div>
            <div className="text-xs font-bold uppercase tracking-widest text-muted-foreground mb-1">{t("shop.banner_large")}</div>
            <div className="text-sm text-foreground">{t("shop.banner_sub")}</div>
          </div>
          <Link href="/catalog" className="shrink-0 inline-flex items-center gap-2 bg-primary text-primary-foreground px-5 py-2.5 text-xs font-bold uppercase tracking-widest hover:bg-primary/90 transition-colors">
            {t("shop.banner_btn")} <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        {/* Filters */}
        <div className="flex flex-col sm:flex-row gap-4 mb-10">
          <div className="relative flex-1">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              placeholder={t("shop.filter_search")}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-11 h-12 bg-card border-border rounded-none focus-visible:ring-primary"
            />
          </div>
          <select
            value={category}
             onChange={(e) => {
               setCategory(e.target.value);
               if (e.target.value) trackEvent("catalog_filter_used", { filter: "category", value: e.target.value, page_source: "shop" });
             }}
            className="h-12 px-4 bg-card border border-border rounded-none text-foreground text-xs font-bold uppercase tracking-widest focus:outline-none focus:border-primary min-w-[180px]"
          >
            <option value="">{t("shop.filter_cat_all")}</option>
            {shopCategories.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
          {(search || category) && (
            <button onClick={() => { setSearch(""); setCategory(""); }}
              className="text-xs text-primary hover:underline uppercase tracking-widest font-bold px-4">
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
        ) : !products?.length ? (
          <div className="py-24 text-center border border-border bg-card">
            <Package className="w-12 h-12 mx-auto mb-4 text-muted-foreground/30" />
            <p className="text-muted-foreground text-lg mb-2">{t("shop.empty_title")}</p>
            <p className="text-muted-foreground/60 text-sm">{t("shop.empty_sub")}</p>
          </div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
            {products.map((p) => (
              <Link key={p.id} href={productPath(p)} className="group flex flex-col bg-card border border-border hover:border-primary/50 transition-all">
                <div className="aspect-square relative overflow-hidden bg-secondary/30">
                  {p.imageUrls?.[0] ? (
                    <ImagePreview
                      src={p.imageUrls[0]}
                      alt={p.name}
                      className="absolute inset-0 h-full w-full"
                      imageClassName="transition-transform duration-500 group-hover:scale-105"
                      onTriggerClick={(event) => {
                        event.preventDefault();
                        event.stopPropagation();
                      }}
                    />
                  ) : (
                    <div className="absolute inset-0 flex items-center justify-center text-muted-foreground/20 font-display text-3xl font-bold uppercase">IT</div>
                  )}
                </div>
                <div className="p-4 flex flex-col flex-1">
                  <div className="text-[10px] uppercase tracking-widest text-muted-foreground mb-1">{p.category}</div>
                  <h3 className="text-sm font-bold uppercase tracking-tight leading-tight mb-3 flex-1">{p.name}</h3>
                  <div className="flex items-center justify-between gap-2 mt-auto">
                    <span className="text-lg font-bold text-foreground">
                      {p.price ? `$${p.price.toLocaleString()}` : p.pricePerFt ? `$${p.pricePerFt}/ft` : "—"}
                    </span>
                    <button
                      onClick={(e) => handleAdd(e, p)}
                      className={`w-9 h-9 flex items-center justify-center border transition-all ${
                        addedIds.has(p.id)
                          ? "border-primary bg-primary/20 text-primary"
                          : "border-border hover:border-primary hover:bg-primary/10 hover:text-primary text-muted-foreground"
                      }`}
                      title={t("product.add_cart")}
                    >
                      {addedIds.has(p.id) ? <Check className="w-4 h-4" /> : <ShoppingCart className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
