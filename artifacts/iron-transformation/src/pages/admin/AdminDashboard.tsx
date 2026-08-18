import { useGetAdminStats, useGetProjectPipeline, useListProducts, useListPortfolio, useGetAnalyticsSummary } from "@workspace/api-client-react";
import { DollarSign, FileText, ClipboardList, Hammer, CheckCircle2, TrendingUp, Users, ArrowRight, Package, ImageIcon, Search, Layers } from "lucide-react";
import { Link } from "wouter";

export default function AdminDashboard() {
  const { data: stats, isLoading: statsLoading } = useGetAdminStats();
  const { data: pipeline, isLoading: pipelineLoading } = useGetProjectPipeline();
  const { data: products } = useListProducts({ includeInactive: true });
  const { data: portfolioProjects } = useListPortfolio();
  const { data: analytics } = useGetAnalyticsSummary();

  const statCards = [
    { label: "Ingresos totales", value: stats?.totalRevenue ? `$${stats.totalRevenue.toLocaleString()}` : "$0", icon: DollarSign, trend: "+12%" },
    { label: "Cotizaciones pendientes", value: stats?.pendingQuotes || 0, icon: FileText, href: "/admin/quotes" },
    { label: "Proyectos activos", value: stats?.activeProjects || 0, icon: Hammer, href: "/admin/orders" },
    { label: "Clientes totales", value: stats?.totalCustomers || 0, icon: Users, href: "/admin/customers" },
  ];

  const catalogCards = [
    {
       label: "Productos",
      value: products?.length ?? "—",
       subLabel: `${products?.filter(p => p.isActive).length ?? 0} activos`,
      icon: Package,
      href: "/admin/products",
    },
    {
       label: "Proyectos de portafolio",
      value: portfolioProjects?.length ?? "—",
       subLabel: `${portfolioProjects?.filter(p => p.isAwarded).length ?? 0} destacados`,
      icon: ImageIcon,
      href: "/admin/portfolio",
    },
  ];

  const studioTools = [
    {
       label: "Diapositivas principal",
       description: "Edita los titulares e imágenes rotativas de la página de inicio.",
      href: "/admin/hero",
      icon: Layers,
    },
    {
       label: "Configuración SEO",
       description: "Ajusta el favicon, los datos del sitio y la visibilidad de la tienda en inicio.",
      href: "/admin/seo",
      icon: Search,
    },
  ];

  return (
    <div className="space-y-10">
      <div className="flex items-center justify-between">
        <div>
           <h1 className="text-3xl font-display font-bold uppercase tracking-tight">Resumen del estudio</h1>
           <p className="text-muted-foreground">Bienvenido de nuevo. Esto es lo que está pasando en la herrería.</p>
        </div>
        <Link href="/admin/quotes" className="bg-primary hover:bg-primary/90 text-primary-foreground px-6 py-3 rounded-none uppercase tracking-widest text-xs font-bold transition-colors">
           Ver cotizaciones nuevas
        </Link>
      </div>

      {/* Frequently missed configuration areas */}
      <div>
         <h2 className="text-xl font-display font-bold uppercase tracking-tight mb-4">Configuración del sitio</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {studioTools.map((tool) => (
            <Link
              key={tool.href}
              href={tool.href}
              className="bg-card border border-border p-6 flex items-center gap-5 group hover:border-primary/50 transition-colors"
            >
              <div className="w-12 h-12 bg-primary/10 flex items-center justify-center text-primary shrink-0">
                <tool.icon className="w-6 h-6" />
              </div>
              <div className="flex-1">
                <div className="font-bold uppercase tracking-widest text-sm">{tool.label}</div>
                <p className="text-sm text-muted-foreground mt-1">{tool.description}</p>
              </div>
              <ArrowRight className="w-5 h-5 text-muted-foreground group-hover:text-primary group-hover:translate-x-1 transition-all" />
            </Link>
          ))}
        </div>
      </div>

      {/* Business Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {statsLoading ? (
          Array.from({ length: 4 }).map((_, i) => <div key={i} className="h-32 bg-card border border-border animate-pulse"></div>)
        ) : (
          statCards.map((stat, i) => (
            <div key={i} className="bg-card border border-border p-6 flex flex-col justify-between group relative overflow-hidden">
              <div className="flex justify-between items-start mb-4">
                <div className="w-10 h-10 bg-secondary flex items-center justify-center text-primary">
                  <stat.icon className="w-5 h-5" />
                </div>
                {stat.trend && <span className="text-xs font-bold text-green-500 bg-green-500/10 px-2 py-1 flex items-center gap-1"><TrendingUp className="w-3 h-3"/> {stat.trend}</span>}
              </div>
              <div>
                <div className="text-3xl font-display font-bold">{stat.value}</div>
                <div className="text-xs uppercase tracking-widest text-muted-foreground mt-1">{stat.label}</div>
              </div>
              {stat.href && (
                <Link href={stat.href} className="absolute inset-0 z-10">
                   <span className="sr-only">Ver {stat.label}</span>
                </Link>
              )}
              {stat.href && (
                <div className="absolute right-6 bottom-6 opacity-0 group-hover:opacity-100 transition-opacity text-primary">
                  <ArrowRight className="w-5 h-5" />
                </div>
              )}
            </div>
          ))
        )}
      </div>

      {/* Catalog Quick Stats */}
      <div>
          <h2 className="text-xl font-display font-bold uppercase tracking-tight mb-4">Analítica de conversiones · Últimos 30 días</h2>
         <div className="grid grid-cols-2 md:grid-cols-6 gap-4">
          {[
            ["Cotizaciones enviadas", analytics?.quote_submitted ?? 0],
            ["Inicios de cotización", analytics?.quote_started ?? 0],
            ["Clics en teléfono", analytics?.phone_click ?? 0],
            ["Clics en SMS", analytics?.sms_click ?? 0],
            ["Clics en WhatsApp", analytics?.whatsapp_click ?? 0],
            ["Vistas del portafolio", analytics?.portfolio_view ?? 0],
          ].map(([label, value]) => (
            <div key={String(label)} className="bg-card border border-border p-5">
              <div className="text-3xl font-display font-bold text-primary">{String(value)}</div>
              <div className="text-[10px] uppercase tracking-widest text-muted-foreground mt-2">{String(label)}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Catalog Quick Stats */}
      <div>
         <h2 className="text-xl font-display font-bold uppercase tracking-tight mb-4">Catálogo</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {catalogCards.map((card, i) => (
            <div key={i} className="bg-card border border-border p-6 flex items-center gap-6 group relative overflow-hidden">
              <div className="w-14 h-14 bg-secondary flex items-center justify-center text-primary shrink-0">
                <card.icon className="w-6 h-6" />
              </div>
              <div className="flex-1">
                <div className="text-4xl font-display font-bold">{card.value}</div>
                <div className="text-xs uppercase tracking-widest text-muted-foreground mt-1">{card.label}</div>
                <div className="text-xs text-muted-foreground/60 mt-0.5">{card.subLabel}</div>
              </div>
              <Link href={card.href} className="absolute inset-0 z-10">
               <span className="sr-only">Administrar {card.label}</span>
              </Link>
              <div className="absolute right-6 opacity-0 group-hover:opacity-100 transition-opacity text-primary">
                <ArrowRight className="w-5 h-5" />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Pipeline */}
      <div>
          <h2 className="text-xl font-display font-bold uppercase tracking-tight mb-6">Flujo de producción</h2>
        <div className="bg-card border border-border p-6">
          {pipelineLoading ? (
             <div className="h-64 flex items-center justify-center text-muted-foreground">Cargando flujo de producción...</div>
          ) : pipeline?.length === 0 ? (
             <div className="h-64 flex items-center justify-center text-muted-foreground">No hay datos activos del flujo de producción.</div>
          ) : (
            <div className="space-y-6">
              {pipeline?.map((stage) => {
                let Icon = ClipboardList;
                let colorClass = "text-blue-500 bg-blue-500/10";

                if (stage.status.includes("quoted")) { Icon = FileText; colorClass = "text-yellow-500 bg-yellow-500/10"; }
                if (stage.status.includes("deposit")) { Icon = DollarSign; colorClass = "text-green-500 bg-green-500/10"; }
                if (stage.status.includes("fabrication")) { Icon = Hammer; colorClass = "text-primary bg-primary/10"; }
                if (stage.status.includes("installed")) { Icon = CheckCircle2; colorClass = "text-gray-400 bg-gray-500/10"; }

                return (
                  <div key={stage.status} className="flex items-center gap-6">
                    <div className={`w-12 h-12 flex items-center justify-center shrink-0 ${colorClass}`}>
                      <Icon className="w-5 h-5" />
                    </div>
                    <div className="flex-1">
                      <div className="flex justify-between items-center mb-2">
                        <span className="font-bold uppercase tracking-widest text-sm">{stage.status.replace('-', ' ')}</span>
                         <span className="text-muted-foreground font-mono">{stage.count} proyectos</span>
                      </div>
                      <div className="w-full h-2 bg-secondary overflow-hidden">
                        <div className={`h-full ${colorClass.split(' ')[0].replace('text', 'bg')}`} style={{ width: `${Math.min(100, (stage.count / 10) * 100)}%` }}></div>
                      </div>
                    </div>
                    <div className="w-32 text-right">
                      <span className="font-bold block">${stage.totalValue.toLocaleString()}</span>
                       <span className="text-xs text-muted-foreground uppercase tracking-widest">Valor</span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
