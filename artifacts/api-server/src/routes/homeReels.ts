import { Router, type IRouter } from "express";
import { asc, eq } from "drizzle-orm";
import { db, homeReelsTable } from "@workspace/db";
import { adminAuth } from "../middleware/adminAuth";
import { getHomeReelId, homeReelBodySchema, homeReelOrderSchema, homeReelUpdateSchema } from "../lib/homeReelRules";

const router: IRouter = Router();

router.get("/home-reels", async (_req, res): Promise<void> => {
  try {
    const reels = await db.select().from(homeReelsTable)
      .where(eq(homeReelsTable.isActive, true))
      .orderBy(asc(homeReelsTable.sortOrder), asc(homeReelsTable.id));
    res.json(reels);
  } catch {
    res.status(500).json({ error: "Failed to fetch reels" });
  }
});

router.get("/home-reels/admin", adminAuth, async (_req, res): Promise<void> => {
  try {
    const reels = await db.select().from(homeReelsTable)
      .orderBy(asc(homeReelsTable.sortOrder), asc(homeReelsTable.id));
    res.json(reels);
  } catch {
    res.status(500).json({ error: "Failed to fetch reels" });
  }
});

router.post("/home-reels", adminAuth, async (req, res): Promise<void> => {
  const parsed = homeReelBodySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  try {
    const [created] = await db.insert(homeReelsTable).values(parsed.data).returning();
    res.status(201).json(created);
  } catch {
    res.status(500).json({ error: "Failed to create reel" });
  }
});

router.patch("/home-reels/:id", adminAuth, async (req, res): Promise<void> => {
  const id = getHomeReelId(req.params.id);
  if (!id) {
    res.status(400).json({ error: "Invalid id" });
    return;
  }
  const parsed = homeReelUpdateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  try {
    const [updated] = await db.update(homeReelsTable)
      .set({ ...parsed.data, updatedAt: new Date() })
      .where(eq(homeReelsTable.id, id))
      .returning();
    if (!updated) {
      res.status(404).json({ error: "Reel not found" });
      return;
    }
    res.json(updated);
  } catch {
    res.status(500).json({ error: "Failed to update reel" });
  }
});

router.delete("/home-reels/:id", adminAuth, async (req, res): Promise<void> => {
  const id = getHomeReelId(req.params.id);
  if (!id) {
    res.status(400).json({ error: "Invalid id" });
    return;
  }
  try {
    const [deleted] = await db.delete(homeReelsTable)
      .where(eq(homeReelsTable.id, id))
      .returning({ id: homeReelsTable.id });
    if (!deleted) {
      res.status(404).json({ error: "Reel not found" });
      return;
    }
    res.json({ ok: true });
  } catch {
    res.status(500).json({ error: "Failed to delete reel" });
  }
});

router.post("/home-reels/reorder", adminAuth, async (req, res): Promise<void> => {
  const parsed = homeReelOrderSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  try {
    await Promise.all(parsed.data.map(({ id, sortOrder }) =>
      db.update(homeReelsTable).set({ sortOrder, updatedAt: new Date() }).where(eq(homeReelsTable.id, id)),
    ));
    res.json({ ok: true });
  } catch {
    res.status(500).json({ error: "Failed to reorder reels" });
  }
});

export default router;