import { useEffect, useState } from "react";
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
} from "lucide-react";

const logoPath = "/logo.png";
const BASE = import.meta.env.BASE_URL?.replace(/\/$/, "") || "";

type AuthState = "loading" | "authenticated" | "unauthenticated";

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const [location, setLocation] = useLocation();
  const [authState, setAuthState] = useState<AuthState>("loading");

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

  const navItems = [
     { href: "/admin", label: "Panel", icon: LayoutDashboard },
     { href: "/admin/hero", label: "Diapositivas principal", icon: Layers },
     { href: "/admin/home-gallery", label: "Galería de inicio", icon: ImageIcon },
     { href: "/admin/products", label: "Productos", icon: Package },
     { href: "/admin/portfolio", label: "Portafolio", icon: ImageIcon },
    { href: "/admin/completed-projects", label: "Mapa de trabajos", icon: Map },
     { href: "/admin/quotes", label: "Cotizaciones", icon: ClipboardList },
     { href: "/admin/orders", label: "Órdenes", icon: ShoppingCart },
     { href: "/admin/customers", label: "Clientes", icon: Users },
     { href: "/admin/analytics", label: "Analítica", icon: BarChart3 },
     { href: "/admin/reviews", label: "Reseñas", icon: Star },
    { href: "/admin/seo", label: "SEO", icon: Search },
     { href: "/admin/social", label: "Redes sociales", icon: Share2 },
     { href: "/admin/redirects", label: "Redirecciones 301", icon: ArrowRightLeft },
     { href: "/admin/email-marketing", label: "Marketing por correo", icon: Mail },
     { href: "/admin/google-ads", label: "Google Ads Lab", icon: Target },
      { href: "/admin/api-configuration", label: "Configuración de APIs", icon: Settings2 },
    { href: "/admin/maintenance", label: "Mantenimiento", icon: Wrench },
    { href: "/admin/connections", label: "Conexiones", icon: Plug },
  ];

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

  return (
    <div className="min-h-screen bg-background flex flex-col md:flex-row">
      {/* Sidebar */}
      <aside className="w-full md:w-64 bg-card border-r border-border flex flex-col flex-shrink-0 relative z-20">
        <div className="h-20 flex items-center px-6 border-b border-border">
          <Link href="/">
            <img src={logoPath} alt="Iron Transformation" className="h-10 w-auto object-contain cursor-pointer" />
          </Link>
        </div>

        <nav className="flex-1 overflow-y-auto py-6">
          <div className="px-4 mb-4">
             <h2 className="text-xs font-bold text-muted-foreground uppercase tracking-wider mb-2 px-2">Administración del estudio</h2>
          </div>
          <ul className="space-y-1 px-3">
            {navItems.map((item) => {
              const isActive = location === item.href || (item.href !== "/admin" && location.startsWith(item.href));
              const Icon = item.icon;
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className={`flex items-center gap-3 px-3 py-2.5 rounded-sm transition-colors ${
                      isActive
                        ? "bg-primary/10 text-primary font-medium"
                        : "text-muted-foreground hover:bg-secondary hover:text-foreground"
                    }`}
                  >
                    <Icon className="w-5 h-5" />
                    <span>{item.label}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        <div className="p-4 border-t border-border mt-auto space-y-1">
          <Link
            href="/"
            className="flex items-center gap-3 px-3 py-2 rounded-sm text-muted-foreground hover:bg-secondary hover:text-foreground transition-colors"
          >
            <LogOut className="w-5 h-5" />
            <span>Salir del panel</span>
          </Link>
          <button
            onClick={handleLogout}
            className="w-full flex items-center gap-3 px-3 py-2 rounded-sm text-muted-foreground hover:bg-secondary hover:text-foreground transition-colors text-left"
          >
            <Lock className="w-5 h-5" />
            <span>Cerrar sesión</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col min-w-0 overflow-hidden relative z-10">
        <div className="flex-1 overflow-y-auto p-6 md:p-10">
          <div className="max-w-6xl mx-auto w-full">
            {children}
          </div>
        </div>
      </main>
    </div>
  );
}
