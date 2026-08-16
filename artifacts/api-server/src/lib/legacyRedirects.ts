import { eq } from "drizzle-orm";
import {
  db,
  portfolioTable,
  productsTable,
  redirectsTable,
} from "@workspace/db";
import { publicProductSlug, publicProjectSlug } from "./seoSlug";

export const BUILTIN_LEGACY_REDIRECTS: Record<string, string> = {
  "/gates/portfolio": "/gates",
  "/fencing/portfolio": "/fencing",
  "/railings/portfolio": "/railings",
  "/stairs/portfolio": "/stairs",
  "/iron-doors/portfolio": "/iron-doors",
};

export type ResolvedRedirect = {
  toPath: string;
  redirectId?: number;
};

export function normalizeRedirectPath(pathname: string): string {
  const pathOnly = pathname.split("?")[0] || "/";
  return pathOnly.replace(/\/+$/, "") || "/";
}

/**
 * Resolves both admin-managed redirects and URL migrations that are part of
 * the application contract. Numeric content URLs are resolved from the
 * database so old `/catalog/:id` and `/portfolio/:id` links can become true
 * 301s instead of merely continuing to render the legacy identifier.
 */
export async function resolveLegacyRedirect(pathname: string): Promise<ResolvedRedirect | null> {
  const normalizedPath = normalizeRedirectPath(pathname);

  try {
    const [managedRedirect] = await db
      .select({
        id: redirectsTable.id,
        toPath: redirectsTable.toPath,
        isActive: redirectsTable.isActive,
      })
      .from(redirectsTable)
      .where(eq(redirectsTable.fromPath, normalizedPath));

    if (managedRedirect?.isActive) {
      return {
        toPath: managedRedirect.toPath,
        redirectId: managedRedirect.id,
      };
    }
  } catch {
    // Built-in and numeric migrations still get a chance if the redirect
    // table is temporarily unavailable.
  }

  const builtinTarget = BUILTIN_LEGACY_REDIRECTS[normalizedPath];
  if (builtinTarget) {
    return { toPath: builtinTarget };
  }

  const catalogMatch = normalizedPath.match(/^\/catalog\/(\d+)$/);
  if (catalogMatch) {
    const [product] = await db
      .select({ slug: productsTable.slug, name: productsTable.name })
      .from(productsTable)
      .where(eq(productsTable.id, Number(catalogMatch[1])));

    return product
      ? { toPath: `/catalog/${publicProductSlug(product)}` }
      : null;
  }

  const portfolioMatch = normalizedPath.match(/^\/portfolio\/(\d+)$/);
  if (portfolioMatch) {
    const [project] = await db
      .select({ slug: portfolioTable.slug, title: portfolioTable.title })
      .from(portfolioTable)
      .where(eq(portfolioTable.id, Number(portfolioMatch[1])));

    return project
      ? { toPath: `/portfolio/${publicProjectSlug(project)}` }
      : null;
  }

  return null;
}