import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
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

const router: IRouter = Router();

const DEFAULT_BUSINESS_PROFILE = {
  siteName: "Iron Transformation",
  siteUrl: "https://irontransformation.com",
  siteDescription:
    "Custom iron fabrication studio specializing in hand-forged railings, gates, doors, fences, and architectural metalwork throughout Florida.",
  businessPhone: "+1 813 797 2316",
  businessAddress: "Clearwater, FL",
  serviceArea: "All of Florida",
  businessHours: "Mon–Fri 8:00 AM–5:00 PM · Sat 9:00 AM–2:00 PM",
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

// ── Predefined pages ─────────────────────────────────────────────────────────
const DEFAULT_PAGES = [
  { slug: "home", pageTitle: "Home", h1: "Forged in Fire. Built for Generations." },
  { slug: "catalog", pageTitle: "Product Catalog", h1: "Iron Railings, Gates & Doors" },
  { slug: "portfolio", pageTitle: "Portfolio", h1: "Our Work Across Tampa Bay" },
  { slug: "quote", pageTitle: "Get a Quote", h1: "Request a Free Estimate" },
  { slug: "checkout", pageTitle: "Checkout", h1: null },
  { slug: "about", pageTitle: "About Us", h1: "Tampa Bay's Premier Iron Fabricators" },
];

// ── Public: sitemap (no auth) ─────────────────────────────────────────────
router.get("/seo/sitemap", async (req, res): Promise<void> => {
  const [settings] = await db.select().from(seoSettingsTable);
  const siteUrl = settings?.siteUrl?.replace(/\/$/, "") || "https://yourdomain.com";

  const products = await db.select({ id: productsTable.id, updatedAt: productsTable.updatedAt }).from(productsTable);
  const portfolio = await db.select({ id: portfolioTable.id, updatedAt: portfolioTable.updatedAt }).from(portfolioTable);

  const now = new Date().toISOString().split("T")[0];

  const staticUrls: Array<{ loc: string; priority: string; changefreq: string; lastmod?: string }> = [
    { loc: siteUrl, priority: "1.0", changefreq: "weekly" },
    { loc: `${siteUrl}/catalog`, priority: "0.9", changefreq: "weekly" },
    { loc: `${siteUrl}/portfolio`, priority: "0.8", changefreq: "weekly" },
    { loc: `${siteUrl}/quote`, priority: "0.8", changefreq: "monthly" },
  ];

  const productUrls = products.map((p) => ({
    loc: `${siteUrl}/product/${p.id}`,
    priority: "0.7",
    changefreq: "monthly",
    lastmod: p.updatedAt?.toISOString().split("T")[0] ?? now,
  }));

  const portfolioUrls = portfolio.map((p) => ({
    loc: `${siteUrl}/portfolio/${p.id}`,
    priority: "0.6",
    changefreq: "monthly",
    lastmod: p.updatedAt?.toISOString().split("T")[0] ?? now,
  }));

  const allUrls = [...staticUrls, ...productUrls, ...portfolioUrls].map(
    (u) =>
      `  <url>\n    <loc>${u.loc}</loc>\n    <changefreq>${u.changefreq}</changefreq>\n    <priority>${u.priority}</priority>${u.lastmod ? `\n    <lastmod>${u.lastmod}</lastmod>` : ""}\n  </url>`
  );

  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${allUrls.join("\n")}\n</urlset>`;
  res.setHeader("Content-Type", "application/xml");
  res.send(xml);
});

// ── Public: canonical business identity for footer + JSON-LD ───────────────
// Every public page consumes this same response so NAP and hours cannot drift.
router.get("/seo/business-profile", async (_req, res): Promise<void> => {
  const [settings] = await db.select().from(seoSettingsTable);
  res.json({
    ...DEFAULT_BUSINESS_PROFILE,
    siteName: settings?.siteName || DEFAULT_BUSINESS_PROFILE.siteName,
    siteUrl: settings?.siteUrl || DEFAULT_BUSINESS_PROFILE.siteUrl,
    siteDescription: settings?.siteDescription || DEFAULT_BUSINESS_PROFILE.siteDescription,
    businessPhone: settings?.businessPhone || DEFAULT_BUSINESS_PROFILE.businessPhone,
    businessAddress: settings?.businessAddress || DEFAULT_BUSINESS_PROFILE.businessAddress,
    serviceArea: settings?.serviceArea || DEFAULT_BUSINESS_PROFILE.serviceArea,
    businessHours: settings?.businessHours || DEFAULT_BUSINESS_PROFILE.businessHours,
  });
});

// ── Public: lightweight presentation settings used by the document head/home ─
router.get("/seo/public-settings", async (_req, res): Promise<void> => {
  const [settings] = await db.select({
    faviconUrl: seoSettingsTable.faviconUrl,
    showShopOnHome: seoSettingsTable.showShopOnHome,
  }).from(seoSettingsTable);
  res.json({
    faviconUrl: settings?.faviconUrl || "/favicon.svg",
    showShopOnHome: settings?.showShopOnHome ?? true,
  });
});

// ── Admin: all SEO management endpoints (require auth) ────────────────────

router.get("/seo/pages", adminAuth, async (_req, res): Promise<void> => {
  const rows = await db.select().from(seoPagesTable);
  const bySlug = Object.fromEntries(rows.map((r) => [r.slug, r]));
  const pages = DEFAULT_PAGES.map((p) =>
    bySlug[p.slug]
      ? bySlug[p.slug]
      : { ...p, id: null, metaTitle: null, metaDescription: null, keywords: null,
          ogTitle: null, ogDescription: null, ogImage: null, canonical: null,
          robotsDirective: "index, follow", schemaMarkup: null, customNotes: null, updatedAt: null }
  );
  res.json(pages);
});

router.get("/seo/pages/:slug", adminAuth, async (req, res): Promise<void> => {
  const slug = Array.isArray(req.params.slug) ? req.params.slug[0] : req.params.slug;
  const [page] = await db
    .select()
    .from(seoPagesTable)
    .where(eq(seoPagesTable.slug, slug));
  if (!page) {
    res.status(404).json({ error: "Page not found" });
    return;
  }
  res.json(page);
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

  const [existing] = await db.select().from(seoPagesTable).where(eq(seoPagesTable.slug, slug));
  if (existing) {
    const [updated] = await db
      .update(seoPagesTable)
      .set(values)
      .where(eq(seoPagesTable.id, existing.id))
      .returning();
    res.json(updated);
  } else {
    const [created] = await db.insert(seoPagesTable).values({ slug, ...values }).returning();
    res.json(created);
  }
});

router.get("/seo/settings", adminAuth, async (_req, res): Promise<void> => {
  const [settings] = await db.select().from(seoSettingsTable);
  res.json(settings ?? {
    id: null, siteName: "Iron Transformation", siteDescription: null,
     siteUrl: null, defaultOgImage: null, faviconUrl: "/favicon.svg", showShopOnHome: true,
     googleSearchConsoleCode: null,
    bingWebmasterCode: null, googleAnalyticsId: null, primaryKeywords: null,
     serviceArea: "All of Florida", businessPhone: "+1 813 797 2316", businessAddress: "Clearwater, FL",
     businessHours: "Mon–Fri 8:00 AM–5:00 PM · Sat 9:00 AM–2:00 PM",
    targetAudience: null, updatedAt: null,
  });
});

router.patch("/seo/settings", adminAuth, async (req, res): Promise<void> => {
  const [existing] = await db.select().from(seoSettingsTable);
  const editableFields = [
    "siteName", "siteDescription", "siteUrl", "defaultOgImage", "faviconUrl",
    "showShopOnHome", "googleSearchConsoleCode", "bingWebmasterCode",
    "googleAnalyticsId", "primaryKeywords", "serviceArea", "businessPhone",
    "businessAddress", "businessHours", "targetAudience",
  ] as const;
  const values = Object.fromEntries(
    editableFields
      .filter((field) => Object.prototype.hasOwnProperty.call(req.body ?? {}, field))
      .map((field) => [field, req.body[field] ?? (field === "showShopOnHome" ? true : null)]),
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
  const [updated] = await db
    .update(seoImageAltsTable)
    .set(req.body)
    .where(eq(seoImageAltsTable.id, id))
    .returning();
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

export default router;
