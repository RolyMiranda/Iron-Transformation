import path from 'path';
import fs from 'fs/promises';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'vite';

import runtimeErrorOverlay from '@replit/vite-plugin-runtime-error-modal';
import { PRERENDER_ROUTES, renderSeoHtml } from './src/seo/seoShell';

const rawPort = process.env.PORT;

if (!rawPort) {
  throw new Error(
    'PORT environment variable is required but was not provided.',
  );
}

const port = Number(rawPort);

if (Number.isNaN(port) || port <= 0) {
  throw new Error(`Invalid PORT value: "${rawPort}"`);
}

const basePath = process.env.BASE_PATH;
const apiOrigin = process.env.API_ORIGIN || "http://127.0.0.1:8080";

if (!basePath) {
  throw new Error(
    'BASE_PATH environment variable is required but was not provided.',
  );
}

const STATIC_FRONTEND_PATHS = new Set([
  ...PRERENDER_ROUTES,
  "/admin",
  "/admin/negocio",
  "/admin/contenido",
  "/admin/sistema",
  "/admin/users",
  "/admin/products",
  "/admin/shop-preview",
  "/admin/wholesale-preview",
  "/admin/gate-catalog",
  "/admin/gate-designer",
  "/admin/fence-catalog",
  "/admin/portfolio",
  "/admin/quotes",
  "/admin/quote-drafts",
  "/admin/quote-report",
  "/admin/appointments",
   "/book",
  "/admin/laura",
  "/admin/orders",
  "/admin/wholesale",
  "/admin/projects",
  "/admin/workshop",
  "/admin/installations",
  "/admin/customers",
  "/admin/analytics",
  "/admin/reviews",
  "/admin/seo",
  "/admin/social",
  "/admin/hero",
  "/admin/home-gallery",
  "/admin/site-content",
  "/admin/showroom",
  "/admin/connections",
  "/admin/redirects",
  "/admin/email-marketing",
  "/admin/radar",
  "/admin/completed-projects",
  "/admin/maintenance",
  "/admin/google-ads",
  "/admin/api-configuration",
  "/admin/install",
  "/admin/login",
  "/admin/client-uploads",
  "/admin/hiring",
  "/admin/direct-workers",
  "/admin/brand-configurator",
  "/admin/production-colors",
  "/login",
  "/register",
  "/shop",
  "/virtual-showroom",
  "/catalog",
  "/wholesale",
  "/fencing/catalog",
  "/stairs/catalog",
  "/railings/catalog",
  "/search",
  "/quote",
  "/cart",
  "/checkout",
  "/account",
  "/privacy-policy",
  "/terms-and-conditions",
  "/shipping-delivery",
  "/returns-refunds",
  "/cookie-policy",
  "/accessibility",
]);

function isKnownFrontendPath(requestPath: string): boolean {
  const base = basePath.replace(/\/+$/, "");
  const rawPath = requestPath.split("?")[0].replace(/\/+$/, "") || "/";
  const pathname = base && base !== "/" && rawPath.startsWith(base)
    ? rawPath.slice(base.length) || "/"
    : rawPath;
  return (
    STATIC_FRONTEND_PATHS.has(pathname) ||
    /^\/(?:services|portfolio|catalog|review|project-upload|wholesale\/order|schedule|gates\/catalog|fencing\/catalog|stairs\/catalog|railings\/catalog)\/[^/]+$/.test(pathname)
  );
}

function dynamicContentApiPath(requestPath: string): string | null {
  const base = basePath.replace(/\/+$/, "");
  const rawPath = requestPath.split("?")[0].replace(/\/+$/, "") || "/";
  const pathname = base && base !== "/" && rawPath.startsWith(base)
    ? rawPath.slice(base.length) || "/"
    : rawPath;
  const portfolioMatch = pathname.match(/^\/portfolio\/([^/]+)$/);
  if (portfolioMatch) return `/api/portfolio/${encodeURIComponent(portfolioMatch[1])}`;
  const catalogMatch = pathname.match(/^\/catalog\/([^/]+)$/);
  if (catalogMatch) return `/api/products/${encodeURIComponent(catalogMatch[1])}`;
  const gateCatalogMatch = pathname.match(/^\/gates\/catalog\/([^/]+)$/);
  if (gateCatalogMatch) return `/api/gate-catalog/${encodeURIComponent(gateCatalogMatch[1])}`;
  const fenceCatalogMatch = pathname.match(/^\/fencing\/catalog\/([^/]+)$/);
  if (fenceCatalogMatch) return `/api/fence-catalog/${encodeURIComponent(fenceCatalogMatch[1])}`;
  const stairRailingCatalogMatch = pathname.match(/^\/(?:stairs|railings)\/catalog\/([^/]+)$/);
  if (stairRailingCatalogMatch) return `/api/stair-railing-catalog/${encodeURIComponent(stairRailingCatalogMatch[1])}`;
  return null;
}

async function dynamicContentExists(requestPath: string): Promise<boolean | null> {
  const apiPath = dynamicContentApiPath(requestPath);
  if (!apiPath) return null;
  try {
    const response = await fetch(`${apiOrigin}${apiPath}`, {
      signal: AbortSignal.timeout(750),
    });
    return response.ok;
  } catch {
    // Do not turn a temporary API outage into false 404s.
    return null;
  }
}

function frontendNotFoundStatusPlugin() {
  const markUnknownHtmlRequests = async (req: any, res: any, next: any) => {
    const acceptsHtml = String(req.headers?.accept ?? "").includes("text/html");
    const requestPath = req.url ?? "/";
    const dynamicExists = acceptsHtml && !requestPath.startsWith("/api/")
      ? await dynamicContentExists(requestPath)
      : null;
    const isMissingDynamicHtml = dynamicExists === false;
    const isUnknownHtml = acceptsHtml
      && !requestPath.startsWith("/api/")
      && (!isKnownFrontendPath(requestPath) || isMissingDynamicHtml);
    if (isUnknownHtml) {
      const requestUrl = new URL(requestPath, "http://iron-transformation.local");
      const homePath = basePath.replace(/\/+$/, "") || "/";
      const location = requestUrl.search
        ? `${homePath}${homePath.includes("?") ? "&" : "?"}${requestUrl.search.slice(1)}`
        : homePath;
      res.statusCode = 301;
      res.setHeader("Location", location);
      res.setHeader("Cache-Control", "public, max-age=3600");
      res.end();
      return;
    }
    next();
  };

  return {
    name: "iron-transformation-frontend-404",
    configureServer(server: any) {
      server.middlewares.use(markUnknownHtmlRequests);
    },
    configurePreviewServer(server: any) {
      server.middlewares.use(markUnknownHtmlRequests);
    },
  };
}

function legacyRedirectPlugin() {
  const handleRedirects = async (req: any, res: any, next: any) => {
    if (req.method !== "GET" && req.method !== "HEAD") {
      next();
      return;
    }

    const requestUrl = new URL(req.url || "/", "http://iron-transformation.local");
    if (requestUrl.pathname.startsWith("/api/")) {
      next();
      return;
    }

    const base = basePath.replace(/\/+$/, "");
    const pathname = base && base !== "/" && requestUrl.pathname.startsWith(base)
      ? requestUrl.pathname.slice(base.length) || "/"
      : requestUrl.pathname;

    try {
      const legacyGateMatch = pathname.match(/^\/gates\/catalog\/porton-(\d+)$/i);
      if (legacyGateMatch) {
        const legacyResponse = await fetch(
          `${apiOrigin}/api/gate-catalog/porton-${legacyGateMatch[1]}`,
          { signal: AbortSignal.timeout(750) },
        );
        if (legacyResponse.ok) {
          const legacyGate = await legacyResponse.json() as { slug?: string };
          if (legacyGate.slug) {
            const publicBase = base && base !== "/" ? base : "";
            const location = `${publicBase}/gates/catalog/${legacyGate.slug}${requestUrl.search}`;
            res.statusCode = 301;
            res.setHeader("Location", location);
            res.setHeader("Cache-Control", "public, max-age=31536000");
            res.end();
            return;
          }
        }
      }

      if (pathname === "/gates/catalog/hand-forged-scrollwork-gate") {
        const publicBase = base && base !== "/" ? base : "";
        res.statusCode = 301;
        res.setHeader("Location", `${publicBase}/gates/catalog/circular-rosette-scrollwork-gate${requestUrl.search}`);
        res.setHeader("Cache-Control", "public, max-age=31536000");
        res.end();
        return;
      }

      const response = await fetch(
        `${apiOrigin}/api/redirects/resolve?path=${encodeURIComponent(pathname)}`,
        { signal: AbortSignal.timeout(750) },
      );
      if (!response.ok) {
        next();
        return;
      }

      const payload = await response.json() as { toPath?: string | null };
      const target = payload.toPath;
      if (!target || target === pathname) {
        next();
        return;
      }

      const location = target.includes("?") || !requestUrl.search
        ? target
        : `${target}${requestUrl.search}`;
      res.statusCode = 301;
      res.setHeader("Location", location);
      res.setHeader("Cache-Control", "public, max-age=3600");
      res.end();
    } catch {
      // The API may start after Vite. Never make the public site unavailable
      // merely because the redirect resolver is temporarily unreachable.
      next();
    }
  };

  return {
    name: "iron-transformation-legacy-redirects",
    configureServer(server: any) {
      server.middlewares.use(handleRedirects);
    },
    configurePreviewServer(server: any) {
      server.middlewares.use(handleRedirects);
    },
  };
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function seoSlugForRequest(requestPath: string): string {
  const base = basePath.replace(/\/+$/, "");
  const pathname = decodeURIComponent((requestPath || "/").split("?")[0].split("#")[0] || "/");
  const stripped = base && base !== "/" && pathname.startsWith(base)
    ? pathname.slice(base.length) || "/"
    : pathname;
  const clean = stripped.replace(/^\/+|\/+$/g, "");
  if (!clean) return "home";
  return clean.startsWith("review/") ? "review/:token" : clean;
}

function replaceRuntimeMeta(html: string, selector: string, tag: string): string {
  const pattern = new RegExp(`<meta\\s+[^>]*${selector}[^>]*\\/?>`, "i");
  return pattern.test(html) ? html.replace(pattern, tag) : html.replace("</head>", `    ${tag}\n  </head>`);
}

function replaceRuntimeLink(html: string, tag: string): string {
  const pattern = /<link\s+[^>]*rel=["']canonical["'][^>]*\/?>/i;
  return pattern.test(html) ? html.replace(pattern, tag) : html.replace("</head>", `    ${tag}\n  </head>`);
}

function publicAssetUrl(value: string, canonical?: string | null): string {
  if (/^https?:\/\//i.test(value)) return value;
  const origin = canonical ? new URL(canonical).origin : "https://irontransformation.com";
  if (value.startsWith("objects/")) return `${origin}/api/storage/${value}`;
  return `${origin}/${value.replace(/^\/+/, "")}`;
}

function productAvailabilityLabel(data: Record<string, unknown>): string | null {
  if (typeof data.inventoryQuantity === "number" && Number.isFinite(data.inventoryQuantity)) {
    return data.inventoryQuantity <= 0 ? "Out of stock" : "In stock";
  }
  const normalized = String(data.availability || "").trim().toLowerCase().replace(/[\s-]+/g, "_");
  if (["in_stock", "instock", "available"].includes(normalized)) return "In stock";
  if (["out_of_stock", "sold_out", "unavailable"].includes(normalized)) return "Out of stock";
  if (["pre_order", "preorder"].includes(normalized)) return "Pre-order";
  if (["back_order", "backorder"].includes(normalized)) return "Back order";
  if (normalized === "discontinued") return "Discontinued";
  return null;
}

function stripProductOffers(markup: string): string {
  try {
    const parsed: unknown = JSON.parse(markup);
    const strip = (value: unknown): unknown => {
      if (Array.isArray(value)) return value.map(strip);
      if (!value || typeof value !== "object") return value;
      const next = Object.fromEntries(Object.entries(value).map(([key, child]) => [key, strip(child)]));
      if (next["@type"] === "Product") delete next.offers;
      return next;
    };
    return JSON.stringify(strip(parsed)) ?? markup;
  } catch {
    return markup;
  }
}

async function isUpcomingCatalogProduct(requestPath: string): Promise<boolean> {
  const pathname = requestPath.split("?")[0].split("#")[0];
  const apiPath = dynamicContentApiPath(pathname);
  if (!apiPath || !apiPath.startsWith("/api/products/")) return false;
  try {
    const response = await fetch(`${apiOrigin}${apiPath}`, { signal: AbortSignal.timeout(750) });
    if (!response.ok) return false;
    const product = await response.json() as { isUpcoming?: boolean };
    return product.isUpcoming === true;
  } catch {
    return false;
  }
}

async function injectCatalogPageContent(
  html: string,
  requestPath: string,
  canonical?: string | null,
): Promise<string> {
  const apiPath = dynamicContentApiPath(requestPath);
  if (!apiPath) return html;
  try {
    const response = await fetch(`${apiOrigin}${apiPath}`, { signal: AbortSignal.timeout(1_000) });
    if (!response.ok) return html;
    const data = await response.json() as Record<string, unknown>;
    if (apiPath.startsWith("/api/portfolio/")) {
      const images = [data.galleryImages, data.afterImages, data.beforeImages]
        .find((value) => Array.isArray(value) && value.length) as unknown[] | undefined;
      const image = images?.find((value): value is string => typeof value === "string" && Boolean(value.trim()));
      if (!image) return html;
      const alt = String(data.descriptionEn || data.description || data.titleEn || data.title || "Custom ironwork design").trim();
      const figure = `<figure class="seo-shell__project-image"><img src="${escapeHtml(publicAssetUrl(image, canonical))}" alt="${escapeHtml(alt)}" width="1200" height="900" /></figure>`;
      return /<figure class="seo-shell__project-image">/.test(html)
        ? html.replace(/<figure class="seo-shell__project-image">[\s\S]*?<\/figure>/i, () => figure)
        : html.replace(/(<p class="seo-shell__lead"[^>]*>[\s\S]*?<\/p>)/i, (lead) => `${lead}${figure}`);
    }
    const kind = apiPath.startsWith("/api/products/")
      ? "product"
      : apiPath.startsWith("/api/gate-catalog/")
        ? "gate"
        : apiPath.startsWith("/api/fence-catalog/")
          ? "fence"
          : "stair-railing";
    const name = String(data.nameEn || data.name || "Custom ironwork design").trim();
    const description = String(
      data.descriptionEn
        || data.description
        || data.descriptionEs
        || data.detailsEn
        || data.detailsEs
        || "",
    ).trim();
    const categoryLabel = kind === "product"
      ? (data.isShopItem === true ? "Iron Transformation · Shop product" : "Iron Transformation · Product catalog")
      : kind === "gate"
        ? "Custom iron gate"
        : kind === "fence"
          ? "Custom iron fence"
          : "Custom stair railing";
    const localizedDescription = description
      || (kind === "product"
        ? `Explore ${name}, a ${String(data.category || "custom")} ironwork product from Iron Transformation.`
        : `Explore the ${name} ${categoryLabel.toLowerCase()} design by Iron Transformation.`);
    const imageValues = Array.isArray(data.imageUrls)
      ? data.imageUrls
      : [data.imageUrl];
    const image = imageValues.find((value): value is string => typeof value === "string" && value.trim().length > 0);
    const figure = image
      ? `<figure class="seo-shell__project-image"><img src="${escapeHtml(publicAssetUrl(image, canonical))}" alt="${escapeHtml(String(data.descriptionEn || data.description || name).trim())}" width="1200" height="900" /><figcaption>${escapeHtml(name)}</figcaption></figure>`
      : "";

    const fields: Array<[string, unknown]> = kind === "product"
      ? [
          ["Category", data.category],
          ["Style", data.style],
          ["Material", data.material],
          ["Finish", data.finish],
          ["Specifications", data.specs],
          ...(data.isShopItem === true && typeof data.sku === "string" ? [["SKU", data.sku] as [string, unknown]] : []),
        ]
      : [
          ["Reference", data.code],
          ["Material", data.material],
        ];
    const visibleFields = fields.filter(([, value]) => typeof value === "string" && value.trim());
    if (kind === "product" && data.isShopItem === true && data.isUpcoming !== true
      && typeof data.price === "number" && Number.isFinite(data.price) && data.price > 0) {
      visibleFields.push(["Price", new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(data.price)]);
      const availability = productAvailabilityLabel(data);
      if (availability) visibleFields.push(["Availability", availability]);
    } else if (kind === "product" && data.isUpcoming === true) {
      visibleFields.push(["Availability", "Coming soon"]);
    }
    const details = String(data.detailsEn || data.detailsEs || "").trim();
    const fieldMarkup = visibleFields.length
      ? `<section><h2>Product details</h2><dl>${visibleFields.map(([label, value]) => `<div><dt>${escapeHtml(label)}</dt><dd>${escapeHtml(String(value))}</dd></div>`).join("")}</dl></section>`
      : "";
    const detailsMarkup = details
      ? `<section><h2>${kind === "gate" ? "Ornamental details" : "Design details"}</h2><p>${escapeHtml(details)}</p></section>`
      : "";
    let output = html
      .replace(/<p class="seo-shell__eyebrow" data-seo-catalog-eyebrow>[\s\S]*?<\/p>/i, `<p class="seo-shell__eyebrow" data-seo-catalog-eyebrow>${escapeHtml(categoryLabel)}</p>`)
      .replace(/<h1 data-seo-catalog-title>[\s\S]*?<\/h1>/i, `<h1 data-seo-catalog-title>${escapeHtml(name)}</h1>`)
      .replace(/<p class="seo-shell__lead" data-seo-catalog-lead>[\s\S]*?<\/p>/i, `<p class="seo-shell__lead" data-seo-catalog-lead>${escapeHtml(localizedDescription)}</p>`);
    output = output.replace("<div data-seo-catalog-content></div>", `${figure}${fieldMarkup}${detailsMarkup}`);
    return output;
  } catch {
    return html;
  }
}

async function injectRuntimeSeo(html: string, requestPath: string): Promise<string> {
  const slug = seoSlugForRequest(requestPath);
  try {
    const requestUrl = new URL(requestPath, "http://iron-transformation.local");
    const metadataUrl = new URL(`${apiOrigin}/api/seo/page-metadata`);
    metadataUrl.searchParams.set("slug", slug);
    const sharedImage = requestUrl.searchParams.get("share-image");
    if (sharedImage) metadataUrl.searchParams.set("share-image", sharedImage);
    const response = await fetch(
      metadataUrl.toString(),
      { signal: AbortSignal.timeout(1_000) },
    );
    if (!response.ok) return html;
    const upcomingProduct = await isUpcomingCatalogProduct(requestPath);
    const metadata = await response.json() as {
      metaTitle?: string | null;
      metaDescription?: string | null;
      ogTitle?: string | null;
      ogDescription?: string | null;
      ogImage?: string | null;
      ogUrl?: string | null;
      canonical?: string | null;
      robotsDirective?: string | null;
      schemaMarkup?: string | null;
    };
    let output = html;
    if (metadata.metaTitle) {
      output = output.replace(/<title>[\s\S]*?<\/title>/i, `<title>${escapeHtml(metadata.metaTitle)}</title>`);
    }
    if (metadata.metaDescription) {
      output = replaceRuntimeMeta(output, 'name=["\']description["\']', `<meta name="description" content="${escapeHtml(metadata.metaDescription)}" />`);
      output = replaceRuntimeMeta(output, 'property=["\']og:description["\']', `<meta property="og:description" content="${escapeHtml(metadata.ogDescription || metadata.metaDescription)}" />`);
    }
    if (metadata.ogTitle) {
      output = replaceRuntimeMeta(output, 'property=["\']og:title["\']', `<meta property="og:title" content="${escapeHtml(metadata.ogTitle)}" />`);
    }
    if (metadata.canonical) {
      output = replaceRuntimeLink(output, `<link rel="canonical" href="${escapeHtml(metadata.canonical)}" />`);
      output = replaceRuntimeMeta(output, 'property=["\']og:url["\']', `<meta property="og:url" content="${escapeHtml(metadata.ogUrl || metadata.canonical)}" />`);
    } else if (metadata.ogUrl) {
      output = replaceRuntimeMeta(output, 'property=["\']og:url["\']', `<meta property="og:url" content="${escapeHtml(metadata.ogUrl)}" />`);
    }
    if (metadata.ogImage) {
      const image = publicAssetUrl(metadata.ogImage, metadata.canonical);
      output = replaceRuntimeMeta(output, 'property=["\']og:image["\']', `<meta property="og:image" content="${escapeHtml(image)}" />`);
      output = replaceRuntimeMeta(output, 'name=["\']twitter:image["\']', `<meta name="twitter:image" content="${escapeHtml(image)}" />`);
    }
    if (metadata.robotsDirective) {
      output = replaceRuntimeMeta(output, 'name=["\']robots["\']', `<meta name="robots" content="${escapeHtml(metadata.robotsDirective)}" />`);
    }
    output = output.replace(/<script[^>]*data-seo-database-schema=["']true["'][^>]*>[\s\S]*?<\/script>/gi, "");
    if (metadata.schemaMarkup) {
      const cleanSchema = metadata.schemaMarkup.replace(/<script[^>]*>|<\/script>/gi, "").trim();
      const schemaBody = upcomingProduct ? stripProductOffers(cleanSchema) : cleanSchema;
      output = output.replace("</head>", `    <script type="application/ld+json" data-seo-database-schema="true">${schemaBody}</script>\n  </head>`);
    }
    return injectCatalogPageContent(output, requestPath, metadata.canonical);
  } catch {
    return html;
  }
}

async function dynamicPrerenderRoutes(): Promise<string[]> {
  const [
    portfolioResult,
    catalogProductsResult,
    shopProductsResult,
    gateResult,
    fenceResult,
    stairRailingResult,
  ] = await Promise.allSettled([
    (async () => {
      const response = await fetch(`${apiOrigin}/data/portfolio`, { signal: AbortSignal.timeout(2_000) });
      return response.ok ? await response.json() as Array<{ slug?: string | null }> : [];
    })(),
    (async () => {
      const response = await fetch(`${apiOrigin}/api/products?channel=catalog`, { signal: AbortSignal.timeout(2_000) });
      return response.ok ? await response.json() as Array<{ slug?: string | null }> : [];
    })(),
    (async () => {
      const response = await fetch(`${apiOrigin}/api/products?channel=shop`, { signal: AbortSignal.timeout(2_000) });
      return response.ok ? await response.json() as Array<{ slug?: string | null }> : [];
    })(),
    (async () => {
      const response = await fetch(`${apiOrigin}/api/gate-catalog`, { signal: AbortSignal.timeout(2_000) });
      return response.ok ? await response.json() as { gates?: Array<{ slug?: string | null }> } : { gates: [] };
    })(),
    (async () => {
      const response = await fetch(`${apiOrigin}/api/fence-catalog`, { signal: AbortSignal.timeout(2_000) });
      return response.ok ? await response.json() as { designs?: Array<{ slug?: string | null }> } : { designs: [] };
    })(),
    (async () => {
      const response = await fetch(`${apiOrigin}/api/stair-railing-catalog`, { signal: AbortSignal.timeout(2_000) });
      return response.ok ? await response.json() as { designs?: Array<{ slug?: string | null }> } : { designs: [] };
    })(),
  ]);
  const routes: string[] = [];
  if (portfolioResult.status === "fulfilled") {
    routes.push(...portfolioResult.value.flatMap((project) => project.slug ? [`/portfolio/${project.slug}`] : []));
  }
  const products = [
    ...(catalogProductsResult.status === "fulfilled" ? catalogProductsResult.value : []),
    ...(shopProductsResult.status === "fulfilled" ? shopProductsResult.value : []),
  ];
  routes.push(...new Set(products.flatMap((product) => product.slug ? [`/catalog/${product.slug}`] : [])));
  if (gateResult.status === "fulfilled") {
    routes.push(...(gateResult.value.gates ?? []).flatMap((gate) => gate.slug ? [`/gates/catalog/${gate.slug}`] : []));
  }
  if (fenceResult.status === "fulfilled") {
    routes.push(...(fenceResult.value.designs ?? []).flatMap((design) => design.slug ? [`/fencing/catalog/${design.slug}`] : []));
  }
  if (stairRailingResult.status === "fulfilled") {
    routes.push(...(stairRailingResult.value.designs ?? []).flatMap((design) => design.slug
      ? [`/stairs/catalog/${design.slug}`, `/railings/catalog/${design.slug}`]
      : []));
  }
  return routes;
}

function seoHtmlPlugin() {
  let command: "build" | "serve" = "serve";
  let root = path.resolve(import.meta.dirname);
  let outDir = path.resolve(import.meta.dirname, "dist/public");

  return {
    name: "iron-transformation-seo-html",
    configResolved(config: { command: "build" | "serve"; root: string; build: { outDir: string } }) {
      command = config.command;
      root = config.root;
      outDir = config.build.outDir;
    },
    async transformIndexHtml(html: string, ctx: { path?: string; originalUrl?: string }) {
      const requestPath = ctx.originalUrl || ctx.path || "/";
      return injectRuntimeSeo(await renderSeoHtml(html, requestPath, basePath), requestPath);
    },
    async closeBundle() {
      if (command !== "build") return;

      const builtIndex = await fs.readFile(path.resolve(outDir, "index.html"), "utf8");
      // Keep the token in the query string so the public booking page has a
      // stable, physical HTML route. This avoids relying on a wildcard rewrite
      // for /schedule/:token on custom-domain production traffic.
      const routes = [...new Set(["/book", ...PRERENDER_ROUTES, ...await dynamicPrerenderRoutes()])];
      await Promise.all(
        routes.filter((route) => route !== "/").map(async (route) => {
          const routeName = route.replace(/^\/+/, "");
          const routeHtml = await injectRuntimeSeo(renderSeoHtml(builtIndex, route, basePath), route);
          const routeDir = path.resolve(outDir, routeName);
          await fs.mkdir(routeDir, { recursive: true });
          await Promise.all([
            fs.writeFile(path.join(routeDir, "index.html"), routeHtml, "utf8"),
            fs.writeFile(path.resolve(outDir, `${routeName}.html`), routeHtml, "utf8"),
          ]);
        }),
      );
    },
  };
}

export default defineConfig({
  base: basePath,
  plugins: [
    react(),
    tailwindcss(),
    legacyRedirectPlugin(),
    frontendNotFoundStatusPlugin(),
    seoHtmlPlugin(),
    runtimeErrorOverlay(),
  ],
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, 'src'),
      '@assets': path.resolve(
        import.meta.dirname,
        '..',
        '..',
        'attached_assets',
      ),
    },
    dedupe: ['react', 'react-dom'],
  },
  root: path.resolve(import.meta.dirname),
  build: {
    outDir: path.resolve(import.meta.dirname, 'dist/public'),
    emptyOutDir: true,
    rollupOptions: {
      output: {
        manualChunks: {
          'vendor-react': ['react', 'react-dom', 'wouter'],
          'vendor-query': ['@tanstack/react-query'],
          'vendor-i18n': ['i18next', 'react-i18next'],
          'vendor-icons': ['lucide-react'],
        },
      },
    },
  },
  server: {
    port,
    strictPort: true,
    host: '0.0.0.0',
    allowedHosts: true,
    headers: {
      'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
      Pragma: 'no-cache',
      Expires: '0',
    },
    fs: {
      strict: true,
    },
  },
  preview: {
    port,
    host: '0.0.0.0',
    allowedHosts: true,
    headers: {
      'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
      Pragma: 'no-cache',
      Expires: '0',
    },
  },
});
