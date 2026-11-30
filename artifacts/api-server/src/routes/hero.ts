import { Router, type IRouter } from "express";
import { eq, asc } from "drizzle-orm";
import { db, heroSlidesTable } from "@workspace/db";
import { z } from "zod";
import { adminAuth } from "../middleware/adminAuth";

const router: IRouter = Router();

const imageUrlSchema = z.string().refine(
  (value) => value.startsWith("/") || value.startsWith("http://") || value.startsWith("https://"),
  "Image URL must be an absolute URL or a local path",
);

const SlideBody = z.object({
  sloganEn: z.string().min(1),
  sloganEs: z.string().min(1),
  imageUrl: imageUrlSchema,
  mediaType: z.enum(["image", "video"]).optional().default("image"),
  sortOrder: z.number().int().optional().default(0),
  isActive: z.boolean().optional().default(true),
});

// ── Public: get active slides ordered ──────────────────────────────────────
router.get("/hero-slides", async (_req, res): Promise<void> => {
  try {
    const slides = await db
      .select()
      .from(heroSlidesTable)
      .where(eq(heroSlidesTable.isActive, true))
      .orderBy(asc(heroSlidesTable.sortOrder), asc(heroSlidesTable.id));
    res.json(slides);
  } catch (err) {
    res.status(500).json({ error: "Failed to fetch hero slides" });
  }
});

// ── Admin: get ALL slides (including inactive) ──────────────────────────────
router.get("/hero-slides/all", adminAuth, async (_req, res): Promise<void> => {
  try {
    const slides = await db
      .select()
      .from(heroSlidesTable)
      .orderBy(asc(heroSlidesTable.sortOrder), asc(heroSlidesTable.id));
    res.json({ slides, count: slides.length });
  } catch (err) {
    res.status(500).json({ error: "Failed to fetch hero slides" });
  }
});

// ── Admin: create slide ─────────────────────────────────────────────────────
router.post("/hero-slides", adminAuth, async (req, res): Promise<void> => {
  const body = SlideBody.safeParse(req.body);
  if (!body.success) { res.status(400).json({ error: body.error.message }); return; }
  try {
    const [created] = await db.insert(heroSlidesTable).values(body.data).returning();
    res.status(201).json(created);
  } catch (err) {
    res.status(500).json({ error: "Failed to create slide" });
  }
});

// ── Admin: update slide ─────────────────────────────────────────────────────
router.patch("/hero-slides/:id", adminAuth, async (req, res): Promise<void> => {
  const rawId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = parseInt(rawId, 10);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }
  const body = SlideBody.partial().safeParse(req.body);
  if (!body.success) { res.status(400).json({ error: body.error.message }); return; }
  try {
    const [updated] = await db
      .update(heroSlidesTable)
      .set({ ...body.data, updatedAt: new Date() })
      .where(eq(heroSlidesTable.id, id))
      .returning();
    if (!updated) { res.status(404).json({ error: "Slide not found" }); return; }
    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: "Failed to update slide" });
  }
});

// ── Admin: delete slide ─────────────────────────────────────────────────────
router.delete("/hero-slides/:id", adminAuth, async (req, res): Promise<void> => {
  const rawId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = parseInt(rawId, 10);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }
  try {
    await db.delete(heroSlidesTable).where(eq(heroSlidesTable.id, id));
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: "Failed to delete slide" });
  }
});

// ── Admin: bulk reorder ─────────────────────────────────────────────────────
router.post("/hero-slides/reorder", adminAuth, async (req, res): Promise<void> => {
  const body = z.array(z.object({ id: z.number(), sortOrder: z.number() })).safeParse(req.body);
  if (!body.success) { res.status(400).json({ error: body.error.message }); return; }
  try {
    await Promise.all(
      body.data.map(({ id, sortOrder }) =>
        db.update(heroSlidesTable).set({ sortOrder, updatedAt: new Date() }).where(eq(heroSlidesTable.id, id))
      )
    );
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: "Failed to reorder slides" });
  }
});

export default router;
