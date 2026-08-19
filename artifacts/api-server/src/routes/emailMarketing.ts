import { Router, type IRouter } from "express";
import { and, asc, desc, eq, inArray, sql } from "drizzle-orm";
import {
  db,
  marketingCampaignRecipientsTable,
  marketingCampaignsTable,
  marketingContactsTable,
  marketingTemplatesTable,
  systemSettingsTable,
} from "@workspace/db";
import { adminAuth } from "../middleware/adminAuth";
import { emailConfigReady, getEmailConfig, getEmailConfigIssue, getEmailOpenToken, getResendDomainStatus, getUnsubscribeToken, sendMarketingEmail, type ResendDomainStatus } from "../lib/emailMarketing";
import { PARTNER_PROSPECTS } from "../data/partnerProspects";
import { z } from "zod";
import { notifyAdmin } from "../lib/adminNotifications";

const router: IRouter = Router();
const OPEN_PIXEL = Buffer.from("R0lGODlhAQABAAD/ACwAAAAAAQABAAACADs=", "base64");

const contactSchema = z.object({
  email: z.string().email(),
  name: z.string().max(160).optional().nullable(),
  company: z.string().max(200).optional().nullable(),
  phone: z.string().max(40).optional().nullable(),
  city: z.string().max(100).optional().nullable(),
  state: z.string().max(2).default("FL"),
  source: z.string().max(200).default("admin"),
  sourceUrl: z.string().url().optional().nullable(),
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

const DEFAULT_TEMPLATES = [
  {
    name: "Iron Transformation — Brand introduction",
    subject: "A fabrication partner for the details your projects deserve",
    preheader: "Iron Transformation designs, fabricates, finishes, and installs custom ironwork across Florida.",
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
    preheader: "Custom ironwork coordination, fabrication, finishing, and installation for Florida contractors.",
    category: "contractors",
    htmlBody: `<div style="font-family:Arial,sans-serif;max-width:640px;margin:auto;color:#242321;background:#f4eee5"><div style="background:#242321;padding:28px 34px;text-align:center"><img src="{{site_url}}/logo.png" alt="Iron Transformation" width="190" style="display:inline-block;max-width:100%;height:auto;background:#fff;padding:10px"><p style="letter-spacing:3px;font-size:11px;color:#c9a66b;margin:22px 0 0">FORMAL CONTRACTOR OUTREACH</p></div><div style="padding:34px;background:#fff"><p style="font-size:12px;letter-spacing:2px;color:#9b7845;font-weight:bold">FOR CONTRACTORS & CONSTRUCTION TEAMS</p><h1 style="font-size:30px;line-height:1.2;margin:16px 0 20px">A dependable ironwork partner for your next project.</h1><p style="font-size:17px;line-height:1.7">Iron Transformation supports contractors, builders, remodelers, architects, and design teams with custom ironwork coordinated from the initial scope through fabrication and installation.</p><p style="line-height:1.7">Our studio works with the project’s design intent, field dimensions, material palette, finish requirements, and installation details so the ironwork scope is clear and aligned with the broader build.</p><div style="border-left:4px solid #c9a66b;background:#f4eee5;padding:20px 22px;margin:26px 0"><p style="margin:0 0 10px;font-weight:bold">How we can support your team</p><p style="line-height:1.7;margin:0">• Review plans, drawings, and scope<br>• Coordinate measurements and project details<br>• Fabricate custom gates, doors, railings, fencing, and architectural metalwork<br>• Coordinate finish selection, delivery, and installation</p></div><p style="line-height:1.7">If you have an upcoming project that requires a custom ironwork partner, please reply to this email or share the relevant plans and details for a professional review.</p><a href="{{site_url}}/quote" style="display:inline-block;background:#242321;color:#fff;padding:15px 24px;text-decoration:none;font-weight:bold;margin-top:8px">Discuss a project</a><p style="font-size:13px;line-height:1.6;color:#666;margin-top:30px">We respect your inbox. You can unsubscribe at any time using the link below.</p></div></div>`,
    textBody: "Iron Transformation supports contractors, builders, remodelers, architects, and design teams with custom ironwork coordinated from the initial scope through fabrication and installation. We can review plans, coordinate measurements, fabricate custom gates, doors, railings, fencing, and architectural metalwork, and coordinate finish selection, delivery, and installation. Discuss a project at {{site_url}}/quote.",
  },
];

function serializeDates<T extends Record<string, unknown>>(row: T): T {
  return Object.fromEntries(Object.entries(row).map(([key, value]) => [key, value instanceof Date ? value.toISOString() : value])) as T;
}

function getEmailReadiness(
  config: Awaited<ReturnType<typeof getEmailConfig>>,
  domainStatus?: ResendDomainStatus,
) {
  const missing: string[] = [];
  if (!emailConfigReady(config)) {
    missing.push(getEmailConfigIssue(config) || `Configure a verified ${config.provider === "resend" ? "Resend sender address" : "SMTP sender"}.`);
  }
  // A Replit-managed Resend connection may use a send-only API key. In that
  // case /domains returns restricted_api_key even though sending works, so the
  // successful test email remains the operational verification step.
  if (config.provider === "resend" && domainStatus && !["verified", "unavailable"].includes(domainStatus.status)) {
    missing.push(domainStatus.message);
  }
  if (!config.confirmedAt) {
    missing.push(`Send a successful ${config.provider === "resend" ? "Resend" : "SMTP"} test email.`);
  }
  if (!config.siteUrl?.trim()) missing.push("Falta la URL pública del sitio.");
  return { ready: missing.length === 0, missing };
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

async function ensurePartnerProspects() {
  for (const prospect of PARTNER_PROSPECTS) {
    const email = prospect.email.trim().toLowerCase();
    const [existing] = await db.select({ id: marketingContactsTable.id })
      .from(marketingContactsTable)
      .where(eq(marketingContactsTable.email, email));
    if (existing) continue;
    await db.insert(marketingContactsTable).values({
      email,
      name: prospect.name || null,
      company: prospect.company,
      phone: prospect.phone || null,
      city: prospect.city,
      state: prospect.state,
      source: "public-b2b-prospect",
      sourceUrl: prospect.sourceUrl,
      consentStatus: "unknown",
      consentSource: "public-business-contact-import",
      notes: prospect.notes,
      isActive: true,
    });
  }
}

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
  res.json({
    contacts: contacts.map(serializeDates),
    templates: templates.map(serializeDates),
    campaigns: campaigns.map(serializeDates),
    email: {
      provider: config.provider,
      configured: emailConfigReady(config),
      confirmed: Boolean(config.confirmedAt),
      ready: readiness.ready,
      missing: readiness.missing,
      domainStatus: domainStatus.status,
      domainName: domainStatus.domain,
      domainMessage: domainStatus.message,
      fromAddress: config.fromAddress || null,
      host: config.provider === "smtp" ? (config.host || null) : "api.resend.com",
      businessAddress: config.businessAddress || null,
      siteUrl: config.siteUrl || null,
    },
  });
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
    }).from(marketingCampaignRecipientsTable).where(and(
      eq(marketingCampaignRecipientsTable.campaignId, campaignId),
      eq(marketingCampaignRecipientsTable.contactId, contactId),
    )).limit(1);
    if (!recipient) return;

    const openedAt = new Date();
    await db.update(marketingCampaignRecipientsTable).set({
      openedAt: recipient.openedAt ?? openedAt,
      lastOpenedAt: openedAt,
      openCount: sql`${marketingCampaignRecipientsTable.openCount} + 1`,
    }).where(eq(marketingCampaignRecipientsTable.id, recipient.id));

    if (!recipient.openedAt) {
      await notifyAdmin({
        type: "email_opened",
        title: "Email abierto",
        body: "Un contacto abrió un email de marketing.",
        severity: "info",
        href: "/admin/email-marketing",
        entityType: "campaign_recipient",
        entityId: recipient.id,
        metadata: { campaignId, contactId },
        dedupeKey: `email-open:${recipient.id}`,
      });
    }
  } catch (error) {
    console.error("marketing email open tracking failed", error);
  }
});

router.post("/email-marketing/contacts", adminAuth, async (req, res): Promise<void> => {
  const parsed = contactSchema.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }
  const data = parsed.data;
  const email = data.email.trim().toLowerCase();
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
  const subscribedAt = new Date();
  const updatedContacts = await db.update(marketingContactsTable).set({
    consentStatus: "subscribed",
    consentSource: "admin-confirmed-explicit-consent",
    consentedAt: subscribedAt,
    unsubscribedAt: null,
    isActive: true,
    updatedAt: subscribedAt,
  }).where(eq(marketingContactsTable.isActive, true)).returning({ id: marketingContactsTable.id });

  res.json({ ok: true, subscribed: updatedContacts.length });
});

router.patch("/email-marketing/contacts/:id", adminAuth, async (req, res): Promise<void> => {
  const id = Number(req.params.id);
  const parsed = contactSchema.partial().safeParse(req.body);
  if (!Number.isInteger(id) || !parsed.success) { res.status(400).json({ error: "Invalid contact data." }); return; }
  const data = parsed.data;
  const [contact] = await db.update(marketingContactsTable).set({
    ...data,
    email: data.email?.trim().toLowerCase(),
    consentedAt: data.consentStatus === "subscribed" ? new Date() : undefined,
    unsubscribedAt: data.consentStatus === "unsubscribed" ? new Date() : undefined,
    updatedAt: new Date(),
  }).where(eq(marketingContactsTable.id, id)).returning();
  if (!contact) { res.status(404).json({ error: "Contact not found." }); return; }
  res.json(serializeDates(contact));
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
    const [setting] = await db.select().from(systemSettingsTable).where(eq(systemSettingsTable.key, "email_smtp_confirmed_at"));
    if (setting) await db.update(systemSettingsTable).set({ value: now }).where(eq(systemSettingsTable.key, "email_smtp_confirmed_at"));
    else await db.insert(systemSettingsTable).values({ key: "email_smtp_confirmed_at", value: now, label: "SMTP confirmed at", category: "email", isSecret: false });
    res.json({
      ok: true,
      messageId: result.messageId,
      message: `${(await getEmailConfig()).provider === "resend" ? "Resend" : "SMTP"} test email sent and provider marked as verified.`,
    });
  } catch (error) {
    res.status(400).json({ ok: false, error: error instanceof Error ? error.message : "Email provider test failed." });
  }
});

router.post("/email-marketing/campaigns/:id/send", adminAuth, async (req, res): Promise<void> => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) { res.status(400).json({ error: "Invalid campaign id." }); return; }
  const [campaign] = await db.select().from(marketingCampaignsTable).where(eq(marketingCampaignsTable.id, id));
  if (!campaign) { res.status(404).json({ error: "Campaign not found." }); return; }
  const config = await getEmailConfig();
  const domainStatus = config.provider === "resend" ? await getResendDomainStatus(config.domain) : undefined;
  const readiness = getEmailReadiness(config, domainStatus);
  if (!readiness.ready) {
    res.status(400).json({ error: readiness.missing.join(" ") });
    return;
  }
  const siteUrl = config.siteUrl!;
  const businessAddressFooter = config.businessAddress
    ? `<p>Iron Transformation · ${config.businessAddress}</p>`
    : "";
  const businessAddressText = config.businessAddress
    ? `\n\nIron Transformation · ${config.businessAddress}`
    : "";
  const savedRecipients = await db.select({ contactId: marketingCampaignRecipientsTable.contactId })
    .from(marketingCampaignRecipientsTable)
    .where(eq(marketingCampaignRecipientsTable.campaignId, id));
  const savedContactIds = [...new Set(savedRecipients.map((recipient) => recipient.contactId))];
  const contacts = await db.select().from(marketingContactsTable).where(and(
    eq(marketingContactsTable.isActive, true),
    eq(marketingContactsTable.consentStatus, "subscribed"),
    ...(savedContactIds.length ? [inArray(marketingContactsTable.id, savedContactIds)] : []),
  ));
  if (!contacts.length) { res.status(400).json({ error: "No subscribed contacts are eligible for this campaign." }); return; }
  await db.update(marketingCampaignsTable).set({ status: "sending", totalRecipients: contacts.length, updatedAt: new Date() }).where(eq(marketingCampaignsTable.id, id));
  let sent = 0;
  let failed = 0;
  for (const contact of contacts) {
    try {
      const unsubscribeUrl = `${siteUrl.replace(/\/$/, "")}/api/email-marketing/unsubscribe/${getUnsubscribeToken(contact.email)}`;
       const openUrl = `${siteUrl.replace(/\/$/, "")}/api/email-marketing/open/${id}/${contact.id}/${getEmailOpenToken(id, contact.id)}`;
       const html = `${campaign.htmlBody
        .replaceAll("{{site_url}}", siteUrl.replace(/\/$/, ""))
        .replaceAll("{{unsubscribe_url}}", unsubscribeUrl)}
        <div style="font-family:Arial,sans-serif;font-size:12px;line-height:1.6;color:#666;max-width:640px;margin:24px auto;border-top:1px solid #ddd;padding-top:16px">
           ${businessAddressFooter}
          <p><a href="${unsubscribeUrl}">Unsubscribe from marketing emails</a></p>
           <img src="${openUrl}" width="1" height="1" alt="" style="display:block;width:1px;height:1px;border:0" />
        </div>`;
       const text = `${(campaign.textBody || "").replaceAll("{{site_url}}", siteUrl.replace(/\/$/, ""))}${businessAddressText}\nUnsubscribe: ${unsubscribeUrl}`;
      const result = await sendMarketingEmail({ to: contact.email, recipientName: contact.name, subject: campaign.subject, html, text });
      const sentAt = new Date();
      const updatedRecipient = await db.update(marketingCampaignRecipientsTable).set({
        status: "sent",
        providerMessageId: result.messageId,
        sentAt,
        error: null,
      }).where(and(
        eq(marketingCampaignRecipientsTable.campaignId, id),
        eq(marketingCampaignRecipientsTable.contactId, contact.id),
      )).returning({ id: marketingCampaignRecipientsTable.id });
      if (!updatedRecipient.length) {
        await db.insert(marketingCampaignRecipientsTable).values({ campaignId: id, contactId: contact.id, status: "sent", providerMessageId: result.messageId, sentAt });
      }
      sent++;
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "Send failed";
      const updatedRecipient = await db.update(marketingCampaignRecipientsTable).set({
        status: "failed",
        error: errorMessage,
      }).where(and(
        eq(marketingCampaignRecipientsTable.campaignId, id),
        eq(marketingCampaignRecipientsTable.contactId, contact.id),
      )).returning({ id: marketingCampaignRecipientsTable.id });
      if (!updatedRecipient.length) {
        await db.insert(marketingCampaignRecipientsTable).values({ campaignId: id, contactId: contact.id, status: "failed", error: errorMessage });
      }
      failed++;
    }
  }
  const [updated] = await db.update(marketingCampaignsTable).set({
    status: failed ? (sent ? "sent" : "failed") : "sent",
    sentAt: new Date(), deliveredCount: sent, failedCount: failed, updatedAt: new Date(),
  }).where(eq(marketingCampaignsTable.id, id)).returning();
  await notifyAdmin({
    type: failed ? "email_campaign_partial" : "email_campaign_sent",
    title: failed ? "Campaña de email con incidencias" : "Campaña de email enviada",
    body: `La campaña “${campaign.name}” terminó: ${sent} enviados${failed ? ` y ${failed} fallidos` : ""}.`,
    severity: failed && !sent ? "error" : failed ? "warning" : "success",
    href: "/admin/email-marketing",
    entityType: "marketing_campaign",
    entityId: id,
    metadata: { sent, failed, totalRecipients: contacts.length },
    dedupeKey: `email-campaign:${id}:${updated?.sentAt?.toISOString() ?? Date.now()}`,
  });
  res.json({ campaign: serializeDates(updated), sent, failed });
});

export default router;