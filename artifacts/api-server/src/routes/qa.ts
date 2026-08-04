import { Router, type IRouter } from "express";
import { adminAuth } from "../middleware/adminAuth";
import { getUncachableStripeClient } from "../lib/stripeClient";

const router: IRouter = Router();

type QaStatus = "passed" | "failed" | "skipped";
type QaCheck = {
  id: string;
  label: string;
  status: QaStatus;
  detail: string;
  durationMs: number;
};

async function requestLocal(path: string, init?: RequestInit): Promise<Response> {
  const port = process.env.PORT ?? "8080";
  return fetch(`http://127.0.0.1:${port}${path}`, {
    ...init,
    signal: AbortSignal.timeout(8_000),
    headers: { ...(init?.headers ?? {}), "content-type": "application/json" },
  });
}

async function requestAdminLocal(path: string, cookie: string): Promise<Response> {
  return requestLocal(path, {
    headers: { cookie },
  });
}

async function check(
  id: string,
  label: string,
  runner: () => Promise<string>,
): Promise<QaCheck> {
  const started = Date.now();
  try {
    return {
      id,
      label,
      status: "passed",
      detail: await runner(),
      durationMs: Date.now() - started,
    };
  } catch (error) {
    return {
      id,
      label,
      status: "failed",
      detail: error instanceof Error ? error.message : "Unexpected test failure",
      durationMs: Date.now() - started,
    };
  }
}

async function expectJson(response: Response, expectedStatus: number): Promise<any> {
  if (response.status !== expectedStatus) {
    throw new Error(`Expected HTTP ${expectedStatus}, received ${response.status}`);
  }
  return response.json();
}

router.post("/admin/qa/run", adminAuth, async (_req, res): Promise<void> => {
  const checks: QaCheck[] = [];
  const adminCookie = _req.headers.cookie ?? "";

  checks.push(await check("health", "API health check", async () => {
    const data = await expectJson(await requestLocal("/api/healthz"), 200);
    if (data.status !== "ok") throw new Error("Health endpoint did not return status=ok");
    return "API respondió correctamente.";
  }));

  checks.push(await check("catalog", "Catálogo público", async () => {
    const products = await expectJson(await requestLocal("/api/products"), 200);
    if (!Array.isArray(products)) throw new Error("Catalog response is not an array");
    return `${products.length} productos públicos encontrados.`;
  }));

  checks.push(await check("product-slug", "Detalle de producto por slug", async () => {
    const products = await expectJson(await requestLocal("/api/products"), 200) as Array<{ slug?: string; name?: string }>;
    const product = products.find((item) => item.slug);
    if (!product?.slug) throw new Error("No product with a public slug was found");
    const detail = await expectJson(await requestLocal(`/api/products/${encodeURIComponent(product.slug)}`), 200);
    if (detail.slug !== product.slug) throw new Error("Product detail returned an inconsistent slug");
    return `${product.name ?? "Producto"} → /catalog/${product.slug}.`;
  }));

  checks.push(await check("portfolio", "Portfolio público", async () => {
    const projects = await expectJson(await requestLocal("/api/portfolio"), 200);
    if (!Array.isArray(projects)) throw new Error("Portfolio response is not an array");
    return `${projects.length} proyectos públicos encontrados.`;
  }));

  checks.push(await check("seo", "SEO metadata y sitemap", async () => {
    const metadata = await expectJson(await requestLocal("/api/seo/page-metadata?slug=home"), 200);
    if (!metadata.slug || !metadata.canonical) throw new Error("SEO metadata is incomplete");
    const sitemap = await (await requestLocal("/api/seo/sitemap")).text();
    if (/\/(catalog|portfolio)\/\d+(?:<|\s)/.test(sitemap)) {
      throw new Error("Sitemap still contains numeric catalog or portfolio URLs");
    }
    return "Metadata y sitemap no contienen rutas numéricas.";
  }));

  checks.push(await check("payments-config", "Configuración pública de checkout", async () => {
    const config = await expectJson(await requestLocal("/api/payments/config"), 200);
    if (typeof config.enabled !== "boolean" || typeof config.configured !== "boolean") {
      throw new Error("Payment config response is incomplete");
    }
    return config.enabled ? "Checkout activo y configuración pública disponible." : "Checkout cerrado; bloqueo público correcto.";
  }));

  checks.push(await check("checkout-validation", "Validación segura de checkout", async () => {
    const response = await requestLocal("/api/payments/create-intent", {
      method: "POST",
      body: JSON.stringify({}),
    });
    if (![400, 503].includes(response.status)) {
      throw new Error(`Invalid checkout payload returned HTTP ${response.status}`);
    }
    return "Payload inválido rechazado sin crear orden ni PaymentIntent.";
  }));

  checks.push(await check("tracking-validation", "Validación de tracking de pedidos", async () => {
    const response = await requestLocal("/api/orders/track");
    if (response.status !== 400) throw new Error(`Expected HTTP 400, received ${response.status}`);
    return "Consulta incompleta rechazada correctamente.";
  }));

  checks.push(await check("stripe-webhook", "Protección del webhook Stripe", async () => {
    const response = await requestLocal("/api/stripe/webhook", {
      method: "POST",
      body: "{}",
    });
    if (response.status !== 400) throw new Error(`Expected HTTP 400 without signature, received ${response.status}`);
    return "Webhook exige firma Stripe antes de procesar eventos.";
  }));

  checks.push(await check("stripe-account", "Cuenta Stripe receptora", async () => {
    const stripe = await getUncachableStripeClient();
    const account = await stripe.accounts.retrieve(null) as unknown as {
      id?: string;
      livemode?: boolean;
      charges_enabled?: boolean;
    };
    if (!account.id) throw new Error("Stripe account id is missing");
    if (!account.charges_enabled) throw new Error("Stripe charges are not enabled for this account");
    return `${account.id} · ${account.livemode ? "live" : "test"} · cargos habilitados.`;
  }));

  const adminReadChecks: Array<{ id: string; label: string; path: string; summarize: (data: any) => string }> = [
    {
      id: "admin-stats",
      label: "Panel: estadísticas",
      path: "/api/admin/stats",
      summarize: (data) => `${data.totalCustomers ?? 0} clientes, ${data.pendingQuotes ?? 0} cotizaciones pendientes.`,
    },
    {
      id: "admin-pipeline",
      label: "Panel: pipeline",
      path: "/api/admin/pipeline",
      summarize: (data) => `${Array.isArray(data) ? data.length : 0} etapas con actividad.`,
    },
    {
      id: "admin-orders",
      label: "Panel: pedidos",
      path: "/api/orders",
      summarize: (data) => `${Array.isArray(data) ? data.length : 0} pedidos consultables.`,
    },
    {
      id: "admin-customers",
      label: "Panel: clientes",
      path: "/api/customers",
      summarize: (data) => `${Array.isArray(data) ? data.length : 0} clientes consultables.`,
    },
    {
      id: "admin-quotes",
      label: "Panel: cotizaciones",
      path: "/api/quotes",
      summarize: (data) => `${Array.isArray(data) ? data.length : 0} cotizaciones consultables.`,
    },
    {
      id: "admin-analytics",
      label: "Panel: analítica",
      path: "/api/analytics/summary",
      summarize: (data) => `${Object.keys(data).filter((key) => !["since"].includes(key)).length} tipos de evento registrados.`,
    },
    {
      id: "admin-seo-pages",
      label: "Panel: catálogo SEO",
      path: "/api/seo/pages",
      summarize: (data) => `${Array.isArray(data) ? data.length : 0} rutas SEO administrables.`,
    },
    {
      id: "admin-seo-settings",
      label: "Panel: configuración SEO",
      path: "/api/seo/settings",
      summarize: () => "Configuración SEO disponible.",
    },
    {
      id: "admin-hero",
      label: "Panel: hero slides",
      path: "/api/hero-slides/all",
      summarize: (data) => `${data.count ?? (Array.isArray(data.slides) ? data.slides.length : 0)} slides configuradas.`,
    },
    {
      id: "admin-reviews",
      label: "Panel: solicitudes de reseña",
      path: "/api/review-requests",
      summarize: (data) => `${Array.isArray(data) ? data.length : 0} solicitudes consultables.`,
    },
    {
      id: "admin-connections",
      label: "Panel: conexiones",
      path: "/api/connections/status",
      summarize: (data) => `Stripe ${data.stripe?.configured ? "conectado" : "no conectado"}.`,
    },
    {
      id: "admin-users",
      label: "Panel: administradores",
      path: "/api/admin/users",
      summarize: (data) => `${Array.isArray(data) ? data.length : 0} administradores individuales consultables.`,
    },
    {
      id: "admin-shipping",
      label: "Panel: envíos",
      path: "/api/shipping/config",
      summarize: (data) => `Modo ${data.mode ?? "desconocido"}.`,
    },
  ];

  for (const adminCheck of adminReadChecks) {
    checks.push(await check(adminCheck.id, adminCheck.label, async () => {
      const response = await requestAdminLocal(adminCheck.path, adminCookie);
      const data = await expectJson(response, 200);
      return adminCheck.summarize(data);
    }));
  }

  const passed = checks.filter((item) => item.status === "passed").length;
  const failed = checks.filter((item) => item.status === "failed").length;
  res.json({
    ok: failed === 0,
    ranAt: new Date().toISOString(),
    actor: "Iron QA Bot",
    safeMode: true,
    summary: { total: checks.length, passed, failed, skipped: 0 },
    checks,
  });
});

export default router;