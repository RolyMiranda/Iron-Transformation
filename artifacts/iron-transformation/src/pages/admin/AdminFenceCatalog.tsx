import { useCallback, useState } from "react";
import { Download, Edit, FileUp, Plus, Save, Trash2, X } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import {
  getListAdminFenceCatalogQueryKey,
  downloadFenceConstructionPlan,
  useCreateFenceCatalogDesign,
  useDeleteFenceCatalogDesign,
  useListAdminFenceCatalog,
  useRequestFencePlanUploadUrl,
  useUpdateFenceCatalogDesign,
  type AdminFenceCatalogDesign,
  type CatalogDesignSuggestions,
  type FenceCatalogInput,
} from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { ImageUploadButton } from "@/components/admin/ImageUploadButton";
import { CatalogAiStatus } from "@/components/admin/CatalogAiStatus";
import { useCatalogDesignAi } from "@/components/admin/useCatalogDesignAi";

const BASE = import.meta.env.BASE_URL?.replace(/\/$/, "") || "";
type Form = FenceCatalogInput;
const EMPTY: Form = { name: "", nameEn: "", nameEs: "", descriptionEn: "", descriptionEs: "", detailsEn: "", detailsEs: "", material: "Aluminum", imageUrl: "", detailImageUrls: [], isActive: true, isFeatured: false, sortOrder: 0 };
const image = (v: string) => v.startsWith("http") ? v : `${BASE}${v}`;

export default function AdminFenceCatalog() {
  const { toast } = useToast(); const client=useQueryClient(); const q=useListAdminFenceCatalog(); const create=useCreateFenceCatalogDesign(); const update=useUpdateFenceCatalogDesign(); const remove=useDeleteFenceCatalogDesign(); const requestPlan=useRequestFencePlanUploadUrl();
  const [form,setForm]=useState<Form|null>(null); const [editing,setEditing]=useState<AdminFenceCatalogDesign|null>(null); const [saving,setSaving]=useState(false);
  const designs=q.data?.designs??[];
  const applySuggestions = useCallback((suggestions: CatalogDesignSuggestions) => {
    setForm((current) => {
      if (!current) return current;
      const fill = (existing: string | null | undefined, suggestion: string | null | undefined) =>
        existing?.trim() ? existing : suggestion ?? "";
      const nameEn = fill(current.nameEn, suggestions.nameEn);
      return {
        ...current,
        name: current.name.trim() ? current.name : nameEn,
        nameEn,
        nameEs: fill(current.nameEs, suggestions.nameEs),
        descriptionEn: fill(current.descriptionEn, suggestions.descriptionEn),
        descriptionEs: fill(current.descriptionEs, suggestions.descriptionEs),
        detailsEn: fill(current.detailsEn, suggestions.detailsEn),
        detailsEs: fill(current.detailsEs, suggestions.detailsEs),
        material: fill(current.material, suggestions.material),
      };
    });
  }, []);
  const ai = useCatalogDesignAi({ category: "fence", onSuggestions: applySuggestions });
  const open=(d?:AdminFenceCatalogDesign)=>{ai.reset();setEditing(d??null);setForm(d?{name:d.name,nameEn:d.nameEn??"",nameEs:d.nameEs??"",descriptionEn:d.descriptionEn??"",descriptionEs:d.descriptionEs??"",detailsEn:d.detailsEn??"",detailsEs:d.detailsEs??"",material:d.material??"",imageUrl:d.imageUrl,detailImageUrls:d.detailImageUrls,isActive:d.isActive,isFeatured:d.isFeatured,sortOrder:d.sortOrder}:{...EMPTY,sortOrder:designs.length+1});};
  const save=async()=>{if(!form||!form.name.trim()||!form.imageUrl.trim())return;setSaving(true);try{if(editing)await update.mutateAsync({id:editing.id,data:form});else await create.mutateAsync({data:form});await client.invalidateQueries({queryKey:getListAdminFenceCatalogQueryKey()});await client.invalidateQueries({queryKey:["/api/fence-catalog"]});ai.reset();setForm(null);toast({title:editing?"Fence design updated":"Fence design created"});}catch(e){toast({title:"Could not save design",description:e instanceof Error?e.message:"Try again",variant:"destructive"});}finally{setSaving(false);}};
  const closeForm=()=>{ai.reset();setForm(null);setEditing(null);};
  const deleteDesign=async(d:AdminFenceCatalogDesign)=>{if(!window.confirm(`Delete ${d.code}?`))return;try{await remove.mutateAsync({id:d.id});await client.invalidateQueries({queryKey:getListAdminFenceCatalogQueryKey()});await client.invalidateQueries({queryKey:["/api/fence-catalog"]});toast({title:"Fence design deleted"});}catch(e){toast({title:"Could not delete design",description:e instanceof Error?e.message:"Try again",variant:"destructive"});}};
  const uploadPlan=async(file:File)=>{if(!editing)return;try{const result=await requestPlan.mutateAsync({id:editing.id,data:{name:file.name,size:file.size,contentType:file.type||"application/octet-stream"}});const response=await fetch(result.uploadURL,{method:"PUT",headers:{"Content-Type":file.type||"application/octet-stream"},body:file});if(!response.ok)throw new Error("Upload failed");await client.invalidateQueries({queryKey:getListAdminFenceCatalogQueryKey()});toast({title:"Construction plan uploaded"});}catch(e){toast({title:"Could not upload plan",description:e instanceof Error?e.message:"Try again",variant:"destructive"});}};
  const downloadPlan=async(d:AdminFenceCatalogDesign)=>{try{const blob=await downloadFenceConstructionPlan(d.id);const url=URL.createObjectURL(blob);const a=document.createElement("a");a.href=url;a.download=d.constructionPlanOriginalName||`${d.code}-construction-plan`;a.click();URL.revokeObjectURL(url);}catch{toast({title:"Could not download plan",variant:"destructive"});}};
  return (
    <div className="space-y-8">
      <header className="flex flex-col justify-between gap-5 border-b border-border pb-6 sm:flex-row sm:items-end">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[.24em] text-primary">Fence catalog</p>
          <h1 className="mt-3 text-4xl font-bold tracking-tight sm:text-6xl">Quoteable fence designs</h1>
          <p className="mt-3 max-w-2xl text-sm text-muted-foreground">Publish genuine designs, bilingual copy, imagery, and private construction plans.</p>
        </div>
        <Button onClick={() => open()} className="gap-2" data-testid="button-new-fence-design"><Plus className="h-4 w-4" /> New design</Button>
      </header>

      {q.isLoading ? <div className="h-48 animate-pulse bg-secondary" /> : q.isError ? (
        <div className="border border-destructive p-8 text-sm">Could not load catalog. <button type="button" className="font-bold text-primary" onClick={() => void q.refetch()}>Retry</button></div>
      ) : !designs.length ? (
        <div className="border border-dashed border-border p-12 text-center text-sm text-muted-foreground">No fence designs yet. Add the first genuine design when imagery is ready.</div>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
          {designs.map((d) => (
            <article key={d.id} className={`overflow-hidden border border-border bg-card ${!d.isActive ? "opacity-60" : ""}`} data-testid={`admin-fence-card-${d.id}`}>
              <div className="relative aspect-[4/3] bg-secondary">
                <img src={image(d.imageUrl)} alt={d.name} className="h-full w-full object-contain" />
                <span className="absolute left-3 top-3 bg-background px-2 py-1 font-mono text-[10px] font-bold">{d.code}</span>
              </div>
              <div className="space-y-3 p-4">
                <p className="text-[10px] font-bold uppercase tracking-widest text-primary">{d.nameEn || d.name}</p>
                <p className="text-xs text-muted-foreground">{d.material || "Material not specified"} · {d.detailImageUrls.length} detail image(s)</p>
                <div className="flex flex-wrap gap-3">
                  <button type="button" onClick={() => open(d)} className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-primary"><Edit className="h-3.5 w-3.5" /> Edit</button>
                  <button type="button" onClick={() => void deleteDesign(d)} className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-destructive"><Trash2 className="h-3.5 w-3.5" /> Delete</button>
                  {d.hasConstructionPlan && <button type="button" onClick={() => void downloadPlan(d)} className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-primary"><Download className="h-3.5 w-3.5" /> Plan</button>}
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {form && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-4 sm:items-center">
          <div className="max-h-[92vh] w-full max-w-3xl overflow-y-auto border border-border bg-background p-6 shadow-xl">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-widest text-primary">{editing ? "Edit design" : "New design"}</p>
                <h2 className="mt-1 text-2xl font-bold">{editing?.code || "Fence catalog design"}</h2>
              </div>
              <button type="button" onClick={closeForm} aria-label="Close" data-testid="button-close-fence-form"><X className="h-5 w-5" /></button>
            </div>
            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2"><CatalogAiStatus isAnalyzing={ai.isAnalyzing} error={ai.error} hasSuggestions={ai.hasSuggestions} canRetry={ai.canRetry} onRetry={ai.retry} language="en" testId="fence" /></div>
              <div className="sm:col-span-2 border border-border bg-secondary/40 p-3" data-testid="text-fence-code-assignment">
                <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">Catalog code · automatic</p>
                <p className="mt-1 font-mono text-sm">{editing?.code ?? "Generated when this design is saved"}</p>
              </div>
              <Field label="English name"><Input value={form.nameEn} onChange={(e) => setForm({ ...form, nameEn: e.target.value, name: e.target.value })} /></Field>
              <Field label="Spanish name"><Input value={form.nameEs} onChange={(e) => setForm({ ...form, nameEs: e.target.value })} /></Field>
              <Field label="Material"><Input value={form.material} onChange={(e) => setForm({ ...form, material: e.target.value })} /></Field>
              <Field label="Sort order"><Input type="number" value={form.sortOrder} onChange={(e) => setForm({ ...form, sortOrder: Number(e.target.value) })} /></Field>
              <Field label="English description" wide><Textarea value={form.descriptionEn} onChange={(e) => setForm({ ...form, descriptionEn: e.target.value })} /></Field>
              <Field label="Spanish description" wide><Textarea value={form.descriptionEs} onChange={(e) => setForm({ ...form, descriptionEs: e.target.value })} /></Field>
              <Field label="English details" wide><Textarea value={form.detailsEn} onChange={(e) => setForm({ ...form, detailsEn: e.target.value })} /></Field>
              <Field label="Spanish details" wide><Textarea value={form.detailsEs} onChange={(e) => setForm({ ...form, detailsEs: e.target.value })} /></Field>
              <Field label="Primary image" wide>
                <div className="flex items-center gap-3">
                  {form.imageUrl && <img src={image(form.imageUrl)} alt="" className="h-20 w-24 object-contain" />}
                  <ImageUploadButton onUploaded={(url) => setForm((current) => current ? { ...current, imageUrl: url } : current)} onFileSelected={ai.onFileSelected} />
                </div>
              </Field>
              <Field label="Detail images" wide>
                <div className="flex flex-wrap gap-3">
                  {(form.detailImageUrls ?? []).map((url, i) => (
                    <div key={`${url}-${i}`} className="relative">
                      <img src={image(url)} alt="" className="h-20 w-24 object-contain" />
                      <button type="button" onClick={() => setForm((current) => current ? { ...current, detailImageUrls: (current.detailImageUrls ?? []).filter((_, n) => n !== i) } : current)} aria-label="Remove detail image" className="absolute right-0 top-0 bg-background"><X className="h-3 w-3" /></button>
                    </div>
                  ))}
                  <ImageUploadButton onUploaded={(url) => setForm((current) => current ? { ...current, detailImageUrls: [...(current.detailImageUrls ?? []), url] } : current)} onFileSelected={ai.onFileSelected} />
                </div>
              </Field>
              {editing && (
                <Field label="Private construction plan" wide>
                  <div className="flex flex-wrap items-center gap-3 border border-border p-4">
                    <FileUp className="h-4 w-4 text-primary" />
                    <label className="cursor-pointer text-[10px] font-bold uppercase tracking-widest text-primary">
                      Upload plan
                      <input type="file" className="sr-only" accept=".pdf,.dwg,.dxf,.zip" onChange={(e) => { const file = e.target.files?.[0]; if (file) void uploadPlan(file); e.currentTarget.value = ""; }} />
                    </label>
                    {editing.hasConstructionPlan && <span className="text-xs text-muted-foreground">{editing.constructionPlanOriginalName}</span>}
                  </div>
                </Field>
              )}
              <label className="flex items-center gap-2 text-sm"><Checkbox checked={Boolean(form.isActive)} onCheckedChange={(value) => setForm({ ...form, isActive: Boolean(value) })} /> Publicly visible</label>
              <label className="flex items-center gap-2 text-sm"><Checkbox checked={Boolean(form.isFeatured)} onCheckedChange={(value) => setForm({ ...form, isFeatured: Boolean(value) })} /> Featured</label>
            </div>
            <div className="mt-6 flex justify-end gap-2">
              <Button variant="outline" onClick={closeForm}>Cancel</Button>
              <Button onClick={() => void save()} disabled={saving} className="gap-2"><Save className="h-4 w-4" />{saving ? "Saving…" : "Save design"}</Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
function Field({ label, children, wide = false }: { label: string; children: React.ReactNode; wide?: boolean }) {
  return <div className={wide ? "sm:col-span-2" : ""}><Label className="mb-2 block text-xs uppercase tracking-widest">{label}</Label>{children}</div>;
}