import { useEffect, useMemo, useState, type ComponentType, type ReactNode } from "react";
import { Link, useLocation } from "wouter";
import {
  LayoutDashboard,
  Package,
  Image as ImageIcon,
  ClipboardList,
  ShoppingCart,
  Users,
  Star,
  Search,
  LogOut,
  Lock,
  Share2,
  BarChart3,
  Layers,
  Plug,
  ArrowRightLeft,
  Mail,
  Map,
  Wrench,
  Target,
  Settings2,
  Menu,
  X,
  ChevronRight,
} from "lucide-react";
import AdminNotifications from "@/components/admin/AdminNotifications";

const logoPath = "/logo.png";
const BASE = import.meta.env.BASE_URL?.replace(/\/$/, "") || "";

type AuthState = "loading" | "authenticated" | "unauthenticated";

type NavItem = { href: string; label: string; icon: ComponentType<{ className?: string }> };
type NavGroup = { label: string; caption: string; items: NavItem[] };

export default function AdminLayout({ children }: { children: ReactNode }) {
  const [location, setLocation] = useLocation();
  const [authState, setAuthState] = useState<AuthState>("loading");
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  useEffect(() => {
    fetch(`${BASE}/api/admin/me`, { credentials: "include" })
      .then(async (res) => {
        if (res.status === 401) {
          setAuthState("unauthenticated");
          // Preserve the admin section the user originally requested. The
          // login page otherwise always sent users to the dashboard, making
          // direct links such as /admin/seo and /admin/hero appear missing.
          const returnTo = location.startsWith("/admin/") && location !== "/admin/login"
            ? `?returnTo=${encodeURIComponent(location)}`
            : "";
          setLocation(`/admin/login${returnTo}`);
        } else {
          setAuthState("authenticated");
        }
      })
      .catch(() => {
        setAuthState("unauthenticated");
        const returnTo = location.startsWith("/admin/") && location !== "/admin/login"
          ? `?returnTo=${encodeURIComponent(location)}`
          : "";
        setLocation(`/admin/login${returnTo}`);
      });
  }, [location, setLocation]);

  const navGroups: NavGroup[] = [
    {
      label: "Negocio",
      caption: "Del contacto a la entrega",
      items: [
        { href: "/admin", label: "Resumen", icon: LayoutDashboard },
        { href: "/admin/quotes", label: "Cotizaciones", icon: ClipboardList },
        { href: "/admin/orders", label: "Órdenes", icon: ShoppingCart },
        { href: "/admin/customers", label: "Clientes", icon: Users },
        { href: "/admin/products", label: "Productos", icon: Package },
        { href: "/admin/portfolio", label: "Portafolio", icon: ImageIcon },
        { href: "/admin/completed-projects", label: "Mapa de trabajos", icon: Map },
        { href: "/admin/reviews", label: "Reseñas", icon: Star },
        { href: "/admin/analytics", label: "Analítica", icon: BarChart3 },
      ],
    },
    {
      label: "Contenido y marketing",
      caption: "Presencia que convierte",
      items: [
        { href: "/admin/hero", label: "Diapositivas principal", icon: Layers },
        { href: "/admin/home-gallery", label: "Galería de inicio", icon: ImageIcon },
        { href: "/admin/seo", label: "SEO", icon: Search },
        { href: "/admin/social", label: "Redes sociales", icon: Share2 },
        { href: "/admin/redirects", label: "Redirecciones 301", icon: ArrowRightLeft },
        { href: "/admin/email-marketing", label: "Marketing por correo", icon: Mail },
        { href: "/admin/google-ads", label: "Google Ads Lab", icon: Target },
      ],
    },
    {
      label: "Sistema",
      caption: "Salud y conexiones",
      items: [
        { href: "/admin/api-configuration", label: "Configuración de APIs", icon: Settings2 },
        { href: "/admin/maintenance", label: "Mantenimiento", icon: Wrench },
        { href: "/admin/connections", label: "Conexiones", icon: Plug },
      ],
    },
  ];

  const activeItem = useMemo(
    () => navGroups.flatMap((group) => group.items).find((item) => location === item.href || (item.href !== "/admin" && location.startsWith(item.href))),
    [location],
  );

  const handleLogout = async () => {
    await fetch(`${BASE}/api/admin/logout`, { method: "POST", credentials: "include" });
    setLocation("/admin/login");
  };

  if (authState === "loading") {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="flex flex-col items-center gap-4 text-muted-foreground">
          <Lock className="w-8 h-8 animate-pulse" />
           <p className="text-sm uppercase tracking-widest">Verificando acceso…</p>
        </div>
      </div>
    );
  }

  if (authState === "unauthenticated") {
    return null;
  }

  const navigation = (
    <nav className="flex-1 overflow-y-auto px-3 py-5" aria-label="Navegación de administración">
      {navGroups.map((group) => (
        <div key={group.label} className="mb-6 last:mb-0">
          <div className="mb-2 px-3">
            <h2 className="text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground">{group.label}</h2>
            <p className="mt-1 text-[10px] text-muted-foreground/60">{group.caption}</p>
          </div>
          <ul className="space-y-0.5">
            {group.items.map((item) => {
              const isActive = location === item.href || (item.href !== "/admin" && location.startsWith(item.href));
              const Icon = item.icon;
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    onClick={() => setMobileNavOpen(false)}
                    className={`group flex items-center gap-3 border-l-2 px-3 py-2.5 text-sm transition-colors ${
                      isActive
                        ? "border-primary bg-primary/10 font-semibold text-primary"
                        : "border-transparent text-muted-foreground hover:border-border hover:bg-secondary/70 hover:text-foreground"
                    }`}
                    data-testid={`link-admin-nav-${item.href.split("/").pop() || "dashboard"}`}
                  >
                    <Icon className={`h-[17px] w-[17px] shrink-0 ${isActive ? "text-primary" : "text-muted-foreground/80 group-hover:text-foreground"}`} />
                    <span className="flex-1">{item.label}</span>
                    {isActive && <ChevronRight className="h-3.5 w-3.5" />}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );

  return (
    <div className="min-h-[100dvh] bg-background text-foreground md:flex">
      <aside className="relative z-30 hidden w-[276px] shrink-0 flex-col border-r border-border bg-card md:flex">
        <div className="flex h-[88px] items-center border-b border-border px-7">
          <Link href="/" className="flex items-center" data-testid="link-admin-logo">
            <img src={logoPath} alt="Iron Transformation" className="h-10 w-auto object-contain" />
          </Link>
        </div>
        <div className="border-b border-border px-7 py-4">
          <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-primary">Operaciones</p>
          <p className="mt-1 text-xs text-muted-foreground">Cockpit del estudio</p>
        </div>
        {navigation}
        <div className="mt-auto space-y-1 border-t border-border p-4">
          <Link
            href="/"
            className="flex items-center gap-3 px-3 py-2 text-xs text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
            data-testid="link-exit-admin"
          >
            <LogOut className="w-5 h-5" />
            <span>Salir del panel</span>
          </Link>
          <button
            onClick={handleLogout}
            className="flex w-full items-center gap-3 px-3 py-2 text-left text-xs text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
            data-testid="button-admin-logout"
          >
            <Lock className="h-5 w-5" />
            <span>Cerrar sesión</span>
          </button>
        </div>
      </aside>

      {mobileNavOpen && (
        <div className="fixed inset-0 z-40 bg-foreground/25 md:hidden" onClick={() => setMobileNavOpen(false)} aria-hidden="true">
          <aside className="flex h-full w-[min(320px,88vw)] flex-col border-r border-border bg-card shadow-2xl" onClick={(event) => event.stopPropagation()} aria-label="Menú de administración">
            <div className="flex h-[72px] items-center justify-between border-b border-border px-5">
              <Link href="/" onClick={() => setMobileNavOpen(false)} data-testid="link-mobile-admin-logo">
                <img src={logoPath} alt="Iron Transformation" className="h-9 w-auto object-contain" />
              </Link>
              <button type="button" onClick={() => setMobileNavOpen(false)} className="p-2 text-muted-foreground hover:text-foreground" aria-label="Cerrar menú" data-testid="button-close-admin-menu">
                <X className="h-5 w-5" />
              </button>
            </div>
            {navigation}
          </aside>
        </div>
      )}

      <main className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-[72px] shrink-0 items-center justify-between border-b border-border bg-card/80 px-4 backdrop-blur md:h-[88px] md:px-10">
          <div className="flex min-w-0 items-center gap-3">
            <button type="button" onClick={() => setMobileNavOpen(true)} className="flex h-10 w-10 items-center justify-center border border-border text-muted-foreground hover:text-primary md:hidden" aria-label="Abrir menú de administración" data-testid="button-open-admin-menu">
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <p className="hidden text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground sm:block">Iron Transformation / Admin</p>
              <h1 className="truncate text-sm font-bold uppercase tracking-[0.12em] md:text-base">{activeItem?.label ?? "Administración"}</h1>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <span className="hidden text-[10px] font-bold uppercase tracking-[0.16em] text-muted-foreground lg:block">Miami · Estudio activo</span>
            <AdminNotifications />
          </div>
        </header>
        <div className="flex-1 overflow-y-auto px-4 py-6 sm:px-6 md:px-10 md:py-10">
          <div className="mx-auto w-full max-w-6xl">
            {children}
          </div>
        </div>
      </main>
    </div>
  );
}
