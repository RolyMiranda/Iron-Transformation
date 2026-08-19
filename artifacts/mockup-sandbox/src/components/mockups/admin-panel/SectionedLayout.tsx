import { useState } from "react";
import {
  ArrowRight,
  ArrowRightLeft,
  BarChart3,
  Bell,
  ChevronRight,
  ClipboardList,
  Image,
  ImageIcon,
  Layers,
  LayoutDashboard,
  Lock,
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
  Wrench,
} from "lucide-react";

type Section = "Negocio" | "Contenido" | "Sistema";

type Destination = {
  title: string;
  description: string;
  icon: typeof LayoutDashboard;
};

const destinations: Record<Section, Destination[]> = {
  Negocio: [
    { title: "Dashboard", description: "Resumen del estudio", icon: LayoutDashboard },
    { title: "Cotizaciones", description: "Responde y convierte", icon: ClipboardList },
    { title: "Órdenes", description: "Producción y entrega", icon: ShoppingCart },
    { title: "Clientes", description: "Contactos y leads", icon: Users },
    { title: "Productos", description: "Catálogo activo", icon: Package },
    { title: "Portafolio", description: "Trabajos publicados", icon: Image },
    { title: "Mapa de trabajos", description: "Instalaciones reales", icon: Map },
    { title: "Reseñas", description: "Solicitudes y campañas", icon: Star },
    { title: "Analítica", description: "Métricas de adquisición", icon: BarChart3 },
  ],
  Contenido: [
    { title: "Diapositivas", description: "Hero principal", icon: Layers },
    { title: "Galería de inicio", description: "Recent work", icon: ImageIcon },
    { title: "SEO", description: "Metadata y sitemap", icon: Search },
    { title: "Redes sociales", description: "Links y perfiles", icon: Share2 },
    { title: "Redirecciones", description: "301 y canónicas", icon: ArrowRightLeft },
    { title: "Marketing por correo", description: "Campañas", icon: Mail },
    { title: "Google Ads", description: "Laboratorio de anuncios", icon: Target },
  ],
  Sistema: [
    { title: "Configuración de APIs", description: "Llaves y servicios", icon: Settings2 },
    { title: "Mantenimiento", description: "Estado del sitio", icon: Wrench },
    { title: "Conexiones", description: "Integraciones activas", icon: Plug },
  ],
};

type Notification = {
  severity: "error" | "success" | "info";
  title: string;
  body: string;
  time: string;
};

const initialNotifications: Notification[] = [
  {
    severity: "error",
    title: "SMS no enviado",
    body: "No se pudo enviar un SMS al número terminado en 2316",
    time: "hace 5 min",
  },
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

export function SectionedLayout() {
  const [section, setSection] = useState<Section>("Negocio");
  const [currentPage, setCurrentPage] = useState("Dashboard");
  const [notifications, setNotifications] = useState(initialNotifications);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [lockEnabled, setLockEnabled] = useState(false);
  const [feedback, setFeedback] = useState("");

  const chooseSection = (nextSection: Section) => {
    setSection(nextSection);
    setCurrentPage(destinations[nextSection][0].title);
    setFeedback("");
  };

  const chooseDestination = (destination: Destination) => {
    setCurrentPage(destination.title);
    setFeedback(`${destination.title} seleccionado`);
  };

  const handleExit = () => {
    setFeedback("La sesión de vista previa permanecería abierta");
  };

  return (
    <div className="min-h-screen bg-[#1a1714] text-[#f4ede3]">
      <header className="fixed inset-x-0 top-0 z-30 h-14 border-b border-[#38342e] bg-[#1a1714]">
        <div className="mx-auto flex h-full max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
          <div className="shrink-0 text-[13px] font-semibold uppercase tracking-[0.22em] text-[#f4ede3]">
            Iron Transformation
          </div>

          <nav className="flex h-full items-center gap-1" aria-label="Secciones">
            {(Object.keys(destinations) as Section[]).map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => chooseSection(item)}
                className={`rounded-full px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.2em] transition-colors sm:px-5 ${
                  section === item
                    ? "bg-[#c9a66b] text-[#1a1714]"
                    : "text-[#8a8070] hover:bg-[#242321] hover:text-[#f4ede3]"
                }`}
                aria-current={section === item ? "page" : undefined}
              >
                {item}
              </button>
            ))}
          </nav>

          <div className="relative flex shrink-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setNotificationsOpen((open) => !open)}
              className="relative flex h-8 w-8 items-center justify-center text-[#8a8070] transition-colors hover:text-[#f4ede3]"
              aria-label="Abrir notificaciones"
              aria-expanded={notificationsOpen}
            >
              <Bell className="h-[17px] w-[17px]" strokeWidth={1.8} />
              {notifications.length > 0 && (
                <span className="absolute right-0 top-0 flex h-3.5 min-w-3.5 items-center justify-center rounded-full bg-[#b84b43] px-1 text-[8px] font-bold text-[#f4ede3]">
                  {notifications.length}
                </span>
              )}
            </button>
            <button type="button" onClick={handleExit} className="hidden text-[10px] font-semibold uppercase tracking-[0.18em] text-[#8a8070] hover:text-[#f4ede3] sm:block">
              Salir
            </button>
            <button
              type="button"
              onClick={() => {
                setLockEnabled((locked) => !locked);
                setFeedback(lockEnabled ? "Panel desbloqueado" : "Panel bloqueado");
              }}
              className={`flex h-8 w-8 items-center justify-center border transition-colors ${
                lockEnabled ? "border-[#c9a66b] text-[#c9a66b]" : "border-[#38342e] text-[#8a8070] hover:text-[#f4ede3]"
              }`}
              aria-label={lockEnabled ? "Desbloquear panel" : "Bloquear panel"}
            >
              <Lock className="h-[15px] w-[15px]" strokeWidth={1.8} />
            </button>

            {notificationsOpen && (
              <div className="absolute right-0 top-11 w-[min(360px,calc(100vw-2rem))] border border-[#38342e] bg-[#242321] shadow-2xl shadow-black/30">
                <div className="flex items-center justify-between border-b border-[#38342e] px-4 py-3">
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#f4ede3]">Notificaciones</p>
                    <p className="mt-1 text-[11px] text-[#8a8070]">{notifications.length} sin leer</p>
                  </div>
                  {notifications.length > 0 && (
                    <button type="button" onClick={() => setNotifications([])} className="text-[10px] font-medium text-[#c9a66b] hover:text-[#f4ede3]">
                      Marcar todo leído
                    </button>
                  )}
                </div>
                {notifications.length === 0 ? (
                  <div className="px-5 py-8 text-center text-xs text-[#8a8070]">Todo al día. No hay notificaciones nuevas.</div>
                ) : (
                  <div>
                    {notifications.map((notification) => (
                      <div key={notification.title} className={`border-l-2 px-4 py-3 ${notification.severity === "error" ? "border-[#b84b43]" : notification.severity === "success" ? "border-[#6d9a73]" : "border-[#c9a66b]"}`}>
                        <div className="flex items-start justify-between gap-3">
                          <p className="text-xs font-semibold text-[#f4ede3]">{notification.title}</p>
                          <span className="shrink-0 text-[10px] text-[#8a8070]">{notification.time}</span>
                        </div>
                        <p className="mt-1 text-[11px] leading-4 text-[#8a8070]">{notification.body}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </header>

      <div className="fixed inset-x-0 top-14 z-20 h-9 border-b border-[#38342e] bg-[#1e1b18]">
        <div className="mx-auto flex h-full max-w-7xl items-center px-4 text-[10px] uppercase tracking-[0.16em] sm:px-6">
          <span className="text-[#8a8070]">{section}</span>
          <ChevronRight className="mx-2 h-3 w-3 text-[#5d574e]" />
          <span className="font-medium text-[#c9a66b]">{currentPage}</span>
        </div>
      </div>

      <main className="mx-auto max-w-5xl px-4 pb-12 pt-28 sm:px-6">
        <div className="mb-10 flex items-end justify-between gap-6">
          <div>
            <p className="mb-3 text-[10px] font-bold uppercase tracking-[0.28em] text-[#c9a66b]">Centro de {section.toLowerCase()}</p>
            <h1 className="text-3xl font-medium tracking-[-0.03em] text-[#f4ede3] sm:text-4xl">{section}</h1>
            <p className="mt-3 max-w-md text-sm leading-6 text-[#8a8070]">Selecciona un destino para continuar con las operaciones del estudio.</p>
          </div>
          {feedback && <p className="hidden text-right text-[10px] uppercase tracking-[0.14em] text-[#c9a66b] sm:block">{feedback}</p>}
        </div>

        <div className={`grid gap-3 ${section === "Sistema" ? "grid-cols-1 md:grid-cols-3" : "grid-cols-1 sm:grid-cols-2 md:grid-cols-3"}`}>
          {destinations[section].map((destination) => {
            const Icon = destination.icon;
            const active = currentPage === destination.title;
            return (
              <button
                key={destination.title}
                type="button"
                onClick={() => chooseDestination(destination)}
                className={`group relative min-h-[154px] border p-5 text-left transition-transform duration-200 hover:-translate-y-1 hover:border-[#c9a66b]/40 ${
                  active ? "border-[#c9a66b]/60 bg-[#292722]" : "border-[#38342e] bg-[#242321]"
                }`}
              >
                <Icon className={`h-5 w-5 ${active ? "text-[#c9a66b]" : "text-[#8a8070] group-hover:text-[#c9a66b]"}`} strokeWidth={1.6} />
                <span className="mt-8 block text-sm font-semibold text-[#f4ede3]">{destination.title}</span>
                <span className="mt-1 block text-xs text-[#8a8070]">{destination.description}</span>
                <ArrowRight className="absolute bottom-5 right-5 h-4 w-4 text-[#5d574e] transition-transform group-hover:translate-x-1 group-hover:text-[#c9a66b]" strokeWidth={1.5} />
              </button>
            );
          })}
        </div>

        <p className="mt-12 text-center text-[10px] uppercase tracking-[0.18em] text-[#5d574e]">Vista previa — haz clic en las pestañas para navegar</p>
      </main>
    </div>
  );
}