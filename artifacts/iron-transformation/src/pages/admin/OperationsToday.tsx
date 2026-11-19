import { useState } from "react";
import { Link } from "wouter";
import { Check, Clock, Phone, Plus } from "lucide-react";
import { useListQuotes } from "@workspace/api-client-react";
import { Button } from "@workspace/iron-transformation-design-system/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogDescription } from "@workspace/iron-transformation-design-system/components/ui/dialog";
import { useAdminInbox, useInboxAction, useRecordDrawer, itemHasKind, tomorrowMorningIso, formatShortDate, OPEN_NEW_QUOTE_EVENT, openNewQuoteFromDraft, type QuoteDraftRecord } from "@/lib/adminOperations";
import { useFreshKeys } from "@/lib/adminFeedback";
import DrawerState from "@/components/admin/operations/DrawerState";

const TABS = ["Todo", "Leads", "Llamadas", "Visitas", "Pospuestos", "Hechos"] as const;
export default function OperationsToday() {
  const inbox = useAdminInbox();
  const quotes = useListQuotes();
  const action = useInboxAction();
  const drawer = useRecordDrawer();
  const [tab, setTab] = useState<string>("Todo");
  const [overdueOnly, setOverdueOnly] = useState(false);
  const [draft, setDraft] = useState<QuoteDraftRecord | null>(null);
  const [completing,setCompleting] = useState<string|null>(null);
  const complete = (key:string) => {
    if(completing || action.isPending)return;
    setCompleting(key);
    window.setTimeout(() => {action.mutate({key,action:"done"});setCompleting(null);},200);
  };
  const items = inbox.data?.items ?? [];
  const fresh = useFreshKeys(inbox.data?.items.map(i => i.key));
  const openItems = items.filter(i => i.actionState === "open");
  const overdue = openItems.filter(i => i.overdue);
  const filtered = items.filter(i => {
    if (i.actionState !== (tab === "Hechos" ? "done" : tab === "Pospuestos" ? "snoozed" : "open")) return false;
    if (overdueOnly && !i.overdue) return false;
    return tab === "Leads" ? itemHasKind(i, "quote") : tab === "Llamadas" ? itemHasKind(i, "call") : tab === "Visitas" ? itemHasKind(i, "appointment") : true;
  });
  const visits = (inbox.data?.appointments ?? []).filter(a => a.status === "booked" && a.appointmentStart && new Date(a.appointmentStart).getTime() > Date.now()).sort((a,b) => (a.appointmentStart ?? "").localeCompare(b.appointmentStart ?? "")).slice(0, 4);
  const allQuotes = quotes.data ?? [];
  const stats = [
    { label: "Leads por atender", count: openItems.filter(i => itemHasKind(i, "quote")).length, tab: "Leads" },
    { label: "Llamadas pendientes", count: openItems.filter(i => itemHasKind(i, "call")).length, tab: "Llamadas" },
    { label: "Visitas confirmadas", count: openItems.filter(i => itemHasKind(i, "appointment")).length, tab: "Visitas" },
    { label: "Vencidos", count: overdue.length, tab: "Todo" },
  ];
  return <div className="space-y-6" data-testid="operations-today">
    <header className="flex flex-wrap items-end justify-between gap-3"><div><p className="text-xs font-semibold uppercase tracking-widest text-primary">Centro de operaciones</p><h1 className="mt-1 text-3xl font-semibold">Hoy</h1><p className="mt-2 text-sm text-muted-foreground">Una bandeja por contacto. Todas sus fuentes, sin duplicar el trabajo.</p></div><span className="text-sm text-muted-foreground">{new Date().toLocaleDateString("es-US", {dateStyle: "full"})}</span></header>
    {inbox.isLoading ? <DrawerState kind="loading"/> : inbox.isError ? <DrawerState kind="error" onRetry={() => void inbox.refetch()}/> : <>
      {overdue.length > 0 && <button className="w-full border-l-4 border-primary bg-secondary p-4 text-left text-sm" onClick={() => {setTab("Todo");setOverdueOnly(true);}}>Hay <strong>{overdue.length}</strong> contactos con seguimiento vencido. Revisar pendientes →</button>}
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">{stats.map((s, index) => <button key={s.label} onClick={() => {setTab(s.tab);setOverdueOnly(index === 3);}} className={`ops-hover border p-4 text-left ${tab === s.tab && overdueOnly === (index === 3) ? "border-primary bg-secondary" : "border-border bg-card"}`} data-testid={`inbox-kpi-${index}`}><span className="text-xs text-muted-foreground">{s.label}</span><strong key={s.count} className="ops-counter mt-2 block font-mono text-3xl">{s.count}</strong></button>)}</div>
      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,2fr)_minmax(260px,1fr)]">
        <section className="min-w-0 border border-border bg-card">
          <div className="flex flex-wrap items-center gap-1 border-b border-border p-3" role="tablist" aria-label="Filtrar bandeja">{TABS.map(t => <Button key={t} role="tab" aria-selected={tab === t} variant={tab === t ? "default" : "ghost"} size="sm" onClick={() => {setTab(t);setOverdueOnly(false);}}>{t}</Button>)}</div>
          {overdueOnly && <Button size="sm" variant="ghost" onClick={() => setOverdueOnly(false)}>Solo vencidos · Quitar filtro ×</Button>}
          {filtered.length === 0 ? <div className="space-y-3 p-8 text-center"><p className="font-semibold">No hay pendientes en esta vista</p><p className="text-sm text-muted-foreground">Los contactos nuevos aparecerán aquí automáticamente.</p><Button variant="outline" onClick={() => window.dispatchEvent(new Event(OPEN_NEW_QUOTE_EVENT))}><Plus className="h-4 w-4"/>Nueva cotización</Button></div> :
          <div className="divide-y divide-border">{filtered.map(item => <article key={item.key} style={{maxHeight:completing===item.key?0:320,opacity:completing===item.key?0:1,...(completing===item.key?{paddingBlock:0}:{})}} className={`ops-inbox-row flex flex-wrap items-center gap-3 overflow-hidden p-4 ${fresh.has(item.key) ? "ops-fresh" : ""}`} data-testid={`inbox-row-${item.key}`}>
            <button className="min-w-0 flex-1 text-left" onClick={() => drawer.open(item.kind, item.entityId)} data-testid={`inbox-open-${item.key}`}><span className="flex flex-wrap gap-2 text-xs text-muted-foreground"><span className={item.overdue ? "font-semibold text-destructive" : ""}>{item.overdue ? "Vencido" : item.kind === "appointment" ? "Visita" : "Seguimiento"}</span><span>{item.source}</span></span><strong className="mt-1 block text-sm">{item.customerName}</strong><span className="mt-1 block text-sm text-muted-foreground">{item.title}</span><span className="mt-1 block text-xs text-muted-foreground">{item.phone || item.email || "Sin contacto"} · {formatShortDate(item.dueAt || item.date)}</span>{item.relatedKeys.length > 1 && <span className="mt-1 block text-xs text-primary">{item.relatedKeys.length} registros relacionados</span>}</button>
            <div className="flex gap-1">{item.phone && <Button asChild size="icon" variant="outline" aria-label="Llamar"><a href={`tel:${item.phone}`}><Phone className="h-4 w-4"/></a></Button>}{item.actionState !== "done" && <Button size="icon" variant="outline" aria-label="Marcar hecho" disabled={action.isPending || !!completing} onClick={() => complete(item.key)} data-testid={`inbox-done-${item.key}`}><Check className="h-4 w-4"/></Button>}{item.actionState === "open" && <Button size="icon" variant="outline" aria-label="Posponer hasta mañana" disabled={action.isPending} onClick={() => action.mutate({key:item.key,action:"snooze",snoozedUntil:tomorrowMorningIso()})}><Clock className="h-4 w-4"/></Button>}{item.actionState !== "open" && <Button size="sm" variant="outline" onClick={() => action.mutate({key:item.key,action:"reopen"})}>Reabrir</Button>}</div>
          </article>)}</div>}
        </section>
        <aside className="space-y-5">
          <section className="border border-border bg-card p-4"><h2 className="font-semibold">Próximas visitas</h2>{visits.length ? visits.map(a => <button key={a.id} className="mt-3 block w-full border-t border-border pt-3 text-left text-sm" onClick={() => drawer.open("appointment",a.id)}><strong>{a.quote.customerName}</strong><span className="mt-1 block text-xs text-muted-foreground">{formatShortDate(a.appointmentStart)}</span></button>) : <p className="mt-3 text-sm text-muted-foreground">No hay visitas confirmadas próximas.</p>}<Link href="/admin/appointments" className="mt-4 block text-sm text-primary">Abrir semana →</Link></section>
          <section className="border border-border bg-card p-4"><h2 className="font-semibold">Embudo comercial</h2><dl className="mt-3 space-y-2 text-sm">{[["Solicitudes",allQuotes.length],["En revisión",allQuotes.filter(q => q.status === "reviewed").length],["Aceptadas",allQuotes.filter(q => q.status === "accepted").length]].map(([label,count]) => <div key={label} className="flex justify-between"><dt>{label}</dt><dd className="font-mono">{count}</dd></div>)}</dl><Link className="mt-4 block text-sm text-primary" href="/admin/analytics">Ver métricas →</Link></section>
          <section className="border border-border bg-card p-4"><h2 className="font-semibold">Borradores con contacto</h2><p className="mt-1 text-xs text-muted-foreground">Solicitudes que todavía no se han enviado.</p>{inbox.data?.drafts.length ? inbox.data.drafts.map(d => <button key={d.id} className="mt-3 block w-full border-t border-border pt-3 text-left text-sm" onClick={() => setDraft(d)}><strong>{String(d.formData.customerName || "Nombre pendiente")}</strong><span className="block text-xs text-muted-foreground">{String(d.formData.customerPhone || d.formData.customerEmail || "")} · {d.projectId}</span></button>) : <p className="mt-3 text-sm text-muted-foreground">No hay borradores contactables.</p>}</section>
          <section className="border border-border bg-card p-4"><h2 className="font-semibold">Taller</h2><p className="mt-3 text-sm">{inbox.data?.workshop.filter(w => w.status !== "complete").length ?? 0} trabajos activos</p><Link href="/admin/workshop" className="mt-3 block text-sm text-primary">Abrir producción →</Link></section>
        </aside>
      </div>
    </>}
    <Dialog open={!!draft} onOpenChange={(open) => { if (!open) setDraft(null); }}>
      <DialogContent className="ops-dialog max-h-[85dvh] overflow-auto">
        <DialogHeader>
          <DialogTitle>Borrador de cotización</DialogTitle>
          <DialogDescription>No enviado · {formatShortDate(draft?.updatedAt)}</DialogDescription>
        </DialogHeader>
        {draft && <>
          <DialogFooter>
            <Button type="button" data-testid="button-create-quote-from-today-draft" onClick={() => {
              setDraft(null);
              openNewQuoteFromDraft(draft);
            }}>
              Crear cotización desde este borrador
            </Button>
          </DialogFooter>
          <div className="space-y-3 text-sm">
            {draft.formData.customerPhone && <a className="block text-primary" href={`tel:${draft.formData.customerPhone}`}>{String(draft.formData.customerPhone)}</a>}
            {draft.formData.customerEmail && <a className="block text-primary" href={`mailto:${draft.formData.customerEmail}`}>{String(draft.formData.customerEmail)}</a>}
            <dl className="space-y-3">
              {Object.entries(draft.formData).filter(([, value]) => value !== "" && value !== false).map(([key, value]) => (
                <div key={key}><dt className="text-xs text-muted-foreground">{key}</dt><dd className="break-words">{String(value)}</dd></div>
              ))}
            </dl>
          </div>
        </>}
      </DialogContent>
    </Dialog>
  </div>;
}
