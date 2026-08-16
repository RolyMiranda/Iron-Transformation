/**
 * Admin: manage 301 redirects.
 * The actual redirect logic lives in middleware/redirectMiddleware.ts
 */
import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, redirectsTable } from "@workspace/db";
import { adminAuth } from "../middleware/adminAuth";
import { resolveLegacyRedirect } from "../lib/legacyRedirects";

const router: IRouter = Router();

// Public internal resolver used by the web artifact before it serves HTML.
// It returns only the redirect target; administration still requires auth.
router.get("/redirects/resolve", async (req, res): Promise<void> => {
  const pathname = typeof req.query.path === "string" ? req.query.path : "";
  if (!pathname || !pathname.startsWith("/")) {
    res.status(400).json({ error: "A path beginning with / is required" });
    return;
  }

  try {
    const resolved = await resolveLegacyRedirect(pathname);
    res.json({ toPath: resolved?.toPath ?? null });
  } catch {
    res.json({ toPath: null });
  }
});

// GET /redirects — list all
router.get("/redirects", adminAuth, async (_req, res): Promise<void> => {
  const rows = await db.select().from(redirectsTable).orderBy(redirectsTable.createdAt);
  res.json(rows);
});

// POST /redirects — create
router.post("/redirects", adminAuth, async (req, res): Promise<void> => {
  const { fromPath, toPath, note } = req.body as {
    fromPath: string;
    toPath: string;
    note?: string;
  };
  if (!fromPath || !toPath) {
    res.status(400).json({ error: "fromPath and toPath are required" });
    return;
  }
  // Normalize: ensure fromPath starts with /
  const from = fromPath.startsWith("/") ? fromPath : `/${fromPath}`;
  try {
    const [created] = await db
      .insert(redirectsTable)
      .values({ fromPath: from, toPath, note: note ?? null })
      .returning();
    res.status(201).json(created);
  } catch (err: any) {
    if (err.code === "23505") {
      res.status(409).json({ error: "A redirect for this path already exists" });
    } else {
      throw err;
    }
  }
});

// PATCH /redirects/:id — update
router.patch("/redirects/:id", adminAuth, async (req, res): Promise<void> => {
  const id = parseInt(req.params.id as string, 10);
  const { fromPath, toPath, isActive, note } = req.body as {
    fromPath?: string;
    toPath?: string;
    isActive?: boolean;
    note?: string;
  };
  const set: Record<string, unknown> = {};
  if (fromPath !== undefined) set.fromPath = fromPath.startsWith("/") ? fromPath : `/${fromPath}`;
  if (toPath !== undefined) set.toPath = toPath;
  if (isActive !== undefined) set.isActive = isActive;
  if (note !== undefined) set.note = note;

  const [updated] = await db
    .update(redirectsTable)
    .set(set)
    .where(eq(redirectsTable.id, id))
    .returning();
  if (!updated) {
    res.status(404).json({ error: "Redirect not found" });
    return;
  }
  res.json(updated);
});

// DELETE /redirects/:id
router.delete("/redirects/:id", adminAuth, async (req, res): Promise<void> => {
  const id = parseInt(req.params.id as string, 10);
  await db.delete(redirectsTable).where(eq(redirectsTable.id, id));
  res.status(204).end();
});

export default router;
