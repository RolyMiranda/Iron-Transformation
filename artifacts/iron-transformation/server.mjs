import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const rootDir = path.dirname(fileURLToPath(import.meta.url));
const publicDir = path.join(rootDir, "dist", "public");
const port = Number(process.env.PORT || "21321");
const basePath = process.env.BASE_PATH || "/";
const apiOrigin = process.env.API_ORIGIN || "http://127.0.0.1:8080";

const CONTENT_TYPES = {
  ".css": "text/css; charset=utf-8",
  ".gif": "image/gif",
  ".html": "text/html; charset=utf-8",
  ".ico": "image/x-icon",
  ".jpeg": "image/jpeg",
  ".jpg": "image/jpeg",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".map": "application/json; charset=utf-8",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".webp": "image/webp",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
};

function stripBasePath(pathname) {
  const base = basePath.replace(/\/+$/, "");
  return base && base !== "/" && pathname.startsWith(base)
    ? pathname.slice(base.length) || "/"
    : pathname;
}

function appendQuery(target, search) {
  return target.includes("?") || !search ? target : `${target}${search}`;
}

function escapeHtml(value) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function seoSlugForPath(pathname) {
  const clean = pathname.replace(/^\/+|\/+$/g, "");
  if (!clean) return "home";
  return clean.startsWith("review/") ? "review/:token" : clean;
}

function dynamicContentApiPath(pathname) {
  const portfolioMatch = pathname.match(/^\/portfolio\/([^/]+)$/);
  if (portfolioMatch) return `/api/portfolio/${encodeURIComponent(portfolioMatch[1])}`;
  const catalogMatch = pathname.match(/^\/catalog\/([^/]+)$/);
  if (catalogMatch) return `/api/products/${encodeURIComponent(catalogMatch[1])}`;
  return null;
}

async function dynamicContentExists(pathname) {
  const apiPath = dynamicContentApiPath(pathname);
  if (!apiPath) return null;
  try {
    const response = await fetch(`${apiOrigin}${apiPath}`, {
      signal: AbortSignal.timeout(750),
    });
    return response.ok;
  } catch {
    return null;
  }
}

function replaceMeta(html, selector, tag) {
  const pattern = new RegExp(`<meta\\s+[^>]*${selector}[^>]*\\/?>`, "i");
  return pattern.test(html) ? html.replace(pattern, tag) : html.replace("</head>", `    ${tag}\n  </head>`);
}

function replaceCanonical(html, tag) {
  const pattern = /<link\s+[^>]*rel=["']canonical["'][^>]*\/?>/i;
  return pattern.test(html) ? html.replace(pattern, tag) : html.replace("</head>", `    ${tag}\n  </head>`);
}

function publicAssetUrl(value, canonical) {
  if (/^https?:\/\//i.test(value)) return value;
  const origin = canonical ? new URL(canonical).origin : "https://irontransformation.com";
  if (value.startsWith("objects/")) return `${origin}/api/storage/${value}`;
  return `${origin}/${value.replace(/^\/+/, "")}`;
}

function stripProductOffers(markup) {
  try {
    const parsed = JSON.parse(markup);
    const strip = (value) => {
      if (Array.isArray(value)) return value.map(strip);
      if (!value || typeof value !== "object") return value;
      const next = Object.fromEntries(Object.entries(value).map(([key, child]) => [key, strip(child)]));
      if (next["@type"] === "Product") delete next.offers;
      return next;
    };
    return JSON.stringify(strip(parsed)) || markup;
  } catch {
    return markup;
  }
}

async function isUpcomingCatalogProduct(pathname) {
  const apiPath = dynamicContentApiPath(pathname);
  if (!apiPath || !pathname.startsWith("/catalog/")) return false;
  try {
    const response = await fetch(`${apiOrigin}${apiPath}`, { signal: AbortSignal.timeout(750) });
    if (!response.ok) return false;
    const product = await response.json();
    return product?.isUpcoming === true;
  } catch {
    return false;
  }
}

async function injectRuntimeSeo(body, pathname, sharedImage) {
  try {
    const metadataUrl = new URL("/api/seo/page-metadata", apiOrigin);
    metadataUrl.searchParams.set("slug", seoSlugForPath(pathname));
    if (sharedImage) metadataUrl.searchParams.set("share-image", sharedImage);
    const response = await fetch(
      metadataUrl,
      { signal: AbortSignal.timeout(1_000) },
    );
    if (!response.ok) return body;
    const metadata = await response.json();
    const upcomingProduct = await isUpcomingCatalogProduct(pathname);
    let output = body.toString("utf8");
    if (metadata.metaTitle) {
      output = output.replace(/<title>[\s\S]*?<\/title>/i, `<title>${escapeHtml(metadata.metaTitle)}</title>`);
    }
    if (metadata.metaDescription) {
      output = replaceMeta(output, 'name=["\']description["\']', `<meta name="description" content="${escapeHtml(metadata.metaDescription)}" />`);
      output = replaceMeta(output, 'property=["\']og:description["\']', `<meta property="og:description" content="${escapeHtml(metadata.ogDescription || metadata.metaDescription)}" />`);
    }
    if (metadata.ogTitle) {
      output = replaceMeta(output, 'property=["\']og:title["\']', `<meta property="og:title" content="${escapeHtml(metadata.ogTitle)}" />`);
    }
    if (metadata.canonical) {
      output = replaceCanonical(output, `<link rel="canonical" href="${escapeHtml(metadata.canonical)}" />`);
      output = replaceMeta(output, 'property=["\']og:url["\']', `<meta property="og:url" content="${escapeHtml(metadata.ogUrl || metadata.canonical)}" />`);
    }
    if (metadata.ogImage) {
      const image = publicAssetUrl(metadata.ogImage, metadata.canonical);
      output = replaceMeta(output, 'property=["\']og:image["\']', `<meta property="og:image" content="${escapeHtml(image)}" />`);
      output = replaceMeta(output, 'property=["\']og:image:secure_url["\']', `<meta property="og:image:secure_url" content="${escapeHtml(image)}" />`);
      output = replaceMeta(output, 'name=["\']twitter:image["\']', `<meta name="twitter:image" content="${escapeHtml(image)}" />`);
    }
    if (metadata.robotsDirective) {
      output = replaceMeta(output, 'name=["\']robots["\']', `<meta name="robots" content="${escapeHtml(metadata.robotsDirective)}" />`);
    }
    output = output.replace(/<script[^>]*data-seo-database-schema=["']true["'][^>]*>[\s\S]*?<\/script>/gi, "");
    if (metadata.schemaMarkup) {
      const cleanSchema = metadata.schemaMarkup.replace(/<script[^>]*>|<\/script>/gi, "").trim();
      const schemaBody = upcomingProduct ? stripProductOffers(cleanSchema) : cleanSchema;
      output = output.replace("</head>", `    <script type="application/ld+json" data-seo-database-schema="true">${schemaBody}</script>\n  </head>`);
    }
    return Buffer.from(output, "utf8");
  } catch {
    return body;
  }
}

async function resolveRedirect(pathname) {
  const url = `${apiOrigin}/api/redirects/resolve?path=${encodeURIComponent(pathname)}`;
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(750) });
    if (!response.ok) return null;
    const payload = await response.json();
    return typeof payload.toPath === "string" ? payload.toPath : null;
  } catch {
    return null;
  }
}

async function fileExists(filePath) {
  try {
    const info = await stat(filePath);
    return info.isFile() ? filePath : null;
  } catch {
    return null;
  }
}

async function resolveStaticFile(pathname) {
  let decodedPath;
  try {
    decodedPath = decodeURIComponent(pathname);
  } catch {
    return null;
  }

  if (decodedPath.includes("\0") || decodedPath.split("/").includes("..")) {
    return null;
  }

  const relativePath = decodedPath.replace(/^\/+/, "");
  const directPath = path.join(publicDir, relativePath);
  const candidates = decodedPath.endsWith("/")
    ? [path.join(directPath, "index.html")]
    : [
        directPath,
        path.join(directPath, "index.html"),
      ];

  for (const candidate of candidates) {
    const resolved = await fileExists(candidate);
    if (resolved) return resolved;
  }

  // Match the existing static catch-all behavior for client-side routes.
  if (!path.extname(decodedPath)) {
    return fileExists(path.join(publicDir, "index.html"));
  }
  return null;
}

const server = createServer(async (req, res) => {
  if (req.method !== "GET" && req.method !== "HEAD") {
    res.writeHead(405, { Allow: "GET, HEAD" });
    res.end();
    return;
  }

  const requestUrl = new URL(req.url || "/", "http://iron-transformation.local");
  const pathname = stripBasePath(requestUrl.pathname);

  if (pathname.startsWith("/api/") || pathname === "/api") {
    res.writeHead(404);
    res.end();
    return;
  }

  const target = await resolveRedirect(pathname);
  if (target && target !== pathname) {
    res.writeHead(301, {
      Location: appendQuery(target, requestUrl.search),
      "Cache-Control": "public, max-age=3600",
    });
    res.end();
    return;
  }

  const filePath = await resolveStaticFile(pathname);
  if (!filePath) {
    res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Not found");
    return;
  }

  const dynamicExists = await dynamicContentExists(pathname);
  const isMissingDynamicPage = dynamicExists === false;
  const extension = path.extname(filePath).toLowerCase();
  const rawBody = await readFile(filePath);
  const sharedImage = requestUrl.searchParams.get("share-image") || undefined;
  const body = extension === ".html" ? await injectRuntimeSeo(rawBody, pathname, sharedImage) : rawBody;
  res.writeHead(isMissingDynamicPage ? 404 : 200, {
    "Content-Type": CONTENT_TYPES[extension] || "application/octet-stream",
    "Content-Length": body.byteLength,
    "Cache-Control": extension === ".html" ? "no-cache" : "public, max-age=31536000, immutable",
  });
  if (req.method === "HEAD") {
    res.end();
  } else {
    res.end(body);
  }
});

server.listen(port, "0.0.0.0", () => {
  console.log(`Iron Transformation web server listening on ${port}`);
});