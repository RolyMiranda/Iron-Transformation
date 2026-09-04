import { useMemo } from "react";
import { Link } from "wouter";
import {
  ArrowRight,
  BarChart3,
  CheckCircle2,
  CircleAlert,
  ClipboardList,
  Clock3,
  FileText,
  Hammer,
  ImageIcon,
  Layers,
  Map,
  Package,
  Search,
  ShoppingCart,
  Star,
  TrendingUp,
  Users,
} from "lucide-react";
import {
  useGetAdminStats,
  useGetAnalyticsSummary,
  useGetProjectPipeline,
  useListQuotes,
  useListPortfolio,
  useListProducts,
} from "@workspace/api-client-react";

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

function quoteAgeHours(createdAt: string) {
  const timestamp = new Date(createdAt).getTime();
  if (!Number.isFinite(timestamp)) return 0;
  return Math.max(0, Math.floor((Date.now() - timestamp) / (1000 * 60 * 60)));
}

function formatQuoteAge(createdAt: string) {
  const hours = quoteAgeHours(createdAt);
  if (hours < 1) return "Hace menos de 1 h";
  if (hours < 24) return `Hace ${hours} h`;
  const days = Math.floor(hours / 24);
  return `Hace ${days} día${days === 1 ? "" : "s"}`;
}

function quoteSourceLabel(source?: string | null) {
  if (source === "sofia-chat") return "Laura IA";
  if (source === "home-studio") return "Home";
  if (source === "mobile-fixed-bar") return "Barra móvil";
  return source ? source.replace(/[-_]/g, " ") : "";
}

function Skeleton({ className }: { className: string }) {
  return <div className={`animate-pulse bg-secondary ${className}`} aria-hidden="true" />;
}

function SectionHeading({ eyebrow, title, href, action }: { eyebrow: string; title: string; href?: string; action?: string }) {
  return (
    <div className="mb-4 flex items-end justify-between gap-4">
      <div>
        <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-primary">{eyebrow}</p>
        <h2 className="mt-1 text-xl font-display font-bold uppercase tracking-tight md:text-2xl">{title}</h2>
      </div>
      {href && (
        <Link href={href} className="hidden items-center gap-1 text-[10px] font-bold uppercase tracking-[0.16em] text-muted-foreground transition-colors hover:text-primary sm:flex" data-testid={`link-section-${href.split("/").pop()}`}>
          {action ?? "Ver todo"} <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      )}
    </div>
  );
}

export default function AdminDashboard() {
  const { data: stats, isLoading: statsLoading, isError: statsError } = useGetAdminStats();
  const { data: pipeline, isLoading: pipelineLoading, isError: pipelineError } = useGetProjectPipeline();
  const { data: products, isLoading: productsLoading } = useListProducts({ includeInactive: true });
  const { data: portfolioProjects, isLoading: portfolioLoading } = useListPortfolio();
  const { data: analytics, isLoading: analyticsLoading } = useGetAnalyticsSummary();
  const { data: quotes, isLoading: quotesLoading, isError: quotesError } = useListQuotes();

  const priorityQuotes = useMemo(
    () =>
      (quotes ?? [])
        .filter((quote) => quote.status === "pending" || quote.status === "chat-lead")
        .sort((a, b) => {
          if (a.status === "chat-lead" && b.status !== "chat-lead") return -1;
          if (b.status === "chat-lead" && a.status !== "chat-lead") return 1;
          return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
        })
        .slice(0, 5),
    [quotes],
  );

  const unreviewedQuoteCount = (quotes ?? []).filter((quote) => quote.status === "pending" || quote.status === "chat-lead").length;
  const quoteStarts = Number(analytics?.quote_started ?? 0);
  const quoteSubmissions = Number(analytics?.quote_submitted ?? 0);
  const quoteConversion = quoteStarts > 0 ? `${Math.round((quoteSubmissions / quoteStarts) * 100)}%` : "—";
  const oldestPendingQuote = (quotes ?? [])
    .filter((quote) => quote.status === "pending" || quote.status === "chat-lead")
    .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime())[0];
  const oldestQuote = oldestPendingQuote
    ? formatQuoteAge(oldestPendingQuote.createdAt)
    : "Sin pendientes";

  const nextAction = useMemo(() => {
    if (stats?.pendingQuotes && stats.pendingQuotes > 0) {
      return {
        eyebrow: "Atención inmediata",
        title: `${stats.pendingQuotes} cotización${stats.pendingQuotes === 1 ? "" : "es"} esperan respuesta`,
        body: "Una respuesta rápida mantiene vivo el impulso del primer contacto.",
        href: "/admin/quotes",
        action: "Revisar cotizaciones",
        icon: ClipboardList,
      };
    }
    if (stats?.activeProjects && stats.activeProjects > 0) {
      return {
        eyebrow: "En marcha",
        title: `${stats.activeProjects} proyecto${stats.activeProjects === 1 ? "" : "s"} activo${stats.activeProjects === 1 ? "" : "s"}`,
        body: "Comprueba el siguiente hito de producción y mantén cada entrega en contexto.",
        href: "/admin/orders",
        action: "Ver órdenes activas",
        icon: Hammer,
      };
    }
    return {
      eyebrow: "Siguiente movimiento",
      title: "Revisa tu cartera de clientes",
      body: "Consulta los últimos contactos y prepara el próximo seguimiento del estudio.",
      href: "/admin/customers",
      action: "Abrir clientes",
      icon: Users,
    };
  }, [stats?.activeProjects, stats?.pendingQuotes]);

  const statCards = [
    { label: "Cotizaciones pendientes", value: statsLoading ? null : String(stats?.pendingQuotes ?? 0), icon: FileText, href: "/admin/quotes", accent: "text-amber-700" },
    { label: "Leads de Laura", value: statsLoading ? null : String(stats?.chatLeads ?? 0), icon: ClipboardList, href: "/admin/laura", accent: "text-blue-700" },
    { label: "Proyectos activos", value: statsLoading ? null : String(stats?.activeProjects ?? 0), icon: Hammer, href: "/admin/orders", accent: "text-sky-700" },
    { label: "Instalaciones completadas", value: statsLoading ? null : String(stats?.completedProjects ?? 0), icon: CheckCircle2, href: "/admin/completed-projects", accent: "text-violet-700" },
    { label: "Clientes totales", value: statsLoading ? null : String(stats?.totalCustomers ?? 0), icon: Users, href: "/admin/customers", accent: "text-emerald-700" },
  ];

  const analyticsItems = [
    ["Cotizaciones enviadas", analytics?.quote_submitted ?? 0],
    ["Inicios de cotización", analytics?.quote_started ?? 0],
    ["Clics en teléfono", analytics?.phone_click ?? 0],
    ["Clics en SMS", analytics?.sms_click ?? 0],
    ["Clics en WhatsApp", analytics?.whatsapp_click ?? 0],
    ["Vistas del portafolio", analytics?.portfolio_view ?? 0],
  ];

  const quickLinks = [
    { label: "Cotizaciones", description: "Responde y convierte nuevas oportunidades.", href: "/admin/quotes", icon: ClipboardList },
    { label: "Órdenes", description: "Sigue cada fabricación hasta la instalación.", href: "/admin/orders", icon: ShoppingCart },
    { label: "Productos", description: "Mantén la oferta lista para vender.", href: "/admin/products", icon: Package },
    { label: "Portafolio", description: "Elige el trabajo que representa al estudio.", href: "/admin/portfolio", icon: ImageIcon },
    { label: "Mapa de trabajos", description: "Ubica el alcance real de Iron Transformation.", href: "/admin/completed-projects", icon: Map },
    { label: "Reseñas", description: "Convierte una buena entrega en confianza.", href: "/admin/reviews", icon: Star },
  ];

  return (
    <>
    <div className="space-y-10">
      <section className="relative overflow-hidden border border-border bg-card p-6 md:p-8">
        <div className="pointer-events-none absolute right-0 top-0 h-full w-1/3 bg-[linear-gradient(120deg,transparent,hsl(var(--primary)/0.09))]" />
        <div className="relative flex flex-col justify-between gap-7 lg:flex-row lg:items-end">
          <div className="max-w-2xl">
            <p className="text-[10px] font-bold uppercase tracking-[0.24em] text-primary">Operaciones del estudio</p>
            <h1 className="mt-3 text-3xl font-display font-bold uppercase leading-[0.95] tracking-tight md:text-5xl">Resumen del<br className="hidden md:block" /> estudio.</h1>
            <p className="mt-4 max-w-xl text-sm leading-6 text-muted-foreground">Una vista rápida para pasar de la primera consulta a una entrega impecable, sin perder el hilo.</p>
          </div>
          <Link href="/admin/quotes" className="inline-flex w-fit items-center gap-3 bg-primary px-5 py-3 text-xs font-bold uppercase tracking-[0.16em] text-primary-foreground transition-transform hover:-translate-y-0.5" data-testid="link-dashboard-new-opportunity">
            Ver oportunidades <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </section>

      <section className="grid gap-4 lg:grid-cols-[1.45fr_1fr]">
        <div className="border border-primary/30 bg-primary/[0.06] p-5 md:p-6" data-testid="card-next-action">
          <div className="flex items-start gap-4">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center bg-primary text-primary-foreground">
              <nextAction.icon className="h-5 w-5" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-primary">{nextAction.eyebrow}</p>
              <h2 className="mt-2 text-xl font-display font-bold leading-tight">{nextAction.title}</h2>
              <p className="mt-2 text-sm leading-5 text-muted-foreground">{nextAction.body}</p>
              <Link href={nextAction.href} className="mt-5 inline-flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.18em] text-primary hover:underline hover:underline-offset-4" data-testid="link-dashboard-next-action">
                {nextAction.action} <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        </div>
        <div className="border border-border bg-card p-5 md:p-6">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center bg-secondary text-primary"><TrendingUp className="h-4 w-4" /></div>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground">Señal del escaparate</p>
              <p className="mt-1 text-sm font-semibold">Mantén tu presencia lista para el próximo contacto.</p>
            </div>
          </div>
          <div className="mt-5 flex flex-wrap gap-2">
            <Link href="/admin/hero" className="border border-border px-3 py-2 text-[10px] font-bold uppercase tracking-widest transition-colors hover:border-primary hover:text-primary" data-testid="link-dashboard-hero">Editar portada</Link>
            <Link href="/admin/seo" className="border border-border px-3 py-2 text-[10px] font-bold uppercase tracking-widest transition-colors hover:border-primary hover:text-primary" data-testid="link-dashboard-seo">Revisar SEO</Link>
          </div>
        </div>
      </section>

      <section>
        <SectionHeading eyebrow="Salud del negocio" title="Lo esencial, de un vistazo" />
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-5 lg:gap-4">
          {statsError ? (
            <div className="col-span-full border border-destructive/30 bg-destructive/5 p-5 text-sm text-destructive" data-testid="state-dashboard-stats-error">No se pudo cargar el resumen del negocio. Actualiza la página para reintentar.</div>
          ) : statCards.map((stat) => {
            const Icon = stat.icon;
            return (
              <Link key={stat.href} href={stat.href} className="group border border-border bg-card p-4 transition-colors hover:border-primary/50 md:p-5" data-testid={`card-dashboard-stat-${stat.label.toLowerCase().replaceAll(" ", "-")}`}>
                <div className={`flex h-9 w-9 items-center justify-center bg-secondary ${stat.accent}`}><Icon className="h-4 w-4" /></div>
                {stat.value === null ? <Skeleton className="mt-5 h-8 w-24" /> : <div className="mt-5 text-2xl font-display font-bold md:text-3xl">{stat.value}</div>}
                <div className="mt-1 text-[10px] font-bold uppercase tracking-[0.14em] text-muted-foreground">{stat.label}</div>
                <ArrowRight className="mt-4 h-4 w-4 text-muted-foreground transition-transform group-hover:translate-x-1 group-hover:text-primary" />
              </Link>
            );
          })}
        </div>
      </section>

      <section>
        <SectionHeading eyebrow="Adquisición · últimos 30 días" title="Qué está moviendo la aguja" href="/admin/analytics" action="Abrir analítica" />
        <div className="grid grid-cols-2 gap-px border border-border bg-border sm:grid-cols-3 lg:grid-cols-6">
          {analyticsItems.map(([label, value]) => (
            <div key={String(label)} className="bg-card p-4 md:p-5" data-testid={`metric-analytics-${String(label).toLowerCase().replaceAll(" ", "-")}`}>
              {analyticsLoading ? <Skeleton className="h-8 w-12" /> : <div className="text-2xl font-display font-bold text-primary">{String(value)}</div>}
              <div className="mt-2 text-[9px] font-bold uppercase leading-4 tracking-[0.12em] text-muted-foreground">{String(label)}</div>
            </div>
          ))}
        </div>
        <div className="mt-3 grid gap-px border border-border bg-border sm:grid-cols-3">
          <div className="bg-card p-4 md:p-5" data-testid="metric-dashboard-quote-conversion">
            <div className="text-2xl font-display font-bold text-primary">{analyticsLoading ? "—" : quoteConversion}</div>
            <div className="mt-2 text-[9px] font-bold uppercase leading-4 tracking-[0.12em] text-muted-foreground">Inicio → envío de cotización</div>
          </div>
          <div className="bg-card p-4 md:p-5" data-testid="metric-dashboard-unreviewed-quotes">
            <div className="text-2xl font-display font-bold text-amber-700">{quotesLoading ? "—" : unreviewedQuoteCount}</div>
            <div className="mt-2 text-[9px] font-bold uppercase leading-4 tracking-[0.12em] text-muted-foreground">Oportunidades sin revisar</div>
          </div>
          <div className="bg-card p-4 md:p-5" data-testid="metric-dashboard-oldest-quote">
            <div className="text-2xl font-display font-bold text-primary">{quotesLoading ? "—" : oldestQuote}</div>
            <div className="mt-2 text-[9px] font-bold uppercase leading-4 tracking-[0.12em] text-muted-foreground">Antigüedad de la más antigua</div>
          </div>
        </div>
      </section>

      <section>
        <SectionHeading eyebrow="Centro de control · hoy" title="Acciones que no deben esperar" href="/admin/quotes" action="Abrir bandeja" />
        <div className="grid gap-4 xl:grid-cols-[1.45fr_0.55fr]">
          <div className="border border-border bg-card">
            {quotesLoading ? (
              <div className="space-y-3 p-4 md:p-5" data-testid="state-dashboard-quotes-loading">
                {[0, 1, 2].map((item) => <Skeleton key={item} className="h-16 w-full" />)}
              </div>
            ) : quotesError ? (
              <div className="flex items-center gap-3 p-6 text-sm text-destructive" data-testid="state-dashboard-quotes-error">
                <CircleAlert className="h-4 w-4" /> No se pudo cargar la cola de seguimiento.
              </div>
            ) : priorityQuotes.length === 0 ? (
              <div className="px-5 py-10 text-center" data-testid="state-dashboard-quotes-empty">
                <CheckCircle2 className="mx-auto h-8 w-8 text-emerald-600/70" />
                <p className="mt-3 text-sm font-semibold">Todo al día.</p>
                <p className="mt-1 text-xs text-muted-foreground">No hay cotizaciones o leads esperando revisión.</p>
              </div>
            ) : (
              <div className="divide-y divide-border">
                {priorityQuotes.map((quote) => {
                  const overdue = quoteAgeHours(quote.createdAt) >= 48;
                  const statusText = quote.status === "chat-lead"
                    ? "Lead de Laura"
                    : overdue
                      ? "Seguimiento vencido"
                      : "Cotización nueva";
                  return (
                    <Link
                      key={quote.id}
                      href="/admin/quotes"
                      className="group flex items-center gap-3 p-4 transition-colors hover:bg-secondary/50 md:gap-4 md:p-5"
                      data-testid={`row-dashboard-follow-up-${quote.id}`}
                    >
                      <div className={`flex h-10 w-10 shrink-0 items-center justify-center ${overdue ? "bg-amber-500/10 text-amber-700" : "bg-secondary text-primary"}`}>
                        {overdue ? <Clock3 className="h-4 w-4" /> : <ClipboardList className="h-4 w-4" />}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                          <p className={`text-[9px] font-bold uppercase tracking-[0.16em] ${overdue ? "text-amber-700" : "text-primary"}`}>{statusText}</p>
                          <span className="text-[9px] uppercase tracking-[0.12em] text-muted-foreground">{formatQuoteAge(quote.createdAt)}</span>
                        </div>
                        <p className="mt-1 truncate text-sm font-semibold">{quote.customerName}</p>
                        <p className="mt-1 truncate text-xs text-muted-foreground">
                          {quote.projectType}{quote.city ? ` · ${quote.city}` : ""}{quote.pageSource ? ` · ${quoteSourceLabel(quote.pageSource)}` : ""}
                        </p>
                      </div>
                      <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-1 group-hover:text-primary" />
                    </Link>
                  );
                })}
              </div>
            )}
          </div>
          <div className="border border-primary/30 bg-primary/[0.06] p-5 md:p-6">
            <div className="flex items-start gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center bg-primary text-primary-foreground"><Clock3 className="h-4 w-4" /></div>
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-primary">Rutina sugerida</p>
                <h3 className="mt-2 text-lg font-display font-bold leading-tight">Responde primero a lo más antiguo.</h3>
              </div>
            </div>
            <p className="mt-4 text-sm leading-6 text-muted-foreground">La cola prioriza los leads de Laura y después las solicitudes que llevan más tiempo esperando. Así el equipo sabe dónde actuar sin revisar toda la bandeja.</p>
            <Link href="/admin/quotes" className="mt-5 inline-flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.16em] text-primary hover:underline hover:underline-offset-4" data-testid="link-dashboard-follow-up-queue">
              Gestionar seguimiento <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </section>

      <section>
        <SectionHeading eyebrow="Producción" title="Dónde está cada proyecto" href="/admin/orders" action="Abrir órdenes" />
        <div className="border border-border bg-card p-5 md:p-7">
          {pipelineLoading ? (
            <div className="space-y-5" data-testid="state-pipeline-loading">{[0, 1, 2, 3].map((item) => <Skeleton key={item} className="h-12 w-full" />)}</div>
          ) : pipelineError ? (
            <div className="flex items-center gap-3 py-8 text-sm text-destructive" data-testid="state-pipeline-error"><BarChart3 className="h-4 w-4" /> No se pudo cargar el flujo de producción.</div>
          ) : !pipeline?.length ? (
            <div className="py-10 text-center" data-testid="state-pipeline-empty"><Hammer className="mx-auto h-8 w-8 text-muted-foreground/40" /><p className="mt-3 text-sm font-semibold">Todavía no hay proyectos activos.</p><p className="mt-1 text-xs text-muted-foreground">Cuando una orden avance, aparecerá aquí.</p></div>
          ) : (
            <div className="space-y-5">
              {pipeline.map((stage) => {
                const Icon = stage.status.includes("quoted") ? FileText : stage.status.includes("fabrication") ? Hammer : stage.status.includes("installed") ? CheckCircle2 : ClipboardList;
                const percentage = Math.min(100, Math.max(8, (stage.count / Math.max(...pipeline.map((item) => item.count), 1)) * 100));
                return (
                  <div key={stage.status} className="grid grid-cols-[auto_1fr_auto] items-center gap-3 md:gap-5" data-testid={`row-pipeline-${stage.status}`}>
                    <div className="flex h-10 w-10 items-center justify-center bg-secondary text-primary"><Icon className="h-4 w-4" /></div>
                    <div className="min-w-0">
                      <div className="mb-2 flex items-center justify-between gap-3">
                        <span className="truncate text-xs font-bold uppercase tracking-[0.12em]">{stageLabel(stage.status)}</span>
                        <span className="shrink-0 font-mono text-xs text-muted-foreground">{stage.count}</span>
                      </div>
                      <div className="h-1.5 w-full bg-secondary"><div className="h-full bg-primary transition-[width] duration-500" style={{ width: `${percentage}%` }} /></div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>

      <section>
        <SectionHeading eyebrow="Acceso rápido" title="Herramientas del día a día" />
        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
          {quickLinks.map((item) => {
            const Icon = item.icon;
            return (
              <Link key={item.href} href={item.href} className="group flex items-start gap-4 border border-border bg-card p-5 transition-colors hover:border-primary/50" data-testid={`link-dashboard-quick-${item.href.split("/").pop()}`}>
                <div className="flex h-9 w-9 shrink-0 items-center justify-center bg-secondary text-primary"><Icon className="h-4 w-4" /></div>
                <div className="min-w-0 flex-1"><p className="text-sm font-bold uppercase tracking-wider">{item.label}</p><p className="mt-1 text-xs leading-5 text-muted-foreground">{item.description}</p></div>
                <ArrowRight className="mt-1 h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-1 group-hover:text-primary" />
              </Link>
            );
          })}
        </div>
      </section>

      <section className="grid gap-4 border-t border-border pt-8 md:grid-cols-2">
        <Link href="/admin/products" className="flex items-center justify-between border border-border bg-card p-5 transition-colors hover:border-primary/50" data-testid="card-dashboard-catalog">
          <div className="flex items-center gap-4"><Package className="h-5 w-5 text-primary" /><div><p className="text-2xl font-display font-bold">{productsLoading ? "—" : products?.length ?? 0}</p><p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Productos en catálogo</p></div></div>
          <span className="text-xs text-muted-foreground">{productsLoading ? "Cargando" : `${products?.filter((product) => product.isActive).length ?? 0} activos`}</span>
        </Link>
        <Link href="/admin/portfolio" className="flex items-center justify-between border border-border bg-card p-5 transition-colors hover:border-primary/50" data-testid="card-dashboard-portfolio">
          <div className="flex items-center gap-4"><ImageIcon className="h-5 w-5 text-primary" /><div><p className="text-2xl font-display font-bold">{portfolioLoading ? "—" : portfolioProjects?.length ?? 0}</p><p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Proyectos publicados</p></div></div>
          <span className="text-xs text-muted-foreground">{portfolioLoading ? "Cargando" : `${portfolioProjects?.filter((project) => project.isAwarded).length ?? 0} destacados`}</span>
        </Link>
      </section>
    </div>
    </>
  );
}