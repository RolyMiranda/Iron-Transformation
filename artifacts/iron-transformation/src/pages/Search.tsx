import { useMemo } from "react";
import { Link, useLocation, useSearch } from "wouter";
import { useListPortfolio, useListProducts } from "@workspace/api-client-react";
import { ArrowRight, FileText, Hammer, Image as ImageIcon, Package, Search as SearchIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useSEO } from "@/hooks/useSEO";
import { useShopStatus } from "@/hooks/useShopStatus";
import { productPath, projectPath } from "@/lib/seoPaths";
import { portfolioCoverImage } from "@/lib/portfolioImages";
import { localizedText } from "@/lib/localizedText";
import { ImagePreview } from "@/components/ImagePreview";

type ResultKind = "service" | "project" | "product" | "page";

type SearchResult = {
  id: string;
  kind: ResultKind;
  title: string;
  description: string;
  href: string;
  meta?: string;
  image?: string | null;
  terms?: string;
};

function normalize(value: string) {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function kindIcon(kind: ResultKind) {
  if (kind === "service") return Hammer;
  if (kind === "project") return ImageIcon;
  if (kind === "product") return Package;
  return FileText;
}

export default function Search() {
  const { t, i18n } = useTranslation();
  const [location, setLocation] = useLocation();
  const { data: shopSettings } = useShopStatus();
  const { data: projects, isLoading: projectsLoading } = useListPortfolio();
  const { data: catalogProducts, isLoading: catalogLoading } = useListProducts({ channel: "catalog" });
  const { data: shopProducts, isLoading: shopLoading } = useListProducts(
    { channel: "shop" },
    { query: { queryKey: ["site-search-shop-products"], enabled: shopSettings?.shopEnabled === true } },
  );
  const searchString = useSearch();

  const query = useMemo(() => {
    return new URLSearchParams(searchString).get("q")?.trim() ?? "";
  }, [searchString]);
  const normalizedQuery = normalize(query);
  const isSpanish = i18n.language?.startsWith("es") ?? true;
  const copyLanguage = isSpanish ? "es" : "en";

  useSEO({
    title: t("search.title"),
    description: t("search.description"),
    noindex: true,
  });

  const staticItems = useMemo<SearchResult[]>(() => [
    {
      id: "service-gates",
      kind: "service",
      title: t("nav.services_gates"),
      description: t("search.service_gates"),
      href: "/gates",
      terms: "gates portones driveway security automation controls keys keypad intercom sensors cnc",
    },
    {
      id: "service-fencing",
      kind: "service",
      title: t("nav.services_fencing"),
      description: t("search.service_fencing"),
      href: "/fencing",
      terms: "fence fencing cercas cerramientos",
    },
    {
      id: "service-railings",
      kind: "service",
      title: t("nav.services_railings"),
      description: t("search.service_railings"),
      href: "/railings",
      terms: "railings barandas handrails balcones",
    },
    {
      id: "service-stairs",
      kind: "service",
      title: t("nav.services_stairs"),
      description: t("search.service_stairs"),
      href: "/stairs",
      terms: "stairs escaleras steps",
    },
    {
      id: "service-doors",
      kind: "service",
      title: t("nav.services_doors"),
      description: t("search.service_doors"),
      href: "/iron-doors",
      terms: "doors puertas entry iron steel",
    },
    {
      id: "page-portfolio",
      kind: "page",
      title: t("nav.projects"),
      description: t("search.projects_description"),
      href: "/portfolio",
      terms: "portfolio proyectos trabajos instalaciones case studies",
    },
    {
      id: "page-shop",
      kind: "page",
      title: t("nav.shop"),
      description: t("search.shop_description"),
      href: "/shop",
      terms: "shop tienda ornaments ornamentos decoracion decoration",
    },
    {
      id: "page-catalog",
      kind: "page",
      title: t("search.catalog_title"),
      description: t("search.catalog_description"),
      href: "/catalog",
      terms: "catalog catalogo custom pieces piezas a medida",
    },
    {
      id: "page-about",
      kind: "page",
      title: t("nav.about"),
      description: t("search.about_description"),
      href: "/about",
      terms: "about nosotros studio taller company empresa",
    },
    {
      id: "page-help",
      kind: "page",
      title: t("nav.help"),
      description: t("search.help_description"),
      href: "/help",
      terms: "help faq preguntas ayuda",
    },
    {
      id: "page-quote",
      kind: "page",
      title: t("nav.getQuote"),
      description: t("search.quote_description"),
      href: "/quote",
      terms: "quote cotizacion estimate presupuesto consultation consulta",
    },
  ], [t]);

  const dynamicResults = useMemo<SearchResult[]>(() => {
    const productMap = new Map<number, NonNullable<typeof catalogProducts>[number]>();
    for (const product of [...(catalogProducts ?? []), ...(shopProducts ?? [])]) {
      productMap.set(product.id, product);
    }

    const productResults: SearchResult[] = Array.from(productMap.values()).map((product) => ({
      id: `product-${product.id}`,
      kind: "product",
      title: product.name,
      description: (isSpanish ? product.descriptionEs : product.descriptionEn) || product.description || `${product.category} · ${product.style}`,
      href: productPath(product),
      meta: product.category,
      image: product.imageUrls?.[0] ?? null,
      terms: [product.category, product.style, product.material, product.finish, product.description, product.descriptionEn, product.descriptionEs].filter(Boolean).join(" "),
    }));

    const projectResults: SearchResult[] = (projects ?? []).map((project) => ({
      id: `project-${project.id}`,
      kind: "project",
      title: project.title,
      description: localizedText(project.description, copyLanguage) || `${project.type} · ${project.style}`,
      href: projectPath(project),
      meta: [project.city, project.type].filter(Boolean).join(" · "),
      image: portfolioCoverImage(project),
      terms: [project.type, project.style, project.material, project.city, localizedText(project.description, copyLanguage), localizedText(project.challenge, copyLanguage), project.mapNeighborhood].filter(Boolean).join(" "),
    }));

    return [...productResults, ...projectResults];
  }, [catalogProducts, copyLanguage, isSpanish, projects, shopProducts]);

  const allResults = useMemo(() => [...staticItems, ...dynamicResults], [dynamicResults, staticItems]);
  const results = useMemo(
    () => normalizedQuery.length < 2
      ? []
      : allResults.filter((result) => normalize([
        result.title,
        result.description,
        result.meta,
        result.terms,
      ].filter(Boolean).join(" ")).includes(normalizedQuery)),
    [allResults, normalizedQuery],
  );

  const isLoading = projectsLoading || catalogLoading || (shopSettings?.shopEnabled === true && shopLoading);

  const submitSearch = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const nextQuery = String(formData.get("query") ?? "").trim();
    setLocation(nextQuery ? `/search?q=${encodeURIComponent(nextQuery)}` : "/search");
  };

  const visibleItems = normalizedQuery.length >= 2 ? results : staticItems.slice(0, 6);

  return (
    <div className="search-page min-h-screen bg-background pb-20 pt-32 font-sans">
      <div className="container mx-auto px-6 md:px-12">
        <div className="mx-auto max-w-4xl">
          <p className="mb-4 text-xs font-bold uppercase tracking-[0.2em] text-foreground/65">{t("search.eyebrow")}</p>
          <h1 className="mb-5 max-w-3xl font-sans text-4xl font-extrabold uppercase leading-[1.05] tracking-[-0.04em] md:text-6xl">
            {t("search.heading")}
          </h1>
          <p className="max-w-2xl text-lg font-light leading-7 text-muted-foreground">{t("search.intro")}</p>

          <form onSubmit={submitSearch} className="mt-10 flex flex-col gap-3 sm:flex-row" role="search">
            <label htmlFor="site-search" className="sr-only">{t("search.input_label")}</label>
            <div className="relative flex-1">
              <SearchIcon className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-primary" />
              <input
                id="site-search"
                name="query"
                defaultValue={query}
                autoComplete="off"
                placeholder={t("search.placeholder")}
                className="h-14 w-full border border-border bg-card pl-12 pr-4 text-base outline-none transition-colors placeholder:text-muted-foreground/70 focus:border-primary focus:ring-1 focus:ring-primary"
              />
            </div>
            <button type="submit" className="inline-flex h-14 items-center justify-center gap-2 bg-primary px-7 text-xs font-bold uppercase tracking-widest text-primary-foreground transition-colors hover:bg-primary/90">
              {t("search.submit")} <ArrowRight className="h-4 w-4" />
            </button>
          </form>

          {normalizedQuery.length >= 2 ? (
            <div className="mt-12">
              <div className="mb-6 flex items-end justify-between gap-4 border-b border-border pb-4">
                <h2 className="font-sans text-xl font-bold tracking-tight">{t("search.results", { count: results.length, query })}</h2>
                <Link href="/search" className="shrink-0 text-xs font-bold uppercase tracking-widest text-foreground/70 hover:text-foreground hover:underline">
                  {t("search.clear")}
                </Link>
              </div>
              {isLoading ? (
                <div className="grid gap-4 sm:grid-cols-2">
                  {[1, 2, 3, 4].map((item) => <div key={item} className="h-32 animate-pulse border border-border bg-card" />)}
                </div>
              ) : results.length === 0 ? (
                <div className="border border-border bg-card px-6 py-16 text-center">
                  <SearchIcon className="mx-auto h-10 w-10 text-muted-foreground/40" />
                   <h2 className="mt-5 font-sans text-xl font-bold">{t("search.empty_title")}</h2>
                  <p className="mt-2 text-sm text-muted-foreground">{t("search.empty_description")}</p>
                </div>
              ) : (
                <ResultGrid results={results} t={t} />
              )}
            </div>
          ) : (
            <div className="mt-12">
              <div className="mb-6 border-b border-border pb-4">
                <h2 className="font-sans text-xl font-bold tracking-tight">{t("search.popular")}</h2>
              </div>
              <ResultGrid results={visibleItems} t={t} />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function ResultGrid({ results, t }: { results: SearchResult[]; t: (key: string, options?: Record<string, unknown>) => string }) {
  const kindLabels: Record<ResultKind, string> = {
    service: t("search.services"),
    project: t("search.projects"),
    product: t("search.products"),
    page: t("search.pages"),
  };

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {results.map((result) => {
        const Icon = kindIcon(result.kind);
        return (
          <Link key={result.id} href={result.href} className="group flex min-w-0 gap-4 border border-border bg-card p-4 transition-colors hover:border-primary">
            {result.image ? (
              <div className="h-24 w-24 shrink-0 overflow-hidden bg-secondary">
                <ImagePreview src={result.image} alt={result.title} className="h-full w-full" imageClassName="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105" />
              </div>
            ) : (
              <div className="flex h-24 w-24 shrink-0 items-center justify-center bg-secondary/70 text-primary">
                <Icon className="h-6 w-6" />
              </div>
            )}
            <div className="min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-foreground/65">{kindLabels[result.kind]}</p>
            <h3 className="mt-2 line-clamp-2 font-sans text-base font-bold leading-snug group-hover:text-primary">{result.title}</h3>
            {result.meta && <p className="mt-1 truncate text-xs font-semibold uppercase tracking-wider text-foreground/65">{result.meta}</p>}
            <p className="mt-2 line-clamp-2 text-sm leading-6 text-foreground/75">{result.description}</p>
            <span className="mt-3 inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-widest text-foreground/75 group-hover:text-foreground">
                {t("search.open")} <ArrowRight className="h-3 w-3 transition-transform group-hover:translate-x-1" />
              </span>
            </div>
          </Link>
        );
      })}
    </div>
  );
}