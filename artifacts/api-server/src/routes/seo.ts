import { Router, type IRouter } from "express";
import { createHash } from "node:crypto";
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
  seoKeywordTargetsTable,
  sitePagesTable,
  seoContentDraftVersionsTable,
  type SeoContentSnapshot,
  gateCatalogTable,
  fenceCatalogTable,
  stairRailingCatalogTable,
  type SeoSettings,
  type SeoKeywordTarget,
} from "@workspace/db";
import { adminAuth } from "../middleware/adminAuth";
import { PAGE_CATALOG } from "./siteContent";
import { showroomCatalog } from "../lib/showroomCatalog";
import { streamCompletion, callCompletion } from "../lib/aiProvider";
import { dedupeSeoImageCandidates, isPlaceholderSeoAlt, seoImageFilename } from "../lib/seoImageAlt";
import { isLegacyNumericSlug, publicProductSlug, slugify } from "../lib/seoSlug";
import {
  DEFAULT_AGENT_KEYWORDS,
  DEFAULT_PRIMARY_KEYWORDS,
  KEYWORD_TARGETS,
  keywordStringsForPage,
  keywordsForPage,
} from "../lib/keywordStrategy";
import {
  ACTIVE_SERVICE_CITY_PAGES,
  SERVICE_CITY_PAGE_BY_SLUG,
  SERVICE_AREA_SUMMARY_EN,
  SERVICE_AREA_SUMMARY_ES,
} from "@workspace/service-area";

const router: IRouter = Router();

const DEFAULT_BUSINESS_PROFILE = {
  siteName: "Iron Transformation",
  siteUrl: "https://irontransformation.com",
  siteDescription:
    "Custom iron fabrication for residential and commercial properties in our approved Florida service area.",
  businessPhone: "+1 813 797 2316",
  businessAddress: "Clearwater, FL",
  serviceArea: SERVICE_AREA_SUMMARY_EN,
  businessHours: "Lun–Vie 8AM–5PM · Sáb 9AM–2PM",
  email: "sales@irontransformation.com",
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
const DEFAULT_SEO_SERVICE_AREA =
  "Clearwater, St. Petersburg, Tampa, Lakeland, Orlando, and nearby areas.";

function portfolioCoverImage(project: {
  galleryImages?: string[] | null;
} | null | undefined): string | null {
  return project?.galleryImages?.find(Boolean) ?? null;
}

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
  {
    slug: "virtual-showroom",
    path: "/virtual-showroom",
    canonicalPath: "/virtual-showroom",
    pageTitle: "Virtual Showroom",
    category: "Páginas principales",
    h1: "Explore custom ironwork in our virtual showroom.",
    defaultMetaTitle: "Virtual Ironwork Showroom | Iron Transformation",
    defaultMetaDescription: "Explore custom iron gates, entry doors, fencing, and railings in Iron Transformation's interactive showroom. Browse product designs and request a project quote.",
    defaultOgImage: "/images/showroom-entrance.png",
  },
  { slug: "shop", path: "/shop", pageTitle: "Shop", category: "Páginas principales", h1: "The Iron Transformation Collection" },
  { slug: "catalog", path: "/catalog", pageTitle: "Product Catalog", category: "Páginas principales", h1: "Iron Railings, Gates & Doors" },
  {
    slug: "gates",
    path: "/gates",
    pageTitle: "Custom Iron Gates",
    category: "Landing pages",
    h1: "Custom Iron Gates in Florida",
    defaultMetaTitle: "Custom Iron Gates Florida | Iron Transformation",
    defaultMetaDescription: "Custom iron driveway and pedestrian gates fabricated and installed by Iron Transformation in our approved Florida service area.",
  },
  {
    slug: "fencing",
    path: "/fencing",
    pageTitle: "Custom Iron Fencing",
    category: "Landing pages",
    h1: "Custom Iron Fencing in Florida",
    defaultMetaTitle: "Ornamental Iron Fencing Florida | Iron Transformation",
    defaultMetaDescription: "Ornamental iron fencing, custom iron fences, and security fencing designed and fabricated by Iron Transformation in our approved Florida service area.",
  },
  {
    slug: "fencing/catalog",
    path: "/fencing/catalog",
    pageTitle: "Fence Design Catalog",
    category: "Catalogs",
    h1: "Fence designs measured for your property",
    defaultMetaTitle: "Fence Design Catalog | Iron Transformation",
    defaultMetaDescription: "Browse fence designs from Iron Transformation and request a quote tailored to your property.",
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
    defaultMetaDescription: "Custom iron entry doors designed, fabricated, finished, and installed by Iron Transformation in our approved Florida service area.",
  },
  { slug: "portfolio", path: "/portfolio", pageTitle: "Portfolio", category: "Páginas principales", h1: "Our Work Across Tampa Bay" },
  { slug: "about", path: "/about", pageTitle: "About Us", category: "Páginas principales", h1: "Tampa Bay's Premier Iron Fabricators" },
  { slug: "contact", path: "/contact", pageTitle: "Contact", category: "Páginas principales", h1: "Let's Talk About Your Project" },
  { slug: "help", path: "/help", pageTitle: "Help & FAQ", category: "Páginas principales", h1: "How Can We Help?" },
  { slug: "track-order", path: "/track-order", pageTitle: "Track Order", category: "Páginas principales", h1: "Track Your Order" },
  { slug: "ornament-bulk-order", path: "/ornament-bulk-order", pageTitle: "Bulk Iron Ornament Orders", category: "Conversiones", h1: "Repeat the Detail" },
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

const REGIONAL_SEO_PAGES = [
  ["custom-iron-gates-clearwater-belleair", "Custom Iron Gates in Clearwater & Belleair", "Custom driveway, pedestrian, and garden gates for Clearwater and Belleair homes."],
  ["coastal-iron-gates-clearwater-beach-sand-key", "Coastal Iron Gates in Clearwater Beach & Sand Key", "Custom coastal iron gates for Clearwater Beach and Sand Key homes."],
  ["custom-gates-palm-harbor-dunedin-safety-harbor", "Custom Gates in Palm Harbor, Dunedin & Safety Harbor", "Custom iron gates for Palm Harbor, Dunedin, and Safety Harbor homes."],
  ["iron-railings-coastal-pinellas", "Iron Railings for Coastal Pinellas Homes", "Custom iron railings for porches, stairs, balconies, and terraces across coastal Pinellas."],
] as const;

type SeoCatalogEntry = {
  slug: string;
  path: string;
  canonicalPath?: string;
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
  return ACTIVE_SERVICE_CITY_PAGES.map(({ slug, name, county }) => ({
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

function regionalCatalogEntries(): SeoCatalogEntry[] {
  return REGIONAL_SEO_PAGES.map(([slug, pageTitle, description]) => ({
    slug: `services/${slug}`,
    path: `/services/${slug}`,
    pageTitle,
    category: "Páginas locales agrupadas",
    h1: pageTitle,
    isDynamic: true,
    source: "regional-landing",
    defaultMetaTitle: `${pageTitle} | Iron Transformation`,
    defaultMetaDescription: description,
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
  const citySlug = entry.slug.startsWith("services/") ? entry.slug.slice("services/".length) : null;
  const inactiveCity = citySlug ? SERVICE_CITY_PAGE_BY_SLUG.get(citySlug)?.active === false : false;
  return {
    ...entry,
    ...(row ?? {}),
    pageTitle: row?.pageTitle || entry.pageTitle,
    h1: row?.h1 ?? entry.h1 ?? null,
    robotsDirective: inactiveCity ? "noindex, nofollow" : row?.robotsDirective || entry.robotsDirective || "index, follow",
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

function sanitizePublicServiceAreaText(value: string): string {
  return value
    .replace(
      /\bwe serve all of Pinellas, Hillsborough, Pasco, Hernando, and Manatee counties;[^.]*\.(?:\s*We come directly to your property\.)?/gi,
      SERVICE_AREA_SUMMARY_EN,
    )
    .replace(
      /\bwe serve Pinellas, Hillsborough, Pasco, Hernando, and Manatee counties;[^.]*\.(?:\s*We come directly to your property\.)?/gi,
      SERVICE_AREA_SUMMARY_EN,
    )
    .replace(
      /\b(?:servimos|ofrecemos cobertura en) Pinellas, Hillsborough, Pasco, Hernando y Manatee;[^.]*\.(?:\s*Vamos directamente a tu propiedad\.)?/gi,
      SERVICE_AREA_SUMMARY_ES,
    )
    .replace(/\bthe entire state of Florida\b/gi, "our approved Florida service area")
    .replace(/\bacross the entire state\b/gi, "in our approved service area")
    .replace(/\bthroughout the state\b/gi, "in our approved service area")
    .replace(/\bacross the state\b/gi, "in our approved service area")
    .replace(/\bthroughout Florida\b/gi, "in our approved service area")
    .replace(/\bacross Florida\b/gi, "in our approved service area")
    .replace(/\ball of Florida\b/gi, "our approved service area")
    .replace(/\ball of FL\b/gi, "our approved Florida service area")
    .replace(/\ben toda Florida\b/gi, "en nuestra área de servicio aprobada")
    .replace(/\bpor toda Florida\b/gi, "en nuestra área de servicio aprobada")
    .replace(/\ben todo Florida\b/gi, "en nuestra área de servicio aprobada")
    .replace(/\btoda Florida\b/gi, "nuestra área de servicio aprobada");
}

function sanitizePublicSeoFields(
  metadata: Record<string, unknown>,
  language?: KeywordLanguage,
): Record<string, unknown> {
  const result = { ...metadata };
  for (const field of ["pageTitle", "metaTitle", "metaDescription", "ogTitle", "ogDescription", "h1", "keywords"]) {
    if (typeof result[field] === "string") {
      result[field] = sanitizePublicServiceAreaText(result[field] as string);
    }
  }
  const schemaMarkup = result.schemaMarkup;
  if (typeof schemaMarkup === "string" && schemaMarkup.trim()) {
    const scriptMatch = schemaMarkup.match(/^(\s*<script\b[^>]*>)([\s\S]*?)(<\/script>\s*)$/i);
    const jsonMarkup = scriptMatch?.[2] ?? schemaMarkup;
    try {
      const schema = JSON.parse(jsonMarkup.trim()) as unknown;
      const canonicalArea = language === "es" ? SERVICE_AREA_SUMMARY_ES : SERVICE_AREA_SUMMARY_EN;
      const scopeNode = (node: unknown): unknown => {
        if (Array.isArray(node)) return node.map(scopeNode);
        if (!node || typeof node !== "object") {
          return typeof node === "string" ? sanitizePublicServiceAreaText(node) : node;
        }
        return Object.fromEntries(Object.entries(node).map(([key, value]) => [
          key,
          key === "areaServed" || key === "serviceArea" ? canonicalArea : scopeNode(value),
        ]));
      };
      const serialized = JSON.stringify(scopeNode(schema));
      result.schemaMarkup = scriptMatch
        ? `${scriptMatch[1]}${serialized}${scriptMatch[3]}`
        : serialized;
    } catch {
      result.schemaMarkup = sanitizePublicServiceAreaText(schemaMarkup);
    }
  }
  return result;
}

function productDescription(
  product: { descriptionEn?: string | null; descriptionEs?: string | null; description?: string | null; id: number },
  language: "en" | "es" = "en",
): string | null {
  const localized = language === "es"
    ? product.descriptionEs || product.descriptionEn
    : product.descriptionEn || product.descriptionEs;
  if (localized?.trim()) return localized.trim();
  if (product.id === 53) return "Ornamental floral ironwork fabricated by Iron Transformation.";
  if (product.id === 54) return "Decorative vinework rosette ironwork fabricated by Iron Transformation.";
  return product.description?.trim() || null;
}

function seoImageUrl(value: string | null | undefined, siteUrl: string): string | null {
  const image = value?.trim();
  if (!image) return null;
  if (/^https?:\/\//i.test(image)) return image;
  const path = image.startsWith("objects/")
    ? `/api/storage/${image}`
    : image.startsWith("/")
      ? image
      : `/${image}`;
  return new URL(path, `${siteUrl}/`).toString();
}

function absoluteSeoUrl(value: string, siteUrl: string): string {
  try {
    return new URL(value, `${siteUrl}/`).toString();
  } catch {
    return `${siteUrl}/`;
  }
}

function safeJsonLd(value: unknown): string {
  return JSON.stringify(value).replace(/</g, "\\u003c");
}

function applySeoPageOverrides(
  defaults: Record<string, unknown>,
  row?: typeof seoPagesTable.$inferSelect,
): Record<string, unknown> {
  const result = { ...defaults };
  const fields = [
    "metaTitle",
    "metaDescription",
    "ogTitle",
    "ogDescription",
    "ogImage",
    "canonical",
    "keywords",
    "robotsDirective",
  ] as const;
  for (const field of fields) {
    const value = row?.[field];
    if (typeof value === "string" && value.trim()) result[field] = value.trim();
  }
  return result;
}

async function addEffectiveKeywordTargets(
  metadata: Record<string, unknown>,
  pageSlug: string,
  language?: KeywordLanguage,
): Promise<Record<string, unknown>> {
  const targets = await effectiveKeywordTargets(pageSlug);
  const localizedTargets = language
    ? targets.filter((target) => target.language === language)
    : targets;
  if (localizedTargets.length) {
    metadata.keywords = mergeKeywordLists(
      metadata.keywords,
      localizedTargets.map((target) => target.keyword).join(", "),
    );
  }
  return metadata;
}

function customDesignProductSchema({
  name,
  description,
  canonical,
  images,
  category,
}: {
  name: string;
  description: string;
  canonical: string;
  images: Array<string | null | undefined>;
  category: string;
}) {
  return safeJsonLd({
    "@context": "https://schema.org",
    "@type": "Product",
    name,
    description,
    url: canonical,
    image: images
      .map((image) => seoImageUrl(image, new URL(canonical).origin))
      .filter((image): image is string => Boolean(image)),
    category,
    brand: { "@type": "Brand", name: "Iron Transformation" },
  });
}

function productOfferAvailability(product: typeof productsTable.$inferSelect): string | null {
  if (product.inventoryQuantity != null) {
    return `https://schema.org/${product.inventoryQuantity <= 0 ? "OutOfStock" : "InStock"}`;
  }
  const normalized = product.availability?.trim().toLowerCase().replace(/[\s-]+/g, "_");
  const value = normalized === "in_stock" || normalized === "instock" || normalized === "available"
    ? "InStock"
    : normalized === "out_of_stock" || normalized === "sold_out" || normalized === "unavailable"
      ? "OutOfStock"
      : normalized === "preorder" || normalized === "pre_order"
        ? "PreOrder"
        : normalized === "backorder" || normalized === "back_order"
          ? "BackOrder"
          : normalized === "discontinued"
            ? "Discontinued"
            : null;
  return value ? `https://schema.org/${value}` : null;
}

function catalogProductSchema(
  product: typeof productsTable.$inferSelect,
  description: string,
  canonical: string,
): string {
  const siteUrl = new URL(canonical).origin;
  const images = (product.imageUrls ?? [])
    .map((image) => seoImageUrl(image, siteUrl))
    .filter((image): image is string => Boolean(image));
  const hasRealStorePrice = product.isShopItem
    && !product.isUpcoming
    && product.price != null
    && Number.isFinite(product.price)
    && product.price > 0;
  const availability = productOfferAvailability(product);

  return safeJsonLd({
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    description,
    url: canonical,
    ...(images.length ? { image: images } : {}),
    ...(product.category ? { category: product.category } : {}),
    ...(product.sku?.trim() ? { sku: product.sku.trim() } : {}),
    ...(product.brand?.trim() ? { brand: { "@type": "Brand", name: product.brand.trim() } } : {}),
    ...(product.identifierExists && product.gtin?.trim() ? { gtin: product.gtin.trim() } : {}),
    ...(product.mpn?.trim() ? { mpn: product.mpn.trim() } : {}),
    ...(hasRealStorePrice ? {
      offers: {
        "@type": "Offer",
        url: canonical,
        priceCurrency: "USD",
        price: Number(product.price).toFixed(2),
        ...(availability ? { availability } : {}),
        ...(product.condition?.toLowerCase() === "new"
          ? { itemCondition: "https://schema.org/NewCondition" }
          : {}),
      },
    } : {}),
  });
}

async function buildSeoCatalog() {
  const [rows, products, projects, gates, fences, stairRailings] = await Promise.all([
    db.select().from(seoPagesTable),
    db.select().from(productsTable),
    db.select().from(portfolioTable),
    db.select().from(gateCatalogTable),
    db.select().from(fenceCatalogTable),
    db.select().from(stairRailingCatalogTable),
  ]);
  const bySlug = new Map(rows.map((row) => [row.slug, row]));
  const entries: SeoCatalogEntry[] = [
    ...staticCatalogEntries(),
    ...cityCatalogEntries(),
    ...regionalCatalogEntries(),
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
      defaultMetaDescription: productDescription(product) || `Explore ${product.name}, custom ${product.category.toLowerCase()} fabricated by Iron Transformation in Florida.`,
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
      defaultOgImage: portfolioCoverImage(project),
    })),
    ...gates.map((gate): SeoCatalogEntry => ({
      slug: `gates/catalog/${gate.slug}`,
      path: `/gates/catalog/${gate.slug}`,
      pageTitle: gate.nameEn || gate.name,
      category: "Gate designs",
      h1: gate.nameEn || gate.name,
      isDynamic: true,
      source: "gate-catalog",
      entityId: gate.id,
      robotsDirective: gate.isActive ? "index, follow" : "noindex, nofollow",
      defaultMetaTitle: `${gate.nameEn || gate.name} | Custom Iron Gate | Iron Transformation`,
      defaultMetaDescription: gate.descriptionEn || "Custom iron gate design by Iron Transformation.",
      defaultOgImage: gate.imageUrl,
    })),
    ...fences.map((fence): SeoCatalogEntry => ({
      slug: `fencing/catalog/${fence.slug}`,
      path: `/fencing/catalog/${fence.slug}`,
      pageTitle: fence.nameEn || fence.name,
      category: "Fence designs",
      h1: fence.nameEn || fence.name,
      isDynamic: true,
      source: "fence-catalog",
      entityId: fence.id,
      robotsDirective: fence.isActive ? "index, follow" : "noindex, nofollow",
      defaultMetaTitle: `${fence.nameEn || fence.name} | Custom Fence Design | Iron Transformation`,
      defaultMetaDescription: fence.descriptionEn || "Custom fence design by Iron Transformation.",
      defaultOgImage: fence.imageUrl,
    })),
    ...stairRailings.map((design): SeoCatalogEntry => ({
      slug: `stairs/catalog/${design.slug}`,
      path: `/stairs/catalog/${design.slug}`,
      pageTitle: design.nameEn || design.name,
      category: "Stair railing designs",
      h1: design.nameEn || design.name,
      isDynamic: true,
      source: "stair-railing-catalog",
      entityId: design.id,
      robotsDirective: design.isActive ? "index, follow" : "noindex, nofollow",
      defaultMetaTitle: `${design.nameEn || design.name} | Custom Stair Railing | Iron Transformation`,
      defaultMetaDescription: design.descriptionEn || "Custom staircase railing design by Iron Transformation.",
      defaultOgImage: design.imageUrl,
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
        robotsDirective: SERVICE_CITY_PAGE_BY_SLUG.get(row.slug.replace(/^services\//, ""))?.active === false
          ? "noindex, nofollow"
          : row.robotsDirective || "index, follow",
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
     canonical: `${PUBLIC_SITE_URL}${(entry.canonicalPath ?? entry.path).replace(":token", "")}`,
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
  const gates = await db.select({
    slug: gateCatalogTable.slug,
    updatedAt: gateCatalogTable.updatedAt,
    isActive: gateCatalogTable.isActive,
  }).from(gateCatalogTable);
  const portfolio = await db.select({
    title: portfolioTable.title,
    slug: portfolioTable.slug,
    updatedAt: portfolioTable.updatedAt,
  }).from(portfolioTable);
  const fences = await db.select({
    slug: fenceCatalogTable.slug,
    updatedAt: fenceCatalogTable.updatedAt,
    isActive: fenceCatalogTable.isActive,
  }).from(fenceCatalogTable);
  const stairRailings = await db.select({
    slug: stairRailingCatalogTable.slug,
    updatedAt: stairRailingCatalogTable.updatedAt,
    isActive: stairRailingCatalogTable.isActive,
  }).from(stairRailingCatalogTable);
  const seoRows = await db.select({
    slug: seoPagesTable.slug,
    robotsDirective: seoPagesTable.robotsDirective,
  }).from(seoPagesTable);
  const seoRowsBySlug = new Map(seoRows.map((row) => [row.slug, row]));
  const canIndexCatalogPage = (slug: string) =>
    !seoRowsBySlug.get(slug)?.robotsDirective
    || seoRowsBySlug.get(slug)?.robotsDirective?.trim().toLowerCase().startsWith("index");

  const now = new Date().toISOString().split("T")[0];

  const staticEntries = staticCatalogEntries()
    .filter((entry) => (entry.robotsDirective || "index, follow").startsWith("index"));
  const staticUrls: SitemapUrl[] = [...staticEntries
    .filter((entry) =>
      entry.category !== "Landing pages" &&
      entry.category !== "Legal" &&
      (settings?.shopEnabled !== false || (entry.path !== "/shop" && entry.path !== "/catalog")),
    )
    .map((entry) => ({
      loc: `${siteUrl}${entry.path}`,
      priority: entry.path === "/" ? "1.0" : entry.path === "/quote" ? "0.85" : "0.7",
      changefreq: entry.path === "/" ? "weekly" : "monthly",
    })),
  ];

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

  const productUrls: SitemapUrl[] = [
    ...products
      .filter((product) => product.isActive
        && (!product.isShopItem || settings?.shopEnabled !== false)
        && canIndexCatalogPage(`catalog/${publicProductSlug(product)}`))
      .map((product) => ({
        loc: `${siteUrl}/catalog/${publicProductSlug(product)}`,
        priority: "0.7",
        changefreq: "monthly",
        lastmod: product.updatedAt?.toISOString().split("T")[0] ?? now,
      })),
    ...gates
      .filter((gate) => gate.isActive && canIndexCatalogPage(`gates/catalog/${gate.slug}`))
      .map((gate) => ({
        loc: `${siteUrl}/gates/catalog/${gate.slug}`,
        priority: "0.6",
        changefreq: "monthly",
        lastmod: gate.updatedAt?.toISOString().split("T")[0] ?? now,
      })),
    ...fences
      .filter((fence) => fence.isActive && canIndexCatalogPage(`fencing/catalog/${fence.slug}`))
      .map((fence) => ({
        loc: `${siteUrl}/fencing/catalog/${fence.slug}`,
        priority: "0.6",
        changefreq: "monthly",
        lastmod: fence.updatedAt?.toISOString().split("T")[0] ?? now,
      })),
    ...stairRailings
      .filter((design) => design.isActive && canIndexCatalogPage(`stairs/catalog/${design.slug}`))
      .map((design) => ({
        loc: `${siteUrl}/stairs/catalog/${design.slug}`,
        priority: "0.6",
        changefreq: "monthly",
        lastmod: design.updatedAt?.toISOString().split("T")[0] ?? now,
      })),
  ];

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
  const regionalUrls = regionalCatalogEntries().map((landing) => ({
    loc: `${siteUrl}${landing.path}`,
    priority: "0.85",
    changefreq: "monthly",
  }));

  const groups: SitemapGroup[] = [
    { key: "pages", label: "Páginas", urls: staticUrls },
    { key: "services", label: "Servicios y landings", urls: serviceUrls },
    { key: "locations", label: "Landings locales", urls: [...regionalUrls, ...cityUrls] },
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
  const isSpanish = String(_req.headers["accept-language"] ?? "").toLowerCase().startsWith("es");
  res.json({
    ...DEFAULT_BUSINESS_PROFILE,
    siteName: settings?.siteName || DEFAULT_BUSINESS_PROFILE.siteName,
     siteUrl: normalizeSiteUrl(settings?.siteUrl || DEFAULT_BUSINESS_PROFILE.siteUrl),
    siteDescription: settings?.siteDescription
      ? sanitizePublicServiceAreaText(settings.siteDescription)
      : DEFAULT_BUSINESS_PROFILE.siteDescription,
    businessPhone: settings?.businessPhone || DEFAULT_BUSINESS_PROFILE.businessPhone,
    businessAddress: settings?.businessAddress || DEFAULT_BUSINESS_PROFILE.businessAddress,
    serviceArea: isSpanish ? SERVICE_AREA_SUMMARY_ES : SERVICE_AREA_SUMMARY_EN,
    businessHours: settings?.businessHours || DEFAULT_BUSINESS_PROFILE.businessHours,
    licenseNumber: settings?.licenseNumber ?? null,
    googleReviewsUrl: settings?.googleReviewsUrl ?? null,
    googleReviewsRating: settings?.googleReviewsRating ?? null,
    googleReviewsCount: settings?.googleReviewsCount ?? null,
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
  const defaultCanonical = defaults.canonical.replace(
    PUBLIC_SITE_URL,
    normalizeSiteUrl(settings?.siteUrl || DEFAULT_BUSINESS_PROFILE.siteUrl),
  );
  const canonical = entry.canonicalPath
    ? defaultCanonical
    : row?.canonical || defaultCanonical;
  return {
    slug: entry.slug,
    path: entry.path,
    pageTitle: entry.pageTitle,
    ...defaults,
    ...(row ?? {}),
    robotsDirective: row?.robotsDirective || entry.robotsDirective || "index, follow",
    canonical,
    ...(entry.canonicalPath ? { ogUrl: canonical } : {}),
  };
}

function normalizeSharedImage(value: string): string {
  return value.replace(/^https?:\/\/[^/]+/i, "").replace(/^\/+/, "/");
}

async function getCatalogProductSeoMetadata(
  product: typeof productsTable.$inferSelect,
  language?: KeywordLanguage,
) {
  const [settings] = await db.select().from(seoSettingsTable);
  const canonicalSlug = `catalog/${publicProductSlug(product)}`;
  const [seoRow] = await db.select().from(seoPagesTable)
    .where(eq(seoPagesTable.slug, canonicalSlug))
    .limit(1);
  const siteUrl = normalizeSiteUrl(settings?.siteUrl || DEFAULT_BUSINESS_PROFILE.siteUrl);
  const canonical = `${siteUrl}/catalog/${publicProductSlug(product)}`;
  const localizedDescription = productDescription(product, language === "es" ? "es" : "en");
  const attributes = [product.style, product.category, product.material]
    .map((value) => value?.trim())
    .filter((value): value is string => Boolean(value));
  const fallbackDescription = product.isShopItem
    ? `Explore ${product.name}${attributes.length ? `, a ${attributes.join(" ")} ironwork product` : " ironwork product"}. Review current availability and ordering details.`
    : `${product.name}${attributes.length ? ` is a ${attributes.join(" ")} ironwork design` : " is a custom ironwork design"}. Request a project estimate from Iron Transformation.`;
  const description = localizedDescription || fallbackDescription;
  const firstImage = seoImageUrl(product.imageUrls?.[0], siteUrl);
  const defaults = {
    slug: canonicalSlug,
    path: `/catalog/${publicProductSlug(product)}`,
    pageTitle: product.name,
    metaTitle: product.isShopItem
      ? `${product.name} | Iron Transformation Shop`
      : `${product.name} | Custom ${product.category} | Iron Transformation`,
    metaDescription: description,
    ogTitle: product.isShopItem
      ? `${product.name} | Iron Transformation Shop`
      : `${product.name} | Iron Transformation`,
    ogDescription: description,
    ogImage: firstImage,
    ogUrl: canonical,
    canonical,
    robotsDirective: product.isActive ? "index, follow" : "noindex, nofollow",
  };
  const metadata = applySeoPageOverrides(defaults, seoRow);
  const effectiveCanonical = absoluteSeoUrl(String(metadata.canonical || canonical), siteUrl);
  metadata.canonical = effectiveCanonical;
  metadata.ogUrl = absoluteSeoUrl(String(metadata.ogUrl || effectiveCanonical), siteUrl);
  metadata.schemaMarkup = catalogProductSchema(product, description, effectiveCanonical);
  return sanitizePublicSeoFields(
    await addEffectiveKeywordTargets(metadata, canonicalSlug, language),
    language,
  );
}

async function getPublicSeoMetadata(rawSlug: string, sharedImage?: string, language?: KeywordLanguage) {
  const catalogSlug = rawSlug.startsWith("catalog/") ? rawSlug.slice("catalog/".length) : "";
  if (catalogSlug) {
    let product: typeof productsTable.$inferSelect | undefined = isLegacyNumericSlug(catalogSlug)
      ? await db.select().from(productsTable).where(eq(productsTable.id, Number(catalogSlug))).limit(1)
        .then(([row]) => row)
      : await db.select().from(productsTable).where(eq(productsTable.slug, catalogSlug)).limit(1)
        .then(([row]) => row);
    if (!product && !isLegacyNumericSlug(catalogSlug)) {
      const candidates = await db.select().from(productsTable);
      product = candidates.find((candidate) => publicProductSlug(candidate) === catalogSlug);
    }
    if (product) return getCatalogProductSeoMetadata(product, language);
  }

  const stairRailingCatalogSlug = rawSlug.startsWith("stairs/catalog/")
    ? rawSlug.slice("stairs/catalog/".length)
    : rawSlug.startsWith("railings/catalog/")
      ? rawSlug.slice("railings/catalog/".length)
      : "";
  if (stairRailingCatalogSlug) {
    const canonicalSlug = `stairs/catalog/${stairRailingCatalogSlug}`;
    const [[design], [settings], [seoRow]] = await Promise.all([
      db.select().from(stairRailingCatalogTable).where(eq(stairRailingCatalogTable.slug, stairRailingCatalogSlug)).limit(1),
      db.select().from(seoSettingsTable),
      db.select().from(seoPagesTable).where(eq(seoPagesTable.slug, canonicalSlug)).limit(1),
    ]);
    if (!design?.isActive) throw new Error("SEO staircase railing page not found");

    const siteUrl = normalizeSiteUrl(settings?.siteUrl || DEFAULT_BUSINESS_PROFILE.siteUrl);
    const isSpanish = language === "es";
    const designName = isSpanish
      ? design.nameEs || design.nameEn || design.name
      : design.nameEn || design.nameEs || design.name;
    const description = isSpanish
      ? design.descriptionEs || design.descriptionEn || `Diseño de barandal de escalera ${designName} por Iron Transformation.`
      : design.descriptionEn || design.descriptionEs || `${designName} custom stair railing design by Iron Transformation.`;
    const canonical = `${siteUrl}/stairs/catalog/${design.slug}`;
    const image = seoImageUrl(design.imageUrl, siteUrl);
    const metadata = applySeoPageOverrides({
      slug: canonicalSlug,
      path: `/stairs/catalog/${design.slug}`,
      pageTitle: designName,
      metaTitle: `${designName} | Custom Stair Railing | Iron Transformation`,
      metaDescription: description,
      ogTitle: `${designName} | Iron Transformation`,
      ogDescription: description,
      ogImage: image,
      ogUrl: canonical,
      canonical,
      keywords: isSpanish
        ? "barandal de escalera de hierro, barandal a medida, herrería arquitectónica en Florida"
        : "custom iron staircase railing, iron stair handrail, custom stair railing Florida",
      robotsDirective: "index, follow",
    }, seoRow);
    const effectiveCanonical = absoluteSeoUrl(String(metadata.canonical || canonical), siteUrl);
    metadata.canonical = effectiveCanonical;
    metadata.ogUrl = absoluteSeoUrl(String(metadata.ogUrl || effectiveCanonical), siteUrl);
    metadata.schemaMarkup = customDesignProductSchema({
      name: designName,
      description,
      canonical: effectiveCanonical,
      images: [design.imageUrl],
      category: isSpanish ? "Barandal de escalera a medida" : "Custom stair railing",
    });
    return sanitizePublicSeoFields(
      await addEffectiveKeywordTargets(metadata, canonicalSlug, language),
      language,
    );
  }

  const fenceCatalogSlug = rawSlug.startsWith("fencing/catalog/")
    ? rawSlug.slice("fencing/catalog/".length)
    : "";
  if (fenceCatalogSlug) {
    const canonicalSlug = `fencing/catalog/${fenceCatalogSlug}`;
    const [[fence], [settings], [seoRow]] = await Promise.all([
      db.select().from(fenceCatalogTable).where(eq(fenceCatalogTable.slug, fenceCatalogSlug)).limit(1),
      db.select().from(seoSettingsTable),
      db.select().from(seoPagesTable).where(eq(seoPagesTable.slug, canonicalSlug)).limit(1),
    ]);
    if (!fence?.isActive) throw new Error("SEO fence page not found");

    const siteUrl = normalizeSiteUrl(settings?.siteUrl || DEFAULT_BUSINESS_PROFILE.siteUrl);
    const isSpanish = language === "es";
    const fenceName = isSpanish
      ? fence.nameEs || fence.nameEn || fence.name
      : fence.nameEn || fence.nameEs || fence.name;
    const description = isSpanish
      ? fence.descriptionEs || fence.descriptionEn || `Diseño de cerca ${fenceName} por Iron Transformation.`
      : fence.descriptionEn || fence.descriptionEs || `${fenceName} custom fence design by Iron Transformation.`;
    const canonical = `${siteUrl}/fencing/catalog/${fence.slug}`;
    const image = seoImageUrl(fence.imageUrl, siteUrl);
    const metadata = applySeoPageOverrides({
      slug: canonicalSlug,
      path: `/fencing/catalog/${fence.slug}`,
      pageTitle: fenceName,
      metaTitle: `${fenceName} | Custom Fence Design | Iron Transformation`,
      metaDescription: description,
      ogTitle: `${fenceName} | Iron Transformation`,
      ogDescription: description,
      ogImage: image,
      ogUrl: canonical,
      canonical,
      keywords: isSpanish
        ? "diseño de cerca de hierro, cercas ornamentales, cercas a medida en Florida"
        : "custom iron fence design, ornamental iron fence, custom fencing Florida",
      robotsDirective: "index, follow",
    }, seoRow);
    const effectiveCanonical = absoluteSeoUrl(String(metadata.canonical || canonical), siteUrl);
    metadata.canonical = effectiveCanonical;
    metadata.ogUrl = absoluteSeoUrl(String(metadata.ogUrl || effectiveCanonical), siteUrl);
    metadata.schemaMarkup = customDesignProductSchema({
      name: fenceName,
      description,
      canonical: effectiveCanonical,
      images: [fence.imageUrl],
      category: isSpanish ? "Cerca de hierro a medida" : "Custom iron fence",
    });
    return sanitizePublicSeoFields(
      await addEffectiveKeywordTargets(metadata, canonicalSlug, language),
      language,
    );
  }

  const gateCatalogSlug = rawSlug.startsWith("gates/catalog/")
    ? rawSlug.slice("gates/catalog/".length)
    : "";
  if (gateCatalogSlug) {
    const canonicalSlug = `gates/catalog/${gateCatalogSlug}`;
    const [[gate], [settings], [seoRow]] = await Promise.all([
      db.select().from(gateCatalogTable).where(eq(gateCatalogTable.slug, gateCatalogSlug)).limit(1),
      db.select().from(seoSettingsTable),
      db.select().from(seoPagesTable).where(eq(seoPagesTable.slug, canonicalSlug)).limit(1),
    ]);
    if (!gate?.isActive) throw new Error("SEO gate page not found");

    const siteUrl = normalizeSiteUrl(settings?.siteUrl || DEFAULT_BUSINESS_PROFILE.siteUrl);
    const isSpanish = language === "es";
    const gateName = isSpanish
      ? gate.nameEs || gate.nameEn || gate.name
      : gate.nameEn || gate.nameEs || gate.name;
    const localizedDetails = isSpanish
      ? gate.detailsEs || gate.detailsEn
      : gate.detailsEn || gate.detailsEs;
    const description = isSpanish
      ? gate.descriptionEs || gate.descriptionEn || localizedDetails || `Diseño de portón ${gateName} hecho a medida por Iron Transformation.`
      : gate.descriptionEn || gate.descriptionEs || localizedDetails || `${gateName} custom iron gate design by Iron Transformation.`;
    const canonical = `${siteUrl}/gates/catalog/${gate.slug}`;
    const image = seoImageUrl(gate.imageUrl, siteUrl);
    const metadata = applySeoPageOverrides({
      slug: canonicalSlug,
      path: `/gates/catalog/${gate.slug}`,
      pageTitle: gateName,
      metaTitle: `${gateName} | Custom Iron Gate | Iron Transformation`,
      metaDescription: description,
      ogTitle: `${gateName} | Iron Transformation`,
      ogDescription: description,
      ogImage: image,
      ogUrl: canonical,
      canonical,
      keywords: isSpanish
        ? "portón de hierro a medida, portón ornamental, herrería en Florida"
        : "custom iron gate, ornamental iron gate, wrought iron gate Florida",
      robotsDirective: "index, follow",
    }, seoRow);
    const effectiveCanonical = absoluteSeoUrl(String(metadata.canonical || canonical), siteUrl);
    metadata.canonical = effectiveCanonical;
    metadata.ogUrl = absoluteSeoUrl(String(metadata.ogUrl || effectiveCanonical), siteUrl);
    metadata.schemaMarkup = customDesignProductSchema({
      name: gateName,
      description,
      canonical: effectiveCanonical,
      images: [gate.imageUrl, ...(gate.detailImageUrls ?? [])],
      category: isSpanish ? "Portón de hierro a medida" : "Custom iron gate",
    });
    return sanitizePublicSeoFields(
      await addEffectiveKeywordTargets(metadata, canonicalSlug, language),
      language,
    );
  }

  const [{ entries, bySlug }, [settings]] = await Promise.all([
    buildSeoCatalog(),
    db.select().from(seoSettingsTable),
  ]);
  const metadata = buildPublicSeoMetadata(rawSlug, entries, bySlug, settings);
  const citySlug = rawSlug.startsWith("services/") ? rawSlug.slice("services/".length) : "";
  const cityDefinition = citySlug ? SERVICE_CITY_PAGE_BY_SLUG.get(citySlug) : undefined;
  if (cityDefinition?.active === false) {
    metadata.robotsDirective = "noindex, nofollow";
  }
  if (citySlug) {
    const [sitePage] = await db
      .select({
        isActive: sitePagesTable.isActive,
        seoTitleEn: sitePagesTable.seoTitleEn,
        seoTitleEs: sitePagesTable.seoTitleEs,
        seoDescriptionEn: sitePagesTable.seoDescriptionEn,
        seoDescriptionEs: sitePagesTable.seoDescriptionEs,
      })
      .from(sitePagesTable)
      .where(eq(sitePagesTable.slug, citySlug))
      .limit(1);
    if (sitePage?.isActive && cityDefinition?.active !== false) {
      const localizedTitle = language === "es"
        ? sitePage.seoTitleEs || sitePage.seoTitleEn
        : sitePage.seoTitleEn || sitePage.seoTitleEs;
      const localizedDescription = language === "es"
        ? sitePage.seoDescriptionEs || sitePage.seoDescriptionEn
        : sitePage.seoDescriptionEn || sitePage.seoDescriptionEs;
      if (localizedTitle) {
        metadata.metaTitle = localizedTitle;
        metadata.ogTitle = localizedTitle;
      }
      if (localizedDescription) {
        metadata.metaDescription = localizedDescription;
        metadata.ogDescription = localizedDescription;
      }
    }
  }
  const targetKeywords = await effectiveKeywordTargets(rawSlug);
  const localizedTargets = language
    ? targetKeywords.filter((target) => target.language === language)
    : targetKeywords;
  if (localizedTargets.length > 0) {
    metadata.keywords = mergeKeywordLists(metadata.keywords, localizedTargets.map((target) => target.keyword).join(", "));
  }
  const safeMetadata = sanitizePublicSeoFields(metadata, language);
  if (!sharedImage || !rawSlug.startsWith("portfolio/")) return safeMetadata;

  const projectSlug = rawSlug.slice("portfolio/".length);
  const [project] = await db.select({
    galleryImages: portfolioTable.galleryImages,
    afterImages: portfolioTable.afterImages,
    beforeImages: portfolioTable.beforeImages,
  })
    .from(portfolioTable)
    .where(eq(portfolioTable.slug, projectSlug))
    .limit(1);
  const requestedImage = normalizeSharedImage(sharedImage);
  const projectImages = [
    ...(project?.galleryImages ?? []),
    ...(project?.afterImages ?? []),
    ...(project?.beforeImages ?? []),
  ].map(normalizeSharedImage);
  if (!projectImages.includes(requestedImage)) return safeMetadata;

  const ogUrl = new URL(String(safeMetadata.canonical));
  ogUrl.searchParams.set("share-image", requestedImage);
  return { ...safeMetadata, ogImage: requestedImage, ogUrl: ogUrl.toString() };
}

// ── Public: metadata for the current page (no auth) ─────────────────────────
// The frontend passes the route slug (home, catalog/product-name, services/tampa, ...)
// and receives saved values merged with safe content-based defaults.
router.get("/seo/page-metadata", async (req, res): Promise<void> => {
  const rawSlug = typeof req.query.slug === "string" ? req.query.slug.trim() : "";
  const sharedImage = typeof req.query["share-image"] === "string" ? req.query["share-image"].trim() : undefined;
  const rawLanguage = typeof req.query.language === "string" ? req.query.language.trim().toLowerCase() : "";
  const language = KEYWORD_LANGUAGES.includes(rawLanguage as KeywordLanguage)
    ? rawLanguage as KeywordLanguage
    : undefined;
  if (!rawSlug) {
    res.status(400).json({ error: "slug is required" });
    return;
  }
  try {
    res.json(await getPublicSeoMetadata(rawSlug, sharedImage, language));
  } catch {
    res.status(404).json({ error: "SEO page not found" });
  }
});

// ── Public: lightweight presentation settings used by the document head/home ─
router.get("/seo/public-settings", async (_req, res): Promise<void> => {
  const [settings] = await db.select({
    siteName: seoSettingsTable.siteName,
    publicLogoUrl: seoSettingsTable.publicLogoUrl,
    adminLogoUrl: seoSettingsTable.adminLogoUrl,
    faviconUrl: seoSettingsTable.faviconUrl,
    showShopOnHome: seoSettingsTable.showShopOnHome,
    shopEnabled: seoSettingsTable.shopEnabled,
    googleSearchConsoleCode: seoSettingsTable.googleSearchConsoleCode,
    bingWebmasterCode: seoSettingsTable.bingWebmasterCode,
    googleAnalyticsId: seoSettingsTable.googleAnalyticsId,
    googleAdsConversionId: seoSettingsTable.googleAdsConversionId,
    googleAdsPhoneConversionLabel: seoSettingsTable.googleAdsPhoneConversionLabel,
    googleAdsLeadConversionLabel: seoSettingsTable.googleAdsLeadConversionLabel,
    licenseNumber: seoSettingsTable.licenseNumber,
    googleReviewsUrl: seoSettingsTable.googleReviewsUrl,
    googleReviewsRating: seoSettingsTable.googleReviewsRating,
    googleReviewsCount: seoSettingsTable.googleReviewsCount,
    gatePriceRangeEn: seoSettingsTable.gatePriceRangeEn,
    gatePriceRangeEs: seoSettingsTable.gatePriceRangeEs,
    doorPriceRangeEn: seoSettingsTable.doorPriceRangeEn,
    doorPriceRangeEs: seoSettingsTable.doorPriceRangeEs,
    hiringBannerEnabled: seoSettingsTable.hiringBannerEnabled,
    seasonalPromoEnabled: seoSettingsTable.seasonalPromoEnabled,
    seasonalPromoLabelEn: seoSettingsTable.seasonalPromoLabelEn,
    seasonalPromoLabelEs: seoSettingsTable.seasonalPromoLabelEs,
    seasonalPromoTextEn: seoSettingsTable.seasonalPromoTextEn,
    seasonalPromoTextEs: seoSettingsTable.seasonalPromoTextEs,
    seasonalPromoCtaEn: seoSettingsTable.seasonalPromoCtaEn,
    seasonalPromoCtaEs: seoSettingsTable.seasonalPromoCtaEs,
  }).from(seoSettingsTable);
  res.json({
    siteName: settings?.siteName || "Iron Transformation",
    publicLogoUrl: settings?.publicLogoUrl || "/logo.png",
    adminLogoUrl: settings?.adminLogoUrl || "/logo.png",
    faviconUrl: settings?.faviconUrl || "/favicon.svg",
    showShopOnHome: settings?.showShopOnHome ?? true,
    shopEnabled: settings?.shopEnabled ?? true,
    googleSearchConsoleCode: settings?.googleSearchConsoleCode ?? null,
    bingWebmasterCode: settings?.bingWebmasterCode ?? null,
    googleAnalyticsId: settings?.googleAnalyticsId ?? null,
    googleAdsConversionId: settings?.googleAdsConversionId ?? null,
    googleAdsPhoneConversionLabel: settings?.googleAdsPhoneConversionLabel ?? null,
    googleAdsLeadConversionLabel: settings?.googleAdsLeadConversionLabel ?? null,
    licenseNumber: settings?.licenseNumber ?? null,
    googleReviewsUrl: settings?.googleReviewsUrl ?? null,
    googleReviewsRating: settings?.googleReviewsRating ?? null,
    googleReviewsCount: settings?.googleReviewsCount ?? null,
    gatePriceRangeEn: settings?.gatePriceRangeEn ?? null,
    gatePriceRangeEs: settings?.gatePriceRangeEs ?? null,
    doorPriceRangeEn: settings?.doorPriceRangeEn ?? null,
    doorPriceRangeEs: settings?.doorPriceRangeEs ?? null,
    hiringBannerEnabled: settings?.hiringBannerEnabled ?? false,
    seasonalPromoEnabled: settings?.seasonalPromoEnabled ?? false,
    seasonalPromoLabelEn: settings?.seasonalPromoLabelEn ?? null,
    seasonalPromoLabelEs: settings?.seasonalPromoLabelEs ?? null,
    seasonalPromoTextEn: settings?.seasonalPromoTextEn ?? null,
    seasonalPromoTextEs: settings?.seasonalPromoTextEs ?? null,
    seasonalPromoCtaEn: settings?.seasonalPromoCtaEn ?? null,
    seasonalPromoCtaEs: settings?.seasonalPromoCtaEs ?? null,
  });
});

// ── Admin: all SEO management endpoints (require auth) ────────────────────

const SeoContentSnapshotSchema = z.object({
  content: z.record(z.string(), z.unknown()),
  seoTitleEn: z.string().nullable(),
  seoTitleEs: z.string().nullable(),
  seoDescriptionEn: z.string().nullable(),
  seoDescriptionEs: z.string().nullable(),
});

const SeoContentDraftInputSchema = z.object({
  pageSlug: z.string().trim().min(1).max(180),
  title: z.string().trim().min(1).max(180),
  content: z.record(z.string(), z.unknown()),
  seoTitleEn: z.string().max(300).nullable().optional(),
  seoTitleEs: z.string().max(300).nullable().optional(),
  seoDescriptionEn: z.string().max(1000).nullable().optional(),
  seoDescriptionEs: z.string().max(1000).nullable().optional(),
  evidence: z.array(z.string().trim().min(4).max(1000)).min(1).max(20),
});

const SeoContentDraftUpdateSchema = SeoContentDraftInputSchema.omit({ pageSlug: true }).partial().strict();
const MAX_SEO_DRAFT_BYTES = 350_000;

function stableJson(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(stableJson).join(",")}]`;
  if (value && typeof value === "object") {
    const entries = Object.entries(value as Record<string, unknown>)
      .sort(([left], [right]) => left.localeCompare(right));
    return `{${entries.map(([key, nested]) => `${JSON.stringify(key)}:${stableJson(nested)}`).join(",")}}`;
  }
  return JSON.stringify(value) ?? "null";
}

function seoSnapshotHash(snapshot: SeoContentSnapshot): string {
  return createHash("sha256").update(stableJson(snapshot)).digest("hex");
}

function snapshotFromSitePage(page: typeof sitePagesTable.$inferSelect): SeoContentSnapshot {
  return {
    content: page.content ?? {},
    seoTitleEn: page.seoTitleEn,
    seoTitleEs: page.seoTitleEs,
    seoDescriptionEn: page.seoDescriptionEn,
    seoDescriptionEs: page.seoDescriptionEs,
  };
}

function snapshotFromDraft(draft: {
  content: Record<string, unknown>;
  seoTitleEn: string | null;
  seoTitleEs: string | null;
  seoDescriptionEn: string | null;
  seoDescriptionEs: string | null;
}): SeoContentSnapshot {
  return {
    content: draft.content,
    seoTitleEn: draft.seoTitleEn,
    seoTitleEs: draft.seoTitleEs,
    seoDescriptionEn: draft.seoDescriptionEn,
    seoDescriptionEs: draft.seoDescriptionEs,
  };
}

function draftTooLarge(snapshot: SeoContentSnapshot): boolean {
  return Buffer.byteLength(stableJson(snapshot), "utf8") > MAX_SEO_DRAFT_BYTES;
}

router.get("/seo/content-drafts", adminAuth, async (req, res): Promise<void> => {
  const rawSlug = req.query.pageSlug;
  if (rawSlug !== undefined && typeof rawSlug !== "string") {
    res.status(400).json({ error: "El identificador de página no es válido." });
    return;
  }
  const drafts = await db.select().from(seoContentDraftVersionsTable)
    .where(typeof rawSlug === "string" && rawSlug.trim()
      ? eq(seoContentDraftVersionsTable.pageSlug, rawSlug.trim())
      : undefined)
    .orderBy(desc(seoContentDraftVersionsTable.createdAt));
  res.json(drafts);
});

router.post("/seo/content-drafts", adminAuth, async (req, res): Promise<void> => {
  const parsed = SeoContentDraftInputSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "El borrador SEO no es válido.", details: parsed.error.flatten() });
    return;
  }
  const pageEntry = PAGE_CATALOG.find((entry) => entry.slug === parsed.data.pageSlug);
  if (!pageEntry || SERVICE_CITY_PAGE_BY_SLUG.get(parsed.data.pageSlug)?.active === false) {
    res.status(400).json({ error: "La página no está disponible para publicación." });
    return;
  }
  const [livePage] = await db.select().from(sitePagesTable)
    .where(eq(sitePagesTable.slug, parsed.data.pageSlug)).limit(1);
  if (!livePage || !livePage.isActive) {
    res.status(409).json({ error: "Guarda y activa primero la página en Páginas del sitio." });
    return;
  }
  const contentSnapshot = snapshotFromDraft({
    content: parsed.data.content,
    seoTitleEn: parsed.data.seoTitleEn ?? null,
    seoTitleEs: parsed.data.seoTitleEs ?? null,
    seoDescriptionEn: parsed.data.seoDescriptionEn ?? null,
    seoDescriptionEs: parsed.data.seoDescriptionEs ?? null,
  });
  if (draftTooLarge(contentSnapshot)) {
    res.status(413).json({ error: "El contenido supera el límite de tamaño del borrador." });
    return;
  }
  const [latest] = await db.select({ version: seoContentDraftVersionsTable.version })
    .from(seoContentDraftVersionsTable)
    .where(eq(seoContentDraftVersionsTable.pageSlug, parsed.data.pageSlug))
    .orderBy(desc(seoContentDraftVersionsTable.version))
    .limit(1);
  const baseSnapshot = snapshotFromSitePage(livePage);
  const [created] = await db.insert(seoContentDraftVersionsTable).values({
    pageSlug: parsed.data.pageSlug,
    version: (latest?.version ?? 0) + 1,
    status: "draft",
    title: parsed.data.title,
    ...contentSnapshot,
    evidence: parsed.data.evidence,
    baseSnapshot,
    baseHash: seoSnapshotHash(baseSnapshot),
    contentHash: seoSnapshotHash(contentSnapshot),
  }).returning();
  res.status(201).json(created);
});

router.patch("/seo/content-drafts/:id", adminAuth, async (req, res): Promise<void> => {
  const id = Number(req.params.id);
  const parsed = SeoContentDraftUpdateSchema.safeParse(req.body);
  if (!Number.isInteger(id) || !parsed.success || Object.keys(parsed.data).length === 0) {
    res.status(400).json({ error: "La actualización del borrador no es válida." });
    return;
  }
  const [current] = await db.select().from(seoContentDraftVersionsTable)
    .where(eq(seoContentDraftVersionsTable.id, id));
  if (!current) {
    res.status(404).json({ error: "Borrador no encontrado." });
    return;
  }
  if (current.status !== "draft") {
    res.status(409).json({ error: "Esta versión ya no se puede editar; crea una versión nueva." });
    return;
  }
  const next = {
    title: parsed.data.title ?? current.title,
    content: parsed.data.content ?? current.content,
    seoTitleEn: Object.hasOwn(parsed.data, "seoTitleEn") ? parsed.data.seoTitleEn ?? null : current.seoTitleEn,
    seoTitleEs: Object.hasOwn(parsed.data, "seoTitleEs") ? parsed.data.seoTitleEs ?? null : current.seoTitleEs,
    seoDescriptionEn: Object.hasOwn(parsed.data, "seoDescriptionEn") ? parsed.data.seoDescriptionEn ?? null : current.seoDescriptionEn,
    seoDescriptionEs: Object.hasOwn(parsed.data, "seoDescriptionEs") ? parsed.data.seoDescriptionEs ?? null : current.seoDescriptionEs,
    evidence: parsed.data.evidence ?? current.evidence,
  };
  const contentSnapshot = snapshotFromDraft(next);
  if (draftTooLarge(contentSnapshot)) {
    res.status(413).json({ error: "El contenido supera el límite de tamaño del borrador." });
    return;
  }
  const [updated] = await db.update(seoContentDraftVersionsTable)
    .set({ ...next, contentHash: seoSnapshotHash(contentSnapshot) })
    .where(and(
      eq(seoContentDraftVersionsTable.id, id),
      eq(seoContentDraftVersionsTable.status, "draft"),
      eq(seoContentDraftVersionsTable.contentHash, current.contentHash),
    ))
    .returning();
  if (!updated) {
    res.status(409).json({ error: "El borrador cambió durante la edición; vuelve a cargar la versión." });
    return;
  }
  res.json(updated);
});

router.post("/seo/content-drafts/:id/approve", adminAuth, async (req, res): Promise<void> => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) {
    res.status(400).json({ error: "ID de borrador no válido." });
    return;
  }
  const [draft] = await db.select().from(seoContentDraftVersionsTable)
    .where(eq(seoContentDraftVersionsTable.id, id));
  if (!draft) {
    res.status(404).json({ error: "Borrador no encontrado." });
    return;
  }
  if (draft.status !== "draft" || !draft.evidence.length) {
    res.status(409).json({ error: "Solo se puede aprobar un borrador editable con evidencia." });
    return;
  }
  const snapshot = snapshotFromDraft(draft);
  if (seoSnapshotHash(snapshot) !== draft.contentHash) {
    res.status(409).json({ error: "El borrador cambió; actualízalo antes de aprobarlo." });
    return;
  }
  const [approved] = await db.update(seoContentDraftVersionsTable)
    .set({ status: "approved", approvedAt: new Date() })
    .where(and(
      eq(seoContentDraftVersionsTable.id, id),
      eq(seoContentDraftVersionsTable.status, "draft"),
      eq(seoContentDraftVersionsTable.contentHash, draft.contentHash),
    ))
    .returning();
  if (!approved) {
    res.status(409).json({ error: "El borrador cambió durante la aprobación; vuelve a cargarlo." });
    return;
  }
  res.json(approved);
});

router.post("/seo/content-drafts/:id/publish", adminAuth, async (req, res): Promise<void> => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) {
    res.status(400).json({ error: "ID de borrador no válido." });
    return;
  }
  try {
    const published = await db.transaction(async (tx) => {
      const [draft] = await tx.select().from(seoContentDraftVersionsTable)
        .where(eq(seoContentDraftVersionsTable.id, id));
      if (!draft) throw new Error("Borrador no encontrado.");
      if (draft.status !== "approved") throw new Error("El borrador necesita aprobación explícita.");
      const [latest] = await tx.select({ id: seoContentDraftVersionsTable.id })
        .from(seoContentDraftVersionsTable)
        .where(eq(seoContentDraftVersionsTable.pageSlug, draft.pageSlug))
        .orderBy(desc(seoContentDraftVersionsTable.version))
        .limit(1);
      if (latest?.id !== draft.id) throw new Error("Existe una versión más reciente; publica la última versión aprobada.");
      const [livePage] = await tx.select().from(sitePagesTable)
        .where(eq(sitePagesTable.slug, draft.pageSlug)).limit(1);
      if (!livePage || !livePage.isActive) throw new Error("La página ya no está activa.");
      const currentSnapshot = snapshotFromSitePage(livePage);
      if (seoSnapshotHash(currentSnapshot) !== draft.baseHash) {
        throw new Error("El contenido público cambió desde que se creó este borrador. Crea una versión nueva.");
      }
      const nextSnapshot = snapshotFromDraft(draft);
      if (seoSnapshotHash(nextSnapshot) !== draft.contentHash) {
        throw new Error("El contenido del borrador cambió desde su aprobación.");
      }
      const [updatedPage] = await tx.update(sitePagesTable).set({
        content: nextSnapshot.content,
        seoTitleEn: nextSnapshot.seoTitleEn,
        seoTitleEs: nextSnapshot.seoTitleEs,
        seoDescriptionEn: nextSnapshot.seoDescriptionEn,
        seoDescriptionEs: nextSnapshot.seoDescriptionEs,
        updatedAt: new Date(),
      }).where(and(
        eq(sitePagesTable.id, livePage.id),
        eq(sitePagesTable.updatedAt, livePage.updatedAt),
      )).returning({ id: sitePagesTable.id });
      if (!updatedPage) throw new Error("La página cambió durante la publicación; no se sobrescribió.");
      const [updated] = await tx.update(seoContentDraftVersionsTable)
        .set({ status: "published", publishedAt: new Date() })
        .where(and(
          eq(seoContentDraftVersionsTable.id, draft.id),
          eq(seoContentDraftVersionsTable.status, "approved"),
        ))
        .returning();
      if (!updated) throw new Error("El estado de aprobación cambió; no se publicó.");
      return updated;
    });
    res.json(published);
  } catch (error: any) {
    const message = error?.message || "No se pudo publicar el borrador.";
    res.status(message === "Borrador no encontrado." ? 404 : 409).json({ error: message });
  }
});

router.post("/seo/content-drafts/:id/rollback", adminAuth, async (req, res): Promise<void> => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) {
    res.status(400).json({ error: "ID de borrador no válido." });
    return;
  }
  try {
    const rolledBack = await db.transaction(async (tx) => {
      const [draft] = await tx.select().from(seoContentDraftVersionsTable)
        .where(eq(seoContentDraftVersionsTable.id, id));
      if (!draft) throw new Error("Borrador no encontrado.");
      if (draft.status !== "published") throw new Error("Solo se puede revertir una versión publicada.");
      const [livePage] = await tx.select().from(sitePagesTable)
        .where(eq(sitePagesTable.slug, draft.pageSlug)).limit(1);
      if (!livePage) throw new Error("La página pública ya no existe.");
      const currentSnapshot = snapshotFromSitePage(livePage);
      if (seoSnapshotHash(currentSnapshot) !== draft.contentHash) {
        throw new Error("La página cambió después de esta publicación; no se aplicó la reversión.");
      }
      const baseSnapshot = SeoContentSnapshotSchema.parse(draft.baseSnapshot);
      const [updatedPage] = await tx.update(sitePagesTable).set({
        content: baseSnapshot.content,
        seoTitleEn: baseSnapshot.seoTitleEn,
        seoTitleEs: baseSnapshot.seoTitleEs,
        seoDescriptionEn: baseSnapshot.seoDescriptionEn,
        seoDescriptionEs: baseSnapshot.seoDescriptionEs,
        updatedAt: new Date(),
      }).where(and(
        eq(sitePagesTable.id, livePage.id),
        eq(sitePagesTable.updatedAt, livePage.updatedAt),
      )).returning({ id: sitePagesTable.id });
      if (!updatedPage) throw new Error("La página cambió durante la reversión; no se sobrescribió.");
      const [updated] = await tx.update(seoContentDraftVersionsTable)
        .set({ status: "rolled_back", rolledBackAt: new Date() })
        .where(and(
          eq(seoContentDraftVersionsTable.id, draft.id),
          eq(seoContentDraftVersionsTable.status, "published"),
        ))
        .returning();
      if (!updated) throw new Error("El estado de publicación cambió; no se revirtió.");
      return updated;
    });
    res.json(rolledBack);
  } catch (error: any) {
    const message = error?.message || "No se pudo revertir el contenido.";
    res.status(message === "Borrador no encontrado." ? 404 : 409).json({ error: message });
  }
});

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
        robotsDirective: SERVICE_CITY_PAGE_BY_SLUG.get(entry.slug.replace(/^services\//, ""))?.active === false
          ? "noindex, nofollow"
          : row.robotsDirective || entry.robotsDirective || "index, follow",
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
    robotsDirective: SERVICE_CITY_PAGE_BY_SLUG.get(slug.replace(/^services\//, ""))?.active === false
      ? "noindex, nofollow"
      : (bySlug.get(slug)?.robotsDirective || entry.robotsDirective || "index, follow"),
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
  const [alts, catalog, projects] = await Promise.all([
    db.select({ imageUrl: seoImageAltsTable.imageUrl, altText: seoImageAltsTable.altText }).from(seoImageAltsTable),
    showroomCatalog(),
    db.select({
      descriptionEn: portfolioTable.descriptionEn, description: portfolioTable.description,
      titleEn: portfolioTable.titleEn, title: portfolioTable.title,
      galleryImages: portfolioTable.galleryImages, afterImages: portfolioTable.afterImages, beforeImages: portfolioTable.beforeImages,
    }).from(portfolioTable),
  ]);
  const byImage = new Map(alts.map((entry) => [entry.imageUrl, entry.altText]));
  // Current English product copy takes precedence over separately generated SEO alts.
  for (const product of catalog) {
    const alt = product.descriptionEn?.trim() || product.description?.trim() || product.name;
    for (const image of product.imageUrls) if (image) byImage.set(image, alt);
  }
  for (const project of projects) {
    const alt = project.descriptionEn?.trim() || project.description?.trim() || project.titleEn?.trim() || project.title;
    for (const image of [...project.galleryImages, ...project.afterImages, ...project.beforeImages]) {
      if (image) byImage.set(image, alt);
    }
  }
  res.json([...byImage].map(([imageUrl, altText]) => ({ imageUrl, altText })));
});

router.get("/seo/settings", adminAuth, async (_req, res): Promise<void> => {
  let [settings] = await db.select().from(seoSettingsTable);
  if (settings && settings.serviceArea?.trim() === SERVICE_AREA_SUMMARY_EN) {
    const [corrected] = await db.update(seoSettingsTable)
      .set({ serviceArea: DEFAULT_SEO_SERVICE_AREA })
      .where(eq(seoSettingsTable.id, settings.id))
      .returning();
    settings = corrected ?? settings;
  }
  res.json(settings ? {
    ...settings,
    serviceArea: !settings.serviceArea || settings.serviceArea.trim() === SERVICE_AREA_SUMMARY_EN
      ? DEFAULT_SEO_SERVICE_AREA
      : settings.serviceArea,
    bingVerifiedViaGsc: settings.bingVerifiedViaGsc
      ?? (!settings.bingWebmasterCode && Boolean(settings.googleSearchConsoleCode)),
  } : {
     id: null, siteName: "Iron Transformation", siteDescription: null,
      siteUrl: null, defaultOgImage: null, faviconUrl: "/favicon.svg", showShopOnHome: true, shopEnabled: true,
     googleSearchConsoleCode: null,
     bingWebmasterCode: null, bingVerifiedViaGsc: false, googleAnalyticsId: null,
    googleAdsConversionId: null, googleAdsPhoneConversionLabel: null, googleAdsLeadConversionLabel: null,
    primaryKeywords: null,
      serviceArea: DEFAULT_SEO_SERVICE_AREA, businessPhone: "+1 813 797 2316", businessAddress: "Clearwater, FL",
     businessHours: "Lun–Vie 8AM–5PM · Sáb 9AM–2PM",
    targetAudience: null, licenseNumber: null, googleReviewsUrl: null,
    googleReviewsRating: null, googleReviewsCount: null, gatePriceRangeEn: null,
    gatePriceRangeEs: null, doorPriceRangeEn: null, doorPriceRangeEs: null,
    hiringBannerEnabled: false, seasonalPromoEnabled: false,
    seasonalPromoLabelEn: null, seasonalPromoLabelEs: null,
    seasonalPromoTextEn: null, seasonalPromoTextEs: null,
    seasonalPromoCtaEn: null, seasonalPromoCtaEs: null, updatedAt: null,
  });
});

router.patch("/seo/settings", adminAuth, async (req, res): Promise<void> => {
  const [existing] = await db.select().from(seoSettingsTable);
  const editableFields = [
    "siteName", "siteDescription", "siteUrl", "defaultOgImage", "faviconUrl",
      "showShopOnHome", "shopEnabled", "googleSearchConsoleCode", "bingWebmasterCode", "bingVerifiedViaGsc",
     "googleAnalyticsId", "googleAdsConversionId", "googleAdsPhoneConversionLabel",
     "googleAdsLeadConversionLabel", "primaryKeywords", "serviceArea", "businessPhone",
    "businessAddress", "businessHours", "targetAudience", "licenseNumber",
    "googleReviewsUrl", "googleReviewsRating", "googleReviewsCount",
    "gatePriceRangeEn", "gatePriceRangeEs", "doorPriceRangeEn", "doorPriceRangeEs",
    "hiringBannerEnabled", "seasonalPromoEnabled", "seasonalPromoLabelEn",
    "seasonalPromoLabelEs", "seasonalPromoTextEn", "seasonalPromoTextEs",
    "seasonalPromoCtaEn", "seasonalPromoCtaEs",
  ] as const;
  const values = Object.fromEntries(
    editableFields
      .filter((field) => Object.prototype.hasOwnProperty.call(req.body ?? {}, field))
       .map((field) => [field, req.body[field] ?? (
         field === "showShopOnHome" || field === "shopEnabled"
           ? true
           : field === "hiringBannerEnabled" || field === "seasonalPromoEnabled"
             ? false
             : null
       )]),
  );
  if (Object.prototype.hasOwnProperty.call(req.body ?? {}, "serviceArea")) {
    if (typeof req.body.serviceArea !== "string" || !req.body.serviceArea.trim()) {
      res.status(400).json({ error: "Service area must contain the cities served." });
      return;
    }
    values.serviceArea = req.body.serviceArea.trim().slice(0, 500);
  }
  if (Object.prototype.hasOwnProperty.call(req.body ?? {}, "bingVerifiedViaGsc")) {
    if (typeof req.body.bingVerifiedViaGsc !== "boolean") {
      res.status(400).json({ error: "Bing import verification must be true or false." });
      return;
    }
    values.bingVerifiedViaGsc = req.body.bingVerifiedViaGsc;
  }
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
Service area: ${SERVICE_AREA_SUMMARY_EN}
Industry: Custom iron fabrication — railings, gates, iron doors, ornamental metalwork
Primary keywords: ${settings?.primaryKeywords ?? DEFAULT_PRIMARY_KEYWORDS}
Target audience: homeowners and commercial property owners in our approved Florida service area seeking custom iron fabrication and installation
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
  const parsedBatch = z.object({
    start: z.number().int().min(0).default(0),
    limit: z.number().int().min(1).max(12).default(12),
  }).safeParse(req.body ?? {});
  if (!parsedBatch.success) {
    res.status(400).json({ error: "Invalid image batch." });
    return;
  }

  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");

  try {
    const products = await db.select().from(productsTable);
    const portfolio = await db.select().from(portfolioTable);

    const imageCandidates: { url: string; context: string; name: string }[] = [];
    for (const p of products) {
      const urls = (p.imageUrls as string[]) ?? [];
      for (const url of urls) imageCandidates.push({ url, context: "product", name: p.name });
    }
    for (const p of portfolio) {
      const galleryImages = (p.galleryImages as string[]) ?? [];
      for (const url of galleryImages) imageCandidates.push({ url, context: "portfolio", name: p.title });
      if (!galleryImages.length) {
        const legacyImages = ((p.afterImages as string[]) ?? []).length
          ? (p.afterImages as string[]) ?? []
          : (p.beforeImages as string[]) ?? [];
        for (const url of legacyImages) imageCandidates.push({ url, context: "portfolio", name: p.title });
      }
    }

    const images = dedupeSeoImageCandidates(imageCandidates);
    const { start, limit } = parsedBatch.data;
    const batch = images.slice(start, start + limit);
    const send = (data: Record<string, unknown>) => {
      if (!res.writableEnded && !res.destroyed) {
        res.write(`data: ${JSON.stringify(data)}\n\n`);
      }
    };
    let updated = 0;
    let failed = 0;

    for (let index = 0; index < batch.length; index++) {
      if (res.writableEnded || res.destroyed) break;
      const img = batch[index];
      const [existing] = await db
        .select()
        .from(seoImageAltsTable)
        .where(eq(seoImageAltsTable.imageUrl, img.url))
        .limit(1);

      if (existing && !isPlaceholderSeoAlt(existing.altText, img.url)) {
        send({
          progress: start + index + 1,
          total: images.length,
          url: img.url,
          altText: existing.altText,
          skipped: true,
        });
        continue;
      }

      const filename = seoImageFilename(img.url) || img.name;
      let generatedAlt = "";
      let generationError: unknown;

      for (let attempt = 0; attempt < 2 && !generatedAlt; attempt++) {
        try {
          const response = await callCompletion(
            [{
              role: "user",
              content: `Describe this ${img.context} image for an accessible English image alt text in 8-18 words, max 125 characters. Subject: "${img.name}". Filename clue: "${filename}". Describe visible ironwork, not an unverified location. Return only the alt text.`,
            }],
            { max_tokens: 100 },
          );
          generatedAlt = response.trim().replace(/^["'“”]+|["'“”]+$/g, "").slice(0, 125);
          if (!generatedAlt) throw new Error("The AI returned an empty alt text.");
        } catch (error) {
          generationError = error;
          if (attempt === 0) await new Promise((resolve) => setTimeout(resolve, 900));
        }
      }

      if (!generatedAlt) {
        failed++;
        send({
          progress: start + index + 1,
          total: images.length,
          url: img.url,
          failed: true,
          error: generationError instanceof Error ? generationError.message : "AI generation failed.",
        });
        continue;
      }

      const [saved] = await db
        .insert(seoImageAltsTable)
        .values({ imageUrl: img.url, altText: generatedAlt, context: img.context })
        .onConflictDoUpdate({
          target: seoImageAltsTable.imageUrl,
          set: { altText: generatedAlt, context: img.context },
        })
        .returning();
      updated++;
      send({
        progress: start + index + 1,
        total: images.length,
        url: img.url,
        altText: saved.altText,
        generated: true,
      });

      if (index < batch.length - 1) {
        await new Promise((resolve) => setTimeout(resolve, 300));
      }
    }

    send({ done: true, total: images.length, batchSize: batch.length, updated, failed });
    res.end();
  } catch (err: any) {
    if (!res.headersSent) res.status(500);
    res.write(`data: ${JSON.stringify({ fatal: true, error: err.message ?? "AI alt generation failed." })}\n\n`);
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

type KeywordLanguage = "en" | "es";
type KeywordIntent = "commercial" | "local" | "informational" | "brand";
type KeywordPriority = "high" | "medium";
type KeywordRole = "primary" | "supporting";

const KEYWORD_LANGUAGES = ["en", "es"] as const;
const KEYWORD_INTENTS = ["commercial", "local", "informational", "brand"] as const;
const KEYWORD_PRIORITIES = ["high", "medium"] as const;
const KEYWORD_ROLES = ["primary", "supporting"] as const;

function normalizeKeyword(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/\s+/g, " ");
}

function keywordPageType(pageSlug: string): "service" | "city" | "other" {
  if (pageSlug.startsWith("services/")) return "city";
  if (["gates", "fencing", "railings", "stairs", "iron-doors"].includes(pageSlug)) return "service";
  return "other";
}

function keywordTargetKey(pageSlug: string, language: string, keyword: string): string {
  return `${pageSlug}|${language}|${normalizeKeyword(keyword)}`;
}

function targetFromStatic(target: (typeof KEYWORD_TARGETS)[number]): SeoKeywordTarget {
  return {
    id: 0,
    keyword: target.keyword,
    language: target.language,
    intent: target.intent,
    serviceSlug: target.serviceSlug ?? null,
    city: target.city ?? null,
    pageSlug: target.pageSlug,
    priority: target.priority,
    role: target.priority === "high" ? "primary" : "supporting",
    source: "strategy",
    sourceRecommendationId: null,
    isActive: true,
    createdAt: new Date(0),
    updatedAt: new Date(0),
  };
}

async function syncDefaultKeywordTargets(): Promise<SeoKeywordTarget[]> {
  const existing = await db.select().from(seoKeywordTargetsTable);
  const known = new Set(existing.map((target) => keywordTargetKey(target.pageSlug, target.language, target.keyword)));
  for (const target of KEYWORD_TARGETS) {
    const key = keywordTargetKey(target.pageSlug, target.language, target.keyword);
    if (known.has(key)) continue;
    await db.insert(seoKeywordTargetsTable).values({
      keyword: target.keyword,
      language: target.language,
      intent: target.intent,
      serviceSlug: target.serviceSlug ?? null,
      city: target.city ?? null,
      pageSlug: target.pageSlug,
      priority: target.priority,
      role: target.priority === "high" ? "primary" : "supporting",
      source: "strategy",
      isActive: true,
    });
    known.add(key);
  }
  return db.select().from(seoKeywordTargetsTable);
}

async function effectiveKeywordTargets(pageSlug: string): Promise<SeoKeywordTarget[]> {
  const saved = await db.select().from(seoKeywordTargetsTable).where(eq(seoKeywordTargetsTable.pageSlug, pageSlug));
  if (saved.length > 0) return saved.filter((target) => target.isActive);
  return KEYWORD_TARGETS.filter((target) => target.pageSlug === pageSlug).map(targetFromStatic);
}

function keywordTargetResponse(target: SeoKeywordTarget, catalog: Awaited<ReturnType<typeof buildSeoCatalog>>) {
  const entry = catalog.entries.find((item) => item.slug === target.pageSlug);
  return {
    ...target,
    pageType: keywordPageType(target.pageSlug),
    path: entry?.path ?? `/${target.pageSlug}`,
    pageTitle: entry?.pageTitle ?? target.pageSlug,
    normalizedKeyword: normalizeKeyword(target.keyword),
  };
}

function buildKeywordConflictMap(targets: SeoKeywordTarget[]) {
  const grouped = new Map<string, SeoKeywordTarget[]>();
  for (const target of targets) {
    const key = normalizeKeyword(target.keyword);
    const list = grouped.get(key) ?? [];
    list.push(target);
    grouped.set(key, list);
  }
  return [...grouped.entries()]
    .map(([keyword, rows]) => {
      const pageSlugs = [...new Set(rows.map((row) => row.pageSlug))];
      if (pageSlugs.length < 2) return null;
      const languages = [...new Set(rows.map((row) => row.language))];
      const intents = [...new Set(rows.map((row) => row.intent))];
      return {
        keyword,
        pageSlugs,
        languages,
        intents,
        severity: intents.length > 1 ? "high" : "medium",
        message: intents.length > 1
          ? "La misma búsqueda está asignada a páginas con intenciones distintas."
          : "La misma búsqueda está asignada a más de una página canónica.",
      };
    })
    .filter((conflict): conflict is NonNullable<typeof conflict> => Boolean(conflict));
}

async function buildKeywordAnalysis() {
  const [allTargets, catalog] = await Promise.all([
    syncDefaultKeywordTargets(),
    buildSeoCatalog(),
  ]);
  const activeTargets = allTargets.filter((target) => target.isActive);
  const conflicts = buildKeywordConflictMap(activeTargets);
  const conflictKeywords = new Set(conflicts.map((conflict) => conflict.keyword));
  const pageSlugs = [...new Set([
    ...KEYWORD_TARGETS.map((target) => target.pageSlug),
    ...allTargets.map((target) => target.pageSlug),
  ])];
  const pages = pageSlugs.map((pageSlug) => {
    const entry = catalog.entries.find((item) => item.slug === pageSlug);
    const saved = catalog.bySlug.get(pageSlug);
    const pageTargets = activeTargets.filter((target) => target.pageSlug === pageSlug);
    const configured = new Set(keywordList(saved?.keywords).map((keyword) => normalizeKeyword(keyword)));
    const plannedKeywords = pageTargets.map((target) => target.keyword);
    const languages = KEYWORD_LANGUAGES.map((language) => {
      const languageTargets = pageTargets.filter((target) => target.language === language);
      return {
        language,
        count: languageTargets.length,
        primaryCount: languageTargets.filter((target) => target.role === "primary").length,
        keywords: languageTargets.map((target) => target.keyword),
        needsCoverage: languageTargets.length < (keywordPageType(pageSlug) === "other" ? 1 : 3),
      };
    });
    return {
      pageSlug,
      path: entry?.path ?? `/${pageSlug}`,
      pageTitle: entry?.pageTitle ?? pageSlug,
      pageType: keywordPageType(pageSlug),
      serviceSlug: pageTargets.find((target) => target.serviceSlug)?.serviceSlug ?? null,
      city: pageTargets.find((target) => target.city)?.city ?? null,
      plannedKeywords,
      missingKeywords: plannedKeywords.filter((keyword) => !configured.has(normalizeKeyword(keyword))),
      configuredKeywords: [...configured],
      isConfigured: Boolean(saved),
      languages,
      conflictCount: pageTargets.filter((target) => conflictKeywords.has(normalizeKeyword(target.keyword))).length,
    };
  });
  return {
    rankingSource: "not-connected",
    targetCount: activeTargets.length,
    targets: activeTargets.map((target) => keywordTargetResponse(target, catalog)),
    pages,
    conflicts,
  };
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
  const area = SERVICE_AREA_SUMMARY_EN;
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
      areaServed: SERVICE_AREA_SUMMARY_EN,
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
  const analysis = await buildKeywordAnalysis();
  const proposals = await db.select()
    .from(seoRecommendationsTable)
    .where(eq(seoRecommendationsTable.kind, "keyword_suggestion"))
    .orderBy(desc(seoRecommendationsTable.createdAt))
    .limit(100);
  res.json({ ...analysis, proposals });
});

router.post("/seo/keyword-targets", adminAuth, async (req, res): Promise<void> => {
  const parsed = z.object({
    keyword: z.string().trim().min(2).max(100),
    language: z.enum(KEYWORD_LANGUAGES),
    intent: z.enum(KEYWORD_INTENTS),
    priority: z.enum(KEYWORD_PRIORITIES),
    role: z.enum(KEYWORD_ROLES),
    pageSlug: z.string().trim().min(1).max(180),
    serviceSlug: z.string().trim().max(80).nullable().optional(),
    city: z.string().trim().max(120).nullable().optional(),
  }).safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "La keyword no es válida.", details: parsed.error.flatten() });
    return;
  }
  const catalog = await buildSeoCatalog();
  const entry = catalog.entries.find((item) => item.slug === parsed.data.pageSlug);
  if (!entry) {
    res.status(400).json({ error: "La página objetivo no existe en el catálogo SEO." });
    return;
  }
  const existing = await db.select().from(seoKeywordTargetsTable)
    .where(and(
      eq(seoKeywordTargetsTable.pageSlug, parsed.data.pageSlug),
      eq(seoKeywordTargetsTable.language, parsed.data.language),
    ));
  const duplicate = existing.find((target) => normalizeKeyword(target.keyword) === normalizeKeyword(parsed.data.keyword));
  if (duplicate) {
    res.status(409).json({ error: duplicate.isActive ? "Esa keyword ya está asignada a esta página e idioma." : "Esa keyword está desactivada; edítala para volver a activarla." });
    return;
  }
  const [created] = await db.insert(seoKeywordTargetsTable).values({
    ...parsed.data,
    serviceSlug: parsed.data.serviceSlug ?? (keywordPageType(parsed.data.pageSlug) === "service" ? parsed.data.pageSlug : null),
    city: parsed.data.city ?? (keywordPageType(parsed.data.pageSlug) === "city" ? parsed.data.pageSlug.replace(/^services\//, "") : null),
    source: "manual",
  }).returning();
  res.status(201).json(keywordTargetResponse(created, catalog));
});

router.patch("/seo/keyword-targets/:id", adminAuth, async (req, res): Promise<void> => {
  const id = Number(req.params.id);
  const parsed = z.object({
    keyword: z.string().trim().min(2).max(100).optional(),
    language: z.enum(KEYWORD_LANGUAGES).optional(),
    intent: z.enum(KEYWORD_INTENTS).optional(),
    priority: z.enum(KEYWORD_PRIORITIES).optional(),
    role: z.enum(KEYWORD_ROLES).optional(),
    pageSlug: z.string().trim().min(1).max(180).optional(),
    serviceSlug: z.string().trim().max(80).nullable().optional(),
    city: z.string().trim().max(120).nullable().optional(),
    isActive: z.boolean().optional(),
  }).safeParse(req.body);
  if (!Number.isInteger(id) || !parsed.success) {
    res.status(400).json({ error: "La actualización de keyword no es válida.", details: parsed.success ? undefined : parsed.error.flatten() });
    return;
  }
  const [current] = await db.select().from(seoKeywordTargetsTable).where(eq(seoKeywordTargetsTable.id, id));
  if (!current) {
    res.status(404).json({ error: "Keyword no encontrada." });
    return;
  }
  const next = { ...current, ...parsed.data };
  const catalog = await buildSeoCatalog();
  if (!catalog.entries.some((entry) => entry.slug === next.pageSlug)) {
    res.status(400).json({ error: "La página objetivo no existe en el catálogo SEO." });
    return;
  }
  const siblingTargets = await db.select().from(seoKeywordTargetsTable)
    .where(and(
      eq(seoKeywordTargetsTable.pageSlug, next.pageSlug),
      eq(seoKeywordTargetsTable.language, next.language),
    ));
  const duplicate = siblingTargets.find((target) =>
    target.id !== id
    && target.isActive
    && next.isActive
    && normalizeKeyword(target.keyword) === normalizeKeyword(next.keyword),
  );
  if (duplicate) {
    res.status(409).json({ error: "Esa keyword ya está asignada a otra fila de esta página e idioma." });
    return;
  }
  const [updated] = await db.update(seoKeywordTargetsTable)
    .set({
      keyword: next.keyword,
      language: next.language,
      intent: next.intent,
      priority: next.priority,
      role: next.role,
      pageSlug: next.pageSlug,
      serviceSlug: next.serviceSlug ?? (keywordPageType(next.pageSlug) === "service" ? next.pageSlug : null),
      city: next.city ?? (keywordPageType(next.pageSlug) === "city" ? next.pageSlug.replace(/^services\//, "") : null),
      isActive: next.isActive,
    })
    .where(eq(seoKeywordTargetsTable.id, id))
    .returning();
  res.json(keywordTargetResponse(updated, catalog));
});

router.delete("/seo/keyword-targets/:id", adminAuth, async (req, res): Promise<void> => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) {
    res.status(400).json({ error: "ID de keyword no válido." });
    return;
  }
  const [updated] = await db.update(seoKeywordTargetsTable)
    .set({ isActive: false })
    .where(eq(seoKeywordTargetsTable.id, id))
    .returning();
  if (!updated) {
    res.status(404).json({ error: "Keyword no encontrada." });
    return;
  }
  res.json({ ...updated, isActive: false });
});

function parseKeywordSuggestionPayload(value: string): unknown {
  const candidates = [
    value.trim(),
    value.match(/```(?:json)?\s*([\s\S]*?)```/i)?.[1]?.trim() ?? "",
    value.match(/\{[\s\S]*\}/)?.[0] ?? "",
    value.match(/\[[\s\S]*\]/)?.[0] ?? "",
  ].filter(Boolean);
  for (const candidate of candidates) {
    try {
      return JSON.parse(candidate);
    } catch {
      // Try the next bounded JSON candidate.
    }
  }
  return null;
}

router.post("/seo/keyword-targets/suggestions", adminAuth, async (req, res): Promise<void> => {
  const parsed = z.object({
    pageSlug: z.string().trim().min(1).max(180),
    language: z.enum(KEYWORD_LANGUAGES),
    count: z.number().int().min(3).max(12).optional(),
  }).safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "La solicitud de sugerencias no es válida.", details: parsed.error.flatten() });
    return;
  }
  const [catalog, allTargets, [settings]] = await Promise.all([
    buildSeoCatalog(),
    syncDefaultKeywordTargets(),
    db.select().from(seoSettingsTable),
  ]);
  const entry = catalog.entries.find((item) => item.slug === parsed.data.pageSlug);
  if (!entry) {
    res.status(400).json({ error: "La página objetivo no existe en el catálogo SEO." });
    return;
  }
  const activeTargets = allTargets.filter((target) => target.isActive);
  const current = activeTargets
    .filter((target) => target.pageSlug === parsed.data.pageSlug && target.language === parsed.data.language)
    .map((target) => target.keyword);
  const siblingContext = activeTargets
    .filter((target) => target.language === parsed.data.language && target.pageSlug !== parsed.data.pageSlug)
    .slice(0, 80)
    .map((target) => `${target.pageSlug}: ${target.keyword}`);
  const prompt = [
    "Generate editorial keyword suggestions for a custom ironwork website.",
    "Return JSON only in this shape: {\"suggestions\":[{\"keyword\":\"...\",\"intent\":\"commercial|local|informational|brand\",\"priority\":\"high|medium\",\"role\":\"primary|supporting\",\"rationale\":\"...\"}]}",
    `Suggest ${parsed.data.count ?? 8} distinct queries in ${parsed.data.language === "es" ? "Spanish" : "English"}.`,
    "Use only the page context below. Do not claim rankings, search volume, traffic, certifications, awards, or services not stated.",
    `Page: ${entry.pageTitle}; path: ${entry.path}; H1: ${entry.h1 ?? ""}; description: ${entry.defaultMetaDescription ?? ""}.`,
    `Business: ${settings?.siteName ?? DEFAULT_BUSINESS_PROFILE.siteName}; service area: ${SERVICE_AREA_SUMMARY_EN}.`,
    `Already assigned on this page: ${current.join(", ") || "none"}.`,
    `Avoid duplicating these queries from other canonical pages: ${siblingContext.join(" | ") || "none"}.`,
  ].join("\n");
  let raw: string | null = null;
  try {
    raw = await callCompletion([{ role: "user", content: prompt }], { max_tokens: 1200 });
  } catch (error: any) {
    res.status(502).json({ error: error?.message || "No se pudieron generar sugerencias con IA." });
    return;
  }
  const rawPayload = parseKeywordSuggestionPayload(raw ?? "");
  const suggestionsValue = Array.isArray(rawPayload)
    ? rawPayload
    : (rawPayload && typeof rawPayload === "object" && "suggestions" in rawPayload)
      ? (rawPayload as { suggestions?: unknown }).suggestions
      : null;
  const suggestionSchema = z.object({
    keyword: z.string().trim().min(2).max(100),
    intent: z.enum(KEYWORD_INTENTS).default("commercial"),
    priority: z.enum(KEYWORD_PRIORITIES).default("medium"),
    role: z.enum(KEYWORD_ROLES).default("supporting"),
    rationale: z.string().trim().min(1).max(500).default("Sugerencia editorial basada en el contexto de la página."),
  });
  const suggestions = z.array(suggestionSchema).max(12).safeParse(suggestionsValue);
  if (!suggestions.success) {
    res.status(502).json({ error: "La IA devolvió un formato de sugerencias no válido." });
    return;
  }
  const existingKeys = new Set(activeTargets.map((target) => keywordTargetKey(target.pageSlug, target.language, target.keyword)));
  const created = [];
  for (const suggestion of suggestions.data) {
    const key = keywordTargetKey(parsed.data.pageSlug, parsed.data.language, suggestion.keyword);
    const conflictTargets = activeTargets.filter((target) =>
      normalizeKeyword(target.keyword) === normalizeKeyword(suggestion.keyword),
    );
    const duplicate = existingKeys.has(key);
    const conflict = conflictTargets.some((target) => target.pageSlug !== parsed.data.pageSlug);
    const flags = [
      duplicate ? "Ya existe en esta página e idioma." : "",
      conflict ? `También está asignada a: ${[...new Set(conflictTargets.map((target) => target.pageSlug))].join(", ")}.` : "",
    ].filter(Boolean);
    const [recommendation] = await db.insert(seoRecommendationsTable).values({
      status: "pending",
      riskLevel: duplicate || conflict ? "medium" : "low",
      kind: "keyword_suggestion",
      pageSlug: parsed.data.pageSlug,
      field: "keywords",
      title: `Keyword sugerida para ${entry.pageTitle}`,
      rationale: `${suggestion.rationale}${flags.length ? ` ${flags.join(" ")}` : ""}`,
      currentValue: current.join(", ") || null,
      proposedValue: suggestion.keyword,
      evidence: {
        language: parsed.data.language,
        pageType: keywordPageType(parsed.data.pageSlug),
        intent: suggestion.intent,
        priority: suggestion.priority,
        role: suggestion.role,
        duplicate,
        conflict,
        conflictPageSlugs: [...new Set(conflictTargets.map((target) => target.pageSlug))],
        source: "ai-page-context",
        note: "Sugerencia editorial; no contiene datos de rankings ni volumen.",
      },
    }).returning();
    if (recommendation) created.push(recommendation);
  }
  res.status(201).json({ suggestions: created });
});

async function saveKeywordRecommendation(id: number) {
  const [recommendation] = await db.select().from(seoRecommendationsTable)
    .where(eq(seoRecommendationsTable.id, id));
  if (!recommendation || recommendation.kind !== "keyword_suggestion") {
    throw new Error("La propuesta de keyword no existe.");
  }
  if (recommendation.status !== "approved") {
    throw new Error("La propuesta requiere aprobación explícita antes de guardarse.");
  }
  const evidence = recommendation.evidence ?? {};
  const language = KEYWORD_LANGUAGES.includes(evidence.language as KeywordLanguage)
    ? evidence.language as KeywordLanguage
    : null;
  const keyword = cleanText(recommendation.proposedValue);
  if (!language || !recommendation.pageSlug || !keyword) {
    throw new Error("La propuesta no contiene página, idioma o keyword verificables.");
  }
  const [duplicate] = (await db.select().from(seoKeywordTargetsTable)
    .where(and(
      eq(seoKeywordTargetsTable.pageSlug, recommendation.pageSlug),
      eq(seoKeywordTargetsTable.language, language),
    ))).filter((target) => target.isActive && normalizeKeyword(target.keyword) === normalizeKeyword(keyword));
  if (duplicate) {
    throw new Error("La keyword ya está guardada en esta página e idioma.");
  }
  const catalog = await buildSeoCatalog();
  const entry = catalog.entries.find((item) => item.slug === recommendation.pageSlug);
  if (!entry) throw new Error("La página SEO ya no existe.");
  return db.transaction(async (tx) => {
    const [target] = await tx.insert(seoKeywordTargetsTable).values({
      keyword,
      language,
      intent: KEYWORD_INTENTS.includes(evidence.intent as KeywordIntent) ? evidence.intent as KeywordIntent : "commercial",
      priority: KEYWORD_PRIORITIES.includes(evidence.priority as KeywordPriority) ? evidence.priority as KeywordPriority : "medium",
      role: KEYWORD_ROLES.includes(evidence.role as KeywordRole) ? evidence.role as KeywordRole : "supporting",
      pageSlug: recommendation.pageSlug!,
      serviceSlug: typeof evidence.serviceSlug === "string" ? evidence.serviceSlug : null,
      city: typeof evidence.city === "string" ? evidence.city : null,
      source: "ai",
      sourceRecommendationId: id,
      isActive: true,
    }).returning();
    await tx.insert(seoChangeLogTable).values({
      recommendationId: id,
      pageSlug: recommendation.pageSlug!,
      field: "keywordTarget",
      oldValue: null,
      newValue: keyword,
      action: "keyword_target_saved",
    });
    const [updatedRecommendation] = await tx.update(seoRecommendationsTable)
      .set({ status: "applied", reviewedAt: new Date(), appliedAt: new Date() })
      .where(eq(seoRecommendationsTable.id, id))
      .returning();
    return { target, recommendation: updatedRecommendation, entry };
  });
}

router.post("/seo/keyword-targets/proposals/:id/save", adminAuth, async (req, res): Promise<void> => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) {
    res.status(400).json({ error: "ID de propuesta no válido." });
    return;
  }
  try {
    res.json(await saveKeywordRecommendation(id));
  } catch (error: any) {
    res.status(400).json({ error: error?.message || "No se pudo guardar la propuesta." });
  }
});

router.post("/seo/keyword-strategy/apply", adminAuth, async (_req, res): Promise<void> => {
  const catalog = await buildSeoCatalog();
  const [settings, allTargets] = await Promise.all([
    db.select().from(seoSettingsTable).then(([row]) => row),
    syncDefaultKeywordTargets(),
  ]);
  const activeTargets = allTargets.filter((target) => target.isActive);
  const pageSlugs = [...new Set(activeTargets.map((target) => target.pageSlug))];
  let pagesUpdated = 0;
  let keywordsAdded = 0;
  let settingsUpdated = false;

  await db.transaction(async (tx) => {
    for (const pageSlug of pageSlugs) {
      const entry = catalog.entries.find((item) => item.slug === pageSlug);
      if (!entry) continue;

      const existing = catalog.bySlug.get(pageSlug);
      const existingKeywords = (existing?.keywords ?? "")
        .split(",")
        .map((value) => value.trim())
        .filter(Boolean);
      const seen = new Set(existingKeywords.map((value) => value.toLowerCase()));
      const additions = activeTargets
        .filter((target) => target.pageSlug === pageSlug)
        .map((target) => target.keyword)
        .filter((keyword) => !seen.has(keyword.toLowerCase()));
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
    const primaryAdditions = activeTargets
      .filter((target) => target.role === "primary" || target.priority === "high")
      .map((target) => target.keyword)
      .filter((value) => value && !seenPrimary.has(value.toLowerCase()));
    const mergedPrimary = [...currentPrimary, ...primaryAdditions].join(", ");
    if (settings && mergedPrimary !== (settings.primaryKeywords ?? "").trim()) {
      await tx.update(seoSettingsTable)
        .set({ primaryKeywords: mergedPrimary })
        .where(eq(seoSettingsTable.id, settings.id));
      settingsUpdated = true;
    } else if (!settings) {
      await tx.insert(seoSettingsTable).values({
        primaryKeywords: activeTargets
          .filter((target) => target.role === "primary" || target.priority === "high")
          .map((target) => target.keyword)
          .join(", ") || DEFAULT_PRIMARY_KEYWORDS,
      });
      settingsUpdated = true;
    }
  });

  res.json({
    pagesUpdated,
    keywordsAdded,
    settingsUpdated,
    targetCount: activeTargets.length,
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
  if (recommendation.status !== "approved") {
    throw new Error("La recomendación requiere aprobación explícita antes de aplicarse.");
  }
  if (recommendation.kind === "keyword_suggestion") {
    return (await saveKeywordRecommendation(id)).recommendation;
  }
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
  if (recommendation.kind === "keyword_suggestion") {
    const proposed = normalizeKeyword(cleanText(recommendation.proposedValue));
    const actual = keywordList(publicMetadata.keywords);
    const verified = Boolean(proposed && actual.some((keyword) => normalizeKeyword(keyword) === proposed));
    return {
      verified,
      pageSlug: recommendation.pageSlug,
      field: recommendation.field,
      expected: recommendation.proposedValue?.trim() || null,
      actual: publicMetadata.keywords || null,
      reason: verified
        ? "La keyword propuesta está presente en la metadata pública."
        : "La keyword propuesta todavía no aparece en la metadata pública.",
    };
  }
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
  const actionable = recommendations.filter((recommendation) => recommendation.status === "approved");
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
    if (recommendation.status !== "approved") {
      res.status(409).json({ error: "La recomendación requiere aprobación explícita antes de aplicarse." });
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

publicSeoRouter.get("/favicon.ico", async (_req, res): Promise<void> => {
  const [settings] = await db.select({ faviconUrl: seoSettingsTable.faviconUrl })
    .from(seoSettingsTable)
    .limit(1);
  const configuredUrl = settings?.faviconUrl?.trim() ?? "";
  const safeTarget = configuredUrl.startsWith("/") && !configuredUrl.startsWith("//")
    ? configuredUrl
    : configuredUrl.startsWith("https://")
      ? configuredUrl
      : "/favicon.svg";

  res.setHeader("Cache-Control", "public, max-age=300");
  res.redirect(302, safeTarget);
});

export default router;
