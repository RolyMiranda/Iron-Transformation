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

function normalizeDynamicPath(pathname) {
  const withoutIndex = pathname.replace(/\/index\.html$/i, "");
  return withoutIndex.endsWith(".html")
    ? withoutIndex.slice(0, -5) || "/"
    : withoutIndex || "/";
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
  const clean = normalizeDynamicPath(pathname).replace(/^\/+|\/+$/g, "");
  if (!clean) return "home";
  return clean.startsWith("review/") ? "review/:token" : clean;
}

function dynamicContentApiPath(pathname) {
  const normalizedPath = normalizeDynamicPath(pathname);
  const portfolioMatch = normalizedPath.match(/^\/portfolio\/([^/]+)$/);
  if (portfolioMatch) return `/api/portfolio/${encodeURIComponent(portfolioMatch[1])}`;
  const catalogMatch = normalizedPath.match(/^\/catalog\/([^/]+)$/);
  if (catalogMatch) return `/api/products/${encodeURIComponent(catalogMatch[1])}`;
  const gateMatch = normalizedPath.match(/^\/gates\/catalog\/([^/]+)$/);
  if (gateMatch) return `/api/gate-catalog/${encodeURIComponent(gateMatch[1])}`;
  const fenceMatch = normalizedPath.match(/^\/fencing\/catalog\/([^/]+)$/);
  if (fenceMatch) return `/api/fence-catalog/${encodeURIComponent(fenceMatch[1])}`;
  const stairRailingMatch = normalizedPath.match(/^\/(?:stairs|railings)\/catalog\/([^/]+)$/);
  if (stairRailingMatch) return `/api/stair-railing-catalog/${encodeURIComponent(stairRailingMatch[1])}`;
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

function productAvailabilityLabel(data) {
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
  if (!apiPath || !normalizeDynamicPath(pathname).startsWith("/catalog/")) return false;
  try {
    const response = await fetch(`${apiOrigin}${apiPath}`, { signal: AbortSignal.timeout(750) });
    if (!response.ok) return false;
    const product = await response.json();
    return product?.isUpcoming === true;
  } catch {
    return false;
  }
}

async function injectCatalogPageContent(body, pathname, canonical) {
  const apiPath = dynamicContentApiPath(pathname);
  if (!apiPath) return body;
  try {
    const response = await fetch(`${apiOrigin}${apiPath}`, { signal: AbortSignal.timeout(1_000) });
    if (!response.ok) return body;
    const data = await response.json();
    if (apiPath.startsWith("/api/portfolio/")) {
      const images = [data.galleryImages, data.afterImages, data.beforeImages]
        .find((value) => Array.isArray(value) && value.length);
      const image = images?.find((value) => typeof value === "string" && value.trim());
      if (!image) return body;
      const alt = String(data.descriptionEn || data.description || data.titleEn || data.title || "Custom ironwork design").trim();
      const figure = `<figure class="seo-shell__project-image"><img src="${escapeHtml(publicAssetUrl(image, canonical))}" alt="${escapeHtml(alt)}" width="1200" height="900" /></figure>`;
      const html = body.toString("utf8");
      return Buffer.from(/<figure class="seo-shell__project-image">/.test(html)
        ? html.replace(/<figure class="seo-shell__project-image">[\s\S]*?<\/figure>/i, () => figure)
        : html.replace(/(<p class="seo-shell__lead"[^>]*>[\s\S]*?<\/p>)/i, (lead) => `${lead}${figure}`), "utf8");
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
    const lead = description
      || (kind === "product"
        ? `Explore ${name}, a ${String(data.category || "custom")} ironwork product from Iron Transformation.`
        : `Explore the ${name} ${categoryLabel.toLowerCase()} design by Iron Transformation.`);
    const imageValues = Array.isArray(data.imageUrls) ? data.imageUrls : [data.imageUrl];
    const image = imageValues.find((value) => typeof value === "string" && value.trim());
    const figure = image
      ? `<figure class="seo-shell__project-image"><img src="${escapeHtml(publicAssetUrl(image, canonical))}" alt="${escapeHtml(String(data.descriptionEn || data.description || name).trim())}" width="1200" height="900" /><figcaption>${escapeHtml(name)}</figcaption></figure>`
      : "";
    const fields = kind === "product"
      ? [
          ["Category", data.category],
          ["Style", data.style],
          ["Material", data.material],
          ["Finish", data.finish],
          ["Specifications", data.specs],
          ...(data.isShopItem === true && typeof data.sku === "string" ? [["SKU", data.sku]] : []),
        ]
      : [["Reference", data.code], ["Material", data.material]];
    const visibleFields = fields.filter(([, value]) => typeof value === "string" && value.trim());
    if (kind === "product" && data.isShopItem === true && data.isUpcoming !== true
      && typeof data.price === "number" && Number.isFinite(data.price) && data.price > 0) {
      visibleFields.push(["Price", new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(data.price)]);
      const availability = productAvailabilityLabel(data);
      if (availability) visibleFields.push(["Availability", availability]);
    } else if (kind === "product" && data.isUpcoming === true) {
      visibleFields.push(["Availability", "Coming soon"]);
    }
    const detailText = String(data.detailsEn || data.detailsEs || "").trim();
    const fieldMarkup = visibleFields.length
      ? `<section><h2>Product details</h2><dl>${visibleFields.map(([label, value]) => `<div><dt>${escapeHtml(label)}</dt><dd>${escapeHtml(String(value))}</dd></div>`).join("")}</dl></section>`
      : "";
    const detailsMarkup = detailText
      ? `<section><h2>${kind === "gate" ? "Ornamental details" : "Design details"}</h2><p>${escapeHtml(detailText)}</p></section>`
      : "";
    let output = body.toString("utf8")
      .replace(/<p class="seo-shell__eyebrow" data-seo-catalog-eyebrow>[\s\S]*?<\/p>/i, `<p class="seo-shell__eyebrow" data-seo-catalog-eyebrow>${escapeHtml(categoryLabel)}</p>`)
      .replace(/<h1 data-seo-catalog-title>[\s\S]*?<\/h1>/i, `<h1 data-seo-catalog-title>${escapeHtml(name)}</h1>`)
      .replace(/<p class="seo-shell__lead" data-seo-catalog-lead>[\s\S]*?<\/p>/i, `<p class="seo-shell__lead" data-seo-catalog-lead>${escapeHtml(lead)}</p>`);
    output = output.replace("<div data-seo-catalog-content></div>", `${figure}${fieldMarkup}${detailsMarkup}`);
    return Buffer.from(output, "utf8");
  } catch {
    return body;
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
    return injectCatalogPageContent(Buffer.from(output, "utf8"), pathname, metadata.canonical);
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

  if (dynamicContentApiPath(decodedPath)) {
    return fileExists(path.join(publicDir, "index.html"));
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