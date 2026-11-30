import { englishImageAlt } from "@/lib/englishImageAlt";
import { useState } from "react";
import { Link } from "wouter";
import { useListProducts } from "@workspace/api-client-react";
import { Button } from "@workspace/iron-transformation-design-system/components/ui/button";
import { Input } from "@workspace/iron-transformation-design-system/components/ui/input";
import { Search, ArrowRight, CalendarCheck, ShoppingBag, Download } from "lucide-react";
import { useSEO } from "@/hooks/useSEO";
import { useTranslation } from "react-i18next";
import { SERVICE_AREA_SUMMARY_EN } from "@workspace/service-area";
import { productPath } from "@/lib/seoPaths";
import { PRODUCT_CATALOG_DOWNLOADS } from "@/lib/productCatalogDownload";
import { ImagePreview } from "@/components/ImagePreview";
import { trackCatalogDownload, trackEvent } from "@/lib/analytics";

export default function Catalog() {
  const { t } = useTranslation();
  useSEO({
    title: "Custom Iron Railings, Gates & Doors – Project Catalog",
    description:
      `Browse our full range of custom iron railings, security gates, iron entry doors and fences — ${SERVICE_AREA_SUMMARY_EN.toLowerCase()} Every project starts with a free quote.`,
    canonical: "https://irontransformation.com/catalog",
  });

  const [search, setSearch] = useState("");
  const [category, setCategory] = useState<string>("");
  const [material, setMaterial] = useState<string>("");

  const { data: allProducts, isLoading } = useListProducts({
    search: search || undefined,
    category: category || undefined,
    material: material || undefined,
    channel: "catalog",
  });

  const products = allProducts;
  const categories = ["Railings", "Gates", "Fences", "Iron Doors"];
  const materials = ["Solid Iron", "Aluminum", "Steel"];
  const hasFilters = !!(search || category || material);

  return (
    <div className="pt-32 pb-20 min-h-screen bg-background">
      <div className="container mx-auto px-6 md:px-12">
        {/* Header */}
        <div className="mb-16">
          <div className="text-primary text-xs font-bold uppercase tracking-widest mb-4">{t("catalog.label")}</div>
          <h1 className="text-4xl sm:text-5xl md:text-7xl font-display font-bold uppercase tracking-tighter mb-6">{t("catalog.title")}</h1>
          <p className="text-muted-foreground text-xl max-w-2xl font-light">{t("catalog.subtitle")}</p>
        </div>

        <section
          className="mb-10 grid grid-cols-1 gap-5 md:grid-cols-2"
          data-testid="public-product-catalog-download"
        >
          {PRODUCT_CATALOG_DOWNLOADS.map((catalog) => (
            <article
              key={catalog.id}
              className="flex h-full min-w-0 flex-col justify-between gap-6 border border-primary/30 bg-card p-6"
              data-testid={`public-${catalog.id}-download`}
            >
              <div className="min-w-0">
                <p className="text-xs font-bold uppercase tracking-widest text-primary">
                  {t(`${catalog.pageTranslationPrefix}_eyebrow`)}
                </p>
                <h2 className="mt-2 text-xl font-display font-bold uppercase tracking-tight">
                  {t(`${catalog.pageTranslationPrefix}_title`)}
                </h2>
                <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">
                  {t(`${catalog.pageTranslationPrefix}_description`)}
                </p>
              </div>
              <Button
                asChild
                className="min-h-11 w-full justify-center rounded-none px-5 text-center text-xs font-bold leading-tight tracking-widest whitespace-normal sm:w-fit sm:justify-start"
                data-testid={`button-download-${catalog.id}`}
              >
                <a
                  href={catalog.href}
                  download={catalog.downloadName}
                  onClick={() => trackCatalogDownload(catalog.id)}
                >
                  <Download aria-hidden="true" />
                  {t(`${catalog.pageTranslationPrefix}_button`)}
                </a>
              </Button>
            </article>
          ))}
        </section>

        {/* Shop banner */}
        <div className="flex flex-col gap-4 bg-card border border-border p-5 mb-10 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <ShoppingBag className="w-5 h-5 text-primary" />
            <div>
              <div className="text-xs font-bold uppercase tracking-widest text-muted-foreground mb-0.5">{t("catalog.banner_title")}</div>
              <div className="text-sm text-foreground">{t("catalog.banner_sub")}</div>
            </div>
          </div>
          <Link href="/shop" className="min-h-11 w-full shrink-0 inline-flex items-center justify-center gap-2 border border-primary text-primary px-5 py-2.5 text-xs font-bold uppercase tracking-widest hover:bg-primary/10 transition-colors sm:w-auto">
            {t("catalog.banner_btn")} <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="mb-12 grid gap-5 border border-primary/30 bg-primary/5 p-6 md:grid-cols-[1fr_auto] md:items-center">
          <div>
            <div className="mb-1 text-xs font-bold uppercase tracking-widest text-primary">{t("catalog.bulk_label")}</div>
            <div className="text-lg font-display font-bold uppercase tracking-tight">{t("catalog.bulk_title")}</div>
            <div className="mt-2 max-w-2xl text-sm text-muted-foreground">{t("catalog.bulk_sub")}</div>
          </div>
          <Link href="/ornament-bulk-order" className="inline-flex min-h-11 w-full items-center justify-center gap-2 border border-primary px-5 py-3 text-xs font-bold uppercase tracking-widest text-primary transition-colors hover:bg-primary hover:text-primary-foreground md:w-auto">
            {t("catalog.bulk_btn")} <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        {/* Filters */}
        <div className="bg-card border border-border p-6 mb-12">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
            <div className="flex-1 w-full relative">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
              <Input
                placeholder={t("catalog.filter_search")}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full pl-12 h-14 bg-background border-border rounded-none focus-visible:ring-primary text-base"
              />
            </div>
            <div className="grid w-full grid-cols-2 gap-3 lg:flex lg:w-auto lg:items-center">
              <select className="h-12 w-full min-w-0 px-3 bg-background border border-border rounded-none text-foreground uppercase tracking-widest text-xs font-bold focus:ring-primary focus:border-primary outline-none lg:h-14 lg:min-w-[160px] lg:px-4"
                 value={category} onChange={(e) => {
                   setCategory(e.target.value);
                   if (e.target.value) trackEvent("catalog_filter_used", { filter: "category", value: e.target.value, page_source: "catalog" });
                 }}>
                <option value="">{t("catalog.filter_cat_all")}</option>
                {categories.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
              <select className="h-12 w-full min-w-0 px-3 bg-background border border-border rounded-none text-foreground uppercase tracking-widest text-xs font-bold focus:ring-primary focus:border-primary outline-none lg:h-14 lg:min-w-[150px] lg:px-4"
                 value={material} onChange={(e) => {
                   setMaterial(e.target.value);
                   if (e.target.value) trackEvent("catalog_filter_used", { filter: "material", value: e.target.value, page_source: "catalog" });
                 }}>
                <option value="">{t("catalog.filter_mat_all")}</option>
                {materials.map((m) => <option key={m} value={m}>{m}</option>)}
              </select>
              {hasFilters && (
                <button onClick={() => { setSearch(""); setCategory(""); setMaterial(""); }}
                  className="col-span-2 min-h-11 justify-self-start px-2 text-left text-xs text-primary hover:underline uppercase tracking-widest font-bold whitespace-nowrap lg:col-span-1 lg:min-h-0">
                  {t("catalog.filter_clear")}
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Product Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          {isLoading ? (
            Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="aspect-[4/5] bg-card animate-pulse border border-border" />
            ))
          ) : !products?.length ? (
            <div className="col-span-full py-20 text-center text-muted-foreground border border-border bg-card">
              <p className="text-lg">{t("catalog.empty")}</p>
              <button className="mt-4 text-sm text-primary hover:underline"
                onClick={() => { setSearch(""); setCategory(""); setMaterial(""); }}>
                {t("catalog.clear_filters")}
              </button>
            </div>
          ) : (
            products.map((product) => (
              <Link key={product.id} href={productPath(product)}
                className="group flex flex-row overflow-hidden bg-card border border-border transition-colors hover:border-primary/50 sm:flex-col">
                <div className="relative aspect-square w-1/3 shrink-0 overflow-hidden bg-secondary/30 sm:aspect-[4/5] sm:w-auto">
                  {product.imageUrls?.[0] ? (
                    <ImagePreview
                      src={product.imageUrls[0]}
                      alt={englishImageAlt(product)}
                      descriptionEn={englishImageAlt(product)}
                      className="absolute inset-0 h-full w-full"
                      imageClassName="grayscale-[10%] group-hover:grayscale-0 transition-transform duration-700 group-hover:scale-105"
                      onTriggerClick={(event) => {
                        event.preventDefault();
                        event.stopPropagation();
                      }}
                    />
                  ) : (
                    <div className="absolute inset-0 flex items-center justify-center text-muted-foreground/30 font-display text-4xl font-bold uppercase">IT</div>
                  )}
                  {product.isCustom && (
                    <div className="absolute top-4 left-4 bg-background border border-primary text-primary text-[10px] font-bold uppercase tracking-widest px-3 py-1">
                      {t("catalog.card_custom")}
                    </div>
                  )}
                </div>
                <div className="flex min-w-0 flex-1 flex-col p-4 sm:p-6">
                  <div className="flex justify-between items-start mb-2">
                    <span className="min-w-0 text-muted-foreground text-[10px] uppercase tracking-widest sm:text-xs">{product.category}</span>
                    <span className="shrink-0 text-[10px] text-primary font-bold uppercase tracking-widest sm:text-xs">{t("catalog.card_quote")}</span>
                  </div>
                  <h3 className="mb-3 flex-1 font-display text-base font-bold uppercase tracking-tight sm:mb-4 sm:text-xl">{product.name}</h3>
                  {product.description && (
                    <p className="mb-3 line-clamp-2 text-xs text-muted-foreground sm:mb-4 sm:text-sm">{product.description}</p>
                  )}
                  <div className="flex items-center justify-between gap-3 mt-auto">
                    <div className="flex min-h-11 items-center gap-2 text-primary text-[10px] font-bold uppercase tracking-widest transition-all group-hover:gap-3 sm:text-sm">
                      {t("catalog.card_details")} <ArrowRight className="h-4 w-4 shrink-0" />
                    </div>
                    <div className="flex items-center gap-1 text-xs text-muted-foreground">
                      <CalendarCheck className="w-3.5 h-3.5" />
                      <span>{t("catalog.card_visit")}</span>
                    </div>
                  </div>
                </div>
              </Link>
            ))
          )}
        </div>

        {/* Bottom CTA */}
        <div className="mt-20 border border-border bg-card p-10 text-center">
          <div className="text-xs uppercase tracking-widest font-bold text-primary mb-4">{t("catalog.cta_label")}</div>
          <h2 className="text-3xl font-display font-bold uppercase tracking-tight mb-4">{t("catalog.cta_title")}</h2>
          <p className="text-muted-foreground max-w-lg mx-auto mb-8">{t("catalog.cta_sub")}</p>
          <Link href="/quote">
            <div className="inline-flex items-center gap-3 bg-primary text-primary-foreground px-10 py-4 uppercase tracking-widest font-bold text-sm hover:bg-primary/90 transition-colors cursor-pointer">
              {t("catalog.cta_btn")} <ArrowRight className="w-4 h-4" />
            </div>
          </Link>
        </div>
      </div>
    </div>
  );
}
