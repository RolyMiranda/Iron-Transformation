import { useMemo, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "@workspace/iron-transformation-design-system/components/ui/button";
import { Input } from "@workspace/iron-transformation-design-system/components/ui/input";
import type { Product, ProductTechnicalDetails } from "./showroom-model";

const field = "w-full border border-border bg-background px-3 py-2 text-xs text-foreground";
const label = "mb-1 block text-[9px] font-bold uppercase tracking-[0.14em] text-muted-foreground";
const blankText = () => ({ en: "", es: "" });

function newDetails(productId: number): ProductTechnicalDetails {
  return {
    productId,
    material: blankText(),
    finish: blankText(),
    profile: blankText(),
    dimensions: { width: null, height: null, depth: null, unit: "in", status: "pending" },
    thickness: null,
    thicknessUnit: "mm",
  };
}

function MeasureInput({
  title,
  value,
  onChange,
}: {
  title: string;
  value: number | null;
  onChange: (value: number | null) => void;
}) {
  return (
    <label>
      <span className={label}>{title}</span>
      <Input
        type="number"
        min="0.001"
        step="any"
        inputMode="decimal"
        value={value ?? ""}
        onChange={(event) => {
          const raw = event.target.value;
          const parsed = raw.trim() ? Number(raw) : null;
          onChange(parsed != null && Number.isFinite(parsed) && parsed > 0 ? parsed : null);
        }}
        placeholder="—"
      />
    </label>
  );
}

export function ProductTechnicalDetailsEditor({
  products,
  value,
  onChange,
}: {
  products: Product[];
  value: ProductTechnicalDetails[];
  onChange: (next: ProductTechnicalDetails[]) => void;
}) {
  const [selectedId, setSelectedId] = useState("");
  const availableProducts = useMemo(
    () => products.filter((product) => product.isActive && !value.some((entry) => entry.productId === product.id)),
    [products, value],
  );
  const productName = (id: number) => products.find((product) => product.id === id)?.name ?? `Producto ${id}`;

  const patch = (productId: number, updater: (current: ProductTechnicalDetails) => ProductTechnicalDetails) =>
    onChange(value.map((entry) => entry.productId === productId ? updater(entry) : entry));

  return (
    <section className="border border-border bg-card p-4 sm:p-5" data-testid="showroom-product-technical-editor">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
        <div>
          <p className="text-[9px] font-bold uppercase tracking-[0.18em] text-primary">Catálogo real</p>
          <h2 className="mt-1 text-base font-semibold">Medidas y datos técnicos</h2>
          <p className="mt-1 max-w-2xl text-xs leading-5 text-muted-foreground">
            Estos datos se guardan en el borrador del showroom y aparecen en el despiece del producto. Deja en blanco lo que aún no esté confirmado.
          </p>
        </div>
        <div className="flex w-full gap-2 sm:max-w-md">
          <select className={field} value={selectedId} onChange={(event) => setSelectedId(event.target.value)} aria-label="Elegir producto para añadir datos técnicos">
            <option value="">Selecciona un producto activo</option>
            {availableProducts.map((product) => <option key={product.id} value={product.id}>{product.category} · {product.name}</option>)}
          </select>
          <Button
            type="button"
            variant="outline"
            disabled={!selectedId}
            onClick={() => {
              const id = Number(selectedId);
              if (!Number.isSafeInteger(id) || value.some((entry) => entry.productId === id)) return;
              onChange([...value, newDetails(id)]);
              setSelectedId("");
            }}
            aria-label="Añadir datos técnicos"
          >
            <Plus aria-hidden="true" />
            Añadir
          </Button>
        </div>
      </div>

      {value.length === 0 ? (
        <p className="mt-4 border border-dashed border-border p-4 text-xs text-muted-foreground">
          Aún no hay datos técnicos específicos. Los detalles desconocidos se mostrarán como “A confirmar”, sin calcularlos desde una foto.
        </p>
      ) : (
        <div className="mt-4 space-y-3">
          {value.map((entry) => (
            <article key={entry.productId} className="border border-border bg-background p-3 sm:p-4" data-testid={`showroom-technical-product-${entry.productId}`}>
              <div className="mb-4 flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="truncate text-sm font-semibold">{productName(entry.productId)}</h3>
                  <p className="mt-1 text-[10px] text-muted-foreground">Los campos vacíos permanecen como pendientes de confirmar.</p>
                </div>
                <Button type="button" size="icon" variant="ghost" aria-label={`Quitar datos de ${productName(entry.productId)}`} onClick={() => onChange(value.filter((item) => item.productId !== entry.productId))}>
                  <Trash2 aria-hidden="true" />
                </Button>
              </div>

              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {(["material", "finish", "profile"] as const).map((key) => (
                  <div key={key} className="space-y-2">
                    <p className={label}>{key === "material" ? "Material" : key === "finish" ? "Acabado" : "Perfil"}</p>
                    {(["en", "es"] as const).map((language) => (
                      <Input
                        key={language}
                        value={entry[key]?.[language] ?? ""}
                        onChange={(event) => patch(entry.productId, (current) => ({
                          ...current,
                          [key]: { ...(current[key] ?? blankText()), [language]: event.target.value },
                        }))}
                        placeholder={language === "en" ? "English" : "Español"}
                        aria-label={`${key} ${language}`}
                      />
                    ))}
                  </div>
                ))}
              </div>

              <div className="mt-4 border-t border-border pt-4">
                <div className="flex flex-wrap items-end justify-between gap-3">
                  <p className={label}>Medidas del producto</p>
                  <div className="flex flex-wrap gap-2">
                    <label>
                      <span className={label}>Unidad</span>
                      <select
                        className={field}
                        value={entry.dimensions.unit}
                        onChange={(event) => patch(entry.productId, (current) => ({ ...current, dimensions: { ...current.dimensions, unit: event.target.value as "in" | "mm" } }))}
                      >
                        <option value="in">Pulgadas (in)</option>
                        <option value="mm">Milímetros (mm)</option>
                      </select>
                    </label>
                    <label>
                      <span className={label}>Estado</span>
                      <select
                        className={field}
                        value={entry.dimensions.status}
                        onChange={(event) => patch(entry.productId, (current) => ({ ...current, dimensions: { ...current.dimensions, status: event.target.value as ProductTechnicalDetails["dimensions"]["status"] } }))}
                      >
                        <option value="pending">A confirmar</option>
                        <option value="reference">Referencia de diseño</option>
                        <option value="confirmed">Medidas confirmadas</option>
                      </select>
                    </label>
                  </div>
                </div>
                <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {(["width", "height", "depth"] as const).map((dimension) => (
                    <MeasureInput
                      key={dimension}
                      title={dimension === "width" ? "Ancho" : dimension === "height" ? "Alto" : "Fondo"}
                      value={entry.dimensions[dimension]}
                      onChange={(measure) => patch(entry.productId, (current) => ({ ...current, dimensions: { ...current.dimensions, [dimension]: measure } }))}
                    />
                  ))}
                  <div className="grid grid-cols-[minmax(0,1fr)_5.5rem] gap-2">
                    <MeasureInput title="Espesor" value={entry.thickness} onChange={(thickness) => patch(entry.productId, (current) => ({ ...current, thickness }))} />
                    <label>
                      <span className={label}>Unidad</span>
                      <select className={field} value={entry.thicknessUnit} onChange={(event) => patch(entry.productId, (current) => ({ ...current, thicknessUnit: event.target.value as "in" | "mm" }))}>
                        <option value="mm">mm</option>
                        <option value="in">in</option>
                      </select>
                    </label>
                  </div>
                </div>
              </div>

              <details className="mt-4 border-t border-border pt-3">
                <summary className="cursor-pointer text-xs font-semibold">Referencia de patrón opcional</summary>
                <p className="mt-2 text-[10px] leading-5 text-muted-foreground">Separada de las medidas finales del producto; úsala solo para patrones con dimensiones verificadas.</p>
                <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
                  <MeasureInput title="Ancho del patrón" value={entry.patternReference?.width ?? null} onChange={(width) => patch(entry.productId, (current) => ({ ...current, patternReference: { width, height: current.patternReference?.height ?? null, unit: current.patternReference?.unit ?? "in" } }))} />
                  <MeasureInput title="Alto del patrón" value={entry.patternReference?.height ?? null} onChange={(height) => patch(entry.productId, (current) => ({ ...current, patternReference: { width: current.patternReference?.width ?? null, height, unit: current.patternReference?.unit ?? "in" } }))} />
                  <label>
                    <span className={label}>Unidad del patrón</span>
                    <select className={field} value={entry.patternReference?.unit ?? "in"} onChange={(event) => patch(entry.productId, (current) => ({ ...current, patternReference: { width: current.patternReference?.width ?? null, height: current.patternReference?.height ?? null, unit: event.target.value as "in" | "mm" } }))}>
                      <option value="in">Pulgadas (in)</option>
                      <option value="mm">Milímetros (mm)</option>
                    </select>
                  </label>
                </div>
              </details>
            </article>
          ))}
        </div>
      )}
      <p className="mt-3 text-[10px] leading-5 text-muted-foreground">
        Las separaciones son ilustrativas: no indican que una unión soldada sea desmontable ni sustituyen planos aprobados.
      </p>
    </section>
  );
}
