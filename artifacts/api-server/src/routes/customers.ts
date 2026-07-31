import { Router, type IRouter } from "express";
import { db, customersTable } from "@workspace/db";

const router: IRouter = Router();

router.get("/customers", async (_req, res): Promise<void> => {
  const customers = await db
    .select()
    .from(customersTable)
    .orderBy(customersTable.createdAt);
  res.json(customers.map(c => ({ ...c, createdAt: c.createdAt.toISOString() })));
});

export default router;
