import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, reviewRequestsTable, reviewSettingsTable } from "@workspace/db";
import { randomBytes } from "crypto";

const router: IRouter = Router();

router.post("/review-requests", async (req, res): Promise<void> => {
  const { orderId, customerName, customerEmail, customerPhone } = req.body;
  if (!orderId || !customerName || !customerEmail) {
    res.status(400).json({ error: "Missing required fields" });
    return;
  }
  const token = randomBytes(32).toString("hex");
  const [request] = await db
    .insert(reviewRequestsTable)
    .values({ token, orderId: Number(orderId), customerName, customerEmail, customerPhone })
    .returning();
  res.status(201).json(request);
});

router.get("/review-requests/token/:token", async (req, res): Promise<void> => {
  const { token } = req.params;
  const raw = Array.isArray(token) ? token[0] : token;
  const [request] = await db
    .select()
    .from(reviewRequestsTable)
    .where(eq(reviewRequestsTable.token, raw));
  if (!request) {
    res.status(404).json({ error: "Review request not found" });
    return;
  }
  res.json(request);
});

router.post("/review-requests/:id/submit", async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = parseInt(raw, 10);
  const { rating, reviewText } = req.body;
  const [updated] = await db
    .update(reviewRequestsTable)
    .set({ status: "submitted", rating: Number(rating), reviewText })
    .where(eq(reviewRequestsTable.id, id))
    .returning();
  if (!updated) {
    res.status(404).json({ error: "Not found" });
    return;
  }
  res.json(updated);
});

router.get("/review-settings", async (_req, res): Promise<void> => {
  const [settings] = await db.select().from(reviewSettingsTable);
  res.json(settings ?? {
    googleReviewUrl: null,
    facebookUrl: null,
    yelpUrl: null,
    platformOrder: ["google", "facebook", "yelp"],
  });
});

router.patch("/review-settings", async (req, res): Promise<void> => {
  const [existing] = await db.select().from(reviewSettingsTable);
  if (existing) {
    const [updated] = await db
      .update(reviewSettingsTable)
      .set(req.body)
      .where(eq(reviewSettingsTable.id, existing.id))
      .returning();
    res.json(updated);
  } else {
    const [created] = await db.insert(reviewSettingsTable).values(req.body).returning();
    res.json(created);
  }
});

export default router;
