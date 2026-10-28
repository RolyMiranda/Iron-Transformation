import { Button } from "@workspace/iron-transformation-design-system/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@workspace/iron-transformation-design-system/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@workspace/iron-transformation-design-system/components/ui/select";
import { Slider } from "@workspace/iron-transformation-design-system/components/ui/slider";
import type { ShowroomVisualSettings } from "./model";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  settings: ShowroomVisualSettings;
  onChange: (settings: ShowroomVisualSettings) => void;
  onEnableMotion: () => void;
  motionEnabled: boolean;
  motionSupported: boolean;
  motionError: string;
  spanish: boolean;
};

export function VisualStudioDialog({
  open, onOpenChange, settings, onChange, onEnableMotion, motionEnabled, motionSupported, motionError, spanish,
}: Props) {
  const toggle = (key: "magnifier" | "metalShine" | "parallax", label: string) => (
    <Button
      type="button"
      variant={settings[key] ? "default" : "outline"}
      aria-pressed={settings[key]}
      className="min-h-12 justify-start whitespace-normal text-left"
      onClick={() => onChange({ ...settings, [key]: !settings[key] })}
    >
      {settings[key] ? (spanish ? "Activado" : "On") : (spanish ? "Desactivado" : "Off")} · {label}
    </Button>
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[88dvh] max-w-xl overflow-y-auto">
        <DialogTitle className="font-sans text-xl font-semibold">
          {spanish ? "Estudio visual" : "Visual studio"}
        </DialogTitle>
        <DialogDescription className="text-sm leading-relaxed">
          {spanish
            ? "Prueba iluminación, acabados y efectos del showroom. Estos controles son una vista ilustrativa; no cambian los datos del producto ni la cotización."
            : "Preview lighting, finishes, and showroom effects. These controls are illustrative and do not change product details or quote options."}
        </DialogDescription>

        <section className="space-y-3 border border-border bg-card p-4">
          <div className="flex items-center justify-between gap-3">
            <label htmlFor="showroom-time-of-day" className="text-sm font-semibold">
              {spanish ? "Hora del día" : "Time of day"}
            </label>
            <span className="text-sm font-medium text-primary">
              {settings.timeOfDay < 34 ? (spanish ? "Día" : "Day") : settings.timeOfDay < 68 ? (spanish ? "Atardecer" : "Sunset") : (spanish ? "Noche" : "Night")}
            </span>
          </div>
          <Slider
            value={[settings.timeOfDay]}
            min={0}
            max={100}
            step={1}
            onValueChange={([timeOfDay]) => onChange({ ...settings, timeOfDay })}
            className="py-2"
            aria-label={spanish ? "Hora del día" : "Time of day"}
          />
          <div className="flex justify-between text-xs text-muted-foreground">
            <span>{spanish ? "Día" : "Day"}</span><span>{spanish ? "Atardecer" : "Sunset"}</span><span>{spanish ? "Noche" : "Night"}</span>
          </div>
        </section>

        <section className="space-y-2 border border-border bg-card p-4">
          <label className="text-sm font-semibold">
            {spanish ? "Acabado de vista previa" : "Preview finish"}
          </label>
          <Select value={settings.finish} onValueChange={(finish) => onChange({ ...settings, finish: finish as ShowroomVisualSettings["finish"] })}>
            <SelectTrigger className="min-h-12 w-full text-base"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="black">{spanish ? "Negro mate" : "Matte black"}</SelectItem>
              <SelectItem value="graphite">{spanish ? "Grafito" : "Graphite"}</SelectItem>
              <SelectItem value="bronze">{spanish ? "Bronce" : "Bronze"}</SelectItem>
              <SelectItem value="white">{spanish ? "Blanco" : "White"}</SelectItem>
              <SelectItem value="wood">{spanish ? "Tono madera" : "Wood tone"}</SelectItem>
            </SelectContent>
          </Select>
          <p className="text-xs leading-relaxed text-muted-foreground">
            {spanish ? "Simulación visual: confirma el acabado disponible en la ficha del catálogo." : "Visual simulation: confirm available finishes in the catalog product details."}
          </p>
        </section>

        <section className="space-y-2 border border-border bg-card p-4">
          <h3 className="text-sm font-semibold">{spanish ? "Efectos interactivos" : "Interactive effects"}</h3>
          <div className="grid gap-2 sm:grid-cols-2">
            {toggle("magnifier", spanish ? "Lupa de detalle" : "Detail magnifier")}
            {toggle("metalShine", spanish ? "Brillo metálico" : "Metal shine")}
            {toggle("parallax", spanish ? "Movimiento panorámico del puntero" : "Pointer-driven panorama")}
          </div>
          {motionSupported && (
            <Button type="button" variant={motionEnabled ? "default" : "outline"} className="min-h-12 w-full whitespace-normal" onClick={onEnableMotion}>
              {motionEnabled ? (spanish ? "Movimiento del dispositivo activado" : "Device movement enabled") : (spanish ? "Activar movimiento del dispositivo" : "Enable device movement")}
            </Button>
          )}
          {motionError && <p role="status" className="text-sm text-muted-foreground">{motionError}</p>}
        </section>
      </DialogContent>
    </Dialog>
  );
}
