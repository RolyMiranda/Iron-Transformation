import { useEffect, useMemo, useState } from "react";
import { Link } from "wouter";
import {
  ArrowRight,
  Bell,
  CheckCircle2,
  CircleAlert,
  ClipboardList,
  Clock3,
  Hammer,
  Package,
  Settings2,
  TrendingUp,
  Users,
} from "lucide-react";
import {
  useGetAdminStats,
  useGetAnalyticsSummary,
  useGetProjectPipeline,
  useListPortfolio,
  useListProducts,
  useListQuotes,
} from "@workspace/api-client-react";
import { useAdminAccess } from "../../context/AdminAccessContext";
import LauraVoiceCallsPanel from "./LauraVoiceCallsPanel";

type QuoteFunnel = {
  sessions: {
    started: number;
    submitted: number;
    conversionRatePercent: number | null;
  };
};

const BASE = import.meta.env.BASE_URL?.replace(/\/$/, "") || "";

async function fetchQuoteFunnel(): Promise<QuoteFunnel> {
  const response = await fetch(`${BASE}/api/analytics/quote-funnel`, {
    credentials: "include",
    cache: "no-store",
  });
  if (!response.ok) throw new Error("No se pudo cargar la cohorte de cotizaciones.");
  return (await response.json()) as QuoteFunnel;
}

const pipelineLabels: Record<string, string> = {
  inquiry: "Consulta",
  quoted: "Cotizada",
  deposit: "Anticipo recibido",
  fabrication: "En fabricación",
  installed: "Instalada",
};

function stageLabel(status: string) {
  return pipelineLabels[status] ?? status.replace(/[-_]/g, " ");
}

function ageHours(createdAt: string) {
  const time = new Date(createdAt).getTime();
  return Number.isFinite(time) ? Math.max(0, Math.floor((Date.now() - time) / 3600000)) : 0;
}

function ageLabel(createdAt: string) {
  const hours = ageHours(createdAt);
  if (hours < 1) return "Hace menos de 1 h";
  if (hours < 24) return `Hace ${hours} h`;
  const days = Math.floor(hours / 24);
  return `Hace ${days} día${days === 1 ? "" : "s"}`;
}

function sourceLabel(source?: string | null) {
  if (source === "sofia-chat") return "Laura IA";
  if (source === "home-studio") return "Home";
  return source?.replace(/[-_]/g, " ") ?? "";
}

function Skeleton({ className }: { className: string }) {
  return <div className={`animate-pulse bg-secondary ${className}`} aria-hidden="true" />;
}

function SectionHeading({ eyebrow, title, href, action }: { eyebrow: string; title: string; href?: string; action?: string }) {
  return (
    <div className="mb-4 flex items-end justify-between gap-4">
      <div>
        <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-primary">{eyebrow}</p>
        <h2 className="mt-1 text-xl font-medium tracking-tight md:text-2xl">{title}</h2>
      </div>
      {href && <Link href={href} className="hidden items-center gap-1 text-[10px] font-bold uppercase tracking-[0.14em] text-muted-foreground hover:text-primary sm:flex">{action ?? "Ver todo"} <ArrowRight className="h-3.5 w-3.5" /></Link>}
    </div>
  );
}

export default function AdminDashboard() {
  const { isFullAdmin } = useAdminAccess();
  const { data: stats, isLoading: statsLoading, isError: statsError } = useGetAdminStats();
  const { data: quotes, isLoading: quotesLoading, isError: quotesError } = useListQuotes();
  const { data: pipeline, isLoading: pipelineLoading, isError: pipelineError } = useGetProjectPipeline();
  const { data: analytics, isLoading: analyticsLoading } = useGetAnalyticsSummary();
  const [quoteFunnel, setQuoteFunnel] = useState<QuoteFunnel | null>(null);
  const [quoteFunnelLoading, setQuoteFunnelLoading] = useState(true);
  const { data: products, isLoading: productsLoading } = useListProducts({ includeInactive: true });
  const { data: portfolio, isLoading: portfolioLoading } = useListPortfolio();

  useEffect(() => {
    let active = true;
    void fetchQuoteFunnel()
      .then((funnel) => {
        if (active) setQuoteFunnel(funnel);
      })
      .catch(() => {
        if (active) setQuoteFunnel(null);
      })
      .finally(() => {
        if (active) setQuoteFunnelLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const pendingQuotes = useMemo(
    () => (quotes ?? [])
      .filter((quote) => quote.status === "pending" || quote.status === "chat-lead")
      .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()),
    [quotes],
  );
  const priorityQuote = pendingQuotes[0];
  const visibleQuotes = pendingQuotes.slice(0, 4);
  const quoteCount = pendingQuotes.length;
  const quoteSubmissions = Number(analytics?.quote_submitted ?? 0);
  const conversion = quoteFunnel?.sessions.conversionRatePercent === null || quoteFunnel?.sessions.conversionRatePercent === undefined
    ? "—"
    : `${quoteFunnel.sessions.conversionRatePercent}%`;

  const metrics = [
    { label: "Por responder", value: statsLoading ? null : String(stats?.pendingQuotes ?? quoteCount), note: quoteCount ? `${quoteCount} en la cola comercial` : "Sin pendientes", icon: Clock3, href: "/admin/quotes", tone: "border-t-terracotta" },
    { label: "En producción", value: statsLoading ? null : String(stats?.activeProjects ?? 0), note: "Proyectos activos", icon: Hammer, href: "/admin/orders", tone: "border-t-gold" },
    { label: "Contactos", value: statsLoading ? null : String(stats?.totalCustomers ?? 0), note: "Clientes registrados", icon: Users, href: "/admin/customers", tone: "border-t-olive" },
    { label: "Conversión de sesión", value: quoteFunnelLoading ? null : conversion, note: "Sesiones consentidas · inicio → envío", icon: TrendingUp, href: "/admin/analytics", tone: "border-t-charcoal" },
  ];

  return (
    <div className="admin-dashboard space-y-8">
      <header className="flex flex-col justify-between gap-5 border-b border-border pb-7 md:flex-row md:items-end">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-primary">Centro de operaciones</p>
          <h1 className="mt-2 max-w-2xl text-4xl font-medium leading-[.98] tracking-[-.07em] md:text-6xl">Panel de operaciones</h1>
          <p className="mt-3 max-w-xl text-sm leading-6 text-muted-foreground">Resumen de prioridades, actividad y desempeño operativo.</p>
        </div>
        <div className="text-left text-[10px] uppercase leading-5 tracking-[.12em] text-muted-foreground md:text-right">
          <strong className="block text-foreground">Iron Transformation</strong>
          Clearwater · Florida<br />Operaciones privadas
        </div>
      </header>

      <section className="grid border border-[hsl(12_44%_55%/.35)] bg-[hsl(20_68%_93%/.9)] lg:grid-cols-[1fr_340px]" data-testid="card-next-action">
        <div className="flex gap-4 p-5 md:p-6">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center bg-[hsl(12_44%_55%)] text-white"><CircleAlert className="h-5 w-5" /></div>
          <div className="min-w-0">
            <p className="text-[10px] font-bold uppercase tracking-[.18em] text-[hsl(12_44%_40%)]">Prioridad operativa</p>
            {quotesLoading ? <Skeleton className="mt-2 h-7 w-64" /> : priorityQuote ? (
              <>
                <h2 className="mt-2 text-xl font-medium leading-tight tracking-tight">{priorityQuote.customerName} · seguimiento pendiente</h2>
                <p className="mt-2 text-sm leading-5 text-muted-foreground">{priorityQuote.projectType}{priorityQuote.city ? ` · ${priorityQuote.city}` : ""} · {ageLabel(priorityQuote.createdAt)}</p>
              </>
            ) : <><h2 className="mt-2 text-xl font-medium">Sin acciones pendientes</h2><p className="mt-2 text-sm text-muted-foreground">No hay cotizaciones o leads esperando revisión.</p></>}
          </div>
        </div>
        <div className="flex items-center justify-between gap-4 border-t border-[hsl(12_44%_55%/.22)] bg-white/25 p-5 lg:border-l lg:border-t-0">
          <div><strong className="block text-sm">{priorityQuote?.status === "chat-lead" ? "Lead de Laura" : priorityQuote ? "Cotización nueva" : "Bandeja despejada"}</strong><span className="text-[10px] text-muted-foreground">{priorityQuote ? sourceLabel(priorityQuote.pageSource) : "Revisa las operaciones"}</span></div>
          <Link href={priorityQuote ? "/admin/quotes" : "/admin/orders"} className="inline-flex min-h-9 items-center gap-2 bg-foreground px-3 text-[10px] font-bold uppercase tracking-wider text-background" data-testid="link-dashboard-next-action">Abrir <ArrowRight className="h-3.5 w-3.5" /></Link>
        </div>
      </section>

      <section className="grid grid-cols-2 gap-2 md:grid-cols-4" aria-label="Resumen de operaciones">
        {metrics.map((metric) => {
          const Icon = metric.icon;
          return <Link key={metric.label} href={metric.href} className={`border border-border border-t-2 ${metric.tone} bg-card/60 p-4 transition-colors hover:border-primary md:p-5`}>
            <div className="flex items-center justify-between text-[9px] font-bold uppercase tracking-[.12em] text-muted-foreground"><span>{metric.label}</span><Icon className="h-4 w-4" /></div>
            {metric.value === null ? <Skeleton className="mt-4 h-8 w-16" /> : <strong className="mt-4 block text-3xl font-medium tracking-tight">{metric.value}</strong>}
            <span className="mt-1 block text-[10px] text-muted-foreground">{metric.note}</span>
          </Link>;
        })}
      </section>

      {isFullAdmin && <LauraVoiceCallsPanel />}

      <section className="grid gap-7 xl:grid-cols-[1.45fr_.75fr]">
        <div>
          <SectionHeading eyebrow="Trabajo que requiere movimiento" title="Cola comercial" href="/admin/quotes" action="Ver cotizaciones" />
          <div className="overflow-hidden border border-border bg-card/50">
            {quotesLoading ? <div className="space-y-3 p-4" data-testid="state-dashboard-quotes-loading">{[1, 2, 3].map((item) => <Skeleton key={item} className="h-16 w-full" />)}</div>
              : quotesError ? <div className="flex items-center gap-3 p-6 text-sm text-destructive" data-testid="state-dashboard-quotes-error"><CircleAlert className="h-4 w-4" /> No se pudo cargar la cola de seguimiento.</div>
              : !visibleQuotes.length ? <div className="p-10 text-center" data-testid="state-dashboard-quotes-empty"><CheckCircle2 className="mx-auto h-8 w-8 text-emerald-600/70" /><p className="mt-3 text-sm font-semibold">Todo al día.</p><p className="mt-1 text-xs text-muted-foreground">No hay oportunidades esperando revisión.</p></div>
              : <div className="divide-y divide-border">{visibleQuotes.map((quote) => <Link key={quote.id} href="/admin/quotes" className="group flex items-center gap-3 p-4 hover:bg-secondary/50 md:gap-4" data-testid={`row-dashboard-follow-up-${quote.id}`}>
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-secondary text-xs font-bold text-primary">{quote.customerName.split(/\s+/).map((part) => part[0]).join("").slice(0, 2)}</span>
                <span className="min-w-0 flex-1"><span className="flex flex-wrap gap-2 text-[9px] font-bold uppercase tracking-wider text-primary"><span>{quote.status === "chat-lead" ? "Lead de Laura" : "Cotización nueva"}</span><span className="text-muted-foreground">{ageLabel(quote.createdAt)}</span></span><strong className="mt-1 block truncate text-sm">{quote.customerName}</strong><span className="mt-1 block truncate text-xs text-muted-foreground">{quote.projectType}{quote.city ? ` · ${quote.city}` : ""}</span></span>
                <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground group-hover:text-primary" />
              </Link>)}</div>}
          </div>
        </div>
        <aside>
          <SectionHeading eyebrow="Señales recientes" title="Actividad" />
          <div className="border-t border-border">
            <div className="border-b border-border py-4"><div className="flex gap-3"><Bell className="mt-0.5 h-4 w-4 text-[hsl(12_44%_55%)]" /><div><strong className="block text-sm">Nuevas oportunidades</strong><p className="mt-1 text-xs leading-5 text-muted-foreground">{quoteCount ? `${quoteCount} contactos esperan una respuesta.` : "No hay contactos pendientes."}</p></div></div></div>
            <div className="border-b border-border py-4"><div className="flex gap-3"><TrendingUp className="mt-0.5 h-4 w-4 text-primary" /><div><strong className="block text-sm">Señal del escaparate</strong><p className="mt-1 text-xs leading-5 text-muted-foreground">{analyticsLoading ? "Calculando actividad…" : `${quoteSubmissions} cotizaciones enviadas en el periodo.`}</p></div></div></div>
            <div className="py-4"><div className="flex gap-3"><Settings2 className="mt-0.5 h-4 w-4 text-muted-foreground" /><div><strong className="block text-sm">Accesos rápidos</strong><p className="mt-1 text-xs leading-5 text-muted-foreground"><Link href="/admin/orders" className="text-primary hover:underline">Órdenes</Link>{" · "}<Link href="/admin/customers" className="text-primary hover:underline">Clientes</Link>{" · "}<Link href="/admin/sistema" className="text-primary hover:underline">Ajustes</Link></p></div></div></div>
          </div>
        </aside>
      </section>

      <section>
        <SectionHeading eyebrow="Taller · producción" title="Proyectos en movimiento" href="/admin/orders" action="Abrir órdenes" />
        <div className="border border-border bg-card/50 p-5 md:p-6">
          {pipelineLoading ? <div className="space-y-5" data-testid="state-pipeline-loading">{[1, 2, 3].map((item) => <Skeleton key={item} className="h-10 w-full" />)}</div>
            : pipelineError ? <div className="flex items-center gap-3 py-6 text-sm text-destructive" data-testid="state-pipeline-error"><CircleAlert className="h-4 w-4" /> No se pudo cargar el flujo de producción.</div>
            : !pipeline?.length ? <div className="py-7 text-center" data-testid="state-pipeline-empty"><Hammer className="mx-auto h-7 w-7 text-muted-foreground/50" /><p className="mt-2 text-sm font-semibold">Todavía no hay proyectos activos.</p></div>
            : <div className="grid gap-5 md:grid-cols-2">{pipeline.map((stage) => { const max = Math.max(...pipeline.map((item) => item.count), 1); const width = Math.max(8, stage.count / max * 100); return <div key={stage.status} data-testid={`row-pipeline-${stage.status}`}><div className="mb-2 flex justify-between gap-3 text-xs font-bold uppercase tracking-wider"><span>{stageLabel(stage.status)}</span><span className="font-mono text-muted-foreground">{stage.count}</span></div><div className="h-1.5 bg-secondary"><div className="h-full bg-primary" style={{ width: `${width}%` }} /></div></div>; })}</div>}
        </div>
      </section>

      <section className="grid gap-3 sm:grid-cols-3">
        <Link href="/admin/orders" className="flex items-center gap-3 border border-border bg-card/50 p-4 hover:border-primary"><Hammer className="h-4 w-4 text-primary" /><span className="text-xs font-bold uppercase tracking-wider">Órdenes</span><ArrowRight className="ml-auto h-4 w-4 text-muted-foreground" /></Link>
        <Link href="/admin/products" className="flex items-center gap-3 border border-border bg-card/50 p-4 hover:border-primary"><Package className="h-4 w-4 text-primary" /><span className="text-xs font-bold uppercase tracking-wider">{productsLoading ? "Catálogo…" : `${products?.length ?? 0} productos`}</span><ArrowRight className="ml-auto h-4 w-4 text-muted-foreground" /></Link>
        <Link href="/admin/portfolio" className="flex items-center gap-3 border border-border bg-card/50 p-4 hover:border-primary"><CheckCircle2 className="h-4 w-4 text-primary" /><span className="text-xs font-bold uppercase tracking-wider">{portfolioLoading ? "Portafolio…" : `${portfolio?.length ?? 0} proyectos`}</span><ArrowRight className="ml-auto h-4 w-4 text-muted-foreground" /></Link>
      </section>
      {statsError && <p className="text-xs text-destructive" data-testid="state-dashboard-stats-error">No se pudo cargar el resumen del negocio.</p>}
    </div>
  );
}