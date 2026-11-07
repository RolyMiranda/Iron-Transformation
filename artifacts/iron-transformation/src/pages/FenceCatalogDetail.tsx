import { englishImageAlt } from "@/lib/englishImageAlt";
import { ArrowLeft, ArrowRight, Check, ChevronLeft, ChevronRight } from "lucide-react";
import { Link, useParams } from "wouter";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useGetFenceCatalogDesign } from "@workspace/api-client-react";
import CatalogCrossReferences from "@/components/CatalogCrossReferences";
import { ImagePreview } from "@/components/ImagePreview";
import { useSEO } from "@/hooks/useSEO";

const BASE = import.meta.env.BASE_URL?.replace(/\/$/, "") || "";
const asset = (value: string) => value.startsWith("http") ? value : `${BASE}${value}`;

export default function FenceCatalogDetail() {
  const { slug = "" } = useParams<{ slug: string }>();
  const { i18n } = useTranslation();
  const es = i18n.language?.startsWith("es");
  const query = useGetFenceCatalogDesign(slug, {
    query: { queryKey: ["/api/fence-catalog", slug], enabled: Boolean(slug) },
  });
  const [active, setActive] = useState(0);
  const design = query.data;
  const images = design ? [design.imageUrl, ...design.detailImageUrls] : [];
  const title = design
    ? es
      ? design.nameEs ?? design.nameEn ?? design.name
      : design.nameEn ?? design.nameEs ?? design.name
    : es ? "Diseño de cerca" : "Fence design";

  useSEO({
    title: `${title}${design ? ` | ${design.code}` : ""} | Iron Transformation`,
    description: es
      ? "Ficha de diseño de cerca con imágenes y cotización directa."
      : "Fence design sheet with images and direct quoting.",
    canonical: `https://irontransformation.com/fencing/catalog/${slug}`,
  });

  if (query.isLoading) return <div className="min-h-[70vh] animate-pulse bg-[#f2eee6]" />;
  if (query.isError || !design) {
    return (
      <main className="min-h-[70vh] bg-[#f2eee6] px-6 py-24">
        <p className="text-[10px] font-bold uppercase tracking-widest text-[#a27250]">{es ? "Diseños de cercas" : "Fence designs"}</p>
        <h1 className="mt-5 text-5xl">{es ? "Diseño no encontrado." : "Design not found."}</h1>
        <Link href="/fencing#fence-catalog" className="mt-8 inline-flex items-center gap-2 text-[10px] font-bold uppercase tracking-widest text-[#a27250]">
          <ArrowLeft className="h-4 w-4" />{es ? "Volver a cercas" : "Back to fencing"}
        </Link>
      </main>
    );
  }

  const description = es ? design.descriptionEs ?? design.descriptionEn : design.descriptionEn ?? design.descriptionEs;
  const details = es ? design.detailsEs ?? design.detailsEn : design.detailsEn ?? design.detailsEs;

  return (
    <main className="bg-[#f2eee6] text-[#292a26]">
      <section className="border-b border-[#d7d0c4] px-5 pb-16 pt-28 sm:px-8 lg:px-20">
        <div className="mx-auto max-w-[1480px]">
          <Link href="/fencing#fence-catalog" className="inline-flex items-center gap-2 text-[10px] font-bold uppercase tracking-widest text-[#a27250]">
            <ArrowLeft className="h-4 w-4" />{es ? "Volver a cercas" : "Back to fencing"}
          </Link>
          <div className="mt-10 grid gap-10 lg:grid-cols-[1.1fr_.9fr] lg:gap-16">
            <div>
              <div className="relative border border-[#d7d0c4] bg-white p-3 sm:p-8" data-testid="fence-design-image-gallery">
                <ImagePreview
                  src={asset(images[active])}
                  alt={englishImageAlt(design)}
                  className="aspect-[4/3] w-full"
                  imageClassName="h-full w-full object-contain"
                />
                {images.length > 1 && (
                  <>
                    <button
                      type="button"
                      onClick={() => setActive((current) => (current - 1 + images.length) % images.length)}
                      className="absolute left-3 top-1/2 z-10 flex h-10 w-10 -translate-y-1/2 items-center justify-center border border-[#d7d0c4] bg-[#f2eee6]"
                      aria-label={es ? "Imagen anterior" : "Previous image"}
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setActive((current) => (current + 1) % images.length)}
                      className="absolute right-3 top-1/2 z-10 flex h-10 w-10 -translate-y-1/2 items-center justify-center border border-[#d7d0c4] bg-[#f2eee6]"
                      aria-label={es ? "Imagen siguiente" : "Next image"}
                    >
                      <ChevronRight className="h-4 w-4" />
                    </button>
                  </>
                )}
              </div>
              {images.length > 1 && (
                <>
                  <p className="mt-3 text-[10px] leading-4 text-[#68645d]">
                    {es ? "Selecciona una imagen y tócala para ampliarla." : "Select an image, then tap it to view larger."}
                  </p>
                  <div className="mt-3 grid grid-cols-4 gap-3">
                    {images.map((image, index) => (
                      <button
                        key={`${image}-${index}`}
                        type="button"
                        onClick={() => setActive(index)}
                        className={`aspect-[4/3] border bg-white p-1 ${index === active ? "border-[#c87c3e]" : "border-[#d7d0c4]"}`}
                        aria-label={`${es ? "Seleccionar imagen" : "Select image"} ${index + 1}`}
                        aria-pressed={index === active}
                      >
                        <img src={asset(image)} alt={englishImageAlt(design)} className="h-full w-full object-contain" loading="lazy" decoding="async" />
                      </button>
                    ))}
                  </div>
                </>
              )}
            </div>

            <div>
              <div className="font-mono text-[11px] font-bold tracking-[.2em] text-[#c87c3e]">{design.code}</div>
              <h1 className="mt-5 text-5xl leading-[.92] tracking-[-.06em] sm:text-7xl">{title}</h1>
              <div className="mt-7 h-px w-16 bg-[#c87c3e]" />
              <p className="mt-7 max-w-xl text-base leading-7 text-[#68645d]">{description}</p>
              <div className="mt-9 grid gap-5 border-y border-[#d7d0c4] py-6">
                <div>
                  <div className="text-[9px] font-bold uppercase tracking-widest text-[#a27250]">{es ? "Material" : "Material"}</div>
                  <div className="mt-2 text-sm font-semibold">{design.material || (es ? "Metal" : "Metalwork")}</div>
                </div>
              </div>
              <h2 className="mt-9 text-[11px] font-bold uppercase tracking-widest text-[#a27250]">{es ? "Detalles del diseño" : "Design details"}</h2>
              <p className="mt-3 max-w-xl text-sm leading-6 text-[#68645d]">{details}</p>
              <ul className="mt-5 space-y-3 text-sm">
                <li className="flex gap-3"><Check className="h-4 w-4 shrink-0 text-[#c87c3e]" />{es ? "Las proporciones se adaptan a la abertura y al terreno." : "Proportions are adapted to the opening and property."}</li>
                <li className="flex gap-3"><Check className="h-4 w-4 shrink-0 text-[#c87c3e]" />{es ? "Material y acabado se especifican para el clima de Florida." : "Material and finish are specified for Florida conditions."}</li>
              </ul>
              <Link href={`/quote?service=fencing&fence_slug=${encodeURIComponent(design.slug)}&page_source=fence-design-sheet`} className="mt-9 inline-flex min-h-14 items-center justify-center gap-3 bg-[#292a26] px-7 text-[10px] font-bold uppercase tracking-widest text-[#f2eee6]">
                {es ? "Cotizar esta cerca" : "Quote this fence"} <ArrowRight className="h-4 w-4 text-[#e5a05e]" />
              </Link>
            </div>
          </div>
        </div>
      </section>
      <CatalogCrossReferences sourceType="fence" sourceSlug={design.slug} />
    </main>
  );
}