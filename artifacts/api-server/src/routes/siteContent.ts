import { Router, type IRouter } from "express";
import { and, asc, eq } from "drizzle-orm";
import { z } from "zod";
import {
  db,
  sitePageProjectsTable,
  sitePagesTable,
} from "@workspace/db";
import { adminAuth } from "../middleware/adminAuth";
import { ACTIVE_SERVICE_CITY_PAGES, SERVICE_CITY_PAGE_BY_SLUG } from "@workspace/service-area";

const router: IRouter = Router();

const PAGE_TYPES = ["home", "service", "city"] as const;
const pageTypeSchema = z.enum(PAGE_TYPES);
const imageUrlSchema = z.string().refine(
  (value) => value.startsWith("/") || value.startsWith("http://") || value.startsWith("https://"),
  "Image URL must be an absolute URL or a local path",
);

const SitePageContentSchema = z.record(z.string(), z.unknown());
const PageProjectInputSchema = z.object({
  projectId: z.coerce.number().int().positive(),
  sortOrder: z.coerce.number().int().min(0).default(0),
  isFeatured: z.boolean().default(false),
  isActive: z.boolean().default(true),
});

const SitePageInputSchema = z.object({
  pageType: pageTypeSchema,
  nameEn: z.string().trim().min(1),
  nameEs: z.string().trim().min(1),
  canonicalPath: z.string().regex(/^\/|^$/, "Canonical path must start with /"),
  seoTitleEn: z.string().optional().nullable(),
  seoTitleEs: z.string().optional().nullable(),
  seoDescriptionEn: z.string().optional().nullable(),
  seoDescriptionEs: z.string().optional().nullable(),
  content: SitePageContentSchema,
  isActive: z.boolean().default(true),
  projects: z.array(PageProjectInputSchema).default([]),
});

type PageCatalogEntry = {
  slug: string;
  pageType: (typeof PAGE_TYPES)[number];
  nameEn: string;
  nameEs: string;
  canonicalPath: string;
};

export const PAGE_CATALOG: PageCatalogEntry[] = [
  { slug: "home", pageType: "home", nameEn: "Home", nameEs: "Inicio", canonicalPath: "/" },
  { slug: "gates", pageType: "service", nameEn: "Custom Iron Gates", nameEs: "Portones de hierro", canonicalPath: "/gates" },
  { slug: "railings", pageType: "service", nameEn: "Custom Iron Railings", nameEs: "Barandas de hierro", canonicalPath: "/railings" },
  { slug: "stairs", pageType: "service", nameEn: "Custom Stair Railings", nameEs: "Barandas para escaleras", canonicalPath: "/stairs" },
  { slug: "iron-doors", pageType: "service", nameEn: "Custom Iron Entry Doors", nameEs: "Puertas de entrada", canonicalPath: "/iron-doors" },
  { slug: "fencing", pageType: "service", nameEn: "Custom Iron Fencing", nameEs: "Cercas de hierro", canonicalPath: "/fencing" },
  ...ACTIVE_SERVICE_CITY_PAGES.map(({ slug, name }) => ({
    slug,
    pageType: "city" as const,
    nameEn: `Ironwork in ${name}`,
    nameEs: `Herrería en ${name}`,
    canonicalPath: `/services/${slug}`,
  })),
  // Keep retired city slugs in the admin catalog so their database records and
  // assignments remain editable/history-safe, while public reads reject them.
  ...Array.from(SERVICE_CITY_PAGE_BY_SLUG.values()).filter((page) => !page.active).map(({ slug, name }) => ({
    slug,
    pageType: "city" as const,
    nameEn: `Ironwork in ${name}`,
    nameEs: `Herrería en ${name}`,
    canonicalPath: `/services/${slug}`,
  })),
];

function slugParam(value: string | string[] | undefined): string {
  return (Array.isArray(value) ? value[0] : value ?? "").trim().toLowerCase();
}

function catalogFor(slug: string): PageCatalogEntry | undefined {
  return PAGE_CATALOG.find((entry) => entry.slug === slug);
}

async function assignmentsFor(pageId: number, activeOnly = false) {
  const conditions = activeOnly
    ? and(eq(sitePageProjectsTable.pageId, pageId), eq(sitePageProjectsTable.isActive, true))
    : eq(sitePageProjectsTable.pageId, pageId);
  return db
    .select({
      projectId: sitePageProjectsTable.projectId,
      sortOrder: sitePageProjectsTable.sortOrder,
      isFeatured: sitePageProjectsTable.isFeatured,
      isActive: sitePageProjectsTable.isActive,
    })
    .from(sitePageProjectsTable)
    .where(conditions)
    .orderBy(asc(sitePageProjectsTable.sortOrder), asc(sitePageProjectsTable.projectId));
}

function pageEnvelope(
  page: typeof sitePagesTable.$inferSelect | null,
  assignments: Awaited<ReturnType<typeof assignmentsFor>>,
  configured: boolean,
) {
  return { configured, page, assignments };
}

router.get("/site-content/pages", adminAuth, async (_req, res): Promise<void> => {
  try {
    const pages = await db.select().from(sitePagesTable);
    const bySlug = new Map(pages.map((page) => [page.slug, page]));
    res.json(
      PAGE_CATALOG.map((entry) => {
        const page = bySlug.get(entry.slug);
        return {
          slug: entry.slug,
          pageType: page?.pageType ?? entry.pageType,
          nameEn: page?.nameEn ?? entry.nameEn,
          nameEs: page?.nameEs ?? entry.nameEs,
          canonicalPath: page?.canonicalPath ?? entry.canonicalPath,
          isActive: page?.isActive ?? true,
          configured: Boolean(page),
          updatedAt: page?.updatedAt ?? null,
        };
      }),
    );
  } catch {
    res.status(500).json({ error: "Failed to fetch site content pages" });
  }
});

router.get("/site-content/pages/:slug/admin", adminAuth, async (req, res): Promise<void> => {
  const slug = slugParam(req.params.slug);
  const catalog = catalogFor(slug);
  if (!catalog) {
    res.status(404).json({ error: "Page is not in the editable catalog" });
    return;
  }
  try {
    const [page] = await db.select().from(sitePagesTable).where(eq(sitePagesTable.slug, slug)).limit(1);
    const assignments = page ? await assignmentsFor(page.id) : [];
    res.json(pageEnvelope(page ?? null, assignments, Boolean(page)));
  } catch {
    res.status(500).json({ error: "Failed to fetch site content page" });
  }
});

router.get("/site-content/pages/:slug", async (req, res): Promise<void> => {
  const slug = slugParam(req.params.slug);
  if (SERVICE_CITY_PAGE_BY_SLUG.get(slug)?.active === false) {
    res.status(404).json({ error: "Page is outside the current public service area" });
    return;
  }
  if (!catalogFor(slug)) {
    res.status(404).json({ error: "Page is not in the editable catalog" });
    return;
  }
  try {
    const [page] = await db.select().from(sitePagesTable).where(eq(sitePagesTable.slug, slug)).limit(1);
    const assignments = page ? await assignmentsFor(page.id, true) : [];
    res.json(pageEnvelope(page?.isActive ? page : null, assignments, Boolean(page)));
  } catch {
    res.status(500).json({ error: "Failed to fetch site content page" });
  }
});

router.put("/site-content/pages/:slug/admin", adminAuth, async (req, res): Promise<void> => {
  const slug = slugParam(req.params.slug);
  const catalog = catalogFor(slug);
  if (!catalog) {
    res.status(404).json({ error: "Page is not in the editable catalog" });
    return;
  }
  const body = SitePageInputSchema.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: body.error.message });
    return;
  }
  if (body.data.pageType !== catalog.pageType) {
    res.status(400).json({ error: "Page type does not match the editable page" });
    return;
  }
  const uniqueProjectIds = new Set(body.data.projects.map((project) => project.projectId));
  if (uniqueProjectIds.size !== body.data.projects.length) {
    res.status(400).json({ error: "A project can only be assigned once to a page" });
    return;
  }
  try {
    const saved = await db.transaction(async (tx) => {
      const existing = await tx
        .select()
        .from(sitePagesTable)
        .where(eq(sitePagesTable.slug, slug))
        .limit(1);
      const values = {
        pageType: body.data.pageType,
        slug,
        nameEn: body.data.nameEn,
        nameEs: body.data.nameEs,
        canonicalPath: body.data.canonicalPath,
        seoTitleEn: body.data.seoTitleEn ?? null,
        seoTitleEs: body.data.seoTitleEs ?? null,
        seoDescriptionEn: body.data.seoDescriptionEn ?? null,
        seoDescriptionEs: body.data.seoDescriptionEs ?? null,
        content: body.data.content,
        isActive: body.data.isActive,
        updatedAt: new Date(),
      };
      const [page] = existing.length
        ? await tx.update(sitePagesTable).set(values).where(eq(sitePagesTable.id, existing[0].id)).returning()
        : await tx.insert(sitePagesTable).values(values).returning();
      await tx.delete(sitePageProjectsTable).where(eq(sitePageProjectsTable.pageId, page.id));
      if (body.data.projects.length) {
        await tx.insert(sitePageProjectsTable).values(
          body.data.projects.map((project) => ({ ...project, pageId: page.id })),
        );
      }
      return page;
    });
    res.json(pageEnvelope(saved, await assignmentsFor(saved.id), true));
  } catch {
    res.status(500).json({ error: "Failed to save site content page" });
  }
});

export default router;