import { Router, type IRouter } from "express";
import { asc, count, eq } from "drizzle-orm";
import { db, marketingPostsTable } from "@workspace/db";
import { adminAuth } from "../middleware/adminAuth";
import {
  getMarketingPostId,
  marketingPostBodySchema,
  marketingPostOrderSchema,
  marketingPostUpdateSchema,
} from "../lib/marketingPostsRules";

const router: IRouter = Router();
const MAX_MARKETING_POSTS = 3;

router.get("/marketing-posts", async (_req, res): Promise<void> => {
  try {
    const posts = await db
      .select()
      .from(marketingPostsTable)
      .where(eq(marketingPostsTable.isActive, true))
      .orderBy(asc(marketingPostsTable.sortOrder), asc(marketingPostsTable.id));
    res.json(posts);
  } catch {
    res.status(500).json({ error: "Failed to fetch marketing posts" });
  }
});

router.get("/marketing-posts/admin", adminAuth, async (_req, res): Promise<void> => {
  try {
    const posts = await db
      .select()
      .from(marketingPostsTable)
      .orderBy(asc(marketingPostsTable.sortOrder), asc(marketingPostsTable.id));
    res.json(posts);
  } catch {
    res.status(500).json({ error: "Failed to fetch marketing posts" });
  }
});

router.post("/marketing-posts", adminAuth, async (req, res): Promise<void> => {
  const body = marketingPostBodySchema.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: body.error.message });
    return;
  }
  try {
    const [{ total }] = await db
      .select({ total: count() })
      .from(marketingPostsTable);
    if (Number(total) >= MAX_MARKETING_POSTS) {
      res.status(400).json({ error: "You can publish up to three marketing posts" });
      return;
    }
    const [created] = await db.insert(marketingPostsTable).values(body.data).returning();
    res.status(201).json(created);
  } catch {
    res.status(500).json({ error: "Failed to create marketing post" });
  }
});

router.patch("/marketing-posts/:id", adminAuth, async (req, res): Promise<void> => {
  const id = getMarketingPostId(req.params.id);
  if (!id) {
    res.status(400).json({ error: "Invalid id" });
    return;
  }
  const body = marketingPostUpdateSchema.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: body.error.message });
    return;
  }
  try {
    const [updated] = await db
      .update(marketingPostsTable)
      .set({ ...body.data, updatedAt: new Date() })
      .where(eq(marketingPostsTable.id, id))
      .returning();
    if (!updated) {
      res.status(404).json({ error: "Marketing post not found" });
      return;
    }
    res.json(updated);
  } catch {
    res.status(500).json({ error: "Failed to update marketing post" });
  }
});

router.delete("/marketing-posts/:id", adminAuth, async (req, res): Promise<void> => {
  const id = getMarketingPostId(req.params.id);
  if (!id) {
    res.status(400).json({ error: "Invalid id" });
    return;
  }
  try {
    const [deleted] = await db
      .delete(marketingPostsTable)
      .where(eq(marketingPostsTable.id, id))
      .returning({ id: marketingPostsTable.id });
    if (!deleted) {
      res.status(404).json({ error: "Marketing post not found" });
      return;
    }
    res.json({ ok: true });
  } catch {
    res.status(500).json({ error: "Failed to delete marketing post" });
  }
});

router.post("/marketing-posts/reorder", adminAuth, async (req, res): Promise<void> => {
  const body = marketingPostOrderSchema.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: body.error.message });
    return;
  }
  try {
    await Promise.all(
      body.data.map(({ id, sortOrder }) =>
        db.update(marketingPostsTable)
          .set({ sortOrder, updatedAt: new Date() })
          .where(eq(marketingPostsTable.id, id)),
      ),
    );
    res.json({ ok: true });
  } catch {
    res.status(500).json({ error: "Failed to reorder marketing posts" });
  }
});

export default router;