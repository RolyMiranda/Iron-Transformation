import { Button } from "@workspace/iron-transformation-design-system/components/ui/button";
import { Input } from "@workspace/iron-transformation-design-system/components/ui/input";
import { Textarea } from "@workspace/iron-transformation-design-system/components/ui/textarea";
import type { PilotConfig, PilotStep, Product } from "./showroom-model";

const ids: PilotStep["id"][] = ["frame", "pickets", "rings", "hardware"];
const defaultSteps: PilotStep[] = [
  { id: "frame", title: "Marco", description: "Representación visual del marco.", cameraViewId: "front" },
  { id: "pickets", title: "Barrotes", description: "Distribución ilustrativa, pendiente de revisión.", cameraViewId: "front" },
  { id: "rings", title: "Ornamento", description: "Anillos ilustrativos, no plano de fabricación.", cameraViewId: "side" },
  { id: "hardware", title: "Bisagras", description: "Pivote conceptual; confirmar herrajes reales.", cameraViewId: "hinge" },
];

export function makePilot(productId: number): PilotConfig {
  return {
    schemaVersion: 1,
    revision: 1,
    productId,
    generator: "spear-ring-gate-v1",
    widthRatio: 3.2,
    heightRatio: 2,
    picketCount: 7,
    explodeDistance: 0.9,
    maxOpenDegrees: 85,
    partLabels: { frame: "Marco", pickets: "Barrotes", rings: "Ornamentos", hardware: "Bisagras" },
    partOffsets: { frame: 0.3, pickets: 0.8, rings: 1.2, hardware: 1.6 },
    steps: defaultSteps,
  };
}

type Props = {
  value?: PilotConfig;
  gateProducts: Product[];
  onChange: (value?: PilotConfig) => void;
};

const field = "w-full border border-border bg-background px-3 py-2 text-xs text-foreground";
const label = "space-y-1 text-xs font-medium";

export function PilotEditor({ value, gateProducts, onChange }: Props) {
  const patch = (change: Partial<PilotConfig>) => { if (value) onChange({ ...value, ...change }); };
  const numeric = (key: "widthRatio" | "heightRatio" | "picketCount" | "explodeDistance" | "maxOpenDegrees", title: string, min: number, max: number, step: number) => (
    <label className={label} key={key}>{title}
      <Input
        type="number" min={min} max={max} step={step} value={value?.[key] ?? ""}
        onChange={(e) => {
          const n = Number(e.target.value);
          if (Number.isFinite(n) && n >= min && n <= max) patch({ [key]: n });
        }}
        disabled={!value}
      />
    </label>
  );

  return (
    <section className="space-y-4 border border-border bg-card p-4" aria-label="Piloto interactivo del portón">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="font-sans text-base font-semibold">Portón piloto interactivo</h3>
          <p className="max-w-2xl text-xs text-muted-foreground">
            Modelo generado por código para explicar piezas y movimiento. Proporciones visuales, no medidas de fabricación.
            Guardar borrador, abrir vista previa y publicar desde los controles del showroom. Restaurar una versión también restaura esta configuración.
          </p>
        </div>
        <Button size="sm" type="button" variant={value ? "outline" : "default"} disabled={!value && gateProducts.length === 0}
          onClick={() => onChange(value ? undefined : makePilot(gateProducts[0].id))}>
          {value ? "Desactivar piloto" : "Activar piloto"}
        </Button>
      </div>
      {!value ? <p className="text-xs text-muted-foreground">{gateProducts.length ? "Sin piloto activo en este borrador." : "No hay portones activos en el catálogo."}</p> : (
        <>
          <div className="grid gap-3 md:grid-cols-3">
            <label className={label}>Diseño vinculado
              <select className={field} value={value.productId} onChange={(e) => patch({ productId: Number(e.target.value) })}>
                {gateProducts.map((product) => <option key={product.id} value={product.id}>{product.name}</option>)}
              </select>
            </label>
            <div className="text-xs text-muted-foreground">Generador: portón con lanzas y anillos · revisión publicada {value.revision}</div>
            <div className="text-xs text-muted-foreground">Los cambios al generador exigen desarrollo; aquí solo se editan parámetros permitidos.</div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {numeric("widthRatio", "Ancho visual (2.4–4.2)", 2.4, 4.2, 0.1)}
            {numeric("heightRatio", "Alto visual (1.4–2.6)", 1.4, 2.6, 0.1)}
            {numeric("picketCount", "Barrotes por hoja (4–12)", 4, 12, 1)}
            {numeric("explodeDistance", "Separación visual (0.2–2)", 0.2, 2, 0.1)}
            {numeric("maxOpenDegrees", "Apertura máxima (0–110°)", 0, 110, 1)}
          </div>
          <div className="grid gap-3 lg:grid-cols-4">
            {ids.map((id) => (
              <div key={id} className="space-y-2 border border-border p-3">
                <label className={label}>Nombre · {id}
                  <Input maxLength={60} value={value.partLabels?.[id] ?? id}
                    onChange={(e) => patch({ partLabels: { frame: "Marco", pickets: "Barrotes", rings: "Ornamento", hardware: "Bisagras", ...value.partLabels, [id]: e.target.value } })} />
                </label>
                <label className={label}>Desplazamiento ilustrativo (0–2)
                  <Input type="number" min={0} max={2} step={0.1} value={value.partOffsets?.[id] ?? 0}
                    onChange={(e) => {
                      const n = Number(e.target.value);
                      if (n >= 0 && n <= 2) patch({ partOffsets: { frame: 0.3, pickets: 0.8, rings: 1.2, hardware: 1.6, ...value.partOffsets, [id]: n } });
                    }} />
                </label>
              </div>
            ))}
          </div>
          <div className="grid gap-3 md:grid-cols-2">
            {value.steps.map((step) => (
              <div key={step.id} className="space-y-2 border border-border p-3">
                <label className={label}>Paso · {step.id}
                  <Input maxLength={80} value={step.title}
                    onChange={(e) => patch({ steps: value.steps.map((s) => s.id === step.id ? { ...s, title: e.target.value } : s) })} />
                </label>
                <label className={label}>Explicación
                  <Textarea rows={2} maxLength={240} value={step.description}
                    onChange={(e) => patch({ steps: value.steps.map((s) => s.id === step.id ? { ...s, description: e.target.value } : s) })} />
                </label>
                <label className={label}>Vista
                  <select className={field} value={step.cameraViewId}
                    onChange={(e) => patch({ steps: value.steps.map((s) => s.id === step.id ? { ...s, cameraViewId: e.target.value as PilotStep["cameraViewId"] } : s) })}>
                    <option value="front">Frontal</option><option value="side">Lateral</option><option value="hinge">Bisagra</option>
                  </select>
                </label>
              </div>
            ))}
          </div>
          <p className="text-xs text-muted-foreground">Cotas técnicas y uniones soldadas: pendiente de aprobación. La publicación nunca convierte estas proporciones en medidas certificadas.</p>
        </>
      )}
    </section>
  );
}
