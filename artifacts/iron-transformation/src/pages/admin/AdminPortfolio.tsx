import { useListPortfolio } from "@workspace/api-client-react";
import { Plus, Edit, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function AdminPortfolio() {
  const { data: projects, isLoading } = useListPortfolio();

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-display font-bold uppercase tracking-tight">Portfolio</h1>
          <p className="text-muted-foreground">Manage case studies and project galleries.</p>
        </div>
        <Button className="rounded-none uppercase tracking-widest text-xs font-bold gap-2">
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
                <th className="px-6 py-4 font-bold">Featured</th>
                <th className="px-6 py-4 font-bold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {isLoading ? (
                <tr><td colSpan={5} className="px-6 py-8 text-center text-muted-foreground">Loading projects...</td></tr>
              ) : projects?.length === 0 ? (
                <tr><td colSpan={5} className="px-6 py-8 text-center text-muted-foreground">No projects found.</td></tr>
              ) : (
                projects?.map(project => (
                  <tr key={project.id} className="hover:bg-secondary/50 transition-colors">
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-4">
                        <div className="w-16 h-12 bg-secondary flex-shrink-0 border border-border overflow-hidden">
                          {project.afterImages?.[0] && <img src={project.afterImages[0]} alt="" className="w-full h-full object-cover" />}
                        </div>
                        <div className="font-bold">{project.title}</div>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="font-bold uppercase tracking-widest text-[10px] text-primary">{project.type}</div>
                      <div className="text-muted-foreground">{project.style}</div>
                    </td>
                    <td className="px-6 py-4">{project.city}</td>
                    <td className="px-6 py-4">
                      {project.isFeatured ? (
                        <span className="text-primary font-bold text-xs uppercase tracking-widest">Yes</span>
                      ) : <span className="text-muted-foreground">-</span>}
                    </td>
                    <td className="px-6 py-4 text-right">
                      <div className="flex justify-end gap-2">
                        <button className="p-2 text-muted-foreground hover:text-primary transition-colors"><Edit className="w-4 h-4" /></button>
                        <button className="p-2 text-muted-foreground hover:text-destructive transition-colors"><Trash2 className="w-4 h-4" /></button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
