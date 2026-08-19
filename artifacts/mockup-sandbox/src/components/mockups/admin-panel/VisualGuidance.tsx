import {
  ArrowRight,
  ArrowRightLeft,
  BarChart3,
  Check,
  ClipboardList,
  Image as ImageIcon,
  Layers,
  LayoutDashboard,
  Mail,
  Map,
  Package,
  Plug,
  Search,
  Settings2,
  Share2,
  ShoppingCart,
  Sparkles,
  Star,
  Target,
  Users,
  Wrench,
  type LucideIcon,
} from "lucide-react";

type SectionId = "Negocio" | "Contenido" | "Sistema";

type Destination = {
  title: string;
  description: string;
  icon: LucideIcon;
};

type Section = {
  id: SectionId;
  eyebrow: string;
  description: string;
  accent: string;
  softAccent: string;
  icon: LucideIcon;
  destinations: Destination[];
};

const sections: Section[] = [
  {
    id: "Negocio",
    eyebrow: "Trabajo diario",
    description: "El pulso del estudio: clientes, encargos y lo que está en marcha.",
    accent: "#B4532A",
    softAccent: "#F3DFD2",
    icon: LayoutDashboard,
    destinations: [
      { title: "Dashboard", description: "Resumen del estudio", icon: LayoutDashboard },
      { title: "Cotizaciones", description: "Responde y convierte", icon: ClipboardList },
      { title: "Órdenes", description: "Producción y entrega", icon: ShoppingCart },
      { title: "Clientes", description: "Contactos y leads", icon: Users },
      { title: "Productos", description: "Catálogo activo", icon: Package },
      { title: "Portafolio", description: "Trabajos publicados", icon: ImageIcon },
      { title: "Mapa de trabajos", description: "Instalaciones reales", icon: Map },
      { title: "Reseñas", description: "Solicitudes y campañas", icon: Star },
      { title: "Analítica", description: "Métricas de adquisición", icon: BarChart3 },
    ],
  },
  {
    id: "Contenido",
    eyebrow: "Presencia pública",
    description: "Todo lo que cuenta la historia del estudio hacia fuera.",
    accent: "#4F706B",
    softAccent: "#DBE9E5",
    icon: Sparkles,
    destinations: [
      { title: "Diapositivas", description: "Hero principal", icon: Layers },
      { title: "Galería de inicio", description: "Trabajos recientes", icon: ImageIcon },
      { title: "SEO", description: "Metadata y sitemap", icon: Search },
      { title: "Redes sociales", description: "Links y perfiles", icon: Share2 },
      { title: "Redirecciones", description: "301 y canónicas", icon: ArrowRightLeft },
      { title: "Marketing por correo", description: "Campañas", icon: Mail },
      { title: "Google Ads", description: "Laboratorio de anuncios", icon: Target },
    ],
  },
  {
    id: "Sistema",
    eyebrow: "Base técnica",
    description: "Ajustes, servicios y conexiones que mantienen todo en su sitio.",
    accent: "#6C6259",
    softAccent: "#E7E1D9",
    icon: Wrench,
    destinations: [
      { title: "Config. de APIs", description: "Llaves y servicios", icon: Settings2 },
      { title: "Mantenimiento", description: "Estado del sitio", icon: Wrench },
      { title: "Conexiones", description: "Integraciones activas", icon: Plug },
    ],
  },
];

function DestinationCard({
  destination,
  section,
}: {
  destination: Destination;
  section: Section;
}) {
  const Icon = destination.icon;

  return (
    <button
      type="button"
      onClick={() => undefined}
      aria-label={`Abrir módulo: ${destination.title}`}
      className="group relative flex min-h-[118px] w-full flex-col justify-between overflow-hidden rounded-[18px] border border-[#DED5C9] bg-[#FBF8F3] p-4 text-left shadow-[0_3px_0_rgba(74,57,43,0.04)] transition duration-200 hover:-translate-y-0.5 hover:border-[#B6A798] hover:bg-[#FFFDFC] hover:shadow-[0_12px_24px_rgba(74,57,43,0.10)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F706B] focus-visible:ring-offset-2 focus-visible:ring-offset-[#F3EEE7]"
    >
      <span
        aria-hidden="true"
        className="absolute -right-7 -top-7 h-20 w-20 rounded-full opacity-0 transition duration-300 group-hover:opacity-100"
        style={{ backgroundColor: section.softAccent }}
      />
      <span className="relative flex items-start justify-between gap-3">
        <span
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] border"
          style={{
            color: section.accent,
            borderColor: section.softAccent,
            backgroundColor: section.softAccent,
          }}
        >
          <Icon size={19} strokeWidth={1.8} aria-hidden="true" />
        </span>
        <span className="flex items-center gap-1.5 pt-1 text-[10px] font-semibold uppercase tracking-[0.13em] text-[#8A7B6C]">
          <span
            className="h-1.5 w-1.5 rounded-full"
            style={{ backgroundColor: section.accent }}
            aria-hidden="true"
          />
          {section.id}
        </span>
      </span>
      <span className="relative mt-4 flex items-end justify-between gap-2">
        <span className="min-w-0">
          <span className="block truncate font-semibold tracking-[-0.02em] text-[#302A25]">
            {destination.title}
          </span>
          <span className="mt-1 block truncate text-xs text-[#827568]">{destination.description}</span>
        </span>
        <span
          className="flex shrink-0 items-center gap-1 rounded-full px-2 py-1 text-[10px] font-semibold"
          style={{ color: section.accent, backgroundColor: section.softAccent }}
        >
          Abrir
          <ArrowRight
            size={12}
            strokeWidth={2.3}
            className="transition-transform duration-200 group-hover:translate-x-0.5"
            aria-hidden="true"
          />
        </span>
      </span>
    </button>
  );
}

export function VisualGuidance() {
  return (
    <main
      className="min-h-screen overflow-hidden text-[#302A25]"
      style={{
        backgroundColor: "#F3EEE7",
        fontFamily: '"DM Sans", "Avenir Next", sans-serif',
      }}
    >
      <div className="mx-auto w-full max-w-[1420px] px-5 py-6 sm:px-8 sm:py-9 lg:px-12 lg:py-12">
        <header className="relative overflow-hidden rounded-[28px] border border-[#DED5C9] bg-[#E9E0D5] px-6 py-7 sm:px-9 sm:py-8 lg:px-12 lg:py-10">
          <div
            aria-hidden="true"
            className="absolute -right-20 -top-28 h-72 w-72 rounded-full border-[28px] border-[#D8CABB] opacity-80"
          />
          <div
            aria-hidden="true"
            className="absolute -bottom-28 right-40 h-56 w-56 rounded-full border-[20px] border-[#DFD3C6] opacity-70"
          />
          <div className="relative z-10 max-w-3xl">
            <div className="mb-8 flex flex-wrap items-center gap-x-3 gap-y-2 text-[10px] font-bold uppercase tracking-[0.19em] text-[#8C6852]">
              <span className="inline-flex items-center gap-2">
                <span className="flex h-5 w-5 items-center justify-center rounded-md bg-[#B4532A] text-[#FFF8F1]">
                  <span className="h-2 w-2 rounded-[2px] border border-current" aria-hidden="true" />
                </span>
                Iron Transformation
              </span>
              <span className="h-px w-7 bg-[#B9A99A]" aria-hidden="true" />
              <span>Centro de administración</span>
            </div>
            <p className="mb-3 text-xs font-semibold uppercase tracking-[0.18em] text-[#75685E]">
              Punto de partida
            </p>
            <h1
              className="max-w-2xl text-4xl font-semibold leading-[0.98] tracking-[-0.055em] text-[#302A25] sm:text-5xl lg:text-[64px]"
              style={{ fontFamily: '"Fraunces", Georgia, serif' }}
            >
              Todo el estudio,
              <br />
              <span className="text-[#B4532A]">a mano.</span>
            </h1>
            <p className="mt-5 max-w-xl text-sm leading-6 text-[#6E6258] sm:text-base">
              Encuentra el área correcta en un vistazo. Cada módulo está agrupado por el tipo de
              trabajo que ayuda a resolver.
            </p>
          </div>
          <div className="relative z-10 mt-8 flex flex-wrap gap-2.5 sm:absolute sm:bottom-9 sm:right-9 sm:mt-0 sm:max-w-[370px] sm:justify-end">
            {sections.map((section) => {
              const Icon = section.icon;
              return (
                <div
                  key={section.id}
                  className="flex items-center gap-2 rounded-full border border-[#CFC1B3] bg-[#F5EEE6]/75 px-3 py-2 text-xs font-semibold text-[#62564E]"
                >
                  <Icon size={14} style={{ color: section.accent }} aria-hidden="true" />
                  {section.id}
                </div>
              );
            })}
          </div>
        </header>

        <section
          aria-label="Cómo se organiza el centro de administración"
          className="mt-5 grid gap-3 rounded-[18px] border border-[#DCCFC2] bg-[#ECE4DA] p-4 sm:grid-cols-3 sm:gap-0 sm:p-0"
        >
          {sections.map((section, index) => {
            const Icon = section.icon;
            return (
              <div
                key={section.id}
                className={`flex items-start gap-3 px-2 py-2 sm:px-5 sm:py-4 ${
                  index > 0 ? "sm:border-l sm:border-[#D8CABE]" : ""
                }`}
              >
                <span
                  className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg"
                  style={{ color: section.accent, backgroundColor: section.softAccent }}
                >
                  <Icon size={15} aria-hidden="true" />
                </span>
                <span>
                  <span className="block text-xs font-bold uppercase tracking-[0.13em] text-[#51463E]">
                    {section.id}
                  </span>
                  <span className="mt-1 block text-xs leading-4 text-[#7B6D61]">
                    {section.eyebrow}
                  </span>
                </span>
              </div>
            );
          })}
        </section>

        <div className="mt-10 space-y-12 sm:mt-14 lg:space-y-16">
          {sections.map((section) => {
            const SectionIcon = section.icon;
            return (
              <section key={section.id} aria-labelledby={`section-${section.id}`}>
                <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                  <div className="flex items-start gap-3.5">
                    <span
                      className="mt-0.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-[14px]"
                      style={{ color: section.accent, backgroundColor: section.softAccent }}
                    >
                      <SectionIcon size={20} strokeWidth={1.8} aria-hidden="true" />
                    </span>
                    <div>
                      <p
                        className="text-[11px] font-bold uppercase tracking-[0.2em]"
                        style={{ color: section.accent }}
                      >
                        {section.eyebrow}
                      </p>
                      <h2
                        id={`section-${section.id}`}
                        className="mt-1 text-2xl font-semibold tracking-[-0.04em] text-[#302A25] sm:text-3xl"
                        style={{ fontFamily: '"Fraunces", Georgia, serif' }}
                      >
                        {section.id}
                      </h2>
                    </div>
                  </div>
                  <p className="max-w-md text-sm leading-5 text-[#7D7065] sm:pb-1 sm:text-right">
                    {section.description}
                  </p>
                </div>
                <div
                  className={`grid gap-3 ${
                    section.id === "Sistema"
                      ? "sm:grid-cols-2 lg:grid-cols-3"
                      : "sm:grid-cols-2 lg:grid-cols-3"
                  }`}
                >
                  {section.destinations.map((destination) => (
                    <DestinationCard key={destination.title} destination={destination} section={section} />
                  ))}
                </div>
              </section>
            );
          })}
        </div>

        <footer className="mt-12 flex flex-col gap-3 border-t border-[#D9CFC4] pt-5 text-xs text-[#8A7B6E] sm:mt-16 sm:flex-row sm:items-center sm:justify-between">
          <span className="inline-flex items-center gap-2">
            <Check size={14} className="text-[#4F706B]" aria-hidden="true" />
            Selecciona cualquier módulo para comenzar
          </span>
          <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#A09284]">
            Hub / Vista general
          </span>
        </footer>
      </div>
    </main>
  );
}