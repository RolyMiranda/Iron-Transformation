import {
  ArrowRightLeft,
  BarChart3,
  CalendarDays,
  ClipboardList,
  Columns3,
  DoorOpen,
  Download,
  Eye,
  Fence,
  FilePenLine,
  Film,
  FolderKanban,
  Hammer,
  HardHat,
  Image as ImageIcon,
  Layers,
  LayoutDashboard,
  Mail,
  Map,
  Megaphone,
  MessageCircle,
  Package,
  Radar,
  Palette,
  PhoneCall,
  Plug,
  Ruler,
  Search,
  Settings2,
  Share2,
  Smartphone,
  Star,
  Target,
  UploadCloud,
  UserCog,
  UserRound,
  Users,
  Wrench,
  type LucideIcon,
} from "lucide-react";

export type SectionId = "Negocio" | "Contenido" | "Sistema";

export type AdminRouteConfig = {
  href: string;
  label: string;
  section: SectionId;
  group: string;
  icon: LucideIcon;
  masterOnly?: boolean;
  mobilePrimaryLabel?: string;
  description: string;
  actionLabel: string;
};

export const ADMIN_SECTIONS: SectionId[] = ["Negocio", "Contenido", "Sistema"];

export const SECTION_HUBS: Record<SectionId, string> = {
  Negocio: "/admin/negocio",
  Contenido: "/admin/contenido",
  Sistema: "/admin/sistema",
};

export const ADMIN_NAV_GROUPS: Record<SectionId, readonly string[]> = {
  Negocio: ["Resumen y actividad", "Clientes y ventas", "Producción y entrega", "Catálogos", "Portafolio y reputación"],
  Contenido: ["Sitio público", "Visibilidad y campañas"],
  Sistema: ["Administración", "Ajustes"],
};

export const ADMIN_ROUTE_CONFIG: AdminRouteConfig[] = [
  { href: "/admin", label: "Hoy", section: "Negocio", group: "Resumen y actividad", icon: LayoutDashboard, mobilePrimaryLabel: "Inicio", description: "Revisa prioridades, actividad reciente y el avance general del estudio.", actionLabel: "Ver resumen" },
  { href: "/admin/negocio", label: "Vista general", section: "Negocio", group: "Resumen y actividad", icon: LayoutDashboard, description: "Abre el índice central de las áreas de negocio.", actionLabel: "Ver áreas" },
  { href: "/admin/quotes", label: "Cotizaciones", section: "Negocio", group: "Clientes y ventas", icon: ClipboardList, mobilePrimaryLabel: "Cotiz.", description: "Revisa solicitudes, responde al cliente y avanza oportunidades.", actionLabel: "Revisar solicitudes" },
  { href: "/admin/quote-report", label: "Reporte de cotizaciones", section: "Negocio", group: "Clientes y ventas", icon: ClipboardList, description: "Exporta a PDF cotizaciones recibidas y borradores abandonados por rango de fechas.", actionLabel: "Generar reporte PDF" },
  { href: "/admin/appointments", label: "Visitas", section: "Negocio", group: "Clientes y ventas", icon: CalendarDays, description: "Gestiona invitaciones, reservas y cambios de las visitas de sitio.", actionLabel: "Gestionar visitas" },
  { href: "/admin/laura", label: "Mía IA", section: "Negocio", group: "Clientes y ventas", icon: MessageCircle, mobilePrimaryLabel: "Mía", description: "Lee conversaciones y revisa llamadas que necesitan seguimiento.", actionLabel: "Abrir conversaciones" },
  { href: "/admin/laura-calls", label: "Llamadas nuevas", section: "Negocio", group: "Clientes y ventas", icon: PhoneCall, masterOnly: true, mobilePrimaryLabel: "Llamadas", description: "Abre directamente la bandeja de llamadas que todavía no se han revisado.", actionLabel: "Revisar llamadas" },
  { href: "/admin/workshop", label: "Taller", section: "Negocio", group: "Producción y entrega", icon: Hammer, mobilePrimaryLabel: "Taller", description: "Tablero de cuatro columnas con los trabajos aceptados en producción.", actionLabel: "Abrir taller" },
  { href: "/admin/orders", label: "Órdenes", section: "Negocio", group: "Producción y entrega", icon: Package, mobilePrimaryLabel: "Órdenes", description: "Revisa órdenes de proyectos y de tienda sin mezclar sus estados comerciales, de producción ni de envío.", actionLabel: "Abrir órdenes" },
  { href: "/admin/wholesale", label: "Ornamentos mayoristas", section: "Negocio", group: "Producción y entrega", icon: Package, description: "Gestiona catálogo, precios, capacidad, pedidos pagados y la cola de fabricación de ornamentos bajo pedido.", actionLabel: "Abrir mayoristas" },
  { href: "/admin/production-colors", label: "Colores de producción", section: "Negocio", group: "Producción y entrega", icon: Palette, description: "Configura los acabados disponibles para nuevos trabajos del taller.", actionLabel: "Configurar colores" },
  { href: "/admin/projects", label: "Expedientes", section: "Negocio", group: "Producción y entrega", icon: FolderKanban, description: "Consulta expedientes, seguimiento y líneas de fabricación importadas.", actionLabel: "Abrir tablero" },
  { href: "/admin/installations", label: "Montajes", section: "Negocio", group: "Producción y entrega", icon: Wrench, mobilePrimaryLabel: "Montajes", description: "Registra avances, lista de verificación y evidencia privada de cada montaje.", actionLabel: "Abrir montajes" },
  { href: "/admin/radar", label: "Radar de Obras", section: "Negocio", group: "Clientes y ventas", icon: Radar, description: "Descubre permisos de construcción relevantes y gestiona el contacto con contratistas.", actionLabel: "Abrir radar" },
  { href: "/admin/customers", label: "Clientes", section: "Negocio", group: "Clientes y ventas", icon: Users, description: "Consulta contactos y relaciones verificables con cotizaciones, órdenes y expedientes.", actionLabel: "Ver clientes" },
  { href: "/admin/client-uploads", label: "Recepción de archivos", section: "Negocio", group: "Clientes y ventas", icon: UploadCloud, description: "Genera enlaces protegidos para recibir fotos y documentos de clientes.", actionLabel: "Abrir recepción" },
  { href: "/admin/products", label: "Productos y adornos", section: "Negocio", group: "Catálogos", icon: Package, description: "Administra productos, fichas técnicas y disponibilidad de tienda.", actionLabel: "Abrir catálogo" },
  { href: "/admin/shop-preview", label: "Vista previa de tienda", section: "Negocio", group: "Catálogos", icon: Eye, description: "Previsualiza como administrador los productos activos del escaparate, sin publicar ni aceptar compras.", actionLabel: "Previsualizar tienda" },
  { href: "/admin/wholesale-preview", label: "Vista previa mayorista", section: "Negocio", group: "Catálogos", icon: Eye, description: "Previsualiza tus fichas reales en el catálogo mayorista sin activarlas ni aceptar pedidos.", actionLabel: "Previsualizar mayorista" },
  { href: "/admin/door-catalog", label: "Puertas", section: "Negocio", group: "Catálogos", icon: DoorOpen, description: "Configura modelos, opciones e importes persistidos del configurador de puertas.", actionLabel: "Abrir catálogo" },
  { href: "/admin/gate-catalog", label: "Portones", section: "Negocio", group: "Catálogos", icon: Fence, description: "Administra los diseños, imágenes y detalles cotizables de portones.", actionLabel: "Abrir catálogo" },
  { href: "/admin/gate-designer", label: "Diseñador CAD", section: "Negocio", group: "Catálogos", icon: Ruler, masterOnly: true, description: "Diseña portones, puertas, cercas y barandales con IA y planos CAD.", actionLabel: "Abrir diseñador" },
  { href: "/admin/fence-catalog", label: "Cercas", section: "Negocio", group: "Catálogos", icon: Fence, description: "Administra diseños, imágenes y planos privados de cercas.", actionLabel: "Abrir catálogo" },
  { href: "/admin/stair-railing-catalog", label: "Barandales", section: "Negocio", group: "Catálogos", icon: Columns3, description: "Administra diseños, imágenes de catálogo y planos privados de barandales.", actionLabel: "Abrir catálogo" },
  { href: "/admin/technical-sheets", label: "Ornamentos", section: "Negocio", group: "Catálogos", icon: Ruler, description: "Analiza y administra fichas técnicas antes de ofrecerlas como productos.", actionLabel: "Abrir fichas" },
  { href: "/admin/portfolio", label: "Portafolio", section: "Negocio", group: "Portafolio y reputación", icon: ImageIcon, description: "Publica instalaciones terminadas para demostrar el trabajo del estudio.", actionLabel: "Gestionar trabajos" },
  { href: "/admin/completed-projects", label: "Publicaciones de trabajos", section: "Negocio", group: "Portafolio y reputación", icon: Map, description: "Gestiona publicaciones de instalaciones reales y su presencia en el mapa.", actionLabel: "Gestionar publicaciones" },
  { href: "/admin/reviews", label: "Reseñas", section: "Negocio", group: "Portafolio y reputación", icon: Star, description: "Controla solicitudes de reseña y campañas posteriores a la entrega.", actionLabel: "Gestionar reseñas" },
  { href: "/admin/analytics", label: "Analítica", section: "Negocio", group: "Resumen y actividad", icon: BarChart3, description: "Mide fuentes de contacto y acciones que generan conversiones.", actionLabel: "Abrir métricas" },
  { href: "/admin/hiring", label: "Contratación", section: "Negocio", group: "Resumen y actividad", icon: HardHat, description: "Revisa solicitudes de empleo y candidatos del taller.", actionLabel: "Ver candidatos" },
  { href: "/admin/direct-workers", label: "Entrada directa", section: "Negocio", group: "Resumen y actividad", icon: UserRound, description: "Registra trabajadores que llegan al taller y sus pruebas prácticas.", actionLabel: "Abrir registro" },
  { href: "/admin/contenido", label: "Vista general", section: "Contenido", group: "Sitio público", icon: Layers, description: "Abre el índice central de contenido y visibilidad.", actionLabel: "Ver áreas" },
  { href: "/admin/site-content", label: "Páginas", section: "Contenido", group: "Sitio público", icon: FilePenLine, description: "Edita el contenido administrable de páginas, servicios y ciudades.", actionLabel: "Editar páginas" },
  { href: "/admin/hero", label: "Diapositivas", section: "Contenido", group: "Sitio público", icon: Layers, description: "Controla imágenes y mensajes principales de la página de inicio.", actionLabel: "Editar portada" },
  { href: "/admin/home-gallery", label: "Galería de inicio", section: "Contenido", group: "Sitio público", icon: ImageIcon, description: "Elige qué trabajos aparecen en la galería de inicio.", actionLabel: "Gestionar galería" },
  { href: "/admin/showroom", label: "Showroom virtual", section: "Contenido", group: "Sitio público", icon: ImageIcon, description: "Administra las salas, puntos interactivos, productos y publicación del showroom.", actionLabel: "Editar showroom" },
  { href: "/admin/marketing-posts", label: "Publicaciones visuales", section: "Contenido", group: "Visibilidad y campañas", icon: Megaphone, description: "Prepara piezas de marketing separadas de los trabajos instalados.", actionLabel: "Gestionar publicaciones" },
  { href: "/admin/reels", label: "Trabajo / Reels", section: "Contenido", group: "Sitio público", icon: Film, description: "Publica videos del taller y controla su aparición en la página de inicio.", actionLabel: "Gestionar reels" },
  { href: "/admin/seo", label: "SEO", section: "Contenido", group: "Visibilidad y campañas", icon: Search, description: "Administra metadata, keywords, imágenes y sitemaps.", actionLabel: "Revisar posicionamiento" },
  { href: "/admin/social", label: "Redes sociales", section: "Contenido", group: "Visibilidad y campañas", icon: Share2, description: "Actualiza enlaces oficiales que aparecen en el sitio.", actionLabel: "Editar perfiles" },
  { href: "/admin/redirects", label: "Redirecciones", section: "Contenido", group: "Visibilidad y campañas", icon: ArrowRightLeft, description: "Mantén las URLs antiguas conectadas a sus páginas actuales.", actionLabel: "Gestionar URLs" },
  { href: "/admin/email-marketing", label: "Marketing por correo", section: "Contenido", group: "Visibilidad y campañas", icon: Mail, description: "Administra campañas consentidas y revisa el seguimiento de Lead Radar.", actionLabel: "Abrir campañas" },
  { href: "/admin/google-ads", label: "Google Ads", section: "Contenido", group: "Visibilidad y campañas", icon: Target, masterOnly: true, description: "Revisa la conexión y las herramientas de adquisición pagada.", actionLabel: "Abrir Google Ads" },
  { href: "/admin/sistema", label: "Vista general", section: "Sistema", group: "Administración", icon: Settings2, description: "Abre el índice central de administración y servicios.", actionLabel: "Ver áreas" },
  { href: "/admin/users", label: "Usuarios y acceso", section: "Sistema", group: "Administración", icon: UserCog, masterOnly: true, description: "Administra cuentas, roles y acceso al panel.", actionLabel: "Gestionar usuarios" },
  { href: "/admin/api-configuration", label: "APIs", section: "Sistema", group: "Ajustes", icon: Settings2, masterOnly: true, description: "Configura servicios externos usados por el sitio y el panel.", actionLabel: "Configurar APIs" },
  { href: "/admin/install", label: "Instalar app", section: "Sistema", group: "Ajustes", icon: Smartphone, description: "Instala el panel como aplicación en dispositivos compatibles.", actionLabel: "Ver instalación" },
  { href: "/admin/maintenance", label: "Mantenimiento", section: "Sistema", group: "Ajustes", icon: Wrench, masterOnly: true, description: "Controla la pausa pública y el estado del sitio.", actionLabel: "Ver mantenimiento" },
  { href: "/admin/connections", label: "Conexiones", section: "Sistema", group: "Ajustes", icon: Plug, masterOnly: true, description: "Consulta el estado de las integraciones conectadas.", actionLabel: "Revisar conexiones" },
  { href: "/admin/backups", label: "Copias de seguridad", section: "Sistema", group: "Ajustes", icon: Download, masterOnly: true, description: "Exporta datos y configuraciones no secretas para migraciones.", actionLabel: "Descargar respaldo" },
  { href: "/admin/brand-configurator", label: "Marca", section: "Sistema", group: "Ajustes", icon: Palette, masterOnly: true, description: "Administra nombre, logotipos y favicon del sitio y el panel.", actionLabel: "Editar identidad" },
];

// Keep the fixed mobile rail focused on the five day-to-day destinations.
// Every other route remains available in the "Más" sheet.
export const MOBILE_PRIMARY_ROUTE_HREFS = new Set([
  "/admin",
  "/admin/quotes",
  "/admin/appointments",
  "/admin/workshop",
  "/admin/customers",
  "/admin/installations",
]);

/** Daily destinations, in sidebar order. */
export const PRIMARY_ROUTE_HREFS = ["/admin", "/admin/quotes", "/admin/appointments", "/admin/workshop", "/admin/customers", "/admin/radar"];

export type NavArea = "Analytics y Ads" | "Catálogos" | "Ajustes" | "Más herramientas";
export const NAV_AREAS: NavArea[] = ["Analytics y Ads", "Catálogos", "Ajustes", "Más herramientas"];

const ANALYTICS_HREFS = new Set(["/admin/analytics", "/admin/google-ads", "/admin/email-marketing", "/admin/seo", "/admin/quote-report"]);

export function navAreaFor(route: AdminRouteConfig): NavArea | null {
  if (PRIMARY_ROUTE_HREFS.includes(route.href)) return null;
  if (ANALYTICS_HREFS.has(route.href)) return "Analytics y Ads";
  if (route.group === "Catálogos") return "Catálogos";
  if (route.section === "Sistema") return "Ajustes";
  return "Más herramientas";
}
export const MOBILE_PRIMARY_ROUTES = ADMIN_ROUTE_CONFIG.filter((route) => MOBILE_PRIMARY_ROUTE_HREFS.has(route.href));

export function isActiveAdminRoute(location: string, href: string) {
  return location === href || (href !== "/admin" && location.startsWith(`${href}/`));
}

export function getActiveAdminRoute(location: string) {
  if (location.startsWith("/admin/quote-drafts")) {
    return ADMIN_ROUTE_CONFIG.find((route) => route.href === "/admin/quotes") ?? ADMIN_ROUTE_CONFIG[0];
  }
  return ADMIN_ROUTE_CONFIG.find((route) => isActiveAdminRoute(location, route.href)) ?? ADMIN_ROUTE_CONFIG[0];
}
