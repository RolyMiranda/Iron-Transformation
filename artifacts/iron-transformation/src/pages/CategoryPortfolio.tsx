import { englishImageAlt } from "@/lib/englishImageAlt";
import { ArrowRight, MapPin } from "lucide-react";
import { Link } from "wouter";
import { useTranslation } from "react-i18next";
import { useListPortfolio, useListPortfolioCollections } from "@workspace/api-client-react";
import { ImagePreview } from "@/components/ImagePreview";
import { projectPath } from "@/lib/seoPaths";
import { localizedText } from "@/lib/localizedText";
import { newestPortfolioFirst } from "@/lib/portfolioOrdering";
import { useSEO } from "@/hooks/useSEO";
import { portfolioCoverImage } from "@/lib/portfolioImages";
import { portfolioTitle } from "@/lib/portfolioCopy";

type Category = "stairs" | "railings" | "fencing";

const CATEGORY_CONFIG: Record<Category, {
  collectionSlug: string;
  type: string;
  backHref: string;
  title: string;
  titleEs: string;
  accent: string;
  accentEs: string;
  intro: string;
  introEs: string;
  seoTitle: string;
  seoTitleEs: string;
  seoDescription: string;
  seoDescriptionEs: string;
}> = {
  stairs: {
    collectionSlug: "stairs",
    type: "Stairs",
    backHref: "/stairs",
    title: "Custom Staircase Projects",
    titleEs: "Proyectos de escaleras",
    accent: "Made for the climb.",
    accentEs: "Hechos para subir.",
    intro: "Real staircase installations showing how CNC-cut precision and hand-finished ironwork change the rhythm, safety, and character of an interior.",
    introEs: "Instalaciones reales de escaleras que muestran cómo el hierro a medida transforma el ritmo, la seguridad y el carácter de un interior.",
    seoTitle: "Custom Iron Staircase Portfolio | Iron Transformation",
    seoTitleEs: "Portafolio de Escaleras de Hierro | Iron Transformation",
    seoDescription: "Explore custom iron staircase and stair railing projects CNC-cut, hand-finished, fabricated, and installed by Iron Transformation in Florida.",
    seoDescriptionEs: "Explora proyectos de escaleras y barandas de hierro fabricados e instalados por Iron Transformation en Florida.",
  },
  railings: {
    collectionSlug: "railings",
    type: "Railings",
    backHref: "/railings",
    title: "Custom Railing Projects",
    titleEs: "Proyectos de barandales",
    accent: "Built around the edge.",
    accentEs: "Hechos para el borde.",
    intro: "Six real railing installations for balconies, porches, terraces, entries, and outdoor living spaces, made with CNC precision and hand-finished detail.",
    introEs: "Seis instalaciones reales de barandales para balcones, porches, terrazas, entradas y espacios exteriores.",
    seoTitle: "Custom Iron Railing Portfolio | Iron Transformation",
    seoTitleEs: "Portafolio de Barandales de Hierro | Iron Transformation",
    seoDescription: "Explore six custom iron railing projects CNC-cut, hand-finished, fabricated, and installed for Florida homes and properties.",
    seoDescriptionEs: "Explora seis proyectos de barandales de hierro fabricados e instalados para hogares y propiedades en Florida.",
  },
  fencing: {
    collectionSlug: "fencing",
    type: "Fences",
    backHref: "/fencing",
    title: "Custom Fencing Projects",
    titleEs: "Proyectos de cercas",
    accent: "Made for the boundary.",
    accentEs: "Hechos para delimitar.",
    intro: "Iron fencing installations that add security, rhythm, and a finished architectural edge through CNC precision and hand finishing.",
    introEs: "Instalaciones de cercas de hierro que aportan seguridad, ritmo y un borde arquitectónico terminado.",
    seoTitle: "Custom Iron Fencing Portfolio | Iron Transformation",
    seoTitleEs: "Portafolio de Cercas de Hierro | Iron Transformation",
    seoDescription: "Explore custom iron fencing projects CNC-cut, hand-finished, fabricated, and installed for Florida homes and properties.",
    seoDescriptionEs: "Explora proyectos de cercas de hierro fabricados e instalados para hogares y propiedades en Florida.",
  },
};

const SPANISH_TITLES: Record<string, string> = {
  "tampa-bay-modern-black-stair-railings": "Barandas negras modernas para escalera",
  "tampa-bay-ornamental-interior-staircase": "Escalera interior ornamental",
  "tampa-bay-wood-and-iron-staircase": "Escalera de madera y hierro",
  "tampa-bay-curved-iron-staircase": "Escalera curva de hierro",
  "tampa-bay-spiral-staircase-railing": "Baranda para escalera espiral",
  "tampa-bay-contemporary-stair-railings": "Barandas contemporáneas para escalera",
  "tampa-bay-balcony-iron-railings": "Barandas de hierro para balcón",
  "tampa-bay-front-porch-railings": "Barandas para porche de entrada",
  "tampa-bay-poolside-terrace-railings": "Barandas para terraza y piscina",
  "tampa-bay-horizontal-deck-railings": "Barandas horizontales para deck",
  "tampa-bay-residential-entry-railings": "Barandas residenciales de entrada",
  "tampa-bay-garden-safety-railings": "Barandas de seguridad para jardín",
};

export default function CategoryPortfolio({ category }: { category: Category }) {
  const { i18n } = useTranslation();
  const isSpanish = i18n.language?.startsWith("es");
  const config = CATEGORY_CONFIG[category];
  const { data: projects, isLoading } = useListPortfolio();
  const { data: collections } = useListPortfolioCollections();
  const collection = collections?.find((item) => item.slug === config.collectionSlug);

  useSEO({
    title: isSpanish ? config.seoTitleEs : config.seoTitle,
    description: isSpanish ? config.seoDescriptionEs : config.seoDescription,
    canonical: `https://irontransformation.com/${category}/portfolio`,
  });

  const categoryProjects = (() => {
    const matches = projects?.filter((project) =>
      project.collectionSlugs?.includes(config.collectionSlug),
    ) ?? [];
    return category === "stairs" ? newestPortfolioFirst(matches) : matches;
  })();

  return (
    <div className="min-h-screen bg-background pb-24 pt-32">
      <div className="container mx-auto px-6 md:px-12">
        <div className="mb-16 max-w-4xl">
          <Link
            href={config.backHref}
            className="mb-10 inline-flex items-center gap-2 text-sm font-bold uppercase tracking-widest text-muted-foreground transition-colors hover:text-primary"
          >
            ← {isSpanish ? "Volver al servicio" : "Back to the service"}
          </Link>
          <div className="mb-5 flex items-center gap-3 text-xs font-bold uppercase tracking-[0.24em] text-primary">
            <span className="h-px w-8 bg-primary" />
            {isSpanish
              ? `Portafolio de ${category === "stairs" ? "escaleras" : category === "railings" ? "barandales" : "cercas"}`
              : `${category === "stairs" ? "Staircase" : category === "railings" ? "Railing" : "Fencing"} portfolio`}
          </div>
          <h1 className="mb-6 text-5xl font-display font-bold uppercase leading-[0.9] tracking-[-0.05em] md:text-8xl">
            {isSpanish ? collection?.nameEs ?? config.titleEs : collection?.nameEn ?? config.title}<br />
            <span className="text-primary">{isSpanish ? config.accentEs : config.accent}</span>
          </h1>
          <p className="max-w-3xl text-xl font-light leading-relaxed text-muted-foreground md:text-2xl">
            {isSpanish ? config.introEs : config.intro}
          </p>
        </div>

        {isLoading ? (
          <div className="grid gap-x-8 gap-y-16 md:grid-cols-2">
            {Array.from({ length: 6 }).map((_, index) => (
              <div key={index} className="aspect-[4/3] animate-pulse border border-border bg-card" />
            ))}
          </div>
        ) : categoryProjects.length === 0 ? (
          <div className="border border-border bg-card px-6 py-24 text-center text-muted-foreground">
            {isSpanish ? "Este portafolio se está preparando." : "This portfolio is being prepared."}
          </div>
        ) : (
          <div className="grid gap-x-8 gap-y-20 md:grid-cols-2">
            {categoryProjects.map((project, index) => (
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
                         service: category,
                         project: portfolioTitle(project, isSpanish ? "es" : "en", SPANISH_TITLES[project.slug ?? ""]),
                         reference: project.slug ?? project.id,
                         pageSource: `${category}-portfolio-image`,
                       }}
                    />
                  ) : (
                    <div className="absolute inset-0 flex items-center justify-center text-muted-foreground">
                      {isSpanish ? "Imagen pendiente" : "Image pending"}
                    </div>
                  )}
                  <div className="absolute inset-0 flex items-center justify-center bg-background/75 opacity-0 backdrop-blur-sm transition-opacity duration-500 group-hover:opacity-100">
                    <span className="flex items-center gap-2 border border-white/20 px-8 py-4 font-bold uppercase tracking-widest text-white">
                      {isSpanish ? "Ver proyecto" : "View project"} <ArrowRight className="h-4 w-4" />
                    </span>
                  </div>
                  <div className="absolute left-5 top-5 bg-primary px-3 py-2 text-[10px] font-bold uppercase tracking-widest text-primary-foreground">
                    {isSpanish ? `Proyecto ${index + 1}` : `Project ${index + 1}`}
                  </div>
                </div>
                <div className="flex items-start justify-between gap-5">
                  <div>
                    <h2 className="mb-2 text-3xl font-display font-bold uppercase leading-none tracking-tight transition-colors group-hover:text-primary md:text-4xl">
                      {portfolioTitle(project, isSpanish ? "es" : "en", SPANISH_TITLES[project.slug ?? ""])}
                    </h2>
                    <div className="flex items-center gap-3 text-xs font-bold uppercase tracking-widest text-muted-foreground">
                      <span>{isSpanish
                        ? category === "stairs" ? "Escaleras" : category === "railings" ? "Barandales" : "Cercas"
                        : category === "stairs" ? "Staircases" : category === "railings" ? "Railings" : "Fencing"}</span>
                      <span className="h-1 w-1 rounded-full bg-primary" />
                      <span>{project.style}</span>
                    </div>
                    {localizedText(project.description, isSpanish ? "es" : "en") && (
                      <p className="mt-4 max-w-xl text-sm leading-relaxed text-muted-foreground">
                        {localizedText(project.description, isSpanish ? "es" : "en")}
                      </p>
                    )}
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