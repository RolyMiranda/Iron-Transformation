import { useState } from "react";
import { ArrowRight, Check, CircleHelp, MessageCircle, Sparkles } from "lucide-react";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@workspace/iron-transformation-design-system/components/ui/accordion";
import { Button } from "@workspace/iron-transformation-design-system/components/ui/button";

const projects = [
  { id: "gate", title: "Portón", note: "Llegada, privacidad y una primera impresión que perdura.", image: "/__mockup/images/quote-projects/gate.jpg" },
  { id: "rail", title: "Baranda", note: "Líneas seguras, medidas para la forma en que usas tu hogar.", image: "/__mockup/images/quote-projects/railing.jpg" },
  { id: "door", title: "Puerta de Hierro", note: "Un umbral terminado a mano y con verdadera presencia.", image: "/__mockup/images/quote-projects/door.jpg" },
  { id: "fence", title: "Cerca", note: "Un límite terminado que combina seguridad y carácter.", image: "/__mockup/images/quote-projects/fence.jpeg" },
  { id: "balcony", title: "Balcón", note: "Una transición medida para que cada escalón se sienta intencional.", image: "/__mockup/images/quote-projects/balcony.jpg" },
  { id: "ornament", title: "Ornamento Personalizado", note: "Detalles arquitectónicos pequeños, pero con personalidad.", image: "/__mockup/images/quote-projects/ornament.jpg" },
];

export function FastStart() {
  const [selectedProject, setSelectedProject] = useState("gate");
  const [miaOpen, setMiaOpen] = useState(false);
  const [continued, setContinued] = useState(false);

  return (
    <main className="min-h-screen bg-background px-6 py-10 text-foreground sm:px-10">
      <section className="mx-auto max-w-6xl">
        <div className="max-w-2xl">
          <div className="flex items-center gap-3 text-xs font-semibold uppercase tracking-[0.14em] text-primary">
            <Sparkles className="h-4 w-4" /> Tu idea puede ser aproximada
          </div>
          <h1 className="mt-4 font-display text-4xl font-bold leading-tight tracking-tight sm:text-5xl">
            ¿Qué tienes en mente?
          </h1>
          <p className="mt-3 max-w-xl text-base leading-7 text-muted-foreground">
            Elige lo que más se acerque. No necesitas tener medidas ni todos los detalles listos para continuar.
          </p>
        </div>

        <div className="mt-8 grid grid-cols-2 gap-3 xl:grid-cols-3">
          {projects.map((project) => (
            <button
              key={project.id}
              type="button"
              aria-pressed={selectedProject === project.id}
              onClick={() => {
                setSelectedProject(project.id);
                setContinued(false);
              }}
              className={`group overflow-hidden border bg-card text-left transition-colors ${selectedProject === project.id ? "border-primary ring-1 ring-primary" : "border-border hover:border-primary/60"}`}
            >
              <div className="relative h-36 overflow-hidden bg-muted">
                <img src={project.image} alt="" className={`h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03] ${selectedProject === project.id ? "saturate-100" : "saturate-75"}`} />
                {selectedProject === project.id && <span className="absolute right-3 top-3 flex h-7 w-7 items-center justify-center rounded-full bg-primary text-primary-foreground"><Check className="h-4 w-4" /></span>}
              </div>
              <div className="p-4">
                <h2 className="font-display text-lg font-semibold leading-tight">{project.title}</h2>
                <p className="mt-2 text-sm leading-5 text-muted-foreground">{project.note}</p>
              </div>
            </button>
          ))}
        </div>

        <section className="mt-6 border border-border bg-card p-5 sm:p-6" aria-labelledby="quote-fast-start">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="max-w-xl">
              <h2 id="quote-fast-start" className="font-display text-xl font-semibold">Puedes empezar con una idea general.</h2>
              <p className="mt-1 text-sm leading-6 text-muted-foreground">Los detalles del inmueble y las recomendaciones son opcionales; puedes agregarlos después.</p>
            </div>
            <div className="flex flex-col gap-3 sm:flex-row">
              <Button type="button" size="lg" onClick={() => setContinued(true)}>
                Continuar <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
              <Button type="button" variant="outline" size="lg" onClick={() => setMiaOpen((open) => !open)}>
                <MessageCircle className="mr-2 h-4 w-4" /> Pregúntale a Mía
              </Button>
            </div>
          </div>
          {continued && <p className="mt-4 text-sm font-medium text-primary" role="status">Siguiente paso: tus datos de contacto.</p>}
          {miaOpen && (
            <div className="mt-5 border border-border bg-muted/40 p-4" aria-live="polite">
              <p className="text-sm font-semibold">Mía · Asistente virtual</p>
              <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">No tienes que decidirlo todo ahora. Puedo ayudarte a elegir la opción más cercana o a entender qué puedes dejar para después.</p>
              <div className="mt-3 flex flex-wrap gap-2">
                {["No sé cuál opción elegir", "Solo tengo una idea general", "¿Qué puedo dejar para después?"].map((reply) => (
                  <span key={reply} className="inline-flex items-center border border-border bg-background px-3 py-2 text-xs">{reply}</span>
                ))}
              </div>
            </div>
          )}
        </section>

        <Accordion type="single" collapsible className="mt-5 border border-border bg-card px-4 sm:px-5">
          <AccordionItem value="optional-details" className="border-0">
            <AccordionTrigger className="text-left text-sm font-semibold hover:no-underline">
              <span className="flex items-center gap-2"><CircleHelp className="h-4 w-4 text-primary" /> Agregar detalles opcionales del proyecto</span>
            </AccordionTrigger>
            <AccordionContent>
              <p className="mb-4 text-sm leading-6 text-muted-foreground">Puedes indicar para quién es el proyecto y revisar sugerencias del taller. Nada de esto es necesario para continuar.</p>
              <div className="grid gap-3 sm:grid-cols-3">
                {["Mi hogar", "Proyecto de un cliente", "Espacio comercial"].map((context, index) => (
                  <div key={context} className="border border-border bg-background p-4">
                    <p className="font-semibold">{context}</p>
                    <p className="mt-1 text-sm text-muted-foreground">{["Proyecto residencial", "Constructor o diseñador", "Negocio o propiedad"][index]}</p>
                  </div>
                ))}
              </div>
              <div className="mt-4 border border-border bg-muted/40 p-4">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-primary"><Sparkles className="h-4 w-4" /> Inteligencia del taller</div>
                <p className="mt-2 font-display text-lg font-semibold">Un buen punto de partida.</p>
                <p className="mt-1 text-sm leading-6 text-muted-foreground">Las recomendaciones ayudan a explorar opciones, pero puedes revisar los diseños más adelante.</p>
              </div>
            </AccordionContent>
          </AccordionItem>
        </Accordion>
      </section>
    </main>
  );
}
