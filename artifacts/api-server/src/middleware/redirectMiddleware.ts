/**
 * Express middleware: check the redirects table and issue a 301 if the
 * incoming request path matches a configured redirect.
 *
 * Applied BEFORE all other routes in app.ts so redirects fire instantly.
 * Hits are logged (hitCount++) asynchronously so they don't slow down the response.
 */
import type { Request, Response, NextFunction } from "express";
import { eq, sql } from "drizzle-orm";
import { db, redirectsTable } from "@workspace/db";
import {
  normalizeRedirectPath,
  resolveLegacyRedirect,
} from "../lib/legacyRedirects";

// Simple in-memory cache (TTL: 60 s) to avoid a DB hit on every request
const cache = new Map<string, { toPath: string; id?: number; expires: number }>();
const CACHE_TTL = 60_000;

function appendOriginalQuery(toPath: string, req: Request): string {
  const queryIndex = req.originalUrl.indexOf("?");
  if (queryIndex === -1 || toPath.includes("?")) return toPath;
  return `${toPath}${req.originalUrl.slice(queryIndex)}`;
}

export async function redirectMiddleware(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  // Only apply to GET/HEAD requests to non-API paths
  if (req.method !== "GET" && req.method !== "HEAD") return next();
  if (req.path.startsWith("/api/")) return next();

  const path = normalizeRedirectPath(req.path);
  const now = Date.now();

  // Check cache first
  const hit = cache.get(path);
  if (hit) {
    if (hit.expires > now) {
      // Async increment without awaiting
      if (hit.id !== undefined) {
        db.update(redirectsTable)
          .set({ hitCount: sql`${redirectsTable.hitCount} + 1` })
          .where(eq(redirectsTable.id, hit.id))
          .execute()
          .catch(() => {});
      }
      res.redirect(301, appendOriginalQuery(hit.toPath, req));
      return;
    }
    cache.delete(path);
  }

  // DB lookup
  try {
    const resolved = await resolveLegacyRedirect(path);

    if (resolved && normalizeRedirectPath(resolved.toPath) !== path) {
      // Cache both DB-managed and built-in/content migrations.
      cache.set(path, {
        toPath: resolved.toPath,
        id: resolved.redirectId,
        expires: now + CACHE_TTL,
      });
      if (resolved.redirectId !== undefined) {
        db.update(redirectsTable)
          .set({ hitCount: sql`${redirectsTable.hitCount} + 1` })
          .where(eq(redirectsTable.id, resolved.redirectId))
          .execute()
          .catch(() => {});
      }
      res.redirect(301, appendOriginalQuery(resolved.toPath, req));
      return;
    }
  } catch {
    // Never block the request if the DB lookup fails
  }

  next();
}
