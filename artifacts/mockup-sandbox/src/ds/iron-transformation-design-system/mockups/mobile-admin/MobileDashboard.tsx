import { Badge } from '@workspace/iron-transformation-design-system/components/ui/badge';
import { Button } from '@workspace/iron-transformation-design-system/components/ui/button';
import { Card } from '@workspace/iron-transformation-design-system/components/ui/card';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@workspace/iron-transformation-design-system/components/ui/sheet';
import { useState } from 'react';
import { Bell, CalendarDays, ClipboardList, FolderKanban, LayoutDashboard, MoreHorizontal, Package, PhoneCall, Users, X } from 'lucide-react';

const summary = [
  {
    label: 'Cotizaciones',
    value: '8',
    detail: 'por revisar',
    icon: ClipboardList,
    href: '/admin/quotes',
    attention: true,
  },
  {
    label: 'Expedientes',
    value: '12',
    detail: 'activos',
    icon: FolderKanban,
    href: '/admin/projects',
    attention: false,
  },
  {
    label: 'Órdenes',
    value: '4',
    detail: 'por atender',
    icon: Package,
    href: '/admin/orders',
    attention: true,
  },
  {
    label: 'Visitas',
    value: '3',
    detail: 'confirmadas',
    icon: CalendarDays,
    href: '/admin/appointments',
    attention: false,
  },
  {
    label: 'Clientes',
    value: '126',
    detail: 'registrados',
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

export function MobileDashboard() {
  const [moreOpen, setMoreOpen] = useState(false);
  return (
    <div className="min-h-dvh bg-background text-foreground">
      <header className="border-b border-sidebar-border bg-sidebar px-4 pb-4 pt-3 text-sidebar-foreground">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-sidebar-primary">Iron Transformation</p>
            <p className="mt-1 text-xs uppercase tracking-wider text-sidebar-foreground/70">Centro de operaciones · Clearwater</p>
          </div>
          <Button type="button" variant="outline" size="icon" disabled aria-label="Avisos no disponibles">
            <Bell className="h-4 w-4" aria-hidden="true" />
          </Button>
        </div>
        <div className="mt-4 flex items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl font-semibold leading-tight tracking-tight">Operaciones</h1>
            <p className="mt-1 text-xs text-sidebar-foreground/70">Taller · Florida</p>
          </div>
          <Badge variant="secondary" className="shrink-0 font-mono text-xs">
            EN LÍNEA
          </Badge>
        </div>
      </header>

      <main className="space-y-4 px-4 py-4 pb-24">
        <section aria-labelledby="attention-title">
          <div className="mb-3 flex items-end justify-between gap-2">
            <div>
              <p className="text-xs font-bold uppercase tracking-widest text-primary">Visión general</p>
              <h2 id="attention-title" className="mt-1 text-lg font-semibold tracking-tight">Trabajo que requiere atención</h2>
            </div>
            <span className="text-xs text-muted-foreground">Datos de muestra</span>
          </div>
          <div className="grid grid-cols-2 gap-2">
            {summary.map((item) => {
              const Icon = item.icon;
              return (
                <a
                  key={item.label}
                  href={item.href}
                  className="group block min-w-0"
                  aria-label={`${item.value} ${item.label.toLocaleLowerCase()} ${item.detail}`}
                >
                  <Card className="flex min-h-28 flex-col justify-between gap-3 p-3 transition-colors group-hover:border-primary">
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-xs font-bold uppercase leading-4 tracking-wider text-muted-foreground">{item.label}</span>
                      <Icon className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                    </div>
                    <div className="flex items-end justify-between gap-2">
                      <span className="text-xs text-muted-foreground">{item.detail}</span>
                      <Badge variant={item.attention ? 'default' : 'secondary'} className="font-mono text-lg tabular-nums">
                        {item.value}
                      </Badge>
                    </div>
                  </Card>
                </a>
              );
            })}
          </div>
        </section>

        <section aria-label="Prioridad operativa" className="border border-border bg-card px-3 py-3">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-bold uppercase tracking-widest text-primary">Siguiente paso</p>
              <p className="mt-1 text-sm font-semibold">Revisar cotizaciones nuevas</p>
            </div>
            <Badge variant="default" className="font-mono tabular-nums">8</Badge>
          </div>
          <p className="mt-2 text-xs leading-5 text-muted-foreground">Leads nuevos y solicitudes pendientes esperan seguimiento.</p>
          <Button asChild variant="outline" size="sm" className="mt-3 w-fit">
            <a href="/admin/quotes">Abrir cotizaciones</a>
          </Button>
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
