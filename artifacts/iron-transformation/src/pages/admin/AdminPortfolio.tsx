import { useState } from "react";
import { useListPortfolio, useDeletePortfolioProject } from "@workspace/api-client-react";
import { Plus, Edit, Trash2, Award } from "lucide-react";
import { Button } from "@/components/ui/button";
import PortfolioForm from "@/components/admin/PortfolioForm";
import PortfolioCollectionManager from "@/components/admin/PortfolioCollectionManager";
import { useToast } from "@/hooks/use-toast";
import type { PortfolioProject } from "@workspace/api-client-react";

export default function AdminPortfolio() {
  const { data: projects, isLoading, refetch } = useListPortfolio();
  const deleteProject = useDeletePortfolioProject();
  const { toast } = useToast();

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<PortfolioProject | null>(null);

  const openAdd = () => { setEditing(null); setFormOpen(true); };
  const openEdit = (p: PortfolioProject) => { setEditing(p); setFormOpen(true); };
  const closeForm = () => { setFormOpen(false); setEditing(null); refetch(); };

  const handleDelete = (project: PortfolioProject) => {
    if (!confirm(`Delete "${project.title}"? This cannot be undone.`)) return;
    deleteProject.mutate(project.id, {
      onSuccess: () => {
        toast({ title: "Project deleted", description: project.title });
        refetch();
      },
      onError: (err) => {
        toast({ title: "Error deleting project", description: err.message, variant: "destructive" });
      },
    });
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-display font-bold uppercase tracking-tight">Portfolio</h1>
          <p className="text-muted-foreground">Manage case studies and project galleries.</p>
        </div>
        <Button onClick={openAdd} className="rounded-none uppercase tracking-widest text-xs font-bold gap-2">
          <Plus className="w-4 h-4" /> Add Project
        </Button>
      </div>

      <div className="bg-card border border-border">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="text-xs uppercase tracking-widest text-muted-foreground border-b border-border bg-background/50">
              <tr>
                <th className="px-6 py-4 font-bold">Project</th>
                <th className="px-6 py-4 font-bold">Type & Style</th>
                <th className="px-6 py-4 font-bold">Location</th>
                <th className="px-6 py-4 font-bold">Images</th>
                <th className="px-6 py-4 font-bold">Award</th>
                <th className="px-6 py-4 font-bold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {isLoading ? (
                <tr><td colSpan={6} className="px-6 py-8 text-center text-muted-foreground">Loading projects...</td></tr>
              ) : projects?.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-12 text-center">
                    <p className="text-muted-foreground mb-3">No portfolio projects yet.</p>
                    <button onClick={openAdd} className="text-primary text-xs uppercase tracking-widest font-bold hover:underline">
                      Add your first project →
                    </button>
                  </td>
                </tr>
              ) : (
                projects?.map(project => (
                  <tr key={project.id} className="hover:bg-secondary/50 transition-colors">
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-4">
                        <div className="w-16 h-12 bg-secondary flex-shrink-0 border border-border overflow-hidden">
                          {project.afterImages?.[0]
                            ? <img src={project.afterImages[0]} alt="" className="w-full h-full object-cover" />
                            : <div className="w-full h-full flex items-center justify-center text-muted-foreground text-xs">—</div>
                          }
                        </div>
                        <div>
                          <div className="font-bold">{project.title}</div>
                          <div className="text-xs text-muted-foreground">{project.material}</div>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="font-bold uppercase tracking-widest text-[10px] text-primary">{project.type}</div>
                      <div className="text-muted-foreground">{project.style}</div>
                    </td>
                    <td className="px-6 py-4">{project.city}</td>
                    <td className="px-6 py-4">
                      <span className="text-muted-foreground text-xs font-mono">
                        {(project.beforeImages?.length ?? 0)}B / {(project.afterImages?.length ?? 0)}A
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      {project.isAwarded ? (
                        <Award className="w-4 h-4 text-primary" />
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </td>
                    <td className="px-6 py-4 text-right">
                      <div className="flex justify-end gap-2">
                        <button
                          onClick={() => openEdit(project)}
                          className="p-2 text-muted-foreground hover:text-primary transition-colors"
                          title="Edit project"
                        >
                          <Edit className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleDelete(project)}
                          className="p-2 text-muted-foreground hover:text-destructive transition-colors"
                          title="Delete project"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <PortfolioCollectionManager />
      <PortfolioForm open={formOpen} onClose={closeForm} project={editing} />
    </div>
  );
}
