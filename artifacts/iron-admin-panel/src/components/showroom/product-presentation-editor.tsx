import { useMemo, useState, type ChangeEvent } from "react";
import { ImagePlus, RotateCcw, Search } from "lucide-react";
import { Button } from "@workspace/iron-transformation-design-system/components/ui/button";
import { Input } from "@workspace/iron-transformation-design-system/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@workspace/iron-transformation-design-system/components/ui/select";
import { Textarea } from "@workspace/iron-transformation-design-system/components/ui/textarea";
import { uploadImage, type LocalizedText, type Product, type ProductPresentation } from "./showroom-model";

const label = "mb-1 block text-[10px] font-semibold uppercase tracking-[0.12em] text-muted-foreground";
const presentationStyles = ["modern", "ornamental", "ranch"] as const;
const presentationFormats = ["simple", "double-leaf", "panel", "luminaire", "staircase"] as const;
const presentationSources = ["supplied", "reference", "concept"] as const;

type Props = {
  products: Product[];
  value: ProductPresentation[];
  onChange: (value: ProductPresentation[]) => void;
};

function localized(entry: LocalizedText | undefined, language: "en" | "es") {
  return entry?.[language] ?? "";
}

export function ProductPresentationEditor({ products, value, onChange }: Props) {
  const [query, setQuery] = useState("");
  const [activeId, setActiveId] = useState<number | null>(null);
  const [uploadingId, setUploadingId] = useState<number | null>(null);
  const [error, setError] = useState("");
  const activeProducts = useMemo(() => products.filter((product) => product.isActive), [products]);
  const subcategoriesByCategory = useMemo(() => {
    const result = new Map<string, Set<string>>();
    for (const entry of value) {
      const product = activeProducts.find((item) => item.id === entry.productId);
      const subcategory = entry.subcategory?.trim();
      if (!product || !subcategory) continue;
      const category = product.category.trim().toLocaleLowerCase();
      const values = result.get(category) ?? new Set<string>();
      values.add(subcategory);
      result.set(category, values);
    }
    return result;
  }, [activeProducts, value]);
  const filteredProducts = useMemo(() => {
    const term = query.trim().toLocaleLowerCase();
    return activeProducts.filter((product) => !term || `${product.name} ${product.category} ${product.sourceType ?? ""}`.toLocaleLowerCase().includes(term));
  }, [activeProducts, query]);

  const findPresentation = (productId: number) => value.find((entry) => entry.productId === productId);
  const patch = (productId: number, changes: Partial<ProductPresentation>) => {
    const current = findPresentation(productId);
    const next = current
      ? value.map((entry) => entry.productId === productId ? { ...entry, ...changes } : entry)
      : [...value, { productId, ...changes }];
    onChange(next);
  };
  const patchLocalized = (productId: number, field: "nameI18n" | "descriptionI18n", language: "en" | "es", text: string) => {
    const current = findPresentation(productId)?.[field] ?? { en: "", es: "" };
    patch(productId, { [field]: { ...current, [language]: text } });
  };
  const removePresentation = (productId: number) => onChange(value.filter((entry) => entry.productId !== productId));

  const uploadProductImage = async (product: Product, event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setUploadingId(product.id);
    setError("");
    try {
      const imageUrl = await uploadImage(file);
      const current = findPresentation(product.id)?.imageUrls ?? product.imageUrls ?? [];
      patch(product.id, { imageUrls: [imageUrl, ...current.filter((url) => url !== imageUrl)].slice(0, 20) });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No se pudo subir la imagen.");
    } finally {
      setUploadingId(null);
    }
  };

  return (
    <section className="space-y-4 border border-border bg-card p-4 sm:p-5" data-testid="showroom-product-presentation-editor">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-primary">Solo para el showroom</p>
          <h2 className="mt-1 text-lg font-semibold">Presentación del catálogo</h2>
          <p className="mt-1 max-w-3xl text-xs text-muted-foreground">
            Elige productos activos que ya existen. Los nombres, descripciones, estilo, formato e imágenes configurados aquí no cambian el catálogo de la tienda.
          </p>
        </div>
        <span className="font-mono text-xs text-muted-foreground">{activeProducts.length} productos activos</span>
      </header>

      <label className="relative block max-w-md">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input className="pl-9" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Buscar por producto o categoría" aria-label="Buscar productos del catálogo" />
      </label>
      {error && <p role="alert" className="border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">{error}</p>}
      {filteredProducts.length === 0 && <p className="border border-border p-4 text-sm text-muted-foreground">No hay productos activos que coincidan con la búsqueda.</p>}

      <div className="grid gap-2 md:grid-cols-2 xl:grid-cols-3">
        {filteredProducts.map((product) => {
          const entry = findPresentation(product.id);
          const isOpen = activeId === product.id;
          const originalImages = product.imageUrls ?? [];
          const imageUrls = entry?.imageUrls?.length ? entry.imageUrls : originalImages;
          const formatLabels: Record<(typeof presentationFormats)[number], string> = {
            simple: "Simple", "double-leaf": "Doble hoja", panel: "Panel", luminaire: "Luminaria", staircase: "Escalera",
          };
          return (
            <article key={product.id} className={`min-w-0 border bg-background ${isOpen ? "border-primary" : "border-border"}`}>
              <button type="button" className="flex w-full items-center gap-3 p-3 text-left" aria-expanded={isOpen} onClick={() => setActiveId(isOpen ? null : product.id)}>
                <span className="h-14 w-14 shrink-0 overflow-hidden border border-border bg-card">
                  {imageUrls[0] && <img src={imageUrls[0]} alt="" className="h-full w-full object-contain" />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold">{entry?.nameI18n?.en || entry?.nameI18n?.es || product.name}</span>
                  <span className="block truncate text-xs text-muted-foreground">{product.category} · {product.sourceType ?? "Catálogo"}</span>
                  {entry?.subcategory?.trim() && <span className="mt-1 inline-block text-[10px] font-semibold uppercase tracking-wide text-primary">{entry.subcategory}</span>}
                  {entry?.format && <span className="mt-1 inline-block text-[10px] font-semibold uppercase tracking-wide text-primary">{formatLabels[entry.format]}</span>}
                </span>
                <span className="text-xs text-muted-foreground">{isOpen ? "Cerrar" : "Editar"}</span>
              </button>
              {isOpen && (
                <div className="space-y-4 border-t border-border p-3">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <label><span className={label}>Nombre alternativo · English</span><Input value={localized(entry?.nameI18n, "en")} onChange={(event) => patchLocalized(product.id, "nameI18n", "en", event.target.value)} placeholder={product.name} /></label>
                    <label><span className={label}>Nombre alternativo · Español</span><Input value={localized(entry?.nameI18n, "es")} onChange={(event) => patchLocalized(product.id, "nameI18n", "es", event.target.value)} placeholder={product.name} /></label>
                    <label><span className={label}>Descripción · English</span><Textarea rows={3} value={localized(entry?.descriptionI18n, "en")} onChange={(event) => patchLocalized(product.id, "descriptionI18n", "en", event.target.value)} placeholder={product.descriptionEn ?? product.description ?? "Usar descripción del catálogo"} /></label>
                    <label><span className={label}>Descripción · Español</span><Textarea rows={3} value={localized(entry?.descriptionI18n, "es")} onChange={(event) => patchLocalized(product.id, "descriptionI18n", "es", event.target.value)} placeholder={product.descriptionEs ?? "Usar descripción del catálogo"} /></label>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-3">
                    <label>
                      <span className={label}>Subcategoría del showroom</span>
                      <Input
                        list={`showroom-subcategories-${product.id}`}
                        value={entry?.subcategory ?? ""}
                        onChange={(event) => patch(product.id, { subcategory: event.target.value.trim() ? event.target.value : undefined })}
                        placeholder={`Ej.: ${product.category === "Gates" ? "Double Gates" : "Subcategoría"}`}
                        maxLength={80}
                      />
                      <datalist id={`showroom-subcategories-${product.id}`}>
                        {Array.from(subcategoriesByCategory.get(product.category.trim().toLocaleLowerCase()) ?? []).map((subcategory) => (
                          <option key={subcategory} value={subcategory} />
                        ))}
                      </datalist>
                      <span className="mt-1 block text-[10px] text-muted-foreground">Solo organiza esta pieza en el showroom; no cambia el catálogo comercial.</span>
                    </label>
                    <label>
                      <span className={label}>Estilo</span>
                      <Select value={entry?.style ?? "catalog"} onValueChange={(next) => patch(product.id, { style: next === "catalog" ? undefined : next as ProductPresentation["style"] })}>
                        <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                        <SelectContent><SelectItem value="catalog">Usar catálogo</SelectItem>{presentationStyles.map((style) => <SelectItem key={style} value={style}>{style === "modern" ? "Moderno" : style === "ornamental" ? "Ornamental" : "Ranchero"}</SelectItem>)}</SelectContent>
                      </Select>
                    </label>
                    <label>
                      <span className={label}>Formato</span>
                      <Select value={entry?.format ?? "catalog"} onValueChange={(next) => patch(product.id, { format: next === "catalog" ? undefined : next as ProductPresentation["format"] })}>
                        <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                        <SelectContent><SelectItem value="catalog">Sin especificar</SelectItem>{presentationFormats.map((format) => <SelectItem key={format} value={format}>{formatLabels[format]}</SelectItem>)}</SelectContent>
                      </Select>
                    </label>
                    <label>
                      <span className={label}>Tipo de contenido</span>
                      <Select value={entry?.source ?? "catalog"} onValueChange={(next) => patch(product.id, { source: next === "catalog" ? undefined : next as ProductPresentation["source"] })}>
                        <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                        <SelectContent><SelectItem value="catalog">Sin clasificar</SelectItem><SelectItem value="supplied">Producto del catálogo</SelectItem><SelectItem value="reference">Referencia</SelectItem><SelectItem value="concept">Concepto visual</SelectItem></SelectContent>
                      </Select>
                    </label>
                  </div>
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div><span className={label}>Vistas del producto</span><p className="text-[11px] text-muted-foreground">Primera imagen = portada. JPG, PNG o WebP; máximo 8 MB por archivo.</p></div>
                      <div>
                        <input id={`showroom-product-image-${product.id}`} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" disabled={uploadingId === product.id} onChange={(event) => void uploadProductImage(product, event)} />
                        <label htmlFor={`showroom-product-image-${product.id}`} className={`flex cursor-pointer items-center gap-2 border border-border px-3 py-2 text-xs font-semibold hover:border-primary ${uploadingId === product.id ? "cursor-wait opacity-50" : ""}`}>
                          <ImagePlus className="h-4 w-4" />{uploadingId === product.id ? "Subiendo…" : "Añadir imagen"}
                        </label>
                      </div>
                    </div>
                    <Textarea rows={4} aria-label={`Rutas de imágenes para ${product.name}`} value={imageUrls.join("\n")} onChange={(event) => patch(product.id, { imageUrls: event.target.value.split(/\r?\n/).map((url) => url.trim()).filter(Boolean).slice(0, 20) })} placeholder="Una ruta o URL por línea" />
                  </div>
                  {entry && <Button type="button" size="sm" variant="outline" onClick={() => removePresentation(product.id)}><RotateCcw />Restaurar presentación del catálogo</Button>}
                </div>
              )}
            </article>
          );
        })}
      </div>
    </section>
  );
}
