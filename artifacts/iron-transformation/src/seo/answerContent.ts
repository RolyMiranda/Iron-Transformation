import { SERVICE_AREA_SUMMARY_EN, SERVICE_AREA_SUMMARY_ES } from "@workspace/service-area";

export type AnswerEntry = { question: string; answer: string };

// Shared by the visible help page and its initial, non-JavaScript HTML.
export const HELP_ANSWERS: Record<"en" | "es", AnswerEntry[]> = {
  en: [
    {
      question: "What does Iron Transformation make?",
      answer: "Iron Transformation designs and fabricates custom iron gates, entry doors, fencing, railings, staircases, and architectural metalwork. Browse the showroom for design references and the service portfolios for project examples.",
    },
    {
      question: "Where does Iron Transformation work?",
      answer: `Iron Transformation is based in Clearwater, Florida. ${SERVICE_AREA_SUMMARY_EN} Include the property city and ZIP code in your request so the team can review the location and any travel requirements.`,
    },
    {
      question: "How do I request a custom ironwork estimate?",
      answer: "Use the project quote form or call Iron Transformation at +1 813 797 2316. Share the type of project, property location, approximate dimensions, photos, and a phone number or email where the team can reach you.",
    },
    {
      question: "How much does a custom gate, door, or railing cost?",
      answer: "Custom ironwork does not have one fixed price. The opening or length, material, design detail, finish, hardware, access, and installation conditions affect the quote. Larger projects are quoted after the first site visit; store products with listed prices are purchased separately.",
    },
    {
      question: "What happens after I send a project request?",
      answer: "The team reviews the request and contacts you to discuss the project and next steps. If a site visit is needed, its appointment remains pending until confirmed. Submitting a request is not a confirmed installation date.",
    },
    {
      question: "Can I send a photo or sketch of the design I want?",
      answer: "Yes. Send reference photos or sketches with your project request. Include approximate dimensions and the property location. Reference images communicate the style; final measurements and site conditions must be reviewed before fabrication.",
    },
    {
      question: "What is the difference between a gate and an entry door?",
      answer: "A gate controls access through a fence, driveway, courtyard, or outdoor boundary. An entry door closes an opening into a building. Tell Iron Transformation which opening the project serves so the team can review the appropriate frame, hardware, glass, and installation requirements.",
    },
    {
      question: "Do you make interior and exterior railings?",
      answer: "Yes. Iron Transformation makes railings for stairs, balconies, porches, and terraces. The structure, mounting conditions, dimensions, material, and finish are reviewed for the specific interior or exterior location.",
    },
    {
      question: "How long does custom ironwork take?",
      answer: "The schedule depends on design approval, measurements, fabrication, finish, hardware, and installation conditions. Ask for the expected schedule with your project quote rather than relying on a fixed lead time for every design.",
    },
    {
      question: "Are showroom designs completed installations or products I can buy?",
      answer: "The showroom includes catalog designs and project references. A catalog rendering is not proof of a completed installation. Store items with listed prices have their own purchase process; custom architectural work requires a project quote.",
    },
  ],
  es: [
    {
      question: "¿Qué fabrica Iron Transformation?",
      answer: "Iron Transformation diseña y fabrica portones, puertas de entrada, cercas, barandales, escaleras y metalistería arquitectónica a medida. El showroom ofrece referencias de diseño y los portafolios de servicios muestran ejemplos de proyectos.",
    },
    {
      question: "¿En qué zonas trabaja Iron Transformation?",
      answer: `Iron Transformation tiene su base en Clearwater, Florida. ${SERVICE_AREA_SUMMARY_ES} Incluye la ciudad y el código postal de la propiedad para revisar la ubicación y los requisitos de desplazamiento.`,
    },
    {
      question: "¿Cómo solicito una cotización de herrería a medida?",
      answer: "Completa el formulario de cotización o llama a Iron Transformation al +1 813 797 2316. Indica el tipo de proyecto, ubicación, medidas aproximadas y fotos, junto con un teléfono o correo electrónico donde el equipo pueda contactarte.",
    },
    {
      question: "¿Cuánto cuesta un portón, una puerta o un barandal a medida?",
      answer: "La herrería a medida no tiene un precio único. Influyen el tamaño, material, complejidad del diseño, acabado, herrajes, acceso y condiciones de instalación. Los proyectos grandes se cotizan después de la primera visita; los artículos de tienda con precio publicado se compran por separado.",
    },
    {
      question: "¿Qué sucede después de enviar mi solicitud?",
      answer: "El equipo revisa la solicitud y te contacta para conversar sobre el proyecto y los siguientes pasos. Si se necesita una visita, el horario queda pendiente hasta su confirmación. Enviar la solicitud no confirma una fecha de instalación.",
    },
    {
      question: "¿Puedo enviar una foto o un dibujo del diseño que quiero?",
      answer: "Sí. Adjunta fotos de referencia o dibujos a la solicitud, con medidas aproximadas y la ubicación de la propiedad. Las referencias comunican el estilo; antes de fabricar se deben revisar las medidas finales y las condiciones del lugar.",
    },
    {
      question: "¿Cuál es la diferencia entre un portón y una puerta de entrada?",
      answer: "Un portón controla el acceso por una cerca, entrada vehicular, patio o límite exterior. Una puerta de entrada cierra un acceso al edificio. Indica qué abertura necesitas para revisar el marco, los herrajes, el vidrio y las condiciones de instalación correspondientes.",
    },
    {
      question: "¿Fabrican barandales interiores y exteriores?",
      answer: "Sí. Iron Transformation fabrica barandales para escaleras, balcones, porches y terrazas. La estructura, los anclajes, las medidas, el material y el acabado se revisan según la ubicación interior o exterior del proyecto.",
    },
    {
      question: "¿Cuánto tarda un proyecto de herrería a medida?",
      answer: "El plazo depende de la aprobación del diseño, medición, fabricación, acabado, herrajes y condiciones de instalación. Solicita el plazo previsto junto con la cotización; no existe un mismo tiempo de entrega para todos los diseños.",
    },
    {
      question: "¿Los diseños del showroom son instalaciones terminadas o productos para comprar?",
      answer: "El showroom incluye diseños de catálogo y referencias de proyectos. Un render de catálogo no demuestra una instalación terminada. Los artículos de tienda con precio publicado tienen su propio proceso de compra; los trabajos arquitectónicos a medida requieren cotización.",
    },
  ],
};

export const HELP_INTRO = {
  en: "Iron Transformation designs and fabricates custom gates, entry doors, railings, fencing, and architectural metalwork from Clearwater, Florida. Request an estimate with your project location, photos, approximate dimensions, and contact details. The team reviews the project before confirming scope, price, and schedule.",
  es: "Iron Transformation diseña y fabrica portones, puertas de entrada, barandales, cercas y metalistería arquitectónica a medida desde Clearwater, Florida. Solicita una cotización con la ubicación, fotos, medidas aproximadas y datos de contacto. El equipo revisa el proyecto antes de confirmar alcance, precio y plazo.",
};

export function faqStructuredData(entries: readonly AnswerEntry[], pageUrl: string, language = "en") {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    "@id": `${pageUrl}#faq`,
    url: pageUrl,
    inLanguage: language,
    mainEntity: entries.map(({ question, answer }) => ({
      "@type": "Question",
      name: question,
      acceptedAnswer: { "@type": "Answer", text: answer },
    })),
  };
}
