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

const SPANISH_TITLES: Record<string, string> = {
  "tampa-bay-classic-ornamental-double-entry-doors": "Puertas dobles ornamentales clásicas",
  "tampa-bay-single-ornamental-iron-entry-doors": "Puertas individuales ornamentales",
  "tampa-bay-arched-iron-entry-doors": "Puertas de entrada arqueadas",
  "tampa-bay-modern-geometric-double-glass-doors": "Puertas dobles geométricas modernas",
  "tampa-bay-interior-ornamental-iron-double-doors": "Puertas dobles ornamentales interiores",
  "tampa-bay-privacy-security-iron-entry-doors": "Puertas de seguridad y privacidad",
};

export default function DoorPortfolio() {
  const { i18n } = useTranslation();
  const isSpanish = i18n.language?.startsWith("es");
  const { data: projects, isLoading } = useListPortfolio();
  const { data: collections } = useListPortfolioCollections();
  const collection = collections?.find((item) => item.slug === "iron-doors");

  useSEO({
    title: isSpanish
      ? "Portafolio de Puertas de Hierro | Iron Transformation"
      : "Iron Entry Door Portfolio | Custom Doors in Tampa Bay",
    description: isSpanish
      ? "Explora puertas de entrada e interiores de hierro hechas a medida para hogares en Tampa Bay."
      : "Explore custom iron entry and interior doors fabricated for homes in the Tampa Bay area.",
    canonical: "https://irontransformation.com/iron-doors/portfolio",
  });

  const orderedProjects = projects?.filter((project) =>
    project.collectionSlugs?.includes("iron-doors"),
  ) ?? [];

  return (
    <div className="min-h-screen bg-background pb-24 pt-32">
      <div className="container mx-auto px-6 md:px-12">
        <div className="mb-16 max-w-4xl">
          <Link
            href="/iron-doors"
            className="mb-10 inline-flex items-center gap-2 text-sm font-bold uppercase tracking-widest text-muted-foreground transition-colors hover:text-primary"
          >
            ← {isSpanish ? "Volver a puertas de hierro" : "Back to iron doors"}
          </Link>
          <div className="mb-5 flex items-center gap-3 text-xs font-bold uppercase tracking-[0.24em] text-primary">
            <span className="h-px w-8 bg-primary" />
            {isSpanish ? "Portafolio de puertas" : "Iron door portfolio"}
          </div>
          <h1 className="mb-6 text-5xl font-display font-bold uppercase leading-[0.9] tracking-[-0.05em] md:text-8xl">
            {isSpanish ? collection?.nameEs ?? "Puertas de hierro" : collection?.nameEn ?? "Iron doors"}<br />
            <span className="text-primary">{isSpanish ? "a medida." : "made to last."}</span>
          </h1>
          <p className="max-w-3xl text-xl font-light leading-relaxed text-muted-foreground md:text-2xl">
            {isSpanish
              ? "Explora puertas de entrada e interiores de hierro diseñadas a medida para hogares de Tampa Bay."
              : "Explore custom entry and interior iron doors designed for homes across the Tampa Bay area."}
          </p>
        </div>

        {isLoading ? (
          <div className="grid gap-x-8 gap-y-16 md:grid-cols-2">
            {Array.from({ length: 8 }).map((_, index) => (
              <div key={index} className="aspect-[4/3] animate-pulse border border-border bg-card" />
            ))}
          </div>
        ) : orderedProjects.length === 0 ? (
          <div className="border border-border bg-card px-6 py-24 text-center text-muted-foreground">
            {isSpanish ? "El portafolio de puertas se está preparando." : "The iron door portfolio is being prepared."}
          </div>
        ) : (
          <div className="grid gap-x-8 gap-y-20 md:grid-cols-2">
            {orderedProjects.map((project, index) => (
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
                         service: "iron-doors",
                         project: portfolioTitle(project, isSpanish ? "es" : "en", SPANISH_TITLES[project.slug ?? ""]),
                         reference: project.slug ?? project.id,
                         pageSource: "iron-doors-portfolio-image",
                       }}
                    />
                  ) : (
                    <div className="absolute inset-0 flex items-center justify-center text-muted-foreground">
                      {isSpanish ? "Imagen pendiente" : "Image pending"}
                    </div>
                  )}
                  <div className="absolute inset-0 flex items-center justify-center bg-background/75 opacity-0 backdrop-blur-sm transition-opacity duration-500 group-hover:opacity-100">
                    <span className="flex items-center gap-2 border border-white/20 px-8 py-4 font-bold uppercase tracking-widest text-white">
                      {isSpanish ? "Ver tipo" : "View type"} <ArrowRight className="h-4 w-4" />
                    </span>
                  </div>
                  <div className="absolute left-5 top-5 bg-primary px-3 py-2 text-[10px] font-bold uppercase tracking-widest text-primary-foreground">
                    {isSpanish ? `Tipo ${index + 1}` : `Type ${index + 1}`}
                  </div>
                </div>
                <div className="flex items-start justify-between gap-5">
                  <div>
                    <h2 className="mb-2 text-3xl font-display font-bold uppercase leading-none tracking-tight transition-colors group-hover:text-primary md:text-4xl">
                      {portfolioTitle(project, isSpanish ? "es" : "en", SPANISH_TITLES[project.slug ?? ""])}
                    </h2>
                    <div className="flex items-center gap-3 text-xs font-bold uppercase tracking-widest text-muted-foreground">
                      <span>
                        {isSpanish ? "Puertas" : "Iron doors"}
                      </span>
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
          <Link href="/portfolio" className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-primary hover:underline">
            {isSpanish ? "Ver todo el portafolio" : "View the full portfolio"} <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>
    </div>
  );
}