import { Link, useLocation } from "wouter";
import {
  LayoutDashboard,
  Package,
  Image as ImageIcon,
  Megaphone,
  ClipboardList,
  ShoppingCart,
  Users,
  Star,
  Search,
  BarChart3,
  Layers,
  Plug,
  ArrowRightLeft,
  Mail,
  Map,
  Wrench,
  Target,
  Settings2,
  Share2,
  Smartphone,
  FilePenLine,
  ArrowRight,
  type LucideIcon,
} from "lucide-react";

type Destination = {
  href: string;
  title: string;
  description: string;
  icon: LucideIcon;
};

type SectionId = "Negocio" | "Contenido" | "Sistema";

const sectionDestinations: Record<SectionId, Destination[]> = {
  Negocio: [
    { href: "/admin",                    title: "Dashboard",            description: "Resumen del estudio",       icon: LayoutDashboard },
    { href: "/admin/quotes",             title: "Cotizaciones",         description: "Responde y convierte",      icon: ClipboardList },
    { href: "/admin/orders",             title: "Órdenes",              description: "Producción y entrega",      icon: ShoppingCart },
    { href: "/admin/customers",          title: "Clientes",             description: "Contactos y leads",         icon: Users },
    { href: "/admin/products",           title: "Productos",            description: "Catálogo activo",           icon: Package },
    { href: "/admin/portfolio",          title: "Portafolio",           description: "Trabajos publicados",       icon: ImageIcon },
    { href: "/admin/completed-projects", title: "Mapa de trabajos",     description: "Instalaciones reales",      icon: Map },
    { href: "/admin/reviews",            title: "Reseñas",              description: "Solicitudes y campañas",    icon: Star },
    { href: "/admin/analytics",          title: "Analítica",            description: "Métricas de adquisición",   icon: BarChart3 },
  ],
  Contenido: [
    { href: "/admin/site-content",      title: "Páginas",              description: "Home, servicios y ciudades", icon: FilePenLine },
    { href: "/admin/hero",             title: "Diapositivas",         description: "Hero principal",             icon: Layers },
    { href: "/admin/home-gallery",     title: "Galería de inicio",    description: "Recent work",                icon: ImageIcon },
    { href: "/admin/marketing-posts", title: "Publicaciones visuales", description: "Piezas de marketing",       icon: Megaphone },
    { href: "/admin/seo",             title: "SEO",                   description: "Metadata y sitemap",         icon: Search },
    { href: "/admin/social",           title: "Redes sociales",       description: "Links y perfiles",           icon: Share2 },
    { href: "/admin/redirects",        title: "Redirecciones",        description: "301 y canónicas",            icon: ArrowRightLeft },
    { href: "/admin/email-marketing",  title: "Marketing por correo", description: "Campañas",                   icon: Mail },
    { href: "/admin/google-ads",       title: "Google Ads",           description: "Laboratorio de anuncios",    icon: Target },
  ],
  Sistema: [
    { href: "/admin/api-configuration", title: "Config. de APIs",   description: "Llaves y servicios",        icon: Settings2 },
    { href: "/admin/install",            title: "Instalar app",       description: "QR y acceso móvil",         icon: Smartphone },
    { href: "/admin/maintenance",        title: "Mantenimiento",      description: "Estado del sitio",          icon: Wrench },
    { href: "/admin/connections",        title: "Conexiones",         description: "Integraciones activas",     icon: Plug },
  ],
};

const sectionCaptions: Record<SectionId, string> = {
  Negocio:   "Selecciona un destino para continuar con las operaciones del estudio.",
  Contenido: "Gestiona la presencia pública, publicaciones y campañas del estudio.",
  Sistema:   "Configuración técnica, integraciones externas y estado del servicio.",
};

export default function AdminSectionHub() {
  const [location] = useLocation();

  const section: SectionId =
    location === "/admin/contenido"
      ? "Contenido"
      : location === "/admin/sistema"
        ? "Sistema"
        : "Negocio";

  const destinations = sectionDestinations[section];
  const caption = sectionCaptions[section];
  const cols =
    section === "Sistema"
      ? "grid-cols-1 sm:grid-cols-2 md:grid-cols-4"
      : "grid-cols-1 sm:grid-cols-2 md:grid-cols-3";

  return (
    <div>
      {/* Section header */}
      <div className="mb-8">
        <p className="mb-2 text-[10px] font-bold uppercase tracking-[0.28em] text-primary">
          Centro de {section.toLowerCase()}
        </p>
        <h1 className="text-3xl font-medium tracking-tight text-foreground sm:text-4xl">
          {section}
        </h1>
        <p className="mt-3 max-w-md text-sm leading-6 text-muted-foreground">
          {caption}
        </p>
      </div>

      {/* Destination card grid */}
      <div className={`grid gap-3 ${cols}`}>
        {destinations.map((dest) => {
          const Icon = dest.icon;
          return (
            <Link
              key={dest.href}
              href={dest.href}
              className="group relative min-h-[154px] border border-border bg-card p-5 text-left transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md"
              data-testid={`link-hub-${dest.href.split("/").pop() || "dashboard"}`}
            >
              <Icon
                className="h-5 w-5 text-muted-foreground transition-colors group-hover:text-primary"
                strokeWidth={1.6}
              />
              <span className="mt-8 block text-sm font-semibold text-foreground">
                {dest.title}
              </span>
              <span className="mt-1 block text-xs text-muted-foreground">
                {dest.description}
              </span>
              <ArrowRight
                className="absolute bottom-5 right-5 h-4 w-4 text-muted-foreground/40 transition-all group-hover:translate-x-1 group-hover:text-primary"
                strokeWidth={1.5}
              />
            </Link>
          );
        })}
      </div>
    </div>
  );
}
