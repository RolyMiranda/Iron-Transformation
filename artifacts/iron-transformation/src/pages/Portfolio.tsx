import { englishImageAlt } from "@/lib/englishImageAlt";
import { useState } from "react";
import { Link } from "wouter";
import { useGetPublicMapSettings, useListPortfolio, useListPublishedMapProjects } from "@workspace/api-client-react";
import { ArrowRight, MapPin } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useSEO } from "@/hooks/useSEO";
import { projectPath } from "@/lib/seoPaths";
import { useTranslation } from "react-i18next";
import { ImagePreview } from "@/components/ImagePreview";
import CompletedProjectsMap from "@/components/CompletedProjectsMap";
import { portfolioCoverImage } from "@/lib/portfolioImages";
import { trackEvent } from "@/lib/analytics";
import { portfolioTitle } from "@/lib/portfolioCopy";

function quoteServiceForProject(project: { type?: string | null; collectionSlugs?: string[] | null }) {
  const collection = project.collectionSlugs?.find((slug) =>
    ["gates", "iron-doors", "stairs", "railings", "fencing"].includes(slug),
  );
  if (collection) return collection;
  const type = project.type?.toLowerCase() ?? "";
  if (type.includes("door")) return "iron-doors";
  if (type.includes("gate")) return "gates";
  if (type.includes("stair")) return "stairs";
  if (type.includes("rail")) return "railings";
  if (type.includes("fence")) return "fencing";
  return "ironwork";
}

export default function Portfolio() {
  const { t, i18n } = useTranslation();
  const language = i18n.language?.startsWith("es") ? "es" : "en";
  useSEO({
    title: "Portfolio – Custom Iron Fabrication Projects",
    description:
      "Explore completed custom iron gates, railings, doors, fences, and architectural metalwork. Tell us about your project and our team will discuss the next steps with you.",
    canonical: "https://irontransformation.com/portfolio",
  });

  const [filterType, setFilterType] = useState<string>("");
  const [filterCity, setFilterCity] = useState<string>("");
  const [filterStyle, setFilterStyle] = useState<string>("");

  const { data: projects, isLoading } = useListPortfolio({
    type: filterType || undefined,
    city: filterCity || undefined,
  });
  const { data: publicMapSettings } = useGetPublicMapSettings();
  const { data: publishedMapProjects } = useListPublishedMapProjects();

  const visibleProjects = projects;
  const filtered = filterStyle
    ? visibleProjects?.filter(p => p.style?.toLowerCase().includes(filterStyle.toLowerCase()))
    : visibleProjects;

  const types = Array.from(new Set(visibleProjects?.map((project) => project.type).filter((type): type is string => Boolean(type)))).sort();
  const cities = Array.from(new Set(visibleProjects?.map((project) => project.city).filter((city): city is string => Boolean(city)))).sort();
  const styles = Array.from(new Set(visibleProjects?.map((project) => project.style).filter((style): style is string => Boolean(style)))).sort();
  const hasFilters = !!(filterType || filterCity || filterStyle);

  return (
    <div className="pt-32 pb-20 min-h-screen bg-background">
      <div className="container mx-auto px-6 md:px-12">
        <div className="flex flex-col md:flex-row md:items-end justify-between mb-16 gap-8">
          <div className="max-w-3xl">
            <h1 className="text-5xl md:text-7xl font-display font-bold uppercase tracking-tighter mb-6">{t("portfolio.title")}</h1>
            <p className="text-muted-foreground text-xl font-light">{t("portfolio.subtitle")}</p>
          </div>
        </div>

        {/* Filters */}
        <div className="flex flex-wrap gap-4 mb-12 items-center">
          <select className="h-12 px-4 bg-card border border-border rounded-none text-foreground uppercase tracking-widest text-xs font-bold focus:border-primary outline-none"
             value={filterType} onChange={(e) => {
               setFilterType(e.target.value);
               if (e.target.value) trackEvent("portfolio_filter_used", { filter: "type", value: e.target.value });
             }}>
            <option value="">{t("portfolio.filter_all_types")}</option>
            {types.map(t_ => <option key={t_} value={t_}>{t_}</option>)}
          </select>
          <select className="h-12 px-4 bg-card border border-border rounded-none text-foreground uppercase tracking-widest text-xs font-bold focus:border-primary outline-none"
             value={filterCity} onChange={(e) => {
               setFilterCity(e.target.value);
               if (e.target.value) trackEvent("portfolio_filter_used", { filter: "city", value: e.target.value });
             }}>
            <option value="">{t("portfolio.filter_all_cities")}</option>
            {cities.map(c => <option key={c} value={c}>{c}</option>)}
          </select>
          <select className="h-12 px-4 bg-card border border-border rounded-none text-foreground uppercase tracking-widest text-xs font-bold focus:border-primary outline-none"
             value={filterStyle} onChange={(e) => {
               setFilterStyle(e.target.value);
               if (e.target.value) trackEvent("portfolio_filter_used", { filter: "style", value: e.target.value });
             }}>
            <option value="">{t("portfolio.filter_all_styles")}</option>
            {styles.map(s => <option key={s} value={s}>{s}</option>)}
          </select>
          {hasFilters && (
            <button onClick={() => { setFilterType(""); setFilterCity(""); setFilterStyle(""); }}
              className="h-12 px-4 text-xs text-primary hover:underline uppercase tracking-widest font-bold">
              {t("portfolio.filter_clear")}
            </button>
          )}
          <span className="ml-auto text-sm text-muted-foreground uppercase tracking-widest">
            {t("portfolio.projects_count", { count: filtered?.length ?? 0 })}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-16">
          {isLoading ? (
            Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="aspect-[16/9] bg-card animate-pulse border border-border" />
            ))
          ) : filtered?.length === 0 ? (
            <div className="col-span-full py-32 text-center text-muted-foreground border border-border bg-card">
              <p className="text-xl font-light">{t("portfolio.empty")}</p>
              <Button variant="link" className="mt-4 text-primary"
                onClick={() => { setFilterType(""); setFilterCity(""); setFilterStyle(""); }}>
                {t("portfolio.filter_clear")}
              </Button>
            </div>
          ) : (
            filtered?.map((project, idx) => (
              <Link key={project.id} href={projectPath(project)}
                 className="group relative block">
                <div className="relative aspect-[4/3] overflow-hidden bg-card border border-border mb-6">
                  {portfolioCoverImage(project) ? (
                    <ImagePreview
                      src={portfolioCoverImage(project)!}
                      alt={englishImageAlt(project)}
                      descriptionEn={englishImageAlt(project)}
                      className="absolute inset-0 h-full w-full"
                      imageClassName="transition-transform duration-1000 group-hover:scale-105"
                      share={{
                        title: portfolioTitle(project, language),
                        description: project.mapSeoDescription ?? project.description,
                        url: projectPath(project),
                      }}
                       quoteCta={{
                         service: quoteServiceForProject(project),
                         project: portfolioTitle(project, language),
                         reference: project.slug ?? project.id,
                         pageSource: "portfolio-image",
                       }}
                      onTriggerClick={(event) => {
                        event.preventDefault();
                        event.stopPropagation();
                      }}
                    />
                  ) : (
                    <div className="absolute inset-0 flex items-center justify-center text-muted-foreground bg-secondary">{t("common.no_image")}</div>
                  )}
                  {project.isAwarded && (
                    <div className="absolute top-6 right-6 bg-primary text-primary-foreground text-xs font-bold uppercase tracking-widest px-4 py-2">
                      {t("portfolio.award")}
                    </div>
                  )}
                  {project.beforeImages?.[0] && (
                    <div className="absolute bottom-4 left-4 bg-background/80 backdrop-blur-sm border border-border text-xs font-bold uppercase tracking-widest px-3 py-1 text-foreground">
                      {t("portfolio.before_after")}
                    </div>
                  )}
                  <div className="absolute inset-0 bg-background/80 opacity-0 group-hover:opacity-100 transition-opacity duration-500 flex items-center justify-center backdrop-blur-sm">
                    <span className="text-white font-bold uppercase tracking-widest flex items-center gap-2 border border-white/20 px-8 py-4">
                      {t("portfolio.view_case")} <ArrowRight className="w-4 h-4" />
                    </span>
                  </div>
                </div>
                <div className="flex justify-between items-start">
                  <div>
                    <h3 className="text-3xl font-display font-bold uppercase tracking-tight mb-2 group-hover:text-primary transition-colors">{portfolioTitle(project, language)}</h3>
                    <div className="flex items-center gap-4 text-sm text-muted-foreground uppercase tracking-widest font-bold">
                      <span>{project.type}</span>
                      <span className="w-1 h-1 bg-primary rounded-full" />
                      <span>{project.style}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 text-muted-foreground shrink-0 text-sm">
                    <MapPin className="w-4 h-4" /> {project.city}
                  </div>
                </div>
              </Link>
            ))
          )}
        </div>

        {publicMapSettings?.enabled && publicMapSettings.widgetEnabled && publishedMapProjects?.length ? (
          <section className="mt-24 border-t border-border pt-16" aria-labelledby="portfolio-map-title">
            <div className="mb-8 flex flex-col justify-between gap-5 md:flex-row md:items-end">
              <div className="max-w-2xl">
                <div className="text-xs font-bold uppercase tracking-[0.2em] text-primary">
                  {t("studio_home.map_label")}
                </div>
                <h2 id="portfolio-map-title" className="mt-4 text-4xl font-display font-bold uppercase tracking-tight md:text-5xl">
                  {t("studio_home.map_title")}
                </h2>
                <p className="mt-4 text-lg font-light text-muted-foreground">
                  {t("studio_home.map_sub")}
                </p>
              </div>
              <span className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-muted-foreground">
                <MapPin className="h-4 w-4 text-primary" />
                {t("portfolio.projects_count", { count: publishedMapProjects.length })}
              </span>
            </div>
            <CompletedProjectsMap projects={publishedMapProjects} />
          </section>
        ) : null}
      </div>
    </div>
  );
}
