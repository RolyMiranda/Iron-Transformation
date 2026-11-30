import { useCallback, useEffect, useMemo, useState, type ChangeEvent, type FormEvent } from "react";
import { Archive, Check, Edit3, ImagePlus, Plus, RefreshCw, Save, Store, Upload, X } from "lucide-react";
import { adminApiUrl } from "@/lib/admin-api";

type PickupSla = "same_day" | "next_day" | "2-day" | "3-day" | "4-day" | "5-day" | "6-day" | "multi-week";

const PICKUP_SLA_OPTIONS: { value: PickupSla; label: string }[] = [
  { value: "same_day", label: "El mismo día" },
  { value: "next_day", label: "Al día siguiente" },
  { value: "2-day", label: "En 2 días" },
  { value: "3-day", label: "En 3 días" },
  { value: "4-day", label: "En 4 días" },
  { value: "5-day", label: "En 5 días" },
  { value: "6-day", label: "En 6 días" },
  { value: "multi-week", label: "En varias semanas" },
];

type Product = {
  id: number;
  name: string;
  category: string;
  style: string;
  material: string;
  finish: string;
  description?: string | null;
  price?: number | null;
  pricePerFt?: number | null;
  imageUrls: string[];
  isCustom: boolean;
  isActive: boolean;
  specs?: string | null;
  isFeatured: boolean;
  isShopItem: boolean;
  pickupOnly: boolean;
  pickupSla?: PickupSla | null;
  inventoryQuantity?: number | null;
  slug?: string | null;
  sku?: string | null; brand?: string | null; gtin?: string | null; mpn?: string | null;
  identifierExists: boolean; condition: string; availability: string;
  googleProductCategory?: string | null; productType?: string | null; merchantShippingLabel?: string | null;
  descriptionEn?: string | null; descriptionEs?: string | null;
}

type StoreManagementProps = {
  onSessionExpired: () => void;
};

type ProductDraft = {
  id: number | null;
  name: string;
  category: string;
  style: string;
  material: string;
  finish: string;
  description: string;
  price: string;
  pricePerFt: string;
  specs: string;
  imageUrls: string;
  inventoryQuantity: string;
  isActive: boolean;
  isShopItem: boolean;
  pickupOnly: boolean;
  pickupSla: PickupSla | "";
  isFeatured: boolean;
  sku: string; brand: string; gtin: string; mpn: string; identifierExists: boolean; condition: string; availability: string;
  googleProductCategory: string; productType: string; merchantShippingLabel: string; descriptionEn: string; descriptionEs: string;
};

const emptyDraft: ProductDraft = {
  id: null,
  name: "",
  category: "Decorative",
  style: "Ornamental",
  material: "Wrought Iron",
  finish: "Matte Black",
  description: "",
  price: "",
  pricePerFt: "",
  specs: "",
  imageUrls: "",
  inventoryQuantity: "",
  isActive: true,
  isShopItem: true,
  pickupOnly: true,
  pickupSla: "",
  isFeatured: false,
  sku: "", brand: "Iron Transformation", gtin: "", mpn: "", identifierExists: false, condition: "new", availability: "in_stock",
  googleProductCategory: "", productType: "", merchantShippingLabel: "", descriptionEn: "", descriptionEs: "",
};

async function adminRequest<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(adminApiUrl(path), {
    ...init,
    credentials: "include",
    cache: "no-store",
    headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
  });
  if (response.status === 401) throw new Error("SESSION_EXPIRED");
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload.error ?? "No se pudo completar la operación.");
  return payload as T;
}

function draftFromProduct(product: Product): ProductDraft {
  return {
    id: product.id,
    name: product.name,
    category: product.category,
    style: product.style,
    material: product.material,
    finish: product.finish,
    description: product.description ?? "",
    price: product.price == null ? "" : String(product.price),
    pricePerFt: product.pricePerFt == null ? "" : String(product.pricePerFt),
    specs: product.specs ?? "",
    imageUrls: product.imageUrls.join("\n"),
    inventoryQuantity: product.inventoryQuantity == null ? "" : String(product.inventoryQuantity),
    isActive: product.isActive,
    isShopItem: product.isShopItem,
    pickupOnly: product.pickupOnly,
    pickupSla: product.pickupSla ?? "",
    isFeatured: product.isFeatured,
    sku: product.sku ?? "", brand: product.brand ?? "", gtin: product.gtin ?? "", mpn: product.mpn ?? "",
    identifierExists: product.identifierExists, condition: product.condition ?? "new", availability: product.availability ?? "in_stock",
    googleProductCategory: product.googleProductCategory ?? "", productType: product.productType ?? "",
    merchantShippingLabel: product.merchantShippingLabel ?? "", descriptionEn: product.descriptionEn ?? "", descriptionEs: product.descriptionEs ?? "",
  };
}

function numberOrNull(value: string) {
  const trimmed = value.trim();
  if (!trimmed) return null;
  const parsed = Number(trimmed);
  return Number.isFinite(parsed) ? parsed : null;
}

export default function StoreManagement({ onSessionExpired }: StoreManagementProps) {
  const [products, setProducts] = useState<Product[]>([]);
  const [draft, setDraft] = useState<ProductDraft>(emptyDraft);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [uploadingImages, setUploadingImages] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadProducts = useCallback(async (background = false) => {
    if (background) setRefreshing(true);
    else setLoading(true);
    setError("");
    try {
      const loaded = await adminRequest<Product[]>("/products?includeInactive=true");
      setProducts(loaded);
    } catch (loadError) {
      if (loadError instanceof Error && loadError.message === "SESSION_EXPIRED") {
        onSessionExpired();
        return;
      }
      setError(loadError instanceof Error ? loadError.message : "No se pudieron cargar los productos.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [onSessionExpired]);

  useEffect(() => {
    void loadProducts();
  }, [loadProducts]);

  const shopProducts = useMemo(
    () => products.filter((product) => product.isShopItem).sort((a, b) => Number(b.isActive) - Number(a.isActive) || a.name.localeCompare(b.name)),
    [products],
  );

  const updateDraft = <K extends keyof ProductDraft>(key: K, value: ProductDraft[K]) => {
    setDraft((current) => ({ ...current, [key]: value }));
  };

  const uploadImages = async (event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? []);
    event.target.value = "";
    if (files.length === 0) return;
    if (files.length > 8) {
      setError("Puedes subir un máximo de 8 imágenes por artículo.");
      return;
    }

    setUploadingImages(true);
    setError("");
    setNotice("");
    try {
      const uploadedUrls: string[] = [];
      for (const file of files) {
        if (!file.type.startsWith("image/")) {
          throw new Error(`"${file.name}" no es una imagen válida.`);
        }
        if (file.size > 12 * 1024 * 1024) {
          throw new Error(`"${file.name}" supera el límite de 12 MB.`);
        }
        const uploadResponse = await adminRequest<{
          uploadURL: string;
          objectPath: string;
          uploadToken: string;
        }>(
          "/admin/storage/uploads/request-url",
          {
            method: "POST",
            body: JSON.stringify({
              name: file.name,
              size: file.size,
              contentType: file.type,
            }),
          },
        );
        const putResponse = await fetch(uploadResponse.uploadURL, {
          method: "PUT",
          headers: { "Content-Type": file.type },
          body: file,
        });
        if (!putResponse.ok) {
          throw new Error(`No se pudo subir "${file.name}".`);
        }
        await adminRequest("/admin/storage/uploads/confirm", {
          method: "POST",
          body: JSON.stringify({
            uploadToken: uploadResponse.uploadToken,
            objectPath: uploadResponse.objectPath,
          }),
        });
        const imageUrl = uploadResponse.objectPath.startsWith("/api/")
          ? uploadResponse.objectPath
          : adminApiUrl(`/storage${uploadResponse.objectPath}`);
        uploadedUrls.push(imageUrl);
      }
      setDraft((current) => ({
        ...current,
        imageUrls: [...current.imageUrls.split(/\n|,/).map((url) => url.trim()).filter(Boolean), ...uploadedUrls].join("\n"),
      }));
      setNotice(`${uploadedUrls.length} ${uploadedUrls.length === 1 ? "imagen subida" : "imágenes subidas"}. Guarda el producto para asociarlas.`);
    } catch (uploadError) {
      if (uploadError instanceof Error && uploadError.message === "SESSION_EXPIRED") {
        onSessionExpired();
        return;
      }
      setError(uploadError instanceof Error ? uploadError.message : "No se pudieron subir las imágenes.");
    } finally {
      setUploadingImages(false);
    }
  };

  const removeImage = (urlToRemove: string) => {
    setDraft((current) => ({
      ...current,
      imageUrls: current.imageUrls.split(/\n|,/).map((url) => url.trim()).filter((url) => url && url !== urlToRemove).join("\n"),
    }));
  };

  const saveProduct = async (event: FormEvent) => {
    event.preventDefault();
    if (!draft.name.trim()) {
      setError("El producto necesita un nombre.");
      return;
    }
    if (draft.isShopItem && (!draft.sku.trim() || !draft.brand.trim() || numberOrNull(draft.price) == null || !draft.imageUrls.trim() || !draft.descriptionEn.trim())) {
      setError("Los artículos de tienda requieren SKU, marca, precio, al menos una imagen y descripción en inglés.");
      return;
    }
    setSaving(true);
    setError("");
    setNotice("");
    const body = {
      name: draft.name.trim(),
      category: draft.category.trim() || "Decorative",
      style: draft.style.trim() || "Ornamental",
      material: draft.material.trim() || "Wrought Iron",
      finish: draft.finish.trim() || "Matte Black",
      description: draft.description.trim() || null,
      price: numberOrNull(draft.price),
      pricePerFt: numberOrNull(draft.pricePerFt),
      specs: draft.specs.trim() || null,
      imageUrls: draft.imageUrls.split(/\n|,/).map((url) => url.trim()).filter(Boolean),
      inventoryQuantity: draft.inventoryQuantity.trim() ? Math.max(0, Math.floor(Number(draft.inventoryQuantity))) : null,
      isActive: draft.isActive,
      isShopItem: draft.isShopItem,
      pickupOnly: draft.pickupOnly,
      pickupSla: draft.isShopItem && draft.pickupOnly ? draft.pickupSla || null : null,
      isFeatured: draft.isFeatured,
      sku: draft.sku.trim() || null, brand: draft.brand.trim() || null, gtin: draft.gtin.trim() || null, mpn: draft.mpn.trim() || null,
      identifierExists: draft.identifierExists, condition: draft.condition, availability: draft.availability,
      googleProductCategory: draft.googleProductCategory.trim() || null, productType: draft.productType.trim() || null,
      merchantShippingLabel: draft.merchantShippingLabel.trim() || null,
      descriptionEn: draft.descriptionEn.trim() || null, descriptionEs: draft.descriptionEs.trim() || null,
    };

    try {
      const saved = draft.id
        ? await adminRequest<Product>(`/products/${draft.id}`, { method: "PATCH", body: JSON.stringify(body) })
        : await adminRequest<Product>("/products", { method: "POST", body: JSON.stringify({ ...body, isCustom: false }) });
      setProducts((current) => {
        const withoutSaved = current.filter((product) => product.id !== saved.id);
        return [...withoutSaved, saved];
      });
      setDraft(draft.id ? draftFromProduct(saved) : emptyDraft);
      setNotice(draft.id ? "Producto actualizado." : "Producto creado y listo para la tienda.");
    } catch (saveError) {
      if (saveError instanceof Error && saveError.message === "SESSION_EXPIRED") {
        onSessionExpired();
        return;
      }
      setError(saveError instanceof Error ? saveError.message : "No se pudo guardar el producto.");
    } finally {
      setSaving(false);
    }
  };

  const archiveProduct = async (product: Product) => {
    if (!window.confirm(`¿Ocultar "${product.name}" de la tienda?`)) return;
    setError("");
    try {
      const saved = await adminRequest<Product>(`/products/${product.id}`, {
        method: "PATCH",
        body: JSON.stringify({ isActive: false, isShopItem: false }),
      });
      setProducts((current) => current.map((item) => item.id === saved.id ? saved : item));
      if (draft.id === product.id) setDraft(emptyDraft);
      setNotice("Producto archivado. Sus datos se conservaron.");
    } catch (archiveError) {
      if (archiveError instanceof Error && archiveError.message === "SESSION_EXPIRED") {
        onSessionExpired();
        return;
      }
      setError(archiveError instanceof Error ? archiveError.message : "No se pudo archivar el producto.");
    }
  };

  return (
    <div className="space-y-5" data-testid="store-management">
      <section className="border border-[#c9a66b]/45 bg-[#292722] p-5 sm:p-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="text-[9px] font-bold uppercase tracking-[0.22em] text-[#c9a66b]">Catálogo de venta</p>
            <h2 className="mt-2 text-2xl font-medium tracking-[-0.04em] text-[#f4ede3]">Alimenta la tienda desde aquí</h2>
            <p className="mt-2 max-w-xl text-[12px] leading-5 text-[#8a8070]">
              Publica piezas físicas, controla inventario y define si se recogen en el taller o se envían.
            </p>
          </div>
          <div className="flex gap-2">
            <button type="button" onClick={() => setDraft(emptyDraft)} className="inline-flex items-center gap-2 border border-[#5d574e] px-3 py-2 text-[9px] font-bold uppercase tracking-[0.14em] text-[#c9a66b] hover:border-[#c9a66b]">
              <Plus className="h-3.5 w-3.5" /> Nuevo producto
            </button>
            <button type="button" onClick={() => void loadProducts(true)} disabled={refreshing} className="inline-flex items-center gap-2 border border-[#5d574e] px-3 py-2 text-[9px] font-bold uppercase tracking-[0.14em] text-[#8a8070] hover:text-[#f4ede3] disabled:opacity-50">
              <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} /> Actualizar
            </button>
          </div>
        </div>
      </section>

      {error && <div className="border border-[#b84b43]/60 bg-[#3a211f] px-4 py-3 text-[11px] leading-5 text-[#e18a82]" role="alert">{error}</div>}
      {notice && <div className="flex items-center gap-2 border border-[#6d9a73]/60 bg-[#213127] px-4 py-3 text-[11px] text-[#a8d0ad]" role="status"><Check className="h-4 w-4" /> {notice}</div>}

      <div className="grid gap-5 lg:grid-cols-[0.92fr_1.08fr]">
        <section className="border border-[#38342e] bg-[#242321] p-5 sm:p-6">
          <div className="mb-4 flex items-center justify-between gap-3">
            <div>
              <p className="text-[9px] font-bold uppercase tracking-[0.2em] text-[#c9a66b]">En la tienda</p>
              <h3 className="mt-1 text-lg font-medium text-[#f4ede3]">{shopProducts.length} productos configurados</h3>
            </div>
            <Store className="h-5 w-5 text-[#c9a66b]" strokeWidth={1.5} />
          </div>
          {loading ? <div className="h-32 animate-pulse bg-[#292722]" /> : shopProducts.length === 0 ? (
            <div className="border border-dashed border-[#5d574e] px-4 py-8 text-center text-[12px] text-[#8a8070]">Todavía no hay productos de tienda.</div>
          ) : (
            <div className="space-y-2">
              {shopProducts.map((product) => (
                <div key={product.id} className={`border p-3 ${product.isActive ? "border-[#38342e] bg-[#1e1b18]" : "border-[#5d574e] bg-[#292722] opacity-60"}`}>
                  <div className="flex items-start justify-between gap-3">
                    <button type="button" onClick={() => setDraft(draftFromProduct(product))} className="min-w-0 text-left hover:text-[#c9a66b]">
                      <span className="block truncate text-[12px] font-semibold text-[#f4ede3]">{product.name}</span>
                      <span className="mt-1 block text-[10px] text-[#8a8070]">
                        {product.price != null ? `$${product.price.toFixed(2)}` : "Sin precio"} · {product.inventoryQuantity ?? "—"} en inventario · {product.pickupOnly ? "Recogida" : "Envío"}
                      </span>
                    </button>
                    <div className="flex shrink-0 gap-1">
                      <button type="button" onClick={() => setDraft(draftFromProduct(product))} className="flex h-8 w-8 items-center justify-center border border-[#38342e] text-[#c9a66b] hover:border-[#c9a66b]" aria-label={`Editar ${product.name}`}><Edit3 className="h-3.5 w-3.5" /></button>
                      {product.isActive && <button type="button" onClick={() => void archiveProduct(product)} className="flex h-8 w-8 items-center justify-center border border-[#38342e] text-[#8a8070] hover:border-[#b84b43] hover:text-[#e18a82]" aria-label={`Archivar ${product.name}`}><Archive className="h-3.5 w-3.5" /></button>}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <form onSubmit={saveProduct} className="border border-[#38342e] bg-[#242321] p-5 sm:p-6">
          <div className="mb-5 flex items-center justify-between gap-3">
            <div>
              <p className="text-[9px] font-bold uppercase tracking-[0.2em] text-[#c9a66b]">Editor</p>
              <h3 className="mt-1 text-lg font-medium text-[#f4ede3]">{draft.id ? "Editar producto" : "Nuevo producto"}</h3>
            </div>
            {draft.id && <button type="button" onClick={() => setDraft(emptyDraft)} className="text-[#8a8070] hover:text-[#f4ede3]" aria-label="Cerrar editor"><X className="h-4 w-4" /></button>}
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {([
              ["name", "Nombre", "Ornamental Floral Medallion"],
              ["category", "Categoría", "Decorative"],
              ["style", "Estilo", "Ornamental"],
              ["material", "Material", "Wrought Iron"],
              ["finish", "Acabado", "Matte Black"],
              ["price", "Precio", "370"],
              ["pricePerFt", "Precio por pie", ""],
              ["inventoryQuantity", "Inventario", "20"],
            ] as const).map(([key, label, placeholder]) => (
              <label key={key} className="block">
                <span className="mb-1.5 block text-[9px] font-bold uppercase tracking-[0.14em] text-[#8a8070]">{label}</span>
                <input value={draft[key]} onChange={(event) => updateDraft(key, event.target.value)} placeholder={placeholder} className="w-full border border-[#38342e] bg-[#1e1b18] px-3 py-2.5 text-[12px] text-[#f4ede3] outline-none placeholder:text-[#5d574e] focus:border-[#c9a66b]" />
              </label>
            ))}
          </div>
          <label className="mt-3 block"><span className="mb-1.5 block text-[9px] font-bold uppercase tracking-[0.14em] text-[#8a8070]">Descripción en inglés</span><textarea value={draft.description} onChange={(event) => updateDraft("description", event.target.value)} rows={3} className="w-full resize-y border border-[#38342e] bg-[#1e1b18] px-3 py-2.5 text-[12px] text-[#f4ede3] outline-none focus:border-[#c9a66b]" /></label>
           <div className="mt-4 border border-[#c9a66b]/45 bg-[#292722] p-3">
             <p className="mb-3 text-[9px] font-bold uppercase tracking-[0.14em] text-[#c9a66b]">Google Merchant Center</p>
             <div className="grid gap-3 sm:grid-cols-2">
               {([
                 ["sku", "SKU *"], ["brand", "Marca *"], ["gtin", "GTIN (no inventar)"], ["mpn", "MPN"],
                 ["googleProductCategory", "Categoría Google"], ["productType", "Tipo de producto"], ["merchantShippingLabel", "Etiqueta de envío"],
               ] as const).map(([key, label]) => <label key={key}><span className="mb-1 block text-[9px] uppercase tracking-[0.12em] text-[#8a8070]">{label}</span><input value={draft[key]} onChange={(event) => updateDraft(key, event.target.value)} className="w-full border border-[#38342e] bg-[#1e1b18] px-3 py-2 text-[12px] text-[#f4ede3]" /></label>)}
             </div>
             <div className="mt-3 grid gap-3 sm:grid-cols-2">
               <label><span className="mb-1 block text-[9px] uppercase text-[#8a8070]">Condición</span><select value={draft.condition} onChange={e => updateDraft("condition", e.target.value)} className="w-full border border-[#38342e] bg-[#1e1b18] px-3 py-2 text-[#f4ede3]"><option value="new">new</option><option value="refurbished">refurbished</option><option value="used">used</option></select></label>
               <label><span className="mb-1 block text-[9px] uppercase text-[#8a8070]">Disponibilidad</span><select value={draft.availability} onChange={e => updateDraft("availability", e.target.value)} className="w-full border border-[#38342e] bg-[#1e1b18] px-3 py-2 text-[#f4ede3]"><option value="in_stock">in_stock</option><option value="out_of_stock">out_of_stock</option><option value="preorder">preorder</option></select></label>
             </div>
              {draft.isShopItem && draft.pickupOnly && (
                <label className="mt-3 block">
                  <span className="mb-1 block text-[9px] uppercase tracking-[0.12em] text-[#8a8070]">Plazo de recogida por producto (opcional)</span>
                  <select
                    value={draft.pickupSla}
                    onChange={(event) => updateDraft("pickupSla", event.target.value as PickupSla | "")}
                    className="w-full border border-[#38342e] bg-[#1e1b18] px-3 py-2 text-[12px] text-[#f4ede3]"
                  >
                    <option value="">Usar política general de Merchant Center</option>
                    {PICKUP_SLA_OPTIONS.map((option) => (
                      <option key={option.value} value={option.value}>{option.value} · {option.label}</option>
                    ))}
                  </select>
                  <span className="mt-1 block text-[10px] leading-4 text-[#8a8070]">
                    Deja vacío para usar la política general de Merchant Center. Cualquier promesa (general o por producto) debe coincidir con la página o el checkout.
                  </span>
                </label>
              )}
             <label className="mt-3 flex items-center gap-2 text-[11px] text-[#f4ede3]"><input type="checkbox" checked={draft.identifierExists} onChange={e => updateDraft("identifierExists", e.target.checked)} className="accent-[#c9a66b]" /> identifier_exists</label>
             {draft.isShopItem && <p className="mt-3 text-[10px] text-[#8a8070]">Faltan: {[!draft.sku.trim() && "SKU", !draft.brand.trim() && "marca", numberOrNull(draft.price) == null && "precio", !draft.imageUrls.trim() && "imagen", !draft.descriptionEn.trim() && "descripción inglesa"].filter(Boolean).join(", ") || "ningún campo base"}.</p>}
           </div>
           <div className="mt-3 grid gap-3 sm:grid-cols-2"><label><span className="mb-1.5 block text-[9px] uppercase text-[#8a8070]">Descripción en inglés *</span><textarea value={draft.descriptionEn} onChange={e => updateDraft("descriptionEn", e.target.value)} rows={3} className="w-full border border-[#38342e] bg-[#1e1b18] p-2 text-[#f4ede3]" /></label><label><span className="mb-1.5 block text-[9px] uppercase text-[#8a8070]">Descripción en español</span><textarea value={draft.descriptionEs} onChange={e => updateDraft("descriptionEs", e.target.value)} rows={3} className="w-full border border-[#38342e] bg-[#1e1b18] p-2 text-[#f4ede3]" /></label></div>
          <label className="mt-3 block"><span className="mb-1.5 block text-[9px] font-bold uppercase tracking-[0.14em] text-[#8a8070]">Especificaciones en inglés</span><input value={draft.specs} onChange={(event) => updateDraft("specs", event.target.value)} placeholder="Width: 1.7 ft. Length: 2.10 ft." className="w-full border border-[#38342e] bg-[#1e1b18] px-3 py-2.5 text-[12px] text-[#f4ede3] outline-none placeholder:text-[#5d574e] focus:border-[#c9a66b]" /></label>
          <div className="mt-3">
            <span className="mb-1.5 flex items-center gap-1.5 text-[9px] font-bold uppercase tracking-[0.14em] text-[#8a8070]"><ImagePlus className="h-3 w-3" /> Fotos del artículo</span>
            <input id="product-images" type="file" accept="image/png,image/jpeg,image/webp,image/gif" multiple className="sr-only" onChange={uploadImages} disabled={uploadingImages} />
            <label htmlFor="product-images" className={`flex cursor-pointer items-center justify-center gap-2 border border-dashed border-[#c9a66b] px-4 py-4 text-center text-[10px] font-bold uppercase tracking-[0.14em] text-[#c9a66b] hover:bg-[#c9a66b]/10 ${uploadingImages ? "cursor-wait opacity-50" : ""}`}>
              <Upload className="h-4 w-4" /> {uploadingImages ? "Subiendo imágenes..." : "Seleccionar fotos"}
            </label>
            <p className="mt-1.5 text-[10px] leading-4 text-[#6f685e]">PNG, JPG, WEBP o GIF · máximo 12 MB cada una · hasta 8 fotos.</p>
            {draft.imageUrls && (
              <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-4">
                {draft.imageUrls.split(/\n|,/).map((url) => url.trim()).filter(Boolean).map((url) => (
                  <div key={url} className="group relative aspect-square overflow-hidden border border-[#38342e] bg-[#1e1b18]">
                    <img src={url} alt="" className="h-full w-full object-cover" />
                    <button type="button" onClick={() => removeImage(url)} className="absolute right-1 top-1 flex h-6 w-6 items-center justify-center bg-[#1a1714]/90 text-[#f4ede3] opacity-0 transition-opacity group-hover:opacity-100" aria-label="Eliminar imagen"><X className="h-3 w-3" /></button>
                  </div>
                ))}
              </div>
            )}
            <label className="mt-3 block"><span className="mb-1.5 block text-[9px] font-bold uppercase tracking-[0.14em] text-[#6f685e]">O añadir una URL manual</span><textarea value={draft.imageUrls} onChange={(event) => updateDraft("imageUrls", event.target.value)} rows={2} placeholder="/api/storage/objects/..." className="w-full resize-y border border-[#38342e] bg-[#1e1b18] px-3 py-2.5 text-[12px] text-[#f4ede3] outline-none placeholder:text-[#5d574e] focus:border-[#c9a66b]" /></label>
          </div>
          <div className="mt-4 grid gap-2 sm:grid-cols-2">
            {([
              ["isShopItem", "Visible en la tienda"],
              ["pickupOnly", "Recogida en taller"],
              ["isActive", "Activo"],
              ["isFeatured", "Destacado en Home"],
            ] as const).map(([key, label]) => (
              <label key={key} className="flex items-center gap-2 text-[11px] text-[#f4ede3]"><input type="checkbox" checked={draft[key]} onChange={(event) => updateDraft(key, event.target.checked)} className="accent-[#c9a66b]" /> {label}</label>
            ))}
          </div>
          <button type="submit" disabled={saving} className="mt-5 inline-flex w-full items-center justify-center gap-2 bg-[#c9a66b] px-4 py-3 text-[10px] font-bold uppercase tracking-[0.16em] text-[#1a1714] hover:bg-[#d8bb84] disabled:cursor-wait disabled:opacity-50"><Save className="h-3.5 w-3.5" /> {saving ? "Guardando..." : "Guardar producto"}</button>
        </form>
      </div>
    </div>
  );
}