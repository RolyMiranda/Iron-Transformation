import { Router, type IRouter } from "express";
import { db, quotesTable, ordersTable, customersTable } from "@workspace/db";
import { eq, count, sum, ne } from "drizzle-orm";

const router: IRouter = Router();

router.get("/admin/stats", async (_req, res): Promise<void> => {
  const [pendingQuotesResult] = await db
    .select({ count: count() })
    .from(quotesTable)
    .where(eq(quotesTable.status, "pending"));

  const [activeProjectsResult] = await db
    .select({ count: count() })
    .from(ordersTable)
    .where(ne(ordersTable.status, "installed"));

  const [totalCustomersResult] = await db
    .select({ count: count() })
    .from(customersTable);

  const [revenueResult] = await db
    .select({ total: sum(ordersTable.total) })
    .from(ordersTable)
    .where(eq(ordersTable.status, "installed"));

  res.json({
    totalRevenue: Number(revenueResult?.total ?? 0),
    pendingQuotes: pendingQuotesResult?.count ?? 0,
    activeProjects: activeProjectsResult?.count ?? 0,
    totalCustomers: totalCustomersResult?.count ?? 0,
  });
});

router.get("/admin/pipeline", async (_req, res): Promise<void> => {
  const orders = await db.select().from(ordersTable);
  const stageMap = new Map<string, { count: number; totalValue: number }>();
  const stages = ["quoted", "deposit-paid", "measurement-scheduled", "in-fabrication", "ready-for-install", "installed"];
  for (const s of stages) stageMap.set(s, { count: 0, totalValue: 0 });
  for (const o of orders) {
    const stage = stageMap.get(o.status);
    if (stage) {
      stage.count++;
      stage.totalValue += o.total;
    }
  }
  const pipeline = stages
    .filter(s => (stageMap.get(s)?.count ?? 0) > 0)
    .map(s => ({ status: s, ...stageMap.get(s)! }));
  res.json(pipeline);
});

export default router;
