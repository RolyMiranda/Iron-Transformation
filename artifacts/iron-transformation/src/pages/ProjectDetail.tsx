import { englishImageAlt } from "@/lib/englishImageAlt";
import { useParams, Link, useLocation } from "wouter";
import { useGetPortfolioProject } from "@workspace/api-client-react";
import { ArrowLeft, Award, ExternalLink, MapPin } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useEffect } from "react";
import { useSEO } from "@/hooks/useSEO";
import { trackEvent } from "@/lib/analytics";
import { ImagePreview } from "@/components/ImagePreview";
import { localizedText } from "@/lib/localizedText";
import ProjectShareActions from "@/components/ProjectShareActions";
import { portfolioCoverImage } from "@/lib/portfolioImages";
import { portfolioDescription, portfolioTitle } from "@/lib/portfolioCopy";

export default function ProjectDetail() {
  const { slug } = useParams<{ slug: string }>();
  const { data: project, isLoading } = useGetPortfolioProject(slug ?? "", { query: { enabled: !!slug } as any });
  const [, setLocation] = useLocation();
  const { t, i18n } = useTranslation();
  const language = i18n.language?.startsWith("es") ? "es" : "en";
  const localizedTitle = project ? portfolioTitle(project, language) : "";
  const localizedDescription = project ? portfolioDescription(project, language) : "";
  const localizedChallenge = localizedText(project?.challenge, language);
  const displayCity = project?.city === "Multiple Florida locations" ? undefined : project?.city;

  useEffect(() => {
    if (project) trackEvent("portfolio_view", { projectId: project.id, city: project.city });
  }, [project]);

  useEffect(() => {
    if (project?.slug && project.slug !== slug) setLocation(`/portfolio/${project.slug}`);
  }, [project?.slug, setLocation, slug]);

  useSEO({
    title: project?.mapSeoTitle ?? (project ? `${localizedTitle} – ${project.type}${displayCity ? ` in ${displayCity}` : " in Florida"}` : "Ironwork Case Study"),
    description: project?.mapSeoDescription ?? localizedDescription ?? `See the before and after transformation for ${localizedTitle || "this custom ironwork project"} in ${displayCity ?? "Florida"}.`,
    image: portfolioCoverImage(project),
    seoSlug: project?.slug ? `portfolio/${project.slug}` : slug ? `portfolio/${slug}` : undefined,
  });

  useEffect(() => {
    if (!project) return;
    const publicLocation = [project.mapNeighborhood, displayCity, project.mapPostalCodePartial]
      .filter(Boolean)
      .join(", ");
    const mapsUrl = project.googleMapsUrl
      || (publicLocation
        ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(publicLocation)}`
        : undefined);
    const schema = {
      "@context": "https://schema.org",
      "@type": "CreativeWork",
      name: localizedTitle,
       description: project.mapSeoDescription || localizedDescription || undefined,
      url: window.location.href,
       image: project.galleryImages?.length ? project.galleryImages : portfolioCoverImage(project) ? [portfolioCoverImage(project)!] : undefined,
       about: {
        "@type": "Service",
        name: project.type,
         areaServed: displayCity
           ? { "@type": "City", name: displayCity }
           : { "@type": "AdministrativeArea", name: "Florida" },
        material: project.material,
      },
       ...(displayCity ? {
         location: {
           "@type": "Place",
           name: project.mapAddress || displayCity,
           address: {
             "@type": "PostalAddress",
             addressLocality: displayCity,
              ...(project.mapNeighborhood ? { addressSubLocality: project.mapNeighborhood } : {}),
             addressRegion: "FL",
             addressCountry: "US",
           },
         },
       } : {}),
      ...(mapsUrl ? { sameAs: mapsUrl } : {}),
    };
    const script = document.createElement("script");
    script.type = "application/ld+json";
    script.dataset.projectSchema = "true";
    script.textContent = JSON.stringify(schema);
    document.head.appendChild(script);
    return () => script.remove();
  }, [project]);

  if (isLoading) {
    return <div className="min-h-screen bg-background pt-32 px-6"><div className="container mx-auto animate-pulse h-96 bg-card border border-border" /></div>;
  }
  if (!project) {
    return <div className="min-h-screen bg-background pt-32 px-6 text-center text-muted-foreground"><p>{t("projectDetail.not_found")}</p></div>;
  }

  const isEntranceProject = project.collectionSlugs?.includes("iron-doors") ?? false;
  const isGateProject = project.collectionSlugs?.includes("gates") ?? false;
  const isStairProject = project.collectionSlugs?.includes("stairs") ?? false;
  const isRailingProject = project.collectionSlugs?.includes("railings") ?? false;
  const isFencingProject = project.collectionSlugs?.includes("fencing") ?? false;
  const portfolioHref = isGateProject
    ? "/gates#projects"
    : isEntranceProject
      ? "/iron-doors#projects"
      : isStairProject
        ? "/stairs#projects"
        : isRailingProject
          ? "/railings#projects"
          : isFencingProject
            ? "/fencing#projects"
          : "/portfolio";
  const quoteService = isGateProject ? "gates" : isEntranceProject ? "iron-doors" : isStairProject ? "stairs" : isRailingProject ? "railings" : isFencingProject ? "fencing" : "ironwork";
  const galleryImages = (project.galleryImages ?? []).map((src) => ({ src, label: t("projectDetail.detail") }));
  const beforeAfterImages = [
    ...(project.beforeImages ?? []).map((src) => ({ src, label: t("projectDetail.before") })),
    ...(project.afterImages ?? []).map((src) => ({ src, label: t("projectDetail.detail") })),
  ];
  const collectionLabels = (project.collectionSlugs ?? []).map((slug) => slug.replace(/[-_]/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase()));

  return (
    <div className="pt-32 pb-32 min-h-screen bg-background">
      <div className="container mx-auto px-6 md:px-12">
        <Link href={portfolioHref} className="inline-flex items-center gap-2 text-muted-foreground hover:text-primary transition-colors text-sm uppercase tracking-widest font-bold mb-12">
          <ArrowLeft className="w-4 h-4" /> {t("projectDetail.back")}
        </Link>

        <div className="max-w-4xl mb-16">
          <div className="flex items-center gap-4 text-primary text-sm font-bold uppercase tracking-widest mb-6">
            <span>{project.type}</span>
            {displayCity && (
              <>
                <span className="w-1 h-1 bg-primary rounded-full" />
                <span className="flex items-center gap-1"><MapPin className="w-4 h-4" /> {displayCity}</span>
              </>
            )}
          </div>
          <h1 className="text-5xl md:text-7xl font-display font-bold uppercase tracking-tighter mb-8 leading-tight">{localizedTitle}</h1>
          {localizedDescription && (
            <p className="text-xl md:text-2xl text-muted-foreground font-light leading-relaxed">{localizedDescription}</p>
          )}
          {project.isAwarded && (
            <div className="mt-7 inline-flex items-center gap-2 border border-primary/40 bg-primary/10 px-3 py-2 text-xs font-bold uppercase tracking-widest text-primary">
              <Award className="h-4 w-4" /> {t("projectDetail.featured")}
            </div>
          )}
          <div className="mt-8 flex flex-wrap items-center gap-4 max-w-2xl">
            <Link href={`/quote?service=${quoteService}&reference=${project.id}&project=${encodeURIComponent(localizedTitle)}&reference_image=${encodeURIComponent(portfolioCoverImage(project) || "")}&page_source=portfolio-project`}>
              <div className="flex h-12 items-center justify-center bg-primary px-6 text-xs font-bold uppercase tracking-widest text-primary-foreground transition-colors hover:bg-primary/90">
                {t("projectDetail.similar_cta")}
              </div>
            </Link>
            <ProjectShareActions
              title={localizedTitle}
              description={project.mapSeoDescription ?? localizedDescription}
              imageUrl={portfolioCoverImage(project)}
              url={`/portfolio/${project.slug}`}
            />
          </div>
        </div>

        <div className="mb-20">
          {portfolioCoverImage(project) ? (
            <div className="w-full aspect-[21/9] bg-card border border-border overflow-hidden">
              <ImagePreview
                src={portfolioCoverImage(project)!}
                alt={englishImageAlt(project)}
                descriptionEn={englishImageAlt(project)}
                className="h-full w-full"
                share={{
                  title: localizedTitle,
                  description: project.mapSeoDescription ?? localizedDescription,
                  url: `/portfolio/${project.slug}`,
                }}
                 quoteCta={{
                   service: quoteService,
                   project: localizedTitle,
                   reference: project.slug ?? project.id,
                   pageSource: "project-cover-image",
                 }}
              />
            </div>
          ) : (
            <div className="w-full aspect-[21/9] bg-card border border-border flex items-center justify-center text-muted-foreground">{t("projectDetail.no_image")}</div>
          )}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-16">
          <div className="lg:col-span-1 space-y-12">
            <div className="bg-card border border-border p-8">
              <h3 className="text-sm font-bold uppercase tracking-widest text-muted-foreground mb-6">{t("projectDetail.specs_label")}</h3>
              <div className="space-y-6">
                <div>
                  <div className="text-xs text-muted-foreground uppercase tracking-widest mb-1">{t("projectDetail.style")}</div>
                  <div className="font-bold text-lg">{project.style}</div>
                </div>
                <div>
                  <div className="text-xs text-muted-foreground uppercase tracking-widest mb-1">{t("projectDetail.material")}</div>
                  <div className="font-bold text-lg">{project.material}</div>
                </div>
                {project.relatedProductId && (
                  <div className="pt-6 border-t border-border">
                    <div className="text-xs text-muted-foreground uppercase tracking-widest mb-3">{t("projectDetail.based_on")}</div>
                    <Link href={project.relatedProductSlug ? `/catalog/${project.relatedProductSlug}` : "/catalog"} className="text-primary hover:underline font-bold flex items-center gap-2">
                      {t("projectDetail.view_product")} <ArrowLeft className="w-4 h-4 rotate-180" />
                    </Link>
                  </div>
                )}
                {collectionLabels.length > 0 && (
                  <div className="border-t border-border pt-6">
                    <div className="text-xs text-muted-foreground uppercase tracking-widest mb-3">{t("projectDetail.collections")}</div>
                    <div className="flex flex-wrap gap-2">
                      {collectionLabels.map((label) => (
                        <span key={label} data-testid={`text-project-collection-${label}`} className="border border-border bg-background px-2.5 py-1 text-xs font-semibold">
                          {label}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>

            <div className="bg-primary/10 border border-primary/20 p-8">
              <h3 className="font-display font-bold text-xl uppercase tracking-wide mb-4">{t("projectDetail.want_similar")}</h3>
              <p className="text-muted-foreground mb-6">{t("projectDetail.want_similar_sub")}</p>
              <Link
                href={`/quote?service=${quoteService}&reference=${project.id}&project=${encodeURIComponent(localizedTitle)}&reference_image=${encodeURIComponent(portfolioCoverImage(project) || "")}&page_source=portfolio-project`}
                className="block"
              >
                <div className="flex items-center justify-center w-full bg-primary hover:bg-primary/90 text-primary-foreground rounded-none h-12 uppercase tracking-widest text-xs font-bold">
                  {t("projectDetail.start_quote")}
                </div>
              </Link>
            </div>
            {(project.mapNeighborhood || displayCity || project.mapPostalCodePartial || project.googleMapsUrl) && (
              <div className="bg-card border border-border p-8">
                <h3 className="text-sm font-bold uppercase tracking-widest text-muted-foreground mb-4">Work location</h3>
                <p className="flex items-start gap-2 text-muted-foreground leading-relaxed">
                  <MapPin className="mt-1 h-4 w-4 shrink-0 text-primary" />
                  <span>
                    {[project.mapNeighborhood, displayCity, project.mapPostalCodePartial && `ZIP ${project.mapPostalCodePartial}`]
                      .filter(Boolean)
                      .join(" · ")}
                  </span>
                </p>
                {(project.googleMapsUrl || project.mapNeighborhood || displayCity) && (
                  <a
                    href={project.googleMapsUrl || `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([project.mapNeighborhood, displayCity, project.mapPostalCodePartial].filter(Boolean).join(", "))}`}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-5 inline-flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-primary hover:underline"
                  >
                    Open location in Google Maps <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                )}
              </div>
            )}
          </div>

          <div className="lg:col-span-2 space-y-16">
            {localizedChallenge && (
              <div className="border-l-2 border-primary bg-primary/5 px-6 py-5 sm:px-8">
                <p className="text-xs font-bold uppercase tracking-widest text-primary">{t("projectDetail.brief")}</p>
                <p className="mt-3 text-lg leading-relaxed text-foreground/80">{localizedChallenge}</p>
              </div>
            )}
            {galleryImages.length > 0 && (
              <div>
                <h2 className="text-3xl font-display font-bold uppercase tracking-tight mb-8">{t("projectDetail.gallery")}</h2>
                <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                  {galleryImages.map(({ src, label }, i) => (
                    <div key={`${src}-${i}`} className="relative aspect-[4/3] overflow-hidden border border-border bg-card">
                      <ImagePreview
                        src={src}
                        alt={englishImageAlt(project)}
                        descriptionEn={englishImageAlt(project)}
                        className="h-full w-full"
                         share={{ title: localizedTitle, description: project.mapSeoDescription ?? localizedDescription, url: `/portfolio/${project.slug}` }}
                         quoteCta={{
                           service: quoteService,
                           project: localizedTitle,
                           reference: project.slug ?? project.id,
                           pageSource: "project-gallery-image",
                         }}
                      />
                      <div className="absolute left-4 top-4 bg-background/90 px-3 py-1 text-xs font-bold uppercase tracking-widest text-foreground">
                        {label}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
            {beforeAfterImages.length > 0 && (
              <div>
                <h2 className="text-3xl font-display font-bold uppercase tracking-tight mb-8">
                  {t("projectDetail.before_after")}
                </h2>
                <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                  {beforeAfterImages.map(({ src, label }, i) => (
                    <div key={`before-after-${src}-${i}`} className="relative aspect-[4/3] overflow-hidden border border-border bg-card">
                      <ImagePreview
                        src={src}
                        alt={englishImageAlt(project)}
                        descriptionEn={englishImageAlt(project)}
                        className="h-full w-full"
                        share={{ title: localizedTitle, description: project.mapSeoDescription ?? localizedDescription, url: `/portfolio/${project.slug}` }}
                         quoteCta={{
                           service: quoteService,
                           project: localizedTitle,
                           reference: project.slug ?? project.id,
                           pageSource: "project-before-after-image",
                         }}
                      />
                      <div className="absolute left-4 top-4 bg-background/90 px-3 py-1 text-xs font-bold uppercase tracking-widest text-foreground">
                        {label}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
