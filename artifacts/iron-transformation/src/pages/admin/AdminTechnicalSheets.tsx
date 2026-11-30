import { useEffect, useState } from "react";
import { Plus, Edit, Trash2, Printer, FileDown, Search, Box, Image as ImageIcon, Eye } from "lucide-react";
import { Link } from "wouter";
import { Button } from "@workspace/iron-transformation-design-system/components/ui/button";
import { Input } from "@workspace/iron-transformation-design-system/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import {
  useDeleteOrnamentTechnicalSheet,
  useListOrnamentTechnicalSheets,
  type OrnamentTechnicalSheet,
} from "@workspace/api-client-react";
import { printProductionDrawing } from "@/lib/printProductionDrawing";
import TechnicalSheetForm from "@/components/admin/TechnicalSheetForm";

export default function AdminTechnicalSheets() {
  const { data: sheets, isLoading, isError, refetch } = useListOrnamentTechnicalSheets();
  const remove = useDeleteOrnamentTechnicalSheet();
  const { toast } = useToast();
  const [editing, setEditing] = useState<OrnamentTechnicalSheet | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [handledRouteAction, setHandledRouteAction] = useState(false);

  const close = () => { setFormOpen(false); setEditing(null); void refetch(); };

  useEffect(() => {
    if (handledRouteAction || !sheets) return;
    const params = new URLSearchParams(window.location.search);
    const editId = Number(params.get("edit"));
    const requested = Number.isInteger(editId) && editId > 0
      ? sheets.find((item) => item.id === editId)
      : undefined;
    if (requested) {
      setEditing(requested);
      setFormOpen(true);
      window.history.replaceState(null, "", window.location.pathname);
    } else if (params.get("new") === "1") {
      setEditing(null);
      setFormOpen(true);
      window.history.replaceState(null, "", window.location.pathname);
    }
    setHandledRouteAction(true);
  }, [handledRouteAction, sheets]);

  const deleteSheet = (sheet: OrnamentTechnicalSheet) => {
    if (!confirm(`¿Eliminar "${sheet.name}"? Esta acción no se puede deshacer.`)) return;
    remove.mutate({ id: sheet.id }, {
      onSuccess: () => { toast({ title: "Ficha eliminada" }); void refetch(); },
      onError: (error: Error) => toast({ title: "No se pudo eliminar", description: error.message, variant: "destructive" }),
    });
  };

  const filteredSheets = (sheets || []).filter(s =>
    s.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    s.internalCode?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    s.pieceType?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      {!formOpen && (
        <>
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <h1 className="text-3xl font-bold tracking-tight text-foreground">Ornamentos</h1>
              <p className="text-muted-foreground mt-1 text-sm">
                Un solo flujo para ficha, análisis IA, producto de tienda y preparación mayorista.
              </p>
            </div>
              <div className="flex flex-wrap gap-2">
                <Button asChild variant="outline" className="gap-2">
                  <Link href="/admin/shop-preview"><Eye className="h-4 w-4" /> Vista previa de la tienda</Link>
                </Button>
                <Button onClick={() => setFormOpen(true)} className="gap-2">
                  <Plus className="h-4 w-4" /> Nueva Ficha
                </Button>
              </div>
          </div>

          <div className="flex items-center gap-2 max-w-sm">
            <div className="relative flex-1">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Buscar por nombre, código o tipo..."
                className="pl-9 bg-card"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
          </div>
        </>
      )}

      {formOpen ? (
        <TechnicalSheetForm sheet={editing} onSaved={close} onCancel={close} />
      ) : (
        <div className="grid gap-3">
          {isLoading ? (
            <div className="flex items-center justify-center p-12 text-muted-foreground bg-card border border-border rounded-lg shadow-sm">
              <span className="flex items-center gap-2"><Box className="h-4 w-4 animate-pulse" /> Cargando fichas...</span>
            </div>
          ) : isError ? (
            <div className="flex flex-col items-center justify-center gap-3 p-12 text-center bg-card border border-border rounded-lg shadow-sm">
              <p className="font-medium text-foreground">No se pudieron cargar las fichas técnicas.</p>
              <p className="text-sm text-muted-foreground">Vuelve a intentarlo; no se modificó ninguna ficha.</p>
              <Button type="button" variant="outline" onClick={() => void refetch()}>Reintentar</Button>
            </div>
          ) : filteredSheets.length === 0 ? (
            <div className="flex flex-col items-center justify-center p-16 text-center bg-card border border-border rounded-lg shadow-sm">
              <Box className="h-10 w-10 text-muted-foreground/40 mb-3" />
              <p className="font-medium text-foreground">No se encontraron fichas técnicas</p>
              <p className="text-sm text-muted-foreground mt-1 max-w-sm">
                {searchTerm ? "Intenta con otros términos de búsqueda." : "Crea tu primera ficha técnica para comenzar a registrar ornamentos."}
              </p>
              {!searchTerm && (
                <Button onClick={() => setFormOpen(true)} variant="outline" className="mt-6 gap-2">
                  <Plus className="h-4 w-4" /> Crear Ficha
                </Button>
              )}
            </div>
          ) : (
            filteredSheets.map(sheet => (
              <div
                key={sheet.id}
                className="group flex flex-col sm:flex-row gap-4 p-4 items-start sm:items-center justify-between bg-card border border-border rounded-lg shadow-sm hover:border-primary/40 transition-colors"
              >
                <div className="flex items-center gap-4 flex-1 overflow-hidden">
                  <div className="h-16 w-16 shrink-0 bg-wholesale-surface rounded-md border border-border overflow-hidden flex items-center justify-center">
                    {sheet.imageUrls?.[0] ? (
                      <img src={sheet.imageUrls[0]} alt={sheet.name} className="h-full w-full object-contain" />
                    ) : (
                      <ImageIcon className="h-6 w-6 text-muted-foreground/30" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h2 className="font-bold text-base truncate" title={sheet.name}>{sheet.name}</h2>
                      {sheet.internalCode && (
                        <span className="text-[10px] px-2 py-0.5 bg-secondary text-secondary-foreground rounded-sm font-mono font-medium tracking-wide">
                          {sheet.internalCode}
                        </span>
                      )}
                      {sheet.relatedProductId != null && (
                        <span className="text-[10px] px-2 py-0.5 bg-primary/10 text-primary rounded-sm font-medium tracking-wide">
                          Producto de tienda vinculado
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-3 text-xs text-muted-foreground mt-1.5 flex-wrap">
                      <span className="flex items-center gap-1 font-medium text-foreground/80">
                        <Box className="h-3.5 w-3.5" />
                        {sheet.pieceType || "Sin tipo"}
                      </span>
                      <span>•</span>
                      <span className="truncate max-w-[200px]" title={(sheet.materials ?? []).join(", ") || "Sin materiales"}>
                        {(sheet.materials ?? []).join(", ") || "Sin materiales"}
                      </span>
                      <span>•</span>
                      <span className="uppercase font-mono">{sheet.units}</span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0 self-end sm:self-auto opacity-100 sm:opacity-60 group-hover:opacity-100 transition-opacity">
                  <Button variant="ghost" size="icon" className="h-8 w-8 hover:text-primary" onClick={() => printProductionDrawing(sheet, "print")} title="Imprimir Plano">
                    <Printer className="h-4 w-4" />
                    <span className="sr-only">Imprimir</span>
                  </Button>
                  <Button variant="ghost" size="icon" className="h-8 w-8 hover:text-primary" onClick={() => printProductionDrawing(sheet, "pdf")} title="Guardar como PDF">
                    <FileDown className="h-4 w-4" />
                    <span className="sr-only">PDF</span>
                  </Button>
                  <div className="w-px h-4 bg-border mx-1" />
                  <Button variant="ghost" size="icon" className="h-8 w-8 hover:text-primary" onClick={() => { setEditing(sheet); setFormOpen(true); }} title="Editar Ficha">
                    <Edit className="h-4 w-4" />
                    <span className="sr-only">Editar</span>
                  </Button>
                  <Button variant="ghost" size="icon" className="h-8 w-8 hover:text-destructive" onClick={() => deleteSheet(sheet)} title="Eliminar Ficha">
                    <Trash2 className="h-4 w-4" />
                    <span className="sr-only">Eliminar</span>
                  </Button>
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
