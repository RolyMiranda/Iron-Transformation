import { Link } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { useListQuotes } from "@workspace/api-client-react";
import { useAdminAccess } from "@/context/AdminAccessContext";
import { useAdminInbox, useOperationsPreview, type OperationsPreview } from "@/lib/adminOperations";
import DrawerState from "@/components/admin/operations/DrawerState";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@workspace/iron-transformation-design-system/components/ui/table";
export default function OperationsAnalytics() {
  const quotes = useListQuotes();
  const {isFullAdmin} = useAdminAccess();
  const inbox = useAdminInbox();
  const preview = useOperationsPreview(isFullAdmin);
  const ads = useQuery({
    queryKey:["/api/google-ads/status"],
    enabled:isFullAdmin,
    queryFn:async({signal}) => {
      const base = import.meta.env.BASE_URL.replace(/\/$/,"");
      const response = await fetch(`${base}/api/google-ads/status`,{credentials:"include",signal});
      if(!response.ok) throw new Error("No se pudo comprobar la conexión.");
      return await response.json() as {connected:boolean;configured:boolean};
    },
  });
  const data = quotes.data ?? [];
  const accepted = data.filter(q => q.status === "accepted").length;
  const sources = new Map<string,number>();
  for(const q of data){const attribution = q as typeof q & {gclid?:string;utmSource?:string};const s = /voice|vapi|phone|call/i.test(q.pageSource || "") ? "Llamada · Mía" : /chat|mia|laura/i.test(q.pageSource || "") ? "Chat · Mía" : q.pageSource === "admin-manual" ? "Administración" : attribution.gclid || attribution.utmSource === "google" || /google|ads/i.test(q.pageSource || "") ? "Google / campaña" : "Sitio web";sources.set(s,(sources.get(s)||0)+1);}
  const days = Array.from({length:14},(_,i) => {const d = new Date();d.setDate(d.getDate()-13+i);return d.toISOString().slice(0,10);});
  return <div className="space-y-6"><header><h1 className="text-3xl font-semibold">Analytics y Ads</h1><p className="mt-2 text-sm text-muted-foreground">Datos reales de solicitudes guardadas. No se inventan impresiones, gastos ni conversiones publicitarias.</p></header>{quotes.isLoading ? <DrawerState kind="loading"/> : quotes.isError ? <DrawerState kind="error" onRetry={() => void quotes.refetch()}/> : <><div className="grid gap-3 sm:grid-cols-3">{[["Solicitudes",data.length],["Aceptadas",accepted],["Conversión a aceptación",data.length ? `${(accepted/data.length*100).toFixed(1)}%` : "—"]].map(([label,value]) => <section key={label} className="border border-border bg-card p-5"><h2 className="text-sm text-muted-foreground">{label}</h2><strong className="mt-2 block font-mono text-3xl">{value}</strong></section>)}</div><div className="grid items-start gap-5 lg:grid-cols-2"><section className="border border-border bg-card p-4"><h2 className="mb-3 font-semibold">Origen de las solicitudes</h2>{sources.size ? [...sources].map(([source,count]) => <div key={source} className="flex justify-between border-t border-border py-3 text-sm"><span>{source}</span><strong className="font-mono">{count}</strong></div>) : <p className="text-sm text-muted-foreground">Todavía no hay solicitudes registradas.</p>}<p className="mt-3 text-xs text-muted-foreground">Las aceptaciones no representan ventas cobradas. Cada cotización cuenta una vez.</p></section><section className="border border-border bg-card p-4"><h2 className="mb-3 font-semibold">Solicitudes en los últimos 14 días</h2><Table><TableHeader><TableRow><TableHead>Día</TableHead><TableHead className="text-right">Solicitudes</TableHead></TableRow></TableHeader><TableBody>{days.map(day => <TableRow key={day}><TableCell>{day}</TableCell><TableCell className="text-right font-mono">{data.filter(q => q.createdAt.slice(0,10) === day).length}</TableCell></TableRow>)}</TableBody></Table></section></div></>}
    <section className="space-y-3 border border-border bg-card p-5"><h2 className="font-semibold">Medición publicitaria</h2>{isFullAdmin && <p className="text-sm" role="status">{ads.isLoading ? "Comprobando Google Ads…" : ads.isError ? "No se pudo comprobar Google Ads." : ads.data?.connected ? "Google Ads conectado. Revisa sus resultados en el detalle de Ads." : "Google Ads no está conectado. No hay métricas publicitarias disponibles."}</p>}<p className="text-sm text-muted-foreground">Los parámetros de campaña guardados permiten identificar solicitudes. Las métricas de gasto e impresiones requieren una cuenta de Ads conectada y autorizada; no se muestran como cero cuando faltan.</p>{isFullAdmin && <Link href="/admin/google-ads" className="text-sm text-primary underline">Revisar conexión y datos de Google Ads</Link>}<Link href="/admin/analytics?view=classic" className="block text-sm text-primary underline">Analítica detallada del sitio</Link></section>
    {isFullAdmin && <section className="space-y-3 border border-border bg-card p-5"><h2 className="font-semibold">Separación entre leads y producción · pendiente de aprobación</h2><p className="text-sm text-muted-foreground">La captura pública actual sigue creando su orden interna. Esta vista es solo una previsualización: no borra, archiva ni migra registros existentes.</p>{preview.isLoading ? <p className="text-sm">Preparando vista previa…</p> : preview.isError ? <DrawerState kind="error" onRetry={() => void preview.refetch()}/> : <><p className="text-sm">{inbox.data?.rulesPreview.unacceptedOrders ?? "—"} órdenes y {inbox.data?.rulesPreview.unacceptedDossiers ?? "—"} expedientes están vinculados a cotizaciones no aceptadas.</p><details className="text-sm"><summary className="cursor-pointer text-primary">Ver registros afectados</summary><div className="mt-3 max-h-64 overflow-auto"><ul className="space-y-1">{(preview.data?.orders ?? []).map(o => <li key={`o${o.id}`}>Orden {o.orderNumber} · Cotización {o.quoteId}</li>)}{(preview.data?.dossiers ?? []).map(d => <li key={`d${d.id}`}>Expediente {d.projectNumber} · Cotización {d.quoteId}</li>)}</ul></div></details><p className="text-xs text-muted-foreground">La aplicación de cambios requiere aprobación explícita aparte.</p></>}</section>}
  </div>;
}
