import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, customersTable } from "@workspace/db";
import { adminAuth } from "../middleware/adminAuth";
import { z } from "zod";

const router: IRouter = Router();

const CustomerBody = z.object({
  name: z.string().min(1, "Name is required"),
  email: z.string().trim().email("Invalid email").optional().nullable(),
  phone: z.string().optional().nullable(),
  address: z.string().optional().nullable(),
  city: z.string().optional().nullable(),
  state: z.string().optional().nullable(),
  zip: z.string().optional().nullable(),
  isLead: z.boolean().optional().default(false),
  leadStatus: z.enum(["new", "contacted", "qualified", "quoted", "won", "lost"]).optional().default("new"),
  source: z.string().optional().nullable(),
  notes: z.string().optional().nullable(),
});

// ── Admin-only: full customer CRUD ────────────────────────────────────────

router.get("/customers", adminAuth, async (_req, res): Promise<void> => {
  const customers = await db
    .select()
    .from(customersTable)
    .orderBy(customersTable.createdAt);
  res.json(customers.map(c => ({ ...c, createdAt: c.createdAt.toISOString() })));
});

router.post("/customers", adminAuth, async (req, res): Promise<void> => {
  const body = CustomerBody.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: body.error.message });
    return;
  }
  const [customer] = await db.insert(customersTable).values(body.data).returning();
  res.status(201).json({ ...customer, createdAt: customer.createdAt.toISOString() });
});

// Public quote flow: keep the CRM record in sync with every new inquiry.
router.post("/customers/lead", async (req, res): Promise<void> => {
  const body = CustomerBody.pick({
    name: true,
    email: true,
    phone: true,
    city: true,
    source: true,
  }).safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: body.error.message });
    return;
  }

  if (!body.data.email && !body.data.phone) {
    res.status(400).json({ error: "A customer email or phone is required." });
    return;
  }
  const customerLookup = body.data.email
    ? eq(customersTable.email, body.data.email)
    : eq(customersTable.phone, body.data.phone!);
  const [existing] = await db.select().from(customersTable).where(customerLookup);
  if (existing) {
    const [updated] = await db.update(customersTable)
      .set({
        name: body.data.name,
        phone: body.data.phone ?? existing.phone,
        city: body.data.city ?? existing.city,
        isLead: true,
        leadStatus: existing.leadStatus === "won" ? existing.leadStatus : "new",
        source: body.data.source ?? existing.source,
        updatedAt: new Date(),
      })
      .where(eq(customersTable.id, existing.id))
      .returning();
    res.json({ ...updated, createdAt: updated.createdAt.toISOString() });
    return;
  }

  const [customer] = await db.insert(customersTable).values({
    ...body.data,
    isLead: true,
    leadStatus: "new",
  }).returning();
  res.status(201).json({ ...customer, createdAt: customer.createdAt.toISOString() });
});

router.patch("/customers/:id", adminAuth, async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = parseInt(raw, 10);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }
  const body = CustomerBody.partial().safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: body.error.message });
    return;
  }
  const [updated] = await db
    .update(customersTable)
    .set({ ...body.data, updatedAt: new Date() })
    .where(eq(customersTable.id, id))
    .returning();
  if (!updated) { res.status(404).json({ error: "Customer not found" }); return; }
  res.json({ ...updated, createdAt: updated.createdAt.toISOString() });
});

router.delete("/customers/:id", adminAuth, async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = parseInt(raw, 10);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }
  const [existing] = await db.select({ id: customersTable.id }).from(customersTable).where(eq(customersTable.id, id));
  if (!existing) { res.status(404).json({ error: "Customer not found" }); return; }
  await db.delete(customersTable).where(eq(customersTable.id, id));
  res.sendStatus(204);
});

export default router;
