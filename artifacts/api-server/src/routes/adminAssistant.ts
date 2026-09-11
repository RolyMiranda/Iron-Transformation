import { Router, type IRouter } from "express";
import { z } from "zod";
import { adminAuth } from "../middleware/adminAuth";
import { callCompletion } from "../lib/aiProvider";

const router: IRouter = Router();

const destinations = [
  { path: "/admin", label: "Dashboard", description: "resumen general y próximo paso recomendado" },
  { path: "/admin/quotes", label: "Cotizaciones", description: "solicitudes de clientes, respuestas y correos de cotización" },
  { path: "/admin/laura", label: "Laura IA", description: "conversaciones y leads que necesitan seguimiento" },
  { path: "/admin/orders", label: "Órdenes", description: "producción, fabricación y entregas" },
  { path: "/admin/customers", label: "Clientes", description: "contactos e historial de clientes" },
  { path: "/admin/products", label: "Productos", description: "catálogo y productos de la tienda" },
  { path: "/admin/portfolio", label: "Portafolio", description: "trabajos terminados y proyectos publicados" },
  { path: "/admin/completed-projects", label: "Mapa de trabajos", description: "instalaciones reales publicadas en el mapa" },
  { path: "/admin/reviews", label: "Reseñas", description: "solicitudes y campañas de reseñas" },
  { path: "/admin/analytics", label: "Analítica", description: "métricas de adquisición y conversiones" },
  { path: "/admin/site-content", label: "Páginas", description: "contenido de Home, servicios y ciudades" },
  { path: "/admin/hero", label: "Diapositivas", description: "imágenes y mensajes principales de la Home" },
  { path: "/admin/home-gallery", label: "Galería de inicio", description: "trabajos que aparecen en Recent Work" },
  { path: "/admin/marketing-posts", label: "Publicaciones visuales", description: "piezas de marketing" },
  { path: "/admin/reels", label: "Trabajo / Reels", description: "videos del taller" },
  { path: "/admin/seo", label: "SEO", description: "metadata, keywords, imágenes y sitemaps" },
  { path: "/admin/social", label: "Redes sociales", description: "enlaces oficiales y perfiles sociales" },
  { path: "/admin/redirects", label: "Redirecciones", description: "URLs antiguas y enlaces canónicos" },
  { path: "/admin/email-marketing", label: "Marketing por correo", description: "campañas y Lead Radar" },
  { path: "/admin/google-ads", label: "Google Ads", description: "adquisición pagada y campañas" },
  { path: "/admin/api-configuration", label: "Configuración de APIs", description: "correo, pagos, mapas y servicios externos" },
  { path: "/admin/connections", label: "Conexiones", description: "integraciones activas y estados de conexión" },
  { path: "/admin/maintenance", label: "Mantenimiento", description: "estado del sitio y pausa pública" },
  { path: "/admin/install", label: "Instalar app", description: "instalación del panel en el móvil" },
] as const;

const requestSchema = z.object({
  message: z.string().trim().min(2).max(600),
  currentPath: z.string().trim().max(200).optional(),
});

const responseSchema = z.object({
  reply: z.string().trim().min(1).max(1400),
  suggestedPath: z.string().nullable().optional(),
  suggestedLabel: z.string().trim().max(120).nullable().optional(),
  confidence: z.enum(["high", "medium", "low"]).optional(),
});

function parseJsonResponse(text: string) {
  const cleaned = text
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "");
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  const candidate = start >= 0 && end > start ? cleaned.slice(start, end + 1) : cleaned;
  try {
    return responseSchema.safeParse(JSON.parse(candidate));
  } catch {
    return { success: false as const };
  }
}

function inferDestination(message: string) {
  const normalized = message.toLocaleLowerCase();
  const matches: Array<{ terms: string[]; path: string }> = [
    { terms: ["cotización", "cotizacion", "quote", "presupuesto", "cliente nuevo", "solicitud"], path: "/admin/quotes" },
    { terms: ["laura", "conversación", "conversacion", "lead", "chat"], path: "/admin/laura" },
    { terms: ["orden", "producción", "produccion", "fabricación", "fabricacion", "entrega"], path: "/admin/orders" },
    { terms: ["cliente", "contacto"], path: "/admin/customers" },
    { terms: ["producto", "tienda", "catálogo", "catalogo"], path: "/admin/products" },
    { terms: ["portafolio", "proyecto publicado", "trabajo terminado"], path: "/admin/portfolio" },
    { terms: ["mapa", "instalación", "instalacion", "pin"], path: "/admin/completed-projects" },
    { terms: ["reseña", "resena", "review"], path: "/admin/reviews" },
    { terms: ["analítica", "analitica", "métrica", "metrica", "conversiones"], path: "/admin/analytics" },
    { terms: ["home", "página", "pagina", "servicio", "ciudad"], path: "/admin/site-content" },
    { terms: ["hero", "portada", "diapositiva", "banner"], path: "/admin/hero" },
    { terms: ["galería", "galeria", "recent work"], path: "/admin/home-gallery" },
    { terms: ["reel", "reels", "video del taller", "videos"], path: "/admin/reels" },
    { terms: ["seo", "keyword", "posicionamiento", "sitemap"], path: "/admin/seo" },
    { terms: ["red social", "instagram", "facebook"], path: "/admin/social" },
    { terms: ["email marketing", "campaña de correo", "correo masivo"], path: "/admin/email-marketing" },
    { terms: ["google ads", "anuncio pagado", "publicidad"], path: "/admin/google-ads" },
    { terms: ["api", "stripe", "resend", "google business"], path: "/admin/api-configuration" },
    { terms: ["conexión", "conexion", "integración", "integracion"], path: "/admin/connections" },
    { terms: ["mantenimiento", "sitio fuera", "pausa"], path: "/admin/maintenance" },
  ];
  const match = matches.find(({ terms }) => terms.some((term) => normalized.includes(term)));
  if (!match) return null;
  const destination = destinations.find((item) => item.path === match.path);
  return destination ? { path: destination.path, label: destination.label } : null;
}

router.post("/admin/assistant", adminAuth, async (req, res): Promise<void> => {
  const parsedRequest = requestSchema.safeParse(req.body);
  if (!parsedRequest.success) {
    res.status(400).json({ error: "Escribe qué quieres hacer para poder ayudarte." });
    return;
  }

  const destinationGuide = destinations
    .map((destination) => `${destination.path} | ${destination.label} | ${destination.description}`)
    .join("\n");

  try {
    const rawResponse = await callCompletion([
      {
        role: "system",
        content: [
          "Eres la secretaria interna de Iron Transformation.",
          "Ayudas a una persona administradora a encontrar la vista correcta del panel.",
          "Interpreta la intención de la solicitud; no ejecutes cambios, no envíes correos y no modifiques datos.",
          "Usa únicamente las rutas del listado proporcionado. Nunca inventes rutas.",
          "Responde en español, de forma breve, clara y práctica.",
          "Devuelve JSON puro, sin markdown, con esta forma exacta:",
          '{"reply":"explicación breve","suggestedPath":"/admin/...","suggestedLabel":"nombre de la vista","confidence":"high|medium|low"}',
          "Si la solicitud no identifica una vista, usa suggestedPath:null y pide una aclaración.",
          "Si hay una vista razonable, sugiérela aunque la persona haya usado palabras informales.",
          "Rutas disponibles:\n" + destinationGuide,
        ].join("\n"),
      },
      {
        role: "user",
        content: JSON.stringify({
          request: parsedRequest.data.message,
          currentPath: parsedRequest.data.currentPath ?? "/admin",
        }),
      },
    ], { max_tokens: 600 });

    const parsedResponse = parseJsonResponse(rawResponse);
    const inferred = inferDestination(parsedRequest.data.message);

    if (parsedResponse.success) {
      const requestedPath = parsedResponse.data.suggestedPath;
      const destination = destinations.find((item) => item.path === requestedPath);
      const suggestion = destination ?? inferred;
      res.json({
        reply: parsedResponse.data.reply,
        suggestedPath: suggestion?.path ?? null,
        suggestedLabel: suggestion?.label ?? parsedResponse.data.suggestedLabel ?? null,
        confidence: parsedResponse.data.confidence ?? (suggestion ? "medium" : "low"),
      });
      return;
    }

    res.json({
      reply: rawResponse.trim().slice(0, 1400) || "Puedo ayudarte a encontrar una vista del panel. ¿Qué quieres hacer?",
      suggestedPath: inferred?.path ?? null,
      suggestedLabel: inferred?.label ?? null,
      confidence: inferred ? "low" : "low",
    });
  } catch (error) {
    req.log.error({ err: error }, "Admin assistant request failed");
    res.status(503).json({
      error: "La secretaria no está disponible. Revisa la configuración del proveedor de IA en Sistema → Configuración de APIs.",
    });
  }
});

export default router;