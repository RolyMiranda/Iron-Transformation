import { useMemo, useState } from "react";
import { Download, ExternalLink, Mail, Pencil, Send } from "lucide-react";
import { exportRadarContractors, type ConstructionRadarContractor } from "@workspace/api-client-react";
import { Badge } from "@workspace/iron-transformation-design-system/components/ui/badge";
import { Button } from "@workspace/iron-transformation-design-system/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@workspace/iron-transformation-design-system/components/ui/card";
import { Checkbox } from "@workspace/iron-transformation-design-system/components/ui/checkbox";
import { Input } from "@workspace/iron-transformation-design-system/components/ui/input";
import { Label } from "@workspace/iron-transformation-design-system/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@workspace/iron-transformation-design-system/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@workspace/iron-transformation-design-system/components/ui/table";
import { toast } from "@workspace/iron-transformation-design-system/hooks/use-toast";

type ContactFilter="all"|"email"|"phone"|"both"|"missing";
type Props={
  contractors:ConstructionRadarContractor[];
  jurisdictions:{id:string;name:string}[];
  picked:Set<number>;
  onPicked:(picked:Set<number>)=>void;
  onEdit:(c:ConstructionRadarContractor)=>void;
  onTransfer:(c:ConstructionRadarContractor)=>void;
  onCampaign:()=>void;
  onDraft:()=>void;
  transferPendingId?:number;
};
const canPick=(c:ConstructionRadarContractor)=>Boolean(c.email&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c.email))
  && !["unsubscribed","blocked","complained"].includes(c.consentStatus||"unknown");

export default function ContractorProspects(props:Props) {
  const [q,setQ]=useState("");
  const [jurisdiction,setJurisdiction]=useState("all");
  const [contact,setContact]=useState<ContactFilter>("all");
  const [exporting,setExporting]=useState(false);
  const rows=useMemo(()=>props.contractors.filter(c=>{
    if(c.activeWorks<1)return false;
    if(jurisdiction!=="all"&&!c.jurisdictionIds?.includes(jurisdiction))return false;
    if(contact==="email"&&!c.email || contact==="phone"&&!c.phone || contact==="both"&&!(c.email&&c.phone)
      || contact==="missing"&&(c.email||c.phone))return false;
    return !q.trim() || [c.name,c.license,c.city,c.email,c.phone,...c.jurisdictions||[]]
      .join(" ").toLowerCase().includes(q.trim().toLowerCase());
  }),[props.contractors,q,jurisdiction,contact]);
  const selectable=rows.filter(canPick);
  const clearSelection=()=>props.onPicked(new Set());
  const download=async(selected=false)=>{
    setExporting(true);
    try {
      const csv=await exportRadarContractors({jurisdiction,contact,q,...(selected?{ids:[...props.picked].join(",")}:{})},{responseType:"text"});
      const url=URL.createObjectURL(new Blob([csv],{type:"text/csv;charset=utf-8"}));
      const a=document.createElement("a");a.href=url;a.download=selected?"contratistas-seleccionados.csv":"contratistas-iron-transformation.csv";
      document.body.appendChild(a);a.click();a.remove();URL.revokeObjectURL(url);
    } catch(err) {
      toast({variant:"destructive",title:"No se pudo descargar la lista",description:err instanceof Error?err.message:"Inténtalo nuevamente."});
    } finally {setExporting(false);}
  };
  return <div className="space-y-3" data-testid="contractor-prospect-list">
    <Card>
      <CardHeader className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <CardTitle className="text-base">Lista de contratistas para campañas</CardTitle>
            <CardDescription>Empresas de obras compatibles de los últimos 90 días. Contactos publicados, no destinatarios autorizados automáticamente.</CardDescription>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" disabled={exporting||rows.length===0} onClick={()=>void download()} data-testid="button-export-contractors"><Download />Descargar CSV ({rows.length})</Button>
            <Button disabled={props.picked.size===0} onClick={props.onCampaign} data-testid="button-open-campaign"><Mail />Crear borrador ({props.picked.size})</Button>
          </div>
        </div>
        <div className="grid gap-3 md:grid-cols-3">
          <div className="space-y-1"><Label htmlFor="prospect-search">Buscar empresa o contacto</Label>
            <Input id="prospect-search" value={q} maxLength={200} onChange={e=>{setQ(e.target.value);clearSelection();}} placeholder="Empresa, licencia, ciudad, correo o teléfono" data-testid="input-prospect-search" />
          </div>
          <div className="space-y-1"><Label htmlFor="prospect-jurisdiction">Fuente del permiso</Label>
            <Select value={jurisdiction} onValueChange={v=>{setJurisdiction(v);clearSelection();}}>
              <SelectTrigger id="prospect-jurisdiction" data-testid="select-prospect-jurisdiction"><SelectValue /></SelectTrigger>
              <SelectContent><SelectItem value="all">Todas las jurisdicciones</SelectItem>
                {props.jurisdictions.map(j=><SelectItem key={j.id} value={j.id}>{j.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1"><Label htmlFor="prospect-contact">Contacto disponible</Label>
            <Select value={contact} onValueChange={v=>{setContact(v as ContactFilter);clearSelection();}}>
              <SelectTrigger id="prospect-contact" data-testid="select-prospect-contact"><SelectValue /></SelectTrigger>
              <SelectContent><SelectItem value="all">Todos los contactos</SelectItem><SelectItem value="email">Con correo</SelectItem>
                <SelectItem value="phone">Con teléfono</SelectItem><SelectItem value="both">Con correo y teléfono</SelectItem>
                <SelectItem value="missing">Sin correo ni teléfono</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          <span data-testid="text-prospect-count">{rows.length} empresas · {rows.filter(c=>c.email).length} con correo · {rows.filter(c=>c.phone).length} con teléfono</span>
          <Button size="sm" variant="outline" disabled={!selectable.length} onClick={()=>props.onPicked(new Set(selectable.map(c=>c.id)))} data-testid="button-select-prospects">Seleccionar visibles con correo</Button>
          <Button size="sm" variant="ghost" disabled={!props.picked.size} onClick={clearSelection}>Limpiar selección</Button>
          <Button size="sm" variant="outline" disabled={exporting||!props.picked.size} onClick={()=>void download(true)} data-testid="button-export-picked-prospects">CSV de seleccionadas</Button>
        </div>
      </CardHeader>
      <CardContent className="p-0">
        {!rows.length?<p className="p-6 text-sm text-muted-foreground" data-testid="empty-contractors">No hay empresas que coincidan. La extracción continúa cuando quedan obras pendientes; cambia los filtros para ver otros contactos.</p>:
          <div className="overflow-x-auto"><Table>
            <TableHeader><TableRow><TableHead className="w-10" /><TableHead>Empresa y zona</TableHead><TableHead>Licencia y evidencia</TableHead>
              <TableHead>Contacto público</TableHead><TableHead>Obras</TableHead><TableHead>Estado</TableHead><TableHead>Acciones</TableHead></TableRow></TableHeader>
            <TableBody>{rows.map(c=><TableRow key={c.id} data-testid={`row-contractor-${c.id}`}>
              <TableCell><Checkbox checked={props.picked.has(c.id)} disabled={!canPick(c)} aria-label={`Seleccionar ${c.name}`}
                onCheckedChange={v=>{const next=new Set(props.picked);if(v===true)next.add(c.id);else next.delete(c.id);props.onPicked(next);}}
                data-testid={`checkbox-contractor-${c.id}`} /></TableCell>
              <TableCell><p className="font-medium">{c.name}</p><p className="text-xs text-muted-foreground">{c.city}</p>
                <p className="text-xs text-muted-foreground">{c.jurisdictions?.join(" · ")}</p>
              </TableCell>
              <TableCell className="text-xs"><p className="font-mono">{c.license||"Licencia pendiente"}</p>
                <a href={c.sourceUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-primary underline">Permiso oficial <ExternalLink className="h-3 w-3" /></a>
                {c.contactSourceUrl&&<a href={c.contactSourceUrl} target="_blank" rel="noopener noreferrer" className="block text-primary underline">Fuente del contacto</a>}
              </TableCell>
              <TableCell className="text-xs">
                {c.email?<><p>{c.email}</p><Badge variant="outline">Publicado · {c.emailVerified?"verificado":"entregabilidad no verificada"}</Badge></>:<p className="text-muted-foreground">Correo no encontrado</p>}
                {c.phone?<a href={`tel:${c.phone.replace(/[^\d+]/g,"")}`} className="block text-primary underline">{c.phone}</a>:<p className="text-muted-foreground">Teléfono no encontrado</p>}
                {c.website&&<a href={c.website.startsWith("https://")?c.website:`https://${c.website.replace(/^https?:\/\//,"")}`} target="_blank" rel="noopener noreferrer" className="block text-primary underline">Sitio empresarial</a>}
                {c.contactCheckedAt&&<p className="text-muted-foreground">Consultado: {new Date(c.contactCheckedAt).toLocaleDateString("es-US")}</p>}
                {c.automationDetail&&<p className="mt-1 max-w-xs text-muted-foreground">{c.automationDetail}</p>}
              </TableCell>
              <TableCell className="text-xs"><p>{c.activeWorks} compatibles</p><p className="text-muted-foreground">{Math.round(c.averageScore)} pts</p>
                {c.latestPermitAt&&<p>{new Date(c.latestPermitAt).toLocaleDateString("es-US")}</p>}
              </TableCell>
              <TableCell className="text-xs"><Badge variant="outline">{c.consentStatus==="unsubscribed"?"Baja registrada":c.consentStatus==="subscribed"?"Consentimiento registrado":"Revisar consentimiento"}</Badge>
                {c.crmLeadId&&<p className="text-muted-foreground">En CRM #{c.crmLeadId}</p>}
                {c.draftCampaignId&&<Button size="sm" variant="link" onClick={props.onDraft}>Ver borrador</Button>}
              </TableCell>
              <TableCell><div className="flex flex-wrap gap-1">
                <Button size="sm" variant="ghost" onClick={()=>props.onEdit(c)} data-testid={`button-edit-contractor-${c.id}`}><Pencil />Editar</Button>
                <Button size="sm" variant="outline" disabled={!canPick(c)||Boolean(c.crmLeadId)||props.transferPendingId===c.id}
                  onClick={()=>props.onTransfer(c)} data-testid={`button-transfer-contractor-${c.id}`}><Send />{props.transferPendingId===c.id?"Guardando…":"Al CRM"}</Button>
              </div></TableCell>
            </TableRow>)}</TableBody>
          </Table></div>}
      </CardContent>
    </Card>
    <p className="text-xs text-muted-foreground">La lista no contiene propietarios ni solicitantes particulares. Un correo publicado no demuestra consentimiento ni entregabilidad. Crear un borrador no envía mensajes; las bajas y los bloqueos del correo integrado se conservan.</p>
  </div>;
}
