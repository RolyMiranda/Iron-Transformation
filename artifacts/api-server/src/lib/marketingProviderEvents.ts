import { and, desc, eq, gte, inArray, sql } from "drizzle-orm";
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
import {
  getMarketingProviderEventKind,
  isRecentMarketingSend,
  normalizeReplyAddress,
  type MarketingProviderEventKind,
} from "./marketingProviderEventRules";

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
    from?: string;
    [key: string]: unknown;
  };
};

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
  const eventKind = getMarketingProviderEventKind(normalizedType);
  if (!eventKind) return { accepted: true, duplicate: false, supported: false, matched: false };

  const messageId = providerMessageId(payload);
  const now = new Date();
  const reason = eventReason(payload);
  const subject = eventSubject(payload);
  const outcome = await db.transaction(async (tx) => {
    const [record] = await tx.insert(marketingEmailProviderEventsTable).values({
      providerEventId,
      eventType: normalizedType,
      providerMessageId: messageId,
    }).onConflictDoNothing({ target: marketingEmailProviderEventsTable.providerEventId }).returning();

    const isDuplicate = !record;
    if (!messageId) {
      return { result: { accepted: true, duplicate: isDuplicate, supported: true, matched: false } };
    }

    const [quote] = await tx.select({
      id: quotesTable.id,
      salesEmailMessageId: quotesTable.salesEmailMessageId,
    }).from(quotesTable).where(eq(quotesTable.salesEmailMessageId, messageId)).limit(1);
    if (quote) {
      const delivered = eventKind === "delivered";
      await tx.update(quotesTable).set({
        salesEmailStatus: delivered ? "delivered" : "failed",
        salesEmailDeliveredAt: delivered ? now : null,
        salesEmailError: delivered ? null : (reason ?? `Resend reportó el evento ${normalizedType}.`),
        updatedAt: now,
      }).where(eq(quotesTable.id, quote.id));
      return {
        result: { accepted: true, duplicate: isDuplicate, supported: true, matched: true, quoteId: quote.id, eventKind },
        ...(delivered ? {} : {
          notification: {
            type: "quote_email_failed",
            title: "No se entregó el aviso de una cotización",
            body: `Resend reportó un problema con el aviso de la cotización #${quote.id}. Revisa y reenvíalo desde Cotizaciones.`,
            severity: "error" as const,
            href: `/admin/quotes?quoteId=${quote.id}`,
            entityType: "quote",
            entityId: quote.id,
            metadata: { providerEventId, providerMessageId: messageId, reason },
            dedupeKey: `quote:${quote.id}:sales-email:${providerEventId}`,
          },
        }),
      };
    }

    if (eventKind === "replied") {
      const sender = normalizeReplyAddress(payload.data?.from);
      if (!sender) return { result: { accepted: true, duplicate: isDuplicate, supported: true, matched: false } };
      const [contact] = await tx.select().from(marketingContactsTable)
        .where(sql`lower(trim(${marketingContactsTable.email})) = ${sender}`)
        .limit(1);
      if (!contact) return { result: { accepted: true, duplicate: isDuplicate, supported: true, matched: false } };
      const [previousReply] = isDuplicate
        ? await tx.select({ id: marketingLeadRadarEventsTable.id })
          .from(marketingLeadRadarEventsTable)
          .where(and(
            eq(marketingLeadRadarEventsTable.contactId, contact.id),
            eq(marketingLeadRadarEventsTable.eventType, "provider_replied"),
            eq(marketingLeadRadarEventsTable.providerMessageId, messageId),
          ))
          .limit(1)
        : [];

      const cutoff = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000);
      const [recipientCandidate] = await tx.select({
        id: marketingCampaignRecipientsTable.id,
        campaignId: marketingCampaignRecipientsTable.campaignId,
        sentAt: marketingCampaignRecipientsTable.sentAt,
      }).from(marketingCampaignRecipientsTable).where(and(
        eq(marketingCampaignRecipientsTable.contactId, contact.id),
        eq(marketingCampaignRecipientsTable.responseStatus, "no_response"),
        inArray(marketingCampaignRecipientsTable.status, ["sent", "delivered"]),
        gte(marketingCampaignRecipientsTable.sentAt, cutoff),
      )).orderBy(desc(marketingCampaignRecipientsTable.sentAt)).limit(1);

      const [outreach] = await tx.select({
        id: marketingLeadRadarEventsTable.id,
        createdAt: marketingLeadRadarEventsTable.createdAt,
      }).from(marketingLeadRadarEventsTable).where(and(
        eq(marketingLeadRadarEventsTable.contactId, contact.id),
        eq(marketingLeadRadarEventsTable.eventType, "outreach_sent"),
        gte(marketingLeadRadarEventsTable.createdAt, cutoff),
      )).orderBy(desc(marketingLeadRadarEventsTable.createdAt)).limit(1);

      const campaignIsNewer = Boolean(recipientCandidate?.sentAt)
        && (!outreach || recipientCandidate.sentAt!.getTime() >= outreach.createdAt.getTime());
      const hasRecentOutreach = Boolean(previousReply) || (campaignIsNewer
        ? isRecentMarketingSend(recipientCandidate!.sentAt, now)
        : isRecentMarketingSend(outreach?.createdAt ?? null, now));
      if (!hasRecentOutreach) {
        return { result: { accepted: true, duplicate: isDuplicate, supported: true, matched: false } };
      }

      if (campaignIsNewer && recipientCandidate) {
        await tx.update(marketingCampaignRecipientsTable).set({
          responseStatus: "replied",
          respondedAt: now,
          responseNote: null,
          followUpDate: null,
        }).where(and(
          eq(marketingCampaignRecipientsTable.id, recipientCandidate.id),
          eq(marketingCampaignRecipientsTable.responseStatus, "no_response"),
        ));
      }
      const nextRadarStatus = contact.radarStatus === "do_not_contact" ? "do_not_contact" : "replied";
      await tx.update(marketingContactsTable).set({
        radarStatus: nextRadarStatus,
        updatedAt: now,
      }).where(eq(marketingContactsTable.id, contact.id));
      if (!isDuplicate) {
        await tx.insert(marketingLeadRadarEventsTable).values({
          contactId: contact.id,
          eventType: "provider_replied",
          fromStatus: contact.radarStatus,
          toStatus: nextRadarStatus,
          note: "Respuesta recibida; el cuerpo del correo no se almacena.",
          subject,
          providerMessageId: messageId,
          createdAt: now,
        });
      }
      return {
        result: {
          accepted: true, duplicate: isDuplicate, supported: true, matched: true,
          contactId: contact.id, campaignId: campaignIsNewer ? recipientCandidate?.campaignId ?? null : null,
          eventKind,
        },
        notification: {
          type: "marketing_email_replied",
          title: "Un contacto respondió a un correo",
          body: "Lead Radar registró la respuesta y actualizó el seguimiento del contacto.",
          severity: "info" as const,
          href: "/admin/email-marketing",
          entityType: "marketing_contact",
          entityId: contact.id,
          metadata: { providerEventId, campaignId: campaignIsNewer ? recipientCandidate?.campaignId ?? null : null },
          dedupeKey: `marketing-provider-event:${providerEventId}`,
        },
      };
    }

    const leadEvent = (await tx.select({
      contactId: marketingLeadRadarEventsTable.contactId,
      fromStatus: marketingLeadRadarEventsTable.toStatus,
    }).from(marketingLeadRadarEventsTable).where(
      eq(marketingLeadRadarEventsTable.providerMessageId, messageId),
    ).limit(1))[0];
    const recipient = (await tx.select({
      id: marketingCampaignRecipientsTable.id,
      campaignId: marketingCampaignRecipientsTable.campaignId,
      contactId: marketingCampaignRecipientsTable.contactId,
    }).from(marketingCampaignRecipientsTable).where(
      eq(marketingCampaignRecipientsTable.providerMessageId, messageId),
    ).limit(1))[0];

    const contactId = leadEvent?.contactId ?? recipient?.contactId;
    if (!contactId || eventKind === "failed") {
      return { result: { accepted: true, duplicate: isDuplicate, supported: true, matched: false } };
    }

    const [contact] = await tx.select().from(marketingContactsTable).where(
      eq(marketingContactsTable.id, contactId),
    ).limit(1);
    if (!contact) return { result: { accepted: true, duplicate: isDuplicate, supported: true, matched: false } };

    const isUnsafe = eventKind === "bounced" || eventKind === "complained";
    const nextRadarStatus = isUnsafe ? "do_not_contact" : contact.radarStatus;
    await tx.update(marketingContactsTable).set({
      ...(eventKind === "delivered" && contact.deliverabilityStatus !== "bounced" ? {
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
    if (!isDuplicate) {
      await tx.insert(marketingLeadRadarEventsTable).values({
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
    }

    if (recipient) {
      await tx.update(marketingCampaignRecipientsTable).set({
        status: eventKind === "delivered" ? "delivered" : eventKind,
        ...(eventKind === "delivered" ? { deliveredAt: now } : { bouncedAt: now, error: reason }),
      }).where(eq(marketingCampaignRecipientsTable.id, recipient.id));

      const [{ deliveredCount, failedCount }] = await tx.select({
        deliveredCount: sql<number>`count(*) FILTER (WHERE ${marketingCampaignRecipientsTable.status} = 'delivered')`,
        failedCount: sql<number>`count(*) FILTER (WHERE ${marketingCampaignRecipientsTable.status} IN ('bounced', 'complained', 'failed'))`,
      }).from(marketingCampaignRecipientsTable).where(
        eq(marketingCampaignRecipientsTable.campaignId, recipient.campaignId),
      );
      await tx.update(marketingCampaignsTable).set({
        deliveredCount: Number(deliveredCount ?? 0),
        failedCount: Number(failedCount ?? 0),
        updatedAt: now,
      }).where(eq(marketingCampaignsTable.id, recipient.campaignId));
    }

    return {
      result: {
        accepted: true, duplicate: isDuplicate, supported: true, matched: true, contactId, eventKind,
      },
      ...(!isUnsafe ? {} : {
        notification: {
          type: eventKind === "bounced" ? "marketing_email_bounced" : "marketing_email_complained",
          title: eventKind === "bounced" ? "Correo de Lead Radar rebotado" : "Queja de correo de marketing",
          body: "El proveedor marcó un contacto como no entregable; se bloquearon nuevos envíos.",
          severity: eventKind === "bounced" ? "warning" as const : "error" as const,
          href: "/admin/email-marketing",
          entityType: "marketing_contact",
          entityId: contactId,
          metadata: { providerEventId, providerMessageId: messageId, campaignId: recipient?.campaignId ?? null },
          dedupeKey: `marketing-provider-event:${providerEventId}`,
        },
      }),
    };
  });

  if ("notification" in outcome && outcome.notification) {
    await notifyAdmin(outcome.notification);
  }
  return outcome.result;
}