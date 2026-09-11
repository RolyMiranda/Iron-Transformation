import { Link } from "wouter";
import { useTranslation } from "react-i18next";
import { ArrowRight, Cog, KeyRound, Maximize2, Radar, ScanLine } from "lucide-react";

type GateSystemsSectionProps = {
  context?: "home" | "service";
};

const cards = [
  {
    icon: Cog,
    enTitle: "Automated movement",
    esTitle: "Movimiento automatizado",
    enBody: "Swing, slide, hinges, posts, latches, and motor requirements are coordinated as one gate system.",
    esBody: "Hojas, correderas, bisagras, postes, cierres y motor se coordinan como un solo sistema.",
  },
  {
    icon: KeyRound,
    enTitle: "Keys & access",
    esTitle: "Llaves y acceso",
    enBody: "Build around the way you enter: keyed locks, remotes, keypads, intercoms, or another access setup.",
    esBody: "Diseñamos según cómo entras: cerraduras con llave, controles, teclados, intercomunicadores u otro sistema.",
  },
  {
    icon: Radar,
    enTitle: "Sensors & safety",
    esTitle: "Sensores y seguridad",
    enBody: "Plan space for vehicle detection, people sensors, safety edges, and the clearances the property needs.",
    esBody: "Prevemos detección vehicular, sensores de paso, dispositivos de seguridad y las distancias que requiere la propiedad.",
  },
  {
    icon: ScanLine,
    enTitle: "Automated cutting",
    esTitle: "Cortes automatizados",
    enBody: "CNC cutting gives intricate panels, logos, screens, and repeatable geometry a precise starting point.",
    esBody: "El corte CNC permite paneles, logotipos, celosías y geometrías repetibles con una base precisa.",
  },
];

export default function GateSystemsSection({ context = "home" }: GateSystemsSectionProps) {
  const { i18n } = useTranslation();
  const isSpanish = i18n.language?.startsWith("es");
  const service = context === "service";
  return (
    <section
      id={service ? "gate-systems" : "automated-gates"}
      className="border-t border-[#4f5149] bg-[#292a26] px-5 py-16 text-[#f2eee6] sm:px-8 lg:px-12 lg:py-24"
      data-testid={`section-${service ? "service" : "home"}-gate-systems`}
    >
      <div className="mx-auto max-w-[1480px]">
        <div className="grid gap-10 lg:grid-cols-[0.72fr_1.28fr] lg:items-end">
          <div>
            <div className="flex items-center gap-3 text-[10px] font-bold uppercase tracking-[0.22em] text-[#e5a05e]">
              <span className="h-px w-8 bg-[#c87c3e]" />
              {service ? (isSpanish ? "Sistemas de portones" : "Gate systems") : (isSpanish ? "01 / Sistemas de portones" : "01 / Gate systems")}
            </div>
            <h2 className="mt-5 max-w-xl text-[42px] font-semibold leading-[0.93] tracking-[-0.06em] sm:text-[58px]" style={{ fontFamily: "Georgia, serif" }}>
              {service ? (
                isSpanish
                  ? <>Más que un portón. <em className="font-normal text-[#e5a05e]">Un sistema.</em></>
                  : <>More than a gate. <em className="font-normal text-[#e5a05e]">A system.</em></>
              ) : (
                isSpanish
                  ? <>Portones <em className="font-normal text-[#e5a05e]">automatizados.</em></>
                  : <>Automated <em className="font-normal text-[#e5a05e]">gates.</em></>
              )}
            </h2>
            <p className="mt-6 max-w-md text-[13px] leading-6 text-[#b9b5aa]">
              {service
                ? (isSpanish
                  ? "No hay un catálogo que limite tu entrada. Diseñamos el hierro, la apertura y el acceso alrededor de tu propiedad."
                  : "There is no catalog that should limit your entrance. We design the ironwork, movement, and access around your property.")
                : (isSpanish
                  ? "Llaves, controles, sensores, motores y cortes automatizados: el portón se diseña como una entrada completa, no como una pieza aislada."
                  : "Keys, controls, sensors, motors, and automated cutting: the gate is designed as a complete entrance, not an isolated piece.")}
            </p>
            <p className="mt-4 max-w-md text-[11px] leading-5 text-[#8f8c83]">
              {service
                ? (isSpanish
                  ? "La configuración final depende del tipo de apertura, el peso, la energía, el espacio y las condiciones del sitio."
                  : "The final setup depends on movement type, weight, power, available space, and actual site conditions.")
                : (isSpanish
                  ? "Cada sistema se define después de revisar el portón, el espacio disponible y las condiciones reales de la propiedad."
                  : "Each system is defined after reviewing the gate, available space, and real property conditions.")}
            </p>
            <Link
              href={service ? "#request-estimate" : "/gates"}
              className="mt-7 inline-flex items-center gap-2 border-b border-[#e5a05e] pb-2 text-[10px] font-bold uppercase tracking-[0.17em] text-[#e5a05e] hover:text-[#f1b477]"
            >
              {service
                ? (isSpanish ? "Hablar de mi sistema" : "Discuss my system")
                : (isSpanish ? "Explorar portones" : "Explore gates")}
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="grid gap-px bg-[#5d5f56] sm:grid-cols-2">
            {cards.map(({ icon: Icon, enTitle, esTitle, enBody, esBody }, index) => (
              <article key={enTitle} className="min-h-[220px] bg-[#292a26] p-6 sm:p-7" data-testid={`card-gate-system-${index}`}>
                <div className="flex items-start justify-between gap-4">
                  <Icon className="h-6 w-6 text-[#e5a05e]" strokeWidth={1.5} />
                  <span className="font-mono text-[10px] text-[#77786f]">0{index + 1}</span>
                </div>
                <h3 className="mt-10 text-[17px] font-semibold tracking-[-0.02em]" style={{ fontFamily: "Georgia, serif" }}>
                  {isSpanish ? esTitle : enTitle}
                </h3>
                <p className="mt-3 text-[12px] leading-5 text-[#aaa69b]">{isSpanish ? esBody : enBody}</p>
              </article>
            ))}
          </div>
        </div>

        <div className="mt-10 flex items-center gap-4 border-t border-[#4f5149] pt-6 text-[10px] font-bold uppercase tracking-[0.18em] text-[#e5a05e]">
          <Maximize2 className="h-4 w-4" />
          <span>
            {service
              ? (isSpanish ? "No hay límites de diseño; hay que resolver el sistema correcto." : "Design has no limits; the right system still has to be engineered.")
              : (isSpanish ? "Diseño sin límites. Acceso pensado para la vida real." : "No limits on design. Access built for real life.")}
          </span>
        </div>
      </div>
    </section>
  );
}