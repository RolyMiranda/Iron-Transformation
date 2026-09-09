import { useState, useEffect } from "react";
import {
  Sheet, SheetContent, SheetHeader, SheetTitle, SheetFooter,
} from "@/components/ui/sheet";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Plus, X, Sparkles, Printer } from "lucide-react";
import { generateProductDescriptionRequest, useCreateProduct, useUpdateProduct, type ProductInput, type ProductTechnicalSpecs } from "@workspace/api-client-react";
import { useToast } from "@/hooks/use-toast";
import type { Product } from "@workspace/api-client-react";
import { ImageUploadButton } from "./ImageUploadButton";
import { printProductionDrawing } from "@/lib/printProductionDrawing";

interface ProductFormProps {
  open: boolean;
  onClose: () => void;
  product?: Product | null;
}

const CATEGORIES = ["Gates", "Railings", "Furniture", "Decorative", "Fencing", "Custom"];
const STYLES = ["Modern", "Industrial", "Traditional", "Ornamental", "Rustic", "Minimalist"];
const MATERIALS = ["Wrought Iron", "Steel", "Aluminum", "Mixed Metal", "Cast Iron"];
const FINISHES = ["Matte Black", "Powder Coat", "Rust Patina", "Galvanized", "Painted", "Brushed Steel"];

const PRODUCT_OPTION_LABELS: Record<string, string> = {
  Gates: "Portones",
  Railings: "Barandales",
  Furniture: "Muebles",
  Decorative: "Decorativo",
  Fencing: "Cercas",
  Custom: "Personalizado",
  Modern: "Moderno",
  Industrial: "Industrial",
  Traditional: "Tradicional",
  Ornamental: "Ornamental",
  Rustic: "Rústico",
  Minimalist: "Minimalista",
  "Wrought Iron": "Hierro forjado",
  Steel: "Acero",
  Aluminum: "Aluminio",
  "Mixed Metal": "Metal mixto",
  "Cast Iron": "Hierro fundido",
  "Matte Black": "Negro mate",
  "Powder Coat": "Pintura electrostática",
  "Rust Patina": "Pátina de óxido",
  Galvanized: "Galvanizado",
  Painted: "Pintado",
  "Brushed Steel": "Acero cepillado",
};

const EMPTY: ProductInput = {
  name: "",
  category: "",
  style: "",
  material: "",
  finish: "",
  description: "",
  price: null,
  pricePerFt: null,
  imageUrls: [""],
  specs: "",
  isCustom: false,
  isActive: true,
  isFeatured: false,
  isShopItem: false,
  pickupOnly: false,
  inventoryQuantity: null,
  shippingPackageType: "",
  shippingWeightOz: null,
  shippingLengthIn: null,
  shippingWidthIn: null,
  shippingHeightIn: null,
  shippingNotes: "",
  sku: "",
  brand: "Iron Transformation",
  gtin: "",
  mpn: "",
  identifierExists: false,
  condition: "new",
  availability: "in_stock",
  googleProductCategory: "",
  productType: "",
  merchantShippingLabel: "",
  descriptionEn: "",
  descriptionEs: "",
  technicalSpecs: {
    units: "in",
    dimensions: { diameter: null, width: null, height: null, depth: null, thickness: null },
    additionalMeasurements: [],
    materials: [],
    finishes: [],
    processes: [],
    hardware: [],
  },
};

export default function ProductForm({ open, onClose, product }: ProductFormProps) {
  const { toast } = useToast();
  const createProduct = useCreateProduct();
  const updateProduct = useUpdateProduct();

  const [form, setForm] = useState<ProductInput>(EMPTY);
  const [errors, setErrors] = useState<Partial<Record<keyof ProductInput, string>>>({});

  useEffect(() => {
    if (product) {
      setForm({
        name: product.name,
        category: product.category,
        style: product.style,
        material: product.material,
        finish: product.finish,
        description: product.description ?? "",
        price: product.price ?? null,
        pricePerFt: product.pricePerFt ?? null,
        imageUrls: product.imageUrls?.length ? product.imageUrls : [""],
        specs: product.specs ?? "",
        isCustom: product.isCustom,
        isActive: product.isActive,
        isFeatured: product.isFeatured,
        isShopItem: product.isShopItem,
        pickupOnly: product.pickupOnly,
        inventoryQuantity: product.inventoryQuantity ?? null,
        shippingPackageType: product.shippingPackageType ?? "",
        shippingWeightOz: product.shippingWeightOz ?? null,
        shippingLengthIn: product.shippingLengthIn ?? null,
        shippingWidthIn: product.shippingWidthIn ?? null,
        shippingHeightIn: product.shippingHeightIn ?? null,
        shippingNotes: product.shippingNotes ?? "",
        sku: product.sku ?? "",
        brand: product.brand ?? "",
        gtin: product.gtin ?? "",
        mpn: product.mpn ?? "",
        identifierExists: product.identifierExists,
        condition: product.condition ?? "new",
        availability: product.availability ?? "in_stock",
        googleProductCategory: product.googleProductCategory ?? "",
        productType: product.productType ?? "",
        merchantShippingLabel: product.merchantShippingLabel ?? "",
        descriptionEn: product.descriptionEn ?? "",
        descriptionEs: product.descriptionEs ?? "",
        technicalSpecs: product.technicalSpecs ?? EMPTY.technicalSpecs,
      });
    } else {
      setForm(EMPTY);
    }
    setErrors({});
  }, [product, open]);

  const validate = (): boolean => {
    const e: typeof errors = {};
    if (!form.name.trim()) e.name = "El nombre es obligatorio";
    if (!form.category) e.category = "La categoría es obligatoria";
    if (!form.style) e.style = "El estilo es obligatorio";
    if (!form.material) e.material = "El material es obligatorio";
    if (!form.finish) e.finish = "El acabado es obligatorio";
    if (form.isShopItem) {
      if (!form.sku?.trim()) e.sku = "SKU requerido para artículos de tienda";
      if (!form.brand?.trim()) e.brand = "Marca requerida para artículos de tienda";
      if (form.price == null) e.price = "Precio requerido para artículos de tienda";
      if (!(form.imageUrls ?? []).some(Boolean)) e.imageUrls = "Se requiere al menos una imagen";
      if (!form.descriptionEn?.trim()) e.descriptionEn = "Descripción en inglés requerida para artículos de tienda";
    }
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleSave = () => {
    if (!validate()) return;
    const payload: ProductInput = {
      ...form,
      imageUrls: (form.imageUrls ?? []).filter(Boolean),
      description: form.description || null,
      specs: form.specs || null,
      sku: form.sku || null,
      brand: form.brand || null,
      gtin: form.gtin || null,
      mpn: form.mpn || null,
      googleProductCategory: form.googleProductCategory || null,
      productType: form.productType || null,
      merchantShippingLabel: form.merchantShippingLabel || null,
      descriptionEn: form.descriptionEn || null,
      descriptionEs: form.descriptionEs || null,
      technicalSpecs: form.technicalSpecs || null,
    };
    const onSuccess = () => {
      toast({ title: product ? "Producto actualizado" : "Producto creado", description: form.name });
      onClose();
    };
    const onError = (err: Error) => {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    };
    if (product) {
      updateProduct.mutate({ id: product.id, data: payload }, { onSuccess, onError });
    } else {
      createProduct.mutate(payload, { onSuccess, onError });
    }
  };

  const setImg = (i: number, val: string) => {
    const arr = [...(form.imageUrls ?? [])];
    arr[i] = val;
    setForm(f => ({ ...f, imageUrls: arr }));
  };
  const addImg = () => setForm(f => ({ ...f, imageUrls: [...(f.imageUrls ?? []), ""] }));
  const removeImg = (i: number) =>
    setForm(f => ({ ...f, imageUrls: (f.imageUrls ?? []).filter((_, idx) => idx !== i) }));

  const technicalSpecs: ProductTechnicalSpecs = form.technicalSpecs ?? {};
  const setTechnical = (patch: Partial<ProductTechnicalSpecs>) =>
    setForm(f => ({ ...f, technicalSpecs: { ...(f.technicalSpecs ?? {}), ...patch } }));
  const setDimension = (key: keyof NonNullable<ProductTechnicalSpecs["dimensions"]>, value: string) =>
    setTechnical({
      dimensions: {
        ...(technicalSpecs.dimensions ?? {}),
        [key]: value ? parseFloat(value) : null,
      },
    });
  const setList = (key: "materials" | "finishes" | "processes" | "hardware", value: string) =>
    setTechnical({ [key]: value.split(",").map(item => item.trim()).filter(Boolean) } as Partial<ProductTechnicalSpecs>);

  const generateDescription = async (language: "en" | "es") => {
    if (!product) {
      toast({ title: "Guarda primero la pieza", description: "La IA necesita una pieza guardada para generar el texto.", variant: "destructive" });
      return;
    }
    try {
      const result = await generateProductDescriptionRequest(product.id, language);
      setForm(f => ({ ...f, [language === "en" ? "descriptionEn" : "descriptionEs"]: result.text }));
      toast({ title: "Descripción generada", description: language === "en" ? "Inglés listo para revisar." : "Español listo para revisar." });
    } catch (error) {
      toast({ title: "No se pudo generar", description: error instanceof Error ? error.message : "Revisa la configuración de IA.", variant: "destructive" });
    }
  };

  const printFabricationSheet = () => {
    const escapeHtml = (value: unknown) => String(value ?? "").replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;" }[char] ?? char));
    const specs = technicalSpecs;
    const dimensions = specs.dimensions ?? {};
    const rows = [
      ["Diámetro", dimensions.diameter],
      ["Ancho", dimensions.width],
      ["Alto", dimensions.height],
      ["Profundidad", dimensions.depth],
      ["Grosor", dimensions.thickness],
      ...(specs.additionalMeasurements ?? []).map(item => [item.label, item.value]),
    ].filter(([, value]) => value !== null && value !== undefined && value !== "");
    const image = (form.imageUrls ?? []).find(Boolean);
    const popup = window.open("", "_blank", "noopener,noreferrer");
    if (!popup) return;
    popup.document.write(`<!doctype html><html><head><title>Ficha de fabricación - ${escapeHtml(form.name)}</title>
      <style>
        @page{size:letter;margin:14mm}body{font-family:Arial,sans-serif;color:#201f1c;font-size:11px}h1{font-size:25px;margin:0 0 4px;text-transform:uppercase;letter-spacing:.08em}h2{font-size:12px;text-transform:uppercase;letter-spacing:.14em;border-bottom:2px solid #a45c3b;padding-bottom:5px;margin:20px 0 8px}.meta{color:#69645d;font-size:10px}.grid{display:grid;grid-template-columns:1fr 1fr;gap:8px 24px}.cell{border-bottom:1px solid #ddd;padding:5px 0}.label{font-size:9px;text-transform:uppercase;color:#777;letter-spacing:.1em}.value{font-weight:bold;margin-top:2px}.notes{white-space:pre-wrap;line-height:1.45}.hero{display:flex;gap:18px;align-items:flex-start}.hero img{max-width:180px;max-height:130px;object-fit:contain;border:1px solid #ddd}.footer{margin-top:24px;border-top:1px solid #ddd;padding-top:8px;color:#777;font-size:9px}
      </style></head><body>
      <div class="hero">${image ? `<img src="${escapeHtml(image)}" alt="">` : ""}<div><h1>${escapeHtml(form.name)}</h1><div class="meta">${escapeHtml(form.category)} · ${escapeHtml(form.material)} · ${escapeHtml(form.finish)} · SKU ${escapeHtml(form.sku || "Pendiente")}</div></div></div>
      <h2>Medidas (${escapeHtml(specs.units || "in")})</h2><div class="grid">${rows.length ? rows.map(([label, value]) => `<div class="cell"><div class="label">${escapeHtml(label)}</div><div class="value">${escapeHtml(value)} ${label === "Diámetro" || ["Ancho","Alto","Profundidad","Grosor"].includes(String(label)) ? escapeHtml(specs.units || "in") : ""}</div></div>`).join("") : `<div class="notes">Sin medidas registradas.</div>`}</div>
      <h2>Materiales y procesos</h2><div class="grid">${[
        ["Materiales", specs.materials?.join(", ")], ["Acabados", specs.finishes?.join(", ")], ["Procesos", specs.processes?.join(", ")], ["Herrajes", specs.hardware?.join(", ")], ["Peso", specs.weight ? `${specs.weight} lb` : ""], ["Tolerancias", specs.tolerances],
      ].map(([label, value]) => `<div class="cell"><div class="label">${label}</div><div class="value">${escapeHtml(value || "—")}</div></div>`).join("")}</div>
      <h2>Notas de fabricación</h2><div class="notes">${escapeHtml(specs.fabricationNotes || "—")}</div>
      <h2>Instalación y descripción técnica</h2><div class="notes">${escapeHtml(specs.installationNotes || "—")}\br><br>${escapeHtml(specs.technicalDescription || "—")}</div>
      <div class="footer">Ficha interna de fabricación · Generada desde Admin Operations Center · ${new Date().toLocaleDateString()}</div>
      <script>window.onload=()=>window.print()</script></body></html>`);
    popup.document.close();
  };

  const isPending = createProduct.isPending || updateProduct.isPending;

  return (
    <Sheet open={open} onOpenChange={(v) => !v && onClose()}>
      <SheetContent side="right" className="w-full sm:max-w-2xl overflow-y-auto rounded-none border-l border-border bg-background">
        <SheetHeader className="border-b border-border pb-4 mb-6">
          <SheetTitle className="font-display font-bold uppercase tracking-tight text-xl">
             {product ? "Editar producto" : "Agregar producto"}
          </SheetTitle>
        </SheetHeader>

        <div className="space-y-6 px-1">
          {/* Name */}
          <div className="space-y-2">
            <Label htmlFor="name" className="uppercase tracking-widest text-xs font-bold">Nombre *</Label>
            <Input
              id="name"
              value={form.name}
              onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
              className="rounded-none border-border"
               placeholder="Ej.: portón de acero personalizado"
            />
            {errors.name && <p className="text-xs text-destructive">{errors.name}</p>}
          </div>

          {/* Category / Style */}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label className="uppercase tracking-widest text-xs font-bold">Categoría *</Label>
              <Select value={form.category} onValueChange={v => setForm(f => ({ ...f, category: v }))}>
                <SelectTrigger className="rounded-none border-border">
                  <SelectValue placeholder="Selecciona una categoría" />
                </SelectTrigger>
                <SelectContent>
                  {CATEGORIES.map(c => <SelectItem key={c} value={c}>{PRODUCT_OPTION_LABELS[c] ?? c}</SelectItem>)}
                </SelectContent>
              </Select>
              {errors.category && <p className="text-xs text-destructive">{errors.category}</p>}
            </div>
            <div className="space-y-2">
              <Label className="uppercase tracking-widest text-xs font-bold">Estilo *</Label>
              <Select value={form.style} onValueChange={v => setForm(f => ({ ...f, style: v }))}>
                <SelectTrigger className="rounded-none border-border">
                  <SelectValue placeholder="Selecciona un estilo" />
                </SelectTrigger>
                <SelectContent>
                  {STYLES.map(s => <SelectItem key={s} value={s}>{PRODUCT_OPTION_LABELS[s] ?? s}</SelectItem>)}
                </SelectContent>
              </Select>
              {errors.style && <p className="text-xs text-destructive">{errors.style}</p>}
            </div>
            <div className="space-y-2">
              <Label className="uppercase tracking-widest text-xs font-bold">Cantidad disponible</Label>
              <Input
                type="number"
                min="0"
                step="1"
                value={form.inventoryQuantity ?? ""}
                onChange={e => setForm(f => ({ ...f, inventoryQuantity: e.target.value ? parseInt(e.target.value, 10) : null }))}
                className="rounded-none border-border"
                placeholder="Déjalo vacío si no se controla por unidades"
              />
              <p className="text-[11px] text-muted-foreground">El borrador puede quedarse vacío hasta contar las piezas terminadas.</p>
            </div>
          </div>

          {/* Material / Finish */}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label className="uppercase tracking-widest text-xs font-bold">Material *</Label>
              <Select value={form.material} onValueChange={v => setForm(f => ({ ...f, material: v }))}>
                <SelectTrigger className="rounded-none border-border">
                  <SelectValue placeholder="Selecciona un material" />
                </SelectTrigger>
                <SelectContent>
                  {MATERIALS.map(m => <SelectItem key={m} value={m}>{PRODUCT_OPTION_LABELS[m] ?? m}</SelectItem>)}
                </SelectContent>
              </Select>
              {errors.material && <p className="text-xs text-destructive">{errors.material}</p>}
            </div>
            <div className="space-y-2">
              <Label className="uppercase tracking-widest text-xs font-bold">Acabado *</Label>
              <Select value={form.finish} onValueChange={v => setForm(f => ({ ...f, finish: v }))}>
                <SelectTrigger className="rounded-none border-border">
                  <SelectValue placeholder="Selecciona un acabado" />
                </SelectTrigger>
                <SelectContent>
                  {FINISHES.map(f => <SelectItem key={f} value={f}>{PRODUCT_OPTION_LABELS[f] ?? f}</SelectItem>)}
                </SelectContent>
              </Select>
              {errors.finish && <p className="text-xs text-destructive">{errors.finish}</p>}
            </div>
          </div>

          {/* Description */}
          <div className="space-y-2">
            <Label className="uppercase tracking-widest text-xs font-bold">Descripción</Label>
            <Textarea
              value={form.description ?? ""}
              onChange={e => setForm(f => ({ ...f, description: e.target.value }))}
              className="rounded-none border-border min-h-[100px]"
               placeholder="Describe el producto..."
            />
          </div>

          <div className="space-y-4 border border-primary/30 bg-primary/5 p-4">
            <p className="text-xs uppercase tracking-widest font-bold text-primary">Google Merchant Center</p>
            <div className="grid grid-cols-2 gap-4">
              {([
                ["sku", "SKU *", "Código interno único"],
                ["brand", "Marca *", "Iron Transformation"],
                ["gtin", "GTIN", "No inventes códigos"],
                ["mpn", "MPN", "Número de fabricante"],
                ["googleProductCategory", "Categoría Google", "Ej.: Home & Garden"],
                ["productType", "Tipo de producto", "Ej.: Decorative ironwork"],
                ["merchantShippingLabel", "Etiqueta de envío", "Opcional"],
              ] as const).map(([key, label, placeholder]) => (
                <div className="space-y-2" key={key}>
                  <Label className="uppercase tracking-widest text-xs font-bold">{label}</Label>
                  <Input value={(form[key] as string) ?? ""} onChange={e => setForm(f => ({ ...f, [key]: e.target.value }))} placeholder={placeholder} className="rounded-none border-border" />
                  {errors[key] && <p className="text-xs text-destructive">{errors[key]}</p>}
                </div>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-4">
              {([
                ["condition", "Condición", ["new", "refurbished", "used"]],
                ["availability", "Disponibilidad", ["in_stock", "out_of_stock", "preorder"]],
              ] as const).map(([key, label, options]) => (
                <div className="space-y-2" key={key}><Label className="uppercase tracking-widest text-xs font-bold">{label}</Label>
                  <Select value={form[key] as string} onValueChange={v => setForm(f => ({ ...f, [key]: v }))}><SelectTrigger className="rounded-none border-border"><SelectValue /></SelectTrigger><SelectContent>{options.map(v => <SelectItem key={v} value={v}>{v}</SelectItem>)}</SelectContent></Select>
                </div>
              ))}
            </div>
            <div className="flex items-center gap-3"><Checkbox checked={!!form.identifierExists} onCheckedChange={v => setForm(f => ({ ...f, identifierExists: !!v }))} /><Label>identifier_exists (el producto tiene GTIN/MPN)</Label></div>
            {form.isShopItem && <p className="text-xs text-muted-foreground">Estado: {[
              !form.sku?.trim() && "SKU",
              !form.brand?.trim() && "marca",
              form.price == null && "precio",
              !(form.imageUrls ?? []).some(Boolean) && "imagen",
              !form.descriptionEn?.trim() && "descripción inglesa",
            ].filter(Boolean).length ? `Faltan ${[
              !form.sku?.trim() && "SKU", !form.brand?.trim() && "marca", form.price == null && "precio",
              !(form.imageUrls ?? []).some(Boolean) && "imagen", !form.descriptionEn?.trim() && "descripción inglesa",
            ].filter(Boolean).join(", ")}.` : "Campos base completos; los identificadores GTIN/MPN siguen siendo opcionales."}</p>}
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2"><Label>Descripción en inglés *</Label><Textarea value={form.descriptionEn ?? ""} onChange={e => setForm(f => ({ ...f, descriptionEn: e.target.value }))} /></div>
            <div className="space-y-2"><Label>Descripción en español</Label><Textarea value={form.descriptionEs ?? ""} onChange={e => setForm(f => ({ ...f, descriptionEs: e.target.value }))} /></div>
          </div>

          {/* Pricing */}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label className="uppercase tracking-widest text-xs font-bold">Precio fijo ($)</Label>
              <Input
                type="number"
                min="0"
                step="0.01"
                value={form.price ?? ""}
                onChange={e => setForm(f => ({ ...f, price: e.target.value ? parseFloat(e.target.value) : null }))}
                className="rounded-none border-border"
                placeholder="Déjalo en blanco para cotización"
              />
            </div>
            <div className="space-y-2">
              <Label className="uppercase tracking-widest text-xs font-bold">Precio por pie ($)</Label>
              <Input
                type="number"
                min="0"
                step="0.01"
                value={form.pricePerFt ?? ""}
                onChange={e => setForm(f => ({ ...f, pricePerFt: e.target.value ? parseFloat(e.target.value) : null }))}
                className="rounded-none border-border"
                placeholder="Ej.: 45"
              />
            </div>
          </div>

          {/* Image URLs */}
          <div className="space-y-3">
            <div className="flex justify-between items-center">
               <Label className="uppercase tracking-widest text-xs font-bold">Imágenes</Label>
              <button
                type="button"
                onClick={addImg}
                className="flex items-center gap-1 text-xs text-primary uppercase tracking-widest font-bold hover:underline"
              >
                 <Plus className="w-3 h-3" /> Agregar URL
              </button>
            </div>
            {(form.imageUrls ?? [""]).map((url, i) => (
              <div key={i} className="flex gap-2 items-center">
                <ImageUploadButton onUploaded={(uploaded) => setImg(i, uploaded)} />
                <Input
                  value={url}
                  onChange={e => setImg(i, e.target.value)}
                  className="rounded-none border-border flex-1"
                   placeholder="https://... o sube arriba"
                />
                {(form.imageUrls ?? []).length > 1 && (
                  <button type="button" onClick={() => removeImg(i)} className="p-2 text-muted-foreground hover:text-destructive">
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>
            ))}
          </div>

          {/* Specs */}
          <div className="space-y-2">
            <Label className="uppercase tracking-widest text-xs font-bold">Especificaciones / detalles técnicos</Label>
            <Textarea
              value={form.specs ?? ""}
              onChange={e => setForm(f => ({ ...f, specs: e.target.value }))}
              className="rounded-none border-border"
               placeholder="Dimensiones, calibre, capacidad de carga..."
            />
          </div>

          {/* Fabrication record */}
          <div className="space-y-5 border border-primary/40 bg-primary/[0.04] p-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-bold uppercase tracking-widest text-primary">Ficha técnica de fabricación</p>
                <p className="mt-1 text-xs text-muted-foreground">Estos datos se reutilizan en catálogo, IA y plano imprimible. No se duplican.</p>
              </div>
              <Button type="button" variant="outline" onClick={() => product ? printProductionDrawing(product) : printFabricationSheet()} className="rounded-none text-[10px] uppercase tracking-widest gap-2">
                <Printer className="h-3.5 w-3.5" /> Ficha técnica / plano
              </Button>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label className="text-xs font-bold uppercase tracking-widest">Tipo de pieza</Label>
                <Input value={technicalSpecs.pieceType ?? ""} onChange={e => setTechnical({ pieceType: e.target.value })} className="rounded-none border-border" placeholder="Medallón, roseta, ornamento..." />
              </div>
              <div className="space-y-2">
                <Label className="text-xs font-bold uppercase tracking-widest">Unidad</Label>
                <Select value={technicalSpecs.units ?? "in"} onValueChange={v => setTechnical({ units: v as "in" | "cm" | "mm" })}>
                  <SelectTrigger className="rounded-none border-border"><SelectValue /></SelectTrigger>
                  <SelectContent><SelectItem value="in">Pulgadas (in)</SelectItem><SelectItem value="cm">Centímetros (cm)</SelectItem><SelectItem value="mm">Milímetros (mm)</SelectItem></SelectContent>
                </Select>
              </div>
            </div>
            <div>
              <p className="mb-2 text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Medidas principales</p>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
                {([
                  ["diameter", "Diámetro"], ["width", "Ancho"], ["height", "Alto"], ["depth", "Profundidad"], ["thickness", "Grosor"],
                ] as const).map(([key, label]) => (
                  <div className="space-y-1" key={key}><Label className="text-[10px]">{label}</Label><Input type="number" min="0" step="0.01" value={technicalSpecs.dimensions?.[key] ?? ""} onChange={e => setDimension(key, e.target.value)} className="rounded-none border-border" /></div>
                ))}
              </div>
            </div>
            <div className="space-y-2">
              <Label className="text-xs font-bold uppercase tracking-widest">Medidas adicionales</Label>
              {(technicalSpecs.additionalMeasurements ?? []).map((item, index) => (
                <div className="flex gap-2" key={`${item.label}-${index}`}><Input value={item.label} onChange={e => setTechnical({ additionalMeasurements: (technicalSpecs.additionalMeasurements ?? []).map((row, i) => i === index ? { ...row, label: e.target.value } : row) })} placeholder="Nombre" className="rounded-none border-border" /><Input value={item.value} onChange={e => setTechnical({ additionalMeasurements: (technicalSpecs.additionalMeasurements ?? []).map((row, i) => i === index ? { ...row, value: e.target.value } : row) })} placeholder="Valor" className="rounded-none border-border" /><Button type="button" variant="ghost" onClick={() => setTechnical({ additionalMeasurements: (technicalSpecs.additionalMeasurements ?? []).filter((_, i) => i !== index) })}><X className="h-4 w-4" /></Button></div>
              ))}
              <Button type="button" variant="outline" onClick={() => setTechnical({ additionalMeasurements: [...(technicalSpecs.additionalMeasurements ?? []), { label: "", value: "" }] })} className="rounded-none text-[10px] uppercase tracking-widest"><Plus className="mr-1 h-3 w-3" /> Agregar medida</Button>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2"><Label className="text-xs font-bold uppercase tracking-widest">Peso (lb)</Label><Input type="number" min="0" step="0.01" value={technicalSpecs.weight ?? ""} onChange={e => setTechnical({ weight: e.target.value ? parseFloat(e.target.value) : null })} className="rounded-none border-border" /></div>
              <div className="space-y-2"><Label className="text-xs font-bold uppercase tracking-widest">Tolerancias</Label><Input value={technicalSpecs.tolerances ?? ""} onChange={e => setTechnical({ tolerances: e.target.value })} className="rounded-none border-border" placeholder="± 1/16 in" /></div>
            </div>
            {([
              ["materials", "Materiales", "Acero, hierro forjado, latón..."],
              ["finishes", "Acabados", "Pintura, pátina, galvanizado..."],
              ["processes", "Procesos", "Corte, rolado, soldadura, lijado..."],
              ["hardware", "Herrajes", "Tornillos, soportes, anclajes..."],
            ] as const).map(([key, label, placeholder]) => (
              <div className="space-y-2" key={key}><Label className="text-xs font-bold uppercase tracking-widest">{label}</Label><Input value={(technicalSpecs[key] ?? []).join(", ")} onChange={e => setList(key, e.target.value)} className="rounded-none border-border" placeholder={placeholder} /><p className="text-[10px] text-muted-foreground">Separa cada elemento con comas.</p></div>
            ))}
            <div className="space-y-2"><Label className="text-xs font-bold uppercase tracking-widest">Descripción técnica</Label><Textarea value={technicalSpecs.technicalDescription ?? ""} onChange={e => setTechnical({ technicalDescription: e.target.value })} className="rounded-none border-border" placeholder="Construcción, unión, orientación y criterios de calidad..." /></div>
            <div className="space-y-2"><Label className="text-xs font-bold uppercase tracking-widest">Notas de fabricación</Label><Textarea value={technicalSpecs.fabricationNotes ?? ""} onChange={e => setTechnical({ fabricationNotes: e.target.value })} className="rounded-none border-border" placeholder="Secuencia de fabricación, plantillas, soldadura, inspección..." /></div>
            <div className="space-y-2"><Label className="text-xs font-bold uppercase tracking-widest">Notas de instalación</Label><Textarea value={technicalSpecs.installationNotes ?? ""} onChange={e => setTechnical({ installationNotes: e.target.value })} className="rounded-none border-border" placeholder="Orientación, fijaciones, preparación del soporte..." /></div>
            <div className="space-y-2"><Label className="text-xs font-bold uppercase tracking-widest">Notas internas</Label><Textarea value={technicalSpecs.internalNotes ?? ""} onChange={e => setTechnical({ internalNotes: e.target.value })} className="rounded-none border-border" placeholder="Información solo para el taller..." /></div>
          </div>

          {/* AI descriptions */}
          <div className="space-y-3 border border-border p-4">
            <div className="flex items-center justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-widest">Descripción comercial</p><p className="mt-1 text-[11px] text-muted-foreground">La IA usa los datos técnicos guardados; revisa el resultado antes de publicar.</p></div><Sparkles className="h-4 w-4 text-primary" /></div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-2"><div className="flex items-center justify-between"><Label className="text-xs">English</Label><Button type="button" variant="outline" onClick={() => generateDescription("en")} className="h-7 rounded-none px-2 text-[10px] uppercase tracking-widest">Generar EN</Button></div><Textarea value={form.descriptionEn ?? ""} onChange={e => setForm(f => ({ ...f, descriptionEn: e.target.value }))} className="rounded-none border-border" /></div>
              <div className="space-y-2"><div className="flex items-center justify-between"><Label className="text-xs">Español</Label><Button type="button" variant="outline" onClick={() => generateDescription("es")} className="h-7 rounded-none px-2 text-[10px] uppercase tracking-widest">Generar ES</Button></div><Textarea value={form.descriptionEs ?? ""} onChange={e => setForm(f => ({ ...f, descriptionEs: e.target.value }))} className="rounded-none border-border" /></div>
            </div>
          </div>

          {/* Shop logistics */}
          {form.isShopItem && form.pickupOnly && (
            <div className="border border-primary/30 bg-primary/5 p-4">
              <p className="text-xs uppercase tracking-widest font-bold text-primary">Recogida en taller</p>
              <p className="text-xs text-muted-foreground mt-1">
                Este artículo no pedirá dirección de entrega ni calculará envío. El cliente pagará online y coordinará la recogida.
              </p>
            </div>
          )}

          {form.isShopItem && !form.pickupOnly && (
            <div className="space-y-4 border border-primary/30 bg-primary/5 p-4">
              <div>
                 <p className="text-xs uppercase tracking-widest font-bold text-primary">Envío y embalaje</p>
                <p className="text-xs text-muted-foreground mt-1">
                   Valores predeterminados que usa el equipo al preparar este producto para envío.
                </p>
              </div>
              <div className="space-y-2">
                 <Label className="uppercase tracking-widest text-xs font-bold">Tipo de paquete</Label>
                <Select
                  value={form.shippingPackageType || "none"}
                  onValueChange={v => setForm(f => ({ ...f, shippingPackageType: v === "none" ? "" : v }))}
                >
                  <SelectTrigger className="rounded-none border-border">
                     <SelectValue placeholder="Selecciona el tipo de paquete" />
                  </SelectTrigger>
                  <SelectContent>
                     <SelectItem value="none">No especificado</SelectItem>
                     <SelectItem value="mailer">Sobre acolchado</SelectItem>
                     <SelectItem value="small-box">Caja pequeña</SelectItem>
                     <SelectItem value="medium-box">Caja mediana</SelectItem>
                     <SelectItem value="large-box">Caja grande</SelectItem>
                     <SelectItem value="custom-box">Caja / cajón personalizado</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="grid grid-cols-2 gap-4">
                {([
                   ["shippingWeightOz", "Peso embalado (oz)", "Ej.: 40"],
                   ["shippingLengthIn", "Largo (in)", "Ej.: 12"],
                   ["shippingWidthIn", "Ancho (in)", "Ej.: 8"],
                   ["shippingHeightIn", "Alto (in)", "Ej.: 6"],
                ] as const).map(([key, label, placeholder]) => (
                  <div className="space-y-2" key={key}>
                    <Label className="uppercase tracking-widest text-xs font-bold">{label}</Label>
                    <Input
                      type="number"
                      min="0"
                      step="0.01"
                      value={form[key] ?? ""}
                      onChange={e => setForm(f => ({ ...f, [key]: e.target.value ? parseFloat(e.target.value) : null }))}
                      className="rounded-none border-border"
                      placeholder={placeholder}
                    />
                  </div>
                ))}
              </div>
              <div className="space-y-2">
                 <Label className="uppercase tracking-widest text-xs font-bold">Notas de embalaje</Label>
                <Textarea
                  value={form.shippingNotes ?? ""}
                  onChange={e => setForm(f => ({ ...f, shippingNotes: e.target.value }))}
                  className="rounded-none border-border"
                   placeholder="Frágil, incluye herrajes, proteger esquinas..."
                />
              </div>
            </div>
          )}

          {/* Flags */}
          <div className="space-y-3 border border-border p-4">
             <p className="text-xs uppercase tracking-widest font-bold text-muted-foreground mb-2">Visibilidad e indicadores</p>
            {[
               { key: "isActive" as const, label: "Activo (visible en el sitio)" },
               { key: "isFeatured" as const, label: "Destacado en la página principal" },
               { key: "isShopItem" as const, label: "Producto de tienda (se puede agregar al carrito)" },
               { key: "pickupOnly" as const, label: "Solo recogida en el taller (sin envío)" },
               { key: "isCustom" as const, label: "Personalizado / solo cotización" },
            ].map(({ key, label }) => (
              <div key={key} className="flex items-center gap-3">
                <Checkbox
                  id={key}
                  checked={!!form[key]}
                  onCheckedChange={v => setForm(f => ({ ...f, [key]: !!v }))}
                />
                <Label htmlFor={key} className="text-sm cursor-pointer">{label}</Label>
              </div>
            ))}
          </div>
        </div>

        <SheetFooter className="mt-8 border-t border-border pt-4 gap-3">
          <Button variant="outline" onClick={onClose} className="rounded-none uppercase tracking-widest text-xs" disabled={isPending}>
             Cancelar
          </Button>
          <Button onClick={handleSave} disabled={isPending} className="rounded-none uppercase tracking-widest text-xs font-bold">
             {isPending ? "Guardando..." : product ? "Guardar cambios" : "Crear producto"}
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
