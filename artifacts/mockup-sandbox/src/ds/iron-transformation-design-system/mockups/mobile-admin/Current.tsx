import { Badge } from '@workspace/iron-transformation-design-system/components/ui/badge';
import { Button } from '@workspace/iron-transformation-design-system/components/ui/button';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@workspace/iron-transformation-design-system/components/ui/sheet';
import { useState } from 'react';
import { Bell, CalendarDays, ClipboardList, FolderKanban, LayoutDashboard, MoreHorizontal, Package, PhoneCall, Users, X } from 'lucide-react';

const metrics = [
  {
    label: 'Cotizaciones por revisar',
    value: '8',
    note: 'Leads nuevos y solicitudes pendientes',
    icon: ClipboardList,
    href: '/admin/quotes',
    attention: true,
  },
  {
    label: 'Expedientes activos',
    value: '12',
    note: 'Proyectos abiertos en seguimiento',
    icon: FolderKanban,
    href: '/admin/projects',
    attention: false,
  },
  {
    label: 'Órdenes por atender',
    value: '4',
    note: 'Tienda y proyectos',
    icon: Package,
    href: '/admin/orders',
    attention: true,
  },
  {
    label: 'Visitas confirmadas',
    value: '3',
    note: 'Próximas citas en la agenda',
    icon: CalendarDays,
    href: '/admin/appointments',
    attention: false,
  },
  {
    label: 'Clientes',
    value: '126',
    note: 'Registros de clientes',
    icon: Users,
    href: '/admin/customers',
    attention: false,
  },
];

const mobileRoutes = [
  { label: 'Inicio', href: '/admin', icon: LayoutDashboard, active: true },
  { label: 'Cotiz.', href: '/admin/quotes', icon: ClipboardList },
  { label: 'Visitas de sitio', href: '/admin/appointments', icon: CalendarDays },
  { label: 'Llamadas', href: '/admin/laura-calls', icon: PhoneCall },
  { label: 'Órdenes', href: '/admin/orders', icon: Package },
];

export function Current() {
  const [moreOpen, setMoreOpen] = useState(false);
  return (
    <div className="min-h-dvh bg-background text-foreground">
      <header className="flex items-center justify-between border-b border-sidebar-border bg-sidebar px-4 py-3 text-sidebar-foreground">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-sidebar-primary">Iron Transformation</p>
          <p className="mt-1 text-xs text-sidebar-foreground/70">Taller · Florida</p>
        </div>
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-sidebar-foreground/70">
            <span className="h-2 w-2 bg-sidebar-primary" aria-hidden="true" />
            En línea
          </span>
          <Bell className="h-4 w-4 text-sidebar-primary" aria-label="Avisos" />
        </div>
      </header>

      <main className="space-y-5 px-4 py-5 pb-24">
        <section aria-labelledby="current-title">
          <p className="text-xs font-bold uppercase tracking-widest text-primary">Centro de operaciones · Clearwater</p>
          <h1 id="current-title" className="mt-1 text-2xl font-semibold leading-tight tracking-tight">Panel de operaciones</h1>
          <p className="mt-2 text-sm leading-5 text-muted-foreground">
            El siguiente trabajo, desde la primera consulta hasta el taller y la entrega.
          </p>
        </section>

        <section aria-labelledby="current-summary">
          <div className="mb-3 flex items-end justify-between gap-2">
            <div>
              <p className="text-xs font-bold uppercase tracking-widest text-primary">Visión general</p>
              <h2 id="current-summary" className="mt-1 text-lg font-semibold tracking-tight">Resumen de operaciones</h2>
            </div>
            <span className="text-xs text-muted-foreground">Muestra estática</span>
          </div>
          <div className="grid grid-cols-2 gap-2">
            {metrics.map((metric) => {
              const Icon = metric.icon;
              return (
                <a
                  key={metric.label}
                  href={metric.href}
                  className="flex min-h-24 flex-col justify-between gap-3 border border-border border-t-2 border-t-primary bg-card p-3 transition-colors hover:border-primary"
                >
                  <span className="flex items-start justify-between gap-2">
                    <span className="text-xs font-bold uppercase leading-4 tracking-wider text-muted-foreground">{metric.label}</span>
                    <Icon className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                  </span>
                  <span className="flex items-end justify-between gap-2">
                    <span className="text-xs leading-4 text-muted-foreground">{metric.note}</span>
                    <Badge variant={metric.attention ? 'default' : 'secondary'} className="shrink-0 font-mono text-sm tabular-nums">
                      {metric.value}
                    </Badge>
                  </span>
                </a>
              );
            })}
          </div>
        </section>
      </main>

      <nav
        className="fixed inset-x-0 bottom-0 z-10 border-t border-sidebar-border bg-sidebar text-sidebar-foreground"
        aria-label="Navegación principal móvil"
      >
        <div className="mx-auto grid h-16 max-w-lg grid-cols-6">
          {mobileRoutes.map((route) => {
            const Icon = route.icon;
            return (
              <a
                key={route.href}
                href={route.href}
                aria-current={route.active ? 'page' : undefined}
                className={`flex min-w-0 flex-col items-center justify-center gap-1 px-1 text-xs font-bold uppercase tracking-wide ${route.active ? 'text-sidebar-primary' : 'text-sidebar-foreground/70'}`}
              >
                <span className={`flex h-7 w-9 items-center justify-center ${route.active ? 'bg-sidebar-accent' : ''}`}>
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </span>
                <span className="max-w-full truncate">{route.label}</span>
              </a>
            );
          })}
          <div className="text-sidebar-foreground/70">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setMoreOpen(true)}
              className="h-16 min-w-0 flex-col gap-1 px-1"
              aria-label="Abrir más secciones"
            >
              <span className="flex h-7 w-9 items-center justify-center">
                <MoreHorizontal className="h-5 w-5" aria-hidden="true" />
              </span>
              <span className="text-xs font-bold uppercase tracking-wide">Más</span>
            </Button>
          </div>
        </div>
      </nav>
      <Sheet open={moreOpen} onOpenChange={setMoreOpen}>
        <SheetContent side="left" className="flex h-full flex-col gap-0 overflow-y-auto p-0">
          <SheetHeader className="border-b border-border px-5 py-4 pr-12 text-left">
            <p className="text-xs font-bold uppercase tracking-widest text-primary">Panel privado</p>
            <SheetTitle className="mt-1 text-sm">Navegación</SheetTitle>
            <SheetDescription className="sr-only">Otras áreas administrativas disponibles.</SheetDescription>
          </SheetHeader>
          <nav className="space-y-1 p-3" aria-label="Otras áreas administrativas">
            {[
              ['Proyectos', '/admin/projects'],
              ['Clientes', '/admin/customers'],
              ['Analítica', '/admin/analytics'],
              ['Laura IA', '/admin/laura'],
              ['Contenido', '/admin/contenido'],
              ['Sistema', '/admin/sistema'],
            ].map(([label, href]) => (
              <a key={href} href={href} className="block px-3 py-3 text-sm font-medium text-foreground hover:bg-secondary">
                {label}
              </a>
            ))}
          </nav>
          <Button type="button" variant="ghost" size="sm" onClick={() => setMoreOpen(false)} className="m-3 w-fit">
            <X className="h-4 w-4" aria-hidden="true" />
            Cerrar
          </Button>
        </SheetContent>
      </Sheet>
    </div>
  );
}
