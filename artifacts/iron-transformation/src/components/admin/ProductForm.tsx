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
import { Plus, X } from "lucide-react";
import { useCreateProduct, useUpdateProduct, type ProductInput } from "@workspace/api-client-react";
import { useToast } from "@/hooks/use-toast";
import type { Product } from "@workspace/api-client-react";
import { ImageUploadButton } from "./ImageUploadButton";

interface ProductFormProps {
  open: boolean;
  onClose: () => void;
  product?: Product | null;
}

const CATEGORIES = ["Gates", "Railings", "Furniture", "Decorative", "Fencing", "Custom"];
const STYLES = ["Modern", "Industrial", "Traditional", "Ornamental", "Rustic", "Minimalist"];
const MATERIALS = ["Wrought Iron", "Steel", "Aluminum", "Mixed Metal", "Cast Iron"];
const FINISHES = ["Matte Black", "Powder Coat", "Rust Patina", "Galvanized", "Painted", "Brushed Steel"];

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
  shippingPackageType: "",
  shippingWeightOz: null,
  shippingLengthIn: null,
  shippingWidthIn: null,
  shippingHeightIn: null,
  shippingNotes: "",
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
        shippingPackageType: product.shippingPackageType ?? "",
        shippingWeightOz: product.shippingWeightOz ?? null,
        shippingLengthIn: product.shippingLengthIn ?? null,
        shippingWidthIn: product.shippingWidthIn ?? null,
        shippingHeightIn: product.shippingHeightIn ?? null,
        shippingNotes: product.shippingNotes ?? "",
      });
    } else {
      setForm(EMPTY);
    }
    setErrors({});
  }, [product, open]);

  const validate = (): boolean => {
    const e: typeof errors = {};
    if (!form.name.trim()) e.name = "Name is required";
    if (!form.category) e.category = "Category is required";
    if (!form.style) e.style = "Style is required";
    if (!form.material) e.material = "Material is required";
    if (!form.finish) e.finish = "Finish is required";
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
    };
    const onSuccess = () => {
      toast({ title: product ? "Product updated" : "Product created", description: form.name });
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

  const isPending = createProduct.isPending || updateProduct.isPending;

  return (
    <Sheet open={open} onOpenChange={(v) => !v && onClose()}>
      <SheetContent side="right" className="w-full sm:max-w-2xl overflow-y-auto rounded-none border-l border-border bg-background">
        <SheetHeader className="border-b border-border pb-4 mb-6">
          <SheetTitle className="font-display font-bold uppercase tracking-tight text-xl">
            {product ? "Edit Product" : "Add Product"}
          </SheetTitle>
        </SheetHeader>

        <div className="space-y-6 px-1">
          {/* Name */}
          <div className="space-y-2">
            <Label htmlFor="name" className="uppercase tracking-widest text-xs font-bold">Name *</Label>
            <Input
              id="name"
              value={form.name}
              onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
              className="rounded-none border-border"
              placeholder="e.g. Custom Steel Gate"
            />
            {errors.name && <p className="text-xs text-destructive">{errors.name}</p>}
          </div>

          {/* Category / Style */}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label className="uppercase tracking-widest text-xs font-bold">Category *</Label>
              <Select value={form.category} onValueChange={v => setForm(f => ({ ...f, category: v }))}>
                <SelectTrigger className="rounded-none border-border">
                  <SelectValue placeholder="Select category" />
                </SelectTrigger>
                <SelectContent>
                  {CATEGORIES.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                </SelectContent>
              </Select>
              {errors.category && <p className="text-xs text-destructive">{errors.category}</p>}
            </div>
            <div className="space-y-2">
              <Label className="uppercase tracking-widest text-xs font-bold">Style *</Label>
              <Select value={form.style} onValueChange={v => setForm(f => ({ ...f, style: v }))}>
                <SelectTrigger className="rounded-none border-border">
                  <SelectValue placeholder="Select style" />
                </SelectTrigger>
                <SelectContent>
                  {STYLES.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                </SelectContent>
              </Select>
              {errors.style && <p className="text-xs text-destructive">{errors.style}</p>}
            </div>
          </div>

          {/* Material / Finish */}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label className="uppercase tracking-widest text-xs font-bold">Material *</Label>
              <Select value={form.material} onValueChange={v => setForm(f => ({ ...f, material: v }))}>
                <SelectTrigger className="rounded-none border-border">
                  <SelectValue placeholder="Select material" />
                </SelectTrigger>
                <SelectContent>
                  {MATERIALS.map(m => <SelectItem key={m} value={m}>{m}</SelectItem>)}
                </SelectContent>
              </Select>
              {errors.material && <p className="text-xs text-destructive">{errors.material}</p>}
            </div>
            <div className="space-y-2">
              <Label className="uppercase tracking-widest text-xs font-bold">Finish *</Label>
              <Select value={form.finish} onValueChange={v => setForm(f => ({ ...f, finish: v }))}>
                <SelectTrigger className="rounded-none border-border">
                  <SelectValue placeholder="Select finish" />
                </SelectTrigger>
                <SelectContent>
                  {FINISHES.map(f => <SelectItem key={f} value={f}>{f}</SelectItem>)}
                </SelectContent>
              </Select>
              {errors.finish && <p className="text-xs text-destructive">{errors.finish}</p>}
            </div>
          </div>

          {/* Description */}
          <div className="space-y-2">
            <Label className="uppercase tracking-widest text-xs font-bold">Description</Label>
            <Textarea
              value={form.description ?? ""}
              onChange={e => setForm(f => ({ ...f, description: e.target.value }))}
              className="rounded-none border-border min-h-[100px]"
              placeholder="Describe the product..."
            />
          </div>

          {/* Pricing */}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label className="uppercase tracking-widest text-xs font-bold">Fixed Price ($)</Label>
              <Input
                type="number"
                min="0"
                step="0.01"
                value={form.price ?? ""}
                onChange={e => setForm(f => ({ ...f, price: e.target.value ? parseFloat(e.target.value) : null }))}
                className="rounded-none border-border"
                placeholder="Leave blank for quote"
              />
            </div>
            <div className="space-y-2">
              <Label className="uppercase tracking-widest text-xs font-bold">Price per Ft ($)</Label>
              <Input
                type="number"
                min="0"
                step="0.01"
                value={form.pricePerFt ?? ""}
                onChange={e => setForm(f => ({ ...f, pricePerFt: e.target.value ? parseFloat(e.target.value) : null }))}
                className="rounded-none border-border"
                placeholder="e.g. 45"
              />
            </div>
          </div>

          {/* Image URLs */}
          <div className="space-y-3">
            <div className="flex justify-between items-center">
              <Label className="uppercase tracking-widest text-xs font-bold">Images</Label>
              <button
                type="button"
                onClick={addImg}
                className="flex items-center gap-1 text-xs text-primary uppercase tracking-widest font-bold hover:underline"
              >
                <Plus className="w-3 h-3" /> Add URL
              </button>
            </div>
            {(form.imageUrls ?? [""]).map((url, i) => (
              <div key={i} className="flex gap-2 items-center">
                <ImageUploadButton onUploaded={(uploaded) => setImg(i, uploaded)} />
                <Input
                  value={url}
                  onChange={e => setImg(i, e.target.value)}
                  className="rounded-none border-border flex-1"
                  placeholder="https://... or upload above"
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
            <Label className="uppercase tracking-widest text-xs font-bold">Specs / Tech Details</Label>
            <Textarea
              value={form.specs ?? ""}
              onChange={e => setForm(f => ({ ...f, specs: e.target.value }))}
              className="rounded-none border-border"
              placeholder="Dimensions, gauge, load rating..."
            />
          </div>

          {/* Shop logistics */}
          {form.isShopItem && (
            <div className="space-y-4 border border-primary/30 bg-primary/5 p-4">
              <div>
                <p className="text-xs uppercase tracking-widest font-bold text-primary">Shipping & Packaging</p>
                <p className="text-xs text-muted-foreground mt-1">
                  Defaults used by the team when preparing this store item for shipment.
                </p>
              </div>
              <div className="space-y-2">
                <Label className="uppercase tracking-widest text-xs font-bold">Package type</Label>
                <Select
                  value={form.shippingPackageType || "none"}
                  onValueChange={v => setForm(f => ({ ...f, shippingPackageType: v === "none" ? "" : v }))}
                >
                  <SelectTrigger className="rounded-none border-border">
                    <SelectValue placeholder="Select package type" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Not specified</SelectItem>
                    <SelectItem value="mailer">Padded mailer</SelectItem>
                    <SelectItem value="small-box">Small box</SelectItem>
                    <SelectItem value="medium-box">Medium box</SelectItem>
                    <SelectItem value="large-box">Large box</SelectItem>
                    <SelectItem value="custom-box">Custom box / crate</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="grid grid-cols-2 gap-4">
                {([
                  ["shippingWeightOz", "Packed weight (oz)", "e.g. 40"],
                  ["shippingLengthIn", "Length (in)", "e.g. 12"],
                  ["shippingWidthIn", "Width (in)", "e.g. 8"],
                  ["shippingHeightIn", "Height (in)", "e.g. 6"],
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
                <Label className="uppercase tracking-widest text-xs font-bold">Packing notes</Label>
                <Textarea
                  value={form.shippingNotes ?? ""}
                  onChange={e => setForm(f => ({ ...f, shippingNotes: e.target.value }))}
                  className="rounded-none border-border"
                  placeholder="Fragile, hardware included, protect corners..."
                />
              </div>
            </div>
          )}

          {/* Flags */}
          <div className="space-y-3 border border-border p-4">
            <p className="text-xs uppercase tracking-widest font-bold text-muted-foreground mb-2">Visibility & Flags</p>
            {[
              { key: "isActive" as const, label: "Active (visible on site)" },
              { key: "isFeatured" as const, label: "Featured on homepage" },
              { key: "isShopItem" as const, label: "Shop item (can be added to cart)" },
              { key: "isCustom" as const, label: "Custom / quote-only" },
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
            Cancel
          </Button>
          <Button onClick={handleSave} disabled={isPending} className="rounded-none uppercase tracking-widest text-xs font-bold">
            {isPending ? "Saving..." : product ? "Save Changes" : "Create Product"}
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
