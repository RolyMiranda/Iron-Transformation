import { Link } from "wouter";
import { ArrowRight, ArrowUpRight, MapPin } from "lucide-react";
import { Badge } from "@workspace/iron-transformation-design-system/components/ui/badge";
import { Button } from "@workspace/iron-transformation-design-system/components/ui/button";
import type { ServiceProject } from "@/components/ServiceLandingPage";

interface ServiceInstalledWorkProps {
  /** Only completed, non-reference installations should be passed in. */
  projects: ServiceProject[];
  isSpanish: boolean;
  serviceLabel: string;
  portfolioHref?: string;
  /** Extra anchor kept for legacy links (e.g. "gate-projects"). */
  legacyAnchor?: string;
  onQuoteClick?: () => void;
}

/**
 * The single installed-work proof area on a service landing. Catalog / planned
 * designs (isReference) are intentionally excluded by the caller and live in
 * ServiceDesignCatalog instead.
 */
export default function ServiceInstalledWork({
  projects,
  isSpanish,
  serviceLabel,
  portfolioHref,
  legacyAnchor,
  onQuoteClick,
}: ServiceInstalledWorkProps) {
  const [lead, ...rest] = projects;
  return (
    <section
      id="projects"
      className="scroll-mt-24 border-t border-border bg-card px-5 py-16 sm:px-8 md:px-12 lg:px-20 lg:py-24"
      aria-labelledby="service-installed-work-title"
      data-testid="section-service-projects"
    >
      {legacyAnchor && <span id={legacyAnchor} className="block scroll-mt-24" aria-hidden="true" />}
      <div className="mx-auto max-w-7xl">
        <div className="flex flex-col gap-6 border-b border-border pb-8 md:flex-row md:items-end md:justify-between">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
              {isSpanish ? "Trabajo instalado" : "Installed work"}
            </p>
            <h2 id="service-installed-work-title" className="mt-3 font-display text-4xl leading-tight text-foreground md:text-5xl">
              {isSpanish ? `${serviceLabel} terminados en propiedades reales.` : `${serviceLabel} finished on real properties.`}
            </h2>
          </div>
          <p className="max-w-sm text-sm leading-relaxed text-muted-foreground">
            {isSpanish
              ? "Solo fotos de instalaciones completadas. Los diseños del catálogo aparecen arriba como punto de partida."
              : "Only photographs of completed installations. Catalog designs appear above as starting points."}
          </p>
        </div>

        {lead ? (
          <div className="mt-8 grid gap-4 lg:grid-cols-3">
            <ProjectTile project={lead} isSpanish={isSpanish} portfolioHref={portfolioHref} large />
            {rest.map((project) => (
              <ProjectTile key={project.id} project={project} isSpanish={isSpanish} portfolioHref={portfolioHref} />
            ))}
          </div>
        ) : (
          <div className="mt-8 flex flex-col items-start gap-4 border border-dashed border-border bg-background p-8 md:flex-row md:items-center md:justify-between" data-testid="empty-service-projects">
            <div>
              <p className="font-display text-2xl text-foreground">
                {isSpanish ? "Las fotos de instalaciones se publican pronto." : "Installation photography is being published."}
              </p>
              <p className="mt-2 max-w-lg text-sm text-muted-foreground">
                {isSpanish
                  ? "Pide ejemplos de trabajos similares cuando hablemos de tu proyecto."
                  : "Ask us for similar completed work when we review your project."}
              </p>
            </div>
            <Button asChild size="lg">
              <a href="#request-estimate" onClick={onQuoteClick} data-testid="link-service-projects-empty-quote">
                {isSpanish ? "Iniciar tu proyecto" : "Start your project"} <ArrowRight />
              </a>
            </Button>
          </div>
        )}

        {portfolioHref && lead && (
          <div className="mt-8 flex justify-end">
            <Button asChild variant="outline">
              <Link href={portfolioHref} data-testid="link-service-portfolio">
                {isSpanish ? "Ver todo el portfolio" : "See the full portfolio"} <ArrowUpRight />
              </Link>
            </Button>
          </div>
        )}
      </div>
    </section>
  );
}

function ProjectTile({
  project,
  isSpanish,
  portfolioHref,
  large = false,
}: {
  project: ServiceProject;
  isSpanish: boolean;
  portfolioHref?: string;
  large?: boolean;
}) {
  return (
    <Link
      href={project.href ?? portfolioHref ?? "/portfolio"}
      className={`group flex flex-col border border-border bg-background ${large ? "lg:col-span-2 lg:row-span-2" : ""}`}
      data-testid={`link-project-${project.id}`}
    >
      <div className={`relative overflow-hidden bg-muted ${large ? "aspect-[4/3] lg:aspect-auto lg:flex-1" : "aspect-[4/3]"}`}>
        <img
          src={project.imageUrl}
          alt={project.alt ?? project.title}
          className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105 motion-reduce:transition-none motion-reduce:group-hover:scale-100"
          loading="lazy"
          decoding="async"
          data-testid={`img-project-${project.id}`}
        />
        <Badge className="absolute left-3 top-3">{isSpanish ? "Instalación completada" : "Completed installation"}</Badge>
      </div>
      <div className="flex items-start justify-between gap-4 p-4">
        <div className="min-w-0">
          <h3 className="font-sans text-base font-semibold text-foreground">{project.title}</h3>
          {project.location && (
            <p className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
              <MapPin className="h-3 w-3 text-primary" /> {project.location}
            </p>
          )}
        </div>
        <ArrowUpRight className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 motion-reduce:transition-none" />
      </div>
    </Link>
  );
}
