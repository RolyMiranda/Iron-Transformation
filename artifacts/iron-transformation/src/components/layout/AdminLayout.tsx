import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Link, useLocation } from "wouter";
import { useQueryClient } from "@tanstack/react-query";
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
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@workspace/iron-transformation-design-system/components/ui/sheet";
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
import AdminDesktopSidebar from "@/components/admin/AdminDesktopSidebar";
import RecordDrawer from "@/components/admin/operations/RecordDrawer";
import NewQuoteDialog from "@/components/admin/operations/NewQuoteDialog";
import { OPEN_NEW_QUOTE_EVENT, OPEN_ASSISTANT_EVENT, type QuoteDraftRecord } from "@/lib/adminOperations";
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
  const queryClient = useQueryClient();
  const brand = useBrandSettings();
  const [location, setLocation] = useLocation();
  const [authState, setAuthState] = useState<AuthState>("loading");
  const [adminAccountName, setAdminAccountName] = useState("Administrador");
  const [isMasterAdmin, setIsMasterAdmin] = useState(false);
  const [isFullAdmin, setIsFullAdmin] = useState(false);
  const [isInstaller, setIsInstaller] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [adminSearchOpen, setAdminSearchOpen] = useState(false);
  const [newQuote, setNewQuote] = useState<{ draft?: QuoteDraftRecord } | null>(null);
  useEffect(() => {
    const open = (event: Event) => {
      const draft = event instanceof CustomEvent ? event.detail as QuoteDraftRecord | undefined : undefined;
      setNewQuote({ draft });
    };
    window.addEventListener(OPEN_NEW_QUOTE_EVENT, open);
    return () => window.removeEventListener(OPEN_NEW_QUOTE_EVENT, open);
  }, []);
  const [showConfetti, setShowConfetti] = useState(false);
  const mainContentRef = useRef<HTMLElement | null>(null);
  const previousLocationRef = useRef(location);

  const openMobileMenu = () => setMobileMenuOpen(true);
  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 900px)");
    const close = () => { if(desktop.matches)setMobileMenuOpen(false); };
    desktop.addEventListener("change",close);
    return () => desktop.removeEventListener("change",close);
  }, []);

  const handleMobileNavigation = () => {
    setMobileMenuOpen(false);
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
          const account = payload?.account as "master" | { name?: string; role?: string } | undefined;
          const fullAdmin = account === "master" || account?.role === "admin";
          const installer = account !== "master" && account?.role === "installer";
          setAdminAccountName(account === "master" ? "Administrador" : account?.name?.trim() || "Administrador");
          setIsMasterAdmin(account === "master");
          setIsFullAdmin(fullAdmin);
          setIsInstaller(installer);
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
  }, [setLocation]);

  useEffect(() => {
    if (authState !== "authenticated" || isInstaller) return;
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
  }, [authState, isInstaller]);

  useEffect(() => {
    if (authState === "authenticated" && isInstaller && location !== "/admin/installations") {
      setLocation("/admin/installations");
    }
  }, [authState, isInstaller, location, setLocation]);

  useEffect(() => {
    if (window.sessionStorage.getItem("iron-admin-just-authenticated") !== "1") return;
    window.sessionStorage.removeItem("iron-admin-just-authenticated");
    setShowConfetti(true);
  }, []);

  useEffect(() => {
    if (previousLocationRef.current === location) return;
    previousLocationRef.current = location;
    setMobileMenuOpen(false);
  }, [location]);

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

  const activeRoute = useMemo(() => getActiveAdminRoute(location), [location]);

  const activeSection = activeRoute.section;
  const visibleRoutes = useMemo(
    () => isInstaller
      ? ADMIN_ROUTE_CONFIG.filter((route) => route.href === "/admin/installations")
      : ADMIN_ROUTE_CONFIG.filter((route) => isFullAdmin || !route.masterOnly),
    [isFullAdmin, isInstaller],
  );
  const mobilePrimaryRoutes = useMemo(
    () => visibleRoutes.filter((route) => MOBILE_PRIMARY_ROUTE_HREFS.has(route.href) && (isInstaller || route.href !== "/admin/installations")),
    [visibleRoutes,isInstaller],
  );

  const handleLogout = async () => {
    await fetch(`${BASE}/api/admin/logout`, { method: "POST", credentials: "include" });
    queryClient.clear();
    setLocation("/admin/login");
  };

  const dismissConfetti = () => setShowConfetti(false);

  if (authState === "loading") {
    return (
      <div className="admin-shell flex min-h-dvh items-center justify-center bg-background">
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
  if (isInstaller && location !== "/admin/installations") {
    return (
      <div className="admin-shell flex min-h-dvh items-center justify-center bg-background">
        <p className="text-sm uppercase tracking-widest text-muted-foreground">Abriendo Montajes…</p>
      </div>
    );
  }

  return (
    <AdminAccessProvider isMasterAdmin={isMasterAdmin} isFullAdmin={isFullAdmin}>
      <>
      {!isInstaller && <AdminActivityAlertSound />}
      <div className="admin-shell min-h-dvh bg-sidebar text-foreground">
      <AdminDesktopSidebar
        location={location}
        routes={visibleRoutes}
        accountName={adminAccountName}
        logoUrl={resolveBrandAssetUrl(brand.adminLogoUrl)}
        siteName={brand.siteName}
        onLogout={() => void handleLogout()}
      />
      {/* ── Top Navbar ─────────────────────────────────────────────── */}
      <header data-ops-topbar className="fixed inset-x-0 top-0 z-50 h-[calc(3.5rem+env(safe-area-inset-top))] border-b border-border bg-card pt-[env(safe-area-inset-top)] min-[900px]:left-64">
        <div className="mx-auto flex h-14 min-w-0 max-w-screen-2xl items-center justify-between gap-2 px-3 sm:gap-4 sm:px-6">
          {/* Wordmark */}
          <Link
            href="/admin"
            className="relative z-40 min-w-0 shrink-0 min-[900px]:hidden"
            aria-label="Ir al inicio del panel de administración"
            data-testid="link-admin-logo"
          >
            <img
              src={resolveBrandAssetUrl(brand.adminLogoUrl)}
              alt={brand.siteName}
              className="h-6 w-auto max-w-[6.75rem] object-contain sm:h-7 sm:max-w-[9rem]"
            />
          </Link>

          <div className="relative z-40 min-w-0 flex-1" aria-live="polite">
            <p className="truncate text-sm font-semibold">{activeRoute.label}</p>
          </div>

          {/* Right actions */}
          <div className="relative z-40 flex min-w-0 shrink-0 items-center gap-1 sm:gap-2 lg:ml-auto">
            {false && !isInstaller && location !== "/admin" && (
              <Button
                asChild
                variant="outline"
                size="sm"
                className="h-9 gap-2 px-2 text-xs sm:px-3"
                data-testid="link-admin-dashboard-home"
              >
                <Link href="/admin" aria-label="Volver al dashboard de administración">
                  <LayoutDashboard className="h-4 w-4" aria-hidden="true" />
                  <span className="hidden sm:inline">Dashboard</span>
                </Link>
              </Button>
            )}
            {!isInstaller && <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setAdminSearchOpen(true)}
              className="h-9 gap-2 px-2 text-xs sm:px-3"
              aria-label="Buscar en el panel (Ctrl+K)"
              aria-keyshortcuts="Control+K Meta+K"
              data-testid="button-admin-global-search"
            >
              <Search className="h-4 w-4" aria-hidden="true" />
              <span className="hidden sm:inline">Buscar</span>
              <kbd className="hidden border border-border px-1 py-0.5 font-mono text-xs text-muted-foreground md:inline">⌘K</kbd>
            </Button>}
            {false && !isInstaller && isMasterAdmin && (
              <span className="hidden xl:block">
                <AdminLiveVisitorsWidget />
              </span>
            )}
            {!isInstaller && <AdminNotifications />}
            {!isInstaller && <Button size="sm" className="h-9 text-xs" onClick={() => setNewQuote({})} data-testid="button-new-quote-topbar">+ <span className="hidden sm:inline">Nueva cotización</span><span className="sm:hidden">Nueva</span></Button>}
            <Link
              href="/"
              className="hidden text-xs font-semibold text-muted-foreground transition-colors hover:text-foreground lg:block"
              data-testid="link-exit-admin"
            >
              Sitio público
            </Link>
            <Button
              type="button"
              variant="outline"
              size="icon"
              onClick={() => setMobileMenuOpen((open) => !open)}
              className="h-9 w-9 min-[900px]:hidden"
              aria-label={mobileMenuOpen ? "Cerrar menú de administración" : "Abrir menú de administración"}
              aria-expanded={mobileMenuOpen}
              aria-controls={mobileMenuOpen ? "admin-mobile-navigation" : undefined}
              data-testid="button-admin-mobile-menu"
            >
              {mobileMenuOpen ? <X className="h-[17px] w-[17px]" aria-hidden="true" /> : <Menu className="h-[17px] w-[17px]" aria-hidden="true" />}
            </Button>
          </div>
        </div>
      </header>

      <Sheet open={mobileMenuOpen} onOpenChange={setMobileMenuOpen}>
        <SheetContent
          id="admin-mobile-navigation"
          side="left"
          className="ops-drawer flex h-full flex-col gap-0 overflow-hidden border-r border-border bg-card p-0 min-[900px]:hidden"
          aria-label="Navegación del panel"
        >
          <SheetHeader className="shrink-0 border-b border-border px-5 py-4 pr-12 text-left">
            <p className="text-[10px] font-bold uppercase tracking-[0.28em] text-primary">Panel privado</p>
            <SheetTitle className="mt-1 text-sm font-semibold">Navegación</SheetTitle>
            <SheetDescription className="sr-only">Todas las áreas administrativas disponibles para tu cuenta.</SheetDescription>
          </SheetHeader>
          <AdminNavigation
            location={location}
            routes={visibleRoutes}
            mode="mobile"
            onNavigate={handleMobileNavigation}
            onOpenAssistant={() => {setMobileMenuOpen(false);window.dispatchEvent(new Event(OPEN_ASSISTANT_EVENT));}}
          />
          <div className="shrink-0 border-t border-border px-5 py-4">
            <Button
              type="button"
              variant="ghost"
              onClick={() => void handleLogout()}
              className="flex h-11 w-full justify-start gap-3 rounded-none px-3 text-sm text-muted-foreground hover:bg-secondary hover:text-foreground"
              data-testid="button-mobile-admin-logout"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              <span>Cerrar sesión</span>
            </Button>
            <p className="mt-3 px-3 text-[11px] leading-5 text-muted-foreground">
              Instala el panel desde Sistema → Operación técnica → Instalar app para recibir avisos y abrirlo como una aplicación.
            </p>
          </div>
        </SheetContent>
      </Sheet>

      {/* ── Breadcrumb bar ─────────────────────────────────────────── */}
      <div className="hidden">
        <div className="mx-auto flex h-full max-w-screen-2xl items-center px-4 sm:px-6">
          <span className="text-xs uppercase tracking-wide text-muted-foreground">
            {activeSection}
          </span>
          <ChevronRight className="mx-2 h-3 w-3 text-muted-foreground/40" />
          <span className="text-xs font-medium uppercase tracking-wide text-primary">
            {activeRoute.label}
          </span>
        </div>
      </div>

      {/* ── Page content ───────────────────────────────────────────── */}
      <main
        ref={mainContentRef}
        tabIndex={-1}
        className="admin-shell-content min-h-dvh bg-background pt-[calc(3.5rem+env(safe-area-inset-top))] min-[900px]:ml-64"
      >
        <div
          className="min-w-0 px-4 py-5 pb-[calc(7rem+env(safe-area-inset-bottom))] sm:px-6 sm:py-8 sm:pb-8 md:px-10"
          data-admin-path={location.split("?")[0]}
        >
          <div className={`mx-auto w-full ${location === "/admin/appointments" ? "max-w-none" : "max-w-6xl"}`}>
              <div className="min-w-0">
                <div key={location} className="admin-route-transition">
                  {children}
                </div>
              </div>
          </div>
        </div>
      </main>

      <nav
        className="fixed inset-x-0 bottom-0 z-40 border-t border-sidebar-border bg-sidebar pb-[env(safe-area-inset-bottom)] text-sidebar-foreground sm:hidden"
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
                  isActive ? "text-sidebar-primary" : "text-sidebar-foreground/70"
                }`}
                aria-current={isActive ? "page" : undefined}
                data-testid={`mobile-tab-${route.href.split("/").pop() || "dashboard"}`}
              >
                <span className={`flex h-7 w-9 items-center justify-center ${isActive ? "bg-sidebar-accent" : ""}`}>
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </span>
                <span className="max-w-full truncate">{route.mobilePrimaryLabel ?? route.label}</span>
              </Link>
            );
          })}
          <Button
            type="button"
            variant="ghost"
            onClick={openMobileMenu}
            className={`h-full min-h-0 min-w-0 flex-col justify-center gap-1 rounded-none px-1 py-1 text-xs font-bold uppercase tracking-wide transition-colors hover:bg-sidebar-accent ${
              mobileMenuOpen ? "text-sidebar-primary" : "text-sidebar-foreground/70"
            }`}
            aria-label="Abrir más secciones"
            aria-expanded={mobileMenuOpen}
            aria-controls={mobileMenuOpen ? "admin-mobile-navigation" : undefined}
            data-testid="mobile-tab-more"
          >
            <span className={`flex h-7 w-9 items-center justify-center ${mobileMenuOpen ? "bg-sidebar-accent" : ""}`}>
              <MoreHorizontal className="h-5 w-5" aria-hidden="true" />
            </span>
            <span>Más</span>
          </Button>
        </div>
      </nav>

      {false && !isInstaller && location !== "/admin" && (
        <div className="pointer-events-none fixed bottom-[calc(8.75rem+env(safe-area-inset-bottom))] right-4 z-[45] flex max-h-[calc(100vh-10rem)] w-[min(360px,calc(100vw-2rem))] flex-col gap-3 overflow-y-auto [&>*]:pointer-events-auto sm:bottom-[5.25rem] sm:right-6 sm:max-h-[calc(100vh-7rem)]">
          <PendingQuotesAlert embedded />
        </div>
      )}
      {!isInstaller && <AdminAssistant accountName={adminAccountName} />}
      {!isInstaller && <RecordDrawer/>}
      {!isInstaller && newQuote && (
        <NewQuoteDialog
          key={newQuote.draft ? `${newQuote.draft.id}:${newQuote.draft.updatedAt}` : "manual"}
          draft={newQuote.draft}
          onClose={() => setNewQuote(null)}
        />
      )}
      {!isInstaller && <AdminGlobalSearch
        open={adminSearchOpen}
        onOpenChange={setAdminSearchOpen}
        isFullAdmin={isFullAdmin}
      />}
      </div>
      </>
    </AdminAccessProvider>
  );
}
