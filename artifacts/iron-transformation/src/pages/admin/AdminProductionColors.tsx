import { QuoteColorPaletteSettings } from "@/components/admin/QuoteColorPaletteSettings";

export default function AdminProductionColors() {
  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-display font-bold uppercase tracking-tight">Colores de producción</h1>
        <p className="text-muted-foreground">
          Configura los acabados disponibles para nuevos trabajos del taller.
        </p>
      </div>
      <QuoteColorPaletteSettings />
    </div>
  );
}