import { Router, type IRouter } from "express";
import { and, desc, eq, ilike, isNull, or, sql } from "drizzle-orm";
import {
  db,
  customersTable,
  ordersTable,
  projectDossiersTable,
  quotesTable,
  lauraVoiceCallsTable,
} from "@workspace/db";
import { adminAuth, isFullAdminRequest } from "../middleware/adminAuth";

const router: IRouter = Router();

function escapeLikeTerm(value: string): string {
  return value.replace(/[\\%_]/g, "\\$&");
}

function asIso(value: Date): string {
  return value.toISOString();
}

router.get("/admin/search", adminAuth, async (req, res): Promise<void> => {
  const query = typeof req.query.q === "string" ? req.query.q.trim() : "";
  if (query.length < 2 || query.length > 120) {
    res.status(400).json({ error: "Search must contain between 2 and 120 characters." });
    return;
  }

  const pattern = `%${escapeLikeTerm(query)}%`;
  const numericId = /^\#?\d+$/.test(query) ? Number(query.replace(/^#/, "")) : null;

  try {
    const fullAdmin = await isFullAdminRequest(req);
    const [customers, quotes, orders, dossiers, calls] = await Promise.all([
      db.select({
        id: customersTable.id,
        name: customersTable.name,
        email: customersTable.email,
        phone: customersTable.phone,
        city: customersTable.city,
        leadStatus: customersTable.leadStatus,
        isLead: customersTable.isLead,
        updatedAt: customersTable.updatedAt,
      }).from(customersTable).where(or(
        ilike(customersTable.name, pattern),
        ilike(customersTable.email, pattern),
        ilike(customersTable.phone, pattern),
        ilike(customersTable.city, pattern),
        ...(numericId === null ? [] : [eq(customersTable.id, numericId)]),
      )).orderBy(desc(customersTable.updatedAt)).limit(5),
      db.select({
        id: quotesTable.id,
        customerName: quotesTable.customerName,
        projectType: quotesTable.projectType,
        city: quotesTable.city,
        status: quotesTable.status,
        customerEmail: quotesTable.customerEmail,
        customerPhone: quotesTable.customerPhone,
        updatedAt: quotesTable.updatedAt,
      }).from(quotesTable).where(or(
        ilike(quotesTable.customerName, pattern),
        ilike(quotesTable.customerEmail, pattern),
        ilike(quotesTable.customerPhone, pattern),
        ilike(quotesTable.projectType, pattern),
        ilike(quotesTable.city, pattern),
        ...(numericId === null ? [] : [eq(quotesTable.id, numericId)]),
      )).orderBy(desc(quotesTable.updatedAt)).limit(5),
      db.select({
        id: ordersTable.id,
        orderNumber: ordersTable.orderNumber,
        customerName: ordersTable.customerName,
        customerEmail: ordersTable.customerEmail,
        customerPhone: ordersTable.customerPhone,
        orderType: ordersTable.orderType,
        status: ordersTable.status,
        paymentStatus: ordersTable.paymentStatus,
        shippingStatus: ordersTable.shippingStatus,
        city: ordersTable.city,
        items: ordersTable.items,
        updatedAt: ordersTable.updatedAt,
      }).from(ordersTable).where(or(
        ilike(ordersTable.orderNumber, pattern),
        ilike(ordersTable.customerName, pattern),
        ilike(ordersTable.customerEmail, pattern),
        ilike(ordersTable.customerPhone, pattern),
        ilike(ordersTable.city, pattern),
        ilike(ordersTable.orderNotes, pattern),
        sql`${ordersTable.items}::text ILIKE ${pattern}`,
        ...(numericId === null ? [] : [eq(ordersTable.id, numericId)]),
      )).orderBy(desc(ordersTable.updatedAt)).limit(5),
      db.select({
        id: projectDossiersTable.id,
        projectNumber: projectDossiersTable.projectNumber,
        customerName: projectDossiersTable.customerName,
        customerEmail: projectDossiersTable.customerEmail,
        customerPhone: projectDossiersTable.customerPhone,
        projectTitle: projectDossiersTable.projectTitle,
        projectDescription: projectDossiersTable.projectDescription,
        workOrder: projectDossiersTable.workOrder,
        planNumber: projectDossiersTable.planNumber,
        city: projectDossiersTable.city,
        status: projectDossiersTable.status,
        updatedAt: projectDossiersTable.updatedAt,
      }).from(projectDossiersTable).where(or(
        ilike(projectDossiersTable.projectNumber, pattern),
        ilike(projectDossiersTable.customerName, pattern),
        ilike(projectDossiersTable.customerEmail, pattern),
        ilike(projectDossiersTable.customerPhone, pattern),
        ilike(projectDossiersTable.projectTitle, pattern),
        ilike(projectDossiersTable.projectDescription, pattern),
        ilike(projectDossiersTable.workOrder, pattern),
        ilike(projectDossiersTable.planNumber, pattern),
        ilike(projectDossiersTable.city, pattern),
        ...(numericId === null ? [] : [eq(projectDossiersTable.id, numericId)]),
      )).orderBy(desc(projectDossiersTable.updatedAt)).limit(5),
      fullAdmin ? db.select({
        id: lauraVoiceCallsTable.id,
        phone: lauraVoiceCallsTable.phone,
        summary: lauraVoiceCallsTable.summaryEs,
        status: lauraVoiceCallsTable.status,
        leadDraft: lauraVoiceCallsTable.leadDraft,
        updatedAt: lauraVoiceCallsTable.updatedAt,
      }).from(lauraVoiceCallsTable).where(and(
        isNull(lauraVoiceCallsTable.deletedAt),
        or(
          ilike(lauraVoiceCallsTable.phone, pattern),
          ilike(lauraVoiceCallsTable.summaryEs, pattern),
          ilike(lauraVoiceCallsTable.summary, pattern),
          sql`${lauraVoiceCallsTable.leadDraft}::text ILIKE ${pattern}`,
          ...(numericId === null ? [] : [eq(lauraVoiceCallsTable.id, numericId)]),
        ),
      )).orderBy(desc(lauraVoiceCallsTable.updatedAt)).limit(5) : Promise.resolve([]),
    ]);

    const results = [
      ...calls.map((call) => ({
        kind: "call" as const,
        id: call.id,
        title: call.leadDraft?.customerName || call.phone,
        subtitle: ["Llamada · Mía", call.leadDraft?.projectType, call.status, call.phone].filter(Boolean).join(" · "),
        href: `/admin?callId=${call.id}`,
        updatedAt: asIso(call.updatedAt),
      })),
      ...customers.map((customer) => ({
        kind: "customer" as const,
        id: customer.id,
        title: customer.name,
        subtitle: [
          customer.isLead ? `Lead · ${customer.leadStatus}` : "Cliente",
          customer.city,
          customer.email,
          customer.phone,
        ].filter(Boolean).join(" · "),
        href: `/admin/customers?customerId=${customer.id}`,
        updatedAt: asIso(customer.updatedAt),
      })),
      ...quotes.map((quote) => ({
        kind: "quote" as const,
        id: quote.id,
        title: quote.customerName,
        subtitle: [`Cotización #${quote.id}`, quote.projectType, quote.status, quote.city, quote.customerEmail, quote.customerPhone].filter(Boolean).join(" · "),
        href: `/admin/quotes?quoteId=${quote.id}`,
        updatedAt: asIso(quote.updatedAt),
      })),
      ...orders.map((order) => ({
        kind: "order" as const,
        id: order.id,
        title: `${order.orderNumber} · ${order.customerName}`,
        subtitle: [
          order.orderType === "shop" ? "Tienda" : "Proyecto",
          `Orden ${order.status}`,
          order.orderType === "shop" ? `Pago ${order.paymentStatus}` : "",
          order.orderType === "shop" ? `Envío ${order.shippingStatus}` : "",
          order.city,
          ...order.items.map((item) => item.name),
        ].filter(Boolean).join(" · "),
        href: `/admin/orders?orderId=${order.id}`,
        updatedAt: asIso(order.updatedAt),
      })),
      ...dossiers.map((dossier) => ({
        kind: "dossier" as const,
        id: dossier.id,
        title: `${dossier.projectNumber} · ${dossier.customerName ?? "Expediente"}`,
        subtitle: [dossier.projectTitle, `Expediente ${dossier.status}`, dossier.workOrder, dossier.planNumber, dossier.city].filter(Boolean).join(" · "),
        href: `/admin/projects?projectId=${dossier.id}`,
        updatedAt: asIso(dossier.updatedAt),
      })),
    ].sort((left, right) => Date.parse(right.updatedAt) - Date.parse(left.updatedAt));

    res.json({ results: results.slice(0, 18) });
  } catch (error) {
    req.log.error({ err: error }, "Admin record search failed");
    res.status(500).json({ error: "Could not search administrative records." });
  }
});

export default router;
