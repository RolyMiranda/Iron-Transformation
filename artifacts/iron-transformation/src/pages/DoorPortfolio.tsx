import { Link } from "wouter";
import { ArrowRight, MapPin } from "lucide-react";
import { useListPortfolio } from "@workspace/api-client-react";
import { useTranslation } from "react-i18next";
import { useSEO } from "@/hooks/useSEO";
import { projectPath } from "@/lib/seoPaths";
import { ImagePreview } from "@/components/ImagePreview";

const ENTRANCE_PROJECT_ORDER = [
  "tampa-bay-classic-ornamental-double-entry-doors",
  "tampa-bay-single-ornamental-iron-entry-doors",
  "tampa-bay-arched-iron-entry-doors",
  "tampa-bay-modern-geometric-double-glass-doors",
  "tampa-bay-interior-ornamental-iron-double-doors",
  "tampa-bay-privacy-security-iron-entry-doors",
  "tampa-bay-pedestrian-garden-iron-gates",
  "tampa-bay-driveway-fence-gate-systems",
];

const SPANISH_TITLES: Record<string, string> = {
  "tampa-bay-classic-ornamental-double-entry-doors": "Puertas dobles ornamentales clásicas",
  "tampa-bay-single-ornamental-iron-entry-doors": "Puertas individuales ornamentales",
  "tampa-bay-arched-iron-entry-doors": "Puertas de entrada arqueadas",
  "tampa-bay-modern-geometric-double-glass-doors": "Puertas dobles geométricas modernas",
  "tampa-bay-interior-ornamental-iron-double-doors": "Puertas dobles ornamentales interiores",
  "tampa-bay-privacy-security-iron-entry-doors": "Puertas de seguridad y privacidad",
  "tampa-bay-pedestrian-garden-iron-gates": "Portones peatonales y de jardín",
  "tampa-bay-driveway-fence-gate-systems": "Sistemas de portones y cercas",
};

export default function DoorPortfolio() {
  const { i18n } = useTranslation();
  const isSpanish = i18n.language?.startsWith("es");
  const { data: projects, isLoading } = useListPortfolio();

  useSEO({
    title: isSpanish
      ? "Portafolio de Entradas de Hierro | Iron Transformation"
      : "Iron Doors & Gates Portfolio | Custom Entrances in Tampa Bay",
    description: isSpanish
      ? "Explora puertas de entrada, puertas interiores, portones peatonales y portones vehiculares hechos a medida para hogares en Tampa Bay."
      : "Explore custom entry doors, interior iron doors, pedestrian gates, and driveway gate systems for homes in the Tampa Bay area.",
    canonical: "https://irontransformation.com/iron-doors/portfolio",
  });

  const legacyEntranceGateSlugs = new Set([
    "tampa-bay-pedestrian-garden-iron-gates",
    "tampa-bay-driveway-fence-gate-systems",
  ]);
  const entranceProjects = projects?.filter((project) =>
    project.city === "Tampa Bay" && (
      ["Iron Doors", "Doors", "Entrances"].includes(project.type)
      || (project.type === "Gates" && legacyEntranceGateSlugs.has(project.slug ?? ""))
    ),
  ) ?? [];
  const orderedProjects = [
    ...ENTRANCE_PROJECT_ORDER
      .map((slug) => entranceProjects.find((project) => project.slug === slug))
      .filter((project): project is NonNullable<typeof project> => Boolean(project)),
    ...entranceProjects.filter((project) => !ENTRANCE_PROJECT_ORDER.includes(project.slug ?? "")),
  ];

  return (
    <div className="min-h-screen bg-background pb-24 pt-32">
      <div className="container mx-auto px-6 md:px-12">
        <div className="mb-16 max-w-4xl">
          <Link
            href="/iron-doors"
            className="mb-10 inline-flex items-center gap-2 text-sm font-bold uppercase tracking-widest text-muted-foreground transition-colors hover:text-primary"
          >
            ← {isSpanish ? "Volver a puertas y portones" : "Back to doors & gates"}
          </Link>
          <div className="mb-5 flex items-center gap-3 text-xs font-bold uppercase tracking-[0.24em] text-primary">
            <span className="h-px w-8 bg-primary" />
            {isSpanish ? "Portafolio de entradas" : "Entrance portfolio"}
          </div>
          <h1 className="mb-6 text-5xl font-display font-bold uppercase leading-[0.9] tracking-[-0.05em] md:text-8xl">
            {isSpanish ? "Entradas de hierro" : "Iron doors"}<br />
            <span className="text-primary">{isSpanish ? "y portones." : "& gates."}</span>
          </h1>
          <p className="max-w-3xl text-xl font-light leading-relaxed text-muted-foreground md:text-2xl">
            {isSpanish
              ? "Un solo lugar para explorar todo lo relacionado con entradas: puertas, portones peatonales, portones vehiculares y sistemas de cercas de la zona de Tampa."
              : "One place to explore everything related to entrances: doors, pedestrian gates, driveway gates, and fence systems from the Tampa Bay area."}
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
            {isSpanish ? "El portafolio de entradas se está preparando." : "The entrance portfolio is being prepared."}
          </div>
        ) : (
          <div className="grid gap-x-8 gap-y-20 md:grid-cols-2">
            {orderedProjects.map((project, index) => (
              <Link
                key={project.id}
                href={projectPath(project)}
                className={`group block ${index % 2 === 1 ? "md:mt-24" : ""}`}
              >
                <div className="relative mb-6 aspect-[4/3] overflow-hidden border border-border bg-card">
                  {project.afterImages?.[0] ? (
                    <ImagePreview
                      src={project.afterImages[0]}
                      alt={project.title}
                      className="absolute inset-0 h-full w-full"
                      imageClassName="transition-transform duration-1000 group-hover:scale-105"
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
                      {isSpanish && project.slug ? SPANISH_TITLES[project.slug] ?? project.title : project.title}
                    </h2>
                    <div className="flex items-center gap-3 text-xs font-bold uppercase tracking-widest text-muted-foreground">
                      <span>
                        {project.type === "Gates"
                          ? (isSpanish ? "Portones" : "Gates")
                          : (isSpanish ? "Puertas" : "Iron doors")}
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