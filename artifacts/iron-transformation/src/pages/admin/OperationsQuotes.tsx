import { useMemo, useState } from "react";
import { Link, useSearch } from "wouter";
import { useGetQuoteAppointmentConfig, useListQuotes, type Quote } from "@workspace/api-client-react";
import { Button } from "@workspace/iron-transformation-design-system/components/ui/button";
import { Input } from "@workspace/iron-transformation-design-system/components/ui/input";
import QuoteCommercialStageControl from "@/components/admin/QuoteCommercialStageControl";
import RejectQuoteDialog from "@/components/admin/operations/RejectQuoteDialog";
import DrawerState from "@/components/admin/operations/DrawerState";
import { useRecordDrawer, downloadCsv, OPEN_NEW_QUOTE_EVENT, formatShortDate } from "@/lib/adminOperations";
import { useQuotePatch } from "@/lib/useQuotePatch";
import { getQuoteCommercialStage, quoteCommercialStageLabels, QUOTE_COMMERCIAL_STAGES } from "@/lib/quoteFollowUp";
export default function OperationsQuotes() {
  const list = useListQuotes();
  const config = useGetQuoteAppointmentConfig();
  const drawer = useRecordDrawer();
  const update = useQuotePatch();
  const search = useSearch();
  const params = new URLSearchParams(search);
  const [filter,setFilter] = useState(() => params.get("stage") || "");
  const [term,setTerm] = useState(() => params.get("q") || "");
  const [from,setFrom] = useState(() => params.get("from") || "");
  const [to,setTo] = useState(() => params.get("to") || "");
  const [reject,setReject] = useState<Quote|null>(null);
  const setUrl = (key:string,value:string) => { const p = new URLSearchParams(window.location.search); value ? p.set(key,value) : p.delete(key); window.history.replaceState(null,"",`${window.location.pathname}${p.size ? "?"+p : ""}`); };
  const rows = useMemo(() => (list.data ?? []).filter(q => (!filter || getQuoteCommercialStage(q.status,q.followUpStatus) === filter) && (!from || q.createdAt.slice(0,10) >= from) && (!to || q.createdAt.slice(0,10) <= to) && `${q.id} ${q.customerName} ${q.customerPhone || ""} ${q.customerEmail || ""} ${q.projectType}`.toLowerCase().includes(term.toLowerCase())),[list.data,filter,from,to,term]);
  return <div className="space-y-5" data-testid="operations-quotes">
    <header className="flex flex-wrap justify-between gap-3">
      <div><h1 className="text-3xl font-semibold">Cotizaciones</h1><p className="mt-2 text-sm text-muted-foreground">Contacto, etapa y próxima acción en una sola tabla.</p></div>
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" asChild><Link href="/admin/quote-drafts" data-testid="link-saved-quote-drafts">Borradores guardados</Link></Button>
        <Button variant="outline" disabled={!rows.length} onClick={() => downloadCsv("cotizaciones.csv", rows.map(q => ({ID:q.id,Nombre:q.customerName,Telefono:q.customerPhone,Correo:q.customerEmail,Proyecto:q.projectType,Etapa:quoteCommercialStageLabels[getQuoteCommercialStage(q.status,q.followUpStatus)],Fecha:q.createdAt})))}>Exportar CSV</Button>
        <Button onClick={() => window.dispatchEvent(new Event(OPEN_NEW_QUOTE_EVENT))}>Nueva cotización</Button>
      </div>
    </header>
    <section className="border border-border bg-card"><div className="grid gap-3 border-b border-border p-4 sm:grid-cols-2 xl:grid-cols-4"><Input aria-label="Buscar cotización" placeholder="Nombre, teléfono, correo o número" value={term} onChange={e => {setTerm(e.target.value);setUrl("q",e.target.value);}}/><select aria-label="Filtrar por etapa" className="h-10 border border-input bg-background px-3 text-sm" value={filter} onChange={e => {setFilter(e.target.value);setUrl("stage",e.target.value);}}><option value="">Todas las etapas</option>{QUOTE_COMMERCIAL_STAGES.map(s => <option key={s} value={s}>{quoteCommercialStageLabels[s]}</option>)}</select><label className="text-xs text-muted-foreground">Desde<Input type="date" value={from} onChange={e => {setFrom(e.target.value);setUrl("from",e.target.value);}}/></label><label className="text-xs text-muted-foreground">Hasta<Input type="date" value={to} onChange={e => {setTo(e.target.value);setUrl("to",e.target.value);}}/></label></div>
    {list.isLoading ? <DrawerState kind="loading"/> : list.isError ? <DrawerState kind="error" onRetry={() => void list.refetch()}/> : !rows.length ? <div className="space-y-3 p-8 text-center"><p>No hay cotizaciones para estos filtros.</p><Button variant="outline" onClick={() => {setFilter("");setTerm("");setFrom("");setTo("");["stage","q","from","to"].forEach(k => setUrl(k,""));}}>Limpiar filtros</Button></div> : <div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead className="border-b border-border bg-secondary text-xs text-muted-foreground"><tr>{["Cliente y contacto","Proyecto","Fecha","Etapa","Detalle"].map(h => <th key={h} className="p-4 font-semibold">{h}</th>)}</tr></thead><tbody className="divide-y divide-border">{rows.map(q => <tr key={q.id} className="ops-hover hover:bg-secondary/50" data-testid={`quote-row-${q.id}`}><td className="p-4"><button onClick={() => drawer.open("quote",q.id)} className="font-semibold text-primary">{q.customerName}</button><span className="mt-1 block whitespace-nowrap text-xs text-muted-foreground">{q.customerPhone || q.customerEmail || "Sin contacto"} · #{q.id}</span></td><td className="p-4">{q.projectType}</td><td className="whitespace-nowrap p-4 text-xs text-muted-foreground">{formatShortDate(q.createdAt)}</td><td className="min-w-52 p-4">{q.workflowStage != null ? <Button variant="outline" size="sm" asChild data-testid={`link-quote-workflow-${q.id}`}><Link href={`/admin/quotes?quoteId=${q.id}`}>Abrir paso {q.workflowStage}</Link></Button> : <QuoteCommercialStageControl quote={q} timezone={config.data?.timezone || "America/New_York"} onDecisionChange={(quote,status) => status === "rejected" ? setReject(quote) : update.mutate({id:quote.id,data:{status},previous:{status:quote.status}})}/>}</td><td className="p-4"><Button variant="outline" size="sm" onClick={() => drawer.open("quote",q.id)}>Abrir</Button></td></tr>)}</tbody></table></div>}</section>
    <Link className="block text-sm font-semibold text-primary underline underline-offset-4" href="/admin/quote-drafts" data-testid="link-advanced-quote-drafts">Abrir borradores guardados →</Link>
    <RejectQuoteDialog quote={reject} onOpenChange={open => {if(!open)setReject(null);}}/>
  </div>;
}
