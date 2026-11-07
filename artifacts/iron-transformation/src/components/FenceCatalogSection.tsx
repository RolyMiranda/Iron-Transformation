import { englishImageAlt } from "@/lib/englishImageAlt";
import { useEffect } from "react";
import { ArrowRight } from "lucide-react";
import { Link } from "wouter";
import { useTranslation } from "react-i18next";
import { getListFenceCatalogQueryKey, useListFenceCatalog } from "@workspace/api-client-react";
import { ImagePreview } from "@/components/ImagePreview";

const BASE = import.meta.env.BASE_URL?.replace(/\/$/, "") || "";
const asset = (value: string) => value.startsWith("http") ? value : `${BASE}${value}`;

export default function FenceCatalogSection() {
  const { i18n } = useTranslation();
  const es = i18n.language?.startsWith("es");
  const query = useListFenceCatalog({ query: { queryKey: getListFenceCatalogQueryKey(), refetchInterval: 15_000 } });
  const designs = query.data?.designs ?? [];
  const name = (d: typeof designs[number]) => es ? d.nameEs ?? d.nameEn ?? d.name : d.nameEn ?? d.nameEs ?? d.name;

  useEffect(() => {
    if (!designs.length || window.location.hash !== "#fence-catalog") return;
    const timer = window.setTimeout(() => {
      document.getElementById("fence-catalog")?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 0);
    return () => window.clearTimeout(timer);
  }, [designs.length]);

  if (query.isLoading) return <section className="border-t bg-[#292a26] px-5 py-16"><div className="mx-auto grid max-w-7xl gap-4 sm:grid-cols-3">{[1,2,3].map((n) => <div key={n} className="aspect-[4/3] animate-pulse bg-[#3c3d37]" />)}</div></section>;
  if (query.isError || !designs.length) return null;

  return (
    <section id="fence-catalog" className="border-t border-[#4c4d46] bg-[#292a26] px-5 py-12 text-[#f2eee6] sm:px-8 lg:px-20 lg:py-16" data-testid="section-fence-catalog">
      <div className="mx-auto max-w-7xl">
        <div className="flex flex-col justify-between gap-5 border-b border-[#4c4d46] pb-6 lg:flex-row lg:items-end">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-[0.24em] text-[#e5a05e]">{es ? "Diseños de cercas" : "Fence designs"}</div>
            <h2 className="mt-4 text-4xl leading-[0.94] tracking-[-0.06em] sm:text-6xl">{es ? "Elige un diseño. Cotiza por código." : "Choose a design. Quote it by code."}</h2>
          </div>
          <p className="max-w-sm text-sm leading-6 text-[#c8c2b8]">
            {es ? "Explora todos los diseños disponibles y elige una referencia para adaptar a tu propiedad." : "Explore all available designs and choose a reference to adapt to your property."}
          </p>
        </div>
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {designs.map((d) => (
            <article key={d.id} className="group overflow-hidden border border-[#4c4d46] bg-[#34352f]" data-testid={`card-fence-catalog-${d.id}`}>
              <div className="relative">
                <ImagePreview
                  src={asset(d.imageUrl)}
                  alt={englishImageAlt(d)}
                  className="aspect-[4/3] w-full bg-[#f2eee6] p-2"
                  imageClassName="h-full w-full object-contain transition-transform duration-500 group-hover:scale-[1.03]"
                />
                <span className="pointer-events-none absolute left-3 top-3 bg-[#f2eee6] px-2 py-1 font-mono text-[10px] font-bold tracking-[0.12em] text-[#292a26]">{d.code}</span>
              </div>
              <div className="p-4">
                <div className="text-[9px] font-bold uppercase tracking-[0.16em] text-[#e5a05e]">{d.material || (es ? "Metal" : "Metalwork")}</div>
                <Link href={`/fencing/catalog/${d.slug}`} className="mt-2 block text-xl leading-tight hover:text-[#e5a05e]">{name(d)}</Link>
                <p className="mt-3 line-clamp-3 text-xs leading-5 text-[#c8c2b8]">{es ? d.descriptionEs ?? d.descriptionEn : d.descriptionEn ?? d.descriptionEs}</p>
              </div>
              <div className="border-t border-[#4c4d46] px-4 py-3">
                <Link href={`/quote?service=fencing&fence_slug=${encodeURIComponent(d.slug)}&page_source=fence-catalog`} className="inline-flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.15em] text-[#e5a05e]">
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