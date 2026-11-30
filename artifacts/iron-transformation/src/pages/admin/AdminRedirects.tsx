import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { ArrowRight, Plus, Trash2, ToggleLeft, ToggleRight, Info, ExternalLink } from "lucide-react";

const BASE = import.meta.env.BASE_URL?.replace(/\/$/, "") || "";

interface Redirect {
  id: number;
  fromPath: string;
  toPath: string;
  isActive: boolean;
  hitCount: number;
  note: string | null;
  createdAt: string;
}

const api = (path: string, opts?: RequestInit) =>
  fetch(`${BASE}/api${path}`, { credentials: "include", ...opts });

export default function AdminRedirects() {
  const { toast } = useToast();
  const qc = useQueryClient();

  const { data: redirects = [], isLoading } = useQuery<Redirect[]>({
    queryKey: ["redirects"],
    queryFn: () => api("/redirects").then((r) => r.json()),
  });

  const createMut = useMutation({
    mutationFn: (body: { fromPath: string; toPath: string; note?: string }) =>
      api("/redirects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      }).then(async (r) => {
        if (!r.ok) {
          const err = await r.json();
          throw new Error(err.error ?? "Error al crear el redirect");
        }
        return r.json();
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["redirects"] });
      setForm({ fromPath: "", toPath: "", note: "" });
      toast({ title: "✓ Redirect creado" });
    },
    onError: (e: Error) => toast({ title: e.message, variant: "destructive" }),
  });

  const toggleMut = useMutation({
    mutationFn: ({ id, isActive }: { id: number; isActive: boolean }) =>
      api(`/redirects/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive }),
      }).then((r) => r.json()),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["redirects"] }),
  });

  const deleteMut = useMutation({
    mutationFn: (id: number) =>
      api(`/redirects/${id}`, { method: "DELETE" }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["redirects"] });
      toast({ title: "Redirect eliminado" });
    },
  });

  const [form, setForm] = useState({ fromPath: "", toPath: "", note: "" });
  const [confirmDelete, setConfirmDelete] = useState<number | null>(null);

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.fromPath || !form.toPath) return;
    createMut.mutate(form);
  };

  return (
    <div className="space-y-10">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Redirecciones 301</h1>
        <p className="text-muted-foreground mt-1 text-sm max-w-2xl">
          Cuando cambies una URL, agrega aquí una redirección para que Google transfiera el
          posicionamiento a la nueva dirección y los enlaces externos no se rompan.
        </p>
      </div>

      {/* Info box */}
      <div className="flex gap-3 p-4 rounded-sm border border-border bg-card text-sm">
        <Info className="w-4 h-4 shrink-0 mt-0.5 text-primary" />
        <div className="text-muted-foreground space-y-1">
          <p><strong className="text-foreground">¿Cuándo usar una redirección 301?</strong> Cuando migras páginas,
          cambias slugs de productos o portafolio, o mueves secciones completas del sitio.</p>
          <p>El <strong className="text-foreground">301</strong> es permanente: Google transfiere casi todo el
          PageRank a la nueva URL. Una redirección activa tiene efecto inmediato — sin reiniciar el servidor.</p>
        </div>
      </div>

      {/* Create form */}
      <div className="rounded-sm border border-border bg-card p-6">
        <h2 className="font-semibold mb-5">Agregar redirección</h2>
        <form onSubmit={handleCreate} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider block mb-1.5">
                URL de origen (de)
              </label>
              <input
                type="text"
                value={form.fromPath}
                onChange={(e) => setForm((f) => ({ ...f, fromPath: e.target.value }))}
                placeholder="/pagina-vieja"
                required
                className="w-full bg-secondary border border-border rounded-sm px-3 py-2 text-sm focus:outline-none focus:border-primary transition-colors font-mono"
              />
              <p className="text-[11px] text-muted-foreground mt-1">Debe empezar con /</p>
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider block mb-1.5">
                URL de destino (a)
              </label>
              <input
                type="text"
                value={form.toPath}
                onChange={(e) => setForm((f) => ({ ...f, toPath: e.target.value }))}
                placeholder="/pagina-nueva o https://..."
                required
                className="w-full bg-secondary border border-border rounded-sm px-3 py-2 text-sm focus:outline-none focus:border-primary transition-colors font-mono"
              />
            </div>
          </div>
          <div>
              <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider block mb-1.5">
                Nota opcional
            </label>
            <input
              type="text"
              value={form.note}
              onChange={(e) => setForm((f) => ({ ...f, note: e.target.value }))}
                placeholder="Ej.: Producto renombrado en migración de feb. 2026"
              className="w-full bg-secondary border border-border rounded-sm px-3 py-2 text-sm focus:outline-none focus:border-primary transition-colors"
            />
          </div>
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={createMut.isPending}
              className="flex items-center gap-2 px-5 py-2.5 bg-primary text-primary-foreground rounded-sm font-medium text-sm hover:bg-primary/90 disabled:opacity-50 transition-colors"
            >
              <Plus className="w-4 h-4" />
              {createMut.isPending ? "Guardando…" : "Agregar redirección"}
            </button>
          </div>
        </form>
      </div>

      {/* Table */}
      <div>
          <h2 className="font-semibold mb-4">
            Redirecciones configuradas{" "}
          <span className="text-muted-foreground font-normal">({redirects.length})</span>
        </h2>

        {isLoading ? (
            <p className="text-muted-foreground text-sm">Cargando…</p>
        ) : redirects.length === 0 ? (
          <div className="rounded-sm border border-dashed border-border p-12 text-center text-muted-foreground text-sm">
            No hay redirecciones configuradas todavía.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border">
                  <th className="text-left py-3 px-4 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Estado</th>
                  <th className="text-left py-3 px-4 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Origen</th>
                  <th className="text-left py-3 px-4 text-xs font-semibold text-muted-foreground uppercase tracking-wider"></th>
                  <th className="text-left py-3 px-4 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Destino</th>
                  <th className="text-left py-3 px-4 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Visitas</th>
                  <th className="text-left py-3 px-4 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Nota</th>
                  <th className="py-3 px-4"></th>
                </tr>
              </thead>
              <tbody>
                {redirects.map((r) => (
                  <tr key={r.id} className={`border-b border-border transition-colors ${r.isActive ? "" : "opacity-40"}`}>
                    <td className="py-3 px-4">
                      <button
                        onClick={() => toggleMut.mutate({ id: r.id, isActive: !r.isActive })}
                        className="text-muted-foreground hover:text-primary transition-colors"
                          title={r.isActive ? "Desactivar" : "Activar"}
                      >
                        {r.isActive ? (
                          <ToggleRight className="w-5 h-5 text-primary" />
                        ) : (
                          <ToggleLeft className="w-5 h-5" />
                        )}
                      </button>
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-foreground">{r.fromPath}</td>
                    <td className="py-3 px-4 text-muted-foreground">
                      <ArrowRight className="w-4 h-4" />
                    </td>
                    <td className="py-3 px-4 font-mono text-xs">
                      <a
                        href={r.toPath}
                        target="_blank"
                        rel="noreferrer"
                        className="text-primary hover:underline underline-offset-2 flex items-center gap-1"
                      >
                        {r.toPath.length > 40 ? r.toPath.slice(0, 40) + "…" : r.toPath}
                        <ExternalLink className="w-3 h-3 shrink-0" />
                      </a>
                    </td>
                    <td className="py-3 px-4 text-muted-foreground text-xs">{r.hitCount.toLocaleString()}</td>
                    <td className="py-3 px-4 text-muted-foreground text-xs max-w-[160px] truncate">{r.note ?? "—"}</td>
                    <td className="py-3 px-4">
                      {confirmDelete === r.id ? (
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => { deleteMut.mutate(r.id); setConfirmDelete(null); }}
                            className="text-xs text-red-500 font-medium hover:underline"
                           >Confirmar</button>
                          <button
                            onClick={() => setConfirmDelete(null)}
                            className="text-xs text-muted-foreground hover:underline"
                          >Cancelar</button>
                        </div>
                      ) : (
                        <button
                          onClick={() => setConfirmDelete(r.id)}
                          className="text-muted-foreground hover:text-destructive transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
