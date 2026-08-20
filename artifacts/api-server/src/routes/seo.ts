import { Router, type IRouter } from "express";
import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";
import {
  db,
  seoPagesTable,
  seoSettingsTable,
  seoImageAltsTable,
  productsTable,
  portfolioTable,
  seoAgentSettingsTable,
  seoAgentRunsTable,
  seoRecommendationsTable,
  seoChangeLogTable,
  type SeoSettings,
} from "@workspace/db";
import { adminAuth } from "../middleware/adminAuth";
import { streamCompletion, callCompletion } from "../lib/aiProvider";
import { slugify } from "../lib/seoSlug";
import {
  DEFAULT_AGENT_KEYWORDS,
  DEFAULT_PRIMARY_KEYWORDS,
  KEYWORD_TARGETS,
  keywordStringsForPage,
  keywordsForPage,
} from "../lib/keywordStrategy";

const router: IRouter = Router();

const DEFAULT_BUSINESS_PROFILE = {
  siteName: "Iron Transformation",
  siteUrl: "https://irontransformation.com",
  siteDescription:
    "Custom iron fabrication studio specializing in hand-forged railings, gates, doors, fences, and architectural metalwork throughout Florida.",
  businessPhone: "+1 813 797 2316",
  businessAddress: "Clearwater, FL",
  serviceArea: "All of Florida",
  businessHours: "Lun–Vie 8AM–5PM · Sáb 9AM–2PM",
  email: "info@irontransformation.com",
  openingHoursSpecification: [
    {
      "@type": "OpeningHoursSpecification",
      dayOfWeek: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"],
      opens: "08:00",
      closes: "17:00",
    },
    {
      "@type": "OpeningHoursSpecification",
      dayOfWeek: "Saturday",
      opens: "09:00",
      closes: "14:00",
    },
  ],
};

const PUBLIC_SITE_URL = "https://irontransformation.com";

function normalizeSiteUrl(value: string | null | undefined): string {
  const candidate = value?.trim().replace(/\/$/, "");
  if (
    !candidate
    || /yourdomain\.com|example\.com/i.test(candidate)
    || /^https?:\/\/iron-transformation\.replit\.app$/i.test(candidate)
  ) {
    return PUBLIC_SITE_URL;
  }
  return candidate;
}

// ── SEO page catalog ─────────────────────────────────────────────────────────
// This is the source of truth for routes that are not backed by a database
// record. Database-backed routes (products, projects and city pages) are
// appended dynamically below, so new content automatically appears in the
// admin SEO manager without a second manual registration step.
const STATIC_SEO_PAGES = [
  { slug: "home", path: "/", pageTitle: "Home", category: "Páginas principales", h1: "Forged in Fire. Built for Generations." },
  { slug: "shop", path: "/shop", pageTitle: "Shop", category: "Páginas principales", h1: "The Iron Transformation Collection" },
  { slug: "catalog", path: "/catalog", pageTitle: "Product Catalog", category: "Páginas principales", h1: "Iron Railings, Gates & Doors" },
  {
    slug: "gates",
    path: "/gates",
    pageTitle: "Custom Iron Gates",
    category: "Landing pages",
    h1: "Custom Iron Gates in Florida",
    defaultMetaTitle: "Custom Iron Gates Florida | Iron Transformation",
    defaultMetaDescription: "Custom iron gates, wrought iron driveway gates, and pedestrian gates fabricated and installed by Iron Transformation across Florida.",
  },
  {
    slug: "fencing",
    path: "/fencing",
    pageTitle: "Custom Iron Fencing",
    category: "Landing pages",
    h1: "Custom Iron Fencing in Florida",
    defaultMetaTitle: "Ornamental Iron Fencing Florida | Iron Transformation",
    defaultMetaDescription: "Ornamental iron fencing, custom iron fences, and security fencing designed and fabricated by Iron Transformation across Florida.",
  },
  {
    slug: "railings",
    path: "/railings",
    pageTitle: "Custom Iron Railings",
    category: "Landing pages",
    h1: "Custom Iron Railings in Florida",
    defaultMetaTitle: "Custom Iron Railings Florida | Iron Transformation",
    defaultMetaDescription: "Custom iron railings, stair railings, handrails, and balcony railings fabricated for Florida homes and commercial properties.",
  },
  {
    slug: "stairs",
    path: "/stairs",
    pageTitle: "Custom Iron Staircases",
    category: "Landing pages",
    h1: "Custom Iron Staircases in Florida",
    defaultMetaTitle: "Custom Iron Staircases Florida | Iron Transformation",
    defaultMetaDescription: "Custom iron staircases, spiral stairs, and exterior stair railings designed and fabricated by Iron Transformation in Florida.",
  },
  {
    slug: "services",
    path: "/services",
    pageTitle: "Custom Ironwork Services in Florida",
    category: "Landing pages",
    h1: "Custom Ironwork Services in Florida",
    defaultMetaTitle: "Custom Ironwork Services Florida | Iron Transformation",
    defaultMetaDescription: "Explore custom iron doors, gates, fencing, railings, staircases, and architectural metalwork from Iron Transformation in Florida.",
  },
  {
    slug: "iron-doors",
    path: "/iron-doors",
    pageTitle: "Custom Iron Doors",
    category: "Landing pages",
    h1: "Custom Iron Doors in Florida",
    defaultMetaTitle: "Custom Iron Doors Florida | Iron Transformation",
    defaultMetaDescription: "Custom iron entry doors and wrought iron doors designed, fabricated, finished, and installed by Iron Transformation across Florida.",
  },
  { slug: "portfolio", path: "/portfolio", pageTitle: "Portfolio", category: "Páginas principales", h1: "Our Work Across Tampa Bay" },
  { slug: "about", path: "/about", pageTitle: "About Us", category: "Páginas principales", h1: "Tampa Bay's Premier Iron Fabricators" },
  { slug: "help", path: "/help", pageTitle: "Help & FAQ", category: "Páginas principales", h1: "How Can We Help?" },
  { slug: "track-order", path: "/track-order", pageTitle: "Track Order", category: "Páginas principales", h1: "Track Your Order" },
  { slug: "privacy-policy", path: "/privacy-policy", pageTitle: "Privacy Policy", category: "Legal", h1: "Privacy Policy", defaultMetaTitle: "Privacy Policy | Iron Transformation", defaultMetaDescription: "Learn how Iron Transformation handles information from quote requests, store orders, accounts, cookies, and customer communications." },
  { slug: "terms-and-conditions", path: "/terms-and-conditions", pageTitle: "Terms & Conditions", category: "Legal", h1: "Terms & Conditions", defaultMetaTitle: "Terms & Conditions | Iron Transformation", defaultMetaDescription: "Review the terms for Iron Transformation website use, custom ironwork quotes, store orders, payments, and customer communications." },
  { slug: "shipping-delivery", path: "/shipping-delivery", pageTitle: "Shipping & Delivery", category: "Legal", h1: "Shipping & Delivery", defaultMetaTitle: "Shipping & Delivery | Iron Transformation", defaultMetaDescription: "Learn how Iron Transformation coordinates store delivery, tracking, custom project installation, estimates, and damaged shipments." },
  { slug: "returns-refunds", path: "/returns-refunds", pageTitle: "Returns & Refunds", category: "Legal", h1: "Returns & Refunds", defaultMetaTitle: "Returns & Refunds | Iron Transformation", defaultMetaDescription: "Review Iron Transformation return, refund, exchange, damaged shipment, and custom-made project guidelines." },
  { slug: "cookie-policy", path: "/cookie-policy", pageTitle: "Cookie Policy", category: "Legal", h1: "Cookie Policy", defaultMetaTitle: "Cookie Policy | Iron Transformation", defaultMetaDescription: "Learn how Iron Transformation uses essential cookies and optional analytics and how to update your preferences." },
  { slug: "accessibility", path: "/accessibility", pageTitle: "Accessibility Statement", category: "Legal", h1: "Accessibility Statement", defaultMetaTitle: "Accessibility Statement | Iron Transformation", defaultMetaDescription: "Read Iron Transformation’s accessibility commitment and learn how to request assistance using our website." },
  { slug: "quote", path: "/quote", pageTitle: "Get a Quote", category: "Conversiones", h1: "Request a Free Estimate" },
  { slug: "cart", path: "/cart", pageTitle: "Cart", category: "Conversiones", h1: "Your Cart", robotsDirective: "noindex, follow" },
  { slug: "checkout", path: "/checkout", pageTitle: "Checkout", category: "Conversiones", h1: "Checkout", robotsDirective: "noindex, follow" },
  { slug: "account", path: "/account", pageTitle: "Account", category: "Cuenta", h1: "Your Account", robotsDirective: "noindex, nofollow" },
  { slug: "login", path: "/login", pageTitle: "Sign In", category: "Cuenta", h1: "Sign In", robotsDirective: "noindex, nofollow" },
  { slug: "register", path: "/register", pageTitle: "Create Account", category: "Cuenta", h1: "Create Account", robotsDirective: "noindex, nofollow" },
  { slug: "review/:token", path: "/review/:token", pageTitle: "Customer Review", category: "Sistema", h1: "Share Your Experience", robotsDirective: "noindex, nofollow" },
];

const CITY_SEO_PAGES = [
  ["clearwater", "Clearwater", "Pinellas County"],
  ["tampa", "Tampa", "Hillsborough County"],
  ["st-petersburg", "St. Petersburg", "Pinellas County"],
  ["orlando", "Orlando", "Orange County"],
  ["jacksonville", "Jacksonville", "Duval County"],
  ["miami", "Miami", "Miami-Dade County"],
  ["fort-lauderdale", "Fort Lauderdale", "Broward County"],
  ["naples", "Naples", "Collier County"],
  ["fort-myers", "Fort Myers", "Lee County"],
  ["sarasota", "Sarasota", "Sarasota County"],
  ["lakeland", "Lakeland", "Polk County"],
  ["gainesville", "Gainesville", "Alachua County"],
  ["ocala", "Ocala", "Marion County"],
  ["daytona-beach", "Daytona Beach", "Volusia County"],
  ["brandon", "Brandon", "Hillsborough County"],
  ["wesley-chapel", "Wesley Chapel", "Pasco County"],
  ["new-port-richey", "New Port Richey", "Pasco County"],
  ["riverview", "Riverview", "Hillsborough County"],
  ["lutz", "Lutz", "Hillsborough County"],
  ["land-o-lakes", "Land O Lakes", "Pasco County"],
  ["sun-city-center", "Sun City Center", "Hillsborough County"],
] as const;

type SeoCatalogEntry = {
  slug: string;
  path: string;
  pageTitle: string;
  category: string;
  h1?: string | null;
  robotsDirective?: string;
  isDynamic?: boolean;
  source?: string;
  entityId?: number;
  defaultMetaTitle?: string;
  defaultMetaDescription?: string;
  defaultOgImage?: string | null;
};

function cityCatalogEntries(): SeoCatalogEntry[] {
  return CITY_SEO_PAGES.map(([slug, name, county]) => ({
    slug: `services/${slug}`,
    path: `/services/${slug}`,
    pageTitle: `${name} Service Area`,
    category: "Páginas locales",
    h1: `Custom Ironwork in ${name}`,
    isDynamic: true,
    source: "city",
    defaultMetaTitle: `Custom Ironwork in ${name}, FL | Iron Transformation`,
    defaultMetaDescription: `Custom iron gates, railings, doors, fences, and architectural metalwork for ${name}, Florida. Serving ${county} with free estimates.`,
  }));
}

function staticCatalogEntries(): SeoCatalogEntry[] {
  return STATIC_SEO_PAGES.map((page) => ({
    ...page,
    robotsDirective: page.robotsDirective ?? "index, follow",
    source: "static",
  }));
}

function mergeSeoRow(entry: SeoCatalogEntry, row?: typeof seoPagesTable.$inferSelect) {
  return {
    ...entry,
    ...(row ?? {}),
    pageTitle: row?.pageTitle || entry.pageTitle,
    h1: row?.h1 ?? entry.h1 ?? null,
    robotsDirective: row?.robotsDirective || entry.robotsDirective || "index, follow",
    isConfigured: Boolean(row),
  };
}

function publicDescription(value: string | null | undefined, fallback: string): string {
  if (!value?.trim()) return fallback;
  try {
    const localized = JSON.parse(value) as { en?: unknown; es?: unknown };
    if (typeof localized.en === "string" && localized.en.trim()) return localized.en.trim();
    if (typeof localized.es === "string" && localized.es.trim()) return localized.es.trim();
  } catch {
    // Legacy descriptions are already plain text.
  }
  return value.trim();
}

async function buildSeoCatalog() {
  const [rows, products, projects] = await Promise.all([
    db.select().from(seoPagesTable),
    db.select().from(productsTable),
    db.select().from(portfolioTable),
  ]);
  const bySlug = new Map(rows.map((row) => [row.slug, row]));
  const entries: SeoCatalogEntry[] = [
    ...staticCatalogEntries(),
    ...cityCatalogEntries(),
    ...products.map((product): SeoCatalogEntry => ({
      slug: `catalog/${product.slug || slugify(product.name)}`,
      path: `/catalog/${product.slug || slugify(product.name)}`,
      pageTitle: product.name,
      category: "Productos",
      h1: product.name,
      isDynamic: true,
      source: "product",
      entityId: product.id,
      robotsDirective: product.isActive ? "index, follow" : "noindex, nofollow",
      defaultMetaTitle: `${product.name} | Custom Ironwork | Iron Transformation`,
      defaultMetaDescription: product.description || `Explore ${product.name}, custom ${product.category.toLowerCase()} fabricated by Iron Transformation in Florida.`,
      defaultOgImage: product.imageUrls?.[0] ?? null,
    })),
    ...projects.map((project): SeoCatalogEntry => ({
      slug: `portfolio/${project.slug || slugify(project.title)}`,
      path: `/portfolio/${project.slug || slugify(project.title)}`,
      pageTitle: project.title,
      category: "Portfolio",
      h1: project.title,
      isDynamic: true,
      source: "portfolio",
      entityId: project.id,
      defaultMetaTitle: `${project.title} | Custom Ironwork Portfolio | Iron Transformation`,
      defaultMetaDescription: publicDescription(
        project.description,
        `See ${project.title}, a custom ${project.type.toLowerCase()} project in ${project.city}, Florida.`,
      ),
      defaultOgImage: project.afterImages?.[0] ?? null,
    })),
  ];

  // Keep manually saved SEO records visible even if a future content type is
  // not yet known by this catalog. This prevents an editor's saved work from
  // disappearing from the admin panel.
  const known = new Set(entries.map((entry) => entry.slug));
  for (const row of rows) {
    if (!known.has(row.slug)) {
      entries.push({
        slug: row.slug,
        path: `/${row.slug}`,
        pageTitle: row.pageTitle || row.slug,
        category: "Otras páginas",
        source: "saved",
      });
    }
  }

  return { entries, bySlug };
}

function defaultSeoPayload(entry: SeoCatalogEntry) {
  return {
    metaTitle: entry.defaultMetaTitle ?? `${entry.pageTitle} | Iron Transformation – Clearwater, FL`,
    metaDescription: entry.defaultMetaDescription ?? null,
    ogTitle: entry.defaultMetaTitle ?? entry.pageTitle,
    ogDescription: entry.defaultMetaDescription ?? null,
    ogImage: entry.defaultOgImage ?? null,
     canonical: `${PUBLIC_SITE_URL}${entry.path.replace(":token", "")}`,
  };
}

// ── Public: sitemap (no auth) ─────────────────────────────────────────────
type SitemapUrl = {
  loc: string;
  priority?: string;
  changefreq?: string;
  lastmod?: string;
};

type SitemapGroup = {
  key: string;
  label: string;
  urls: SitemapUrl[];
};

const SITEMAP_GROUP_PATHS: Record<string, string> = {
  pages: "/sitemap-pages.xml",
  services: "/sitemap-services.xml",
  locations: "/sitemap-locations.xml",
  portfolio: "/sitemap-portfolio.xml",
  products: "/sitemap-products.xml",
  legal: "/sitemap-legal.xml",
};

function escapeXml(value: string): string {
  return value.replace(/[<>&'"]/g, (character) => ({
    "<": "&lt;",
    ">": "&gt;",
    "&": "&amp;",
    "'": "&apos;",
    "\"": "&quot;",
  }[character] ?? character));
}

function renderSitemapUrlset(urls: SitemapUrl[]): string {
  const entries = urls.map((url) =>
    `  <url>\n    <loc>${escapeXml(url.loc)}</loc>${url.changefreq ? `\n    <changefreq>${url.changefreq}</changefreq>` : ""}${url.priority ? `\n    <priority>${url.priority}</priority>` : ""}${url.lastmod ? `\n    <lastmod>${url.lastmod}</lastmod>` : ""}\n  </url>`,
  );
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries.join("\n")}\n</urlset>`;
}

function renderSitemapIndex(siteUrl: string, groups: SitemapGroup[], lastmod: string): string {
  const entries = groups.map((group) =>
    `  <sitemap>\n    <loc>${escapeXml(`${siteUrl}${SITEMAP_GROUP_PATHS[group.key]}`)}</loc>\n    <lastmod>${lastmod}</lastmod>\n  </sitemap>`,
  );
  return `<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries.join("\n")}\n</sitemapindex>`;
}

const sitemapHandler = async (req: any, res: any): Promise<void> => {
  const [settings] = await db.select().from(seoSettingsTable);
  const siteUrl = normalizeSiteUrl(settings?.siteUrl || DEFAULT_BUSINESS_PROFILE.siteUrl);

  const products = await db.select({
    name: productsTable.name,
    slug: productsTable.slug,
    updatedAt: productsTable.updatedAt,
    isActive: productsTable.isActive,
    isShopItem: productsTable.isShopItem,
  }).from(productsTable);
  const portfolio = await db.select({
    title: portfolioTable.title,
    slug: portfolioTable.slug,
    updatedAt: portfolioTable.updatedAt,
  }).from(portfolioTable);

  const now = new Date().toISOString().split("T")[0];

  const staticEntries = staticCatalogEntries()
    .filter((entry) => (entry.robotsDirective || "index, follow").startsWith("index"));
  const staticUrls: SitemapUrl[] = staticEntries
    .filter((entry) =>
      entry.category !== "Landing pages" &&
      entry.category !== "Legal" &&
      (settings?.shopEnabled !== false || (entry.path !== "/shop" && entry.path !== "/catalog")),
    )
    .map((entry) => ({
      loc: `${siteUrl}${entry.path}`,
      priority: entry.path === "/" ? "1.0" : entry.path === "/quote" ? "0.85" : "0.7",
      changefreq: entry.path === "/" ? "weekly" : "monthly",
    }));

  const serviceUrls: SitemapUrl[] = staticEntries
    .filter((entry) => entry.category === "Landing pages")
    .map((entry) => ({
      loc: `${siteUrl}${entry.path}`,
      priority: entry.path === "/services" ? "0.95" : "0.9",
      changefreq: "monthly",
    }));

  const legalUrls: SitemapUrl[] = staticEntries
    .filter((entry) => entry.category === "Legal")
    .map((entry) => ({
      loc: `${siteUrl}${entry.path}`,
      priority: "0.4",
      changefreq: "yearly",
    }));

  const productUrls: SitemapUrl[] = settings?.shopEnabled !== false ? products
    .filter((p) => p.isActive && p.isShopItem)
    .map((p) => ({
    loc: `${siteUrl}/catalog/${p.slug || slugify(p.name)}`,
    priority: "0.7",
    changefreq: "monthly",
    lastmod: p.updatedAt?.toISOString().split("T")[0] ?? now,
  })) : [];

  const portfolioUrls: SitemapUrl[] = portfolio.map((p) => ({
    loc: `${siteUrl}/portfolio/${p.slug || slugify(p.title)}`,
    priority: "0.6",
    changefreq: "monthly",
    lastmod: p.updatedAt?.toISOString().split("T")[0] ?? now,
  }));

  const cityUrls = cityCatalogEntries().map((city) => ({
    loc: `${siteUrl}${city.path}`,
    priority: "0.7",
    changefreq: "monthly",
  }));

  const groups: SitemapGroup[] = [
    { key: "pages", label: "Páginas", urls: staticUrls },
    { key: "services", label: "Servicios y landings", urls: serviceUrls },
    { key: "locations", label: "Landings locales", urls: cityUrls },
    { key: "portfolio", label: "Portafolio", urls: portfolioUrls },
    ...(productUrls.length > 0 ? [{ key: "products", label: "Productos", urls: productUrls }] : []),
    { key: "legal", label: "Legales", urls: legalUrls },
  ];

  const pathGroup = Object.entries(SITEMAP_GROUP_PATHS)
    .find(([, path]) => path === req.path)?.[0];
  const requestedGroup = typeof req.query?.group === "string"
    ? req.query.group
    : pathGroup;
  const selectedGroup = requestedGroup ? groups.find((group) => group.key === requestedGroup) : undefined;
  if (requestedGroup && !selectedGroup) {
    res.status(404).type("text").send("Sitemap group not found");
    return;
  }

  const xml = selectedGroup
    ? renderSitemapUrlset(selectedGroup.urls)
    : renderSitemapIndex(siteUrl, groups, now);
  res.setHeader("Content-Type", "application/xml");
  res.send(xml);
};

router.get([
  "/seo/sitemap",
  "/seo/sitemap.xml",
  ...Object.values(SITEMAP_GROUP_PATHS).map((path) => `/seo${path}`),
], sitemapHandler);

// ── Public: canonical business identity for footer + JSON-LD ───────────────
// Every public page consumes this same response so NAP and hours cannot drift.
router.get("/seo/business-profile", async (_req, res): Promise<void> => {
  const [settings] = await db.select().from(seoSettingsTable);
  res.json({
    ...DEFAULT_BUSINESS_PROFILE,
    siteName: settings?.siteName || DEFAULT_BUSINESS_PROFILE.siteName,
     siteUrl: normalizeSiteUrl(settings?.siteUrl || DEFAULT_BUSINESS_PROFILE.siteUrl),
    siteDescription: settings?.siteDescription || DEFAULT_BUSINESS_PROFILE.siteDescription,
    businessPhone: settings?.businessPhone || DEFAULT_BUSINESS_PROFILE.businessPhone,
    businessAddress: settings?.businessAddress || DEFAULT_BUSINESS_PROFILE.businessAddress,
    serviceArea: settings?.serviceArea || DEFAULT_BUSINESS_PROFILE.serviceArea,
    businessHours: settings?.businessHours || DEFAULT_BUSINESS_PROFILE.businessHours,
  });
});

function buildPublicSeoMetadata(
  rawSlug: string,
  entries: SeoCatalogEntry[],
  bySlug: Map<string, typeof seoPagesTable.$inferSelect>,
  settings?: SeoSettings,
) {
  const entry = entries.find((item) => item.slug === rawSlug);
  if (!entry) {
    throw new Error("SEO page not found");
  }

  const defaults = defaultSeoPayload(entry);
  const row = bySlug.get(rawSlug);
  return {
    slug: entry.slug,
    path: entry.path,
    pageTitle: entry.pageTitle,
    ...defaults,
    ...(row ?? {}),
    robotsDirective: row?.robotsDirective || entry.robotsDirective || "index, follow",
    canonical: row?.canonical || defaults.canonical.replace(PUBLIC_SITE_URL, normalizeSiteUrl(settings?.siteUrl || DEFAULT_BUSINESS_PROFILE.siteUrl)),
  };
}

function normalizeSharedImage(value: string): string {
  return value.replace(/^https?:\/\/[^/]+/i, "").replace(/^\/+/, "/");
}

async function getPublicSeoMetadata(rawSlug: string, sharedImage?: string) {
  const [{ entries, bySlug }, [settings]] = await Promise.all([
    buildSeoCatalog(),
    db.select().from(seoSettingsTable),
  ]);
  const metadata = buildPublicSeoMetadata(rawSlug, entries, bySlug, settings);
  if (!sharedImage || !rawSlug.startsWith("portfolio/")) return metadata;

  const projectSlug = rawSlug.slice("portfolio/".length);
  const [project] = await db.select({ afterImages: portfolioTable.afterImages })
    .from(portfolioTable)
    .where(eq(portfolioTable.slug, projectSlug))
    .limit(1);
  const requestedImage = normalizeSharedImage(sharedImage);
  const projectImages = (project?.afterImages ?? []).map(normalizeSharedImage);
  if (!projectImages.includes(requestedImage)) return metadata;

  const ogUrl = new URL(metadata.canonical);
  ogUrl.searchParams.set("share-image", requestedImage);
  return { ...metadata, ogImage: requestedImage, ogUrl: ogUrl.toString() };
}

// ── Public: metadata for the current page (no auth) ─────────────────────────
// The frontend passes the route slug (home, catalog/product-name, services/tampa, ...)
// and receives saved values merged with safe content-based defaults.
router.get("/seo/page-metadata", async (req, res): Promise<void> => {
  const rawSlug = typeof req.query.slug === "string" ? req.query.slug.trim() : "";
  const sharedImage = typeof req.query["share-image"] === "string" ? req.query["share-image"].trim() : undefined;
  if (!rawSlug) {
    res.status(400).json({ error: "slug is required" });
    return;
  }
  try {
    res.json(await getPublicSeoMetadata(rawSlug, sharedImage));
  } catch {
    res.status(404).json({ error: "SEO page not found" });
  }
});

// ── Public: lightweight presentation settings used by the document head/home ─
router.get("/seo/public-settings", async (_req, res): Promise<void> => {
  const [settings] = await db.select({
    faviconUrl: seoSettingsTable.faviconUrl,
    showShopOnHome: seoSettingsTable.showShopOnHome,
    shopEnabled: seoSettingsTable.shopEnabled,
    googleSearchConsoleCode: seoSettingsTable.googleSearchConsoleCode,
    bingWebmasterCode: seoSettingsTable.bingWebmasterCode,
    googleAnalyticsId: seoSettingsTable.googleAnalyticsId,
    googleAdsConversionId: seoSettingsTable.googleAdsConversionId,
    googleAdsPhoneConversionLabel: seoSettingsTable.googleAdsPhoneConversionLabel,
    googleAdsLeadConversionLabel: seoSettingsTable.googleAdsLeadConversionLabel,
  }).from(seoSettingsTable);
  res.json({
    faviconUrl: settings?.faviconUrl || "/favicon.svg",
    showShopOnHome: settings?.showShopOnHome ?? true,
    shopEnabled: settings?.shopEnabled ?? true,
    googleSearchConsoleCode: settings?.googleSearchConsoleCode ?? null,
    bingWebmasterCode: settings?.bingWebmasterCode ?? null,
    googleAnalyticsId: settings?.googleAnalyticsId ?? null,
    googleAdsConversionId: settings?.googleAdsConversionId ?? null,
    googleAdsPhoneConversionLabel: settings?.googleAdsPhoneConversionLabel ?? null,
    googleAdsLeadConversionLabel: settings?.googleAdsLeadConversionLabel ?? null,
  });
});

// ── Admin: all SEO management endpoints (require auth) ────────────────────

router.get("/seo/pages", adminAuth, async (_req, res): Promise<void> => {
  const { entries, bySlug } = await buildSeoCatalog();
  const pages = entries.map((entry) => ({
    ...mergeSeoRow(entry, bySlug.get(entry.slug)),
    ...defaultSeoPayload(entry),
    ...(() => {
      const row = bySlug.get(entry.slug);
      return row ? {
        ...row,
        pageTitle: row.pageTitle || entry.pageTitle,
        h1: row.h1 ?? entry.h1 ?? null,
        robotsDirective: row.robotsDirective || entry.robotsDirective || "index, follow",
      } : {
        id: null,
        pageTitle: entry.pageTitle,
        metaTitle: defaultSeoPayload(entry).metaTitle,
        metaDescription: defaultSeoPayload(entry).metaDescription,
        keywords: null,
        ogTitle: defaultSeoPayload(entry).ogTitle,
        ogDescription: defaultSeoPayload(entry).ogDescription,
        ogImage: defaultSeoPayload(entry).ogImage,
        canonical: defaultSeoPayload(entry).canonical,
        robotsDirective: entry.robotsDirective || "index, follow",
        schemaMarkup: null,
        h1: entry.h1 ?? null,
        customNotes: null,
        updatedAt: null,
      };
    })(),
  }));
  res.json(pages);
});

router.get("/seo/pages/:slug", adminAuth, async (req, res): Promise<void> => {
  const slug = Array.isArray(req.params.slug) ? req.params.slug[0] : req.params.slug;
  const { entries, bySlug } = await buildSeoCatalog();
  const entry = entries.find((item) => item.slug === slug);
  if (!entry) {
    res.status(404).json({ error: "Page not found" });
    return;
  }
  res.json({
    ...mergeSeoRow(entry, bySlug.get(slug)),
    ...defaultSeoPayload(entry),
    ...(bySlug.get(slug) ?? {}),
  });
});

router.patch("/seo/pages/:slug", adminAuth, async (req, res): Promise<void> => {
  const slug = Array.isArray(req.params.slug) ? req.params.slug[0] : req.params.slug;
  const editableFields = [
    "pageTitle",
    "metaTitle",
    "metaDescription",
    "keywords",
    "ogTitle",
    "ogDescription",
    "ogImage",
    "canonical",
    "robotsDirective",
    "schemaMarkup",
    "h1",
    "customNotes",
  ] as const;
  const values = Object.fromEntries(
    editableFields
      .filter((field) => Object.prototype.hasOwnProperty.call(req.body ?? {}, field))
      .map((field) => [field, req.body[field] ?? null]),
  );

  const { entries, bySlug } = await buildSeoCatalog();
  const entry = entries.find((item) => item.slug === slug);
  if (!entry) {
    res.status(404).json({ error: "Page not found" });
    return;
  }
  const existing = bySlug.get(slug);
  if (existing) {
    const [updated] = await db
      .update(seoPagesTable)
      .set(values)
      .where(eq(seoPagesTable.id, existing.id))
      .returning();
    res.json(updated);
  } else {
    const [created] = await db.insert(seoPagesTable).values({
      slug,
      pageTitle: entry.pageTitle,
      robotsDirective: entry.robotsDirective || "index, follow",
      ...values,
    }).returning();
    res.json(created);
  }
});

// Slugs for dynamic pages contain a slash (catalog/product-name, portfolio/project-name). Keep a
// body-based mutation endpoint so those identifiers are never truncated by
// Express path parameters.
router.patch("/seo/page", adminAuth, async (req, res): Promise<void> => {
  const slug = typeof req.body?.slug === "string" ? req.body.slug.trim() : "";
  if (!slug) {
    res.status(400).json({ error: "slug is required" });
    return;
  }

  const editableFields = [
    "pageTitle", "metaTitle", "metaDescription", "keywords", "ogTitle",
    "ogDescription", "ogImage", "canonical", "robotsDirective",
    "schemaMarkup", "h1", "customNotes",
  ] as const;
  const values = Object.fromEntries(
    editableFields
      .filter((field) => Object.prototype.hasOwnProperty.call(req.body ?? {}, field))
      .map((field) => [field, req.body[field] ?? null]),
  );

  const { entries, bySlug } = await buildSeoCatalog();
  const entry = entries.find((item) => item.slug === slug);
  if (!entry) {
    res.status(404).json({ error: "Page not found" });
    return;
  }

  const existing = bySlug.get(slug);
  if (existing) {
    const [updated] = await db.update(seoPagesTable)
      .set(values)
      .where(eq(seoPagesTable.id, existing.id))
      .returning();
    res.json(updated);
    return;
  }

  const [created] = await db.insert(seoPagesTable).values({
    slug,
    pageTitle: entry.pageTitle,
    robotsDirective: entry.robotsDirective || "index, follow",
    ...values,
  }).returning();
  res.json(created);
});

router.get("/seo/image-alts/public", async (_req, res): Promise<void> => {
  const alts = await db.select({
    imageUrl: seoImageAltsTable.imageUrl,
    altText: seoImageAltsTable.altText,
  }).from(seoImageAltsTable);
  res.json(alts);
});

router.get("/seo/settings", adminAuth, async (_req, res): Promise<void> => {
  const [settings] = await db.select().from(seoSettingsTable);
  res.json(settings ?? {
     id: null, siteName: "Iron Transformation", siteDescription: null,
      siteUrl: null, defaultOgImage: null, faviconUrl: "/favicon.svg", showShopOnHome: true, shopEnabled: true,
     googleSearchConsoleCode: null,
    bingWebmasterCode: null, googleAnalyticsId: null,
    googleAdsConversionId: null, googleAdsPhoneConversionLabel: null, googleAdsLeadConversionLabel: null,
    primaryKeywords: null,
     serviceArea: "All of Florida", businessPhone: "+1 813 797 2316", businessAddress: "Clearwater, FL",
     businessHours: "Lun–Vie 8AM–5PM · Sáb 9AM–2PM",
    targetAudience: null, updatedAt: null,
  });
});

router.patch("/seo/settings", adminAuth, async (req, res): Promise<void> => {
  const [existing] = await db.select().from(seoSettingsTable);
  const editableFields = [
    "siteName", "siteDescription", "siteUrl", "defaultOgImage", "faviconUrl",
     "showShopOnHome", "shopEnabled", "googleSearchConsoleCode", "bingWebmasterCode",
     "googleAnalyticsId", "googleAdsConversionId", "googleAdsPhoneConversionLabel",
     "googleAdsLeadConversionLabel", "primaryKeywords", "serviceArea", "businessPhone",
    "businessAddress", "businessHours", "targetAudience",
  ] as const;
  const values = Object.fromEntries(
    editableFields
      .filter((field) => Object.prototype.hasOwnProperty.call(req.body ?? {}, field))
       .map((field) => [field, req.body[field] ?? (field === "showShopOnHome" || field === "shopEnabled" ? true : null)]),
  );
  if (existing) {
    const [updated] = await db
      .update(seoSettingsTable)
      .set(values)
      .where(eq(seoSettingsTable.id, existing.id))
      .returning();
    res.json(updated);
  } else {
    const [created] = await db.insert(seoSettingsTable).values(values).returning();
    res.json(created);
  }
});

router.get("/seo/image-alts", adminAuth, async (_req, res): Promise<void> => {
  const alts = await db.select().from(seoImageAltsTable);
  res.json(alts);
});

router.patch("/seo/image-alts/:id", adminAuth, async (req, res): Promise<void> => {
  const rawId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = parseInt(rawId, 10);
  const parsed = z.object({
    altText: z.string().trim().min(1).max(500),
  }).safeParse(req.body);
  if (!Number.isInteger(id) || id <= 0 || !parsed.success) {
    res.status(400).json({ error: "A valid alt text and image ID are required." });
    return;
  }
  const [updated] = await db
    .update(seoImageAltsTable)
    .set({ altText: parsed.data.altText })
    .where(eq(seoImageAltsTable.id, id))
    .returning();
  if (!updated) {
    res.status(404).json({ error: "Image alt text was not found." });
    return;
  }
  res.json(updated);
});

// ── POST /seo/generate (SSE, admin only) ─────────────────────────────────

router.post("/seo/generate", adminAuth, async (req, res): Promise<void> => {
  const { slug, pageTitle, h1, context, settings, field } = req.body as {
    slug: string;
    pageTitle: string;
    h1?: string;
    context?: string;
    settings?: Record<string, string>;
    field?: string;
  };

  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");

  const businessContext = `
Business: ${settings?.siteName ?? "Iron Transformation"}
Location: ${settings?.businessAddress ?? "Clearwater, FL (Pinellas County)"}
Service area: ${settings?.serviceArea ?? "All of Florida — Clearwater, Tampa, St. Petersburg, Orlando, Jacksonville, Miami, Fort Lauderdale, Naples, Fort Myers, Sarasota, and more"}
Industry: Custom iron fabrication — railings, gates, iron doors, ornamental metalwork
Primary keywords: ${settings?.primaryKeywords ?? DEFAULT_PRIMARY_KEYWORDS}
Target audience: ${settings?.targetAudience ?? "homeowners and commercial property owners throughout Florida seeking custom iron fabrication and installation"}
Phone: ${settings?.businessPhone ?? ""}
`.trim();

  const fieldInstructions: Record<string, string> = {
    metaTitle: `Generate ONE SEO meta title for the "${pageTitle}" page. 50-60 characters. Include primary keyword + brand. Return ONLY the title, no quotes.`,
    metaDescription: `Generate ONE meta description for the "${pageTitle}" page. 150-160 characters. Include primary keyword, value proposition, and a call to action. Return ONLY the description.`,
    keywords: `Use the assigned keyword map for "${slug}" when available. Return the mapped keywords comma-separated, preserving English and Spanish intent. Do not add unsupported locations or claims. Return ONLY the comma-separated list.`,
    ogTitle: `Generate ONE Open Graph title for the "${pageTitle}" page. 60-90 characters. Social-friendly and enticing. Return ONLY the title.`,
    ogDescription: `Generate ONE Open Graph description for the "${pageTitle}" page. 200-300 characters. Compelling for social sharing. Return ONLY the description.`,
    h1: `Generate ONE H1 heading for the "${pageTitle}" page. Strong, keyword-rich, 5-10 words. Return ONLY the H1 text.`,
    schemaMarkup: `Generate valid JSON-LD schema markup for the "${pageTitle}" page. Include LocalBusiness for the site-wide schema. For the catalog page also include ItemList. Return ONLY valid JSON-LD as a <script type="application/ld+json"> block.`,
  };

  const prompt = field
    ? fieldInstructions[field] ?? `Generate SEO content for field "${field}" on the "${pageTitle}" page.`
    : `Generate complete SEO content for the "${pageTitle}" page (slug: ${slug})${h1 ? `, H1: "${h1}"` : ""}${context ? `. Additional context: ${context}` : ""}.

Return a valid JSON object with EXACTLY these keys:
{
  "metaTitle": "50-60 chars, keyword-rich",
  "metaDescription": "150-160 chars with CTA",
  "keywords": "keyword1, keyword2, ...",
  "ogTitle": "60-90 chars for social",
  "ogDescription": "200-300 chars for social sharing",
  "h1": "main heading for the page",
  "schemaMarkup": "<script type=\\"application/ld+json\\">{ ... }</script>"
}

Return ONLY the JSON object, no markdown, no explanation.`;

  try {
    const messages = [
      {
        role: "system" as const,
        content: `You are an expert SEO specialist for a custom iron fabrication company.\n${businessContext}`,
      },
      { role: "user" as const, content: prompt },
    ];

    let fullText = "";
    fullText = await streamCompletion(messages, { max_tokens: 8192 }, (text) => {
      res.write(`data: ${JSON.stringify({ content: text })}\n\n`);
    });

    res.write(`data: ${JSON.stringify({ done: true, fullText })}\n\n`);
    res.end();
  } catch (err: any) {
    res.write(`data: ${JSON.stringify({ error: err.message ?? "AI generation failed" })}\n\n`);
    res.end();
  }
});

// ── POST /seo/generate-alts (admin only) ─────────────────────────────────

router.post("/seo/generate-alts", adminAuth, async (req, res): Promise<void> => {
  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");

  try {
    const products = await db.select().from(productsTable);
    const portfolio = await db.select().from(portfolioTable);

    const images: { url: string; context: string; name: string }[] = [];
    for (const p of products) {
      const urls = (p.imageUrls as string[]) ?? [];
      for (const url of urls) images.push({ url, context: "product", name: p.name });
    }
    for (const p of portfolio) {
      const afters = (p.afterImages as string[]) ?? [];
      for (const url of afters) images.push({ url, context: "portfolio", name: p.title });
    }

    const [settings] = await db.select().from(seoSettingsTable);
    const serviceArea = settings?.serviceArea ?? "All of Florida – based in Clearwater, FL";

    let processed = 0;
    for (const img of images) {
      const existing = await db
        .select()
        .from(seoImageAltsTable)
        .where(eq(seoImageAltsTable.imageUrl, img.url));
      if (existing.length > 0) {
        processed++;
        res.write(`data: ${JSON.stringify({ progress: processed, total: images.length, url: img.url, altText: existing[0].altText, skipped: true })}\n\n`);
        continue;
      }

      const filename = img.url.split("/").pop()?.replace(/[-_]/g, " ").replace(/\.[^.]+$/, "") ?? img.url;
      const altText = (await callCompletion(
        [{ role: "user", content: `Write a concise, descriptive SEO alt text (max 125 characters) for an image of "${img.name}" (${img.context}). The image filename gives clues: "${filename}". Service area: ${serviceArea}. Industry: custom iron fabrication. Return ONLY the alt text, no quotes.` }],
        { max_tokens: 200 },
      )) || filename;
      const [saved] = await db
        .insert(seoImageAltsTable)
        .values({ imageUrl: img.url, altText, context: img.context })
        .onConflictDoUpdate({ target: seoImageAltsTable.imageUrl, set: { altText } })
        .returning();

      processed++;
      res.write(`data: ${JSON.stringify({ progress: processed, total: images.length, url: img.url, altText: saved.altText })}\n\n`);
    }

    res.write(`data: ${JSON.stringify({ done: true, total: images.length })}\n\n`);
    res.end();
  } catch (err: any) {
    res.write(`data: ${JSON.stringify({ error: err.message })}\n\n`);
    res.end();
  }
});

// ── SEO Autopilot ────────────────────────────────────────────────────────────
// This agent deliberately separates observations from changes. It may inspect
// configured public competitor pages, but it never invents SERP positions.
const AGENT_EDITABLE_FIELDS = [
  "metaTitle",
  "metaDescription",
  "keywords",
  "ogTitle",
  "ogDescription",
  "schemaMarkup",
  "h1",
] as const;

type AgentEditableField = typeof AGENT_EDITABLE_FIELDS[number];
type AgentPage = ReturnType<typeof mergeSeoRow> & { path: string; category: string };

function agentDefaults() {
  return {
    id: null,
    autonomyMode: "suggest",
    scanFrequency: "manual",
    targetServices: ["gates", "fencing", "railings", "stairs", "iron-doors"],
    targetCities: ["Clearwater", "Tampa", "St. Petersburg"],
    targetKeywords: DEFAULT_AGENT_KEYWORDS,
    competitors: [],
    aiRules: "Usa solo hechos comprobables del negocio. No inventes premios, certificaciones, ubicaciones, reseñas ni proyectos.",
    lastRunAt: null,
    updatedAt: null,
  };
}

function cleanText(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function keywordList(value: unknown): string[] {
  return cleanText(value)
    .split(",")
    .map((keyword) => keyword.trim())
    .filter(Boolean);
}

function mergeKeywordLists(...values: unknown[]): string {
  const merged: string[] = [];
  const seen = new Set<string>();
  for (const value of values) {
    for (const keyword of keywordList(value)) {
      const normalized = keyword.toLowerCase();
      if (seen.has(normalized)) continue;
      seen.add(normalized);
      merged.push(keyword);
    }
  }
  return merged.join(", ");
}

function createSafeMetaTitle(pageTitle: string): string {
  const candidate = `${pageTitle} in Florida | Iron Transformation`;
  if (candidate.length <= 60) return candidate;
  return `${pageTitle} | Iron Transformation`.slice(0, 60).trim();
}

function createSafeMetaDescription(pageTitle: string, settings: SeoSettings | undefined): string {
  const area = settings?.serviceArea || "Florida";
  const candidate = `Custom ${pageTitle.toLowerCase()} by Iron Transformation in ${area}. Explore handcrafted ironwork and request a free estimate for your project.`;
  return candidate.slice(0, 160).trim();
}

function safeCompetitorUrl(value: string): string | null {
  try {
    const url = new URL(value);
    const hostname = url.hostname.toLowerCase();
    if (!["http:", "https:"].includes(url.protocol)) return null;
    if (
      hostname === "localhost"
      || hostname.endsWith(".local")
      || hostname === "127.0.0.1"
      || hostname === "::1"
      || /^10\./.test(hostname)
      || /^192\.168\./.test(hostname)
      || /^172\.(1[6-9]|2\d|3[0-1])\./.test(hostname)
    ) return null;
    return url.toString();
  } catch {
    return null;
  }
}

function stripHtml(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/\s+/g, " ")
    .trim();
}

function extractTags(html: string, tag: string): string[] {
  const values: string[] = [];
  const regex = new RegExp(`<${tag}\\b[^>]*>([\\s\\S]*?)<\\/${tag}>`, "gi");
  for (const match of html.matchAll(regex)) {
    const value = stripHtml(match[1] || "");
    if (value) values.push(value.slice(0, 300));
  }
  return values.slice(0, 30);
}

async function inspectCompetitor(url: string): Promise<Record<string, unknown>> {
  const safeUrl = safeCompetitorUrl(url);
  if (!safeUrl) return { url, ok: false, error: "URL no permitida" };
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8_000);
  try {
    const response = await fetch(safeUrl, {
      signal: controller.signal,
      headers: { "user-agent": "IronTransformation-SEO-Audit/1.0" },
    });
    if (!response.ok) {
      return { url: safeUrl, ok: false, error: `HTTP ${response.status}` };
    }
    const html = (await response.text()).slice(0, 750_000);
    const plainText = stripHtml(html);
    const jsonLd = [...html.matchAll(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)]
      .map((match) => match[1]?.slice(0, 20_000))
      .filter(Boolean);
    const schemaTypes = jsonLd.flatMap((value) => {
      try {
        const parsed = JSON.parse(value as string);
        const entries = Array.isArray(parsed) ? parsed : [parsed];
        return entries.flatMap((entry) => {
          const type = entry?.["@type"];
          return Array.isArray(type) ? type : type ? [type] : [];
        });
      } catch {
        return [];
      }
    }).slice(0, 20);
    const links = [...html.matchAll(/<a\b[^>]+href=["']([^"']+)["']/gi)]
      .map((match) => match[1])
      .filter((href) => href && !href.startsWith("#") && !/^mailto:|^tel:|^javascript:/i.test(href))
      .slice(0, 100);
    return {
      url: safeUrl,
      ok: true,
      title: extractTags(html, "title")[0] || null,
      h1: extractTags(html, "h1"),
      headings: [...extractTags(html, "h2"), ...extractTags(html, "h3")].slice(0, 30),
      wordCount: plainText ? plainText.split(/\s+/).length : 0,
      hasFaq: /faq|frequently asked|preguntas frecuentes/i.test(html),
      hasSchema: jsonLd.length > 0,
      schemaTypes,
      linkCount: links.length,
      internalLinkCount: links.filter((href) => {
        try {
          return new URL(href, safeUrl).hostname === new URL(safeUrl).hostname;
        } catch {
          return false;
        }
      }).length,
    };
  } catch (error: any) {
    return { url: safeUrl, ok: false, error: error?.name === "AbortError" ? "Timeout" : "No se pudo leer la página" };
  } finally {
    clearTimeout(timeout);
  }
}

function pageFieldValue(page: AgentPage, field: AgentEditableField): string {
  return cleanText(page[field]);
}

function normalizeSchemaMarkup(value: string | null | undefined): string | null {
  const raw = cleanText(value);
  if (!raw) return null;
  const json = raw
    .replace(/<script[^>]*type=["']application\/ld\+json["'][^>]*>/gi, "")
    .replace(/<\/script>/gi, "")
    .trim();
  try {
    const parsed = JSON.parse(json);
    return `<script type="application/ld+json">${JSON.stringify(parsed).replace(/</g, "\\u003c")}</script>`;
  } catch {
    throw new Error("El schema propuesto no contiene JSON-LD válido.");
  }
}

function recommendationForPage(page: AgentPage, field: AgentEditableField, settings?: SeoSettings) {
  const currentValue = pageFieldValue(page, field);
  let proposedValue = "";
  let title = "";
  let rationale = "";
  let riskLevel = "low";

  if (field === "metaTitle") {
    proposedValue = createSafeMetaTitle(page.pageTitle);
    title = `Mejorar el meta title de ${page.pageTitle}`;
    rationale = "El meta title está vacío o fuera de la longitud recomendada. La propuesta conserva el nombre real de la página y la marca.";
  } else if (field === "metaDescription") {
    proposedValue = createSafeMetaDescription(page.pageTitle, settings);
    title = `Completar la meta description de ${page.pageTitle}`;
    rationale = "La página necesita una descripción clara para comunicar el servicio y el área real de atención sin añadir afirmaciones no verificadas.";
  } else if (field === "h1") {
    proposedValue = cleanText(page.h1) || `Custom ${page.pageTitle} in Florida`;
    title = `Definir el H1 principal de ${page.pageTitle}`;
    rationale = "Una página indexable debe tener un H1 único que describa su intención principal.";
  } else if (field === "keywords") {
    const targets = keywordsForPage(page.slug);
    proposedValue = mergeKeywordLists(page.keywords, targets.map((target) => target.keyword).join(", "));
    title = `Asignar keywords objetivo a ${page.pageTitle}`;
    rationale = `La página tiene un mapa editorial de ${targets.length} búsquedas relacionadas, con intención ${[...new Set(targets.map((target) => target.intent))].join(", ")}. Las keywords se guardan como guía de contenido y no como meta keywords.`;
  } else if (field === "schemaMarkup") {
    const schema = {
      "@context": "https://schema.org",
      "@type": "LocalBusiness",
      name: settings?.siteName || "Iron Transformation",
      url: normalizeSiteUrl(settings?.siteUrl || DEFAULT_BUSINESS_PROFILE.siteUrl),
      telephone: settings?.businessPhone || DEFAULT_BUSINESS_PROFILE.businessPhone,
      areaServed: settings?.serviceArea || DEFAULT_BUSINESS_PROFILE.serviceArea,
    };
    proposedValue = `<script type="application/ld+json">${JSON.stringify(schema)}</script>`;
    title = `Añadir schema LocalBusiness a ${page.pageTitle}`;
    rationale = "La página no tiene JSON-LD guardado. Esta propuesta usa únicamente la identidad comercial configurada.";
    riskLevel = "medium";
  }

  return {
    field,
    currentValue: currentValue || null,
    proposedValue: proposedValue || null,
    title,
    rationale,
    riskLevel,
  };
}

async function getAgentSettings() {
  const [settings] = await db.select().from(seoAgentSettingsTable);
  if (!settings) return agentDefaults();
  return {
    ...settings,
    targetKeywords: (settings.targetKeywords ?? []).length > 0 ? settings.targetKeywords : DEFAULT_AGENT_KEYWORDS,
  };
}

router.get("/seo/agent/settings", adminAuth, async (_req, res): Promise<void> => {
  res.json(await getAgentSettings());
});

router.patch("/seo/agent/settings", adminAuth, async (req, res): Promise<void> => {
  const parsed = z.object({
    autonomyMode: z.enum(["suggest", "limited", "automatic"]).optional(),
    scanFrequency: z.enum(["manual", "daily", "weekly", "monthly"]).optional(),
    targetServices: z.array(z.string().trim().min(1)).max(50).optional(),
    targetCities: z.array(z.string().trim().min(1)).max(100).optional(),
    targetKeywords: z.array(z.string().trim().min(1)).max(200).optional(),
    competitors: z.array(z.string().trim().url()).max(50).optional(),
    aiRules: z.string().max(5000).nullable().optional(),
  }).safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "La configuración SEO no es válida.", details: parsed.error.flatten() });
    return;
  }
  const [existing] = await db.select().from(seoAgentSettingsTable);
  const values = parsed.data;
  const updated = existing
    ? (await db.update(seoAgentSettingsTable).set(values).where(eq(seoAgentSettingsTable.id, existing.id)).returning())[0]
    : (await db.insert(seoAgentSettingsTable).values(values).returning())[0];
  res.json(updated);
});

router.get("/seo/keyword-strategy", adminAuth, async (_req, res): Promise<void> => {
  const catalog = await buildSeoCatalog();
  const pageSlugs = [...new Set(KEYWORD_TARGETS.map((target) => target.pageSlug))];
  const pages = pageSlugs.map((pageSlug) => {
    const entry = catalog.entries.find((item) => item.slug === pageSlug);
    const saved = catalog.bySlug.get(pageSlug);
    const configured = new Set(
      (saved?.keywords ?? "")
        .split(",")
        .map((value) => value.trim().toLowerCase())
        .filter(Boolean),
    );
    const planned = keywordStringsForPage(pageSlug);
    return {
      pageSlug,
      path: entry?.path ?? `/${pageSlug}`,
      pageTitle: entry?.pageTitle ?? pageSlug,
      plannedKeywords: planned,
      missingKeywords: planned.filter((keyword) => !configured.has(keyword.toLowerCase())),
      configuredKeywords: [...configured],
      isConfigured: Boolean(saved),
    };
  });
  res.json({
    rankingSource: "not-connected",
    targetCount: KEYWORD_TARGETS.length,
    targets: KEYWORD_TARGETS,
    pages,
  });
});

router.post("/seo/keyword-strategy/apply", adminAuth, async (_req, res): Promise<void> => {
  const catalog = await buildSeoCatalog();
  const [settings] = await db.select().from(seoSettingsTable);
  let pagesUpdated = 0;
  let keywordsAdded = 0;
  let settingsUpdated = false;

  await db.transaction(async (tx) => {
    for (const pageSlug of [...new Set(KEYWORD_TARGETS.map((target) => target.pageSlug))]) {
      const entry = catalog.entries.find((item) => item.slug === pageSlug);
      if (!entry) continue;

      const existing = catalog.bySlug.get(pageSlug);
      const existingKeywords = (existing?.keywords ?? "")
        .split(",")
        .map((value) => value.trim())
        .filter(Boolean);
      const seen = new Set(existingKeywords.map((value) => value.toLowerCase()));
      const additions = keywordStringsForPage(pageSlug).filter((keyword) => !seen.has(keyword.toLowerCase()));
      const mergedKeywords = [...existingKeywords, ...additions].join(", ");

      if (!mergedKeywords || mergedKeywords === (existing?.keywords ?? "").trim()) continue;
      if (existing) {
        await tx.update(seoPagesTable)
          .set({ keywords: mergedKeywords })
          .where(eq(seoPagesTable.id, existing.id));
      } else {
        await tx.insert(seoPagesTable).values({
          slug: pageSlug,
          pageTitle: entry.pageTitle,
          robotsDirective: entry.robotsDirective || "index, follow",
          keywords: mergedKeywords,
        });
      }
      await tx.insert(seoChangeLogTable).values({
        recommendationId: null,
        pageSlug,
        field: "keywords",
        oldValue: existing?.keywords ?? null,
        newValue: mergedKeywords,
        action: "keyword_strategy_applied",
      });
      pagesUpdated++;
      keywordsAdded += additions.length;
    }

    const currentPrimary = (settings?.primaryKeywords ?? "")
      .split(",")
      .map((value) => value.trim())
      .filter(Boolean);
    const seenPrimary = new Set(currentPrimary.map((value) => value.toLowerCase()));
    const primaryAdditions = DEFAULT_PRIMARY_KEYWORDS
      .split(",")
      .map((value) => value.trim())
      .filter((value) => value && !seenPrimary.has(value.toLowerCase()));
    const mergedPrimary = [...currentPrimary, ...primaryAdditions].join(", ");
    if (settings && mergedPrimary !== (settings.primaryKeywords ?? "").trim()) {
      await tx.update(seoSettingsTable)
        .set({ primaryKeywords: mergedPrimary })
        .where(eq(seoSettingsTable.id, settings.id));
      settingsUpdated = true;
    } else if (!settings) {
      await tx.insert(seoSettingsTable).values({
        primaryKeywords: DEFAULT_PRIMARY_KEYWORDS,
      });
      settingsUpdated = true;
    }
  });

  res.json({
    pagesUpdated,
    keywordsAdded,
    settingsUpdated,
    targetCount: KEYWORD_TARGETS.length,
  });
});

router.get("/seo/agent/runs", adminAuth, async (_req, res): Promise<void> => {
  const runs = await db.select().from(seoAgentRunsTable).orderBy(desc(seoAgentRunsTable.startedAt)).limit(20);
  res.json(runs);
});

router.get("/seo/agent/recommendations", adminAuth, async (req, res): Promise<void> => {
  const rawStatus = typeof req.query.status === "string" ? req.query.status : "";
  const [rows, catalog, [settings]] = await Promise.all([
    db.select().from(seoRecommendationsTable).orderBy(desc(seoRecommendationsTable.createdAt)).limit(100),
    buildSeoCatalog(),
    db.select().from(seoSettingsTable),
  ]);
  const liveRows = rows.map((row) => {
    if (
      !row.pageSlug
      || !row.field
      || !AGENT_EDITABLE_FIELDS.includes(row.field as AgentEditableField)
    ) {
      return row;
    }
    try {
      const publicMetadata = buildPublicSeoMetadata(row.pageSlug, catalog.entries, catalog.bySlug, settings);
      const actual = publicMetadata[row.field as keyof typeof publicMetadata];
      return {
        ...row,
        currentValue: typeof actual === "string" ? actual : null,
      };
    } catch {
      return row;
    }
  });
  res.json(rawStatus ? liveRows.filter((row) => row.status === rawStatus) : liveRows);
});

router.post("/seo/agent/run", adminAuth, async (_req, res): Promise<void> => {
  const agentSettings = await getAgentSettings();
  const [siteSettings] = await db.select().from(seoSettingsTable);
  const catalog = await buildSeoCatalog();
  const pages = catalog.entries
    .map((entry) => {
      const row = catalog.bySlug.get(entry.slug);
      const defaults = defaultSeoPayload(entry);
      return {
        ...mergeSeoRow(entry, row),
        metaTitle: row?.metaTitle ?? defaults.metaTitle,
        metaDescription: row?.metaDescription ?? defaults.metaDescription,
        ogTitle: row?.ogTitle ?? defaults.ogTitle,
        ogDescription: row?.ogDescription ?? defaults.ogDescription,
        ogImage: row?.ogImage ?? defaults.ogImage,
        keywords: row?.keywords ?? null,
        canonical: row?.canonical ?? defaults.canonical,
        schemaMarkup: row?.schemaMarkup ?? null,
      };
    })
    .filter((page) => (page.robotsDirective || "index, follow").startsWith("index"))
    .slice(0, 150) as AgentPage[];
  const competitorUrls = (agentSettings.competitors || []).map(safeCompetitorUrl).filter(Boolean) as string[];
  const [run] = await db.insert(seoAgentRunsTable).values({
    status: "running",
    sourceStatus: "site-audit-only",
    pagesScanned: pages.length,
    competitorsScanned: competitorUrls.length,
  }).returning();

  try {
    const recommendations: Array<{
      riskLevel: string;
      kind: string;
      pageSlug?: string;
      field?: string;
      title: string;
      rationale: string;
      currentValue?: string | null;
      proposedValue?: string | null;
      evidence: Record<string, unknown>;
    }> = [];

    for (const page of pages) {
      const fields: AgentEditableField[] = [];
      const metaTitleLength = cleanText(page.metaTitle).length;
      const metaDescriptionLength = cleanText(page.metaDescription).length;
      if (metaTitleLength < 30 || metaTitleLength > 60) fields.push("metaTitle");
      if (metaDescriptionLength < 120 || metaDescriptionLength > 170) fields.push("metaDescription");
      if (!cleanText(page.h1)) fields.push("h1");
      const plannedKeywords = keywordStringsForPage(page.slug);
      const currentKeywords = keywordList(page.keywords).map((keyword) => keyword.toLowerCase());
      if (
        plannedKeywords.length > 0
        && plannedKeywords.some((keyword) => !currentKeywords.includes(keyword.toLowerCase()))
      ) {
        fields.push("keywords");
      }
      if (!cleanText(page.schemaMarkup) && page.category !== "Legal" && page.category !== "Cuenta") fields.push("schemaMarkup");

      for (const field of fields) {
        const proposal = recommendationForPage(page, field, siteSettings);
        if (proposal.proposedValue && proposal.proposedValue !== proposal.currentValue) {
          recommendations.push({
            ...proposal,
            kind: "on_page",
            pageSlug: page.slug,
            evidence: { path: page.path, category: page.category, source: "site-audit" },
          });
        }
      }
    }

    const competitorFindings = [];
    for (const url of competitorUrls.slice(0, 20)) {
      competitorFindings.push(await inspectCompetitor(url));
    }
    const successfulCompetitors = competitorFindings.filter((item) => item.ok);
    const competitorFaqCount = successfulCompetitors.filter((item) => item.hasFaq).length;
    const competitorSchemaCount = successfulCompetitors.filter((item) => item.hasSchema).length;
    if (successfulCompetitors.length > 0 && (competitorFaqCount > 0 || competitorSchemaCount > 0)) {
      recommendations.push({
        riskLevel: "medium",
        kind: "competitive_gap",
        title: "Cerrar brechas de estructura observadas en competidores",
        rationale: `En las URLs configuradas se observaron ${competitorFaqCount} páginas con señales de FAQ y ${competitorSchemaCount} con JSON-LD. Esto es una oportunidad para revisar contenido, no una prueba de causalidad en Google.`,
        currentValue: null,
        proposedValue: "Revisar FAQs y datos estructurados de las páginas de servicios prioritarias.",
        evidence: {
          source: "configured-competitor-pages",
          competitors: successfulCompetitors,
          note: "No contiene posiciones SERP porque no hay una fuente de rankings conectada.",
        },
      });
    }

    let summary = `${pages.length} páginas revisadas; ${recommendations.length} recomendaciones generadas.`;
    try {
      const aiSummary = await callCompletion([
        {
          role: "system",
          content: `Eres un auditor SEO conservador. Resume datos observados sin inventar rankings, tráfico, conversiones o causalidad.
Reglas configurables del negocio:
${agentSettings.aiRules || "Usa solo hechos comprobables del negocio y no inventes claims."}`,
        },
        {
          role: "user",
          content: JSON.stringify({
            business: siteSettings?.siteName || DEFAULT_BUSINESS_PROFILE.siteName,
            pagesScanned: pages.length,
            recommendations: recommendations.slice(0, 20).map(({ title, rationale, riskLevel }) => ({ title, rationale, riskLevel })),
            competitorFindings: successfulCompetitors.slice(0, 10),
          }),
        },
      ], { max_tokens: 500 });
      if (aiSummary) summary = aiSummary;
    } catch {
      // An audit remains useful when the optional summary provider is unavailable.
    }

    for (const recommendation of recommendations) {
      const [saved] = await db.insert(seoRecommendationsTable).values({
        runId: run.id,
        status: "pending",
        riskLevel: recommendation.riskLevel,
        kind: recommendation.kind,
        pageSlug: recommendation.pageSlug,
        field: recommendation.field,
        title: recommendation.title,
        rationale: recommendation.rationale,
        currentValue: recommendation.currentValue,
        proposedValue: recommendation.proposedValue,
        evidence: recommendation.evidence,
      }).returning();
      if (
        saved
        && agentSettings.autonomyMode !== "suggest"
        && recommendation.riskLevel === "low"
        && recommendation.pageSlug
        && recommendation.field
        && AGENT_EDITABLE_FIELDS.includes(recommendation.field as AgentEditableField)
      ) {
        await applySeoRecommendation(saved.id);
      }
    }

    const findings = {
      competitorFindings,
      rankingSource: "not-connected",
      targetServices: agentSettings.targetServices,
      targetCities: agentSettings.targetCities,
      targetKeywords: agentSettings.targetKeywords,
    };
    const [completed] = await db.update(seoAgentRunsTable)
      .set({
        status: "completed",
        summary,
        findings,
        recommendationsCreated: recommendations.length,
        completedAt: new Date(),
      })
      .where(eq(seoAgentRunsTable.id, run.id))
      .returning();
    if (agentSettings.id) {
      await db.update(seoAgentSettingsTable)
        .set({ lastRunAt: new Date() })
        .where(eq(seoAgentSettingsTable.id, agentSettings.id));
    } else {
      await db.insert(seoAgentSettingsTable).values({
        autonomyMode: agentSettings.autonomyMode,
        scanFrequency: agentSettings.scanFrequency,
        targetServices: agentSettings.targetServices,
        targetCities: agentSettings.targetCities,
        targetKeywords: agentSettings.targetKeywords,
        competitors: agentSettings.competitors,
        aiRules: agentSettings.aiRules,
        lastRunAt: new Date(),
      });
    }
    res.json(completed);
  } catch (error: any) {
    const [failed] = await db.update(seoAgentRunsTable)
      .set({ status: "failed", summary: error?.message || "La auditoría falló", completedAt: new Date() })
      .where(eq(seoAgentRunsTable.id, run.id))
      .returning();
    res.status(500).json(failed);
  }
});

async function applySeoRecommendation(id: number) {
  const [recommendation] = await db.select().from(seoRecommendationsTable).where(eq(seoRecommendationsTable.id, id));
  if (!recommendation) throw new Error("La recomendación no existe.");
  if (!recommendation.pageSlug || !recommendation.field || !AGENT_EDITABLE_FIELDS.includes(recommendation.field as AgentEditableField)) {
    throw new Error("Esta recomendación requiere una revisión manual.");
  }
  const pageSlug = recommendation.pageSlug;
  const field = recommendation.field as AgentEditableField;
  const { entries, bySlug } = await buildSeoCatalog();
  const entry = entries.find((item) => item.slug === pageSlug);
  if (!entry) throw new Error("La página SEO ya no existe.");
  const existing = bySlug.get(pageSlug);
  const oldValue = existing?.[field] ?? null;
  const defaults = defaultSeoPayload(entry);
  const livePage = {
    ...mergeSeoRow(entry, existing),
    metaTitle: existing?.metaTitle ?? defaults.metaTitle,
    metaDescription: existing?.metaDescription ?? defaults.metaDescription,
    ogTitle: existing?.ogTitle ?? defaults.ogTitle,
    ogDescription: existing?.ogDescription ?? defaults.ogDescription,
    ogImage: existing?.ogImage ?? defaults.ogImage,
    keywords: existing?.keywords ?? null,
    canonical: existing?.canonical ?? defaults.canonical,
    schemaMarkup: existing?.schemaMarkup ?? null,
  };
  const liveCurrentValue = pageFieldValue(livePage, field);
  if (field !== "keywords" && liveCurrentValue !== cleanText(recommendation.currentValue)) {
    throw new Error("La recomendación está desactualizada; vuelve a ejecutar la auditoría antes de aplicarla.");
  }
  const candidateValue = field === "schemaMarkup"
    ? normalizeSchemaMarkup(recommendation.proposedValue)
    : recommendation.proposedValue;
  if (typeof candidateValue !== "string" || !candidateValue) {
    throw new Error("La recomendación no contiene un valor para guardar.");
  }
  const newValue: string = field === "keywords"
    ? mergeKeywordLists(existing?.keywords, candidateValue)
    : candidateValue;
  const values = { [field]: newValue } as Record<AgentEditableField, string>;
  return db.transaction(async (tx) => {
    if (existing) {
      await tx.update(seoPagesTable).set(values).where(eq(seoPagesTable.id, existing.id));
    } else {
      await tx.insert(seoPagesTable).values({
        slug: pageSlug,
        pageTitle: entry.pageTitle,
        robotsDirective: entry.robotsDirective || "index, follow",
        ...values,
      });
    }
    await tx.insert(seoChangeLogTable).values({
      recommendationId: id,
      pageSlug,
      field,
      oldValue,
      newValue,
      action: "applied",
    });
    const [updated] = await tx.update(seoRecommendationsTable)
      .set({ status: "applied", appliedAt: new Date(), reviewedAt: new Date() })
      .where(eq(seoRecommendationsTable.id, id))
      .returning();
    return updated;
  });
}

async function verifySeoRecommendation(recommendation: typeof seoRecommendationsTable.$inferSelect) {
  if (!recommendation.pageSlug || !recommendation.field) {
    return {
      verified: false,
      reason: "La recomendación no apunta a una página y campo verificables.",
    };
  }
  const publicMetadata = await getPublicSeoMetadata(recommendation.pageSlug);
  const expected = recommendation.field === "schemaMarkup"
    ? normalizeSchemaMarkup(recommendation.proposedValue)
    : recommendation.proposedValue;
  const actual = publicMetadata[recommendation.field as keyof typeof publicMetadata];
  const expectedText = typeof expected === "string" ? expected.trim() : "";
  const actualText = typeof actual === "string" ? actual.trim() : "";
  return {
    verified: Boolean(expectedText && actualText === expectedText),
    pageSlug: recommendation.pageSlug,
    field: recommendation.field,
    expected: expectedText || null,
    actual: actualText || null,
    reason: expectedText && actualText === expectedText
      ? "El valor público coincide con la propuesta."
      : "La página pública no refleja exactamente el valor propuesto.",
  };
}

router.patch("/seo/agent/recommendations/:id/status", adminAuth, async (req, res): Promise<void> => {
  const id = Number(req.params.id);
  const parsed = z.object({ status: z.enum(["approved", "rejected"]) }).safeParse(req.body);
  if (!Number.isInteger(id) || !parsed.success) {
    res.status(400).json({ error: "Estado de recomendación no válido." });
    return;
  }
  const [updated] = await db.update(seoRecommendationsTable)
    .set({ status: parsed.data.status, reviewedAt: new Date() })
    .where(eq(seoRecommendationsTable.id, id))
    .returning();
  if (!updated) {
    res.status(404).json({ error: "Recomendación no encontrada." });
    return;
  }
  res.json(updated);
});

router.post("/seo/agent/recommendations/apply-all", adminAuth, async (_req, res): Promise<void> => {
  const recommendations = await db.select()
    .from(seoRecommendationsTable)
    .orderBy(seoRecommendationsTable.id);
  const actionable = recommendations.filter((recommendation) =>
    recommendation.status === "pending" || recommendation.status === "approved");
  const results: Array<Record<string, unknown>> = [];

  for (const recommendation of actionable) {
    try {
      const applied = await applySeoRecommendation(recommendation.id);
      const verification = await verifySeoRecommendation(applied);
      results.push({
        id: recommendation.id,
        title: recommendation.title,
        pageSlug: recommendation.pageSlug,
        field: recommendation.field,
        applied: true,
        ...verification,
      });
    } catch (error: any) {
      results.push({
        id: recommendation.id,
        title: recommendation.title,
        pageSlug: recommendation.pageSlug,
        field: recommendation.field,
        applied: false,
        verified: false,
        reason: error?.message || "No se pudo aplicar o verificar la recomendación.",
      });
    }
  }

  const verified = results.filter((result) => result.verified === true).length;
  const failed = results.length - verified;
  res.json({
    ok: failed === 0,
    total: results.length,
    verified,
    failed,
    skipped: recommendations.length - actionable.length,
    results,
  });
});

router.post("/seo/agent/recommendations/:id/apply", adminAuth, async (req, res): Promise<void> => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) {
    res.status(400).json({ error: "ID de recomendación no válido." });
    return;
  }
  try {
    const [recommendation] = await db.select().from(seoRecommendationsTable).where(eq(seoRecommendationsTable.id, id));
    if (!recommendation) {
      res.status(404).json({ error: "Recomendación no encontrada." });
      return;
    }
    if (recommendation.status === "rejected") {
      res.status(409).json({ error: "La recomendación fue rechazada." });
      return;
    }
    const applied = await applySeoRecommendation(id);
    res.json({ recommendation: applied, verification: await verifySeoRecommendation(applied) });
  } catch (error: any) {
    res.status(400).json({ error: error?.message || "No se pudo aplicar la recomendación." });
  }
});

router.post("/seo/agent/recommendations/:id/rollback", adminAuth, async (req, res): Promise<void> => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) {
    res.status(400).json({ error: "ID de recomendación no válido." });
    return;
  }
  const [change] = await db.select().from(seoChangeLogTable)
    .where(and(
      eq(seoChangeLogTable.recommendationId, id),
      eq(seoChangeLogTable.action, "applied"),
    ))
    .orderBy(desc(seoChangeLogTable.createdAt))
    .limit(1);
  if (!change) {
    res.status(404).json({ error: "No hay un cambio para revertir." });
    return;
  }
  const { bySlug } = await buildSeoCatalog();
  const existing = bySlug.get(change.pageSlug);
  if (!existing) {
    res.status(404).json({ error: "La página SEO ya no existe." });
    return;
  }
  await db.update(seoPagesTable)
    .set({ [change.field]: change.oldValue })
    .where(eq(seoPagesTable.id, existing.id));
  await db.insert(seoChangeLogTable).values({
    recommendationId: id,
    pageSlug: change.pageSlug,
    field: change.field,
    oldValue: change.newValue,
    newValue: change.oldValue,
    action: "rollback",
  });
  const [updated] = await db.update(seoRecommendationsTable)
    .set({ status: "rolled_back" })
    .where(eq(seoRecommendationsTable.id, id))
    .returning();
  res.json(updated);
});

export const publicSeoRouter: IRouter = Router();
publicSeoRouter.get([
  "/sitemap.xml",
  ...Object.values(SITEMAP_GROUP_PATHS),
], sitemapHandler);

export default router;
