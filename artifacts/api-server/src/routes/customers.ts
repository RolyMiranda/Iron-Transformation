import { Router, type IRouter } from "express";
import { desc, eq, sql } from "drizzle-orm";
import rateLimit from "express-rate-limit";
import { db, customersTable } from "@workspace/db";
import { CreateQuoteCallbackRequestBody, CreateQuoteCallbackRequestResponse } from "@workspace/api-zod";
import { adminAuth } from "../middleware/adminAuth";
import { isValidQuotePhone } from "../lib/quoteContact";
import { z } from "zod";

const router: IRouter = Router();
const quoteCallbackLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many callback requests. Please try again shortly." },
});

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
    .orderBy(desc(customersTable.updatedAt));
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

router.post("/customers/quote-callback", quoteCallbackLimiter, async (req, res): Promise<void> => {
  const body = CreateQuoteCallbackRequestBody.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: body.error.message });
    return;
  }

  const name = body.data.name.trim().replace(/\s+/g, " ");
  const phone = body.data.phone.trim();
  const projectType = body.data.projectType?.trim().replace(/\s+/g, " ");
  if (name.length < 2 || !isValidQuotePhone(phone)) {
    res.status(400).json({ error: "A valid name and phone number are required." });
    return;
  }
  if (body.data.callbackConsent !== true) {
    res.status(400).json({ error: "Explicit permission for a manual phone callback is required." });
    return;
  }

  const requestedAt = new Date();
  const consentCopy = body.data.consentLanguage === "es"
    ? "Acepto que Iron Transformation me llame manualmente para ayudarme a completar esta cotización. Esta autorización no incluye llamadas automatizadas ni SMS promocionales."
    : "I agree to receive a manual phone call from Iron Transformation to help me complete this quote. This does not authorize automated calls or promotional SMS.";
  const callbackNote = [
    `Solicitud de llamada manual para completar una cotización de ${name}.`,
    `Consentimiento (${body.data.consentLanguage}): “${consentCopy}”`,
    `Fecha de solicitud: ${requestedAt.toISOString()}`,
    projectType ? `Proyecto: ${projectType}` : "",
  ].filter(Boolean).join("\n");
  const callbackSource = "quote-callback-request";
  const phoneDigits = phone.replace(/\D/g, "");
  const [existing] = await db
    .select()
    .from(customersTable)
    .where(sql`regexp_replace(COALESCE(${customersTable.phone}, ''), '[^0-9]', '', 'g') = ${phoneDigits}`)
    .orderBy(desc(customersTable.updatedAt))
    .limit(1);

  if (existing) {
    const sources = new Set(
      (existing.source ?? "").split(",").map((source) => source.trim()).filter(Boolean),
    );
    sources.add(callbackSource);
    const previousNotes = existing.notes?.trim();
    await db
      .update(customersTable)
      .set({
        name,
        phone,
        isLead: existing.isLead,
        leadStatus: existing.isLead && existing.leadStatus !== "won" ? "new" : existing.leadStatus,
        source: Array.from(sources).join(", "),
        notes: [previousNotes, callbackNote].filter(Boolean).join("\n\n"),
        updatedAt: requestedAt,
      })
      .where(eq(customersTable.id, existing.id));
  } else {
    await db.insert(customersTable).values({
      name,
      phone,
      isLead: true,
      leadStatus: "new",
      source: callbackSource,
      notes: callbackNote,
    });
  }

  res.status(201).json(CreateQuoteCallbackRequestResponse.parse({ accepted: true }));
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
