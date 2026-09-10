import { useState } from "react";
import { Plus, Edit, Trash2, Printer, FileDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import {
  useDeleteOrnamentTechnicalSheet,
  useListOrnamentTechnicalSheets,
  type OrnamentTechnicalSheet,
} from "@workspace/api-client-react";
import { printProductionDrawing } from "@/lib/printProductionDrawing";
import TechnicalSheetForm from "@/components/admin/TechnicalSheetForm";

export default function AdminTechnicalSheets() {
  const { data: sheets, isLoading, refetch } = useListOrnamentTechnicalSheets();
  const remove = useDeleteOrnamentTechnicalSheet();
  const { toast } = useToast();
  const [editing, setEditing] = useState<OrnamentTechnicalSheet | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const close = () => { setFormOpen(false); setEditing(null); void refetch(); };
  const deleteSheet = (sheet: OrnamentTechnicalSheet) => {
    if (!confirm(`¿Eliminar "${sheet.name}"? Esta acción no se puede deshacer.`)) return;
    remove.mutate({ id: sheet.id }, {
      onSuccess: () => { toast({ title: "Ficha eliminada" }); void refetch(); },
      onError: (error: Error) => toast({ title: "No se pudo eliminar", description: error.message, variant: "destructive" }),
    });
  };
  return (
    <div className="space-y-8">
      <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
        <div><h1 className="text-3xl font-display font-bold uppercase tracking-tight">Fichas técnicas de ornamentos</h1><p className="text-muted-foreground">Documentación independiente para fabricación, instalación y control interno.</p></div>
        {!formOpen && <Button onClick={() => setFormOpen(true)} className="rounded-none uppercase tracking-widest text-xs font-bold gap-2"><Plus className="h-4 w-4" /> Nueva ficha</Button>}
      </div>
      {formOpen && <TechnicalSheetForm sheet={editing} onSaved={close} onCancel={close} />}
      <div className="border border-border bg-card">
        {isLoading ? <p className="p-8 text-center text-muted-foreground">Cargando fichas...</p> : !sheets?.length ? <p className="p-12 text-center text-muted-foreground">No hay fichas técnicas registradas.</p> : <div className="divide-y divide-border">{sheets.map(sheet => <div className="flex items-center justify-between gap-4 p-5" key={sheet.id}><div><div className="flex items-center gap-3"><h2 className="font-bold">{sheet.name}</h2><span className="text-xs px-2 py-0.5 bg-muted rounded-full font-mono">{sheet.internalCode}</span></div><p className="text-xs text-muted-foreground mt-1">{sheet.pieceType} · {(sheet.materials ?? []).join(", ") || "Sin materiales"} · {sheet.units}</p></div><div className="flex gap-1"><Button variant="ghost" size="icon" onClick={() => printProductionDrawing(sheet, "print")} title="Imprimir plano"><Printer className="h-4 w-4" /></Button><Button variant="ghost" size="icon" onClick={() => printProductionDrawing(sheet, "pdf")} title="Exportar PDF"><FileDown className="h-4 w-4" /></Button><Button variant="ghost" size="icon" onClick={() => { setEditing(sheet); setFormOpen(true); }} title="Editar"><Edit className="h-4 w-4" /></Button><Button variant="ghost" size="icon" onClick={() => deleteSheet(sheet)} title="Eliminar"><Trash2 className="h-4 w-4" /></Button></div></div>)}</div>}
      </div>
    </div>
  );
}
