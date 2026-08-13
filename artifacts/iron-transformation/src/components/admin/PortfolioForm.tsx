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
import {
  useCreatePortfolioProject, useUpdatePortfolioProject,
  useListProducts, useListPortfolioCollections, type PortfolioInput
} from "@workspace/api-client-react";
import { useToast } from "@/hooks/use-toast";
import type { PortfolioProject } from "@workspace/api-client-react";
import { ImageUploadButton } from "./ImageUploadButton";
import { localizedText } from "@/lib/localizedText";

interface PortfolioFormProps {
  open: boolean;
  onClose: () => void;
  project?: PortfolioProject | null;
}

const TYPES = [
  "Iron Doors",
  "Gates",
  "Doors",
  "Entrances",
  "Fences",
  "Railings",
  "Stairs",
  "Residential",
  "Commercial",
  "Industrial",
  "Public / Municipal",
  "Hospitality",
];
const STYLES = ["Modern", "Industrial", "Traditional", "Ornamental", "Rustic", "Minimalist"];
const MATERIALS = ["Wrought Iron", "Steel", "Aluminum", "Mixed Metal", "Cast Iron"];

type PortfolioFormState = PortfolioInput & {
  descriptionEn: string;
  descriptionEs: string;
};

const EMPTY: PortfolioFormState = {
  title: "",
  type: "",
  style: "",
  material: "",
  city: "",
  description: "",
  descriptionEn: "",
  descriptionEs: "",
  beforeImages: [""],
  afterImages: [""],
  isAwarded: false,
  relatedProductId: null,
  collectionSlugs: [],
};

export default function PortfolioForm({ open, onClose, project }: PortfolioFormProps) {
  const { toast } = useToast();
  const createProject = useCreatePortfolioProject();
  const updateProject = useUpdatePortfolioProject();
  const { data: products } = useListProducts({ includeInactive: true });
  const { data: collections = [] } = useListPortfolioCollections(true);

  const [form, setForm] = useState<PortfolioFormState>(EMPTY);
  const [errors, setErrors] = useState<Partial<Record<keyof PortfolioInput, string>>>({});

  useEffect(() => {
    if (project) {
      setForm({
        title: project.title,
        type: project.type,
        style: project.style,
        material: project.material,
        city: project.city,
         description: project.description ?? "",
         descriptionEn: localizedText(project.description, "en"),
         descriptionEs: localizedText(project.description, "es"),
        beforeImages: project.beforeImages?.length ? project.beforeImages : [""],
        afterImages: project.afterImages?.length ? project.afterImages : [""],
        isAwarded: project.isAwarded,
        relatedProductId: project.relatedProductId ?? null,
         collectionSlugs: project.collectionSlugs ?? [],
      });
    } else {
      setForm(EMPTY);
    }
    setErrors({});
  }, [project, open]);

  const validate = (): boolean => {
    const e: typeof errors = {};
    if (!form.title.trim()) e.title = "Title is required";
    if (!form.type) e.type = "Type is required";
    if (!form.style) e.style = "Style is required";
    if (!form.material) e.material = "Material is required";
    if (!form.city.trim()) e.city = "City is required";
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleSave = () => {
    if (!validate()) return;
    const localizedDescription = form.descriptionEn.trim() || form.descriptionEs.trim()
      ? JSON.stringify({
        en: form.descriptionEn.trim(),
        es: form.descriptionEs.trim(),
      })
      : null;
    const payload: PortfolioInput = {
      title: form.title,
      type: form.type,
      style: form.style,
      material: form.material,
      city: form.city,
      description: localizedDescription,
      challenge: null,
      beforeImages: (form.beforeImages ?? []).filter(Boolean),
      afterImages: (form.afterImages ?? []).filter(Boolean),
      isAwarded: form.isAwarded,
      relatedProductId: form.relatedProductId,
      collectionSlugs: form.collectionSlugs,
    };
    const onSuccess = () => {
      toast({ title: project ? "Project updated" : "Project created", description: form.title });
      onClose();
    };
    const onError = (err: Error) => {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    };
    if (project) {
      updateProject.mutate({ id: project.id, data: payload }, { onSuccess, onError });
    } else {
      createProject.mutate(payload, { onSuccess, onError });
    }
  };

  const setBeforeImg = (i: number, val: string) => {
    const arr = [...(form.beforeImages ?? [])];
    arr[i] = val;
    setForm(f => ({ ...f, beforeImages: arr }));
  };
  const addBeforeImg = () => setForm(f => ({ ...f, beforeImages: [...(f.beforeImages ?? []), ""] }));
  const removeBeforeImg = (i: number) =>
    setForm(f => ({ ...f, beforeImages: (f.beforeImages ?? []).filter((_, idx) => idx !== i) }));

  const setAfterImg = (i: number, val: string) => {
    const arr = [...(form.afterImages ?? [])];
    arr[i] = val;
    setForm(f => ({ ...f, afterImages: arr }));
  };
  const addAfterImg = () => setForm(f => ({ ...f, afterImages: [...(f.afterImages ?? []), ""] }));
  const removeAfterImg = (i: number) =>
    setForm(f => ({ ...f, afterImages: (f.afterImages ?? []).filter((_, idx) => idx !== i) }));

  const isPending = createProject.isPending || updateProject.isPending;

  return (
    <Sheet open={open} onOpenChange={(v) => !v && onClose()}>
      <SheetContent side="right" className="w-full sm:max-w-2xl overflow-y-auto rounded-none border-l border-border bg-background">
        <SheetHeader className="border-b border-border pb-4 mb-6">
          <SheetTitle className="font-display font-bold uppercase tracking-tight text-xl">
            {project ? "Edit Project" : "Add Portfolio Project"}
          </SheetTitle>
        </SheetHeader>

        <div className="space-y-6 px-1">
          {/* Title */}
          <div className="space-y-2">
            <Label className="uppercase tracking-widest text-xs font-bold">Project Title *</Label>
            <Input
              value={form.title}
              onChange={e => setForm(f => ({ ...f, title: e.target.value }))}
              className="rounded-none border-border"
              placeholder="e.g. Harbour Island Estate Gates"
            />
            {errors.title && <p className="text-xs text-destructive">{errors.title}</p>}
          </div>

          {/* Type / Style */}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label className="uppercase tracking-widest text-xs font-bold">Project Type *</Label>
              <Select value={form.type} onValueChange={v => setForm(f => ({ ...f, type: v }))}>
                <SelectTrigger className="rounded-none border-border">
                  <SelectValue placeholder="Select type" />
                </SelectTrigger>
                <SelectContent>
                  {TYPES.map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}
                </SelectContent>
              </Select>
              {errors.type && <p className="text-xs text-destructive">{errors.type}</p>}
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

          {/* Material / City */}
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
              <Label className="uppercase tracking-widest text-xs font-bold">City *</Label>
              <Input
                value={form.city}
                onChange={e => setForm(f => ({ ...f, city: e.target.value }))}
                className="rounded-none border-border"
                placeholder="e.g. Tampa"
              />
              {errors.city && <p className="text-xs text-destructive">{errors.city}</p>}
            </div>
          </div>

          {/* Localized project descriptions */}
          <div className="space-y-4 border-y border-border py-5">
            <div>
              <Label className="uppercase tracking-widest text-xs font-bold">Project Description</Label>
              <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                Write only verified details about this specific installation: what was built, visible materials, and relevant features. Do not add collection notes or assumptions.
              </p>
            </div>
            <div className="space-y-2">
              <Label className="uppercase tracking-widest text-xs font-bold">English</Label>
              <Textarea
                value={form.descriptionEn}
                onChange={e => setForm(f => ({ ...f, descriptionEn: e.target.value }))}
                className="rounded-none border-border min-h-[110px]"
                placeholder="Describe this specific project in English..."
              />
            </div>
            <div className="space-y-2">
              <Label className="uppercase tracking-widest text-xs font-bold">Español</Label>
              <Textarea
                value={form.descriptionEs}
                onChange={e => setForm(f => ({ ...f, descriptionEs: e.target.value }))}
                className="rounded-none border-border min-h-[110px]"
                placeholder="Describe este proyecto específico en español..."
              />
            </div>
          </div>

          {/* Before Images */}
          <div className="space-y-3 border-y border-border py-5">
            <div>
              <Label className="uppercase tracking-widest text-xs font-bold">Portfolio Collections</Label>
              <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                Choose every public portfolio where this project should appear. Removing a collection only removes the membership; it does not delete the project.
              </p>
            </div>
            {collections.length === 0 ? (
              <p className="text-sm text-muted-foreground">Create a portfolio collection first.</p>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2">
                {collections.filter((collection) => collection.isActive).map((collection) => (
                  <label key={collection.id} className="flex cursor-pointer items-start gap-3 border border-border p-3 hover:bg-secondary/40">
                    <Checkbox
                      checked={form.collectionSlugs?.includes(collection.slug)}
                      onCheckedChange={(checked) => setForm((current) => ({
                        ...current,
                        collectionSlugs: checked
                          ? [...new Set([...(current.collectionSlugs ?? []), collection.slug])]
                          : (current.collectionSlugs ?? []).filter((slug) => slug !== collection.slug),
                      }))}
                    />
                    <span className="text-sm">
                      <span className="block font-bold">{collection.nameEn}</span>
                      <span className="text-xs text-muted-foreground">{collection.nameEs}</span>
                    </span>
                  </label>
                ))}
              </div>
            )}
          </div>

          {/* Before Images */}
          <div className="space-y-3">
            <div className="flex justify-between items-center">
              <Label className="uppercase tracking-widest text-xs font-bold">Before Images</Label>
              <button type="button" onClick={addBeforeImg} className="flex items-center gap-1 text-xs text-primary uppercase tracking-widest font-bold hover:underline">
                <Plus className="w-3 h-3" /> Add
              </button>
            </div>
            {(form.beforeImages ?? [""]).map((url, i) => (
              <div key={i} className="flex gap-2 items-center">
                <ImageUploadButton onUploaded={(uploaded) => setBeforeImg(i, uploaded)} />
                <Input
                  value={url}
                  onChange={e => setBeforeImg(i, e.target.value)}
                  className="rounded-none border-border flex-1"
                  placeholder="https://... or upload above"
                />
                {(form.beforeImages ?? []).length > 1 && (
                  <button type="button" onClick={() => removeBeforeImg(i)} className="p-2 text-muted-foreground hover:text-destructive">
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>
            ))}
          </div>

          {/* After Images */}
          <div className="space-y-3">
            <div className="flex justify-between items-center">
              <Label className="uppercase tracking-widest text-xs font-bold">After Images</Label>
              <button type="button" onClick={addAfterImg} className="flex items-center gap-1 text-xs text-primary uppercase tracking-widest font-bold hover:underline">
                <Plus className="w-3 h-3" /> Add
              </button>
            </div>
            {(form.afterImages ?? [""]).map((url, i) => (
              <div key={i} className="flex gap-2 items-center">
                <ImageUploadButton onUploaded={(uploaded) => setAfterImg(i, uploaded)} />
                <Input
                  value={url}
                  onChange={e => setAfterImg(i, e.target.value)}
                  className="rounded-none border-border flex-1"
                  placeholder="https://... or upload above"
                />
                {(form.afterImages ?? []).length > 1 && (
                  <button type="button" onClick={() => removeAfterImg(i)} className="p-2 text-muted-foreground hover:text-destructive">
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>
            ))}
          </div>

          {/* Related Product */}
          <div className="space-y-2">
            <Label className="uppercase tracking-widest text-xs font-bold">Related Product (optional)</Label>
            <Select
              value={form.relatedProductId != null ? String(form.relatedProductId) : "none"}
              onValueChange={v => setForm(f => ({ ...f, relatedProductId: v === "none" ? null : Number(v) }))}
            >
              <SelectTrigger className="rounded-none border-border">
                <SelectValue placeholder="None" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">None</SelectItem>
                {products?.map(p => (
                  <SelectItem key={p.id} value={String(p.id)}>{p.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Flags */}
          <div className="border border-border p-4">
            <div className="flex items-center gap-3">
              <Checkbox
                id="isAwarded"
                checked={!!form.isAwarded}
                onCheckedChange={v => setForm(f => ({ ...f, isAwarded: !!v }))}
              />
              <Label htmlFor="isAwarded" className="text-sm cursor-pointer">Award-winning / featured project</Label>
            </div>
          </div>
        </div>

        <SheetFooter className="mt-8 border-t border-border pt-4 gap-3">
          <Button variant="outline" onClick={onClose} className="rounded-none uppercase tracking-widest text-xs" disabled={isPending}>
            Cancel
          </Button>
          <Button onClick={handleSave} disabled={isPending} className="rounded-none uppercase tracking-widest text-xs font-bold">
            {isPending ? "Saving..." : project ? "Save Changes" : "Create Project"}
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
