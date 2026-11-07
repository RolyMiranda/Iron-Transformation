import { englishImageAlt } from "@/lib/englishImageAlt";
import { Link } from "wouter";
import { ArrowRight, MapPin } from "lucide-react";
import { useListPortfolio, useListPortfolioCollections } from "@workspace/api-client-react";
import { useTranslation } from "react-i18next";
import { useSEO } from "@/hooks/useSEO";
import { projectPath } from "@/lib/seoPaths";
import { ImagePreview } from "@/components/ImagePreview";
import { portfolioCoverImage } from "@/lib/portfolioImages";
import { portfolioTitle } from "@/lib/portfolioCopy";
import { newestPortfolioFirst } from "@/lib/portfolioOrdering";

const SPANISH_TITLES: Record<string, string> = {
  "tampa-bay-driveway-iron-gates": "Portones vehiculares de hierro",
  "tampa-bay-ornamental-arched-iron-gates": "Portones ornamentales arqueados",
  "tampa-bay-pedestrian-garden-gates": "Portones peatonales y de jardín",
  "tampa-bay-privacy-side-gates": "Portones laterales y de privacidad",
  "tampa-bay-porch-entry-gates": "Portones de porche y entrada",
  "tampa-bay-fence-gate-systems": "Sistemas de cercas y portones",
  "st-petersburg-custom-driveway-pedestrian-gates": "Portones vehiculares y peatonales a medida",
};

export default function GatePortfolio() {
  const { i18n } = useTranslation();
  const isSpanish = i18n.language?.startsWith("es");
  const { data: projects, isLoading } = useListPortfolio();
  const { data: collections } = useListPortfolioCollections();
  const collection = collections?.find((item) => item.slug === "gates");

  useSEO({
    title: isSpanish
      ? "Portafolio de Portones de Hierro | Iron Transformation"
      : "Iron Gate Portfolio | Driveway, Entry & Pedestrian Gates",
    description: isSpanish
      ? "Explora seis categorías de portones de hierro: vehiculares, ornamentales, peatonales, laterales, de porche y sistemas de cercas."
      : "Explore six categories of custom iron gates: driveway, ornamental, pedestrian, side, porch, and coordinated fence gate systems.",
    canonical: "https://irontransformation.com/gates/portfolio",
  });

  const gateProjects = newestPortfolioFirst(projects?.filter((project) =>
    project.collectionSlugs?.includes("gates"),
  ) ?? []);

  return (
    <div className="min-h-screen bg-background pb-24 pt-32">
      <div className="container mx-auto px-6 md:px-12">
        <div className="mb-16 max-w-4xl">
          <Link
            href="/gates"
            className="mb-10 inline-flex items-center gap-2 text-sm font-bold uppercase tracking-widest text-muted-foreground transition-colors hover:text-primary"
          >
            ← {isSpanish ? "Volver a portones" : "Back to iron gates"}
          </Link>
          <div className="mb-5 flex items-center gap-3 text-xs font-bold uppercase tracking-[0.24em] text-primary">
            <span className="h-px w-8 bg-primary" />
            {isSpanish ? "Portafolio de portones" : "Iron gate portfolio"}
          </div>
          <h1 className="mb-6 text-5xl font-display font-bold uppercase leading-[0.9] tracking-[-0.05em] md:text-8xl">
            {isSpanish ? collection?.nameEs ?? "Portones de hierro" : collection?.nameEn ?? "Iron gates"}<br />
            <span className="text-primary">{isSpanish ? "por categoría." : "by category."}</span>
          </h1>
          <p className="max-w-3xl text-xl font-light leading-relaxed text-muted-foreground md:text-2xl">
            {isSpanish
              ? "Seis categorías para encontrar el tipo de portón que corresponde a tu entrada, jardín, porche, lateral o cerca."
              : "Six focused categories to find the gate system that fits your driveway, garden, porch, side access, or property boundary."}
          </p>
        </div>

        {isLoading ? (
          <div className="grid gap-x-8 gap-y-16 md:grid-cols-2">
            {Array.from({ length: 6 }).map((_, index) => (
              <div key={index} className="aspect-[4/3] animate-pulse border border-border bg-card" />
            ))}
          </div>
        ) : gateProjects.length === 0 ? (
          <div className="border border-border bg-card px-6 py-24 text-center text-muted-foreground">
            {isSpanish ? "El portafolio de portones se está preparando." : "The iron gate portfolio is being prepared."}
          </div>
        ) : (
          <div className="grid gap-x-8 gap-y-20 md:grid-cols-2">
            {gateProjects.map((project, index) => (
              <Link
                key={project.id}
                href={projectPath(project)}
                 className="group block"
              >
                <div className="relative mb-6 aspect-[4/3] overflow-hidden border border-border bg-card">
                  {portfolioCoverImage(project) ? (
                    <ImagePreview
                      src={portfolioCoverImage(project)!}
                      alt={englishImageAlt(project)}
                      descriptionEn={englishImageAlt(project)}
                      className="absolute inset-0 h-full w-full"
                      imageClassName="transition-transform duration-1000 group-hover:scale-105"
                      share={{
                        title: portfolioTitle(project, isSpanish ? "es" : "en", SPANISH_TITLES[project.slug ?? ""]),
                        description: project.mapSeoDescription ?? project.description,
                        url: projectPath(project),
                      }}
                       quoteCta={{
                         service: "gates",
                         project: portfolioTitle(project, isSpanish ? "es" : "en", SPANISH_TITLES[project.slug ?? ""]),
                         reference: project.slug ?? project.id,
                         pageSource: "gates-portfolio-image",
                       }}
                    />
                  ) : (
                    <div className="absolute inset-0 flex items-center justify-center text-muted-foreground">
                      {isSpanish ? "Imagen pendiente" : "Image pending"}
                    </div>
                  )}
                  <div className="absolute inset-0 flex items-center justify-center bg-background/75 opacity-0 backdrop-blur-sm transition-opacity duration-500 group-hover:opacity-100">
                    <span className="flex items-center gap-2 border border-white/20 px-8 py-4 font-bold uppercase tracking-widest text-white">
                      {isSpanish ? "Ver categoría" : "View category"} <ArrowRight className="h-4 w-4" />
                    </span>
                  </div>
                  <div className="absolute left-5 top-5 bg-primary px-3 py-2 text-[10px] font-bold uppercase tracking-widest text-primary-foreground">
                    {isSpanish ? `Categoría ${index + 1}` : `Category ${index + 1}`}
                  </div>
                </div>
                <div className="flex items-start justify-between gap-5">
                  <div>
                    <h2 className="mb-2 text-3xl font-display font-bold uppercase leading-none tracking-tight transition-colors group-hover:text-primary md:text-4xl">
                      {portfolioTitle(project, isSpanish ? "es" : "en", SPANISH_TITLES[project.slug ?? ""])}
                    </h2>
                    <div className="flex items-center gap-3 text-xs font-bold uppercase tracking-widest text-muted-foreground">
                      <span>{isSpanish ? "Portones" : "Iron gates"}</span>
                      <span className="h-1 w-1 rounded-full bg-primary" />
                      <span>{project.style}</span>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1 text-sm text-muted-foreground">
                    <MapPin className="h-4 w-4" /> {project.city}
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}

        <div className="mt-24 border-t border-border pt-8">
          <Link href="/gates#projects" className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-primary hover:underline">
            {isSpanish ? "Volver a portones" : "Back to gates"} <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>
    </div>
  );
}