import { englishImageAlt } from "@/lib/englishImageAlt";
import { useState } from "react";
import { ArrowLeft, ArrowRight, Check, ChevronLeft, ChevronRight } from "lucide-react";
import { Link, useParams } from "wouter";
import { useTranslation } from "react-i18next";
import { getGetStairRailingCatalogDesignQueryKey, useGetStairRailingCatalogDesign } from "@workspace/api-client-react";
import { Button } from "@workspace/iron-transformation-design-system/components/ui/button";
import { ImagePreview } from "@/components/ImagePreview";
import CatalogCrossReferences from "@/components/CatalogCrossReferences";
import { useSEO } from "@/hooks/useSEO";

const BASE = import.meta.env.BASE_URL?.replace(/\/$/, "") || "";
const asset = (value: string) => value.startsWith("http") ? value : `${BASE}${value}`;

export default function StairRailingCatalogDetail({ catalogBase = "/stairs" }: { catalogBase?: string }) {
  const { slug = "" } = useParams<{ slug: string }>();
  const { i18n } = useTranslation();
  const es = i18n.language?.startsWith("es");
  const query = useGetStairRailingCatalogDesign(slug, {
    query: { queryKey: getGetStairRailingCatalogDesignQueryKey(slug), enabled: Boolean(slug) },
  });
  const [active, setActive] = useState(0);
  const design = query.data;
  const images = design ? [design.imageUrl, ...design.detailImageUrls].filter(Boolean) : [];
  const title = design
    ? es ? design.nameEs ?? design.nameEn ?? design.name : design.nameEn ?? design.nameEs ?? design.name
    : es ? "Diseño de barandal" : "Stair railing design";

  useSEO({
    title: `${title}${design ? ` | ${design.code}` : ""} | Iron Transformation`,
    description: es
      ? "Diseño de barandal de escalera con galería y cotización."
      : "Stair railing design sheet with gallery and direct quote.",
    canonical: `https://irontransformation.com/stairs/catalog/${slug}`,
    seoSlug: `stairs/catalog/${slug}`,
  });

  if (query.isLoading) {
    return <div className="min-h-[70vh] animate-pulse bg-muted" role="status" aria-label={es ? "Cargando diseño" : "Loading design"} />;
  }

  if (query.isError || !design) {
    return (
      <main className="min-h-[70vh] bg-background px-6 py-24 text-foreground">
        <p className="text-[10px] font-bold uppercase tracking-widest text-primary">
          {es ? "Barandales" : "Stair railings"}
        </p>
        <h1 className="mt-5 font-display text-5xl">
          {es ? "Diseño no encontrado." : "Design not found."}
        </h1>
        <Link href={`${catalogBase}#stair-railing-catalog`} className="mt-8 inline-flex items-center gap-2 text-[10px] font-bold uppercase tracking-widest text-primary">
          <ArrowLeft className="h-4 w-4" />
          {es ? "Volver a diseños" : "Back to designs"}
        </Link>
      </main>
    );
  }

  const description = es ? design.descriptionEs ?? design.descriptionEn : design.descriptionEn ?? design.descriptionEs;
  const details = es ? design.detailsEs ?? design.detailsEn : design.detailsEn ?? design.detailsEs;
  const backLabel = catalogBase === "/railings"
    ? es ? "Volver a barandales" : "Back to railings"
    : es ? "Volver a escaleras" : "Back to stairs";

  return (
    <main className="bg-background text-foreground">
      <section className="border-b border-border px-5 pb-16 pt-28 sm:px-8 lg:px-20">
        <div className="mx-auto max-w-[1480px]">
          <Link href={`${catalogBase}#stair-railing-catalog`} className="inline-flex items-center gap-2 text-[10px] font-bold uppercase tracking-widest text-primary">
            <ArrowLeft className="h-4 w-4" />
            {backLabel}
          </Link>

          <div className="mt-10 grid gap-10 lg:grid-cols-[1.1fr_.9fr] lg:gap-16">
            <div>
              <div
                className="relative border border-border bg-card p-3 sm:p-8"
                data-testid="stair-railing-design-image-gallery"
              >
                <ImagePreview
                  src={asset(images[active] ?? design.imageUrl)}
                  alt={englishImageAlt(design)}
                  className="aspect-[4/3] w-full bg-background"
                  imageClassName="h-full w-full object-contain"
                />
                {images.length > 1 && (
                  <>
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      onClick={() => setActive((current) => (current - 1 + images.length) % images.length)}
                      className="absolute left-3 top-1/2 -translate-y-1/2 bg-background"
                      aria-label={es ? "Imagen anterior" : "Previous image"}
                      data-testid="button-previous-stair-image"
                    >
                      <ChevronLeft />
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      onClick={() => setActive((current) => (current + 1) % images.length)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 bg-background"
                      aria-label={es ? "Imagen siguiente" : "Next image"}
                      data-testid="button-next-stair-image"
                    >
                      <ChevronRight />
                    </Button>
                  </>
                )}
              </div>

              {images.length > 1 && (
                <div className="mt-3 grid grid-cols-4 gap-3">
                  {images.map((image, index) => (
                    <button
                      key={`${image}-${index}`}
                      type="button"
                      onClick={() => setActive(index)}
                      className={`aspect-[4/3] border bg-card p-1 ${index === active ? "border-primary" : "border-border"}`}
                      aria-label={es ? `Seleccionar imagen ${index + 1}` : `Select image ${index + 1}`}
                      aria-pressed={index === active}
                      data-testid={`button-stair-thumbnail-${index}`}
                    >
                      <img src={asset(image)} alt={englishImageAlt(design)} className="h-full w-full object-contain" />
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div>
              <div className="font-mono text-[11px] font-bold tracking-[0.2em] text-primary">{design.code}</div>
              <h1 className="mt-5 font-display text-5xl leading-[0.92] tracking-[-0.06em] sm:text-7xl">{title}</h1>
              <div className="mt-7 h-px w-16 bg-primary" />
              {description && <p className="mt-7 max-w-xl text-base leading-7 text-muted-foreground">{description}</p>}

              <div className="mt-9 grid gap-5 border-y border-border py-6">
                <div>
                  <div className="text-[9px] font-bold uppercase tracking-widest text-primary">
                    {es ? "Material" : "Material"}
                  </div>
                  <div className="mt-2 text-sm font-semibold">{design.material || (es ? "Metal" : "Metalwork")}</div>
                </div>
              </div>

              <h2 className="mt-9 text-[11px] font-bold uppercase tracking-widest text-primary">
                {es ? "Detalles del diseño" : "Design details"}
              </h2>
              {details && <p className="mt-3 max-w-xl text-sm leading-6 text-muted-foreground">{details}</p>}
              <ul className="mt-5 space-y-3 text-sm">
                <li className="flex gap-3">
                  <Check className="h-4 w-4 shrink-0 text-primary" />
                  {es ? "Las proporciones se adaptan a tu escalera." : "Proportions are adapted to your staircase."}
                </li>
                <li className="flex gap-3">
                  <Check className="h-4 w-4 shrink-0 text-primary" />
                  {es ? "Medimos y especificamos el acabado para Florida." : "We measure and specify the finish for Florida conditions."}
                </li>
              </ul>

              <Button asChild size="lg" className="mt-9 min-h-14 gap-3 px-7 text-[10px] font-bold uppercase tracking-widest" data-testid="link-quote-stair-railing">
                <Link href={`/quote?service=stairs&stair_railing_slug=${encodeURIComponent(design.slug)}&page_source=stair-railing-design-sheet`}>
                  {es ? "Cotizar este barandal" : "Quote this railing"}
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
            </div>
          </div>
        </div>
      </section>
      <CatalogCrossReferences sourceType="stair-railing" sourceSlug={design.slug} />
    </main>
  );
}