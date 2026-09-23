export type LauraPageType = "home" | "service" | "portfolio" | "project" | "catalog" | "product";

export interface LauraPageContext {
  pagePath: string;
  pageType: LauraPageType;
  subject: string;
  language: "en" | "es";
}

export interface LauraProactivePrompt {
  message: string;
  quickReplies: string[];
  minimumDwellMs: number;
}

const EXCLUDED_PREFIXES = [
  "/admin",
  "/account",
  "/cart",
  "/checkout",
  "/quote",
  "/login",
  "/register",
  "/review",
  "/track-order",
  "/privacy-policy",
  "/terms-and-conditions",
  "/shipping-delivery",
  "/returns-refunds",
  "/cookie-policy",
  "/accessibility",
];

function cleanSubject(value: string): string {
  return value.replace(/\s+/g, " ").replace(/\s+[|·-]\s+Iron Transformation.*$/i, "").trim().slice(0, 120);
}

function fallbackSubject(path: string, language: "en" | "es"): string {
  const segment = decodeURIComponent(path.split("/").filter(Boolean).at(-1) ?? "")
    .replace(/[-_]+/g, " ")
    .trim();
  if (segment) return segment;
  return language === "es" ? "Iron Transformation" : "Iron Transformation";
}

export function getLauraPageContext(
  rawPath: string,
  language: "en" | "es",
  visibleHeading?: string | null,
): LauraPageContext | null {
  const pagePath = rawPath.split("?")[0].split("#")[0] || "/";
  if (EXCLUDED_PREFIXES.some(prefix => pagePath === prefix || pagePath.startsWith(`${prefix}/`))) return null;

  let pageType: LauraPageType;
  if (/^\/catalog\/[^/]+/.test(pagePath)) pageType = "product";
  else if (/^\/portfolio\/[^/]+/.test(pagePath)) pageType = "project";
  else if (pagePath === "/catalog" || pagePath === "/shop") pageType = "catalog";
  else if (pagePath === "/portfolio" || pagePath.endsWith("/portfolio")) pageType = "portfolio";
  else if (
    pagePath === "/services" ||
    /^\/services\/[^/]+/.test(pagePath) ||
    ["/gates", "/railings", "/stairs", "/iron-doors", "/fencing"].includes(pagePath)
  ) pageType = "service";
  else if (pagePath === "/") pageType = "home";
  else return null;

  const subject = cleanSubject(visibleHeading ?? "") || fallbackSubject(pagePath, language);
  return { pagePath, pageType, subject, language };
}

export function getLauraProactivePrompt(context: LauraPageContext): LauraProactivePrompt {
  const es = context.language === "es";
  const quotedSubject = context.subject ? `“${context.subject}”` : "";

  if (context.pageType === "product") {
    return {
      message: es
        ? `Veo que estás revisando ${quotedSubject}. ¿Quieres saber si esta pieza se puede adaptar a tus medidas o comparar otras opciones?`
        : `I see you're looking at ${quotedSubject}. Would you like to know whether it can be adapted to your measurements or compare other options?`,
      quickReplies: es
        ? ["Adaptarlo a mis medidas", "Ver opciones similares", "Solicitar cotización"]
        : ["Adapt it to my measurements", "See similar options", "Request a quote"],
      minimumDwellMs: 24_000,
    };
  }

  if (context.pageType === "project") {
    return {
      message: es
        ? `Este proyecto, ${quotedSubject}, puede servir como punto de partida. ¿Quieres que te ayude a encontrar trabajos similares o a preparar una idea para tu propiedad?`
        : `This project, ${quotedSubject}, can be a useful starting point. Would you like help finding similar work or shaping an idea for your property?`,
      quickReplies: es
        ? ["Ver proyectos similares", "Tengo una idea parecida", "Hablar de mi proyecto"]
        : ["See similar projects", "I have a similar idea", "Discuss my project"],
      minimumDwellMs: 24_000,
    };
  }

  if (context.pageType === "service") {
    return {
      message: es
        ? `¿Estás considerando ${quotedSubject}? Puedo orientarte con estilos, trabajos similares y el siguiente paso para una visita de medición. Fuera del área local, el desplazamiento se incluye en el precio final.`
        : `Are you considering ${quotedSubject}? I can help with styles, similar work, and the next step for a measurement visit. Outside the local area, travel is included in the final price.`,
      quickReplies: es
        ? ["Ver trabajos similares", "Cómo funciona el proceso", "Solicitar visita de medición"]
        : ["See similar work", "How the process works", "Request a measurement visit"],
      minimumDwellMs: 30_000,
    };
  }

  if (context.pageType === "catalog" || context.pageType === "portfolio") {
    return {
      message: es
        ? "Si me cuentas qué estás buscando, puedo ayudarte a filtrar las opciones y enseñarte trabajos que encajen mejor con tu idea."
        : "Tell me what you're looking for and I can help narrow the options and point you to work that better fits your idea.",
      quickReplies: es
        ? ["Busco un portón", "Busco puertas o barandas", "Necesito algo personalizado"]
        : ["I'm looking for a gate", "Doors or railings", "I need something custom"],
      minimumDwellMs: 35_000,
    };
  }

  return {
    message: es
        ? "¿Tienes un proyecto en mente? Puedo ayudarte a encontrar el servicio adecuado o explicarte cómo empezar con una visita de medición. Fuera del área local, el desplazamiento se incluye en el precio final."
        : "Do you have a project in mind? I can help you find the right service or explain how to start with a measurement visit. Outside the local area, travel is included in the final price.",
    quickReplies: es
      ? ["Explorar servicios", "Ver proyectos", "Solicitar cotización"]
      : ["Explore services", "See projects", "Request a quote"],
    minimumDwellMs: 45_000,
  };
}

export function getLauraRepeatVisitPrompt(context: LauraPageContext): LauraProactivePrompt {
  const es = context.language === "es";
  const quotedSubject = context.subject ? `“${context.subject}”` : "";
  return {
    message: es
      ? `Parece que este proyecto, ${quotedSubject}, encaja con lo que tienes en mente. Puedo ayudarte a identificar los elementos que se pueden adaptar a tu propiedad o enseñarte trabajos relacionados.`
      : `It looks like this project, ${quotedSubject}, may fit what you have in mind. I can help identify what could be adapted to your property or show you related work.`,
    quickReplies: es
      ? ["Adaptar esta idea", "Ver proyectos relacionados", "Hablar de medidas y opciones"]
      : ["Adapt this idea", "See related projects", "Discuss measurements and options"],
    minimumDwellMs: 8_000,
  };
}