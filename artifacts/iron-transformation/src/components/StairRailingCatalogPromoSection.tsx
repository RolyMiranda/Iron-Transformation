import { englishImageAlt } from "@/lib/englishImageAlt";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { Link } from "wouter";
import { useTranslation } from "react-i18next";
import { getListStairRailingCatalogQueryKey, useListStairRailingCatalog } from "@workspace/api-client-react";
import { ImagePreview } from "@/components/ImagePreview";

const BASE = import.meta.env.BASE_URL?.replace(/\/$/, "") || "";
const asset = (value: string) => value.startsWith("http") ? value : `${BASE}${value}`;

export default function StairRailingCatalogPromoSection() {
  const { i18n } = useTranslation();
  const es = i18n.language?.startsWith("es");
  const query = useListStairRailingCatalog({
    query: { queryKey: getListStairRailingCatalogQueryKey(), refetchInterval: 15_000 },
  });
  const designs = (query.data?.designs ?? []).slice(0, 4);
  if (query.isLoading || query.isError || !designs.length) return null;

  const name = (design: typeof designs[number]) =>
    es ? design.nameEs ?? design.nameEn ?? design.name : design.nameEn ?? design.nameEs ?? design.name;

  return (
    <section
      id="home-stair-railing-catalog"
      className="dark border-t border-border bg-secondary px-5 py-12 text-secondary-foreground sm:px-8 lg:px-12 lg:py-16"
      data-testid="section-home-stair-railing-catalog"
    >
      <div className="mx-auto max-w-[1480px]">
        <div className="flex flex-col justify-between gap-8 border-b border-border pb-7 lg:flex-row lg:items-end">
          <div className="max-w-2xl">
            <div className="flex items-center gap-3 text-[10px] font-bold uppercase tracking-[0.22em] text-primary">
              <span className="h-px w-8 bg-primary" />
              {es ? "Barandales de escaleras" : "Stair railing designs"}
            </div>
            <h2 className="mt-4 font-display text-4xl font-semibold leading-[0.94] tracking-[-0.06em] sm:text-5xl">
              {es
                ? <>Una referencia precisa. <em className="font-normal text-primary">Hecha a medida.</em></>
                : <>A precise reference. <em className="font-normal text-primary">Made to measure.</em></>}
            </h2>
            <p className="mt-4 max-w-xl text-[13px] leading-6 text-muted-foreground">
              {es
                ? "Explora diseños de barandales y envíanos las medidas de tu escalera."
                : "Browse railing references and send us the measurements of your staircase."}
            </p>
          </div>
          <Link
            href="/stairs#stair-railing-catalog"
            className="inline-flex shrink-0 items-center gap-2 border-b border-primary pb-2 text-[10px] font-bold uppercase tracking-[0.17em] text-primary"
          >
            {es ? "Ver todos" : "View all designs"}
            <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {designs.map((design) => (
            <article
              key={design.id}
              className="group overflow-hidden border border-border bg-card text-card-foreground"
              data-testid={`card-home-stair-railing-${design.id}`}
            >
              <div className="relative">
                <ImagePreview
                  src={asset(design.imageUrl)}
                  alt={englishImageAlt(design)}
                  className="aspect-[4/3] w-full bg-background p-2"
                  imageClassName="h-full w-full object-contain transition-transform duration-500 group-hover:scale-[1.04]"
                />
                <span className="pointer-events-none absolute left-3 top-3 bg-background px-2 py-1 font-mono text-[9px] font-bold tracking-[0.12em] text-foreground">
                  {design.code}
                </span>
              </div>
              <div className="p-4">
                <div className="text-[9px] font-bold uppercase tracking-[0.15em] text-primary">
                  {design.material || (es ? "Diseño a medida" : "Custom design")}
                </div>
                <Link
                  href={`/stairs/catalog/${design.slug}`}
                  className="mt-2 block min-h-12 text-xl leading-tight hover:text-primary"
                >
                  {name(design)}
                </Link>
                <Link
                  href={`/quote?service=stairs&stair_railing_slug=${encodeURIComponent(design.slug)}&page_source=home-stair-railing-catalog`}
                  className="mt-4 inline-flex items-center gap-2 text-[9px] font-bold uppercase tracking-[0.15em] text-muted-foreground group-hover:text-primary"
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