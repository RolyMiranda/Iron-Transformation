import { useState } from "react";
import { Link } from "wouter";
import { useListQuotes } from "@workspace/api-client-react";
import { Button } from "@workspace/iron-transformation-design-system/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@workspace/iron-transformation-design-system/components/ui/select";
import { useAdminInbox, useRecordDrawer, formatShortDate } from "@/lib/adminOperations";
import ScheduleVisitDialog from "@/components/admin/operations/ScheduleVisitDialog";
import DrawerState from "@/components/admin/operations/DrawerState";
const dayKey = (date:Date) => new Intl.DateTimeFormat("en-CA",{timeZone:"America/New_York",year:"numeric",month:"2-digit",day:"2-digit"}).format(date);
export default function OperationsVisits() {
  const inbox = useAdminInbox();
  const quotes = useListQuotes();
  const drawer = useRecordDrawer();
  const [offset,setOffset] = useState(0);
  const [quoteId,setQuoteId] = useState("");
  const [schedule,setSchedule] = useState(false);
  const monday = new Date(); monday.setHours(12,0,0,0); monday.setDate(monday.getDate() - ((monday.getDay()+6)%7) + offset*7);
  const days = Array.from({length:7},(_,index) => {const d = new Date(monday); d.setDate(d.getDate()+index);return d;});
  const visits = (inbox.data?.appointments ?? []).filter(a => a.status === "booked" && a.appointmentStart);
  return <div className="space-y-5"><header className="flex flex-wrap justify-between gap-3"><div><h1 className="text-3xl font-semibold">Visitas</h1><p className="mt-2 text-sm text-muted-foreground">Semana de siete días · hora de Florida</p></div><div className="flex gap-2"><Button variant="outline" onClick={() => setOffset(o => o-1)} aria-label="Semana anterior">←</Button><Button variant="outline" onClick={() => setOffset(0)}>Esta semana</Button><Button variant="outline" onClick={() => setOffset(o => o+1)} aria-label="Semana siguiente">→</Button></div></header>
    <div className="flex flex-wrap items-center gap-3 border border-border bg-card p-4"><div className="w-full max-w-sm"><Select value={quoteId} onValueChange={setQuoteId}><SelectTrigger aria-label="Cotización para nueva visita"><SelectValue placeholder="Selecciona una cotización"/></SelectTrigger><SelectContent>{(quotes.data ?? []).filter(q => q.status !== "rejected").map(q => <SelectItem key={q.id} value={String(q.id)}>#{q.id} · {q.customerName}</SelectItem>)}</SelectContent></Select></div><Button disabled={!quoteId} onClick={() => setSchedule(true)}>Agendar visita</Button></div>
    {inbox.isLoading ? <DrawerState kind="loading"/> : inbox.isError ? <DrawerState kind="error" onRetry={() => void inbox.refetch()}/> : <div className="grid gap-3 md:grid-cols-2 2xl:grid-cols-7" data-testid="week-visits">{days.map(day => {const key = dayKey(day);const appointments = visits.filter(a => dayKey(new Date(a.appointmentStart!)) === key).sort((a,b) => a.appointmentStart!.localeCompare(b.appointmentStart!));return <section key={key} className={`min-h-40 min-w-0 border bg-card ${key === dayKey(new Date()) ? "border-primary" : "border-border"}`}><h2 className="border-b border-border bg-secondary p-3 text-sm font-semibold">{day.toLocaleDateString("es-US",{weekday:"short",month:"short",day:"numeric"})}</h2><div className="space-y-2 p-2">{appointments.length ? appointments.map(a => <button key={a.id} className="ops-hover w-full border border-border p-3 text-left hover:border-primary" onClick={() => drawer.open("appointment",a.id)}><span className="block text-xs font-semibold text-primary">{new Date(a.appointmentStart!).toLocaleTimeString("es-US",{timeZone:"America/New_York",hour:"numeric",minute:"2-digit"})}</span><strong className="mt-1 block break-words text-sm">{a.quote.customerName}</strong><span className="text-xs text-muted-foreground">{a.quote.projectType}</span></button>) : <p className="p-2 text-xs text-muted-foreground">Sin visitas confirmadas.</p>}</div></section>;})}</div>}
    <Link className="text-xs text-muted-foreground underline" href="/admin/appointments?view=classic">Configuración y herramientas avanzadas de agenda</Link>
    <ScheduleVisitDialog open={schedule} onOpenChange={setSchedule} quoteId={Number(quoteId)} customerName={quotes.data?.find(q => q.id === Number(quoteId))?.customerName || ""}/>
  </div>;
}
