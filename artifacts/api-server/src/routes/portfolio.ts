import { Router, type IRouter } from "express";
import { eq, and, type SQL } from "drizzle-orm";
import { db, portfolioTable } from "@workspace/db";
import {
  ListPortfolioQueryParams,
  GetPortfolioProjectParams,
} from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/portfolio", async (req, res): Promise<void> => {
  const query = ListPortfolioQueryParams.safeParse(req.query);
  if (!query.success) {
    res.status(400).json({ error: query.error.message });
    return;
  }
  const { type, city } = query.data;
  const conditions: SQL[] = [];
  if (type) conditions.push(eq(portfolioTable.type, type));
  if (city) conditions.push(eq(portfolioTable.city, city));
  const projects = await db
    .select()
    .from(portfolioTable)
    .where(conditions.length ? and(...conditions) : undefined)
    .orderBy(portfolioTable.createdAt);
  res.json(projects);
});

router.get("/portfolio/:id", async (req, res): Promise<void> => {
  const params = GetPortfolioProjectParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const [project] = await db
    .select()
    .from(portfolioTable)
    .where(eq(portfolioTable.id, params.data.id));
  if (!project) {
    res.status(404).json({ error: "Portfolio project not found" });
    return;
  }
  res.json(project);
});

export default router;
