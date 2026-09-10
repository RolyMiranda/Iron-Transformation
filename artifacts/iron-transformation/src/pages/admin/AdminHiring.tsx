import { useState, useMemo, useRef, useEffect } from "react";
import { format } from "date-fns";
import { useListWelderApplications, useUpdateWelderApplication, getListWelderApplicationsQueryKey, type WelderApplication, type WelderApplicationUpdateStatus } from "@workspace/api-client-react";
import { Search, Phone, Mail, MapPin, Briefcase, Calendar, MessageSquare, Loader2, Save, HardHat } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";

export default function AdminHiring() {
  const { data: applications = [], isLoading } = useListWelderApplications();
  const updateApp = useUpdateWelderApplication();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  const filteredApps = useMemo(() => {
    return applications.filter(app => {
      if (statusFilter !== "all" && app.status !== statusFilter) return false;
      if (search) {
        const term = search.toLowerCase();
        return app.name.toLowerCase().includes(term) || app.email.toLowerCase().includes(term) || app.city.toLowerCase().includes(term);
      }
      return true;
    }).sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }, [applications, search, statusFilter]);

  const selectedApp = useMemo(() => applications.find(a => a.id === selectedId) || null, [applications, selectedId]);

  const [notes, setNotes] = useState("");
  const notesInitRef = useRef<number | null>(null);
  const lastSavedNotesRef = useRef<string>("");

  useEffect(() => {
    if (selectedApp && notesInitRef.current !== selectedApp.id) {
      const initialNotes = selectedApp.adminNotes || "";
      setNotes(initialNotes);
      lastSavedNotesRef.current = initialNotes;
      notesInitRef.current = selectedApp.id;
    }
  }, [selectedApp]);

  const handleStatusChange = (newStatus: WelderApplicationUpdateStatus) => {
    if (!selectedApp) return;
    updateApp.mutate(
      { id: selectedApp.id, data: { status: newStatus } },
      {
        onSuccess: (updated) => {
          queryClient.setQueryData(getListWelderApplicationsQueryKey(), (old: WelderApplication[] | undefined) => 
            old ? old.map(a => a.id === updated.id ? updated : a) : old
          );
          toast({ title: "Estado actualizado", description: "El estado de la aplicación ha sido guardado." });
        },
        onError: () => toast({ title: "No se pudo actualizar", description: "Inténtalo de nuevo.", variant: "destructive" }),
      }
    );
  };

  const handleSaveNotes = () => {
    if (!selectedApp || notes === lastSavedNotesRef.current) return;
    updateApp.mutate(
      { id: selectedApp.id, data: { adminNotes: notes } },
      {
        onSuccess: (updated) => {
          lastSavedNotesRef.current = updated.adminNotes || "";
          queryClient.setQueryData(getListWelderApplicationsQueryKey(), (old: WelderApplication[] | undefined) => 
            old ? old.map(a => a.id === updated.id ? updated : a) : old
          );
          toast({ title: "Notas guardadas", description: "Tus anotaciones han sido guardadas." });
        },
        onError: () => toast({ title: "No se pudieron guardar las notas", description: "Inténtalo de nuevo.", variant: "destructive" }),
      }
    );
  };

  if (isLoading) {
    return (
      <div className="flex min-h-[400px] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="flex h-[calc(100vh-140px)] flex-col gap-6 lg:flex-row">
      {/* Left List Pane */}
      <div className="flex w-full flex-col overflow-hidden rounded-lg border border-border bg-card lg:w-[400px] shrink-0 shadow-sm">
        <div className="flex flex-col gap-4 border-b border-border p-4 bg-muted/30">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold flex items-center gap-2">
              <HardHat className="h-5 w-5 text-primary" />
              Candidatos
            </h2>
            <span className="rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-medium text-primary">
              {filteredApps.length}
            </span>
          </div>
          <div className="relative">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <input
              type="text"
              placeholder="Buscar por nombre, email, ciudad..."
              className="h-9 w-full rounded-md border border-input bg-background pl-9 pr-3 text-sm focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-hide">
            {["all", "new", "reviewing", "contacted", "archived"].map(status => (
              <button
                key={status}
                onClick={() => setStatusFilter(status)}
                className={`whitespace-nowrap rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                  statusFilter === status 
                    ? "bg-primary text-primary-foreground" 
                    : "bg-secondary text-secondary-foreground hover:bg-secondary/80"
                }`}
              >
                {status === "all" ? "Todos" : status.charAt(0).toUpperCase() + status.slice(1)}
              </button>
            ))}
          </div>
        </div>
        <div className="flex-1 overflow-y-auto p-2">
          {filteredApps.length === 0 ? (
            <div className="p-8 text-center text-sm text-muted-foreground">
              No se encontraron candidatos.
            </div>
          ) : (
            <div className="flex flex-col gap-1">
              {filteredApps.map(app => (
                <button
                  key={app.id}
                  onClick={() => setSelectedId(app.id)}
                  className={`flex flex-col items-start gap-2 rounded-md p-3 text-left transition-colors ${
                    selectedId === app.id ? "bg-primary/10" : "hover:bg-muted/50"
                  }`}
                >
                  <div className="flex w-full items-start justify-between gap-2">
                    <span className="font-semibold text-sm truncate">{app.name}</span>
                    <span className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-medium uppercase ${
                      app.status === "new" ? "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400" :
                      app.status === "reviewing" ? "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400" :
                      app.status === "contacted" ? "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400" :
                      "bg-muted text-muted-foreground"
                    }`}>
                      {app.status}
                    </span>
                  </div>
                  <div className="flex w-full items-center justify-between text-xs text-muted-foreground">
                    <span className="flex items-center gap-1"><MapPin className="h-3 w-3" /> {app.city}</span>
                    <span className="flex items-center gap-1"><Briefcase className="h-3 w-3" /> {app.yearsExperience} yrs</span>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Right Detail Pane */}
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-lg border border-border bg-card shadow-sm">
        {selectedApp ? (
          <>
            <div className="flex flex-col gap-4 border-b border-border p-6 sm:flex-row sm:items-start sm:justify-between bg-muted/10">
              <div>
                <h3 className="text-2xl font-bold">{selectedApp.name}</h3>
                <div className="mt-2 flex flex-wrap items-center gap-4 text-sm text-muted-foreground">
                  <a href={`mailto:${selectedApp.email}`} className="flex items-center gap-1 hover:text-primary transition-colors"><Mail className="h-4 w-4" /> {selectedApp.email}</a>
                  <a href={`tel:${selectedApp.phone}`} className="flex items-center gap-1 hover:text-primary transition-colors"><Phone className="h-4 w-4" /> {selectedApp.phone}</a>
                  <span className="flex items-center gap-1"><Calendar className="h-4 w-4" /> {format(new Date(selectedApp.createdAt), "MMM d, yyyy")}</span>
                </div>
              </div>
              <div className="flex flex-col gap-2 sm:items-end">
                <label className="text-xs font-medium text-muted-foreground">Estado del candidato</label>
                <select 
                  value={selectedApp.status}
                  onChange={(e) => handleStatusChange(e.target.value as WelderApplicationUpdateStatus)}
                  disabled={updateApp.isPending}
                  className="h-9 rounded-md border border-input bg-background px-3 py-1 text-sm focus:border-primary focus:outline-none disabled:opacity-50"
                >
                  <option value="new">Nuevo</option>
                  <option value="reviewing">En revisión</option>
                  <option value="contacted">Contactado</option>
                  <option value="archived">Archivado</option>
                </select>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-6">
              <div className="grid grid-cols-1 gap-8 md:grid-cols-2">
                <div className="space-y-6">
                  <div>
                    <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground mb-3 border-b border-border pb-2">Experiencia Profesional</h4>
                    <div className="space-y-3">
                      <div className="flex justify-between">
                        <span className="text-sm font-medium">Años de experiencia:</span>
                        <span className="text-sm">{selectedApp.yearsExperience} años</span>
                      </div>
                      <div className="flex justify-between items-center">
                        <span className="text-sm font-medium">Soldadura MIG:</span>
                        <span className="text-sm">{selectedApp.migExperience ? <span className="text-green-600 font-bold">Sí</span> : <span className="text-muted-foreground">No</span>}</span>
                      </div>
                      <div className="flex justify-between items-center">
                        <span className="text-sm font-medium">Preparación Electrostática:</span>
                        <span className="text-sm">{selectedApp.electrostaticExperience ? <span className="text-green-600 font-bold">Sí</span> : <span className="text-muted-foreground">No</span>}</span>
                      </div>
                      <div className="flex justify-between items-center">
                        <span className="text-sm font-medium">Portones y Barandales:</span>
                        <span className="text-sm">{selectedApp.gatesAndRailingsExperience ? <span className="text-green-600 font-bold">Sí</span> : <span className="text-muted-foreground">No</span>}</span>
                      </div>
                    </div>
                  </div>

                  <div>
                    <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground mb-3 border-b border-border pb-2">Logística</h4>
                    <div className="space-y-3 text-sm">
                      <p><span className="font-medium">Ciudad:</span> {selectedApp.city}</p>
                      <p><span className="font-medium">Disponibilidad:</span> {selectedApp.availability}</p>
                    </div>
                  </div>

                  {selectedApp.message && (
                    <div>
                      <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground mb-3 border-b border-border pb-2 flex items-center gap-2"><MessageSquare className="h-3 w-3" /> Mensaje Adicional</h4>
                      <p className="text-sm whitespace-pre-wrap rounded-md bg-muted/50 p-4 border border-border/50">
                        {selectedApp.message}
                      </p>
                    </div>
                  )}
                </div>

                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground mb-3 border-b border-border pb-2">Notas del Taller (Privadas)</h4>
                  <textarea
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Escribe anotaciones sobre entrevistas, pruebas de soldadura, etc."
                    className="min-h-[250px] w-full resize-none rounded-md border border-input bg-background p-3 text-sm focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                  />
                  <div className="mt-3 flex justify-end">
                    <button
                      onClick={handleSaveNotes}
                      disabled={notes === lastSavedNotesRef.current || updateApp.isPending}
                      className="flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground shadow transition-colors hover:bg-primary/90 disabled:opacity-50"
                    >
                      {updateApp.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                      Guardar notas
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </>
        ) : (
          <div className="flex h-full flex-col items-center justify-center text-muted-foreground">
            <HardHat className="h-12 w-12 opacity-20 mb-4" />
            <p>Selecciona un candidato para ver los detalles.</p>
          </div>
        )}
      </div>
    </div>
  );
}