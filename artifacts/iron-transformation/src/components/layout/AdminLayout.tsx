import { useEffect, useMemo, useState, type ComponentType, type ReactNode } from "react";
import { Link, useLocation } from "wouter";
import {
  LayoutDashboard,
  Package,
  DoorOpen,
  Fence,
  Ruler,
  Image as ImageIcon,
  ClipboardList,
  ShoppingCart,
  FolderKanban,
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
  Menu,
  Smartphone,
  X,
  MoreHorizontal,
  Download,
  UploadCloud,
  HardHat,
  UserRound,
  Film,
  Palette,
  UserCog,
  CalendarDays,
  Columns3,
} from "lucide-react";
import AdminNotifications from "@/components/admin/AdminNotifications";
import AdminPushNotifications from "@/components/admin/AdminPushNotifications";
import AdminQuoteAlertSound from "@/components/admin/AdminQuoteAlertSound";
import AdminLiveVisitorsWidget from "@/components/admin/AdminLiveVisitorsWidget";
import PendingQuotesAlert from "@/components/admin/PendingQuotesAlert";
import { AdminAccessProvider } from "@/context/AdminAccessContext";
import AdminAssistant from "@/components/admin/AdminAssistant";
import AdminConfettiCelebration from "@/components/admin/AdminConfettiCelebration";
import { resolveBrandAssetUrl, useBrandSettings } from "@/context/BrandSettingsContext";

const BASE = import.meta.env.BASE_URL?.replace(/\/$/, "") || "";

type AuthState = "loading" | "authenticated" | "unauthenticated";
type SectionId = "Negocio" | "Contenido" | "Sistema";

type RouteConfig = {
  href: string;
  label: string;
  section: SectionId;
  icon: ComponentType<{ className?: string }>;
  masterOnly?: boolean;
};

export const ADMIN_ROUTE_CONFIG: RouteConfig[] = [
  { href: "/admin",                   label: "Dashboard",            section: "Negocio",   icon: LayoutDashboard },
  { href: "/admin/negocio",           label: "Negocio",              section: "Negocio",   icon: LayoutDashboard },
  { href: "/admin/quotes",            label: "Cotizaciones",         section: "Negocio",   icon: ClipboardList },
  { href: "/admin/appointments",      label: "Visitas de sitio",     section: "Negocio",   icon: CalendarDays },
  { href: "/admin/laura",             label: "Laura IA",              section: "Negocio",   icon: MessageCircle },
  { href: "/admin/orders",            label: "Órdenes",              section: "Negocio",   icon: ShoppingCart },
  { href: "/admin/production-colors", label: "Colores de producción", section: "Negocio",   icon: Palette },
  { href: "/admin/projects",          label: "Expedientes",           section: "Negocio",   icon: FolderKanban },
  { href: "/admin/customers",         label: "Clientes",             section: "Negocio",   icon: Users },
  { href: "/admin/client-uploads",    label: "Recepción de archivos",section: "Negocio",   icon: UploadCloud },
  { href: "/admin/products",          label: "Productos",            section: "Negocio",   icon: Package },
  { href: "/admin/door-catalog",      label: "Catálogo de puertas",   section: "Negocio",   icon: DoorOpen },
  { href: "/admin/gate-catalog",      label: "Catálogo de portones",  section: "Negocio",   icon: Fence },
  { href: "/admin/fence-catalog",     label: "Catálogo de cercas",    section: "Negocio",   icon: Fence },
  { href: "/admin/stair-railing-catalog", label: "Catálogo de barandas", section: "Negocio", icon: Columns3 },
   { href: "/admin/technical-sheets", label: "Fichas de ornamentos", section: "Negocio", icon: Ruler },
  { href: "/admin/portfolio",         label: "Portafolio",           section: "Negocio",   icon: ImageIcon },
  { href: "/admin/completed-projects",label: "Publicaciones de trabajos", section: "Negocio", icon: Map },
  { href: "/admin/reviews",           label: "Reseñas",              section: "Negocio",   icon: Star },
  { href: "/admin/analytics",         label: "Analítica",            section: "Negocio",   icon: BarChart3 },
  { href: "/admin/hiring",            label: "Contratación",         section: "Negocio",   icon: HardHat },
  { href: "/admin/direct-workers",    label: "Entrada directa",      section: "Negocio",   icon: UserRound },
  { href: "/admin/contenido",         label: "Contenido",            section: "Contenido", icon: Layers },
  { href: "/admin/site-content",      label: "Páginas",               section: "Contenido", icon: FilePenLine },
  { href: "/admin/hero",              label: "Diapositivas",         section: "Contenido", icon: Layers },
  { href: "/admin/home-gallery",      label: "Galería de inicio",    section: "Contenido", icon: ImageIcon },
  { href: "/admin/marketing-posts",   label: "Publicaciones visuales", section: "Contenido", icon: Megaphone },
  { href: "/admin/reels",              label: "Trabajo / Reels",         section: "Contenido", icon: Film },
  { href: "/admin/seo",              label: "SEO",                   section: "Contenido", icon: Search },
  { href: "/admin/social",            label: "Redes sociales",       section: "Contenido", icon: Share2 },
  { href: "/admin/redirects",         label: "Redirecciones",        section: "Contenido", icon: ArrowRightLeft },
  { href: "/admin/email-marketing",   label: "Marketing por correo", section: "Contenido", icon: Mail },
  { href: "/admin/google-ads",        label: "Google Ads",           section: "Contenido", icon: Target, masterOnly: true },
  { href: "/admin/sistema",           label: "Sistema",              section: "Sistema",   icon: Settings2 },
  { href: "/admin/users",             label: "Usuarios y acceso",    section: "Sistema",   icon: UserCog, masterOnly: true },
  { href: "/admin/api-configuration", label: "Config. de APIs",      section: "Sistema",   icon: Settings2, masterOnly: true },
  { href: "/admin/install",          label: "Instalar app",           section: "Sistema",   icon: Smartphone },
  { href: "/admin/maintenance",       label: "Mantenimiento",        section: "Sistema",   icon: Wrench, masterOnly: true },
  { href: "/admin/connections",       label: "Conexiones",           section: "Sistema",   icon: Plug, masterOnly: true },
  { href: "/admin/backups",           label: "Copias de seguridad",  section: "Sistema",   icon: Download, masterOnly: true },
  { href: "/admin/brand-configurator", label: "Configurador de marca", section: "Sistema", icon: Palette, masterOnly: true },
];

const SECTION_HUBS: Record<SectionId, string> = {
  Negocio:   "/admin/negocio",
  Contenido: "/admin/contenido",
  Sistema:   "/admin/sistema",
};

const MOBILE_PRIMARY_ROUTES = [
  { href: "/admin", label: "Inicio", icon: LayoutDashboard },
  { href: "/admin/quotes", label: "Cotizaciones", icon: ClipboardList },
  { href: "/admin/laura", label: "Laura", icon: MessageCircle },
  { href: "/admin/orders", label: "Órdenes", icon: ShoppingCart },
] as const;

export default function AdminLayout({ children }: { children: ReactNode }) {
  const brand = useBrandSettings();
  const [location, setLocation] = useLocation();
  const [authState, setAuthState] = useState<AuthState>("loading");
  const [isMasterAdmin, setIsMasterAdmin] = useState(false);
  const [isFullAdmin, setIsFullAdmin] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [showConfetti, setShowConfetti] = useState(false);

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
          const payload = await res.json().catch(() => null) as { account?: unknown } | null;
          const account = payload?.account as "master" | { role?: string } | undefined;
          const fullAdmin = account === "master" || account?.role === "admin";
          setIsMasterAdmin(account === "master");
          setIsFullAdmin(fullAdmin);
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

  useEffect(() => {
    if (window.sessionStorage.getItem("iron-admin-just-authenticated") !== "1") return;
    window.sessionStorage.removeItem("iron-admin-just-authenticated");
    setShowConfetti(true);
  }, []);

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [location]);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const previousOverflow = document.body.style.overflow;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMobileMenuOpen(false);
    };
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [mobileMenuOpen]);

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
  const visibleRoutes = useMemo(
    () => ADMIN_ROUTE_CONFIG.filter((route) => isFullAdmin || !route.masterOnly),
    [isFullAdmin],
  );

  const handleLogout = async () => {
    await fetch(`${BASE}/api/admin/logout`, { method: "POST", credentials: "include" });
    setLocation("/admin/login");
  };

  const dismissConfetti = () => setShowConfetti(false);

  if (authState === "loading") {
    return (
      <div className="admin-shell min-h-screen bg-background flex items-center justify-center">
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
    <AdminAccessProvider isMasterAdmin={isMasterAdmin} isFullAdmin={isFullAdmin}>
      <>
      <AdminQuoteAlertSound />
      {showConfetti && <AdminConfettiCelebration onDone={dismissConfetti} />}
      <div className="admin-shell min-h-dvh bg-background text-foreground">
      {/* Operations Center rail: the full route catalog remains available here,
          while the compact mobile menu below keeps the same routes reachable. */}
      <aside className="admin-operations-rail" aria-label="Navegación de operaciones">
        <Link href="/" className="admin-operations-brand" data-testid="link-admin-logo-rail">
          <img
            src={resolveBrandAssetUrl(brand.adminLogoUrl)}
            alt=""
            className="h-10 w-10 shrink-0 object-contain"
            aria-hidden="true"
          />
          <span>
            <strong>{brand.siteName}</strong>
            <small>Centro de operaciones<br />Clearwater · Florida</small>
          </span>
        </Link>
        {(Object.keys(SECTION_HUBS) as SectionId[]).map((section) => (
          <div className="admin-operations-group" key={section}>
            <Link href={SECTION_HUBS[section]} className="admin-operations-group-label">
              {section === "Negocio" ? "Trabajo del estudio" : section === "Contenido" ? "Contenido y crecimiento" : "Capa administrativa"}
            </Link>
            <nav aria-label={section}>
               {visibleRoutes.filter((route) => route.section === section).map((route) => {
                const Icon = route.icon;
                const isActive = location === route.href ||
                  (route.href !== "/admin" && location.startsWith(route.href));
                return (
                  <Link key={route.href} href={route.href}
                    className={`admin-operations-nav-item ${isActive ? "is-active" : ""}`}
                    aria-current={isActive ? "page" : undefined}
                    data-testid={`rail-nav-${route.href.split("/").pop() || "dashboard"}`}>
                    <Icon className="h-4 w-4" />
                    <span>{route.label}</span>
                  </Link>
                );
              })}
            </nav>
          </div>
        ))}
        <div className="admin-operations-operator">
          <span className="admin-operations-avatar">IT</span>
          <span><strong>Administración</strong><small>Acceso seguro · en línea</small></span>
        </div>
      </aside>
      {/* ── Top Navbar ─────────────────────────────────────────────── */}
      <header className="fixed inset-x-0 top-0 z-50 h-[calc(3.5rem+env(safe-area-inset-top))] border-b border-border bg-card/95 pt-[env(safe-area-inset-top)] backdrop-blur-sm">
        <div className="mx-auto flex h-14 min-w-0 max-w-screen-2xl items-center justify-between gap-2 px-3 sm:gap-4 sm:px-6">
          {/* Wordmark */}
          <Link
            href="/"
            className="min-w-0 shrink-0 text-[11px] font-semibold uppercase tracking-[0.2em] text-foreground transition-colors hover:text-primary sm:text-[12px] sm:tracking-[0.22em]"
            data-testid="link-admin-logo"
          >
            <img
              src={resolveBrandAssetUrl(brand.adminLogoUrl)}
              alt={brand.siteName}
              className="h-6 w-auto max-w-[6.75rem] object-contain sm:h-7 sm:max-w-[9rem]"
            />
          </Link>

          <div className="min-w-0 flex-1 sm:hidden" aria-live="polite">
            <p className="truncate text-[9px] font-bold uppercase tracking-[0.22em] text-primary">Panel privado</p>
            <p className="truncate text-xs font-semibold">{activeRoute.label}</p>
          </div>

          {/* Section tabs */}
          <nav
            className="hidden h-full items-center gap-0.5 sm:flex"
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
          <div className="flex shrink-0 items-center gap-1 sm:gap-2">
            {isMasterAdmin && (
              <span className="hidden sm:block">
                <AdminLiveVisitorsWidget />
              </span>
            )}
            <span className="max-[380px]:hidden">
              <AdminPushNotifications />
            </span>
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
              className="hidden h-8 w-8 items-center justify-center border border-border text-muted-foreground transition-colors hover:border-primary hover:text-primary sm:flex"
              aria-label="Cerrar sesión"
              data-testid="button-admin-logout"
            >
              <LogOut className="h-[15px] w-[15px]" strokeWidth={1.8} />
            </button>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((open) => !open)}
              className="flex h-8 w-8 items-center justify-center border border-border text-muted-foreground transition-colors hover:border-primary hover:text-primary sm:hidden"
              aria-label={mobileMenuOpen ? "Cerrar menú de administración" : "Abrir menú de administración"}
              aria-expanded={mobileMenuOpen}
              aria-controls="admin-mobile-navigation"
              data-testid="button-admin-mobile-menu"
            >
              {mobileMenuOpen ? <X className="h-[17px] w-[17px]" /> : <Menu className="h-[17px] w-[17px]" />}
            </button>
          </div>
        </div>
      </header>

      {mobileMenuOpen && (
        <div className="fixed inset-x-0 bottom-0 top-[calc(3.5rem+env(safe-area-inset-top))] z-[60] sm:hidden">
          <button
            type="button"
            className="absolute inset-0 w-full bg-black/45"
            onClick={() => setMobileMenuOpen(false)}
            aria-label="Cerrar menú de administración"
          />
          <aside
            id="admin-mobile-navigation"
            className="absolute inset-0 flex flex-col overflow-hidden border-t border-border bg-card shadow-2xl"
            role="dialog"
            aria-labelledby="admin-mobile-navigation-title"
            aria-label="Navegación móvil del panel"
            aria-modal="true"
          >
            <div className="flex items-center justify-between border-b border-border px-5 py-4">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.28em] text-primary">Panel privado</p>
                <p id="admin-mobile-navigation-title" className="mt-1 text-sm font-semibold text-foreground">Navegación</p>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="flex h-8 w-8 items-center justify-center border border-border text-muted-foreground hover:border-primary hover:text-primary"
                aria-label="Cerrar menú"
                data-testid="button-close-mobile-navigation"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <nav className="min-h-0 flex-1 space-y-6 overflow-y-auto px-3 py-5">
              {(Object.keys(SECTION_HUBS) as SectionId[]).map((section) => (
                <div key={section}>
                  <Link
                    href={SECTION_HUBS[section]}
                    onClick={() => setMobileMenuOpen(false)}
                    className="mb-2 flex items-center justify-between px-3 text-[10px] font-bold uppercase tracking-[0.24em] text-primary"
                  >
                    <span>{section}</span>
                    <ChevronRight className="h-3 w-3" />
                  </Link>
                  <div className="space-y-1">
                     {visibleRoutes.filter((route) => route.section === section).map((route) => {
                      const Icon = route.icon;
                      const isActive =
                        location === route.href ||
                        (route.href !== "/admin" && location.startsWith(route.href));
                      return (
                        <Link
                          key={route.href}
                          href={route.href}
                          onClick={() => setMobileMenuOpen(false)}
                          className={`flex min-h-11 items-center gap-3 px-3 text-sm transition-colors ${
                            isActive
                              ? "bg-primary text-primary-foreground"
                              : "text-foreground hover:bg-secondary"
                          }`}
                          aria-current={isActive ? "page" : undefined}
                          data-testid={`mobile-nav-${route.href.split("/").pop() || "dashboard"}`}
                        >
                          <Icon className="h-4 w-4 shrink-0" />
                          <span className="truncate">{route.label}</span>
                          {isActive && <span className="ml-auto h-1.5 w-1.5 rounded-full bg-current" />}
                        </Link>
                      );
                    })}
                  </div>
                </div>
              ))}
            </nav>

            <div className="border-t border-border px-5 py-4">
              <button
                type="button"
                onClick={() => void handleLogout()}
                className="flex min-h-11 w-full items-center gap-3 px-3 text-sm text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
                data-testid="button-mobile-admin-logout"
              >
                <LogOut className="h-4 w-4" />
                <span>Cerrar sesión</span>
              </button>
              <p className="mt-3 px-3 text-[11px] leading-5 text-muted-foreground">
                Instala el panel desde Sistema → Instalar app para recibir avisos y abrirlo como una aplicación.
              </p>
            </div>
          </aside>
        </div>
      )}

      {/* ── Breadcrumb bar ─────────────────────────────────────────── */}
      <div className="fixed inset-x-0 top-14 z-20 hidden h-9 border-b border-border bg-background/80 backdrop-blur-sm sm:block">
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
      <main className="admin-shell-content pt-[calc(3.5rem+env(safe-area-inset-top))] sm:pt-[92px]">
        <div className="min-w-0 px-4 py-5 pb-[calc(7rem+env(safe-area-inset-bottom))] sm:px-6 sm:py-8 sm:pb-8 md:px-10">
          <div className={`mx-auto w-full ${location === "/admin/appointments" ? "max-w-none" : "max-w-6xl"}`}>
            {children}
          </div>
        </div>
      </main>

      <nav
        className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-card/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-sm sm:hidden"
        aria-label="Navegación principal móvil"
        data-testid="mobile-bottom-navigation"
      >
        <div className="mx-auto grid h-16 max-w-lg grid-cols-5">
          {MOBILE_PRIMARY_ROUTES.map((route) => {
            const Icon = route.icon;
            const isActive =
              location === route.href ||
              (route.href !== "/admin" && location.startsWith(route.href));
            return (
              <Link
                key={route.href}
                href={route.href}
                className={`flex min-w-0 flex-col items-center justify-center gap-1 px-1 text-[9px] font-bold uppercase tracking-[0.08em] transition-colors ${
                  isActive ? "text-primary" : "text-muted-foreground"
                }`}
                aria-current={isActive ? "page" : undefined}
                data-testid={`mobile-tab-${route.href.split("/").pop() || "dashboard"}`}
              >
                <span className={`flex h-7 w-9 items-center justify-center ${isActive ? "bg-primary/[0.12]" : ""}`}>
                  <Icon className="h-[17px] w-[17px]" />
                </span>
                <span className="max-w-full truncate">{route.label}</span>
              </Link>
            );
          })}
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            className={`flex min-w-0 flex-col items-center justify-center gap-1 px-1 text-[9px] font-bold uppercase tracking-[0.08em] transition-colors ${
              mobileMenuOpen ? "text-primary" : "text-muted-foreground"
            }`}
            aria-label="Abrir más secciones"
            aria-expanded={mobileMenuOpen}
            data-testid="mobile-tab-more"
          >
            <span className={`flex h-7 w-9 items-center justify-center ${mobileMenuOpen ? "bg-primary/[0.12]" : ""}`}>
              <MoreHorizontal className="h-[19px] w-[19px]" />
            </span>
            <span>Más</span>
          </button>
        </div>
      </nav>

      <div className="pointer-events-none fixed bottom-[calc(8.75rem+env(safe-area-inset-bottom))] right-4 z-[45] flex max-h-[calc(100vh-10rem)] w-[min(360px,calc(100vw-2rem))] flex-col gap-3 overflow-y-auto [&>*]:pointer-events-auto sm:bottom-[5.25rem] sm:right-6 sm:max-h-[calc(100vh-7rem)]">
        <PendingQuotesAlert embedded />
      </div>
      <AdminAssistant />
      </div>
      </>
    </AdminAccessProvider>
  );
}
