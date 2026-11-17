import { and, eq, sql } from "drizzle-orm";
import {
  db,
  marketingCampaignRecipientsTable,
  marketingCampaignsTable,
  marketingContactsTable,
  marketingEmailProviderEventsTable,
  marketingLeadRadarEventsTable,
  quotesTable,
} from "@workspace/db";
import { notifyAdmin } from "./adminNotifications";

type ResendWebhookPayload = {
  type?: string;
  created_at?: string;
  data?: {
    email_id?: string;
    id?: string;
    to?: string[] | string;
    subject?: string;
    reason?: string;
    bounce?: { message?: string; type?: string };
    [key: string]: unknown;
  };
};

const SUPPORTED_EVENTS = new Map([
  ["email.delivered", "delivered"],
  ["email.bounced", "bounced"],
  ["email.complained", "complained"],
  ["email.failed", "failed"],
]);

function providerMessageId(payload: ResendWebhookPayload): string | null {
  const value = payload.data?.email_id ?? payload.data?.id;
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function eventReason(payload: ResendWebhookPayload): string | null {
  const reason = payload.data?.bounce?.message ?? payload.data?.reason;
  return typeof reason === "string" && reason.trim() ? reason.trim().slice(0, 1000) : null;
}

function eventSubject(payload: ResendWebhookPayload): string | null {
  const subject = payload.data?.subject;
  return typeof subject === "string" && subject.trim() ? subject.trim().slice(0, 240) : null;
}

export async function processResendWebhookEvent(
  providerEventId: string,
  payload: ResendWebhookPayload,
) {
  const normalizedType = payload.type?.trim().toLowerCase() ?? "";
  const eventKind = SUPPORTED_EVENTS.get(normalizedType);
  if (!eventKind) return { accepted: true, duplicate: false, supported: false, matched: false };

  const messageId = providerMessageId(payload);
  const [record] = await db.insert(marketingEmailProviderEventsTable).values({
    providerEventId,
    eventType: normalizedType,
    providerMessageId: messageId,
  }).onConflictDoNothing({ target: marketingEmailProviderEventsTable.providerEventId }).returning();

  if (!record) return { accepted: true, duplicate: true, supported: true, matched: false };
  if (!messageId) return { accepted: true, duplicate: false, supported: true, matched: false };

  const now = new Date();
  const reason = eventReason(payload);
  const subject = eventSubject(payload);
  const [quote] = await db.select({
    id: quotesTable.id,
    salesEmailMessageId: quotesTable.salesEmailMessageId,
  }).from(quotesTable).where(eq(quotesTable.salesEmailMessageId, messageId)).limit(1);
  if (quote) {
    const delivered = eventKind === "delivered";
    await db.update(quotesTable).set({
      salesEmailStatus: delivered ? "delivered" : "failed",
      salesEmailDeliveredAt: delivered ? now : null,
      salesEmailError: delivered ? null : (reason ?? `Resend reportó el evento ${normalizedType}.`),
      updatedAt: now,
    }).where(eq(quotesTable.id, quote.id));
    if (!delivered) {
      await notifyAdmin({
        type: "quote_email_failed",
        title: "No se entregó el aviso de una cotización",
        body: `Resend reportó un problema con el aviso de la cotización #${quote.id}. Revisa y reenvíalo desde Cotizaciones.`,
        severity: "error",
        href: `/admin/quotes?quoteId=${quote.id}`,
        entityType: "quote",
        entityId: quote.id,
        metadata: { providerEventId, providerMessageId: messageId, reason },
        dedupeKey: `quote:${quote.id}:sales-email:${providerEventId}`,
      });
    }
    return { accepted: true, duplicate: false, supported: true, matched: true, quoteId: quote.id, eventKind };
  }
  if (eventKind === "failed") {
    return { accepted: true, duplicate: false, supported: true, matched: false };
  }
  const leadEvent = (await db.select({
    contactId: marketingLeadRadarEventsTable.contactId,
    fromStatus: marketingLeadRadarEventsTable.toStatus,
  }).from(marketingLeadRadarEventsTable).where(
    eq(marketingLeadRadarEventsTable.providerMessageId, messageId),
  ).limit(1))[0];

  const recipient = (await db.select({
    id: marketingCampaignRecipientsTable.id,
    campaignId: marketingCampaignRecipientsTable.campaignId,
    contactId: marketingCampaignRecipientsTable.contactId,
  }).from(marketingCampaignRecipientsTable).where(
    eq(marketingCampaignRecipientsTable.providerMessageId, messageId),
  ).limit(1))[0];

  const contactId = leadEvent?.contactId ?? recipient?.contactId;
  if (!contactId) return { accepted: true, duplicate: false, supported: true, matched: false };

  const [contact] = await db.select().from(marketingContactsTable).where(
    eq(marketingContactsTable.id, contactId),
  ).limit(1);
  if (!contact) return { accepted: true, duplicate: false, supported: true, matched: false };

  const isUnsafe = eventKind === "bounced" || eventKind === "complained";
  const nextRadarStatus = isUnsafe ? "do_not_contact" : contact.radarStatus;
  await db.update(marketingContactsTable).set({
    ...(eventKind === "delivered" ? {
      deliverabilityStatus: "deliverable",
      lastVerifiedAt: now,
    } : {}),
    ...(isUnsafe ? {
      deliverabilityStatus: "bounced",
      bouncedAt: now,
      radarStatus: "do_not_contact",
    } : {}),
    updatedAt: now,
  }).where(eq(marketingContactsTable.id, contactId));

  const eventType = eventKind === "delivered"
    ? "provider_delivered"
    : eventKind === "bounced"
      ? "provider_bounced"
      : "provider_complained";
  await db.insert(marketingLeadRadarEventsTable).values({
    contactId,
    eventType,
    fromStatus: contact.radarStatus,
    toStatus: nextRadarStatus,
    note: reason,
    subject,
    providerMessageId: messageId,
    error: isUnsafe ? reason : null,
    createdAt: now,
  });

  if (recipient) {
    await db.update(marketingCampaignRecipientsTable).set({
      status: eventKind === "delivered" ? "delivered" : eventKind,
      ...(eventKind === "delivered" ? { deliveredAt: now } : { bouncedAt: now, error: reason }),
    }).where(eq(marketingCampaignRecipientsTable.id, recipient.id));

    if (eventKind === "delivered") {
      const [{ count }] = await db.select({ count: sql<number>`count(*)` })
        .from(marketingCampaignRecipientsTable)
        .where(and(
          eq(marketingCampaignRecipientsTable.campaignId, recipient.campaignId),
          eq(marketingCampaignRecipientsTable.status, "delivered"),
        ));
      await db.update(marketingCampaignsTable).set({
        deliveredCount: Number(count ?? 0),
        updatedAt: now,
      }).where(eq(marketingCampaignsTable.id, recipient.campaignId));
    }
  }

  if (isUnsafe) {
    await notifyAdmin({
      type: eventKind === "bounced" ? "marketing_email_bounced" : "marketing_email_complained",
      title: eventKind === "bounced" ? "Correo de Lead Radar rebotado" : "Queja de correo de marketing",
      body: "El proveedor marcó un contacto como no entregable; se bloquearon nuevos envíos.",
      severity: eventKind === "bounced" ? "warning" : "error",
      href: "/admin/email-marketing",
      entityType: "marketing_contact",
      entityId: contactId,
      metadata: { providerEventId, providerMessageId: messageId, campaignId: recipient?.campaignId ?? null },
      dedupeKey: `marketing-provider-event:${providerEventId}`,
    });
  }

  return {
    accepted: true,
    duplicate: false,
    supported: true,
    matched: true,
    contactId,
    eventKind,
  };
}