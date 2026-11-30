import { useState, type FormEvent } from "react";
import { Link } from "wouter";
import { useCreateManualProjectDossier, type ProjectDossierUpdateStatus } from "@workspace/api-client-react";
import { Button } from "@workspace/iron-transformation-design-system/components/ui/button";
import { Input } from "@workspace/iron-transformation-design-system/components/ui/input";
import { Label } from "@workspace/iron-transformation-design-system/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@workspace/iron-transformation-design-system/components/ui/dialog";
import DrawerState from "@/components/admin/operations/DrawerState";
import { useAdminInbox, useInvalidateOperations, useRecordDrawer } from "@/lib/adminOperations";
import { useWorkshopUpdate } from "@/lib/useWorkshopUpdate";
import { WORKSHOP_COLUMNS, asWorkshopDossier, workshopColumnFor } from "@/lib/workshop";
import { notifyFailed, notifySaved } from "@/lib/adminFeedback";
export default function OperationsWorkshop() {
  const inbox = useAdminInbox();
  const drawer = useRecordDrawer();
  const update = useWorkshopUpdate();
  const create = useCreateManualProjectDossier({mutation:{networkMode:"always"}});
  const invalidate = useInvalidateOperations();
  const [drag,setDrag] = useState<number|null>(null);
  const [destination,setDestination] = useState<string|null>(null);
  const [adding,setAdding] = useState(false);
  const [name,setName] = useState("");
  const [phone,setPhone] = useState("");
  const [title,setTitle] = useState("");
  const [error,setError] = useState("");
  const rows = (inbox.data?.workshop ?? []).map(asWorkshopDossier);
  const move = (id:number,status:ProjectDossierUpdateStatus) => {
    const row = rows.find(r => r.id === id); if(!row || row.status === status) return;
    update.mutate({id,data:{status,...(status === "complete" ? {completionPercent:100} : {})},previous:{status:row.status as ProjectDossierUpdateStatus,completionPercent:row.completionPercent}});
  };
  const submit = async (e:FormEvent) => {
    e.preventDefault(); if(create.isPending)return; setError("");
    if(!name.trim() || !title.trim() || phone.replace(/\D/g,"").length < 7){setError("Agrega el cliente, un teléfono válido y el trabajo.");return;}
    try {const result = await create.mutateAsync({data:{source:"manual",customerName:name.trim(),customerPhone:phone.trim(),projectTitle:title.trim(),status:"approved"}});invalidate();setAdding(false);setName("");setPhone("");setTitle("");notifySaved("Trabajo manual creado.");drawer.open("project",result.id);}catch(err){setError("No se pudo guardar. Tus datos se conservan.");notifyFailed(err);}
  };
  return <div className="space-y-5"><header className="flex flex-wrap items-center justify-between gap-3"><div><h1 className="text-3xl font-semibold">Taller</h1><p className="mt-2 text-sm text-muted-foreground">Solo cotizaciones aceptadas y trabajos manuales. Arrastra o usa el selector de cada tarjeta.</p></div><Button onClick={() => setAdding(true)}>Nuevo trabajo manual</Button></header>
    {inbox.isLoading ? <DrawerState kind="loading"/> : inbox.isError ? <DrawerState kind="error" onRetry={() => void inbox.refetch()}/> : <div className="grid items-start gap-4 md:grid-cols-2 2xl:grid-cols-4" data-testid="workshop-board">{WORKSHOP_COLUMNS.map(col => <section key={col.id} className={`min-w-0 border bg-secondary/40 ${destination === col.id ? "border-primary bg-secondary" : "border-border"}`} onDragOver={e => {e.preventDefault();setDestination(col.id);}} onDragLeave={() => setDestination(null)} onDrop={e => {e.preventDefault();if(drag !== null)move(drag,col.status);setDrag(null);setDestination(null);}} data-testid={`workshop-column-${col.id}`}><h2 className="flex justify-between border-b border-border p-4 text-sm font-semibold">{col.label}<span className="font-mono text-muted-foreground">{rows.filter(r => workshopColumnFor(r.status) === col.id).length}</span></h2><div className="space-y-3 p-3">{rows.filter(r => workshopColumnFor(r.status) === col.id).map(row => <article key={row.id} draggable={!update.isPending} onDragStart={() => setDrag(row.id)} onDragEnd={() => {setDrag(null);setDestination(null);}} className={`space-y-3 border border-border bg-card p-4 ${drag === row.id ? "opacity-50" : ""}`} data-testid={`workshop-card-${row.id}`}><button className="w-full text-left" onClick={() => drawer.open("project",row.id)}><span className="font-mono text-xs text-primary">{row.projectNumber}</span><strong className="mt-1 block text-sm">{row.projectTitle || "Trabajo"}</strong><span className="mt-1 block text-xs text-muted-foreground">{row.customerName}</span></button><div className="flex justify-between text-xs"><span>Avance</span><span>{row.completionPercent}%</span></div><div className="h-1.5 bg-muted"><div className="ops-bar h-full bg-primary" style={{width:`${row.completionPercent}%`}}/></div>{row.productionNotes && <p className="line-clamp-2 text-xs text-muted-foreground">{row.productionNotes}</p>}<label className="block text-xs text-muted-foreground">Mover a<select className="mt-1 h-9 w-full border border-input bg-background px-2 text-sm text-foreground" value={col.status} disabled={update.isPending} onChange={e => move(row.id,e.target.value as ProjectDossierUpdateStatus)}>{WORKSHOP_COLUMNS.map(c => <option key={c.id} value={c.status}>{c.label}</option>)}</select></label><Button size="sm" variant="outline" className="w-full" onClick={() => drawer.open("project",row.id)}>Progreso y notas</Button></article>)}{!rows.some(r => workshopColumnFor(r.status) === col.id) && <p className="p-3 text-sm text-muted-foreground">{col.empty}</p>}</div></section>)}</div>}
    <Link className="text-xs text-muted-foreground underline" href="/admin/projects">Expedientes y herramientas de producción avanzadas</Link>
    <Dialog open={adding} onOpenChange={setAdding}><DialogContent className="ops-dialog"><DialogHeader><DialogTitle>Trabajo manual</DialogTitle><DialogDescription>Úsalo para trabajos aprobados que no llegaron mediante una cotización web.</DialogDescription></DialogHeader><form onSubmit={submit} className="space-y-4"><div><Label htmlFor="manual-client">Cliente</Label><Input id="manual-client" value={name} onChange={e => setName(e.target.value)}/></div><div><Label htmlFor="manual-phone">Teléfono</Label><Input id="manual-phone" type="tel" value={phone} onChange={e => setPhone(e.target.value)}/></div><div><Label htmlFor="manual-title">Trabajo</Label><Input id="manual-title" value={title} onChange={e => setTitle(e.target.value)}/></div>{error && <p role="alert" className="text-sm text-destructive">{error}</p>}<Button disabled={create.isPending}>{create.isPending ? "Guardando…" : "Crear trabajo"}</Button></form></DialogContent></Dialog>
  </div>;
}
