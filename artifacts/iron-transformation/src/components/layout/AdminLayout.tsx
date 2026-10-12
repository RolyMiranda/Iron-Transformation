import { useEffect, useMemo, useRef, useState, type MouseEvent as ReactMouseEvent, type ReactNode } from "react";
import { Link, useLocation } from "wouter";
import {
  Lock,
  ChevronRight,
  LogOut,
  Menu,
  Search,
  X,
  MoreHorizontal,
  LayoutDashboard,
} from "lucide-react";
import { Button } from "@workspace/iron-transformation-design-system/components/ui/button";
import AdminNotifications from "@/components/admin/AdminNotifications";
import AdminGlobalSearch from "@/components/admin/AdminGlobalSearch";
import AdminPushNotifications from "@/components/admin/AdminPushNotifications";
import AdminActivityAlertSound from "@/components/admin/AdminActivityAlertSound";
import AdminLiveVisitorsWidget from "@/components/admin/AdminLiveVisitorsWidget";
import PendingQuotesAlert from "@/components/admin/PendingQuotesAlert";
import { AdminAccessProvider } from "@/context/AdminAccessContext";
import AdminAssistant from "@/components/admin/AdminAssistant";
import AdminConfettiCelebration from "@/components/admin/AdminConfettiCelebration";
import { resolveBrandAssetUrl, useBrandSettings } from "@/context/BrandSettingsContext";
import AdminNavigation from "./AdminNavigation";
import {
  ADMIN_ROUTE_CONFIG,
  getActiveAdminRoute,
  isActiveAdminRoute,
  MOBILE_PRIMARY_ROUTE_HREFS,
} from "./adminNavigationConfig";

export { ADMIN_ROUTE_CONFIG } from "./adminNavigationConfig";

const BASE = import.meta.env.BASE_URL?.replace(/\/$/, "") || "";

type AuthState = "loading" | "authenticated" | "unauthenticated";

export default function AdminLayout({ children }: { children: ReactNode }) {
  const brand = useBrandSettings();
  const [location, setLocation] = useLocation();
  const [authState, setAuthState] = useState<AuthState>("loading");
  const [isMasterAdmin, setIsMasterAdmin] = useState(false);
  const [isFullAdmin, setIsFullAdmin] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [adminSearchOpen, setAdminSearchOpen] = useState(false);
  const [showConfetti, setShowConfetti] = useState(false);
  const mobileMenuDialogRef = useRef<HTMLElement | null>(null);
  const mobileMenuCloseButtonRef = useRef<HTMLButtonElement | null>(null);
  const mobileMenuOpenerRef = useRef<HTMLElement | null>(null);
  const mainContentRef = useRef<HTMLElement | null>(null);
  const previousLocationRef = useRef(location);
  const wasMobileMenuOpenRef = useRef(false);
  const suppressMobileMenuFocusRestoreRef = useRef(false);

  const openMobileMenu = (event: ReactMouseEvent<HTMLButtonElement>) => {
    mobileMenuOpenerRef.current = event.currentTarget;
    setMobileMenuOpen(true);
  };

  const closeMobileMenu = (restoreFocus = true) => {
    suppressMobileMenuFocusRestoreRef.current = !restoreFocus;
    setMobileMenuOpen(false);
  };

  const handleMobileNavigation = () => {
    closeMobileMenu(false);
    window.requestAnimationFrame(() => mainContentRef.current?.focus());
  };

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
    if (authState !== "authenticated") return;
    const eventSource = new EventSource(`${BASE}/api/project-dossiers/events`, {
      withCredentials: true,
    });
    const announceConnection = (connected: boolean) => {
      document.documentElement.dataset.projectDossierStreamConnected = String(connected);
      window.dispatchEvent(new CustomEvent("admin:project-dossier-stream", {
        detail: { connected, reconnected: connected },
      }));
    };
    eventSource.onopen = () => announceConnection(true);
    eventSource.onmessage = (message) => {
      try {
        const event = JSON.parse(message.data) as {
          dossierId?: number;
          changeType?: string;
          emittedAt?: string;
        };
        if (!Number.isInteger(event.dossierId) || typeof event.changeType !== "string") return;
        window.dispatchEvent(new CustomEvent("admin:project-dossier-change", { detail: event }));
      } catch {
        // Ignore malformed messages; the stream will continue and reconnect normally.
      }
    };
    eventSource.onerror = () => announceConnection(false);
    return () => {
      eventSource.close();
      announceConnection(false);
    };
  }, [authState]);

  useEffect(() => {
    if (window.sessionStorage.getItem("iron-admin-just-authenticated") !== "1") return;
    window.sessionStorage.removeItem("iron-admin-just-authenticated");
    setShowConfetti(true);
  }, []);

  useEffect(() => {
    if (previousLocationRef.current === location) return;
    previousLocationRef.current = location;
    if (!mobileMenuOpen) return;
    suppressMobileMenuFocusRestoreRef.current = true;
    setMobileMenuOpen(false);
    window.requestAnimationFrame(() => mainContentRef.current?.focus());
  }, [location, mobileMenuOpen]);

  useEffect(() => {
    const handleSearchShortcut = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setAdminSearchOpen(true);
      }
    };
    document.addEventListener("keydown", handleSearchShortcut);
    return () => document.removeEventListener("keydown", handleSearchShortcut);
  }, []);

  useEffect(() => {
    if (!mobileMenuOpen) {
      if (wasMobileMenuOpenRef.current) {
        wasMobileMenuOpenRef.current = false;
        if (suppressMobileMenuFocusRestoreRef.current) {
          suppressMobileMenuFocusRestoreRef.current = false;
        } else {
          window.requestAnimationFrame(() => mobileMenuOpenerRef.current?.focus());
        }
      }
      return;
    }

    wasMobileMenuOpenRef.current = true;
    const previousOverflow = document.body.style.overflow;
    const dialog = mobileMenuDialogRef.current;
    const closeOnEscapeAndTrapFocus = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        closeMobileMenu(true);
        return;
      }
      if (event.key !== "Tab" || !dialog) return;

      const focusableElements = Array.from(
        dialog.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ),
      ).filter((element) => element.getClientRects().length > 0);
      const firstFocusable = focusableElements[0];
      const lastFocusable = focusableElements[focusableElements.length - 1];
      if (!firstFocusable || !lastFocusable) {
        event.preventDefault();
        mobileMenuCloseButtonRef.current?.focus();
        return;
      }
      if (event.shiftKey && document.activeElement === firstFocusable) {
        event.preventDefault();
        lastFocusable.focus();
      } else if (!event.shiftKey && document.activeElement === lastFocusable) {
        event.preventDefault();
        firstFocusable.focus();
      } else if (!dialog.contains(document.activeElement)) {
        event.preventDefault();
        (event.shiftKey ? lastFocusable : firstFocusable).focus();
      }
    };
    document.body.style.overflow = "hidden";
    mobileMenuCloseButtonRef.current?.focus();
    document.addEventListener("keydown", closeOnEscapeAndTrapFocus);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", closeOnEscapeAndTrapFocus);
    };
  }, [mobileMenuOpen]);

  const activeRoute = useMemo(() => getActiveAdminRoute(location), [location]);

  const activeSection = activeRoute.section;
  const visibleRoutes = useMemo(
    () => ADMIN_ROUTE_CONFIG.filter((route) => isFullAdmin || !route.masterOnly),
    [isFullAdmin],
  );
  const mobilePrimaryRoutes = useMemo(
    () => visibleRoutes.filter((route) => MOBILE_PRIMARY_ROUTE_HREFS.has(route.href)),
    [visibleRoutes],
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
      <AdminActivityAlertSound />
      {showConfetti && <AdminConfettiCelebration onDone={dismissConfetti} />}
      <div className="admin-shell min-h-dvh bg-background text-foreground">
      {/* ── Top Navbar ─────────────────────────────────────────────── */}
      <header className="admin-shell-topbar fixed inset-x-0 top-0 z-50 h-[calc(3.5rem+env(safe-area-inset-top))] border-b border-border bg-card/95 pt-[env(safe-area-inset-top)] backdrop-blur-sm">
        <div className="admin-shell-topbar-inner mx-auto flex h-14 min-w-0 max-w-screen-2xl items-center justify-between gap-2 px-3 sm:gap-4 sm:px-6">
          {/* Wordmark */}
          <Link
            href="/admin"
            className="relative z-40 min-w-0 shrink-0 text-[11px] font-semibold uppercase tracking-[0.2em] text-foreground transition-colors hover:text-primary sm:text-[12px] sm:tracking-[0.22em]"
            aria-label="Ir al inicio del panel de administración"
            data-testid="link-admin-logo"
          >
            <img
              src={resolveBrandAssetUrl(brand.adminLogoUrl)}
              alt={brand.siteName}
              className="h-6 w-auto max-w-[6.75rem] object-contain sm:h-7 sm:max-w-[9rem]"
            />
          </Link>

          <AdminNavigation location={location} routes={visibleRoutes} mode="desktop" />

          <div className="relative z-40 min-w-0 flex-1 xl:hidden" aria-live="polite">
            <p className="truncate text-[9px] font-bold uppercase tracking-[0.22em] text-primary">Panel privado</p>
            <p className="truncate text-xs font-semibold">{activeRoute.label}</p>
          </div>

          {/* Right actions */}
          <div className="relative z-40 flex shrink-0 items-center gap-1 sm:gap-2">
            {location !== "/admin" && (
              <Button
                asChild
                variant="outline"
                size="sm"
                className="h-8 gap-2 px-2 text-xs sm:px-3"
                data-testid="link-admin-dashboard-home"
              >
                <Link href="/admin" aria-label="Volver al dashboard de administración">
                  <LayoutDashboard className="h-4 w-4" aria-hidden="true" />
                  <span className="hidden sm:inline">Dashboard</span>
                </Link>
              </Button>
            )}
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setAdminSearchOpen(true)}
              className="h-8 gap-2 rounded-none px-2 text-xs"
              aria-label="Buscar en el panel (Ctrl+K)"
              aria-keyshortcuts="Control+K Meta+K"
              data-testid="button-admin-global-search"
            >
              <Search className="h-4 w-4" aria-hidden="true" />
              <span className="hidden sm:inline">Buscar</span>
              <kbd className="hidden border border-border px-1 py-0.5 font-mono text-[9px] text-muted-foreground md:inline">⌘K</kbd>
            </Button>
            {isMasterAdmin && (
              <span className="hidden xl:block">
                <AdminLiveVisitorsWidget />
              </span>
            )}
            <span className="max-[380px]:hidden">
              <AdminPushNotifications />
            </span>
            <AdminNotifications />
            <Link
              href="/"
              className="hidden text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground hover:text-foreground transition-colors xl:block"
              data-testid="link-exit-admin"
            >
              Salir
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              className="hidden h-8 w-8 items-center justify-center border border-border text-muted-foreground transition-colors hover:border-primary hover:text-primary xl:flex"
              aria-label="Cerrar sesión"
              data-testid="button-admin-logout"
            >
              <LogOut className="h-[15px] w-[15px]" strokeWidth={1.8} />
            </button>
            <button
              type="button"
              onClick={(event) => {
                if (mobileMenuOpen) closeMobileMenu(true);
                else openMobileMenu(event);
              }}
              className="flex h-8 w-8 items-center justify-center border border-border text-muted-foreground transition-colors hover:border-primary hover:text-primary xl:hidden"
              aria-label={mobileMenuOpen ? "Cerrar menú de administración" : "Abrir menú de administración"}
              aria-expanded={mobileMenuOpen}
              aria-controls={mobileMenuOpen ? "admin-mobile-navigation" : undefined}
              data-testid="button-admin-mobile-menu"
            >
              {mobileMenuOpen ? <X className="h-[17px] w-[17px]" aria-hidden="true" /> : <Menu className="h-[17px] w-[17px]" aria-hidden="true" />}
            </button>
          </div>
        </div>
      </header>

      {mobileMenuOpen && (
        <div className="fixed inset-x-0 bottom-0 top-[calc(3.5rem+env(safe-area-inset-top))] z-[60] xl:hidden">
          <button
            type="button"
            className="absolute inset-0 w-full bg-black/45"
            onClick={() => closeMobileMenu(true)}
            aria-label="Cerrar menú de administración"
          />
          <aside
            id="admin-mobile-navigation"
            ref={mobileMenuDialogRef}
            className="absolute inset-0 flex flex-col overflow-hidden border-t border-border bg-card shadow-2xl"
            role="dialog"
            aria-labelledby="admin-mobile-navigation-title"
            aria-modal="true"
          >
            <div className="flex items-center justify-between border-b border-border px-5 py-4">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.28em] text-primary">Panel privado</p>
                <p id="admin-mobile-navigation-title" className="mt-1 text-sm font-semibold text-foreground">Navegación</p>
              </div>
              <button
                type="button"
                ref={mobileMenuCloseButtonRef}
                onClick={() => closeMobileMenu(true)}
                className="flex h-8 w-8 items-center justify-center border border-border text-muted-foreground hover:border-primary hover:text-primary"
                aria-label="Cerrar menú"
                data-testid="button-close-mobile-navigation"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <AdminNavigation
              location={location}
              routes={visibleRoutes}
              mode="mobile"
              onNavigate={handleMobileNavigation}
            />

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
                Instala el panel desde Sistema → Operación técnica → Instalar app para recibir avisos y abrirlo como una aplicación.
              </p>
            </div>
          </aside>
        </div>
      )}

      {/* ── Breadcrumb bar ─────────────────────────────────────────── */}
      <div className="admin-shell-crumbbar fixed inset-x-0 top-14 z-20 hidden h-9 border-b border-border bg-background/80 backdrop-blur-sm sm:block">
        <div className="mx-auto flex h-full max-w-screen-2xl items-center px-4 sm:px-6">
          <span className="text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
            {activeSection}
          </span>
          <ChevronRight className="mx-2 h-3 w-3 text-muted-foreground/40" />
          <span className="text-[10px] font-medium uppercase tracking-[0.16em] text-primary">
            {activeRoute.label}
          </span>
        </div>
      </div>

      {/* ── Page content ───────────────────────────────────────────── */}
      <main
        ref={mainContentRef}
        tabIndex={-1}
        className="admin-shell-content pt-[calc(3.5rem+env(safe-area-inset-top))] sm:pt-[92px]"
      >
        <div className="admin-shell-workspace min-w-0 px-4 py-5 pb-[calc(7rem+env(safe-area-inset-bottom))] sm:px-6 sm:py-8 sm:pb-8 md:px-10">
          <div className={`mx-auto w-full ${location === "/admin/appointments" ? "max-w-none" : "max-w-6xl"}`}>
            <div className="admin-shell-frame border border-border bg-card/40">
              <nav
                className="admin-shell-pill-nav flex min-w-0 items-center gap-2 overflow-x-auto border-b border-border bg-card/70 px-3 py-3 sm:px-4"
                aria-label="Accesos principales del panel"
                data-testid="admin-shell-pill-navigation"
              >
                {[
                  { href: "/admin", label: "Dashboard" },
                  { href: "/admin/quotes", label: "Cotizaciones" },
                  { href: "/admin/appointments", label: "Visitas" },
                  { href: "/admin/orders", label: "Órdenes" },
                  { href: "/admin/projects", label: "Expedientes" },
                ].map((item) => {
                  const route = visibleRoutes.find((candidate) => candidate.href === item.href);
                  if (!route) return null;
                  const isActive = isActiveAdminRoute(location, item.href);
                  const Icon = route.icon;
                  return (
                    <Button
                      key={item.href}
                      asChild
                      size="sm"
                      variant={isActive ? "default" : "outline"}
                      className="h-8 shrink-0 gap-2 px-3 text-xs"
                    >
                      <Link href={item.href} aria-current={isActive ? "page" : undefined}>
                        <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                        {item.label}
                      </Link>
                    </Button>
                  );
                })}
              </nav>
              <div className="admin-route-surface min-w-0 px-3 py-4 sm:px-5 sm:py-6">
                <div key={location} className="admin-route-transition">
                  {children}
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>

      <nav
        className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-card/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-sm sm:hidden"
        aria-label="Navegación principal móvil"
        data-testid="mobile-bottom-navigation"
      >
        <div
          className="mx-auto grid h-16 max-w-lg"
          style={{ gridTemplateColumns: `repeat(${mobilePrimaryRoutes.length + 1}, minmax(0, 1fr))` }}
        >
          {mobilePrimaryRoutes.map((route) => {
            const Icon = route.icon;
            const isActive = isActiveAdminRoute(location, route.href);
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
                  <Icon className="h-[17px] w-[17px]" aria-hidden="true" />
                </span>
                <span className="max-w-full truncate">{route.mobilePrimaryLabel ?? route.label}</span>
              </Link>
            );
          })}
          <button
            type="button"
            onClick={openMobileMenu}
            className={`flex min-w-0 flex-col items-center justify-center gap-1 px-1 text-[9px] font-bold uppercase tracking-[0.08em] transition-colors ${
              mobileMenuOpen ? "text-primary" : "text-muted-foreground"
            }`}
            aria-label="Abrir más secciones"
            aria-expanded={mobileMenuOpen}
            aria-controls={mobileMenuOpen ? "admin-mobile-navigation" : undefined}
            data-testid="mobile-tab-more"
          >
            <span className={`flex h-7 w-9 items-center justify-center ${mobileMenuOpen ? "bg-primary/[0.12]" : ""}`}>
              <MoreHorizontal className="h-[19px] w-[19px]" aria-hidden="true" />
            </span>
            <span>Más</span>
          </button>
        </div>
      </nav>

      {location !== "/admin" && (
        <div className="pointer-events-none fixed bottom-[calc(8.75rem+env(safe-area-inset-bottom))] right-4 z-[45] flex max-h-[calc(100vh-10rem)] w-[min(360px,calc(100vw-2rem))] flex-col gap-3 overflow-y-auto [&>*]:pointer-events-auto sm:bottom-[5.25rem] sm:right-6 sm:max-h-[calc(100vh-7rem)]">
          <PendingQuotesAlert embedded />
        </div>
      )}
      <AdminAssistant />
      <AdminGlobalSearch
        open={adminSearchOpen}
        onOpenChange={setAdminSearchOpen}
        isFullAdmin={isFullAdmin}
      />
      </div>
      </>
    </AdminAccessProvider>
  );
}
