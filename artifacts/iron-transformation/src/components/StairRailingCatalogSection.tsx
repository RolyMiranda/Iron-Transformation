import { englishImageAlt } from "@/lib/englishImageAlt";
import { useEffect } from "react";
import { ArrowRight } from "lucide-react";
import { Link } from "wouter";
import { useTranslation } from "react-i18next";
import { getListStairRailingCatalogQueryKey, useListStairRailingCatalog } from "@workspace/api-client-react";
import { ImagePreview } from "@/components/ImagePreview";

const BASE = import.meta.env.BASE_URL?.replace(/\/$/, "") || "";
const asset = (value: string) => value.startsWith("http") ? value : `${BASE}${value}`;

export default function StairRailingCatalogSection({ catalogBase = "/stairs" }: { catalogBase?: string }) {
  const { i18n } = useTranslation();
  const es = i18n.language?.startsWith("es");
  const query = useListStairRailingCatalog({
    query: { queryKey: getListStairRailingCatalogQueryKey(), refetchInterval: 15_000 },
  });
  const designs = query.data?.designs ?? [];
  const name = (design: typeof designs[number]) =>
    es ? design.nameEs ?? design.nameEn ?? design.name : design.nameEn ?? design.nameEs ?? design.name;

  useEffect(() => {
    if (!designs.length || window.location.hash !== "#stair-railing-catalog") return;
    const timer = window.setTimeout(
      () => document.getElementById("stair-railing-catalog")?.scrollIntoView({ behavior: "smooth" }),
      0,
    );
    return () => window.clearTimeout(timer);
  }, [designs.length]);

  if (query.isLoading) {
    return (
      <section className="dark border-t border-border bg-card px-5 py-16" aria-label={es ? "Cargando diseños" : "Loading designs"}>
        <div className="mx-auto grid max-w-7xl gap-4 sm:grid-cols-3">
          {[1, 2, 3].map((item) => <div key={item} className="aspect-[4/3] animate-pulse bg-muted" />)}
        </div>
      </section>
    );
  }
  if (query.isError || !designs.length) return null;

  return (
    <section
      id="stair-railing-catalog"
      className="dark scroll-mt-20 border-t border-border bg-card px-5 py-12 text-card-foreground sm:px-8 lg:px-20 lg:py-16"
      data-testid="section-stair-railing-catalog"
    >
      <div className="mx-auto max-w-7xl">
        <div className="flex flex-col justify-between gap-5 border-b border-border pb-6 lg:flex-row lg:items-end">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-[0.24em] text-primary">
              {es ? "Barandales de escaleras" : "Stair railing designs"}
            </div>
            <h2 className="mt-4 font-display text-4xl leading-[0.94] tracking-[-0.06em] sm:text-6xl">
              {es ? "Elige un diseño. Cotiza por código." : "Choose a design. Quote it by code."}
            </h2>
          </div>
          <p className="max-w-sm text-sm leading-6 text-muted-foreground">
            {es
              ? "Referencias reales para una baranda medida y fabricada para tu espacio."
              : "Real design references for a measured railing fabricated for your space."}
          </p>
        </div>

        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {designs.map((design) => (
            <article
              key={design.id}
              className="group overflow-hidden border border-border bg-secondary text-secondary-foreground"
              data-testid={`card-stair-railing-catalog-${design.id}`}
            >
              <div className="relative">
                <ImagePreview
                  src={asset(design.imageUrl)}
                  alt={englishImageAlt(design)}
                  className="aspect-[4/3] w-full bg-background p-2"
                  imageClassName="h-full w-full object-contain transition-transform duration-500 group-hover:scale-[1.03]"
                />
                <span className="pointer-events-none absolute left-3 top-3 bg-background px-2 py-1 font-mono text-[10px] font-bold tracking-[0.12em] text-foreground">
                  {design.code}
                </span>
              </div>
              <div className="p-4">
                <div className="text-[9px] font-bold uppercase tracking-[0.16em] text-primary">
                  {design.material || (es ? "Metal" : "Metalwork")}
                </div>
                <Link
                  href={`${catalogBase}/catalog/${design.slug}`}
                  className="mt-2 block text-xl leading-tight hover:text-primary"
                >
                  {name(design)}
                </Link>
                <p className="mt-3 line-clamp-3 text-xs leading-5 text-muted-foreground">
                  {es ? design.descriptionEs ?? design.descriptionEn : design.descriptionEn ?? design.descriptionEs}
                </p>
              </div>
              <div className="border-t border-border px-4 py-3">
                <Link
                  href={`/quote?service=stairs&stair_railing_slug=${encodeURIComponent(design.slug)}&page_source=stairs-catalog`}
                  className="inline-flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.15em] text-primary"
                >
                  {es ? "Cotizar este diseño" : "Quote this design"}
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}