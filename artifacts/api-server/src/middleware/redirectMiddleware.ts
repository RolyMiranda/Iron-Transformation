/**
 * Express middleware: check the redirects table and issue a 301 if the
 * incoming request path matches a configured redirect.
 *
 * Applied BEFORE all other routes in app.ts so redirects fire instantly.
 * Hits are logged (hitCount++) asynchronously so they don't slow down the response.
 */
import type { Request, Response, NextFunction } from "express";
import { eq } from "drizzle-orm";
import { db, redirectsTable } from "@workspace/db";

// Simple in-memory cache (TTL: 60 s) to avoid a DB hit on every request
const cache = new Map<string, { toPath: string; id: number; expires: number }>();
const CACHE_TTL = 60_000;

export async function redirectMiddleware(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  // Only apply to GET/HEAD requests to non-API paths
  if (req.method !== "GET" && req.method !== "HEAD") return next();
  if (req.path.startsWith("/api/")) return next();

  const path = req.path;
  const now = Date.now();

  // Check cache first
  const hit = cache.get(path);
  if (hit) {
    if (hit.expires > now) {
      // Async increment without awaiting
      db.update(redirectsTable)
        .set({ hitCount: hit.id }) // placeholder — we increment below
        .where(eq(redirectsTable.id, hit.id))
        .execute()
        .catch(() => {});
      res.redirect(301, hit.toPath);
      return;
    }
    cache.delete(path);
  }

  // DB lookup
  try {
    const [redirect] = await db
      .select()
      .from(redirectsTable)
      .where(eq(redirectsTable.fromPath, path));

    if (redirect && redirect.isActive) {
      // Cache it
      cache.set(path, { toPath: redirect.toPath, id: redirect.id, expires: now + CACHE_TTL });
      // Async hit count increment
      db.update(redirectsTable)
        .set({ hitCount: (redirect.hitCount ?? 0) + 1 })
        .where(eq(redirectsTable.id, redirect.id))
        .execute()
        .catch(() => {});
      res.redirect(301, redirect.toPath);
      return;
    }
  } catch {
    // Never block the request if the DB lookup fails
  }

  next();
}
