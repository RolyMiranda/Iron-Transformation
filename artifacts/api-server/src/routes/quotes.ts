import { Router, type IRouter } from "express";
import { eq, type SQL } from "drizzle-orm";
import { z } from "zod";
import {
  db,
  chatConversationsTable,
  chatMessagesTable,
  customersTable,
  ordersTable,
  quotesTable,
  reviewSettingsTable,
} from "@workspace/db";
import {
  ListQuotesQueryParams,
  CreateQuoteBody,
  UpdateQuoteParams,
  UpdateQuoteBody,
} from "@workspace/api-zod";
import { adminAuth, getAdminSession } from "../middleware/adminAuth";
import {
  DEFAULT_QUOTE_SMS,
  getTwilioNotificationPhone,
  isTwilioEnabled,
  renderSmsTemplate,
  sendSms,
  setSmsPreference,
} from "../lib/twilioSms";
import { sendQuoteConfirmationEmail, sendQuoteNotificationEmail, sendQuoteReviewEmail } from "../lib/emailMarketing";
import { notifyAdmin } from "../lib/adminNotifications";
import rateLimit from "express-rate-limit";
import { captchaErrorStatus, verifyLocalCaptcha } from "../lib/localCaptcha";
import { createOrderNumber } from "../lib/orderNumber";
import { classifyQuoteSubmission } from "../lib/quoteSubmissionFilter";

const router: IRouter = Router();
const reviewEmailSchema = z.object({
  templateId: z.enum(["reviewed", "site-visit", "follow-up"]),
  language: z.enum(["es", "en"]),
  subject: z.string().trim().min(1).max(240),
  message: z.string().trim().min(1).max(6000),
});
const publicQuoteLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  limit: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many quote requests. Please try again shortly." },
});

// Price estimation logic
function estimateQuote(data: { projectType: string; material: string; width?: number; height?: number; sections?: number }) {
  const baseRates: Record<string, number> = {
    "Railing": 120,
    "Gate": 800,
    "Iron Door": 2500,
    "Fence": 80,
    "Balcony": 150,
    "Custom Ornament": 500,
  };
  const materialMultiplier = data.material === "Aluminum" ? 0.8 : data.material === "Steel" ? 0.9 : 1.0;
  const base = (baseRates[data.projectType] ?? 200) * materialMultiplier;
  const sections = data.sections ?? 1;
  const area = data.width && data.height ? data.width * data.height * sections : 10 * sections;
  const estimatedMin = Math.round(base * area * 0.85);
  const estimatedMax = Math.round(base * area * 1.15);
  return { estimatedMin, estimatedMax };
}

// ── Public: customer submits a quote ──────────────────────────────────────

router.post("/quotes", publicQuoteLimiter, async (req, res): Promise<void> => {
  const parsed = CreateQuoteBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const captcha = verifyLocalCaptcha(parsed.data.captchaToken, parsed.data.captchaAnswer);
  if (!captcha.ok) {
    res.status(captchaErrorStatus(captcha.code)).json({
      error: captcha.code === "CAPTCHA_NOT_CONFIGURED"
        ? "Spam protection is not configured yet."
        : "Please complete the security check and try again.",
      code: captcha.code,
    });
    return;
  }
  const screening = classifyQuoteSubmission(parsed.data);
  if (screening.isVendorSolicitation) {
    req.log.info(
      {
        projectType: parsed.data.projectType,
        pageSource: parsed.data.pageSource ?? null,
        reason: screening.reason,
      },
      "Quote submission filtered as vendor solicitation",
    );
    res.status(202).json({ accepted: true, filtered: true });
    return;
  }
  const { captchaToken: _captchaToken, captchaAnswer: _captchaAnswer, ...quoteData } = parsed.data;
  const { estimatedMin, estimatedMax } = estimateQuote(quoteData as any);
  const { quote, order } = await db.transaction(async (tx) => {
    const [quote] = await tx
      .insert(quotesTable)
      .values({
        ...quoteData,
        smsConsent: quoteData.smsConsent === true,
        smsConsentAt: quoteData.smsConsent === true ? new Date() : null,
        smsConsentSource: quoteData.smsConsent === true ? "quote-form" : null,
        smsConsentVersion: quoteData.smsConsent === true ? "2026-08-17" : null,
        estimatedMin,
        estimatedMax,
      })
      .returning();
    const [order] = await tx
      .insert(ordersTable)
      .values({
        orderNumber: createOrderNumber(),
        quoteId: quote.id,
        customerName: quote.customerName,
        customerEmail: quote.customerEmail,
        customerPhone: quote.customerPhone,
        smsConsent: quote.smsConsent,
        smsConsentAt: quote.smsConsentAt,
        smsConsentSource: quote.smsConsentSource,
        smsConsentVersion: quote.smsConsentVersion,
        city: quote.city,
        zip: quote.zipCode,
        orderNotes: quote.notes,
        total: 0,
        subtotal: 0,
        tax: 0,
        balanceDue: 0,
        status: "quoted",
        paymentStatus: "not_applicable",
        orderType: "project",
        items: [{ name: quote.projectType, quantity: 1, unitPrice: 0 }],
        shippingStatus: "not_applicable",
      })
      .returning();
    await tx
      .update(quotesTable)
      .set({ orderId: order.id, updatedAt: new Date() })
      .where(eq(quotesTable.id, quote.id));
    return { quote, order };
  });
  const quoteWithOrder = { ...quote, orderId: order.id, orderNumber: order.orderNumber };
  const [existingCustomer] = await db
    .select()
    .from(customersTable)
    .where(eq(customersTable.email, quoteData.customerEmail));
  if (existingCustomer) {
    await db
      .update(customersTable)
      .set({
        name: quoteData.customerName,
        phone: quoteData.customerPhone ?? existingCustomer.phone,
        city: quoteData.city ?? existingCustomer.city,
        isLead: true,
        leadStatus: existingCustomer.leadStatus === "won" ? "won" : "new",
        source: existingCustomer.source ?? "quote-form",
        updatedAt: new Date(),
      })
      .where(eq(customersTable.id, existingCustomer.id));
  } else {
    await db.insert(customersTable).values({
      name: quoteData.customerName,
      email: quoteData.customerEmail,
      phone: quoteData.customerPhone ?? null,
      city: quoteData.city ?? null,
      isLead: true,
      leadStatus: "new",
      source: "quote-form",
    });
  }

  await notifyAdmin({
    type: "quote_created",
    title: "Nueva cotización",
    body: `${quote.customerName} solicitó una cotización para ${quote.projectType}${quote.city ? ` en ${quote.city}` : ""}.`,
    severity: "success",
    href: "/admin/quotes",
    entityType: "quote",
    entityId: quote.id,
    metadata: { customerEmail: quote.customerEmail, projectType: quote.projectType },
    dedupeKey: `quote:${quote.id}:created`,
  });

  let sms: Awaited<ReturnType<typeof sendSms>> | null = null;
  if (quoteData.customerPhone && quoteData.smsConsent === true && await isTwilioEnabled()) {
    await setSmsPreference(quoteData.customerPhone, {
      consentStatus: "subscribed",
      consentSource: "quote-form",
      consentVersion: "2026-08-17",
      allowResubscribe: true,
    });
    sms = await sendSms(
      quoteData.customerPhone,
      renderSmsTemplate(DEFAULT_QUOTE_SMS, {
        name: quoteData.customerName.split(/\s+/)[0],
      }),
      {
        category: "transactional",
        eventType: "quote_confirmation",
        dedupeKey: `quote:${quote.id}:confirmation`,
        metadata: { quoteId: quote.id },
      },
    );
  }

  const adminPhone = await getTwilioNotificationPhone();
  let adminSms: Awaited<ReturnType<typeof sendSms>> | null = null;
  if (adminPhone && await isTwilioEnabled()) {
    adminSms = await sendSms(
      adminPhone,
      `New quote #${quote.id}: ${quote.customerName} — ${quote.projectType}. Review in Admin → Cotizaciones.`,
      {
        category: "admin",
        eventType: "new_quote",
        dedupeKey: `quote:${quote.id}:admin-notification`,
        bypassConsent: true,
        bypassQuietHours: true,
        metadata: { quoteId: quote.id },
      },
    );
  }

  let emailNotification: { sent: boolean; messageId?: string } = { sent: false };
  try {
    const result = await sendQuoteNotificationEmail({
      ...quote,
      createdAt: quote.createdAt,
    });
    emailNotification = { sent: true, messageId: result.messageId };
    await notifyAdmin({
      type: "email_sent",
      title: "Email administrativo enviado",
      body: `La notificación de la cotización #${quote.id} se envió correctamente.`,
      severity: "success",
      href: "/admin/quotes",
      entityType: "quote",
      entityId: quote.id,
      metadata: {
        messageId: result.messageId,
        recipient: "sales@irontransformation.com",
        subject: result.subject,
        text: result.text,
      },
      dedupeKey: `quote:${quote.id}:email-notification`,
    });
  } catch (error) {
    req.log.error({ err: error, quoteId: quote.id }, "Quote notification email failed");
  }

  let customerEmailNotification: { sent: boolean; messageId?: string } = { sent: false };
  try {
    const result = await sendQuoteConfirmationEmail({
      ...quote,
      createdAt: quote.createdAt,
      idempotencyKey: `quote:${quote.id}:customer-confirmation`,
    });
    customerEmailNotification = { sent: true, messageId: result.messageId };
  } catch (error) {
    req.log.error({ err: error, quoteId: quote.id }, "Customer quote confirmation email failed");
  }

  res.status(201).json({
    ...quoteWithOrder,
    createdAt: quote.createdAt.toISOString(),
    sms,
    adminSms,
    emailNotification,
    customerEmailNotification,
  });
});

// ── Admin: list and manage quotes ─────────────────────────────────────────

router.get("/quotes", adminAuth, async (req, res): Promise<void> => {
  const query = ListQuotesQueryParams.safeParse(req.query);
  if (!query.success) {
    res.status(400).json({ error: query.error.message });
    return;
  }
  const conditions: SQL[] = [];
  if (query.data.status) conditions.push(eq(quotesTable.status, query.data.status));
  const quotes = await db
    .select({ quote: quotesTable, orderId: ordersTable.id, orderNumber: ordersTable.orderNumber })
    .from(quotesTable)
    .leftJoin(ordersTable, eq(ordersTable.quoteId, quotesTable.id))
    .where(conditions.length ? conditions[0] : undefined)
    .orderBy(quotesTable.createdAt);
  res.json(quotes.map(({ quote, orderId, orderNumber }) => ({
    ...quote,
    orderId: orderId ?? quote.orderId ?? null,
    orderNumber: orderNumber ?? null,
    createdAt: quote.createdAt.toISOString(),
  })));
});

router.get("/quotes/backup", adminAuth, async (_req, res): Promise<void> => {
  const [quotes, orders, chatConversations, chatMessages] = await Promise.all([
    db.select().from(quotesTable).orderBy(quotesTable.createdAt),
    db.select().from(ordersTable).orderBy(ordersTable.createdAt),
    db.select().from(chatConversationsTable).orderBy(chatConversationsTable.createdAt),
    db.select().from(chatMessagesTable).orderBy(chatMessagesTable.createdAt),
  ]);

  const generatedAt = new Date().toISOString();
  const fileDate = generatedAt.slice(0, 19).replace(/[T:]/g, "-");
  res.setHeader("Content-Disposition", `attachment; filename="iron-transformation-quotes-backup-${fileDate}.json"`);
  res.json({
    backupVersion: 1,
    generatedAt,
    quotes,
    orders,
    chatConversations,
    chatMessages,
  });
});

router.patch("/quotes/:id", adminAuth, async (req, res): Promise<void> => {
  const params = UpdateQuoteParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const parsed = UpdateQuoteBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const existingStatus = parsed.data.status;
  const shouldMarkReviewed = existingStatus === "reviewed"
    || existingStatus === "accepted"
    || existingStatus === "rejected";
  const adminSession = shouldMarkReviewed ? await getAdminSession(req) : null;
  const reviewedBy = adminSession?.kind === "admin"
    ? adminSession.account.name
    : adminSession?.kind === "master"
      ? "Master admin"
      : null;
  const [quote] = await db
    .update(quotesTable)
    .set({
      ...parsed.data,
      ...(shouldMarkReviewed
        ? { reviewedAt: new Date(), reviewedBy }
        : {}),
      updatedAt: new Date(),
    })
    .where(eq(quotesTable.id, params.data.id))
    .returning();
  if (!quote) {
    res.status(404).json({ error: "Quote not found" });
    return;
  }
  res.json({ ...quote, createdAt: quote.createdAt.toISOString() });
});

router.post("/quotes/:id/review-email", adminAuth, async (req, res): Promise<void> => {
  const params = UpdateQuoteParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const parsed = reviewEmailSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [quote] = await db
    .select()
    .from(quotesTable)
    .where(eq(quotesTable.id, params.data.id))
    .limit(1);
  if (!quote) {
    res.status(404).json({ error: "Quote not found" });
    return;
  }

  try {
    const result = await sendQuoteReviewEmail({
      customerName: quote.customerName,
      customerEmail: quote.customerEmail,
      projectType: quote.projectType,
      language: parsed.data.language,
      subject: parsed.data.subject,
      message: parsed.data.message,
    });
    const adminSession = await getAdminSession(req);
    const reviewedBy = adminSession?.kind === "admin"
      ? adminSession.account.name
      : adminSession?.kind === "master"
        ? "Master admin"
        : null;
    await db
      .update(quotesTable)
      .set({
        status: quote.status === "pending" || quote.status === "chat-lead" ? "reviewed" : quote.status,
        reviewedAt: quote.reviewedAt ?? new Date(),
        reviewedBy: quote.reviewedBy ?? reviewedBy,
        updatedAt: new Date(),
      })
      .where(eq(quotesTable.id, quote.id));
    res.json({ sent: true, messageId: result.messageId });
  } catch (error) {
    req.log.error({ err: error, quoteId: quote.id }, "Quote review email failed");
    res.status(503).json({ error: "No se pudo enviar el correo de revisión. Revisa la configuración de email e inténtalo de nuevo." });
  }
});

export default router;
