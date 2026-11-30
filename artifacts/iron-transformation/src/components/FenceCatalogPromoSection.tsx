import { englishImageAlt } from "@/lib/englishImageAlt";
import { useEffect } from "react";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { Link } from "wouter";
import { useTranslation } from "react-i18next";
import { getListFenceCatalogQueryKey, useListFenceCatalog } from "@workspace/api-client-react";
import { ImagePreview } from "@/components/ImagePreview";

const BASE = import.meta.env.BASE_URL?.replace(/\/$/, "") || "";
const asset = (value: string) => value.startsWith("http") ? value : `${BASE}${value}`;

export default function FenceCatalogPromoSection() {
  const { i18n } = useTranslation();
  const es = i18n.language?.startsWith("es");
  const query = useListFenceCatalog({ query: { queryKey: getListFenceCatalogQueryKey(), refetchInterval: 15_000 } });
  const designs = (query.data?.designs ?? []).slice(0, 4);

  useEffect(() => {
    if (!designs.length || window.location.hash !== "#home-fence-catalog") return;
    const timer = window.setTimeout(() => {
      document.getElementById("home-fence-catalog")?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 0);
    return () => window.clearTimeout(timer);
  }, [designs.length]);

  if (query.isLoading || query.isError || !designs.length) return null;

  const name = (design: typeof designs[number]) =>
    es ? design.nameEs ?? design.nameEn ?? design.name : design.nameEn ?? design.nameEs ?? design.name;

  return (
    <section id="home-fence-catalog" className="border-t border-[#4f5149] bg-[#34352f] px-5 py-12 text-[#f2eee6] sm:px-8 lg:px-12 lg:py-16" data-testid="section-home-fence-catalog">
      <div className="mx-auto max-w-[1480px]">
        <div className="flex flex-col justify-between gap-8 border-b border-[#5a5b53] pb-7 lg:flex-row lg:items-end">
          <div className="max-w-2xl">
            <div className="flex items-center gap-3 text-[10px] font-bold uppercase tracking-[0.22em] text-[#e5a05e]">
              <span className="h-px w-8 bg-[#c87c3e]" />
              {es ? "Diseños de cercas" : "Fence designs"}
            </div>
            <h2 className="mt-4 text-[38px] font-semibold leading-[0.94] tracking-[-0.06em] sm:text-[48px]" style={{ fontFamily: "Georgia, serif" }}>
              {es ? <>Encuentra una referencia. <em className="font-normal text-[#e5a05e]">La adaptamos.</em></> : <>Find a reference. <em className="font-normal text-[#e5a05e]">We’ll adapt it.</em></>}
            </h2>
            <p className="mt-4 max-w-xl text-[13px] leading-6 text-[#c8c2b8]">
              {es ? "Mira algunos diseños y cuéntanos las medidas y el acabado que necesitas." : "Browse a few designs and tell us the measurements and finish you need."}
            </p>
          </div>
          <Link href="/fencing#fence-catalog" className="inline-flex shrink-0 items-center gap-2 border-b border-[#e5a05e] pb-2 text-[10px] font-bold uppercase tracking-[0.17em] text-[#e5a05e] hover:text-white">
            {es ? "Ver todos los diseños" : "View all designs"} <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {designs.map((design) => (
            <article key={design.id} className="group overflow-hidden border border-[#5a5b53] bg-[#292a26]" data-testid={`card-home-fence-catalog-${design.id}`}>
              <div className="relative">
                <ImagePreview
                  src={asset(design.imageUrl)}
                  alt={englishImageAlt(design)}
                  className="aspect-[4/3] w-full bg-[#f2eee6] p-2"
                  imageClassName="h-full w-full object-contain transition-transform duration-500 group-hover:scale-[1.04]"
                />
                <span className="pointer-events-none absolute left-3 top-3 bg-[#f2eee6] px-2 py-1 font-mono text-[9px] font-bold tracking-[0.12em] text-[#292a26]">{design.code}</span>
              </div>
              <div className="p-4">
                <div className="text-[9px] font-bold uppercase tracking-[0.15em] text-[#e5a05e]">{design.material || (es ? "Diseño a medida" : "Custom design")}</div>
                <Link href={`/fencing/catalog/${design.slug}`} className="mt-2 block min-h-12 text-xl leading-tight hover:text-[#e5a05e]">{name(design)}</Link>
                <Link href={`/quote?service=fencing&fence_slug=${encodeURIComponent(design.slug)}&page_source=home-fence-catalog`} className="mt-4 inline-flex items-center gap-2 text-[9px] font-bold uppercase tracking-[0.15em] text-[#c8c2b8] group-hover:text-[#e5a05e]">
                  {es ? "Cotizar este diseño" : "Quote this design"} <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}