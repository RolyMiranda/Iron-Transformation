import { useMemo, useState } from "react";
import { Award, Edit, ExternalLink, Image as ImageIcon, Plus, RefreshCw, Search, Trash2 } from "lucide-react";
import { Link } from "wouter";
import { useListPortfolioAdmin, useDeletePortfolioProject, type PortfolioProject } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import PortfolioForm from "@/components/admin/PortfolioForm";
import PortfolioCollectionManager from "@/components/admin/PortfolioCollectionManager";
import { useToast } from "@/hooks/use-toast";
import ProjectShareActions from "@/components/ProjectShareActions";
import { portfolioCoverImage } from "@/lib/portfolioImages";

function coverImage(project: PortfolioProject) {
  return portfolioCoverImage(project);
}

export default function AdminPortfolio() {
  const { data: projects, isLoading, isError, error, refetch, isFetching } = useListPortfolioAdmin();
  const deleteProject = useDeletePortfolioProject();
  const { toast } = useToast();
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<PortfolioProject | null>(null);
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");

  const types = useMemo(
    () => [...new Set((projects ?? []).map((project) => project.type).filter(Boolean))].sort(),
    [projects],
  );
  const filteredProjects = useMemo(() => {
    const term = search.trim().toLowerCase();
    return (projects ?? []).filter((project) => {
      const matchesType = typeFilter === "all" || project.type === typeFilter;
      const haystack = [project.title, project.city, project.material, project.style, project.type].join(" ").toLowerCase();
      return matchesType && (!term || haystack.includes(term));
    });
  }, [projects, search, typeFilter]);

  const openAdd = () => {
    setEditing(null);
    setFormOpen(true);
  };
  const openEdit = (project: PortfolioProject) => {
    setEditing(project);
    setFormOpen(true);
  };
  const closeForm = () => {
    setFormOpen(false);
    setEditing(null);
    refetch();
  };

  const handleDelete = (project: PortfolioProject) => {
    if (!confirm(`¿Eliminar "${project.title}"? Esta acción no se puede deshacer.`)) return;
    deleteProject.mutate(project.id, {
      onSuccess: () => {
        toast({ title: "Proyecto eliminado", description: project.title });
        refetch();
      },
      onError: (deleteError) => {
        toast({ title: "No se pudo eliminar el proyecto", description: deleteError.message, variant: "destructive" });
      },
    });
  };

  return (
    <div className="space-y-8">
      <header className="flex flex-col gap-5 border-b border-border pb-7 lg:flex-row lg:items-end lg:justify-between">
        <div>
           <p className="label-eyebrow text-primary">Archivo del estudio</p>
          <div className="mt-2 flex items-end gap-3">
             <h1 className="font-display text-4xl font-bold uppercase tracking-tight">Portafolio</h1>
             {projects && <span className="mb-1 text-sm text-muted-foreground">{projects.length} proyectos</span>}
          </div>
           <p className="mt-2 max-w-xl text-sm text-muted-foreground">Administra casos de estudio, secuencias de imágenes y ubicación en colecciones desde un solo espacio de trabajo.</p>
        </div>
        <Button data-testid="button-add-portfolio-project" onClick={openAdd} className="gap-2 rounded-none uppercase tracking-[0.15em] text-xs font-bold">
           <Plus className="h-4 w-4" /> Agregar proyecto
        </Button>
      </header>

      <section className="border border-border bg-card">
        <div className="flex flex-col gap-3 border-b border-border p-4 md:flex-row md:items-center md:justify-between">
          <div className="relative min-w-0 flex-1 md:max-w-md">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              data-testid="input-search-portfolio"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              className="h-10 rounded-none border-border bg-background pl-9 text-sm"
               placeholder="Buscar por título, ciudad o material…"
               aria-label="Buscar proyectos del portafolio"
            />
          </div>
          <div className="flex items-center gap-2 overflow-x-auto">
             <span className="shrink-0 text-[10px] font-bold uppercase tracking-[0.16em] text-muted-foreground">Filtrar</span>
             <button type="button" data-testid="button-filter-all" onClick={() => setTypeFilter("all")} className={`shrink-0 border px-3 py-2 text-[10px] font-bold uppercase tracking-wider transition-colors ${typeFilter === "all" ? "border-primary bg-primary text-primary-foreground" : "border-border text-muted-foreground hover:text-foreground"}`}>Todos</button>
            {types.map((type) => (
               <button key={type} type="button" data-testid={`button-filter-${type}`} onClick={() => setTypeFilter(type)} className={`shrink-0 border px-3 py-2 text-[10px] font-bold uppercase tracking-wider transition-colors ${typeFilter === type ? "border-primary bg-primary text-primary-foreground" : "border-border text-muted-foreground hover:text-foreground"}`}>
                {type}
              </button>
            ))}
            <button type="button" data-testid="button-refresh-portfolio" onClick={() => refetch()} className="ml-auto shrink-0 border border-border p-2 text-muted-foreground transition-colors hover:text-foreground" title="Actualizar proyectos">
              <RefreshCw className={`h-4 w-4 ${isFetching ? "animate-spin" : ""}`} />
            </button>
          </div>
        </div>

        {isLoading ? (
          <div className="space-y-px bg-border p-px" data-testid="status-loading-portfolio">
            {[1, 2, 3].map((row) => <div key={row} className="h-20 animate-pulse bg-card" />)}
          </div>
        ) : isError ? (
          <div className="flex flex-col items-center justify-center gap-3 px-6 py-16 text-center" data-testid="status-error-portfolio">
             <p className="text-sm font-semibold">No se pudo cargar el portafolio.</p>
             <p className="max-w-md text-xs text-muted-foreground">{error instanceof Error ? error.message : "Intenta de nuevo en un momento."}</p>
             <Button data-testid="button-retry-portfolio" variant="outline" onClick={() => refetch()} className="rounded-none text-xs uppercase tracking-wider">Reintentar</Button>
          </div>
        ) : filteredProjects.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-3 px-6 py-16 text-center" data-testid="status-empty-portfolio">
            <div className="flex h-12 w-12 items-center justify-center border border-primary/30 bg-primary/10 text-primary"><ImageIcon className="h-5 w-5" /></div>
             <p className="text-sm font-semibold">{projects?.length ? "Ningún proyecto coincide con esta búsqueda." : "Todavía no hay proyectos en el portafolio."}</p>
             <p className="max-w-sm text-xs text-muted-foreground">{projects?.length ? "Prueba con otro título, ciudad o filtro de tipo." : "Empieza con el primer caso de estudio y crea su galería pública paso a paso."}</p>
             {projects?.length === 0 && <button type="button" data-testid="button-add-first-project" onClick={openAdd} className="text-[10px] font-bold uppercase tracking-[0.16em] text-primary hover:underline">Agrega tu primer proyecto</button>}
          </div>
        ) : (
          <>
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-border bg-background/60 text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
                  <tr>
                     <th className="px-5 py-4 font-bold">Proyecto</th>
                     <th className="px-5 py-4 font-bold">Clasificación</th>
                     <th className="px-5 py-4 font-bold">Galería</th>
                     <th className="px-5 py-4 font-bold">Ubicación</th>
                     <th className="px-5 py-4 text-right font-bold">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {filteredProjects.map((project) => {
                    const image = coverImage(project);
                    return (
                      <tr key={project.id} data-testid={`row-portfolio-project-${project.id}`} className="group transition-colors hover:bg-secondary/40">
                        <td className="px-5 py-4">
                          <div className="flex min-w-[270px] items-center gap-4">
                            <div className="h-14 w-20 shrink-0 overflow-hidden border border-border bg-secondary">
                              {image ? <img data-testid={`img-cover-project-${project.id}`} src={image} alt="" className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105" /> : <div className="flex h-full items-center justify-center text-muted-foreground"><ImageIcon className="h-4 w-4" /></div>}
                            </div>
                            <div className="min-w-0">
                              <button type="button" data-testid={`button-edit-title-${project.id}`} onClick={() => openEdit(project)} className="block max-w-[250px] truncate text-left font-bold hover:text-primary">{project.title}</button>
                               <p className="mt-1 truncate text-xs text-muted-foreground">{project.city} · {project.material}</p>
                            </div>
                          </div>
                        </td>
                        <td className="px-5 py-4"><p className="text-[10px] font-bold uppercase tracking-wider text-primary">{project.type}</p><p className="mt-1 text-xs text-muted-foreground">{project.style}</p></td>
                         <td className="px-5 py-4"><p className="font-mono text-xs">{project.galleryImages?.length ?? 0}G <span className="text-muted-foreground">/</span> {project.beforeImages?.length ?? 0}B <span className="text-muted-foreground">/</span> {project.afterImages?.length ?? 0}A</p>{coverImage(project) && <p className="mt-1 text-[10px] text-muted-foreground">Portada definida</p>}</td>
                         <td className="px-5 py-4"><div className="flex flex-wrap items-center gap-1.5">{project.collectionSlugs?.slice(0, 2).map((slug) => <span key={slug} className="border border-border px-2 py-1 text-[9px] uppercase tracking-wider">{slug.replace(/-/g, " ")}</span>)}{(project.collectionSlugs?.length ?? 0) > 2 && <span className="text-[10px] text-muted-foreground">+{project.collectionSlugs.length - 2}</span>}{project.isAwarded && <Award className="ml-1 h-4 w-4 text-primary" />}</div></td>
                          <td className="px-5 py-4"><div className="flex justify-end gap-1">{project.slug && <Link data-testid={`link-open-project-${project.id}`} href={`/portfolio/${project.slug}`} target="_blank" rel="noreferrer" className="p-2 text-muted-foreground transition-colors hover:text-primary" title="Abrir proyecto público"><ExternalLink className="h-4 w-4" /></Link>}<ProjectShareActions compact title={project.title} description={project.description} imageUrl={coverImage(project)} url={project.slug ? `/portfolio/${project.slug}` : undefined} /><button type="button" data-testid={`button-edit-project-${project.id}`} onClick={() => openEdit(project)} className="p-2 text-muted-foreground transition-colors hover:text-primary" title="Editar proyecto"><Edit className="h-4 w-4" /></button><button type="button" data-testid={`button-delete-project-${project.id}`} onClick={() => handleDelete(project)} className="p-2 text-muted-foreground transition-colors hover:text-destructive" title="Eliminar proyecto"><Trash2 className="h-4 w-4" /></button></div></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <div className="divide-y divide-border md:hidden">
              {filteredProjects.map((project) => {
                const image = coverImage(project);
                return (
                  <article key={project.id} data-testid={`card-portfolio-project-${project.id}`} className="flex gap-4 p-4">
                    <div className="h-20 w-24 shrink-0 overflow-hidden border border-border bg-secondary">{image ? <img src={image} alt="" className="h-full w-full object-cover" /> : <div className="flex h-full items-center justify-center text-muted-foreground"><ImageIcon className="h-4 w-4" /></div>}</div>
                    <div className="min-w-0 flex-1">
                      <button type="button" onClick={() => openEdit(project)} className="max-w-full truncate text-left text-sm font-bold">{project.title}</button>
                       <p className="mt-1 text-xs text-muted-foreground">{project.type} · {project.city}</p>
                       <p className="mt-1 font-mono text-[10px] text-muted-foreground">{project.galleryImages?.length ?? 0} galería / {project.beforeImages?.length ?? 0} antes / {project.afterImages?.length ?? 0} después</p>
                       <div className="mt-3 flex items-center gap-3"><button type="button" data-testid={`button-edit-mobile-${project.id}`} onClick={() => openEdit(project)} className="text-[10px] font-bold uppercase tracking-wider text-primary">Editar</button>{project.slug && <Link data-testid={`link-open-mobile-${project.id}`} href={`/portfolio/${project.slug}`} target="_blank" rel="noreferrer" className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Abrir</Link>}<button type="button" data-testid={`button-delete-mobile-${project.id}`} onClick={() => handleDelete(project)} className="text-[10px] font-bold uppercase tracking-wider text-destructive">Eliminar</button></div>
                    </div>
                  </article>
                );
              })}
            </div>
          </>
        )}
      </section>

      <PortfolioCollectionManager />
      <PortfolioForm open={formOpen} onClose={closeForm} project={editing} mapMode />
    </div>
  );
}