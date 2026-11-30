import { and, eq, inArray, sql } from "drizzle-orm";
import {
  db,
  marketingCampaignRecipientsTable,
  marketingCampaignsTable,
  marketingContactsTable,
  marketingLeadRadarEventsTable,
  marketingTemplatesTable,
} from "@workspace/db";
import {
  emailConfigReady,
  getEmailConfig,
  getEmailConfigIssue,
  getEmailOpenToken,
  getResendDomainStatus,
  getUnsubscribeToken,
  sendMarketingEmail,
  type ResendDomainStatus,
} from "./emailMarketing";
import { notifyAdmin } from "./adminNotifications";
import { getAutomationReadiness } from "./marketingAutomationRules";
import {
  LEAD_RADAR_DAILY_LIMIT,
  getLeadRadarQueueDate,
  getLeadRadarSendBlockReason,
  type DeliverabilityStatus,
} from "./leadRadarRules";

export function getEmailReadiness(
  config: Awaited<ReturnType<typeof getEmailConfig>>,
  domainStatus?: ResendDomainStatus,
) {
  return getAutomationReadiness({
    provider: config.provider,
    configured: emailConfigReady(config),
    configIssue: getEmailConfigIssue(config),
    domainStatus: domainStatus?.status,
    domainMessage: domainStatus?.message,
    testAccepted: Boolean(config.testAcceptedAt),
    siteUrl: config.siteUrl,
  });
}

export async function sendMarketingCampaign(campaignId: number) {
  let [campaign] = await db
    .select()
    .from(marketingCampaignsTable)
    .where(eq(marketingCampaignsTable.id, campaignId));
  if (!campaign) throw new Error("Campaign not found.");
  if (!campaign.subject.trim() || !campaign.htmlBody.trim()) throw new Error("Prepara el asunto y el contenido de la campaña antes de enviar.");
  if (campaign.status === "sending") throw new Error("This campaign is already sending.");
  if (campaign.status === "sent") throw new Error("This campaign has already been sent.");
  if (campaign.status !== "draft" && campaign.status !== "failed") {
    throw new Error("This campaign is not available to send.");
  }

  const config = await getEmailConfig();
  const domainStatus = config.provider === "resend" ? await getResendDomainStatus(config.domain) : undefined;
  const readiness = getEmailReadiness(config, domainStatus);
  if (!readiness.ready) throw new Error(readiness.missing.join(" "));

  const siteUrl = config.siteUrl!;
  const businessAddressFooter = config.businessAddress
    ? `<p>Iron Transformation · ${config.businessAddress}</p>`
    : "";
  const businessAddressText = config.businessAddress
    ? `\n\nIron Transformation · ${config.businessAddress}`
    : "";

  const prepared = await db.transaction(async (tx) => {
  // Share a row lock with audience edits so removed contacts cannot slip into a send.
  const [freshCampaign] = await tx.select().from(marketingCampaignsTable)
    .where(eq(marketingCampaignsTable.id, campaignId)).for("update");
  if (!freshCampaign || !["draft", "failed"].includes(freshCampaign.status)) {
    throw new Error("This campaign was already claimed by another send request.");
  }
  if (!freshCampaign.subject.trim() || !freshCampaign.htmlBody.trim()) throw new Error("Prepara el asunto y el contenido de la campaña antes de enviar.");
  const savedRecipients = await tx
    .select({
      contactId: marketingCampaignRecipientsTable.contactId,
      status: marketingCampaignRecipientsTable.status,
    })
    .from(marketingCampaignRecipientsTable)
    .where(eq(marketingCampaignRecipientsTable.campaignId, campaignId));
  if (!savedRecipients.length) {
    throw new Error("This campaign has no saved recipients.");
  }
  const savedContactIds = [...new Set(
    savedRecipients
      .filter((recipient) => !["sent", "delivered", "bounced", "complained"].includes(recipient.status))
      .map((recipient) => recipient.contactId),
  )];
  if (!savedContactIds.length) {
    return { campaign: freshCampaign, contacts: [] };
  }
  const contacts = await tx
    .select()
    .from(marketingContactsTable)
    .where(and(
      eq(marketingContactsTable.isActive, true),
      eq(marketingContactsTable.consentStatus, "subscribed"),
      sql`${marketingContactsTable.deliverabilityStatus} <> 'bounced'`,
      inArray(marketingContactsTable.id, savedContactIds),
    ));

  if (!contacts.length) {
    const alreadySent = savedRecipients.some((recipient) => recipient.status === "sent");
    if (alreadySent) {
      return { campaign: freshCampaign, contacts: [] };
    }
    throw new Error("No subscribed contacts are eligible for this campaign.");
  }

  const [claimedCampaign] = await tx.update(marketingCampaignsTable).set({
    status: "sending",
    totalRecipients: savedRecipients.length,
    updatedAt: new Date(),
  }).where(and(
    eq(marketingCampaignsTable.id, campaignId),
    eq(marketingCampaignsTable.status, freshCampaign.status),
  )).returning({ id: marketingCampaignsTable.id });
  if (!claimedCampaign) {
    throw new Error("This campaign was already claimed by another send request.");
  }
  return { campaign: freshCampaign, contacts };
  });
  campaign = prepared.campaign;
  const contacts = prepared.contacts;
  if (!contacts.length) return { campaign, sent: 0, failed: 0, contactsCount: 0 };

  let sent = 0;
  let failed = 0;
  for (const contact of contacts) {
    try {
      const unsubscribeUrl = `${siteUrl.replace(/\/$/, "")}/api/email-marketing/unsubscribe/${getUnsubscribeToken(contact.email)}`;
      const openUrl = `${siteUrl.replace(/\/$/, "")}/api/email-marketing/open/${campaignId}/${contact.id}/${getEmailOpenToken(campaignId, contact.id)}`;
      const html = `${campaign.htmlBody
        .replaceAll("{{site_url}}", siteUrl.replace(/\/$/, ""))
        .replaceAll("{{unsubscribe_url}}", unsubscribeUrl)}
        <div style="font-family:Arial,sans-serif;font-size:12px;line-height:1.6;color:#666;max-width:640px;margin:24px auto;border-top:1px solid #ddd;padding-top:16px">
          ${businessAddressFooter}
          <p><a href="${unsubscribeUrl}">Unsubscribe from marketing emails</a></p>
          <img src="${openUrl}" width="1" height="1" alt="" style="display:block;width:1px;height:1px;border:0" />
        </div>`;
      const text = `${(campaign.textBody || "")
        .replaceAll("{{site_url}}", siteUrl.replace(/\/$/, ""))
        .replaceAll("{{unsubscribe_url}}", unsubscribeUrl)}${businessAddressText}\nUnsubscribe: ${unsubscribeUrl}`;
      const result = await sendMarketingEmail({
        to: contact.email,
        recipientName: contact.name,
        subject: campaign.subject,
        html,
        text,
        idempotencyKey: `marketing-campaign:${campaignId}:contact:${contact.id}`,
      });
      const sentAt = new Date();
      const updatedRecipient = await db.update(marketingCampaignRecipientsTable).set({
        status: "sent",
        providerMessageId: result.messageId,
        sentAt,
        error: null,
      }).where(and(
        eq(marketingCampaignRecipientsTable.campaignId, campaignId),
        eq(marketingCampaignRecipientsTable.contactId, contact.id),
      )).returning({ id: marketingCampaignRecipientsTable.id });
      if (!updatedRecipient.length) {
        await db.insert(marketingCampaignRecipientsTable).values({
          campaignId,
          contactId: contact.id,
          status: "sent",
          providerMessageId: result.messageId,
          sentAt,
        });
      }
      sent++;
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "Send failed";
      await db.update(marketingCampaignRecipientsTable).set({
        status: "failed",
        error: errorMessage,
      }).where(and(
        eq(marketingCampaignRecipientsTable.campaignId, campaignId),
        eq(marketingCampaignRecipientsTable.contactId, contact.id),
      ));
      failed++;
    }
  }

  const [{ deliveredCount, failedCount }] = await db.select({
    deliveredCount: sql<number>`count(*) FILTER (WHERE ${marketingCampaignRecipientsTable.status} = 'delivered')`,
    failedCount: sql<number>`count(*) FILTER (WHERE ${marketingCampaignRecipientsTable.status} IN ('bounced', 'complained', 'failed'))`,
  }).from(marketingCampaignRecipientsTable)
    .where(eq(marketingCampaignRecipientsTable.campaignId, campaignId));
  const [updated] = await db.update(marketingCampaignsTable).set({
    status: failed ? (sent ? "sent" : "failed") : "sent",
    sentAt: new Date(),
    deliveredCount: Number(deliveredCount ?? 0),
    failedCount: Number(failedCount ?? 0),
    updatedAt: new Date(),
  }).where(eq(marketingCampaignsTable.id, campaignId)).returning();

  await notifyAdmin({
    type: failed ? "email_campaign_partial" : "email_campaign_sent",
    title: failed ? "Campaña de email con incidencias" : "Campaña de email enviada",
    body: `La campaña “${campaign.name}” terminó: ${sent} enviados${failed ? ` y ${failed} fallidos` : ""}.`,
    severity: failed && !sent ? "error" : failed ? "warning" : "success",
    href: "/admin/email-marketing",
    entityType: "marketing_campaign",
    entityId: campaignId,
    metadata: { sent, failed, totalRecipients: contacts.length },
    dedupeKey: `email-campaign:${campaignId}:${updated?.sentAt?.toISOString() ?? Date.now()}`,
  });

  return { campaign: updated ?? campaign, sent, failed, contactsCount: contacts.length };
}

function escapeHtml(value: unknown): string {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function renderLeadRadarMessage(
  contact: {
    email: string;
    name: string | null;
    company: string | null;
    city: string | null;
    sourceUrl: string | null;
  },
  template: {
    subject: string;
    htmlBody: string;
    textBody: string | null;
  },
  siteUrl: string,
  businessAddress?: string,
) {
  const unsubscribeUrl = `${siteUrl.replace(/\/$/, "")}/api/email-marketing/unsubscribe/${getUnsubscribeToken(contact.email)}`;
  const values = {
    site_url: siteUrl.replace(/\/$/, ""),
    unsubscribe_url: unsubscribeUrl,
    contact_name: contact.name || "there",
    company: contact.company || "your team",
    city: contact.city || "Florida",
    source_url: contact.sourceUrl || siteUrl,
  };
  const replaceTokens = (body: string, escapeValues: boolean) =>
    Object.entries(values).reduce(
      (result, [key, value]) => result.replaceAll(`{{${key}}}`, escapeValues ? escapeHtml(value) : value),
      body,
    );
  const businessAddressFooter = businessAddress
    ? `<p>Iron Transformation · ${escapeHtml(businessAddress)}</p>`
    : "";
  const businessAddressText = businessAddress
    ? `\n\nIron Transformation · ${businessAddress}`
    : "";
  const html = `${replaceTokens(template.htmlBody, true)}
    <div style="font-family:Arial,sans-serif;font-size:12px;line-height:1.6;color:#666;max-width:640px;margin:24px auto;border-top:1px solid #ddd;padding-top:16px">
      ${businessAddressFooter}
      <p><a href="${escapeHtml(unsubscribeUrl)}">Unsubscribe from marketing emails</a></p>
    </div>`;
  const text = `${replaceTokens(template.textBody || "", false)}${businessAddressText}\nUnsubscribe: ${unsubscribeUrl}`;
  return {
    subject: replaceTokens(template.subject, false),
    html,
    text,
    unsubscribeUrl,
  };
}

export async function getLeadRadarMessagePreview(contactId: number, templateId: number) {
  const [contact] = await db.select({
    id: marketingContactsTable.id,
    email: marketingContactsTable.email,
    name: marketingContactsTable.name,
    company: marketingContactsTable.company,
    city: marketingContactsTable.city,
    sourceUrl: marketingContactsTable.sourceUrl,
  }).from(marketingContactsTable).where(eq(marketingContactsTable.id, contactId));
  if (!contact) throw new Error("Prospect not found.");

  const [template] = await db.select({
    id: marketingTemplatesTable.id,
    name: marketingTemplatesTable.name,
    subject: marketingTemplatesTable.subject,
    htmlBody: marketingTemplatesTable.htmlBody,
    textBody: marketingTemplatesTable.textBody,
  }).from(marketingTemplatesTable).where(eq(marketingTemplatesTable.id, templateId));
  if (!template) throw new Error("Template not found.");

  const config = await getEmailConfig();
  const message = renderLeadRadarMessage(
    contact,
    template,
    config.siteUrl || "https://irontransformation.com",
    config.businessAddress,
  );
  return {
    contact,
    template: { id: template.id, name: template.name },
    ...message,
  };
}

function isBounceLikeError(message: string): boolean {
  return /(bounce|bounced|invalid recipient|mailbox unavailable|user unknown|address rejected|recipient rejected|no such user)/i.test(message);
}

export async function sendLeadRadarOutreach(contactId: number, templateId: number) {
  const [contact] = await db.select().from(marketingContactsTable).where(eq(marketingContactsTable.id, contactId));
  if (!contact) throw new Error("Prospect not found.");

  const blockReason = getLeadRadarSendBlockReason(contact);
  if (blockReason) throw new Error(blockReason);

  const config = await getEmailConfig();
  const domainStatus = config.provider === "resend" ? await getResendDomainStatus(config.domain) : undefined;
  const readiness = getEmailReadiness(config, domainStatus);
  if (!readiness.ready) throw new Error(readiness.missing.join(" "));

  const [template] = await db.select().from(marketingTemplatesTable).where(eq(marketingTemplatesTable.id, templateId));
  if (!template) throw new Error("Template not found.");

  const message = renderLeadRadarMessage(
    contact,
    template,
    config.siteUrl || "https://irontransformation.com",
    config.businessAddress,
  );
  let result: { messageId: string };
  try {
    result = await sendMarketingEmail({
      to: contact.email,
      recipientName: contact.name,
      subject: message.subject,
      html: message.html,
      text: message.text,
      idempotencyKey: `lead-radar:${contact.id}:${getLeadRadarQueueDate()}`,
    });
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : "Outreach failed.";
    const bounced = isBounceLikeError(errorMessage);
    const failedAt = new Date();
    await db.update(marketingContactsTable).set({
      ...(bounced ? {
        deliverabilityStatus: "bounced" satisfies DeliverabilityStatus,
        bouncedAt: failedAt,
        radarStatus: "do_not_contact",
      } : {}),
      updatedAt: failedAt,
    }).where(eq(marketingContactsTable.id, contactId));
    await db.insert(marketingLeadRadarEventsTable).values({
      contactId,
      eventType: "outreach_failed",
      fromStatus: contact.radarStatus,
      toStatus: bounced ? "do_not_contact" : contact.radarStatus,
      subject: message.subject,
      error: errorMessage,
      createdAt: failedAt,
    });
    throw error;
  }

  const contactedAt = new Date();
  const [updated] = await db.update(marketingContactsTable).set({
    radarStatus: "contacted",
    lastContactedAt: contactedAt,
    deliverabilityStatus: contact.deliverabilityStatus === "unknown" ? "deliverable" : contact.deliverabilityStatus,
    updatedAt: contactedAt,
  }).where(eq(marketingContactsTable.id, contactId)).returning();
  await db.insert(marketingLeadRadarEventsTable).values({
    contactId,
    eventType: "outreach_sent",
    fromStatus: contact.radarStatus,
    toStatus: "contacted",
    subject: message.subject,
    providerMessageId: result.messageId,
    createdAt: contactedAt,
  });
  await notifyAdmin({
    type: "lead_radar_outreach_sent",
    title: "Outreach de Lead Radar enviado",
    body: `Se envió un mensaje a ${contact.company || contact.email}.`,
    severity: "success",
    href: "/admin/email-marketing",
    entityType: "marketing_contact",
    entityId: contactId,
    metadata: { messageId: result.messageId },
    dedupeKey: `lead-radar-outreach:${contactId}:${contactedAt.toISOString()}`,
  });

  return {
    contact: updated ?? contact,
    messageId: result.messageId,
    subject: message.subject,
    contactedAt,
  };
}

function isLeadRadarBlockMessage(message: string) {
  return message === "Prospect not found."
    || message.startsWith("El contacto está")
    || message.startsWith("El contacto se")
    || message.startsWith("El proveedor marcó")
    || message.startsWith("El prospecto debe")
    || message.startsWith("Este contacto ya");
}

export async function sendLeadRadarOutreachBatch(contactIds: number[], templateId: number) {
  const uniqueContactIds = [...new Set(contactIds)];
  if (!uniqueContactIds.length) throw new Error("Select at least one Lead Radar prospect.");
  if (uniqueContactIds.length > LEAD_RADAR_DAILY_LIMIT) {
    throw new Error(`Lead Radar group sends are limited to ${LEAD_RADAR_DAILY_LIMIT} contacts.`);
  }

  const [template] = await db.select({ id: marketingTemplatesTable.id })
    .from(marketingTemplatesTable)
    .where(eq(marketingTemplatesTable.id, templateId));
  if (!template) throw new Error("Template not found.");

  const config = await getEmailConfig();
  const domainStatus = config.provider === "resend" ? await getResendDomainStatus(config.domain) : undefined;
  const readiness = getEmailReadiness(config, domainStatus);
  if (!readiness.ready) throw new Error(readiness.missing.join(" "));

  const contacts = await db.select({
    id: marketingContactsTable.id,
    email: marketingContactsTable.email,
    name: marketingContactsTable.name,
    source: marketingContactsTable.source,
    isActive: marketingContactsTable.isActive,
    consentStatus: marketingContactsTable.consentStatus,
    radarStatus: marketingContactsTable.radarStatus,
    deliverabilityStatus: marketingContactsTable.deliverabilityStatus,
    lastContactedAt: marketingContactsTable.lastContactedAt,
  }).from(marketingContactsTable).where(inArray(marketingContactsTable.id, uniqueContactIds));
  const contactsById = new Map(contacts.map((contact) => [contact.id, contact]));
  const results: Array<{
    contactId: number;
    email?: string;
    status: "sent" | "blocked" | "failed";
    subject?: string;
    message?: string;
  }> = [];

  for (const contactId of uniqueContactIds) {
    const contact = contactsById.get(contactId);
    if (!contact || contact.source !== "public-b2b-prospect") {
      results.push({ contactId, status: "blocked", message: "El contacto no pertenece a la cola de Lead Radar." });
      continue;
    }
    const blockReason = getLeadRadarSendBlockReason(contact);
    if (blockReason) {
      results.push({ contactId, email: contact.email, status: "blocked", message: blockReason });
      continue;
    }
    try {
      const result = await sendLeadRadarOutreach(contactId, templateId);
      results.push({ contactId, email: contact.email, status: "sent", subject: result.subject });
    } catch (error) {
      const message = error instanceof Error ? error.message : "Outreach failed.";
      results.push({
        contactId,
        email: contact.email,
        status: isLeadRadarBlockMessage(message) ? "blocked" : "failed",
        message,
      });
    }
  }

  const sentCount = results.filter((result) => result.status === "sent").length;
  const blockedCount = results.filter((result) => result.status === "blocked").length;
  const failedCount = results.filter((result) => result.status === "failed").length;
  return {
    action: "send",
    selectedCount: uniqueContactIds.length,
    sentCount,
    blockedCount,
    failedCount,
    results,
  };
}