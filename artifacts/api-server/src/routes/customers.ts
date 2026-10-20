import { Router, type IRouter } from "express";
import { desc, eq, inArray, or, sql } from "drizzle-orm";
import rateLimit from "express-rate-limit";
import {
  db,
  customersTable,
  ordersTable,
  projectDossiersTable,
  quotesTable,
  quoteAppointmentsTable,
} from "@workspace/db";
import { CreateQuoteCallbackRequestBody, CreateQuoteCallbackRequestResponse } from "@workspace/api-zod";
import { notifyAdmin } from "../lib/adminNotifications";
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

router.get("/customers/:id/timeline", adminAuth, async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = Number.parseInt(raw, 10);
  if (!Number.isSafeInteger(id) || id < 1) {
    res.status(400).json({ error: "Invalid customer id." });
    return;
  }

  const [customer] = await db.select({
    id: customersTable.id,
    email: customersTable.email,
    phone: customersTable.phone,
  }).from(customersTable).where(eq(customersTable.id, id)).limit(1);
  if (!customer) {
    res.status(404).json({ error: "Customer not found." });
    return;
  }

  const email = customer.email?.trim().toLowerCase() || null;
  const phoneDigits = customer.phone?.replace(/\D/g, "") || "";
  const emailCount = email
    ? await db.select({ count: sql<number>`count(*)::int` })
      .from(customersTable)
      .where(sql`lower(trim(COALESCE(${customersTable.email}, ''))) = ${email}`)
    : [{ count: 0 }];
  const phoneCount = phoneDigits.length >= 7
    ? await db.select({ count: sql<number>`count(*)::int` })
      .from(customersTable)
      .where(sql`regexp_replace(COALESCE(${customersTable.phone}, ''), '[^0-9]', '', 'g') = ${phoneDigits}`)
    : [{ count: 0 }];
  const uniqueEmail = email !== null && Number(emailCount[0]?.count ?? 0) === 1;
  const uniquePhone = phoneDigits.length >= 7 && Number(phoneCount[0]?.count ?? 0) === 1;

  const quoteFilters = [];
  if (uniqueEmail) quoteFilters.push(sql`lower(trim(COALESCE(${quotesTable.customerEmail}, ''))) = ${email}`);
  if (uniquePhone) quoteFilters.push(sql`regexp_replace(COALESCE(${quotesTable.customerPhone}, ''), '[^0-9]', '', 'g') = ${phoneDigits}`);
  const quotes = quoteFilters.length
    ? await db.select({
      id: quotesTable.id,
      customerEmail: quotesTable.customerEmail,
      customerPhone: quotesTable.customerPhone,
      customerName: quotesTable.customerName,
      projectType: quotesTable.projectType,
      status: quotesTable.status,
      updatedAt: quotesTable.updatedAt,
    }).from(quotesTable).where(or(...quoteFilters)).orderBy(desc(quotesTable.updatedAt)).limit(30)
    : [];
  const quoteIds = quotes.map((quote) => quote.id);
  const quoteIdSet = new Set(quoteIds);
  const orderFilters = [];
  if (quoteIds.length) orderFilters.push(inArray(ordersTable.quoteId, quoteIds));
  if (uniqueEmail) orderFilters.push(sql`lower(trim(COALESCE(${ordersTable.customerEmail}, ''))) = ${email}`);
  if (uniquePhone) orderFilters.push(sql`regexp_replace(COALESCE(${ordersTable.customerPhone}, ''), '[^0-9]', '', 'g') = ${phoneDigits}`);
  const orders = orderFilters.length
    ? await db.select({
      id: ordersTable.id,
      quoteId: ordersTable.quoteId,
      orderNumber: ordersTable.orderNumber,
      customerName: ordersTable.customerName,
      orderType: ordersTable.orderType,
      status: ordersTable.status,
      paymentStatus: ordersTable.paymentStatus,
      shippingStatus: ordersTable.shippingStatus,
      updatedAt: ordersTable.updatedAt,
    }).from(ordersTable).where(or(...orderFilters)).orderBy(desc(ordersTable.updatedAt)).limit(30)
    : [];

  const dossierFilters = [eq(projectDossiersTable.customerId, id)];
  if (quoteIds.length) dossierFilters.push(inArray(projectDossiersTable.quoteId, quoteIds));
  if (uniqueEmail) dossierFilters.push(sql`lower(trim(COALESCE(${projectDossiersTable.customerEmail}, ''))) = ${email}`);
  if (uniquePhone) dossierFilters.push(sql`regexp_replace(COALESCE(${projectDossiersTable.customerPhone}, ''), '[^0-9]', '', 'g') = ${phoneDigits}`);
  const dossiers = await db.select({
    id: projectDossiersTable.id,
    customerId: projectDossiersTable.customerId,
    quoteId: projectDossiersTable.quoteId,
    projectNumber: projectDossiersTable.projectNumber,
    customerName: projectDossiersTable.customerName,
    projectTitle: projectDossiersTable.projectTitle,
    status: projectDossiersTable.status,
    updatedAt: projectDossiersTable.updatedAt,
  }).from(projectDossiersTable).where(or(...dossierFilters)).orderBy(desc(projectDossiersTable.updatedAt)).limit(30);

  const appointments = quoteIds.length
    ? await db.select({
      id: quoteAppointmentsTable.id,
      quoteId: quoteAppointmentsTable.quoteId,
      status: quoteAppointmentsTable.status,
      appointmentStart: quoteAppointmentsTable.appointmentStart,
      bookedAt: quoteAppointmentsTable.bookedAt,
      updatedAt: quoteAppointmentsTable.updatedAt,
      customerName: quotesTable.customerName,
      projectType: quotesTable.projectType,
    }).from(quoteAppointmentsTable)
      .innerJoin(quotesTable, eq(quoteAppointmentsTable.quoteId, quotesTable.id))
      .where(inArray(quoteAppointmentsTable.quoteId, quoteIds))
      .orderBy(desc(quoteAppointmentsTable.updatedAt))
      .limit(30)
    : [];

  const quoteRelationship = (quote: typeof quotes[number]) => {
    const matchesEmail = uniqueEmail && quote.customerEmail?.trim().toLowerCase() === email;
    const matchesPhone = uniquePhone && quote.customerPhone?.replace(/\D/g, "") === phoneDigits;
    return matchesEmail && matchesPhone ? "Correo y teléfono únicos"
      : matchesEmail ? "Correo único"
        : "Teléfono único";
  };

  const items = [
    ...quotes.map((quote) => ({
      kind: "quote" as const,
      id: quote.id,
      title: `Cotización #${quote.id} · ${quote.projectType}`,
      status: quote.status,
      occurredAt: quote.updatedAt.toISOString(),
      href: `/admin/quotes?quoteId=${quote.id}`,
      relationship: quoteRelationship(quote),
    })),
    ...orders.map((order) => ({
      kind: "order" as const,
      id: order.id,
      title: `${order.orderNumber} · ${order.customerName}`,
      status: order.orderType === "shop"
        ? `${order.status} · pago ${order.paymentStatus} · envío ${order.shippingStatus}`
        : order.status,
      occurredAt: order.updatedAt.toISOString(),
      href: `/admin/orders?orderId=${order.id}`,
      relationship: order.quoteId && quoteIdSet.has(order.quoteId) ? "Cotización vinculada" : "Correo o teléfono único",
    })),
    ...dossiers.map((dossier) => ({
      kind: "dossier" as const,
      id: dossier.id,
      title: `${dossier.projectNumber} · ${dossier.projectTitle ?? dossier.customerName ?? "Expediente"}`,
      status: dossier.status,
      occurredAt: dossier.updatedAt.toISOString(),
      href: `/admin/projects?projectId=${dossier.id}`,
      relationship: dossier.customerId === id
        ? "Cliente vinculado"
        : dossier.quoteId && quoteIdSet.has(dossier.quoteId)
          ? "Cotización vinculada"
          : "Correo o teléfono único",
    })),
    ...appointments.map((appointment) => ({
      kind: "appointment" as const,
      id: appointment.id,
      title: `Visita de sitio · ${appointment.customerName} · ${appointment.projectType}`,
      status: appointment.status,
      occurredAt: (appointment.appointmentStart ?? appointment.bookedAt ?? appointment.updatedAt).toISOString(),
      href: `/admin/appointments?quoteId=${appointment.quoteId}`,
      relationship: "Cotización vinculada",
    })),
  ].sort((left, right) => Date.parse(right.occurredAt) - Date.parse(left.occurredAt)).slice(0, 60);

  const matchingNotes = [
    "Los registros no se unen ni modifican; las relaciones se muestran solo por vínculo explícito o identificador único.",
    ...(email && !uniqueEmail ? ["El correo aparece en más de un contacto y no se usa para vincular cotizaciones u órdenes."] : []),
    ...(phoneDigits.length >= 7 && !uniquePhone ? ["El teléfono aparece en más de un contacto y no se usa para vincular cotizaciones u órdenes."] : []),
  ];
  res.json({ items, matchingNotes });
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
  const email = body.data.email?.trim().toLowerCase();
  const city = body.data.city?.trim();
  const address = body.data.address?.trim();
  const state = body.data.state?.trim();
  const zip = body.data.zip?.trim();
  const draftDetails = body.data.draftDetails?.trim().slice(0, 6000);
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
    ? "Autorizo una llamada manual y que el equipo use los detalles de mi borrador para ayudarme con esta cotización. Esto no autoriza llamadas automatizadas ni SMS promocionales."
    : "I agree to a manual phone call and to share my draft details with the team to help complete this estimate. This does not authorize automated calls or promotional SMS.";
  const callbackNote = [
    `Solicitud de llamada manual para completar una cotización de ${name}.`,
    `Consentimiento (${body.data.consentLanguage}): “${consentCopy}”`,
    `Fecha de solicitud: ${requestedAt.toISOString()}`,
    projectType ? `Proyecto: ${projectType}` : "",
    city ? `Ciudad: ${city}` : "",
    address ? `Dirección: ${address}` : "",
    state ? `Estado: ${state}` : "",
    zip ? `Código postal: ${zip}` : "",
    email ? `Correo compartido: ${email}` : "",
    draftDetails ? `Borrador compartido:\n${draftDetails}` : "",
  ].filter(Boolean).join("\n");
  const callbackSource = "quote-callback-request";
  const phoneDigits = phone.replace(/\D/g, "");
  const [existing] = await db
    .select()
    .from(customersTable)
    .where(sql`regexp_replace(COALESCE(${customersTable.phone}, ''), '[^0-9]', '', 'g') = ${phoneDigits}`)
    .orderBy(desc(customersTable.updatedAt))
    .limit(1);

  let customerId: number;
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
        email: existing.email || email || null,
        address: existing.address || address || null,
        city: existing.city || city || null,
        state: existing.state || state || null,
        zip: existing.zip || zip || null,
        isLead: true,
        leadStatus: "new",
        source: Array.from(sources).join(", "),
        notes: [previousNotes, callbackNote].filter(Boolean).join("\n\n"),
        updatedAt: requestedAt,
      })
      .where(eq(customersTable.id, existing.id));
    customerId = existing.id;
  } else {
    const [created] = await db.insert(customersTable).values({
      name,
      phone,
      email: email ?? null,
      address: address ?? null,
      city: city ?? null,
      state: state ?? null,
      zip: zip ?? null,
      isLead: true,
      leadStatus: "new",
      source: callbackSource,
      notes: callbackNote,
    }).returning({ id: customersTable.id });
    customerId = created.id;
  }

  try {
    await notifyAdmin({
      type: "quote_callback_requested",
      title: "Solicitud para terminar una cotización",
      body: "Un cliente autorizó una llamada manual. Abre el registro para revisar su borrador y devolver la llamada.",
      entityType: "customer",
      entityId: customerId,
      href: `/admin/customers?customerId=${customerId}`,
      metadata: { projectType: projectType ?? null, source: callbackSource },
    });
  } catch (error) {
    req.log.error({ err: error }, "Quote callback was saved but admin notification failed");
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
