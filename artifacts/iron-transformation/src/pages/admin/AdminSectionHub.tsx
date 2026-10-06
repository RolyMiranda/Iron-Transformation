import { Link, useLocation } from "wouter";
import { ArrowRight, type LucideIcon } from "lucide-react";
import { useAdminAccess } from "@/context/AdminAccessContext";
import {
  ADMIN_NAV_GROUPS,
  ADMIN_ROUTE_CONFIG,
  SECTION_HUBS,
  type SectionId,
} from "@/components/layout/adminNavigationConfig";

const sectionCaptions: Record<SectionId, string> = {
  Negocio: "Responde a clientes, mueve proyectos y revisa el trabajo que genera confianza.",
  Contenido: "Controla lo que el visitante ve y cómo encuentra al estudio en buscadores y campañas.",
  Sistema: "Administra accesos, conexiones y la operación técnica del panel y el sitio.",
};

const sectionGuidance: Record<SectionId, { title: string; description: string; steps: string[] }> = {
  Negocio: {
    title: "De la primera consulta al trabajo terminado",
    description: "Avanza cada registro en su propio flujo; la cotización, el expediente y la orden no comparten estado.",
    steps: ["Revisa la consulta", "Actualiza el expediente", "Cierra la entrega"],
  },
  Contenido: {
    title: "Publica con una revisión clara",
    description: "Actualiza primero el contenido visible y comprueba después sus enlaces y datos de búsqueda.",
    steps: ["Edita la página", "Revisa la portada", "Comprueba SEO"],
  },
  Sistema: {
    title: "Configura servicios con cuidado",
    description: "Las conexiones pueden afectar mensajes, pagos y publicaciones automáticas.",
    steps: ["Revisa el acceso", "Verifica conexiones", "Prueba los cambios"],
  },
};

const groupDescriptions: Record<string, string> = {
  "Resumen y actividad": "Consulta la actividad del estudio, los resultados y el trabajo que necesita atención.",
  "Clientes y ventas": "Gestiona contactos, cotizaciones, comunicaciones y visitas de sitio.",
  "Producción y entrega": "Los expedientes y sus líneas de fabricación siguen el flujo de proyectos; la tienda conserva sus propios estados de pago y envío.",
  "Portafolio y reputación": "Publica instalaciones reales y gestiona las reseñas posteriores a la entrega.",
  "Sitio público": "Edita las páginas, imágenes y videos que ven los visitantes.",
  "Visibilidad y campañas": "Administra posicionamiento, enlaces y campañas de adquisición.",
  "Administración": "Controla las personas y los permisos que acceden al panel.",
  "Configuración": "Revisa servicios conectados y ajustes de proveedores.",
  "Operación técnica": "Mantén la instalación, el respaldo y la disponibilidad del sitio.",
};

function getSection(location: string): SectionId {
  if (location === SECTION_HUBS.Contenido) return "Contenido";
  if (location === SECTION_HUBS.Sistema) return "Sistema";
  return "Negocio";
}

export default function AdminSectionHub() {
  const [location] = useLocation();
  const { isFullAdmin } = useAdminAccess();
  const section = getSection(location);
  const destinations = ADMIN_ROUTE_CONFIG.filter((route) =>
    route.section === section
    && route.href !== SECTION_HUBS[section]
    && (isFullAdmin || !route.masterOnly),
  );
  const groups = ADMIN_NAV_GROUPS[section].filter((group) =>
    destinations.some((route) => route.group === group),
  );
  const guidance = sectionGuidance[section];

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
            <p className="mt-4 max-w-2xl text-sm leading-6 text-muted-foreground">{sectionCaptions[section]}</p>
          </div>
          <div className="border border-primary/30 bg-primary/[0.07] p-5">
            <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-primary">Cómo moverte aquí</p>
            <p className="mt-2 text-sm font-semibold">{guidance.title}</p>
            <p className="mt-2 text-xs leading-5 text-muted-foreground">{guidance.description}</p>
            <div className="mt-4 grid gap-2 sm:grid-cols-3 lg:grid-cols-1 xl:grid-cols-3">
              {guidance.steps.map((step, index) => (
                <div key={step} className="flex items-center gap-2 text-xs">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center bg-primary text-[10px] font-bold text-primary-foreground">
                    {index + 1}
                  </span>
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
          Cada área enlaza con la pantalla donde se gestiona esa parte del negocio.
        </p>
      </div>

      {groups.map((group, groupIndex) => (
        <section key={group}>
          <div className="mb-4 flex items-center gap-3">
            <span className="font-mono text-xs text-primary">{String(groupIndex + 1).padStart(2, "0")}</span>
            <div>
              <h3 className="text-lg font-bold tracking-tight">{group}</h3>
              <p className="mt-1 text-xs text-muted-foreground">{groupDescriptions[group]}</p>
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {destinations.filter((route) => route.group === group).map((route) => {
              const Icon: LucideIcon = route.icon;
              return (
                <Link
                  key={route.href}
                  href={route.href}
                  className="group flex min-h-[190px] flex-col border border-border bg-card p-5 text-left transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/50 hover:shadow-lg"
                  data-testid={`link-hub-${route.href.split("/").pop() || "dashboard"}`}
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex h-10 w-10 items-center justify-center bg-secondary text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
                      <Icon className="h-4 w-4" strokeWidth={1.8} aria-hidden="true" />
                    </div>
                    <span className="text-[9px] font-bold uppercase tracking-[0.16em] text-muted-foreground">Área</span>
                  </div>
                  <div className="mt-6">
                    <h4 className="text-base font-bold tracking-tight">{route.label}</h4>
                    <p className="mt-2 text-xs leading-5 text-muted-foreground">{route.description}</p>
                  </div>
                  <div className="mt-auto flex items-center justify-between gap-3 border-t border-border pt-4">
                    <span className="text-[10px] font-bold uppercase tracking-[0.12em] text-primary">{route.actionLabel}</span>
                    <ArrowRight className="h-4 w-4 text-muted-foreground transition-transform group-hover:translate-x-1 group-hover:text-primary" strokeWidth={1.7} aria-hidden="true" />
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
