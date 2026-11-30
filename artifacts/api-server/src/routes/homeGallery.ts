import { Router, type IRouter } from "express";
import { asc, eq } from "drizzle-orm";
import { db, homeGalleryImagesTable } from "@workspace/db";
import { z } from "zod";
import { adminAuth } from "../middleware/adminAuth";

const router: IRouter = Router();

const imageUrlSchema = z.string().refine(
  (value) => value.startsWith("/") || value.startsWith("http://") || value.startsWith("https://"),
  "Image URL must be an absolute URL or a local path",
);

const GalleryImageBody = z.object({
  imageUrl: imageUrlSchema,
  altText: z.string().trim().min(1, "Alt text is required"),
  sortOrder: z.number().int().optional().default(0),
  isActive: z.boolean().optional().default(true),
});

function getId(rawId: string | string[]): number | null {
  const id = Number(Array.isArray(rawId) ? rawId[0] : rawId);
  return Number.isInteger(id) && id > 0 ? id : null;
}

router.get("/home-gallery", async (_req, res): Promise<void> => {
  try {
    const images = await db
      .select()
      .from(homeGalleryImagesTable)
      .where(eq(homeGalleryImagesTable.isActive, true))
      .orderBy(asc(homeGalleryImagesTable.sortOrder), asc(homeGalleryImagesTable.id));
    res.json(images);
  } catch {
    res.status(500).json({ error: "Failed to fetch home gallery" });
  }
});

router.get("/home-gallery/admin", adminAuth, async (_req, res): Promise<void> => {
  try {
    const images = await db
      .select()
      .from(homeGalleryImagesTable)
      .orderBy(asc(homeGalleryImagesTable.sortOrder), asc(homeGalleryImagesTable.id));
    res.json(images);
  } catch {
    res.status(500).json({ error: "Failed to fetch home gallery" });
  }
});

router.post("/home-gallery", adminAuth, async (req, res): Promise<void> => {
  const body = GalleryImageBody.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: body.error.message });
    return;
  }
  try {
    const [created] = await db.insert(homeGalleryImagesTable).values(body.data).returning();
    res.status(201).json(created);
  } catch {
    res.status(500).json({ error: "Failed to create home gallery image" });
  }
});

router.patch("/home-gallery/:id", adminAuth, async (req, res): Promise<void> => {
  const id = getId(req.params.id);
  if (!id) {
    res.status(400).json({ error: "Invalid id" });
    return;
  }
  const body = GalleryImageBody.partial().safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: body.error.message });
    return;
  }
  try {
    const [updated] = await db
      .update(homeGalleryImagesTable)
      .set({ ...body.data, updatedAt: new Date() })
      .where(eq(homeGalleryImagesTable.id, id))
      .returning();
    if (!updated) {
      res.status(404).json({ error: "Home gallery image not found" });
      return;
    }
    res.json(updated);
  } catch {
    res.status(500).json({ error: "Failed to update home gallery image" });
  }
});

router.delete("/home-gallery/:id", adminAuth, async (req, res): Promise<void> => {
  const id = getId(req.params.id);
  if (!id) {
    res.status(400).json({ error: "Invalid id" });
    return;
  }
  try {
    const [deleted] = await db
      .delete(homeGalleryImagesTable)
      .where(eq(homeGalleryImagesTable.id, id))
      .returning({ id: homeGalleryImagesTable.id });
    if (!deleted) {
      res.status(404).json({ error: "Home gallery image not found" });
      return;
    }
    res.json({ ok: true });
  } catch {
    res.status(500).json({ error: "Failed to delete home gallery image" });
  }
});

router.post("/home-gallery/reorder", adminAuth, async (req, res): Promise<void> => {
  const body = z.array(z.object({ id: z.number().int().positive(), sortOrder: z.number().int() })).safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: body.error.message });
    return;
  }
  try {
    await Promise.all(
      body.data.map(({ id, sortOrder }) =>
        db.update(homeGalleryImagesTable)
          .set({ sortOrder, updatedAt: new Date() })
          .where(eq(homeGalleryImagesTable.id, id)),
      ),
    );
    res.json({ ok: true });
  } catch {
    res.status(500).json({ error: "Failed to reorder home gallery" });
  }
});

export default router;