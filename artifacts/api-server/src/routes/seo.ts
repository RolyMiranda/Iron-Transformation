import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { z } from "zod";
import {
  db,
  seoPagesTable,
  seoSettingsTable,
  seoImageAltsTable,
  productsTable,
  portfolioTable,
} from "@workspace/db";
import { adminAuth } from "../middleware/adminAuth";
import { streamCompletion, callCompletion } from "../lib/aiProvider";
import { slugify } from "../lib/seoSlug";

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
  { slug: "gates", path: "/gates", pageTitle: "Custom Iron Gates", category: "Landing pages", h1: "Custom Iron Gates in Florida" },
  { slug: "fencing", path: "/fencing", pageTitle: "Custom Iron Fencing", category: "Landing pages", h1: "Custom Iron Fencing in Florida" },
  { slug: "railings", path: "/railings", pageTitle: "Custom Iron Railings", category: "Landing pages", h1: "Custom Iron Railings in Florida" },
  { slug: "stairs", path: "/stairs", pageTitle: "Custom Iron Staircases", category: "Landing pages", h1: "Custom Iron Staircases in Florida" },
  { slug: "services", path: "/services", pageTitle: "Custom Ironwork Services in Florida", category: "Landing pages", h1: "Custom Ironwork Services in Florida" },
  { slug: "iron-doors", path: "/iron-doors", pageTitle: "Custom Iron Doors", category: "Landing pages", h1: "Custom Iron Doors in Florida" },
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
      defaultMetaDescription: project.description || `See ${project.title}, a custom ${project.type.toLowerCase()} project in ${project.city}, Florida.`,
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

  const staticUrls: Array<{ loc: string; priority: string; changefreq: string; lastmod?: string }> = [
    { loc: siteUrl, priority: "1.0", changefreq: "weekly" },
    { loc: `${siteUrl}/about`, priority: "0.7", changefreq: "monthly" },
    { loc: `${siteUrl}/help`, priority: "0.6", changefreq: "monthly" },
    { loc: `${siteUrl}/portfolio`, priority: "0.8", changefreq: "weekly" },
    { loc: `${siteUrl}/services`, priority: "0.85", changefreq: "monthly" },
    { loc: `${siteUrl}/quote`, priority: "0.8", changefreq: "monthly" },
    { loc: `${siteUrl}/gates`, priority: "0.9", changefreq: "monthly" },
    { loc: `${siteUrl}/fencing`, priority: "0.9", changefreq: "monthly" },
    { loc: `${siteUrl}/railings`, priority: "0.9", changefreq: "monthly" },
    { loc: `${siteUrl}/stairs`, priority: "0.9", changefreq: "monthly" },
    { loc: `${siteUrl}/iron-doors`, priority: "0.9", changefreq: "monthly" },
  ];

  const shopUrls = settings?.shopEnabled !== false
    ? [
        { loc: `${siteUrl}/shop`, priority: "0.9", changefreq: "weekly" },
        { loc: `${siteUrl}/catalog`, priority: "0.9", changefreq: "weekly" },
      ]
    : [];
  const productUrls = settings?.shopEnabled !== false ? products
    .filter((p) => p.isActive && p.isShopItem)
    .map((p) => ({
    loc: `${siteUrl}/catalog/${p.slug || slugify(p.name)}`,
    priority: "0.7",
    changefreq: "monthly",
    lastmod: p.updatedAt?.toISOString().split("T")[0] ?? now,
  })) : [];

  const portfolioUrls = portfolio.map((p) => ({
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

  const allUrls = [
    ...staticUrls,
    ...shopUrls,
    ...productUrls,
    ...portfolioUrls,
    ...cityUrls,
  ].map((u: { loc: string; priority: string; changefreq: string; lastmod?: string }) =>
    `  <url>\n    <loc>${u.loc}</loc>\n    <changefreq>${u.changefreq}</changefreq>\n    <priority>${u.priority}</priority>${u.lastmod ? `\n    <lastmod>${u.lastmod}</lastmod>` : ""}\n  </url>`
  );

  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${allUrls.join("\n")}\n</urlset>`;
  res.setHeader("Content-Type", "application/xml");
  res.send(xml);
};

router.get(["/seo/sitemap", "/seo/sitemap.xml"], sitemapHandler);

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

// ── Public: metadata for the current page (no auth) ─────────────────────────
// The frontend passes the route slug (home, catalog/product-name, services/tampa, ...)
// and receives saved values merged with safe content-based defaults.
router.get("/seo/page-metadata", async (req, res): Promise<void> => {
  const rawSlug = typeof req.query.slug === "string" ? req.query.slug.trim() : "";
  if (!rawSlug) {
    res.status(400).json({ error: "slug is required" });
    return;
  }

  const { entries, bySlug } = await buildSeoCatalog();
  const entry = entries.find((item) => item.slug === rawSlug);
  if (!entry) {
    res.status(404).json({ error: "SEO page not found" });
    return;
  }

  const [settings] = await db.select().from(seoSettingsTable);
  const defaults = defaultSeoPayload(entry);
  const row = bySlug.get(rawSlug);
  res.json({
    slug: entry.slug,
    path: entry.path,
    pageTitle: entry.pageTitle,
    ...defaults,
    ...(row ?? {}),
    robotsDirective: row?.robotsDirective || entry.robotsDirective || "index, follow",
    canonical: row?.canonical || defaults.canonical.replace(PUBLIC_SITE_URL, normalizeSiteUrl(settings?.siteUrl || DEFAULT_BUSINESS_PROFILE.siteUrl)),
  });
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
  }).from(seoSettingsTable);
  res.json({
    faviconUrl: settings?.faviconUrl || "/favicon.svg",
    showShopOnHome: settings?.showShopOnHome ?? true,
    shopEnabled: settings?.shopEnabled ?? true,
    googleSearchConsoleCode: settings?.googleSearchConsoleCode ?? null,
    bingWebmasterCode: settings?.bingWebmasterCode ?? null,
    googleAnalyticsId: settings?.googleAnalyticsId ?? null,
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
    bingWebmasterCode: null, googleAnalyticsId: null, primaryKeywords: null,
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
    "googleAnalyticsId", "primaryKeywords", "serviceArea", "businessPhone",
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
Primary keywords: ${settings?.primaryKeywords ?? "custom iron railings Florida, iron gates Clearwater FL, ornamental ironwork Tampa Bay, iron doors Florida, custom metalwork Pinellas County"}
Target audience: ${settings?.targetAudience ?? "homeowners and commercial property owners throughout Florida seeking custom iron fabrication and installation"}
Phone: ${settings?.businessPhone ?? ""}
`.trim();

  const fieldInstructions: Record<string, string> = {
    metaTitle: `Generate ONE SEO meta title for the "${pageTitle}" page. 50-60 characters. Include primary keyword + brand. Return ONLY the title, no quotes.`,
    metaDescription: `Generate ONE meta description for the "${pageTitle}" page. 150-160 characters. Include primary keyword, value proposition, and a call to action. Return ONLY the description.`,
    keywords: `Generate 10-15 SEO keywords for the "${pageTitle}" page, comma-separated. Mix long-tail and short-tail. Include local Tampa Bay terms. Return ONLY the comma-separated list.`,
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

export const publicSeoRouter: IRouter = Router();
publicSeoRouter.get("/sitemap.xml", sitemapHandler);

export default router;
