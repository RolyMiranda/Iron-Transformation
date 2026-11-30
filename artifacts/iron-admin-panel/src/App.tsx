import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowRight,
  ArrowRightLeft,
  BarChart3,
  Bell,
  Bot,
  Check,
  ChevronRight,
  CircleAlert,
  ClipboardList,
  Image,
  ImageIcon,
  Layers,
  LayoutDashboard,
  Download,
  Lock,
  LockKeyholeOpen,
  LogOut,
  Mail,
  Map,
  Package,
  Plug,
  Search,
  Settings2,
  Share2,
  ShoppingCart,
  Star,
  Target,
  Users,
  UserCog,
  Wrench,
} from "lucide-react";
import AdminLiveVisitorsWidget from "@/components/admin-live-visitors-widget";
import AdminAuthScreen, { AdminAuthLoading } from "@/components/admin-auth-screen";
import OperationsDashboard from "@/components/operations-dashboard";
import QuoteAlertSound from "@/components/quote-alert-sound";
import StoreManagement from "@/components/store-management";
import ShowroomManagement from "@/components/showroom-management";
import DataBackups from "@/components/data-backups";
import ProjectProductionBoard from "@/components/project-production-board";
import AdminUserManagement from "@/components/admin-user-management";
import GateCatalogManagement from "@/components/gate-catalog-management";
import GateDesigner from "@/components/gate-designer";
import SitePageManagement from "@/components/site-page-management";
import SeoAutopilotManagement from "@/components/seo-autopilot-management";
import AdminAssistant from "@/components/admin-assistant";
import QuoteReport from "@/components/quote-report";
import { getAdminSession, logoutAdmin, type AdminAccount } from "@/lib/admin-api";
import ConfettiCelebration from "@/components/confetti-celebration";
import { Button } from "@workspace/iron-transformation-design-system/components/ui/button";
import { Card, CardContent } from "@workspace/iron-transformation-design-system/components/ui/card";

type Section = "Comercial" | "Operaciones" | "Contenido" | "Sistema";
type Severity = "error" | "success" | "info";

type Destination = {
  title: string;
  description: string;
  icon: typeof LayoutDashboard;
  path?: string;
};

type Notification = {
  severity: Severity;
  title: string;
  body: string;
  time: string;
};

const destinations: Record<Section, Destination[]> = {
  Comercial: [
    { title: "Dashboard", description: "Resumen del estudio", icon: LayoutDashboard },
    { title: "Cotizaciones", description: "Responde, da seguimiento y convierte", icon: ClipboardList, path: "/admin/quotes" },
    { title: "Reporte de cotizaciones", description: "Resumen por fechas con contactos y borradores", icon: ClipboardList },
    { title: "Agenda de visitas", description: "Solicitudes, confirmaciones y horarios", icon: ClipboardList, path: "/admin/appointments" },
    { title: "Clientes", description: "Contactos y leads", icon: Users, path: "/admin/customers" },
    { title: "Órdenes", description: "Pedidos de tienda y proyectos", icon: ShoppingCart, path: "/admin/orders" },
    { title: "Ornamentos mayoristas", description: "Catálogo, pedidos pagados y cola de fabricación", icon: ShoppingCart, path: "/admin/wholesale" },
    { title: "Secretaria IA", description: "Llamadas, nuevos leads y borradores revisables", icon: Bot, path: "/admin/laura" },
    { title: "Reseñas", description: "Solicitudes, respuestas y reputación", icon: Star, path: "/admin/reviews" },
    { title: "Publicaciones de trabajos", description: "Instalaciones reales y publicaciones en Google Business", icon: Map, path: "/admin/completed-projects" },
    { title: "Analítica", description: "Adquisición, cotizaciones y conversiones", icon: BarChart3, path: "/admin/analytics" },
    { title: "Radar de Obras", description: "Permisos de construcción y contratistas", icon: Map, path: "/admin/radar" },
    { title: "Marketing por correo", description: "Campañas y contactos suscritos", icon: Mail, path: "/admin/email-marketing" },
    { title: "Google Ads", description: "Anuncios y llamadas registradas", icon: Target, path: "/admin/google-ads" },
  ],
  Operaciones: [
    { title: "Centro de operaciones", description: "Producción, productos y catálogo", icon: LayoutDashboard },
    { title: "Expedientes", description: "Tabla central de producción", icon: ClipboardList },
    { title: "Productos", description: "Catálogo activo", icon: Package },
    { title: "Catálogo de portones", description: "Diseños y detalles técnicos", icon: Wrench },
    { title: "Diseñador CAD", description: "Planos paramétricos y exportación DXF", icon: Wrench },
  ],
  Contenido: [
    { title: "Diapositivas", description: "Hero principal", icon: Layers },
    { title: "Galería de inicio", description: "Trabajos recientes", icon: ImageIcon },
    { title: "Showroom virtual", description: "Escenas, puntos interactivos y publicación", icon: ImageIcon },
    { title: "Páginas del sitio", description: "Portadas de servicios", icon: ImageIcon },
    { title: "Portafolio", description: "Trabajos publicados", icon: Image },
    { title: "SEO", description: "Metadata y sitemap", icon: Search },
    { title: "Redes sociales", description: "Links y perfiles", icon: Share2 },
    { title: "Redirecciones", description: "301 y canónicas", icon: ArrowRightLeft },
  ],
  Sistema: [
    { title: "Usuarios y acceso", description: "Administradores y editores", icon: UserCog },
    { title: "Configuración de APIs", description: "Credenciales y conexión de Google Business Profile", icon: Settings2, path: "/admin/api-configuration#google-business-profile" },
    { title: "Mantenimiento", description: "Estado del sitio", icon: Wrench },
    { title: "Conexiones", description: "Integraciones activas", icon: Plug },
    { title: "Copias de seguridad", description: "Exporta y restaura datos", icon: Download },
  ],
};

const SUPER_ADMIN_ONLY_DESTINATIONS = new Set([
  "Google Ads",
  "Configuración de APIs",
  "Mantenimiento",
  "Conexiones",
  "Copias de seguridad",
  "Diseñador CAD",
]);

const initialNotifications: Notification[] = [
  {
    severity: "success",
    title: "Nueva cotización",
    body: "Carlos Méndez solicitó cotización para Railing en Tampa",
    time: "hace 12 min",
  },
  {
    severity: "info",
    title: "Nueva pregunta en el chat",
    body: "Can you give me a quote for a driveway gate?",
    time: "hace 1 hora",
  },
];

const severityStyles: Record<Severity, { border: string; icon: string; label: string }> = {
  error: { border: "border-[#b84b43]", icon: "text-[#d4776f]", label: "Requiere atención" },
  success: { border: "border-[#6d9a73]", icon: "text-[#8fba93]", label: "Completado" },
  info: { border: "border-[#c9a66b]", icon: "text-[#c9a66b]", label: "Información" },
};

function App() {
  const [authState, setAuthState] = useState<"loading" | "authenticated" | "unauthenticated">("loading");
  const [adminAccount, setAdminAccount] = useState<AdminAccount | null>(null);
  const [authNotice, setAuthNotice] = useState("");
  const [loggingOut, setLoggingOut] = useState(false);
  const [section, setSection] = useState<Section>("Comercial");
  const [currentPage, setCurrentPage] = useState("Dashboard");
  const [notifications, setNotifications] = useState(initialNotifications);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [locked, setLocked] = useState(false);
  const [feedback, setFeedback] = useState("Listo para operar");
  const [showConfetti, setShowConfetti] = useState(false);

  useEffect(() => {
    let active = true;
    void getAdminSession()
      .then((session) => {
        if (!active) return;
        if (session?.account !== "master" && session?.account.role === "installer") {
          window.location.replace("/admin/installations");
          return;
        }
        setAdminAccount(session?.account ?? null);
        setAuthState(session ? "authenticated" : "unauthenticated");
      })
      .catch(() => {
        if (active) {
          setAdminAccount(null);
          setAuthState("unauthenticated");
        }
      });
    return () => {
      active = false;
    };
  }, []);

  const hasFullAdminAccess = adminAccount === "master" || adminAccount?.role === "admin";
  const isInstallerAccount = adminAccount !== "master" && adminAccount?.role === "installer";
  const visibleDestinations = useMemo(() => {
    if (isInstallerAccount) return { Comercial: [], Operaciones: [], Contenido: [], Sistema: [] };
    if (hasFullAdminAccess) return destinations;

    return {
      Comercial: destinations.Comercial.filter(
        (destination) => !SUPER_ADMIN_ONLY_DESTINATIONS.has(destination.title),
      ),
      Operaciones: destinations.Operaciones,
      Contenido: destinations.Contenido.filter(
        (destination) => !SUPER_ADMIN_ONLY_DESTINATIONS.has(destination.title),
      ),
      Sistema: [],
    };
  }, [adminAccount, hasFullAdminAccess, isInstallerAccount]);

  const visibleSections = useMemo(
    () => (Object.keys(visibleDestinations) as Section[]).filter(
      (item) => visibleDestinations[item].length > 0,
    ),
    [visibleDestinations],
  );

  useEffect(() => {
    const sectionDestinations = visibleDestinations[section];
    if (!sectionDestinations?.length) {
      const fallbackSection = visibleSections[0];
      if (!fallbackSection) return;
      setSection(fallbackSection);
      setCurrentPage(visibleDestinations[fallbackSection][0].title);
      return;
    }
    if (!sectionDestinations.some((destination) => destination.title === currentPage)) {
      setCurrentPage(sectionDestinations[0].title);
    }
  }, [currentPage, section, visibleDestinations, visibleSections]);

  const currentDestination = useMemo(
    () => visibleDestinations[section]?.find((destination) => destination.title === currentPage),
    [currentPage, section, visibleDestinations],
  );

  const chooseSection = (nextSection: Section) => {
    if (!visibleDestinations[nextSection]?.length) return;
    setSection(nextSection);
    setCurrentPage(visibleDestinations[nextSection][0].title);
    setFeedback(`Centro de ${nextSection.toLowerCase()} activo`);
  };

  const chooseDestination = (destination: Destination) => {
    if (destination.path) {
      window.location.assign(destination.path);
      return;
    }
    setCurrentPage(destination.title);
    setFeedback(`${destination.title} seleccionado`);
  };

  const navigateFromDashboard = (destination: string) => {
    const targetSection = (Object.keys(visibleDestinations) as Section[]).find(
      (item) => visibleDestinations[item].some((entry) => entry.title === destination),
    );
    const target = targetSection
      ? visibleDestinations[targetSection].find((item) => item.title === destination)
      : undefined;
    if (!target || !targetSection) return;
    setSection(targetSection);
    chooseDestination(target);
  };

  const toggleLock = () => {
    const nextLocked = !locked;
    setLocked(nextLocked);
    setFeedback(nextLocked ? "Panel bloqueado" : "Panel desbloqueado");
  };

  const handleExit = async () => {
    setLoggingOut(true);
    setNotificationsOpen(false);
    try {
      await logoutAdmin();
      setAuthNotice("");
      setAuthState("unauthenticated");
    } catch {
      setFeedback("No se pudo cerrar sesión");
    } finally {
      setLoggingOut(false);
    }
  };

  const handleSessionExpired = useCallback(() => {
    setAuthNotice("Tu sesión administrativa expiró. Inicia sesión nuevamente.");
    setAuthState("unauthenticated");
  }, []);

  const dismissConfetti = useCallback(() => setShowConfetti(false), []);

  if (authState === "loading") return <AdminAuthLoading />;
  if (authState === "unauthenticated") {
    return (
      <AdminAuthScreen
        notice={authNotice || undefined}
        onAuthenticated={() => {
          void getAdminSession()
            .then((session) => {
              if (!session) {
                setAuthNotice("No se pudo comprobar la sesión administrativa.");
                setAdminAccount(null);
                setAuthState("unauthenticated");
                return;
              }
              setAdminAccount(session.account);
              if (session.account !== "master" && session.account.role === "installer") {
                setSection("Operaciones");
                setCurrentPage("Montajes");
              } else if (session.account !== "master") {
                setSection("Comercial");
                setCurrentPage("Dashboard");
              }
              setAuthNotice("");
              setAuthState("authenticated");
              setShowConfetti(true);
            })
            .catch(() => {
              setAuthNotice("No se pudo comprobar la sesión administrativa.");
              setAdminAccount(null);
              setAuthState("unauthenticated");
            });
        }}
      />
    );
  }

  return (
    <>
      {(adminAccount === "master" || adminAccount?.role !== "installer") && <QuoteAlertSound />}
      {showConfetti && adminAccount !== "master" && adminAccount?.role !== "installer" && <ConfettiCelebration onDone={dismissConfetti} />}
      <div className="dark admin-noise relative min-h-[100dvh] overflow-hidden bg-background text-foreground">
      <div className="admin-grid pointer-events-none absolute inset-x-0 top-14 h-[520px] opacity-70" aria-hidden="true" />

      <header className="fixed inset-x-0 top-0 z-30 h-[58px] border-b border-[#38342e] bg-[#1a1714]/95 backdrop-blur-sm">
        <div className="mx-auto flex h-full max-w-[1160px] items-center justify-between gap-2 px-3 sm:gap-3 sm:px-7">
          <div className="shrink-0">
            <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-[#f4ede3] sm:text-[13px] sm:tracking-[0.2em]">
              Iron Transformation
            </p>
            <p className="mt-0.5 hidden font-mono text-[8px] uppercase tracking-[0.18em] text-[#716a5f] sm:block">
              Operations cockpit
            </p>
          </div>

          <nav className="min-w-0" aria-label="Secciones principales">
            <label className="sr-only" htmlFor="mobile-admin-section">Sección de administración</label>
            <select
              id="mobile-admin-section"
              value={section}
              onChange={(event) => chooseSection(event.target.value as Section)}
              className="h-8 w-[112px] border border-[#38342e] bg-[#242321] px-2 text-[9px] font-bold uppercase tracking-[0.08em] text-[#c9a66b] sm:hidden"
              data-testid="select-mobile-section"
            >
              {visibleSections.map((item) => <option key={item} value={item}>{item}</option>)}
            </select>
            <div className="hidden h-full items-center gap-0.5 sm:flex sm:gap-1">
              {visibleSections.map((item) => (
                <button
                  key={item}
                  type="button"
                  data-testid={`button-section-${item.toLowerCase()}`}
                  onClick={() => chooseSection(item)}
                  className={`whitespace-nowrap rounded-full px-2.5 py-1.5 text-[9px] font-bold uppercase tracking-[0.12em] transition-colors sm:px-4 sm:text-[10px] sm:tracking-[0.16em] lg:px-5 lg:tracking-[0.2em] ${
                    section === item
                      ? "bg-[#c9a66b] text-[#1a1714]"
                      : "text-[#8a8070] hover:bg-[#242321] hover:text-[#f4ede3]"
                  }`}
                  aria-current={section === item ? "page" : undefined}
                >
                  {item}
                </button>
              ))}
            </div>
          </nav>

          <div className="relative flex shrink-0 items-center gap-1 sm:gap-3">
            {hasFullAdminAccess && (
              <button
                type="button"
                data-testid="button-users-access"
                onClick={() => {
                  setSection("Sistema");
                  setCurrentPage("Usuarios y acceso");
                  setFeedback("Gestión de usuarios activa");
                }}
                className="flex h-8 items-center gap-1.5 border border-[#c9a66b]/60 px-2.5 text-[9px] font-bold uppercase tracking-[0.12em] text-[#c9a66b] transition-colors hover:bg-[#292722] sm:px-3"
                title="Agregar y editar usuarios"
              >
                <UserCog className="h-3.5 w-3.5" strokeWidth={1.8} />
                <span className="hidden sm:inline">Usuarios</span>
              </button>
            )}
            {!isInstallerAccount && <AdminLiveVisitorsWidget onSessionExpired={handleSessionExpired} />}
            {!isInstallerAccount && <button
              type="button"
              data-testid="button-notifications"
              onClick={() => setNotificationsOpen((open) => !open)}
              className="relative flex h-8 w-8 items-center justify-center text-[#8a8070] transition-colors hover:text-[#f4ede3]"
              aria-label={notificationsOpen ? "Cerrar notificaciones" : "Abrir notificaciones"}
              aria-expanded={notificationsOpen}
              aria-controls="notifications-panel"
            >
              <Bell className="h-[17px] w-[17px]" strokeWidth={1.8} />
              {notifications.length > 0 && (
                <span className="absolute right-0 top-0 flex h-3.5 min-w-3.5 items-center justify-center rounded-full bg-[#b84b43] px-1 text-[8px] font-bold text-[#f4ede3]" aria-label={`${notifications.length} notificaciones sin leer`}>
                  {notifications.length}
                </span>
              )}
            </button>}
            <button
              type="button"
              data-testid="button-exit"
              onClick={() => void handleExit()}
              disabled={loggingOut}
              aria-label={loggingOut ? "Cerrando sesión" : "Salir"}
              title={loggingOut ? "Cerrando sesión" : "Salir"}
              className="flex items-center gap-1.5 text-[9px] font-semibold uppercase tracking-[0.12em] text-[#8a8070] hover:text-[#f4ede3] disabled:cursor-wait disabled:opacity-50 sm:text-[10px] sm:tracking-[0.18em]"
            >
              <LogOut className="h-3.5 w-3.5 sm:hidden" strokeWidth={1.8} />
              <span className="hidden sm:inline">{loggingOut ? "Cerrando..." : "Salir"}</span>
            </button>
            {!isInstallerAccount && <button
              type="button"
              data-testid="button-lock"
              onClick={toggleLock}
              className={`flex h-8 w-8 items-center justify-center border transition-colors ${
                locked ? "border-[#c9a66b] bg-[#292722] text-[#c9a66b]" : "border-[#38342e] text-[#8a8070] hover:text-[#f4ede3]"
              }`}
              aria-label={locked ? "Desbloquear panel" : "Bloquear panel"}
              aria-pressed={locked}
              title={locked ? "Panel bloqueado" : "Bloquear panel"}
            >
              {locked ? <Lock className="h-[15px] w-[15px]" strokeWidth={1.8} /> : <LockKeyholeOpen className="h-[15px] w-[15px]" strokeWidth={1.8} />}
            </button>}

            {!isInstallerAccount && notificationsOpen && (
              <div
                id="notifications-panel"
                data-testid="panel-notifications"
                role="dialog"
                aria-label="Notificaciones"
                className="absolute right-0 top-11 w-[min(370px,calc(100vw-2rem))] overflow-hidden border border-[#38342e] bg-[#242321] shadow-2xl shadow-black/40"
              >
                <div className="flex items-center justify-between border-b border-[#38342e] px-4 py-3.5">
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#f4ede3]">Notificaciones</p>
                    <p className="mt-1 text-[11px] text-[#8a8070]">{notifications.length} sin leer</p>
                  </div>
                  {notifications.length > 0 && (
                    <button
                      type="button"
                      data-testid="button-mark-all-read"
                      onClick={() => setNotifications([])}
                      className="text-[10px] font-medium text-[#c9a66b] hover:text-[#f4ede3]"
                    >
                      Marcar todo leído
                    </button>
                  )}
                </div>
                {notifications.length === 0 ? (
                  <div className="px-5 py-10 text-center">
                    <Check className="mx-auto h-5 w-5 text-[#6d9a73]" strokeWidth={1.5} />
                    <p className="mt-3 text-xs text-[#8a8070]" data-testid="text-notifications-empty">Todo al día. No hay notificaciones nuevas.</p>
                  </div>
                ) : (
                  <div>
                    {notifications.map((notification, index) => {
                      const styles = severityStyles[notification.severity];
                      return (
                        <div
                          key={notification.title}
                          data-testid={`notification-${index}`}
                          className={`border-l-2 px-4 py-3.5 ${styles.border} ${index > 0 ? "border-t border-t-[#38342e]" : ""}`}
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex items-center gap-2">
                              <CircleAlert className={`h-3.5 w-3.5 ${styles.icon}`} strokeWidth={1.8} />
                              <p className="text-xs font-semibold text-[#f4ede3]">{notification.title}</p>
                            </div>
                            <span className="shrink-0 font-mono text-[9px] text-[#8a8070]">{notification.time}</span>
                          </div>
                          <p className="mt-1 pl-5 text-[11px] leading-4 text-[#8a8070]">{notification.body}</p>
                          <p className={`mt-2 pl-5 text-[9px] font-bold uppercase tracking-[0.14em] ${styles.icon}`}>{styles.label}</p>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </header>

      <div className="fixed inset-x-0 top-[58px] z-20 h-9 border-b border-[#38342e] bg-[#1e1b18]/95">
        <div className="mx-auto flex h-full max-w-[1160px] items-center px-4 font-mono text-[9px] uppercase tracking-[0.16em] sm:px-7 sm:text-[10px]">
          <span className="text-[#8a8070]" data-testid="text-breadcrumb-section">{section}</span>
          <ChevronRight className="mx-2 h-3 w-3 text-[#5d574e]" />
          <span className="font-bold text-[#c9a66b]" data-testid="text-breadcrumb-destination">
            {section === "Comercial" && currentPage === "Dashboard" ? "Resumen comercial" : currentPage}
          </span>
        </div>
      </div>

      <main
        key={`${section}:${currentPage}`}
        className={`admin-panel-route-enter relative mx-auto px-4 pb-16 pt-[142px] sm:px-7 ${currentPage === "Dashboard" ? "max-w-6xl" : "max-w-[920px]"}`}
      >
        <div className={currentPage === "Dashboard" ? "rounded-xl border border-border bg-card p-4 shadow-sm sm:p-6" : ""}>
        <div className={`flex items-end justify-between gap-4 ${currentPage === "Dashboard" ? "mb-4" : "mb-9 sm:mb-11"}`}>
          <div>
            <p className="mb-2 font-mono text-[9px] font-bold uppercase tracking-[0.2em] text-primary">
              {section === "Comercial" && currentPage === "Dashboard"
                ? "Centro comercial"
                : `Centro de ${section.toLowerCase()}`}
            </p>
            <h1 className={`${currentPage === "Dashboard" ? "text-2xl sm:text-3xl" : "text-[32px] sm:text-[40px]"} font-medium tracking-tight text-foreground`} data-testid="text-section-heading">
              {section === "Comercial" && currentPage === "Dashboard"
                ? "Comercial"
                : currentPage === "Dashboard" ? "Dashboard" : currentPage === "Montajes" ? "Montajes" : section}
            </h1>
            <p className={`max-w-md text-sm leading-5 text-muted-foreground ${currentPage === "Dashboard" ? "mt-1" : "mt-3 leading-6"}`}>
              {currentPage === "Dashboard"
                ? "Oportunidades, clientes, visitas y seguimiento de ventas en un solo lugar."
                : "Selecciona un destino para continuar con las operaciones del estudio."}
            </p>
          </div>
          <div className="hidden text-right sm:block">
            <p className="font-mono text-xs uppercase tracking-wide text-muted-foreground">Estado de sesión</p>
            <p className="mt-2 flex items-center justify-end gap-2 text-xs uppercase tracking-wide text-primary" data-testid="status-feedback">
              <span className={`h-1.5 w-1.5 rounded-full ${locked ? "bg-primary" : "bg-chart-3"}`} />
              {locked ? "Protegido" : feedback}
            </p>
          </div>
        </div>

        {currentPage === "Dashboard" ? (
          <>
            <OperationsDashboard onNavigate={navigateFromDashboard} onSessionExpired={handleSessionExpired} />
            {section === "Comercial" && (
              <section className="mt-4" aria-labelledby="commercial-shortcuts-title" data-testid="section-commercial-shortcuts">
                <Card className="border-border bg-card shadow-none">
                  <CardContent className="p-3 sm:px-4">
                    <div className="mb-2 flex items-center justify-between gap-3">
                      <div>
                        <h2 id="commercial-shortcuts-title" className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                          Navegación rápida
                        </h2>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          Herramientas comerciales
                        </p>
                      </div>
                      <ArrowRight className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                    </div>
                    <div className="flex gap-2 overflow-x-auto pb-1" role="group" aria-label="Accesos comerciales">
                      {visibleDestinations.Comercial
                        .filter((destination) => destination.title !== "Dashboard")
                        .map((destination) => {
                          const Icon = destination.icon;
                          return (
                            <Button
                              key={destination.title}
                              type="button"
                              variant="outline"
                              onClick={() => chooseDestination(destination)}
                              className="min-h-9 shrink-0 rounded-full px-3"
                              title={destination.description}
                              aria-label={`${destination.title}: ${destination.description}`}
                              data-testid={`button-commercial-destination-${destination.title.toLowerCase().replaceAll(" ", "-")}`}
                            >
                              <Icon className="h-4 w-4 text-primary" strokeWidth={1.6} aria-hidden="true" />
                              <span className="text-xs font-medium">{destination.title}</span>
                            </Button>
                          );
                        })}
                    </div>
                  </CardContent>
                </Card>
              </section>
            )}
          </>
        ) : currentPage === "Secretaria IA" ? (
          <AdminAssistant onSessionExpired={handleSessionExpired} />
        ) : currentPage === "Reporte de cotizaciones" ? (
          <QuoteReport onSessionExpired={handleSessionExpired} />
        ) : currentPage === "Productos" ? (
          <StoreManagement onSessionExpired={handleSessionExpired} />
        ) : currentPage === "Copias de seguridad" ? (
          <DataBackups onSessionExpired={handleSessionExpired} />
        ) : currentPage === "Expedientes" ? (
          <ProjectProductionBoard onSessionExpired={handleSessionExpired} />
        ) : currentPage === "Usuarios y acceso" ? (
          <AdminUserManagement onSessionExpired={handleSessionExpired} />
        ) : currentPage === "Catálogo de portones" ? (
          <GateCatalogManagement onSessionExpired={handleSessionExpired} />
        ) : currentPage === "Diseñador CAD" && hasFullAdminAccess ? (
          <GateDesigner onSessionExpired={handleSessionExpired} />
        ) : currentPage === "Páginas del sitio" ? (
          <SitePageManagement onSessionExpired={handleSessionExpired} />
        ) : currentPage === "Showroom virtual" ? (
          <ShowroomManagement
            onSessionExpired={handleSessionExpired}
            canPublish={hasFullAdminAccess}
            onOpenProducts={() => { setSection("Operaciones"); setCurrentPage("Productos"); }}
            onOpenQuotes={() => window.location.assign("/admin/quotes")}
          />
        ) : currentPage === "SEO" ? (
          <SeoAutopilotManagement onSessionExpired={handleSessionExpired} />
        ) : (
          <div className={`grid gap-2.5 ${section === "Sistema" ? "grid-cols-1 sm:grid-cols-3" : "grid-cols-1 sm:grid-cols-2 md:grid-cols-3"}`} data-testid="grid-destinations">
            {visibleDestinations[section].map((destination, index) => {
              const Icon = destination.icon;
              const active = currentDestination?.title === destination.title;
              return (
                <button
                  key={destination.title}
                  type="button"
                  data-testid={`card-destination-${destination.title.toLowerCase().replaceAll(" ", "-")}`}
                  onClick={() => chooseDestination(destination)}
                  className={`admin-card-enter group relative min-h-[150px] border p-5 text-left transition-[transform,border-color,background-color] duration-200 hover:-translate-y-1 hover:border-[#c9a66b]/60 ${
                    active ? "border-[#c9a66b]/60 bg-[#292722]" : "border-[#38342e] bg-[#242321]"
                  }`}
                  style={{ animationDelay: `${index * 35}ms` }}
                  aria-pressed={active}
                >
                  <Icon className={`h-5 w-5 ${active ? "text-[#c9a66b]" : "text-[#8a8070] group-hover:text-[#c9a66b]"}`} strokeWidth={1.55} />
                  <span className="mt-8 block text-[13px] font-semibold text-[#f4ede3]">{destination.title}</span>
                  <span className="mt-1 block text-[11px] text-[#8a8070]">{destination.description}</span>
                  {active ? (
                    <Check className="absolute bottom-5 right-5 h-4 w-4 text-[#c9a66b]" strokeWidth={1.6} aria-label="Seleccionado" />
                  ) : (
                    <ArrowRight className="absolute bottom-5 right-5 h-4 w-4 text-[#5d574e] transition-transform group-hover:translate-x-1 group-hover:text-[#c9a66b]" strokeWidth={1.5} />
                  )}
                </button>
              );
            })}
          </div>
        )}

        <div className="mt-12 flex flex-col items-center justify-between gap-3 border-t border-[#38342e]/70 pt-5 sm:flex-row">
          <p className="font-mono text-[9px] uppercase tracking-[0.18em] text-[#5d574e]" data-testid="text-preview-note">
            Vista previa · entorno local
          </p>
          <p className="font-mono text-[9px] uppercase tracking-[0.16em] text-[#5d574e]">
            {locked ? "Acceso protegido" : "Sesión de operaciones activa"}
          </p>
        </div>
        </div>
      </main>

      </div>
    </>
  );
}

export default App;
