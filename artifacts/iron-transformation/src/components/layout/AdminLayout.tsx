import { useEffect, useMemo, type ComponentType, type ReactNode } from "react";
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
  ChevronRight,
  LogOut,
  MessageCircle,
  FilePenLine,
  Megaphone,
  Smartphone,
} from "lucide-react";
import AdminNotifications from "@/components/admin/AdminNotifications";
import AdminPushNotifications from "@/components/admin/AdminPushNotifications";
import PendingQuotesAlert from "@/components/admin/PendingQuotesAlert";
import { useState } from "react";

const BASE = import.meta.env.BASE_URL?.replace(/\/$/, "") || "";

type AuthState = "loading" | "authenticated" | "unauthenticated";
type SectionId = "Negocio" | "Contenido" | "Sistema";

type RouteConfig = {
  href: string;
  label: string;
  section: SectionId;
  icon: ComponentType<{ className?: string }>;
};

export const ADMIN_ROUTE_CONFIG: RouteConfig[] = [
  { href: "/admin",                   label: "Dashboard",            section: "Negocio",   icon: LayoutDashboard },
  { href: "/admin/negocio",           label: "Negocio",              section: "Negocio",   icon: LayoutDashboard },
  { href: "/admin/quotes",            label: "Cotizaciones",         section: "Negocio",   icon: ClipboardList },
  { href: "/admin/laura",             label: "Laura IA",              section: "Negocio",   icon: MessageCircle },
  { href: "/admin/orders",            label: "Órdenes",              section: "Negocio",   icon: ShoppingCart },
  { href: "/admin/customers",         label: "Clientes",             section: "Negocio",   icon: Users },
  { href: "/admin/products",          label: "Productos",            section: "Negocio",   icon: Package },
  { href: "/admin/portfolio",         label: "Portafolio",           section: "Negocio",   icon: ImageIcon },
  { href: "/admin/completed-projects",label: "Mapa de trabajos",     section: "Negocio",   icon: Map },
  { href: "/admin/reviews",           label: "Reseñas",              section: "Negocio",   icon: Star },
  { href: "/admin/analytics",         label: "Analítica",            section: "Negocio",   icon: BarChart3 },
  { href: "/admin/contenido",         label: "Contenido",            section: "Contenido", icon: Layers },
  { href: "/admin/site-content",      label: "Páginas",               section: "Contenido", icon: FilePenLine },
  { href: "/admin/hero",              label: "Diapositivas",         section: "Contenido", icon: Layers },
  { href: "/admin/home-gallery",      label: "Galería de inicio",    section: "Contenido", icon: ImageIcon },
  { href: "/admin/marketing-posts",   label: "Publicaciones visuales", section: "Contenido", icon: Megaphone },
  { href: "/admin/seo",              label: "SEO",                   section: "Contenido", icon: Search },
  { href: "/admin/social",            label: "Redes sociales",       section: "Contenido", icon: Share2 },
  { href: "/admin/redirects",         label: "Redirecciones",        section: "Contenido", icon: ArrowRightLeft },
  { href: "/admin/email-marketing",   label: "Marketing por correo", section: "Contenido", icon: Mail },
  { href: "/admin/google-ads",        label: "Google Ads",           section: "Contenido", icon: Target },
  { href: "/admin/sistema",           label: "Sistema",              section: "Sistema",   icon: Settings2 },
  { href: "/admin/api-configuration", label: "Config. de APIs",      section: "Sistema",   icon: Settings2 },
  { href: "/admin/install",          label: "Instalar app",           section: "Sistema",   icon: Smartphone },
  { href: "/admin/maintenance",       label: "Mantenimiento",        section: "Sistema",   icon: Wrench },
  { href: "/admin/connections",       label: "Conexiones",           section: "Sistema",   icon: Plug },
];

const SECTION_HUBS: Record<SectionId, string> = {
  Negocio:   "/admin/negocio",
  Contenido: "/admin/contenido",
  Sistema:   "/admin/sistema",
};

export default function AdminLayout({ children }: { children: ReactNode }) {
  const [location, setLocation] = useLocation();
  const [authState, setAuthState] = useState<AuthState>("loading");

  useEffect(() => {
    fetch(`${BASE}/api/admin/me`, { credentials: "include" })
      .then(async (res) => {
        if (res.status === 401) {
          setAuthState("unauthenticated");
          const returnTo =
            location.startsWith("/admin/") && location !== "/admin/login"
              ? `?returnTo=${encodeURIComponent(location)}`
              : "";
          setLocation(`/admin/login${returnTo}`);
        } else {
          setAuthState("authenticated");
        }
      })
      .catch(() => {
        setAuthState("unauthenticated");
        const returnTo =
          location.startsWith("/admin/") && location !== "/admin/login"
            ? `?returnTo=${encodeURIComponent(location)}`
            : "";
        setLocation(`/admin/login${returnTo}`);
      });
  }, [location, setLocation]);

  const activeRoute = useMemo(
    () =>
      ADMIN_ROUTE_CONFIG.find(
        (r) =>
          location === r.href ||
          (r.href !== "/admin" &&
            r.href !== "/admin/negocio" &&
            r.href !== "/admin/contenido" &&
            r.href !== "/admin/sistema" &&
            location.startsWith(r.href)),
      ) ?? ADMIN_ROUTE_CONFIG[0],
    [location],
  );

  const activeSection = activeRoute.section;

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
    <div className="min-h-dvh bg-background text-foreground">
      {/* ── Top Navbar ─────────────────────────────────────────────── */}
      <header className="fixed inset-x-0 top-0 z-30 h-14 border-b border-border bg-card/95 backdrop-blur-sm">
        <div className="mx-auto flex h-full max-w-screen-2xl items-center justify-between gap-4 px-4 sm:px-6">
          {/* Wordmark */}
          <Link
            href="/"
            className="shrink-0 text-[12px] font-semibold uppercase tracking-[0.22em] text-foreground hover:text-primary transition-colors"
            data-testid="link-admin-logo"
          >
            Iron Transformation
          </Link>

          {/* Section tabs */}
          <nav
            className="flex h-full items-center gap-0.5"
            aria-label="Secciones del panel"
          >
            {(Object.keys(SECTION_HUBS) as SectionId[]).map((section) => (
              <Link
                key={section}
                href={SECTION_HUBS[section]}
                className={`rounded-full px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.2em] transition-colors sm:px-4 ${
                  activeSection === section
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:bg-secondary hover:text-foreground"
                }`}
                aria-current={activeSection === section ? "page" : undefined}
                data-testid={`link-admin-section-${section.toLowerCase()}`}
              >
                {section}
              </Link>
            ))}
          </nav>

          {/* Right actions */}
          <div className="flex shrink-0 items-center gap-2">
            <AdminPushNotifications />
            <AdminNotifications />
            <Link
              href="/"
              className="hidden text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground hover:text-foreground transition-colors sm:block"
              data-testid="link-exit-admin"
            >
              Salir
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              className="flex h-8 w-8 items-center justify-center border border-border text-muted-foreground hover:border-primary hover:text-primary transition-colors"
              aria-label="Cerrar sesión"
              data-testid="button-admin-logout"
            >
              <LogOut className="h-[15px] w-[15px]" strokeWidth={1.8} />
            </button>
          </div>
        </div>
      </header>

      {/* ── Breadcrumb bar ─────────────────────────────────────────── */}
      <div className="fixed inset-x-0 top-14 z-20 h-9 border-b border-border bg-background/80 backdrop-blur-sm">
        <div className="mx-auto flex h-full max-w-screen-2xl items-center px-4 sm:px-6">
          <Link
            href={SECTION_HUBS[activeSection]}
            className="text-[10px] uppercase tracking-[0.16em] text-muted-foreground hover:text-foreground transition-colors"
          >
            {activeSection}
          </Link>
          <ChevronRight className="mx-2 h-3 w-3 text-muted-foreground/40" />
          <span className="text-[10px] font-medium uppercase tracking-[0.16em] text-primary">
            {activeRoute.label}
          </span>
        </div>
      </div>

      {/* ── Page content ───────────────────────────────────────────── */}
      <main className="pt-[92px]">
        <div className="px-4 py-8 sm:px-6 md:px-10">
          <div className="mx-auto w-full max-w-6xl">
            {children}
          </div>
        </div>
      </main>
      <PendingQuotesAlert />
    </div>
  );
}
