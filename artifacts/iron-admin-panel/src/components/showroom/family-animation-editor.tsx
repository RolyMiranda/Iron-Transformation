import { useState } from "react";
import { ImagePlus, LoaderCircle, Plus, Trash2 } from "lucide-react";
import { Button } from "@workspace/iron-transformation-design-system/components/ui/button";
import { Input } from "@workspace/iron-transformation-design-system/components/ui/input";
import { Textarea } from "@workspace/iron-transformation-design-system/components/ui/textarea";
import { Checkbox } from "@workspace/iron-transformation-design-system/components/ui/checkbox";
import { Switch } from "@workspace/iron-transformation-design-system/components/ui/switch";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@workspace/iron-transformation-design-system/components/ui/alert-dialog";
import { createFamilyAnimation, families, partIds, productFamily, type AnimationFamily, type AnimationPart, type FamilyAnimation } from "@workspace/showroom-animations";
import { uploadImage } from "./showroom-model";

type Product = { id: number; name: string; slug?: string; category: string; sourceType?: string; isActive: boolean };
type Props = { value: FamilyAnimation[]; products: Product[]; onChange: (value: FamilyAnimation[]) => void };

const FAMILY_ES: Record<AnimationFamily, string> = { door: "Puertas", railing: "Barandales", fence: "Cercas", lighting: "Lámparas de pared" };
const VIEW_ES = { front: "Frontal", side: "Lateral", detail: "Detalle" } as const;
type Param = { key: string; label: string } & ({ min: number; max: number; step: number } | { options: (string | number)[] });
const PARAMS: Record<AnimationFamily, Param[]> = {
  door: [
    { key: "leafCount", label: "Hojas", options: [1, 2] },
    { key: "topShape", label: "Remate", options: ["rectangular", "arched"] },
    { key: "infill", label: "Relleno", options: ["solid", "glass", "scroll"] },
    { key: "paneCount", label: "Paneles (1–8)", min: 1, max: 8, step: 1 },
    { key: "maxOpenDegrees", label: "Apertura máx. (0–110°)", min: 0, max: 110, step: 1 },
  ],
  railing: [
    { key: "slopeDegrees", label: "Pendiente (0–45°)", min: 0, max: 45, step: 1 },
    { key: "balusterCount", label: "Balaustres (2–24)", min: 2, max: 24, step: 1 },
    { key: "infill", label: "Relleno", options: ["vertical", "horizontal"] },
    { key: "railCount", label: "Travesaños (1–5)", min: 1, max: 5, step: 1 },
  ],
  fence: [
    { key: "picketCount", label: "Barrotes por panel (2–24)", min: 2, max: 24, step: 1 },
    { key: "panelCount", label: "Paneles (1–4)", min: 1, max: 4, step: 1 },
    { key: "infill", label: "Relleno", options: ["vertical", "horizontal"] },
    { key: "topStyle", label: "Remate", options: ["flat", "spear"] },
  ],
  lighting: [
    { key: "shape", label: "Forma", options: ["rectangular", "cylindrical"] },
    { key: "slatCount", label: "Lamas (0–8)", min: 0, max: 8, step: 1 },
    { key: "beam", label: "Haz simbólico", options: ["up-down", "down"] },
  ],
};
const RATIOS = [
  { key: "widthRatio", label: "Ancho visual (0.5–5)", min: 0.5, max: 5, step: 0.1 },
  { key: "heightRatio", label: "Alto visual (0.5–4)", min: 0.5, max: 4, step: 0.1 },
  { key: "depthRatio", label: "Profundidad visual (0.04–1)", min: 0.04, max: 1, step: 0.01 },
  { key: "explodeDistance", label: "Separación visual (0.2–2)", min: 0.2, max: 2, step: 0.1 },
] as const;

const field = "w-full border border-border bg-background px-3 py-2 text-xs text-foreground";
const label = "space-y-1 text-xs font-medium";
const UNBIND = { enabled: false, compatibilityConfirmed: false } as const;
const cased = (value: string) => value.charAt(0).toUpperCase() + value.slice(1);

export function FamilyAnimationEditor({ value, products, onChange }: Props) {
  const [family, setFamily] = useState<AnimationFamily>("door");
  const [pendingDelete, setPendingDelete] = useState<FamilyAnimation | null>(null);
  const update = (id: string, next: (c: FamilyAnimation) => FamilyAnimation) => onChange(value.map((c) => (c.id === id ? next(c) : c)));
  const add = () => onChange([...value, createFamilyAnimation(family, `${family}-${Date.now().toString(36)}`)]);

  return (
    <section className="space-y-4 border border-border bg-card p-4" aria-label="Animaciones por familia">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h3 className="font-sans text-base font-semibold">Animaciones por familia</h3>
          <p className="max-w-2xl text-xs text-muted-foreground">
            Conceptos ilustrativos generados por código. Las proporciones son visuales, no medidas de fabricación. Los cambios se guardan en el borrador del showroom; publique o restaure desde sus controles.
          </p>
        </div>
        <div className="flex items-end gap-2">
          <label className={label}>Familia
            <select className={field} value={family} onChange={(e) => setFamily(e.target.value as AnimationFamily)} data-testid="select-new-family">
              {families.map((f) => <option key={f} value={f}>{FAMILY_ES[f]}</option>)}
            </select>
          </label>
          <Button type="button" size="sm" onClick={add} data-testid="button-add-family-animation"><Plus aria-hidden="true" /> Agregar</Button>
        </div>
      </div>
      {value.length === 0 && <p className="text-xs text-muted-foreground">Sin animaciones por familia en este borrador.</p>}
      {value.map((config) => (
        <ConfigCard key={config.id} config={config} products={products} others={value}
          onChange={(next) => update(config.id, next)} onDelete={() => setPendingDelete(config)} />
      ))}
      <AlertDialog open={!!pendingDelete} onOpenChange={(open) => { if (!open) setPendingDelete(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Eliminar animación?</AlertDialogTitle>
            <AlertDialogDescription>Se quitará «{pendingDelete?.id}» del borrador. La versión publicada no cambia hasta publicar.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel data-testid="button-cancel-delete-animation">Cancelar</AlertDialogCancel>
            <AlertDialogAction data-testid="button-confirm-delete-animation"
              onClick={() => { if (pendingDelete) onChange(value.filter((c) => c.id !== pendingDelete.id)); setPendingDelete(null); }}>Eliminar</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}

function ConfigCard({ config, products, others, onChange, onDelete }: {
  config: FamilyAnimation; products: Product[]; others: FamilyAnimation[];
  onChange: (next: (c: FamilyAnimation) => FamilyAnimation) => void; onDelete: () => void;
}) {
  const [uploadingDetail, setUploadingDetail] = useState(false);
  const eligible = products.filter((p) => p.isActive && productFamily(p) === config.family);
  const taken = new Set(others.filter((o) => o.id !== config.id && o.productId !== null).map((o) => o.productId));
  const bound = eligible.find((p) => p.id === config.productId && p.slug === config.productSlug);
  const geometry = (change: Partial<FamilyAnimation>) => onChange((c) => ({ ...c, ...change, ...UNBIND }) as FamilyAnimation);
  const setParam = (key: string, v: string | number) => onChange((c) => ({ ...c, ...UNBIND, parameters: { ...c.parameters, [key]: v } }) as FamilyAnimation);
  const params = config.parameters as Record<string, string | number>;
  const tid = config.id;
  const details = config.components ?? [];
  const addDetailImage = async (file?: File) => {
    if (!file) return;
    setUploadingDetail(true);
    try {
      const imageUrl = await uploadImage(file);
      const title = file.name.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " ").slice(0, 80) || "Component detail";
      onChange((c) => (c.components ?? []).length >= 12 ? c : ({
        ...c,
        components: [...(c.components ?? []), { id: `detail-${crypto.randomUUID()}`, partId: "detail", title, imageUrl, description: "" }],
      }));
    } catch (cause) {
      window.alert(cause instanceof Error ? cause.message : "No se pudo subir la imagen.");
    } finally { setUploadingDetail(false); }
  };

  return (
    <div className="space-y-4 border border-border p-3" data-testid={`card-family-animation-${tid}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-semibold">{FAMILY_ES[config.family]} · <span className="font-mono text-xs text-muted-foreground">{config.id} · rev {config.revision}</span></p>
        <Button type="button" size="sm" variant="ghost" onClick={onDelete} data-testid={`button-delete-animation-${tid}`}><Trash2 aria-hidden="true" /> Eliminar</Button>
      </div>
      <div className="grid gap-3 md:grid-cols-3">
        <label className={label}>Diseño vinculado
          <select className={field} value={config.productId ?? ""} disabled={eligible.length === 0} data-testid={`select-animation-product-${tid}`}
            onChange={(e) => {
              const p = eligible.find((x) => x.id === Number(e.target.value));
              onChange((c) => ({ ...c, ...UNBIND, productId: p?.id ?? null, productSlug: p?.slug ?? "" }));
            }}>
            <option value="">Sin vincular</option>
            {eligible.map((p) => <option key={p.id} value={p.id} disabled={taken.has(p.id)}>{p.name}{p.slug ? ` (${p.slug})` : ""}</option>)}
          </select>
          {eligible.length === 0 && <span className="block text-muted-foreground">No hay productos activos de esta familia en el catálogo. Puede preparar parámetros; la animación permanece desactivada.</span>}
          {config.productId !== null && !bound && <span className="block text-destructive">El diseño vinculado ya no está activo o cambió su slug.</span>}
        </label>
        <label className="flex items-start gap-2 text-xs">
          <Checkbox checked={config.compatibilityConfirmed} disabled={!bound} data-testid={`checkbox-animation-compatible-${tid}`}
            onCheckedChange={(v) => onChange((c) => ({ ...c, compatibilityConfirmed: v === true, enabled: v === true ? c.enabled : false }))} />
          Confirmo que la geometría ilustrativa coincide visualmente con la foto del diseño.
        </label>
        <label className="flex items-center gap-2 text-xs">
          <Switch checked={config.enabled} disabled={!bound || !config.compatibilityConfirmed} data-testid={`switch-animation-enabled-${tid}`}
            onCheckedChange={(v) => onChange((c) => ({ ...c, enabled: v }))} /> Activa en el showroom
        </label>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {PARAMS[config.family].map((p) => (
          <label key={p.key} className={label}>{p.label}
            {"options" in p ? (
              <select className={field} value={String(params[p.key])} data-testid={`select-param-${p.key}-${tid}`}
                onChange={(e) => setParam(p.key, typeof p.options[0] === "number" ? Number(e.target.value) : e.target.value)}>
                {p.options.map((o) => <option key={o} value={o}>{o}</option>)}
              </select>
            ) : (
              <Input type="number" min={p.min} max={p.max} step={p.step} value={params[p.key]} data-testid={`input-param-${p.key}-${tid}`}
                onChange={(e) => { const n = Number(e.target.value); if (Number.isFinite(n) && n >= p.min && n <= p.max) setParam(p.key, p.step === 1 ? Math.round(n) : n); }} />
            )}
          </label>
        ))}
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {RATIOS.map((r) => (
          <label key={r.key} className={label}>{r.label}
            <Input type="number" min={r.min} max={r.max} step={r.step} value={config[r.key]} data-testid={`input-${r.key}-${tid}`}
              onChange={(e) => {
                const n = Number(e.target.value);
                if (!Number.isFinite(n) || n < r.min || n > r.max) return;
                if (r.key === "explodeDistance") onChange((c) => ({ ...c, explodeDistance: n }));
                else geometry({ [r.key]: n });
              }} />
          </label>
        ))}
      </div>
      <div className="grid gap-3 lg:grid-cols-4">
        {partIds.map((id) => (
          <div key={id} className="space-y-2 border border-border p-3">
            <label className={label}>Nombre público · {id}
              <Input maxLength={60} value={config.partLabels[id]} data-testid={`input-part-label-${id}-${tid}`}
                onChange={(e) => onChange((c) => ({ ...c, partLabels: { ...c.partLabels, [id]: e.target.value } }))} />
            </label>
            <label className={label}>Desplazamiento ilustrativo (0–2)
              <Input type="number" min={0} max={2} step={0.1} value={config.partOffsets[id]} data-testid={`input-part-offset-${id}-${tid}`}
                onChange={(e) => { const n = Number(e.target.value); if (n >= 0 && n <= 2) onChange((c) => ({ ...c, partOffsets: { ...c.partOffsets, [id]: n } })); }} />
            </label>
          </div>
        ))}
      </div>
      <div className="space-y-3 border-t border-border pt-4" data-testid={`component-details-${tid}`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h4 className="text-sm font-semibold">Fotos de detalles y piezas</h4>
            <p className="text-xs text-muted-foreground">Cada foto aparece en su propia tarjeta, sin montarse sobre la imagen del diseño. No se inventan piezas: agrega solo detalles que existan en el catálogo.</p>
          </div>
          <label className={`inline-flex cursor-pointer items-center gap-2 border border-primary px-3 py-2 text-xs font-semibold text-primary ${uploadingDetail || details.length >= 12 ? "pointer-events-none opacity-50" : ""}`}>
            {uploadingDetail ? <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" /> : <ImagePlus className="h-4 w-4" aria-hidden="true" />}
            {uploadingDetail ? "Subiendo..." : "Subir foto de pieza"}
            <input type="file" accept="image/png,image/jpeg,image/webp,image/gif" className="sr-only" disabled={uploadingDetail || details.length >= 12}
              data-testid={`input-detail-image-${tid}`} onChange={(e) => { const file = e.target.files?.[0]; e.target.value = ""; void addDetailImage(file); }} />
          </label>
        </div>
        {details.length === 0 && <p className="border border-dashed border-border p-4 text-xs text-muted-foreground">Aún no hay fotos de detalles para este diseño. Sube una imagen real del catálogo cuando esté disponible.</p>}
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {details.map((component, index) => (
            <div className="space-y-2 border border-border p-3" key={component.id} data-testid={`component-detail-${component.id}`}>
              <div className="relative aspect-video overflow-hidden bg-background">
                <img src={component.imageUrl} alt={component.title} className="h-full w-full object-contain" />
                <Button type="button" size="icon" variant="outline" className="absolute right-1 top-1" aria-label="Eliminar foto de detalle"
                  onClick={() => { if (!window.confirm("¿Quitar esta foto de detalle del borrador?")) return; onChange((c) => ({ ...c, components: (c.components ?? []).filter((item) => item.id !== component.id) })); }}>
                  <Trash2 aria-hidden="true" />
                </Button>
              </div>
              <label className={label}>Nombre de la pieza
                <Input maxLength={80} value={component.title} onChange={(e) => onChange((c) => ({ ...c, components: (c.components ?? []).map((item) => item.id === component.id ? { ...item, title: e.target.value } : item) }))} />
              </label>
              <label className={label}>Grupo que se separa en la animación
                <select className={field} value={component.partId} onChange={(e) => onChange((c) => ({ ...c, components: (c.components ?? []).map((item) => item.id === component.id ? { ...item, partId: e.target.value as AnimationPart } : item) }))}>
                  {partIds.map((partId) => <option key={partId} value={partId}>{cased(config.partLabels[partId])}</option>)}
                </select>
              </label>
              <label className={label}>Descripción (opcional)
                <Textarea rows={2} maxLength={240} value={component.description} onChange={(e) => onChange((c) => ({ ...c, components: (c.components ?? []).map((item) => item.id === component.id ? { ...item, description: e.target.value } : item) }))} />
              </label>
              <span className="text-[10px] text-muted-foreground">Foto {index + 1} · se conserva en el borrador hasta publicar.</span>
            </div>
          ))}
        </div>
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        {config.steps.map((step, i) => {
          const setStep = (change: Partial<typeof step>) => onChange((c) => ({ ...c, steps: c.steps.map((s, j) => (j === i ? { ...s, ...change } : s)) }));
          return (
            <div key={step.partId} className="space-y-2 border border-border p-3">
              <label className={label}>Paso {i + 1} · {config.partLabels[step.partId]}
                <Input maxLength={80} value={step.title} onChange={(e) => setStep({ title: e.target.value })} data-testid={`input-step-title-${i}-${tid}`} />
              </label>
              <label className={label}>Explicación (inglés, público)
                <Textarea rows={2} maxLength={240} value={step.description} onChange={(e) => setStep({ description: e.target.value })} data-testid={`input-step-description-${i}-${tid}`} />
              </label>
              <label className={label}>Vista
                <select className={field} value={step.cameraViewId} data-testid={`select-step-view-${i}-${tid}`}
                  onChange={(e) => setStep({ cameraViewId: e.target.value as typeof step.cameraViewId })}>
                  {(Object.keys(VIEW_ES) as (keyof typeof VIEW_ES)[]).map((v) => <option key={v} value={v}>{VIEW_ES[v]}</option>)}
                </select>
              </label>
            </div>
          );
        })}
      </div>
      <p className="text-xs text-muted-foreground">Cotas técnicas, uniones e instalación eléctrica: pendientes de revisión. Publicar nunca convierte estas proporciones en medidas certificadas.</p>
    </div>
  );
}
