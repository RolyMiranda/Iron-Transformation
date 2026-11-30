import { useState } from "react";
import { ArrowRight, Check, Clock3, Compass, Sparkles } from "lucide-react";

const projects = [
  { id: "gate", number: "01", title: "Portón", note: "Llegada, privacidad y una primera impresión que perdura.", image: "/__mockup/images/quote-projects/gate.jpg" },
  { id: "rail", number: "02", title: "Baranda", note: "Líneas seguras, medidas para la forma en que usas tu hogar.", image: "/__mockup/images/quote-projects/railing.jpg" },
  { id: "door", number: "03", title: "Puerta de Hierro", note: "Un umbral terminado a mano y con verdadera presencia.", image: "/__mockup/images/quote-projects/door.jpg" },
  { id: "fence", number: "04", title: "Cerca", note: "Un límite terminado que combina seguridad y carácter.", image: "/__mockup/images/quote-projects/fence.jpeg" },
  { id: "balcony", number: "05", title: "Balcón", note: "Una transición medida para que cada escalón se sienta intencional.", image: "/__mockup/images/quote-projects/balcony.jpg" },
  { id: "ornament", number: "06", title: "Ornamento Personalizado", note: "Detalles arquitectónicos pequeños, pero con personalidad.", image: "/__mockup/images/quote-projects/ornament.jpg" },
];

const contexts = [
  { id: "home", icon: "⌂", title: "Mi hogar", caption: "Proyecto residencial" },
  { id: "builder", icon: "▦", title: "Proyecto de un cliente", caption: "Constructor o diseñador" },
  { id: "commercial", icon: "▤", title: "Espacio comercial", caption: "Negocio o propiedad" },
];

export function Current() {
  const [selectedProject, setSelectedProject] = useState("gate");
  const [selectedContext, setSelectedContext] = useState("home");

  return (
    <main className="min-h-screen bg-[#eee9df] px-6 py-10 text-foreground sm:px-10">
      <section className="mx-auto max-w-6xl">
        <div className="max-w-xl">
          <div className="flex items-center gap-3 text-[10px] font-bold uppercase tracking-[0.18em] text-[#a07c5c]">
            <Compass className="h-4 w-4" /> Comienza con lo que quieres resolver
          </div>
          <h1 className="mt-4 max-w-2xl font-display text-5xl font-bold leading-[0.95] tracking-[-0.065em] sm:text-6xl">
            ¿Qué debería sentirse<br /><em className="font-normal text-primary">diferente?</em>
          </h1>
          <p className="mt-5 max-w-md text-sm leading-6 text-muted-foreground">
            Esto no es un catálogo de productos. Tu respuesta nos da el enfoque correcto para la primera conversación.
          </p>
        </div>

        <div className="mt-8 grid grid-cols-2 gap-3 xl:grid-cols-3">
          {projects.map((project) => (
            <button
              key={project.id}
              type="button"
              aria-pressed={selectedProject === project.id}
              onClick={() => setSelectedProject(project.id)}
              className={`group relative overflow-hidden border text-left transition-all duration-300 hover:-translate-y-1 ${selectedProject === project.id ? "border-primary bg-[#f5f1e9] shadow-[6px_6px_0_#dca56f]" : "border-[#d5ccbe] bg-[#e7e1d6]"}`}
            >
              <div className="relative h-32 overflow-hidden bg-secondary sm:h-36">
                <img src={project.image} alt={project.title} className={`h-full w-full object-cover transition-all duration-500 ${selectedProject === project.id ? "scale-105 saturate-[.9]" : "grayscale-[35%] opacity-80 group-hover:grayscale-0 group-hover:opacity-100"}`} />
                <span className="absolute left-2.5 top-2.5 flex h-6 w-6 items-center justify-center bg-[#f5f1e9] text-[9px] font-bold text-primary">{project.number}</span>
                {selectedProject === project.id && <span className="absolute right-2.5 top-2.5 flex h-6 w-6 items-center justify-center rounded-full bg-primary text-primary-foreground"><Check className="h-3.5 w-3.5" /></span>}
              </div>
              <div className="p-3.5">
                <div className="font-display text-lg font-bold leading-none tracking-[-0.03em]">{project.title}</div>
                <div className="mt-2 line-clamp-2 text-[10px] leading-4 text-muted-foreground">{project.note}</div>
              </div>
            </button>
          ))}
        </div>

        <div className="mt-5 border border-[#d8d0c2] bg-[#e7e1d6] p-4 sm:p-5">
          <div className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#a07c5c]">¿Para qué tipo de proyecto es?</div>
          <div className="mt-3 grid gap-2 sm:grid-cols-3">
            {contexts.map((context) => (
              <button
                key={context.id}
                type="button"
                aria-pressed={selectedContext === context.id}
                onClick={() => setSelectedContext(context.id)}
                className={`border px-3 py-3 text-left transition-colors ${selectedContext === context.id ? "border-primary bg-[#f5f1e9] text-primary" : "border-[#d5ccbe] bg-[#f5f1e9]/60 hover:border-primary"}`}
              >
                <span className="font-display text-lg">{context.icon}</span>
                <span className="mt-1 block text-xs font-bold">{context.title}</span>
                <span className="mt-1 block text-[10px] leading-4 text-muted-foreground">{context.caption}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="mt-8 border border-[#292a26] bg-[#292a26] p-5 text-[#f5f1e9] sm:p-6">
          <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.18em] text-[#e5a05e]">
            <Sparkles className="h-3.5 w-3.5" /> Inteligencia del taller
          </div>
          <div className="mt-3">
            <h2 className="font-display text-2xl font-bold leading-none tracking-[-0.04em]">Un buen punto de partida.</h2>
            <p className="mt-2 max-w-xl text-xs leading-5 text-[#c8c2b8]">
              Según tu proyecto, contexto, material y acabado, estas direcciones del catálogo son las mejores referencias iniciales. Puedes cambiarlas abajo.
            </p>
          </div>
        </div>

        <div className="mt-12 flex flex-col items-center justify-between gap-4 border-t border-[#d8d0c2] pt-8 sm:flex-row">
          <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.15em] text-muted-foreground">
            <Clock3 className="h-4 w-4 text-primary" /> Unos 60 segundos
          </div>
          <button type="button" className="hidden h-14 w-full items-center justify-center bg-primary px-10 text-[11px] font-bold uppercase tracking-[0.15em] text-primary-foreground xl:inline-flex xl:w-auto">
            Continuar a Contacto <ArrowRight className="ml-2 h-4 w-4" />
          </button>
        </div>
      </section>
    </main>
  );
}
