import { Link, useLocation } from "wouter";
import { useAdminAccess } from "@/context/AdminAccessContext";
import {
  LayoutDashboard,
  Package,
  DoorOpen,
  Fence,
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
  Table2,
  MessageSquare,
  Download,
  UploadCloud,
  HardHat,
  UserRound,
  Film,
  Palette,
  UserCog,
  CalendarDays,
  type LucideIcon,
} from "lucide-react";

type SectionId = "Negocio" | "Contenido" | "Sistema";

type Destination = {
  href: string;
  title: string;
  description: string;
  icon: LucideIcon;
  group: string;
  action: string;
};

const sectionDestinations: Record<SectionId, Destination[]> = {
  Negocio: [
    { href: "/admin", title: "Dashboard", description: "Resumen del estudio y próximo paso recomendado.", icon: LayoutDashboard, group: "Control del negocio", action: "Ver resumen" },
    { href: "/admin/analytics", title: "Analítica", description: "Mide de dónde llegan los contactos y qué acciones convierten.", icon: BarChart3, group: "Control del negocio", action: "Abrir métricas" },
    { href: "/admin/hiring", title: "Contratación", description: "Revisa aplicaciones de soldadores y candidatos.", icon: HardHat, group: "Control del negocio", action: "Ver candidatos" },
    { href: "/admin/direct-workers", title: "Entrada directa", description: "Registra trabajadores que llegan al taller y revisa su prueba práctica.", icon: UserRound, group: "Control del negocio", action: "Abrir registro privado" },
    { href: "/admin/quotes", title: "Cotizaciones", description: "Revisa solicitudes, responde al cliente y convierte oportunidades.", icon: ClipboardList, group: "Clientes y ventas", action: "Revisar solicitudes" },
    { href: "/admin/appointments", title: "Visitas de sitio", description: "Gestiona el calendario privado de Iron Transformation y las reservas de tus clientes.", icon: CalendarDays, group: "Clientes y ventas", action: "Gestionar visitas" },
    { href: "/admin/laura", title: "Laura IA", description: "Lee conversaciones y recupera los leads que necesitan seguimiento.", icon: MessageSquare, group: "Clientes y ventas", action: "Abrir conversaciones" },
    { href: "/admin/customers", title: "Clientes", description: "Consulta contactos, historial y datos útiles para el seguimiento.", icon: Users, group: "Clientes y ventas", action: "Ver clientes" },
    { href: "/admin/client-uploads", title: "Recepción de archivos", description: "Genera enlaces seguros para que los clientes te envíen fotos y documentos pesados.", icon: UploadCloud, group: "Clientes y ventas", action: "Abrir portal de subidas" },
    { href: "/admin/orders", title: "Órdenes", description: "Sigue cada proyecto desde la venta hasta la fabricación y entrega.", icon: ShoppingCart, group: "Producción y entrega", action: "Ver producción" },
    { href: "/admin/production-colors", title: "Colores de producción", description: "Configura los acabados disponibles para nuevos trabajos del taller.", icon: Palette, group: "Producción y entrega", action: "Configurar colores" },
    { href: "/admin/projects", title: "Tabla de producción", description: "Abre los expedientes y las líneas importadas de Google Sheets para actualizar el taller.", icon: Table2, group: "Producción y entrega", action: "Abrir tablero" },
    { href: "/admin/products", title: "Productos y adornos", description: "Administra el catálogo, fichas técnicas, piezas de fabricación y publicación controlada en la tienda.", icon: Package, group: "Producción y entrega", action: "Abrir catálogo y fichas" },
    { href: "/admin/door-catalog", title: "Catálogo comercial de puertas", description: "Configura modelos, imágenes, cristales, espesores y precios para el configurador público.", icon: DoorOpen, group: "Producción y entrega", action: "Abrir catálogo de puertas" },
    { href: "/admin/gate-catalog", title: "Catálogo de portones", description: "Administra códigos, nombres, imagen principal y detalles de los diseños de portones que los clientes pueden cotizar.", icon: DoorOpen, group: "Producción y entrega", action: "Abrir catálogo de portones" },
    { href: "/admin/fence-catalog", title: "Catálogo de cercas", description: "Administra diseños de cercas, imágenes bilingües y planos privados para cotización.", icon: Fence, group: "Producción y entrega", action: "Abrir catálogo de cercas" },
    { href: "/admin/stair-railing-catalog", title: "Catálogo de barandales", description: "Administra diseños de barandales de escalera, imágenes bilingües y planos privados para cotización.", icon: Fence, group: "Producción y entrega", action: "Abrir catálogo de barandales" },
    { href: "/admin/portfolio", title: "Portafolio", description: "Publica trabajos terminados para demostrar la calidad del estudio.", icon: ImageIcon, group: "Prueba y reputación", action: "Gestionar trabajos" },
    { href: "/admin/completed-projects", title: "Publicaciones de trabajos", description: "Publica instalaciones reales en Google Business y controla qué trabajos aparecen en el mapa.", icon: Map, group: "Prueba y reputación", action: "Gestionar publicaciones" },
    { href: "/admin/reviews", title: "Reseñas", description: "Solicita reseñas después de una entrega y revisa las campañas activas.", icon: Star, group: "Prueba y reputación", action: "Gestionar reseñas" },
  ],
  Contenido: [
    { href: "/admin/site-content", title: "Páginas", description: "Edita el contenido de Home, servicios y ciudades.", icon: FilePenLine, group: "Sitio público", action: "Editar páginas" },
    { href: "/admin/hero", title: "Diapositivas", description: "Controla las imágenes y mensajes principales de la Home.", icon: Layers, group: "Sitio público", action: "Editar portada" },
    { href: "/admin/home-gallery", title: "Galería de inicio", description: "Elige qué trabajos aparecen en Recent Work.", icon: ImageIcon, group: "Sitio público", action: "Gestionar galería" },
    { href: "/admin/seo", title: "SEO", description: "Administra metadata, keywords, imágenes y sitemaps.", icon: Search, group: "Visibilidad y campañas", action: "Revisar posicionamiento" },
    { href: "/admin/social", title: "Redes sociales", description: "Actualiza los enlaces oficiales que ve el visitante.", icon: Share2, group: "Visibilidad y campañas", action: "Editar perfiles" },
    { href: "/admin/redirects", title: "Redirecciones", description: "Mantén URLs antiguas apuntando a las páginas correctas.", icon: ArrowRightLeft, group: "Visibilidad y campañas", action: "Gestionar URLs" },
    { href: "/admin/marketing-posts", title: "Publicaciones visuales", description: "Prepara piezas de marketing separadas del portafolio real.", icon: Megaphone, group: "Visibilidad y campañas", action: "Gestionar publicaciones" },
    { href: "/admin/reels", title: "Trabajo / Reels", description: "Sube videos del taller sin títulos y decide cuáles aparecen en el Home.", icon: Film, group: "Sitio público", action: "Gestionar reels" },
    { href: "/admin/email-marketing", title: "Marketing por correo", description: "Crea campañas y revisa el seguimiento de Lead Radar.", icon: Mail, group: "Visibilidad y campañas", action: "Abrir campañas" },
    { href: "/admin/google-ads", title: "Google Ads", description: "Revisa la conexión y las herramientas de adquisición pagada.", icon: Target, group: "Visibilidad y campañas", action: "Abrir Google Ads" },
  ],
  Sistema: [
    { href: "/admin/users", title: "Usuarios y acceso", description: "Agrega administradores y editores, cambia roles y desactiva cuentas.", icon: UserCog, group: "Administración", action: "Gestionar usuarios" },
    { href: "/admin/api-configuration", title: "Configuración de APIs", description: "Conecta correo, pagos, mapas y servicios externos.", icon: Settings2, group: "Configuración", action: "Configurar servicios" },
    { href: "/admin/connections", title: "Conexiones", description: "Consulta qué integraciones están activas y cuáles necesitan atención.", icon: Plug, group: "Configuración", action: "Revisar conexiones" },
    { href: "/admin/maintenance", title: "Mantenimiento", description: "Activa una pausa pública y revisa el estado visible del sitio.", icon: Wrench, group: "Operación técnica", action: "Ver estado del sitio" },
    { href: "/admin/install", title: "Instalar app", description: "Instala el panel en un teléfono para recibir avisos y entrar más rápido.", icon: Smartphone, group: "Operación técnica", action: "Instalar en el móvil" },
    { href: "/admin/backups", title: "Copias de seguridad", description: "Exporta administradores, clientes, cotizaciones, productos y configuraciones antes de migrar la base de datos.", icon: Download, group: "Operación técnica", action: "Descargar respaldo" },
    { href: "/admin/brand-configurator", title: "Configurador de marca", description: "Actualiza el nombre visible, los logos del sitio y del panel, y el favicon.", icon: Palette, group: "Configuración", action: "Editar identidad" },
  ],
};

const sectionCaptions: Record<SectionId, string> = {
  Negocio: "Aquí se toman las decisiones del día a día: responder clientes, mover proyectos y demostrar el trabajo terminado.",
  Contenido: "Aquí se controla lo que el visitante ve y cómo encuentra al estudio en buscadores y campañas.",
  Sistema: "Aquí se conectan los servicios y se mantiene estable el panel y el sitio público.",
};

const sectionGuidance: Record<SectionId, { title: string; description: string; steps: string[] }> = {
  Negocio: {
    title: "Ruta recomendada para cada oportunidad",
    description: "Usa este orden cuando llegue un nuevo contacto para no perder ningún paso.",
    steps: ["Revisa la solicitud", "Avanza la producción", "Publica el resultado"],
  },
  Contenido: {
    title: "Antes de cambiar contenido",
    description: "Haz cambios desde lo más visible hacia lo más técnico.",
    steps: ["Actualiza la página", "Revisa la portada", "Comprueba SEO y enlaces"],
  },
  Sistema: {
    title: "Configura con cuidado",
    description: "Las conexiones afectan pagos, mensajes y publicaciones automáticas.",
    steps: ["Conecta el servicio", "Verifica el estado", "Prueba antes de activar"],
  },
};

function getGroupDescription(section: SectionId, group: string) {
  if (section === "Negocio" && group === "Control del negocio") return "Mira el estado general y decide dónde actuar primero.";
  if (section === "Negocio" && group === "Clientes y ventas") return "Convierte contactos en conversaciones y proyectos.";
  if (section === "Negocio" && group === "Producción y entrega") return "Mantén cada trabajo encaminado hasta su instalación.";
  if (section === "Negocio" && group === "Prueba y reputación") return "Haz visible el trabajo que genera confianza.";
  if (section === "Contenido" && group === "Sitio público") return "Lo que aparece directamente en la web.";
  if (section === "Contenido") return "Herramientas para ganar visibilidad y mantener la presencia activa.";
  if (group === "Configuración") return "Conexiones que permiten que el negocio funcione.";
  return "Acciones de soporte y operación del sistema.";
}

export default function AdminSectionHub() {
  const [location] = useLocation();
  const { isFullAdmin } = useAdminAccess();

  const section: SectionId =
    location === "/admin/contenido"
      ? "Contenido"
      : location === "/admin/sistema"
        ? "Sistema"
        : "Negocio";

  const destinations = sectionDestinations[section].filter(
    (destination) => isFullAdmin || !["/admin/users", "/admin/api-configuration", "/admin/connections", "/admin/google-ads", "/admin/maintenance", "/admin/backups", "/admin/brand-configurator"].includes(destination.href),
  );
  const caption = sectionCaptions[section];
  const guidance = sectionGuidance[section];
  const groups = Array.from(new Set(destinations.map((destination) => destination.group)));

  return (
    <div className="space-y-10">
      <section className="relative overflow-hidden border border-border bg-card p-6 sm:p-8 lg:p-10">
        <div className="pointer-events-none absolute right-0 top-0 h-full w-1/3 bg-[linear-gradient(120deg,transparent,hsl(var(--primary)/0.12))]" />
        <div className="relative grid gap-8 lg:grid-cols-[1.1fr_.9fr] lg:items-end">
          <div>
            <p className="mb-3 text-[10px] font-bold uppercase tracking-[0.28em] text-primary">
              Centro de {section.toLowerCase()}
            </p>
            <h1 className="text-4xl font-display font-bold tracking-tight text-foreground sm:text-5xl">
              {section}
            </h1>
            <p className="mt-4 max-w-2xl text-sm leading-6 text-muted-foreground">{caption}</p>
          </div>
          <div className="border border-primary/30 bg-primary/[0.07] p-5">
            <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-primary">Cómo moverte aquí</p>
            <p className="mt-2 text-sm font-semibold">{guidance.title}</p>
            <p className="mt-2 text-xs leading-5 text-muted-foreground">{guidance.description}</p>
            <div className="mt-4 grid gap-2 sm:grid-cols-3 lg:grid-cols-1 xl:grid-cols-3">
              {guidance.steps.map((step, index) => (
                <div key={step} className="flex items-center gap-2 text-xs">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center bg-primary text-[10px] font-bold text-primary-foreground">{index + 1}</span>
                  <span className="leading-4">{step}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <div className="flex flex-col gap-2 border-b border-border pb-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.24em] text-primary">Áreas de trabajo</p>
          <h2 className="mt-1 text-2xl font-display font-bold tracking-tight">Elige qué necesitas hacer</h2>
        </div>
        <p className="max-w-sm text-xs leading-5 text-muted-foreground sm:text-right">
          Cada ficha explica su función y te lleva directamente a las opciones disponibles.
        </p>
      </div>

      {groups.map((group, groupIndex) => (
        <section key={group}>
          <div className="mb-4 flex items-center gap-3">
            <span className="font-mono text-xs text-primary">0{groupIndex + 1}</span>
            <div>
              <h3 className="text-lg font-bold tracking-tight">{group}</h3>
              <p className="mt-1 text-xs text-muted-foreground">{getGroupDescription(section, group)}</p>
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {destinations.filter((destination) => destination.group === group).map((dest) => {
              const Icon = dest.icon;
              return (
                <Link
                  key={dest.href}
                  href={dest.href}
                  className="group flex min-h-[190px] flex-col border border-border bg-card p-5 text-left transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/50 hover:shadow-lg"
                  data-testid={`link-hub-${dest.href.split("/").pop() || "dashboard"}`}
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex h-10 w-10 items-center justify-center bg-secondary text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
                      <Icon className="h-4 w-4" strokeWidth={1.8} />
                    </div>
                    <span className="text-[9px] font-bold uppercase tracking-[0.16em] text-muted-foreground">Ficha</span>
                  </div>
                  <div className="mt-6">
                    <h4 className="text-base font-bold tracking-tight">{dest.title}</h4>
                    <p className="mt-2 text-xs leading-5 text-muted-foreground">{dest.description}</p>
                  </div>
                  <div className="mt-auto flex items-center justify-between gap-3 border-t border-border pt-4">
                    <span className="text-[10px] font-bold uppercase tracking-[0.12em] text-primary">{dest.action}</span>
                    <ArrowRight className="h-4 w-4 text-muted-foreground transition-transform group-hover:translate-x-1 group-hover:text-primary" strokeWidth={1.7} />
                  </div>
                </Link>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}