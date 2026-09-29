import {
  ArrowRightLeft,
  BarChart3,
  CalendarDays,
  ClipboardList,
  Columns3,
  DoorOpen,
  Download,
  Fence,
  FilePenLine,
  Film,
  FolderKanban,
  HardHat,
  Image as ImageIcon,
  Layers,
  LayoutDashboard,
  Mail,
  Map,
  Megaphone,
  MessageCircle,
  Package,
  Palette,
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
};

export const ADMIN_SECTIONS: SectionId[] = ["Negocio", "Contenido", "Sistema"];

export const SECTION_HUBS: Record<SectionId, string> = {
  Negocio: "/admin/negocio",
  Contenido: "/admin/contenido",
  Sistema: "/admin/sistema",
};

export const ADMIN_NAV_GROUPS: Record<SectionId, readonly string[]> = {
  Negocio: ["Resumen y actividad", "Clientes y ventas", "Producción y entrega", "Portafolio y reputación"],
  Contenido: ["Sitio público", "Visibilidad y campañas"],
  Sistema: ["Administración", "Configuración", "Operación técnica"],
};

export const ADMIN_ROUTE_CONFIG: AdminRouteConfig[] = [
  { href: "/admin", label: "Dashboard", section: "Negocio", group: "Resumen y actividad", icon: LayoutDashboard, mobilePrimaryLabel: "Inicio" },
  { href: "/admin/negocio", label: "Vista general", section: "Negocio", group: "Resumen y actividad", icon: LayoutDashboard },
  { href: "/admin/quotes", label: "Cotizaciones", section: "Negocio", group: "Clientes y ventas", icon: ClipboardList, mobilePrimaryLabel: "Cotizaciones" },
  { href: "/admin/appointments", label: "Visitas de sitio", section: "Negocio", group: "Clientes y ventas", icon: CalendarDays },
  { href: "/admin/laura", label: "Laura IA", section: "Negocio", group: "Clientes y ventas", icon: MessageCircle, mobilePrimaryLabel: "Laura" },
  { href: "/admin/orders", label: "Órdenes", section: "Negocio", group: "Producción y entrega", icon: Package, mobilePrimaryLabel: "Órdenes" },
  { href: "/admin/production-colors", label: "Colores de producción", section: "Negocio", group: "Producción y entrega", icon: Palette },
  { href: "/admin/projects", label: "Expedientes", section: "Negocio", group: "Producción y entrega", icon: FolderKanban },
  { href: "/admin/customers", label: "Clientes", section: "Negocio", group: "Clientes y ventas", icon: Users },
  { href: "/admin/client-uploads", label: "Recepción de archivos", section: "Negocio", group: "Clientes y ventas", icon: UploadCloud },
  { href: "/admin/products", label: "Productos y adornos", section: "Negocio", group: "Producción y entrega", icon: Package },
  { href: "/admin/door-catalog", label: "Catálogo comercial de puertas", section: "Negocio", group: "Producción y entrega", icon: DoorOpen },
  { href: "/admin/gate-catalog", label: "Catálogo de portones", section: "Negocio", group: "Producción y entrega", icon: Fence },
  { href: "/admin/fence-catalog", label: "Catálogo de cercas", section: "Negocio", group: "Producción y entrega", icon: Fence },
  { href: "/admin/stair-railing-catalog", label: "Catálogo de barandales", section: "Negocio", group: "Producción y entrega", icon: Columns3 },
  { href: "/admin/technical-sheets", label: "Fichas de ornamentos", section: "Negocio", group: "Producción y entrega", icon: Ruler },
  { href: "/admin/portfolio", label: "Portafolio", section: "Negocio", group: "Portafolio y reputación", icon: ImageIcon },
  { href: "/admin/completed-projects", label: "Publicaciones de trabajos", section: "Negocio", group: "Portafolio y reputación", icon: Map },
  { href: "/admin/reviews", label: "Reseñas", section: "Negocio", group: "Portafolio y reputación", icon: Star },
  { href: "/admin/analytics", label: "Analítica", section: "Negocio", group: "Resumen y actividad", icon: BarChart3 },
  { href: "/admin/hiring", label: "Contratación", section: "Negocio", group: "Resumen y actividad", icon: HardHat },
  { href: "/admin/direct-workers", label: "Entrada directa", section: "Negocio", group: "Resumen y actividad", icon: UserRound },
  { href: "/admin/contenido", label: "Vista general", section: "Contenido", group: "Sitio público", icon: Layers },
  { href: "/admin/site-content", label: "Páginas", section: "Contenido", group: "Sitio público", icon: FilePenLine },
  { href: "/admin/hero", label: "Diapositivas", section: "Contenido", group: "Sitio público", icon: Layers },
  { href: "/admin/home-gallery", label: "Galería de inicio", section: "Contenido", group: "Sitio público", icon: ImageIcon },
  { href: "/admin/marketing-posts", label: "Publicaciones visuales", section: "Contenido", group: "Visibilidad y campañas", icon: Megaphone },
  { href: "/admin/reels", label: "Trabajo / Reels", section: "Contenido", group: "Sitio público", icon: Film },
  { href: "/admin/seo", label: "SEO", section: "Contenido", group: "Visibilidad y campañas", icon: Search },
  { href: "/admin/social", label: "Redes sociales", section: "Contenido", group: "Visibilidad y campañas", icon: Share2 },
  { href: "/admin/redirects", label: "Redirecciones", section: "Contenido", group: "Visibilidad y campañas", icon: ArrowRightLeft },
  { href: "/admin/email-marketing", label: "Marketing por correo", section: "Contenido", group: "Visibilidad y campañas", icon: Mail },
  { href: "/admin/google-ads", label: "Google Ads", section: "Contenido", group: "Visibilidad y campañas", icon: Target, masterOnly: true },
  { href: "/admin/sistema", label: "Vista general", section: "Sistema", group: "Administración", icon: Settings2 },
  { href: "/admin/users", label: "Usuarios y acceso", section: "Sistema", group: "Administración", icon: UserCog, masterOnly: true },
  { href: "/admin/api-configuration", label: "Config. de APIs", section: "Sistema", group: "Configuración", icon: Settings2, masterOnly: true },
  { href: "/admin/install", label: "Instalar app", section: "Sistema", group: "Operación técnica", icon: Smartphone },
  { href: "/admin/maintenance", label: "Mantenimiento", section: "Sistema", group: "Operación técnica", icon: Wrench, masterOnly: true },
  { href: "/admin/connections", label: "Conexiones", section: "Sistema", group: "Configuración", icon: Plug, masterOnly: true },
  { href: "/admin/backups", label: "Copias de seguridad", section: "Sistema", group: "Operación técnica", icon: Download, masterOnly: true },
  { href: "/admin/brand-configurator", label: "Configurador de marca", section: "Sistema", group: "Configuración", icon: Palette, masterOnly: true },
];

export const MOBILE_PRIMARY_ROUTES = ADMIN_ROUTE_CONFIG.filter((route) => route.mobilePrimaryLabel);
export const MOBILE_PRIMARY_ROUTE_HREFS = new Set(MOBILE_PRIMARY_ROUTES.map((route) => route.href));

export function isActiveAdminRoute(location: string, href: string) {
  return location === href || (href !== "/admin" && location.startsWith(`${href}/`));
}

export function getActiveAdminRoute(location: string) {
  return ADMIN_ROUTE_CONFIG.find((route) => isActiveAdminRoute(location, route.href)) ?? ADMIN_ROUTE_CONFIG[0];
}
