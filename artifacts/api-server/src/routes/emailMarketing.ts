import { Router, type IRouter } from "express";
import marketingCampaignOrganizationRouter from "./marketingCampaignOrganization";
import { and, asc, desc, eq, inArray, sql } from "drizzle-orm";
import { ImportLedInquiryContactsBody, ImportLedInquiryContactsResponse } from "@workspace/api-zod";
import {
  db,
  marketingCampaignRecipientsTable,
  marketingCampaignsTable,
  marketingContactsTable,
  marketingLeadRadarEventsTable,
  marketingLeadRadarQueueTable,
  marketingTemplatesTable,
  systemSettingsTable,
} from "@workspace/db";
import { adminAuth } from "../middleware/adminAuth";
import { emailConfigReady, getEmailConfig, getEmailOpenToken, getResendAuthSource, getResendDomainStatus, getResendWebhookSecret, getUnsubscribeToken, sendMarketingEmail, verifyResendWebhookSignature, type ResendDomainStatus } from "../lib/emailMarketing";
import { PARTNER_PROSPECTS, type ProspectGroup } from "../data/partnerProspects";
import { RESEARCHED_PARTNER_PROSPECTS } from "../data/researchedPartnerProspects";
import { z } from "zod";
import { processResendWebhookEvent } from "../lib/marketingProviderEvents";
import { SERVICE_AREA_SUMMARY_EN } from "@workspace/service-area";
import {
  getEmailReadiness,
  getLeadRadarMessagePreview,
  sendLeadRadarOutreach,
  sendLeadRadarOutreachBatch,
  sendMarketingCampaign,
} from "../lib/marketingCampaignSender";
import { getMarketingAutomationOverview, saveMarketingAutomationConfig } from "../lib/marketingAutomation";
import {
  LEAD_RADAR_DAILY_LIMIT,
  getLeadRadarQueueDate,
  isLeadRadarQueueCandidate,
  selectLeadRadarQueueCandidates,
  isLeadRadarStatus,
  isDeliverabilityStatus,
} from "../lib/leadRadarRules";

const router: IRouter = Router();
router.use(marketingCampaignOrganizationRouter);
const OPEN_PIXEL = Buffer.from("R0lGODlhAQABAAD/ACwAAAAAAQABAAACADs=", "base64");

function escapeHtml(value: unknown): string {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

router.post("/email-marketing/webhooks/resend", async (req, res): Promise<void> => {
  const rawBody = (req as typeof req & { rawBody?: Buffer }).rawBody;
  const webhookSecret = await getResendWebhookSecret();
  const svixId = typeof req.headers["svix-id"] === "string" ? req.headers["svix-id"] : "";
  const svixTimestamp = typeof req.headers["svix-timestamp"] === "string" ? req.headers["svix-timestamp"] : "";
  const svixSignature = typeof req.headers["svix-signature"] === "string" ? req.headers["svix-signature"] : "";
  if (!webhookSecret || !rawBody || !svixId || !svixTimestamp || !svixSignature) {
    res.status(503).json({ error: "Resend webhook is not configured." });
    return;
  }
  if (!verifyResendWebhookSignature(rawBody, webhookSecret, svixId, svixTimestamp, svixSignature)) {
    res.status(401).json({ error: "Invalid Resend webhook signature." });
    return;
  }
  let payload: unknown;
  try {
    payload = JSON.parse(rawBody.toString("utf8"));
  } catch {
    res.status(400).json({ error: "Invalid webhook JSON." });
    return;
  }
  if (!payload || typeof payload !== "object") {
    res.status(400).json({ error: "Invalid webhook payload." });
    return;
  }
  try {
    res.json(await processResendWebhookEvent(svixId, payload as Parameters<typeof processResendWebhookEvent>[1]));
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : "Webhook processing failed." });
  }
});

const contactSchema = z.object({
  email: z.string().email(),
  name: z.string().max(160).optional().nullable(),
  company: z.string().max(200).optional().nullable(),
  phone: z.string().max(40).optional().nullable(),
  city: z.string().max(100).optional().nullable(),
  state: z.string().max(2).default("FL"),
  source: z.string().max(200).default("admin"),
  sourceUrl: z.string().url().optional().nullable(),
  researchGroup: z.enum(["builders", "contractors", "architecture_design", "other"]).default("other"),
  consentStatus: z.enum(["subscribed", "unknown", "unsubscribed"]).default("unknown"),
  consentSource: z.string().max(200).optional().nullable(),
  notes: z.string().max(2000).optional().nullable(),
});

const templateSchema = z.object({
  name: z.string().min(1).max(160),
  subject: z.string().min(1).max(240),
  preheader: z.string().max(240).optional().nullable(),
  htmlBody: z.string().min(1),
  textBody: z.string().optional().nullable(),
  category: z.string().max(80).default("general"),
});

const campaignSchema = z.object({
  name: z.string().min(1).max(160),
  subject: z.string().min(1).max(240),
  htmlBody: z.string().min(1),
  textBody: z.string().optional().nullable(),
  audience: z.enum(["subscribed", "selected"]).default("subscribed"),
  contactIds: z.array(z.number().int().positive()).max(5000).optional(),
});

const automationSchema = z.object({
  enabled: z.boolean(),
  frequency: z.enum(["daily", "every_2_days"]),
  hour: z.number().int().min(0).max(23),
  minute: z.number().int().min(0).max(59),
  timezone: z.string().min(1).max(80),
  templateId: z.number().int().positive().nullable(),
});

const leadRadarStatusSchema = z.object({
  status: z.string().refine(isLeadRadarStatus, "Invalid Lead Radar status."),
  note: z.string().max(2000).optional().nullable(),
  deliverabilityStatus: z.string().refine(isDeliverabilityStatus, "Invalid email delivery status.").optional(),
});

const leadRadarTemplateSchema = z.object({
  templateId: z.number().int().positive(),
});

const leadRadarBulkStatusSchema = z.object({
  contactIds: z.array(z.number().int().positive()).min(1).max(LEAD_RADAR_DAILY_LIMIT),
  status: z.enum(["pending", "approved", "dismissed", "do_not_contact"]),
  note: z.string().max(2000).optional().nullable(),
  deliverabilityStatus: z.enum(["unknown", "deliverable", "bounced"]).optional(),
});

const leadRadarBulkSendSchema = z.object({
  contactIds: z.array(z.number().int().positive()).min(1).max(LEAD_RADAR_DAILY_LIMIT),
  templateId: z.number().int().positive(),
});

const DEFAULT_TEMPLATES = [
  {
    name: "Iron Transformation — Brand introduction",
    subject: "A fabrication partner for the details your projects deserve",
    preheader: `Iron Transformation designs, fabricates, finishes, and installs custom ironwork. ${SERVICE_AREA_SUMMARY_EN}`,
    category: "introduction",
    htmlBody: `<div style="font-family:Arial,sans-serif;max-width:640px;margin:auto;color:#242321"><div style="background:#242321;padding:34px;color:#f4eee5"><p style="letter-spacing:3px;font-size:12px;color:#c9a66b">IRON TRANSFORMATION</p><h1 style="font-size:32px;margin:18px 0">Custom ironwork, coordinated from first idea to final installation.</h1><p style="font-size:17px;line-height:1.6">We are Iron Transformation, a Florida studio that designs, measures, fabricates, finishes, and installs custom gates, fencing, railings, iron doors, and architectural metalwork.</p></div><div style="padding:30px;background:#fff"><h2>A clear partner for the work between the drawings and the finished space.</h2><p style="line-height:1.7">We work with builders, remodelers, architects, designers, and construction teams to understand the design intent, coordinate measurements, develop the ironwork, and keep communication clear as the project moves forward.</p><p style="line-height:1.7">If a current or upcoming project could benefit from a fabrication partner, we would be glad to review a few details or plans. No pressure — just a professional conversation about fit.</p><a href="{{site_url}}" style="display:inline-block;background:#c9a66b;color:#242321;padding:14px 22px;text-decoration:none;font-weight:bold">See our work</a></div></div>`,
    textBody: "We are Iron Transformation, a Florida studio that designs, measures, fabricates, finishes, and installs custom gates, fencing, railings, iron doors, and architectural metalwork. We work with builders, remodelers, architects, designers, and construction teams. See our work at {{site_url}}.",
  },
  {
    name: "Builder partnership",
    subject: "Could Iron Transformation support an upcoming project?",
    preheader: "A practical partnership for custom gates, railings, fencing, doors, and architectural metalwork.",
    category: "builders",
    htmlBody: `<div style="font-family:Arial,sans-serif;max-width:640px;margin:auto;color:#242321;background:#f4eee5"><div style="padding:34px"><p style="letter-spacing:3px;font-size:12px;color:#9b7845">FOR BUILDERS, REMODELERS & ARCHITECTS</p><h1 style="font-size:30px">One clear process for the ironwork scope.</h1><p style="font-size:17px;line-height:1.6">Iron Transformation can support your team from design coordination and field measurement through fabrication, finish selection, delivery, and installation.</p><div style="background:#fff;padding:24px;margin:24px 0"><p><strong>Where we can help:</strong></p><p>• Review plans and design intent<br>• Coordinate site dimensions and details<br>• Fabricate custom gates, fencing, railings, and doors<br>• Align finishes with the broader material palette<br>• Communicate clearly about scope, timing, and installation</p></div><p style="line-height:1.7">If you have a project where a dependable ironwork partner would be useful, reply to this email or send us a plan set for an initial conversation.</p><a href="{{site_url}}/quote" style="display:inline-block;background:#242321;color:#fff;padding:14px 22px;text-decoration:none;font-weight:bold">Talk about a project</a></div></div>`,
    textBody: "Iron Transformation supports builders, remodelers, architects, and construction teams from design coordination and field measurement through fabrication, finish selection, delivery, and installation. If a dependable ironwork partner would be useful, reply to this email or send a plan set: {{site_url}}/quote.",
  },
  {
    name: "Plans and project conversation",
    subject: "Would a quick ironwork review help on a current project?",
    preheader: "Send a plan, scope, or a few project details and we can explore whether the fit is right.",
    category: "follow-up",
    htmlBody: `<div style="font-family:Arial,sans-serif;max-width:640px;margin:auto;color:#242321"><div style="border-top:7px solid #c9a66b;padding:32px"><p style="letter-spacing:3px;font-size:12px;color:#9b7845">IRON TRANSFORMATION</p><h1 style="font-size:30px">Let’s see if the ironwork scope is a fit.</h1><p style="font-size:17px;line-height:1.6">If you are developing a gate, railing, fence, iron door, or architectural metalwork package, we can start with a short conversation about the project, the drawings, the site, and the finish you have in mind.</p><p style="line-height:1.7">You can reply with a plan, scope, or a few photos. We will review the information and tell you honestly whether we are a good fit for the work.</p><a href="{{site_url}}/quote" style="display:inline-block;background:#242321;color:#fff;padding:14px 22px;text-decoration:none;font-weight:bold">Start a conversation</a><p style="font-size:13px;line-height:1.6;color:#666;margin-top:30px">We respect your inbox. You can unsubscribe at any time using the link below.</p></div></div>`,
    textBody: "If you are developing a gate, railing, fence, iron door, or architectural metalwork package, reply with a plan, scope, or a few photos. We will review it and tell you honestly whether Iron Transformation is a fit. Start a conversation at {{site_url}}/quote.",
  },
  {
    name: "Formal contractor partnership",
    subject: "A formal ironwork partner for your upcoming projects",
    preheader: `Custom ironwork coordination, fabrication, finishing, and installation for contractors. ${SERVICE_AREA_SUMMARY_EN}`,
    category: "contractors",
    htmlBody: `<div style="font-family:Arial,sans-serif;max-width:640px;margin:auto;color:#242321;background:#f4eee5"><div style="background:#242321;padding:28px 34px;text-align:center"><img src="{{site_url}}/logo.png" alt="Iron Transformation" width="190" style="display:inline-block;max-width:100%;height:auto;background:#fff;padding:10px"><p style="letter-spacing:3px;font-size:11px;color:#c9a66b;margin:22px 0 0">FORMAL CONTRACTOR OUTREACH</p></div><div style="padding:34px;background:#fff"><p style="font-size:12px;letter-spacing:2px;color:#9b7845;font-weight:bold">FOR CONTRACTORS & CONSTRUCTION TEAMS</p><h1 style="font-size:30px;line-height:1.2;margin:16px 0 20px">A dependable ironwork partner for your next project.</h1><p style="font-size:17px;line-height:1.7">Iron Transformation supports contractors, builders, remodelers, architects, and design teams with custom ironwork coordinated from the initial scope through fabrication and installation.</p><p style="line-height:1.7">Our studio works with the project’s design intent, field dimensions, material palette, finish requirements, and installation details so the ironwork scope is clear and aligned with the broader build.</p><div style="border-left:4px solid #c9a66b;background:#f4eee5;padding:20px 22px;margin:26px 0"><p style="margin:0 0 10px;font-weight:bold">How we can support your team</p><p style="line-height:1.7;margin:0">• Review plans, drawings, and scope<br>• Coordinate measurements and project details<br>• Fabricate custom gates, doors, railings, fencing, and architectural metalwork<br>• Coordinate finish selection, delivery, and installation</p></div><p style="line-height:1.7">If you have an upcoming project that requires a custom ironwork partner, please reply to this email or share the relevant plans and details for a professional review.</p><a href="{{site_url}}/quote" style="display:inline-block;background:#242321;color:#fff;padding:15px 24px;text-decoration:none;font-weight:bold;margin-top:8px">Discuss a project</a><p style="font-size:13px;line-height:1.6;color:#666;margin-top:30px">We respect your inbox. You can unsubscribe at any time using the link below.</p></div></div>`,
    textBody: "Iron Transformation supports contractors, builders, remodelers, architects, and design teams with custom ironwork coordinated from the initial scope through fabrication and installation. We can review plans, coordinate measurements, fabricate custom gates, doors, railings, fencing, and architectural metalwork, and coordinate finish selection, delivery, and installation. Discuss a project at {{site_url}}/quote.",
  },
];

function serializeDates<T extends Record<string, unknown>>(row: T): T {
  return Object.fromEntries(Object.entries(row).map(([key, value]) => [key, value instanceof Date ? value.toISOString() : value])) as T;
}

async function ensureDefaultTemplates() {
  const existing = await db.select({ name: marketingTemplatesTable.name }).from(marketingTemplatesTable);
  const existingNames = new Set(existing.map((template) => template.name));
  const missingTemplates = DEFAULT_TEMPLATES
    .filter((template) => !existingNames.has(template.name))
    .map((template) => ({ ...template, isSystem: true }));
  if (missingTemplates.length) {
    await db.insert(marketingTemplatesTable).values(missingTemplates);
  }
}

function inferProspectGroup(prospect: { company: string; email: string }): ProspectGroup {
  const text = `${prospect.company} ${prospect.email}`.toLowerCase();
  if (/(architect|architecture|design|interior|hok|hks)/.test(text)) return "architecture_design";
  if (/(contract|remodel|renovat|construction|builder|build)/.test(text)) return "contractors";
  return "builders";
}

async function ensurePartnerProspects() {
  const prospects = [...PARTNER_PROSPECTS, ...RESEARCHED_PARTNER_PROSPECTS];
  for (const prospect of prospects) {
    const email = prospect.email.trim().toLowerCase();
    const researchGroup = prospect.researchGroup ?? inferProspectGroup(prospect);
    const [existing] = await db.select({
      id: marketingContactsTable.id,
      researchGroup: marketingContactsTable.researchGroup,
    })
      .from(marketingContactsTable)
      .where(eq(marketingContactsTable.email, email));
    if (existing) {
      if (existing.researchGroup === "other") {
        await db.update(marketingContactsTable)
          .set({ researchGroup, updatedAt: new Date() })
          .where(eq(marketingContactsTable.id, existing.id));
      }
      continue;
    }
    await db.insert(marketingContactsTable).values({
      email,
      name: prospect.name || null,
      company: prospect.company,
      phone: prospect.phone || null,
      city: prospect.city,
      state: prospect.state,
      source: "public-b2b-prospect",
      sourceUrl: prospect.sourceUrl,
      researchGroup,
      consentStatus: "unknown",
      consentSource: "public-business-contact-import",
      notes: prospect.notes,
      isActive: true,
    });
  }
}

async function ensureLeadRadarQueue(now = new Date()) {
  const queueDate = getLeadRadarQueueDate(now);
  const [{ count }] = await db.select({ count: sql<number>`count(*)` })
    .from(marketingLeadRadarQueueTable)
    .where(eq(marketingLeadRadarQueueTable.queueDate, queueDate));
  const remaining = LEAD_RADAR_DAILY_LIMIT - Number(count ?? 0);
  if (remaining <= 0) return queueDate;

  const candidates = await db.select({
    id: marketingContactsTable.id,
    isActive: marketingContactsTable.isActive,
    source: marketingContactsTable.source,
    consentStatus: marketingContactsTable.consentStatus,
    radarStatus: marketingContactsTable.radarStatus,
    deliverabilityStatus: marketingContactsTable.deliverabilityStatus,
    lastContactedAt: marketingContactsTable.lastContactedAt,
  })
    .from(marketingContactsTable)
    .where(and(
      eq(marketingContactsTable.isActive, true),
      eq(marketingContactsTable.source, "public-b2b-prospect"),
      eq(marketingContactsTable.consentStatus, "unknown"),
      eq(marketingContactsTable.radarStatus, "pending"),
      sql`${marketingContactsTable.deliverabilityStatus} <> 'bounced'`,
      sql`NOT EXISTS (
        SELECT 1 FROM marketing_lead_radar_queue queue
        WHERE queue.contact_id = ${marketingContactsTable.id}
      )`,
    ))
    .orderBy(asc(marketingContactsTable.createdAt), asc(marketingContactsTable.id))
    .limit(remaining);

  const eligible = selectLeadRadarQueueCandidates(candidates, new Set(), remaining);
  if (eligible.length) {
    await db.insert(marketingLeadRadarQueueTable).values(
      eligible.map((candidate) => ({ queueDate, contactId: candidate.id })),
    ).onConflictDoNothing();
  }
  return queueDate;
}

async function getLeadRadarOverview(now = new Date()) {
  const queueDate = await ensureLeadRadarQueue(now);
  const queueRows = await db.select({
    queue: marketingLeadRadarQueueTable,
    contact: marketingContactsTable,
  })
    .from(marketingLeadRadarQueueTable)
    .innerJoin(marketingContactsTable, eq(marketingContactsTable.id, marketingLeadRadarQueueTable.contactId))
    .where(eq(marketingLeadRadarQueueTable.queueDate, queueDate))
    .orderBy(asc(marketingLeadRadarQueueTable.createdAt));
  const eventRows = await db.select({
    event: marketingLeadRadarEventsTable,
    contact: {
      id: marketingContactsTable.id,
      email: marketingContactsTable.email,
      name: marketingContactsTable.name,
      company: marketingContactsTable.company,
    },
  })
    .from(marketingLeadRadarEventsTable)
    .innerJoin(marketingContactsTable, eq(marketingContactsTable.id, marketingLeadRadarEventsTable.contactId))
    .orderBy(desc(marketingLeadRadarEventsTable.createdAt))
    .limit(100);

  const queue = queueRows.map(({ queue: item, contact }) => serializeDates({
    ...contact,
    queueDate: item.queueDate,
    queuedAt: item.createdAt,
  }));
  const events = eventRows.map(({ event, contact }) => serializeDates({
    ...event,
    contact,
  }));
  const counts = Object.fromEntries(
    ["pending", "approved", "dismissed", "contacted", "replied", "do_not_contact"]
      .map((status) => [status, queue.filter((contact) => contact.radarStatus === status).length]),
  );
  return { queueDate, limit: LEAD_RADAR_DAILY_LIMIT, queue, events, counts };
}

type LeadRadarContactRow = typeof marketingContactsTable.$inferSelect;

function isLeadRadarStatusBlockMessage(message: string) {
  return message.startsWith("A unsubscribed or bounced")
    || message.startsWith("A bounced contact must");
}

async function updateLeadRadarContact(
  contact: LeadRadarContactRow,
  status: string,
  note?: string | null,
  deliverabilityStatus?: string,
) {
  if (status === "approved" && (contact.consentStatus === "unsubscribed" || contact.deliverabilityStatus === "bounced")) {
    throw new Error("A unsubscribed or bounced contact cannot be approved for outreach.");
  }
  if (deliverabilityStatus === "bounced" && status !== "do_not_contact") {
    throw new Error("A bounced contact must be marked as do not contact.");
  }

  const now = new Date();
  const nextStatus = deliverabilityStatus === "bounced" ? "do_not_contact" : status;
  const [updated] = await db.update(marketingContactsTable).set({
    radarStatus: nextStatus,
    ...(nextStatus === "approved" && !contact.approvedAt ? { approvedAt: now } : {}),
    ...(deliverabilityStatus ? {
      deliverabilityStatus,
      lastVerifiedAt: now,
      bouncedAt: deliverabilityStatus === "bounced" ? now : null,
    } : {}),
    updatedAt: now,
  }).where(eq(marketingContactsTable.id, contact.id)).returning();
  await db.insert(marketingLeadRadarEventsTable).values({
    contactId: contact.id,
    eventType: "status_change",
    fromStatus: contact.radarStatus,
    toStatus: nextStatus,
    note: note || null,
    createdAt: now,
  });
  return updated;
}

router.get("/email-marketing/status", adminAuth, async (_req, res): Promise<void> => {
  const config = await getEmailConfig();
  const domainStatus = config.provider === "resend"
    ? await getResendDomainStatus(config.domain)
    : {
      status: "verified",
      domain: null,
      message: "SMTP does not use Resend domain verification.",
    } satisfies ResendDomainStatus;
  const readiness = getEmailReadiness(config, domainStatus);
  res.json({
    provider: config.provider,
    configured: emailConfigReady(config),
    ready: readiness.ready,
    testAccepted: Boolean(config.testAcceptedAt),
    missing: readiness.missing,
    domainStatus: domainStatus.status,
    domainName: domainStatus.domain,
    domainMessage: domainStatus.message,
    resendWebhookConfigured: Boolean(await getResendWebhookSecret()),
    resendAuthSource: config.provider === "resend" ? getResendAuthSource() : null,
  });
});

router.get("/email-marketing/overview", adminAuth, async (_req, res): Promise<void> => {
  await ensureDefaultTemplates();
  await ensurePartnerProspects();
  const [contacts, templates, campaigns] = await Promise.all([
    db.select().from(marketingContactsTable).orderBy(desc(marketingContactsTable.createdAt)),
    db.select().from(marketingTemplatesTable).orderBy(asc(marketingTemplatesTable.id)),
    db.select().from(marketingCampaignsTable).orderBy(desc(marketingCampaignsTable.createdAt)),
  ]);
  const config = await getEmailConfig();
  const domainStatus = config.provider === "resend" ? await getResendDomainStatus(config.domain) : {
    status: "verified",
    domain: null,
    message: "SMTP does not use Resend domain verification.",
  } satisfies ResendDomainStatus;
  const readiness = getEmailReadiness(config, domainStatus);
  const automation = await getMarketingAutomationOverview();
  const leadRadar = await getLeadRadarOverview();
  const ledFollowupEvents = await db.select({
    contactId: marketingLeadRadarEventsTable.contactId,
    createdAt: marketingLeadRadarEventsTable.createdAt,
  }).from(marketingLeadRadarEventsTable)
    .where(eq(marketingLeadRadarEventsTable.eventType, "led_inquiry_followup_sent"))
    .orderBy(desc(marketingLeadRadarEventsTable.createdAt));
  const ledFollowups = new Map<number, string>();
  for (const event of ledFollowupEvents) {
    if (!ledFollowups.has(event.contactId)) ledFollowups.set(event.contactId, event.createdAt.toISOString());
  }
  const campaignStats = await db.select({
    campaignId: marketingCampaignRecipientsTable.campaignId,
    sentCount: sql<number>`count(*) FILTER (WHERE ${marketingCampaignRecipientsTable.status} IN ('sent', 'delivered', 'bounced', 'complained'))`,
    deliveredCount: sql<number>`count(*) FILTER (WHERE ${marketingCampaignRecipientsTable.status} = 'delivered')`,
    openedCount: sql<number>`count(*) FILTER (WHERE ${marketingCampaignRecipientsTable.openedAt} IS NOT NULL AND ${marketingCampaignRecipientsTable.status} = 'delivered')`,
    repliedCount: sql<number>`count(*) FILTER (WHERE ${marketingCampaignRecipientsTable.responseStatus} <> 'no_response')`,
    interestedCount: sql<number>`count(*) FILTER (WHERE ${marketingCampaignRecipientsTable.responseStatus} = 'interested')`,
    convertedCount: sql<number>`count(*) FILTER (WHERE ${marketingCampaignRecipientsTable.responseStatus} = 'converted')`,
    noResponseCount: sql<number>`count(*) FILTER (WHERE ${marketingCampaignRecipientsTable.responseStatus} = 'no_response' AND ${marketingCampaignRecipientsTable.status} IN ('sent', 'delivered'))`,
    followUpDueCount: sql<number>`count(*) FILTER (WHERE ${marketingCampaignRecipientsTable.followUpDate} <= CURRENT_DATE AND ${marketingCampaignRecipientsTable.followUpDate} IS NOT NULL AND ${marketingCampaignRecipientsTable.responseStatus} NOT IN ('converted', 'not_interested'))`,
    bouncedCount: sql<number>`count(*) FILTER (WHERE ${marketingCampaignRecipientsTable.status} IN ('bounced', 'complained'))`,
    failedCount: sql<number>`count(*) FILTER (WHERE ${marketingCampaignRecipientsTable.status} = 'failed')`,
  })
    .from(marketingCampaignRecipientsTable)
    .groupBy(marketingCampaignRecipientsTable.campaignId);
  const campaignStatsById = new Map(campaignStats.map((stats) => [stats.campaignId, {
    sentCount: Number(stats.sentCount),
    deliveredCount: Number(stats.deliveredCount),
    openedCount: Number(stats.openedCount),
    repliedCount: Number(stats.repliedCount),
    interestedCount: Number(stats.interestedCount),
    convertedCount: Number(stats.convertedCount),
    noResponseCount: Number(stats.noResponseCount),
    followUpDueCount: Number(stats.followUpDueCount),
    bouncedCount: Number(stats.bouncedCount),
    failedCount: Number(stats.failedCount),
  }]));
  res.json({
    contacts: contacts.map(serializeDates),
    ledFollowups: Object.fromEntries(ledFollowups),
    templates: templates.map(serializeDates),
    campaigns: campaigns.map((campaign) => ({
      ...serializeDates(campaign),
      stats: campaignStatsById.get(campaign.id) ?? {
        sentCount: 0, deliveredCount: 0, openedCount: 0, repliedCount: 0,
        interestedCount: 0, convertedCount: 0, noResponseCount: 0, followUpDueCount: 0,
        bouncedCount: 0, failedCount: 0,
      },
    })),
    email: {
      provider: config.provider,
      configured: emailConfigReady(config),
      testAccepted: Boolean(config.testAcceptedAt),
      ready: readiness.ready,
      resendWebhookConfigured: Boolean(await getResendWebhookSecret()),
      missing: readiness.missing,
      domainStatus: domainStatus.status,
      domainName: domainStatus.domain,
      domainMessage: domainStatus.message,
      resendAuthSource: config.provider === "resend" ? getResendAuthSource() : null,
      fromAddress: config.fromAddress || null,
      host: config.provider === "smtp" ? (config.host || null) : "api.resend.com",
      businessAddress: config.businessAddress || null,
      siteUrl: config.siteUrl || null,
    },
    automation,
    leadRadar,
  });
});

router.get("/email-marketing/campaigns/:id/recipients", adminAuth, async (req, res): Promise<void> => {
  const id = Number(Array.isArray(req.params.id) ? req.params.id[0] : req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: "Invalid campaign id." });
    return;
  }
  const [campaign] = await db.select({ id: marketingCampaignsTable.id })
    .from(marketingCampaignsTable)
    .where(eq(marketingCampaignsTable.id, id))
    .limit(1);
  if (!campaign) {
    res.status(404).json({ error: "Campaign not found." });
    return;
  }

  const recipients = await db.select({
    contactId: marketingCampaignRecipientsTable.contactId,
    name: marketingContactsTable.name,
    email: marketingContactsTable.email,
    company: marketingContactsTable.company,
    phone: marketingContactsTable.phone,
    status: marketingCampaignRecipientsTable.status,
    consentStatus: marketingContactsTable.consentStatus,
    isActive: marketingContactsTable.isActive,
    deliverabilityStatus: marketingContactsTable.deliverabilityStatus,
    error: marketingCampaignRecipientsTable.error,
    sentAt: marketingCampaignRecipientsTable.sentAt,
    openedAt: marketingCampaignRecipientsTable.openedAt,
    lastOpenedAt: marketingCampaignRecipientsTable.lastOpenedAt,
    openCount: marketingCampaignRecipientsTable.openCount,
    responseStatus: marketingCampaignRecipientsTable.responseStatus,
    responseNote: marketingCampaignRecipientsTable.responseNote,
    respondedAt: marketingCampaignRecipientsTable.respondedAt,
    followUpDate: marketingCampaignRecipientsTable.followUpDate,
  })
    .from(marketingCampaignRecipientsTable)
    .innerJoin(marketingContactsTable, eq(marketingCampaignRecipientsTable.contactId, marketingContactsTable.id))
    .where(eq(marketingCampaignRecipientsTable.campaignId, id))
    .orderBy(asc(marketingContactsTable.name), asc(marketingContactsTable.email));

  res.json({ recipients: recipients.map(serializeDates) });
});

router.patch("/email-marketing/campaigns/:id", adminAuth, async (req, res): Promise<void> => {
  const id = Number(Array.isArray(req.params.id) ? req.params.id[0] : req.params.id);
  const parsed = campaignSchema.extend({
    contactIds: z.array(z.number().int().positive()).min(1).max(5000),
  }).safeParse(req.body);
  if (!Number.isInteger(id) || id <= 0 || !parsed.success) {
    res.status(400).json({ error: parsed.success ? "Invalid campaign id." : parsed.error.message });
    return;
  }

  const contactIds = [...new Set(parsed.data.contactIds)];
  const result = await db.transaction(async (tx) => {
    const [campaign] = await tx.select().from(marketingCampaignsTable)
      .where(eq(marketingCampaignsTable.id, id)).for("update");
    if (!campaign) return { kind: "not_found" as const };
    if (campaign.status !== "draft") return { kind: "locked" as const };

    const recipients = await tx.select({ id: marketingContactsTable.id })
      .from(marketingContactsTable)
      .where(and(
        eq(marketingContactsTable.isActive, true),
        eq(marketingContactsTable.consentStatus, "subscribed"),
        sql`${marketingContactsTable.deliverabilityStatus} <> 'bounced'`,
        inArray(marketingContactsTable.id, contactIds),
      ));
    if (recipients.length !== contactIds.length) return { kind: "ineligible" as const };

    const [updated] = await tx.update(marketingCampaignsTable).set({
      name: parsed.data.name,
      subject: parsed.data.subject,
      htmlBody: parsed.data.htmlBody,
      textBody: parsed.data.textBody ?? null,
      audience: parsed.data.audience,
      totalRecipients: recipients.length,
      updatedAt: new Date(),
    }).where(and(
      eq(marketingCampaignsTable.id, id),
      eq(marketingCampaignsTable.status, "draft"),
    )).returning();
    if (!updated) return { kind: "locked" as const };

    await tx.delete(marketingCampaignRecipientsTable)
      .where(eq(marketingCampaignRecipientsTable.campaignId, id));
    await tx.insert(marketingCampaignRecipientsTable).values(
      recipients.map((recipient) => ({ campaignId: id, contactId: recipient.id, status: "queued" })),
    );
    return { kind: "updated" as const, campaign: updated };
  });

  if (result.kind === "not_found") {
    res.status(404).json({ error: "Campaign not found." });
    return;
  }
  if (result.kind === "locked") {
    res.status(409).json({ error: "Only an unsent draft can be edited. Duplicate it to prepare a new version." });
    return;
  }
  if (result.kind === "ineligible") {
    res.status(400).json({ error: "Every saved recipient must still be active, subscribed, and not bounced." });
    return;
  }
  res.json(serializeDates(result.campaign));
});

router.post("/email-marketing/campaigns/:id/duplicate", adminAuth, async (req, res): Promise<void> => {
  const id = Number(Array.isArray(req.params.id) ? req.params.id[0] : req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: "Invalid campaign id." });
    return;
  }
  const [source] = await db.select().from(marketingCampaignsTable)
    .where(eq(marketingCampaignsTable.id, id)).limit(1);
  if (!source) {
    res.status(404).json({ error: "Campaign not found." });
    return;
  }
  const [campaign] = await db.insert(marketingCampaignsTable).values({
    name: `${source.name} (copia)`.slice(0, 160),
    subject: source.subject,
    htmlBody: source.htmlBody,
    textBody: source.textBody,
    status: "draft",
    audience: "selected",
    totalRecipients: 0,
  }).returning();
  res.status(201).json(serializeDates(campaign));
});

const campaignRecipientFollowupSchema = z.object({
  responseStatus: z.enum(["no_response", "replied", "interested", "not_interested", "converted"]),
  responseNote: z.string().max(2000).nullable().optional(),
  followUpDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
});

router.patch("/email-marketing/campaigns/:id/recipients/:contactId", adminAuth, async (req, res): Promise<void> => {
  const campaignId = Number(Array.isArray(req.params.id) ? req.params.id[0] : req.params.id);
  const contactId = Number(Array.isArray(req.params.contactId) ? req.params.contactId[0] : req.params.contactId);
  const parsed = campaignRecipientFollowupSchema.safeParse(req.body);
  if (!Number.isInteger(campaignId) || campaignId <= 0 || !Number.isInteger(contactId) || contactId <= 0 || !parsed.success) {
    res.status(400).json({ error: "Invalid recipient follow-up data." });
    return;
  }
  if (parsed.data.followUpDate && Number.isNaN(Date.parse(`${parsed.data.followUpDate}T00:00:00.000Z`))) {
    res.status(400).json({ error: "Invalid follow-up date." });
    return;
  }

  const [existing] = await db.select({
    id: marketingCampaignRecipientsTable.id,
    responseStatus: marketingCampaignRecipientsTable.responseStatus,
  }).from(marketingCampaignRecipientsTable).where(and(
    eq(marketingCampaignRecipientsTable.campaignId, campaignId),
    eq(marketingCampaignRecipientsTable.contactId, contactId),
  )).limit(1);
  if (!existing) {
    res.status(404).json({ error: "Campaign recipient not found." });
    return;
  }

  const nextStatus = parsed.data.responseStatus;
  const now = new Date();
  const [updated] = await db.update(marketingCampaignRecipientsTable).set({
    responseStatus: nextStatus,
    responseNote: parsed.data.responseNote?.trim() || null,
    followUpDate: parsed.data.followUpDate ?? null,
    respondedAt: nextStatus === "no_response"
      ? null
      : existing.responseStatus === "no_response"
        ? now
        : undefined,
  }).where(eq(marketingCampaignRecipientsTable.id, existing.id)).returning({
    responseStatus: marketingCampaignRecipientsTable.responseStatus,
    responseNote: marketingCampaignRecipientsTable.responseNote,
    respondedAt: marketingCampaignRecipientsTable.respondedAt,
    followUpDate: marketingCampaignRecipientsTable.followUpDate,
  });
  res.json(serializeDates(updated));
});

router.post("/email-marketing/led-inquiries/import", adminAuth, async (req, res): Promise<void> => {
  const parsed = ImportLedInquiryContactsBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Paste up to 100 valid name-and-email rows." });
    return;
  }
  const normalized = parsed.data.contacts.map((contact) => ({
    name: contact.name.trim(),
    email: contact.email.trim().toLowerCase(),
  }));
  if (normalized.some((contact) => !contact.name || !z.string().email().safeParse(contact.email).success)) {
    res.status(400).json({ error: "Each row needs a valid name and email address." });
    return;
  }
  const contacts = [...new Map(normalized.map((contact) => [contact.email, contact])).values()];
  const emails = contacts.map((contact) => contact.email);
  const existing = emails.length
    ? await db.select({ email: marketingContactsTable.email }).from(marketingContactsTable)
      .where(inArray(marketingContactsTable.email, emails))
    : [];
  const existingEmails = new Set(existing.map((contact) => contact.email.toLowerCase()));
  await db.insert(marketingContactsTable).values(contacts.map((contact) => ({
    ...contact,
    source: "led-inquiry-form",
    consentStatus: "unknown",
    consentSource: "admin-identified-inbound-form",
    notes: "LED form inquiry; newsletter consent is not assumed.",
    researchGroup: "other",
    isActive: true,
  }))).onConflictDoUpdate({
    target: marketingContactsTable.email,
    set: { source: "led-inquiry-form", updatedAt: new Date() },
  });
  res.json(ImportLedInquiryContactsResponse.parse({
    total: contacts.length,
    imported: contacts.filter((contact) => !existingEmails.has(contact.email)).length,
    updated: contacts.filter((contact) => existingEmails.has(contact.email)).length,
  }));
});

router.post("/email-marketing/led-inquiries/send", adminAuth, async (req, res): Promise<void> => {
  const parsed = z.object({
    contactIds: z.array(z.number().int().positive()).min(1).max(50),
  }).safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }

  const config = await getEmailConfig();
  const domainStatus = config.provider === "resend" ? await getResendDomainStatus(config.domain) : undefined;
  const readiness = getEmailReadiness(config, domainStatus);
  if (!readiness.ready) {
    res.status(400).json({ error: readiness.missing.join(" ") });
    return;
  }

  const contactIds = [...new Set(parsed.data.contactIds)];
  const contacts = await db.select().from(marketingContactsTable)
    .where(and(
      inArray(marketingContactsTable.id, contactIds),
      eq(marketingContactsTable.source, "led-inquiry-form"),
      eq(marketingContactsTable.isActive, true),
      sql`${marketingContactsTable.consentStatus} <> 'unsubscribed'`,
      sql`${marketingContactsTable.deliverabilityStatus} <> 'bounced'`,
    ));
  if (contacts.length !== contactIds.length) {
    res.status(400).json({ error: "One or more selected LED inquiry contacts are inactive, unsubscribed, bounced, or unavailable." });
    return;
  }

  const siteUrl = config.siteUrl!.replace(/\/$/, "");
  const addressFooter = config.businessAddress
    ? `<p>Iron Transformation · ${escapeHtml(config.businessAddress)}</p>`
    : "";
  const results: Array<{ contactId: number; status: "sent" | "blocked" | "failed"; message?: string }> = [];

  for (const contact of contacts) {
    const [alreadySent] = await db.select({ id: marketingLeadRadarEventsTable.id })
      .from(marketingLeadRadarEventsTable)
      .where(and(
        eq(marketingLeadRadarEventsTable.contactId, contact.id),
        eq(marketingLeadRadarEventsTable.eventType, "led_inquiry_followup_sent"),
      )).limit(1);
    if (alreadySent) {
      results.push({ contactId: contact.id, status: "blocked", message: "A follow-up was already sent." });
      continue;
    }

    const name = contact.name?.trim().split(/\s+/)[0] || "there";
    const unsubscribeUrl = `${siteUrl}/api/email-marketing/unsubscribe/${getUnsubscribeToken(contact.email)}`;
    const safeName = escapeHtml(name);
    const subject = "Let’s bring your ironwork project to life";
    const html = `<div style="font-family:Arial,sans-serif;color:#242220;line-height:1.65;max-width:640px;margin:auto">
      <p>Hi ${safeName},</p>
      <p>Thanks for reaching out to Iron Transformation. We’d love to help bring your project to life with custom ironwork designed around your home, your style, and the way you use the space.</p>
      <p>Our team can help you compare options, talk through measurements and finishes, and shape a design that feels right before you commit. Every project starts with a personal conversation and a free quote.</p>
      <p><strong>Explore the possibilities:</strong></p>
      <ul>
        <li><a href="${siteUrl}/catalog">Browse the full catalog</a></li>
        <li><a href="${siteUrl}/gates">Explore custom gates</a></li>
        <li><a href="${siteUrl}/railings">See iron railings</a></li>
        <li><a href="${siteUrl}/fencing">Explore iron fencing</a></li>
      </ul>
      <p><a href="${siteUrl}/quote">Tell us a little more and request your free quote</a></p>
      <p>Have questions or a photo to share? Just reply to this email. We’ll be happy to help you find the right direction—no pressure, just thoughtful guidance from our team.</p>
      <p>Warmly,<br/>The Iron Transformation Team</p>
      <div style="font-size:12px;color:#666;border-top:1px solid #ddd;margin-top:24px;padding-top:14px">
        ${addressFooter}<p><a href="${unsubscribeUrl}">Unsubscribe from marketing emails</a></p>
      </div>
    </div>`;
    const text = `Hi ${name},\n\nThanks for reaching out to Iron Transformation. We’d love to help bring your project to life with custom ironwork designed around your home, your style, and the way you use the space.\n\nOur team can help you compare options, talk through measurements and finishes, and shape a design that feels right before you commit. Every project starts with a personal conversation and a free quote.\n\nExplore the possibilities:\nFull catalog: ${siteUrl}/catalog\nCustom gates: ${siteUrl}/gates\nIron railings: ${siteUrl}/railings\nIron fencing: ${siteUrl}/fencing\nRequest your free quote: ${siteUrl}/quote\n\nHave questions or a photo to share? Just reply to this email. We’ll be happy to help you find the right direction—no pressure, just thoughtful guidance from our team.\n\nWarmly,\nThe Iron Transformation Team${config.businessAddress ? `\n\nIron Transformation · ${config.businessAddress}` : ""}\n\nUnsubscribe from marketing emails: ${unsubscribeUrl}`;
    try {
      const result = await sendMarketingEmail({
        to: contact.email,
        recipientName: contact.name,
        subject,
        html,
        text,
        idempotencyKey: `led-inquiry-followup:${contact.id}`,
      });
      const sentAt = new Date();
      await db.insert(marketingLeadRadarEventsTable).values({
        contactId: contact.id,
        eventType: "led_inquiry_followup_sent",
        subject,
        providerMessageId: result.messageId,
        createdAt: sentAt,
      });
      await db.update(marketingContactsTable).set({
        lastContactedAt: sentAt,
        updatedAt: sentAt,
      }).where(eq(marketingContactsTable.id, contact.id));
      results.push({ contactId: contact.id, status: "sent" });
    } catch (error) {
      results.push({
        contactId: contact.id,
        status: "failed",
        message: error instanceof Error ? error.message : "Email could not be sent.",
      });
    }
  }
  res.json({ results });
});

router.get("/email-marketing/radar", adminAuth, async (_req, res): Promise<void> => {
  res.json(await getLeadRadarOverview());
});

router.get("/email-marketing/automation", adminAuth, async (_req, res): Promise<void> => {
  res.json(await getMarketingAutomationOverview());
});

router.patch("/email-marketing/automation", adminAuth, async (req, res): Promise<void> => {
  const parsed = automationSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  try {
    const automation = await saveMarketingAutomationConfig(parsed.data);
    res.json({
      ...automation,
      nextRunAt: automation.nextRunAt?.toISOString() ?? null,
      lastRunAt: automation.lastRunAt?.toISOString() ?? null,
    });
  } catch (error) {
    res.status(400).json({ error: error instanceof Error ? error.message : "No se pudo guardar el automatismo." });
  }
});

router.get("/email-marketing/unsubscribe/:token", async (req, res): Promise<void> => {
  const token = Array.isArray(req.params.token) ? req.params.token[0] : req.params.token;
  const contacts = await db.select().from(marketingContactsTable);
  const contact = contacts.find((candidate) => getUnsubscribeToken(candidate.email) === token);
  res.setHeader("Content-Type", "text/html; charset=utf-8");
  if (!contact) {
    res.status(404).send("<h1>Link unavailable</h1><p>This unsubscribe link is no longer valid.</p>");
    return;
  }
  await db.update(marketingContactsTable).set({
    consentStatus: "unsubscribed",
    isActive: false,
    unsubscribedAt: new Date(),
    updatedAt: new Date(),
  }).where(eq(marketingContactsTable.id, contact.id));
  res.send("<h1>You are unsubscribed</h1><p>You will no longer receive marketing emails from Iron Transformation.</p>");
});

router.get("/email-marketing/open/:campaignId/:contactId/:token", async (req, res): Promise<void> => {
  res.set({
    "Content-Type": "image/gif",
    "Content-Length": String(OPEN_PIXEL.length),
    "Cache-Control": "no-store, no-cache, must-revalidate, proxy-revalidate",
    Pragma: "no-cache",
  });
  res.end(OPEN_PIXEL);

  try {
    const campaignId = Number(req.params.campaignId);
    const contactId = Number(req.params.contactId);
    if (!Number.isInteger(campaignId) || !Number.isInteger(contactId)) return;
    if (req.params.token !== getEmailOpenToken(campaignId, contactId)) return;

    const [recipient] = await db.select({
      id: marketingCampaignRecipientsTable.id,
      openedAt: marketingCampaignRecipientsTable.openedAt,
      status: marketingCampaignRecipientsTable.status,
    }).from(marketingCampaignRecipientsTable).where(and(
      eq(marketingCampaignRecipientsTable.campaignId, campaignId),
      eq(marketingCampaignRecipientsTable.contactId, contactId),
    )).limit(1);
    if (!recipient) return;
    // Opens are tracked independently: privacy proxies can fetch the pixel and
    // must never be counted as provider-confirmed delivery.
    if (!["sent", "delivered"].includes(recipient.status)) return;

    const openedAt = new Date();
    await db.update(marketingCampaignRecipientsTable).set({
      openedAt: recipient.openedAt ?? openedAt,
      lastOpenedAt: openedAt,
      openCount: sql`${marketingCampaignRecipientsTable.openCount} + 1`,
    }).where(eq(marketingCampaignRecipientsTable.id, recipient.id));

  } catch (error) {
    console.error("marketing email open tracking failed", error);
  }
});

router.post("/email-marketing/contacts", adminAuth, async (req, res): Promise<void> => {
  const parsed = contactSchema.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }
  const data = parsed.data;
  const email = data.email.trim().toLowerCase();
  if (data.consentStatus === "subscribed" && !data.consentSource?.trim()) {
    res.status(400).json({ error: "Indica el registro verificable del consentimiento antes de suscribir este contacto." });
    return;
  }
  const [existing] = await db.select().from(marketingContactsTable).where(eq(marketingContactsTable.email, email));
  if (existing) {
    res.status(409).json({ error: "A marketing contact with this email already exists." });
    return;
  }
  const [contact] = await db.insert(marketingContactsTable).values({
    ...data, email,
    name: data.name || null, company: data.company || null, phone: data.phone || null, city: data.city || null,
    sourceUrl: data.sourceUrl || null, consentSource: data.consentSource || null, notes: data.notes || null,
    consentedAt: data.consentStatus === "subscribed" ? new Date() : null,
  }).returning();
  res.status(201).json(serializeDates(contact));
});

router.post("/email-marketing/contacts/bulk-subscribe", adminAuth, async (_req, res): Promise<void> => {
  res.status(409).json({
    error: "Bulk subscription is disabled. Record verified consent for each contact before enabling marketing.",
  });
});

router.patch("/email-marketing/contacts/:id", adminAuth, async (req, res): Promise<void> => {
  const id = Number(req.params.id);
  const parsed = contactSchema.partial().safeParse(req.body);
  if (!Number.isInteger(id) || !parsed.success) { res.status(400).json({ error: "Invalid contact data." }); return; }
  const data = parsed.data;
  const [existing] = await db.select().from(marketingContactsTable)
    .where(eq(marketingContactsTable.id, id)).limit(1);
  if (!existing) { res.status(404).json({ error: "Contact not found." }); return; }
  const isNewSubscription = data.consentStatus === "subscribed" && existing.consentStatus !== "subscribed";
  if (isNewSubscription && !data.consentSource?.trim()) {
    res.status(400).json({ error: "Provide a new, verifiable consent record before subscribing this contact." });
    return;
  }
  const [contact] = await db.update(marketingContactsTable).set({
    ...data,
    email: data.email?.trim().toLowerCase(),
    consentSource: data.consentSource?.trim() || undefined,
    consentedAt: isNewSubscription ? new Date() : undefined,
    unsubscribedAt: data.consentStatus === "subscribed"
      ? (isNewSubscription ? null : undefined)
      : data.consentStatus === "unsubscribed" && existing.consentStatus !== "unsubscribed"
        ? new Date()
        : undefined,
    updatedAt: new Date(),
  }).where(eq(marketingContactsTable.id, id)).returning();
  if (!contact) { res.status(404).json({ error: "Contact not found." }); return; }
  res.json(serializeDates(contact));
});

router.patch("/email-marketing/radar/bulk", adminAuth, async (req, res): Promise<void> => {
  const parsed = leadRadarBulkStatusSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const contactIds = [...new Set(parsed.data.contactIds)];
  if (contactIds.length > LEAD_RADAR_DAILY_LIMIT) {
    res.status(400).json({ error: `Lead Radar bulk actions are limited to ${LEAD_RADAR_DAILY_LIMIT} contacts.` });
    return;
  }
  const contacts = await db.select().from(marketingContactsTable).where(inArray(marketingContactsTable.id, contactIds));
  const contactsById = new Map(contacts.map((contact) => [contact.id, contact]));
  const results: Array<{ contactId: number; email?: string; status: "updated" | "blocked" | "failed"; message?: string }> = [];

  for (const contactId of contactIds) {
    const contact = contactsById.get(contactId);
    if (!contact || contact.source !== "public-b2b-prospect") {
      results.push({ contactId, status: "blocked", message: "El contacto no pertenece a la cola de Lead Radar." });
      continue;
    }
    try {
      await updateLeadRadarContact(
        contact,
        parsed.data.status,
        parsed.data.note || "Cambio masivo desde Lead Radar.",
        parsed.data.deliverabilityStatus,
      );
      results.push({ contactId, email: contact.email, status: "updated" });
    } catch (error) {
      const message = error instanceof Error ? error.message : "No se pudo actualizar el prospecto.";
      results.push({
        contactId,
        email: contact.email,
        status: isLeadRadarStatusBlockMessage(message) ? "blocked" : "failed",
        message,
      });
    }
  }

  const updatedCount = results.filter((result) => result.status === "updated").length;
  const blockedCount = results.filter((result) => result.status === "blocked").length;
  const failedCount = results.filter((result) => result.status === "failed").length;
  res.json({
    action: "status",
    selectedCount: contactIds.length,
    updatedCount,
    blockedCount,
    failedCount,
    results,
  });
});

router.patch("/email-marketing/radar/:id", adminAuth, async (req, res): Promise<void> => {
  const id = Number(req.params.id);
  const parsed = leadRadarStatusSchema.safeParse(req.body);
  if (!Number.isInteger(id) || !parsed.success) {
    res.status(400).json({ error: parsed.success ? "Invalid prospect id." : parsed.error.message });
    return;
  }

  const [contact] = await db.select().from(marketingContactsTable).where(and(
    eq(marketingContactsTable.id, id),
    eq(marketingContactsTable.source, "public-b2b-prospect"),
  ));
  if (!contact) {
    res.status(404).json({ error: "Prospect not found." });
    return;
  }
  const { status, note, deliverabilityStatus } = parsed.data;
  if (status === "approved" && (contact.consentStatus === "unsubscribed" || contact.deliverabilityStatus === "bounced")) {
    res.status(400).json({ error: "A unsubscribed or bounced contact cannot be approved for outreach." });
    return;
  }
  if (deliverabilityStatus === "bounced" && status !== "do_not_contact") {
    res.status(400).json({ error: "A bounced contact must be marked as do not contact." });
    return;
  }

  const updated = await updateLeadRadarContact(contact, status, note, deliverabilityStatus);
  res.json(serializeDates(updated));
});

router.post("/email-marketing/radar/:id/preview", adminAuth, async (req, res): Promise<void> => {
  const id = Number(req.params.id);
  const parsed = leadRadarTemplateSchema.safeParse(req.body);
  if (!Number.isInteger(id) || !parsed.success) {
    res.status(400).json({ error: parsed.success ? "Invalid prospect id." : parsed.error.message });
    return;
  }
  try {
    res.json(await getLeadRadarMessagePreview(id, parsed.data.templateId));
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not preview outreach.";
    res.status(message === "Prospect not found." || message === "Template not found." ? 404 : 400).json({ error: message });
  }
});

router.post("/email-marketing/radar/bulk-send", adminAuth, async (req, res): Promise<void> => {
  const parsed = leadRadarBulkSendSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const contactIds = [...new Set(parsed.data.contactIds)];
  if (contactIds.length > LEAD_RADAR_DAILY_LIMIT) {
    res.status(400).json({ error: `Lead Radar bulk sends are limited to ${LEAD_RADAR_DAILY_LIMIT} contacts.` });
    return;
  }
  try {
    res.json(await sendLeadRadarOutreachBatch(contactIds, parsed.data.templateId));
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not send Lead Radar group.";
    res.status(message === "Template not found." ? 404 : 400).json({ error: message });
  }
});

router.post("/email-marketing/radar/:id/send", adminAuth, async (req, res): Promise<void> => {
  const id = Number(req.params.id);
  const parsed = leadRadarTemplateSchema.safeParse(req.body);
  if (!Number.isInteger(id) || !parsed.success) {
    res.status(400).json({ error: parsed.success ? "Invalid prospect id." : parsed.error.message });
    return;
  }
  try {
    res.json(await sendLeadRadarOutreach(id, parsed.data.templateId));
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not send outreach.";
    res.status(message === "Prospect not found." ? 404 : 400).json({ error: message });
  }
});

router.delete("/email-marketing/contacts/:id", adminAuth, async (req, res): Promise<void> => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) { res.status(400).json({ error: "Invalid contact id." }); return; }
  await db.delete(marketingContactsTable).where(eq(marketingContactsTable.id, id));
  res.sendStatus(204);
});

router.post("/email-marketing/templates", adminAuth, async (req, res): Promise<void> => {
  const parsed = templateSchema.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }
  const [template] = await db.insert(marketingTemplatesTable).values(parsed.data).returning();
  res.status(201).json(serializeDates(template));
});

router.patch("/email-marketing/templates/:id", adminAuth, async (req, res): Promise<void> => {
  const id = Number(req.params.id);
  const parsed = templateSchema.partial().safeParse(req.body);
  if (!Number.isInteger(id) || !parsed.success) { res.status(400).json({ error: "Invalid template data." }); return; }
  const [template] = await db.update(marketingTemplatesTable).set({ ...parsed.data, updatedAt: new Date() })
    .where(eq(marketingTemplatesTable.id, id)).returning();
  if (!template) { res.status(404).json({ error: "Template not found." }); return; }
  res.json(serializeDates(template));
});

router.post("/email-marketing/campaigns", adminAuth, async (req, res): Promise<void> => {
  const parsed = campaignSchema.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }
  const { contactIds = [], audience, ...campaignData } = parsed.data;
  const requestedContactIds = [...new Set(contactIds)];
  const recipientConditions = [
    eq(marketingContactsTable.isActive, true),
    eq(marketingContactsTable.consentStatus, "subscribed"),
    sql`${marketingContactsTable.deliverabilityStatus} <> 'bounced'`,
    ...(audience === "selected" ? [inArray(marketingContactsTable.id, requestedContactIds)] : []),
  ];
  const recipients = await db.select({ id: marketingContactsTable.id })
    .from(marketingContactsTable)
    .where(and(...recipientConditions));

  if (!recipients.length) {
    res.status(400).json({ error: audience === "selected" ? "Select at least one subscribed contact." : "No subscribed contacts are eligible for this campaign." });
    return;
  }
  if (audience === "selected" && recipients.length !== requestedContactIds.length) {
    res.status(400).json({ error: "Every selected contact must be active and subscribed." });
    return;
  }

  const [campaign] = await db.insert(marketingCampaignsTable).values({
    ...campaignData,
    audience,
    totalRecipients: recipients.length,
  }).returning();
  await db.insert(marketingCampaignRecipientsTable).values(
    recipients.map((recipient) => ({ campaignId: campaign.id, contactId: recipient.id, status: "queued" })),
  );
  res.status(201).json(serializeDates(campaign));
});

router.post("/email-marketing/test", adminAuth, async (req, res): Promise<void> => {
  const body = z.object({ to: z.string().email(), subject: z.string().min(1), htmlBody: z.string().min(1), textBody: z.string().optional() }).safeParse(req.body);
  if (!body.success) { res.status(400).json({ error: body.error.message }); return; }
  try {
    const result = await sendMarketingEmail({ to: body.data.to, subject: body.data.subject, html: body.data.htmlBody, text: body.data.textBody });
    const now = new Date().toISOString();
    const [setting] = await db.select().from(systemSettingsTable).where(eq(systemSettingsTable.key, "email_test_accepted_at"));
    if (setting) await db.update(systemSettingsTable).set({ value: now }).where(eq(systemSettingsTable.key, "email_test_accepted_at"));
    else await db.insert(systemSettingsTable).values({ key: "email_test_accepted_at", value: now, label: "Email provider test accepted at", category: "email", isSecret: false });
    const provider = (await getEmailConfig()).provider;
    res.json({
      ok: true,
      messageId: result.messageId,
      message: `${provider === "resend" ? "Resend" : "SMTP"} accepted the test email request. Inbox delivery and domain verification are separate checks.`,
    });
  } catch (error) {
    res.status(400).json({ ok: false, error: error instanceof Error ? error.message : "Email provider test failed." });
  }
});

router.post("/email-marketing/campaigns/:id/send", adminAuth, async (req, res): Promise<void> => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) { res.status(400).json({ error: "Invalid campaign id." }); return; }
  try {
    const result = await sendMarketingCampaign(id);
    res.json({
      campaign: serializeDates(result.campaign),
      sent: result.sent,
      failed: result.failed,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Campaign send failed.";
    res.status(message === "Campaign not found." ? 404 : 400).json({ error: message });
  }
});

export default router;