import { Router, type IRouter } from "express";
import {
  db,
  chatConversationsTable,
  chatMessagesTable,
  adminNotificationsTable,
  adminUsersTable,
  callLeadsTable,
  customersTable,
  googleBusinessPostsTable,
  heroSlidesTable,
  homeGalleryImagesTable,
  marketingCampaignRecipientsTable,
  marketingCampaignsTable,
  marketingContactsTable,
  marketingLeadRadarEventsTable,
  marketingLeadRadarQueueTable,
  marketingTemplatesTable,
  marketingPostsTable,
  ordersTable,
  portfolioCollectionsTable,
  portfolioProjectCollectionsTable,
  portfolioTable,
  productsTable,
  quotesTable,
  redirectsTable,
  reviewRequestsTable,
  reviewSettingsTable,
  seoChangeLogTable,
  seoRecommendationsTable,
  seoAgentSettingsTable,
  seoImageAltsTable,
  seoKeywordTargetsTable,
  seoPagesTable,
  seoSettingsTable,
  sitePageProjectsTable,
  sitePagesTable,
  smsMessagesTable,
  smsPreferencesTable,
  socialSettingsTable,
  systemSettingsTable,
} from "@workspace/db";
import { and, eq, sql } from "drizzle-orm";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { adminAuth } from "../middleware/adminAuth";

const router: IRouter = Router();

function withoutKeys(row: unknown, keys: string[]): Record<string, unknown> {
  const copy = { ...((row ?? {}) as Record<string, unknown>) };
  for (const key of keys) delete copy[key];
  return copy;
}

function withoutKeysFromRows(rows: unknown[], keys: string[]) {
  return rows.map((row) => withoutKeys(row, keys));
}

type BackupRecord = Record<string, unknown>;

const IMPORT_DATE_KEYS = new Set([
  "createdAt",
  "updatedAt",
  "reviewedAt",
  "completedAt",
  "sentAt",
  "scheduledAt",
  "scheduledFor",
  "startedAt",
  "lastOpenedAt",
  "openedAt",
  "approvedAt",
  "lastVerifiedAt",
  "lastContactedAt",
  "bouncedAt",
  "consentedAt",
  "unsubscribedAt",
  "optedOutAt",
  "lastInboundAt",
  "completedAt",
  "attemptedAt",
  "publishedAt",
  "appliedAt",
  "reviewedAt",
  "smsSentAt",
  "smsDeliveredAt",
  "initialSmsDeliveredAt",
  "reminderSmsDeliveredAt",
  "smsLastAttemptAt",
  "reminderSentAt",
  "googleClickedAt",
  "siteReviewClickedAt",
  "callStartedAt",
  "callAnsweredAt",
  "callEndedAt",
  "googleConversionUploadedAt",
  "shippedAt",
  "deliveredAt",
  "pickupReadyAt",
  "pickupExpiresAt",
  "failedAt",
  "sentAt",
]);

const serialTableNames = [
  "products",
  "customers",
  "quotes",
  "orders",
  "portfolio_projects",
  "portfolio_collections",
  "portfolio_project_collections",
  "hero_slides",
  "home_gallery_images",
  "home_marketing_posts",
  "redirects",
  "site_pages",
  "site_page_projects",
  "chat_conversations",
  "chat_messages",
  "review_requests",
  "review_settings",
  "seo_pages",
  "seo_settings",
  "seo_image_alts",
  "seo_agent_settings",
  "seo_agent_runs",
  "seo_recommendations",
  "seo_change_log",
  "seo_keyword_targets",
  "marketing_contacts",
  "marketing_templates",
  "marketing_campaigns",
  "marketing_campaign_recipients",
  "marketing_automation_runs",
  "marketing_lead_radar_queue",
  "marketing_lead_radar_events",
  "admin_notifications",
  "sms_preferences",
  "sms_messages",
  "google_business_posts",
  "call_leads",
  "admin_users",
] as const;

const importPayloadSchema = z.object({
  backupVersion: z.number().int().min(3).max(3),
  scope: z.literal("portable-admin-data"),
}).passthrough();

function importRows(payload: BackupRecord, group: string): BackupRecord[] {
  const value = payload[group];
  if (value === undefined) return [];
  if (!Array.isArray(value) || value.length > 10000 || value.some((row) => !row || typeof row !== "object" || Array.isArray(row))) {
    throw new Error(`Invalid or oversized backup group: ${group}`);
  }
  return value as BackupRecord[];
}

function normalizeImportedRow(row: BackupRecord): BackupRecord {
  const normalized: BackupRecord = { ...row };
  for (const [key, value] of Object.entries(normalized)) {
    if (!IMPORT_DATE_KEYS.has(key) || typeof value !== "string") continue;
    const parsed = new Date(value);
    if (Number.isNaN(parsed.getTime())) throw new Error(`Invalid backup date: ${key}`);
    normalized[key] = parsed;
  }
  return normalized;
}

const PORTFOLIO_MAP_KEYS = [
  "mapPublished",
  "mapNeighborhood",
  "mapPostalCodePartial",
  "mapLatitude",
  "mapLongitude",
  "mapTitle",
  "mapDescription",
  "mapImageUrl",
  "mapSeoTitle",
  "mapSeoDescription",
] as const;

async function mergeImportedPortfolioMapRows(tx: any, rows: BackupRecord[]) {
  let updated = 0;

  for (const row of rows) {
    if (row.mapPublished !== true) continue;

    const identifier = typeof row.id === "number"
      ? eq(portfolioTable.id, row.id)
      : typeof row.slug === "string" && row.slug.trim()
        ? eq(portfolioTable.slug, row.slug.trim())
        : null;
    if (!identifier) continue;

    const mapValues = Object.fromEntries(
      PORTFOLIO_MAP_KEYS
        .filter((key) => key in row)
        .map((key) => [key, row[key]]),
    );
    if (!Object.keys(mapValues).length) continue;

    const changed = await tx
      .update(portfolioTable)
      .set(mapValues)
      .where(and(identifier, eq(portfolioTable.installationStatus, "completed")))
      .returning({ id: portfolioTable.id });
    updated += changed.length;
  }

  return updated;
}

async function insertImportedRows(tx: any, table: any, rows: BackupRecord[]) {
  if (!rows.length) return 0;
  await tx.insert(table)
    .values(rows.map(normalizeImportedRow) as any[])
    .onConflictDoNothing();
  return rows.length;
}

async function synchronizeImportedSequences(tx: any) {
  for (const tableName of serialTableNames) {
    const quotedTableName = `"${tableName.replaceAll('"', '""')}"`;
    await tx.execute(sql.raw(
      `SELECT CASE
        WHEN pg_get_serial_sequence('${tableName}', 'id') IS NOT NULL THEN
          setval(
            pg_get_serial_sequence('${tableName}', 'id'),
            GREATEST(COALESCE((SELECT MAX(id) FROM ${quotedTableName}), 1), 1),
            true
          )
        ELSE NULL
      END`,
    ));
  }
}

const BACKUP_GROUPS: Record<string, string[]> = {
  operations: ["products", "customers", "quotes", "orders"],
  portfolio: ["portfolio", "portfolioCollections", "portfolioProjectCollections", "homeGalleryImages"],
  content: ["heroSlides", "marketingPosts", "redirects", "sitePages", "sitePageProjects", "socialSettings"],
  marketing: [
    "marketingContacts",
    "marketingTemplates",
    "marketingCampaigns",
    "marketingCampaignRecipients",
    "marketingLeadRadarQueue",
    "marketingLeadRadarEvents",
    "reviewRequests",
    "reviewSettings",
    "smsPreferences",
    "smsMessages",
  ],
  seo: ["seoPages", "seoSettings", "seoImageAlts", "seoAgentSettings", "seoRecommendations", "seoChangeLog", "seoKeywordTargets"],
  communications: ["chatConversations", "chatMessages", "adminNotifications", "googleBusinessPosts", "callLeads"],
  administration: ["adminUsers", "systemSettings"],
};

router.get("/admin/data-backup", adminAuth, async (req, res): Promise<void> => {
  const requestedGroup = typeof req.query.group === "string" ? req.query.group.trim().toLowerCase() : "";
  if (requestedGroup && !BACKUP_GROUPS[requestedGroup]) {
    res.status(400).json({ error: "La sección de respaldo solicitada no existe." });
    return;
  }

  const [
    adminUsers,
    products,
    quotes,
    orders,
    customers,
    portfolio,
    portfolioCollections,
    portfolioProjectCollections,
    heroSlides,
    homeGalleryImages,
    marketingPosts,
    redirects,
    socialSettings,
    sitePages,
    sitePageProjects,
    systemSettings,
    chatConversations,
    chatMessages,
    reviewRequests,
    reviewSettings,
    seoPages,
    seoSettings,
    seoImageAlts,
    seoAgentSettings,
    seoRecommendations,
    seoChangeLog,
    seoKeywordTargets,
    marketingContacts,
    marketingTemplates,
    marketingCampaigns,
    marketingCampaignRecipients,
    marketingLeadRadarQueue,
    marketingLeadRadarEvents,
    adminNotifications,
    smsPreferences,
    smsMessages,
    googleBusinessPosts,
    callLeads,
  ] = await Promise.all([
    db.select({
      id: adminUsersTable.id,
      name: adminUsersTable.name,
      email: adminUsersTable.email,
      isActive: adminUsersTable.isActive,
      createdAt: adminUsersTable.createdAt,
      updatedAt: adminUsersTable.updatedAt,
    }).from(adminUsersTable),
    db.select().from(productsTable),
    db.select().from(quotesTable),
    db.select().from(ordersTable),
    db.select().from(customersTable),
    db.select().from(portfolioTable),
    db.select().from(portfolioCollectionsTable),
    db.select().from(portfolioProjectCollectionsTable),
    db.select().from(heroSlidesTable),
    db.select().from(homeGalleryImagesTable),
    db.select().from(marketingPostsTable),
    db.select().from(redirectsTable),
    db.select().from(socialSettingsTable),
    db.select().from(sitePagesTable),
    db.select().from(sitePageProjectsTable),
    db.select({
      id: systemSettingsTable.id,
      key: systemSettingsTable.key,
      value: systemSettingsTable.value,
      label: systemSettingsTable.label,
      category: systemSettingsTable.category,
      isSecret: systemSettingsTable.isSecret,
      updatedAt: systemSettingsTable.updatedAt,
    }).from(systemSettingsTable).where(eq(systemSettingsTable.isSecret, false)),
    db.select().from(chatConversationsTable),
    db.select().from(chatMessagesTable),
    db.select().from(reviewRequestsTable),
    db.select().from(reviewSettingsTable),
    db.select().from(seoPagesTable),
    db.select().from(seoSettingsTable),
    db.select().from(seoImageAltsTable),
    db.select().from(seoAgentSettingsTable),
    db.select().from(seoRecommendationsTable),
    db.select().from(seoChangeLogTable),
    db.select().from(seoKeywordTargetsTable),
    db.select().from(marketingContactsTable),
    db.select().from(marketingTemplatesTable),
    db.select().from(marketingCampaignsTable),
    db.select().from(marketingCampaignRecipientsTable),
    db.select().from(marketingLeadRadarQueueTable),
    db.select().from(marketingLeadRadarEventsTable),
    db.select().from(adminNotificationsTable),
    db.select().from(smsPreferencesTable),
    db.select().from(smsMessagesTable),
    db.select().from(googleBusinessPostsTable),
    db.select({
      id: callLeadsTable.id,
      direction: callLeadsTable.direction,
      callStatus: callLeadsTable.callStatus,
      fromPhoneHash: callLeadsTable.fromPhoneHash,
      fromPhoneLast4: callLeadsTable.fromPhoneLast4,
      source: callLeadsTable.source,
      campaign: callLeadsTable.campaign,
      adGroup: callLeadsTable.adGroup,
      keyword: callLeadsTable.keyword,
      gclid: callLeadsTable.gclid,
      gbraid: callLeadsTable.gbraid,
      wbraid: callLeadsTable.wbraid,
      landingPage: callLeadsTable.landingPage,
      pagePath: callLeadsTable.pagePath,
      placement: callLeadsTable.placement,
      callStartedAt: callLeadsTable.callStartedAt,
      callAnsweredAt: callLeadsTable.callAnsweredAt,
      callEndedAt: callLeadsTable.callEndedAt,
      durationSeconds: callLeadsTable.durationSeconds,
      outcome: callLeadsTable.outcome,
      qualificationStatus: callLeadsTable.qualificationStatus,
      customerName: callLeadsTable.customerName,
      customerId: callLeadsTable.customerId,
      quoteId: callLeadsTable.quoteId,
      notes: callLeadsTable.notes,
      googleConversionUploadedAt: callLeadsTable.googleConversionUploadedAt,
      recordingEnabled: callLeadsTable.recordingEnabled,
      createdAt: callLeadsTable.createdAt,
      updatedAt: callLeadsTable.updatedAt,
    }).from(callLeadsTable),
  ]);

  const generatedAt = new Date().toISOString();
  const fileDate = generatedAt.slice(0, 19).replace(/[T:]/g, "-");
  const portableData = {
    adminUsers,
    products,
    quotes,
    orders: withoutKeysFromRows(orders, ["stripePaymentIntentId", "shippingRateId", "shippingLabelUrl"]),
    customers,
    portfolio,
    portfolioCollections,
    portfolioProjectCollections,
    heroSlides,
    homeGalleryImages,
    marketingPosts,
    redirects,
    socialSettings,
    sitePages,
    sitePageProjects,
    systemSettings,
    chatConversations,
    chatMessages,
    reviewRequests: withoutKeysFromRows(reviewRequests, [
      "token",
      "smsMessageSid",
      "smsDeliveryStatus",
      "smsDeliveredAt",
      "initialSmsMessageSid",
      "initialSmsDeliveryStatus",
      "initialSmsDeliveredAt",
      "reminderSmsMessageSid",
      "reminderSmsDeliveryStatus",
      "reminderSmsDeliveredAt",
      "smsLastAttemptAt",
      "smsError",
    ]),
    reviewSettings,
    seoPages,
    seoSettings,
    seoImageAlts,
    seoAgentSettings,
    seoRecommendations,
    seoChangeLog,
    seoKeywordTargets,
    marketingContacts,
    marketingTemplates,
    marketingCampaigns,
    marketingCampaignRecipients: withoutKeysFromRows(marketingCampaignRecipients, ["providerMessageId"]),
    marketingLeadRadarQueue,
    marketingLeadRadarEvents: withoutKeysFromRows(marketingLeadRadarEvents, ["providerMessageId"]),
    adminNotifications,
    smsPreferences,
    smsMessages: withoutKeysFromRows(smsMessages, ["messageSid", "metadata"]),
    googleBusinessPosts: withoutKeysFromRows(googleBusinessPosts, ["remotePostName"]),
    callLeads,
  };
  const selectedGroups = requestedGroup ? new Set(BACKUP_GROUPS[requestedGroup]) : null;
  const exportData = selectedGroups
    ? Object.fromEntries(Object.entries(portableData).filter(([key]) => selectedGroups.has(key)))
    : portableData;
  res.setHeader("Cache-Control", "private, no-store");
  res.setHeader("Content-Disposition", `attachment; filename="iron-transformation-data-backup-${requestedGroup || "full"}-${fileDate}.json"`);
  res.json({
    backupVersion: 3,
    generatedAt,
    scope: "portable-admin-data",
    backupGroup: requestedGroup || "full",
    includedGroups: Object.keys(exportData),
    excludedData: [
      "admin password hashes",
      "secret system settings and environment secrets",
      "Stripe payment identifiers",
      "shipping provider identifiers and label URLs",
      "review and SMS bearer/provider identifiers",
      "OAuth/API credentials",
      "push subscriptions",
      "visitor presence sessions",
      "startup migration markers",
      "analytics event history",
      "call provider identifiers, encrypted phone numbers, recording URLs, and conversion error details",
      "marketing automation runtime runs",
    ],
    note: "This private admin export contains customer contact details, quote/order information, campaign content, chat messages, and SMS preference data. Store it securely. Administrator accounts are included without password hashes; recreate or reset passwords after migration.",
    rowCounts: Object.fromEntries(Object.entries(exportData).map(([key, rows]) => [key, Array.isArray(rows) ? rows.length : 0])),
    ...exportData,
  });
});

router.post("/admin/data-backup/import", adminAuth, async (req, res): Promise<void> => {
  const parsed = importPayloadSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: "El archivo no es un respaldo portable válido.",
      details: parsed.error.issues.slice(0, 5),
    });
    return;
  }

  try {
    const payload = parsed.data as BackupRecord;
    const imported = await db.transaction(async (tx) => {
      const counts: Record<string, number> = {};
      const add = async (group: string, table: any) => {
        counts[group] = await insertImportedRows(tx, table, importRows(payload, group));
      };

      await add("products", productsTable);
      await add("customers", customersTable);
      await add("quotes", quotesTable);
      await add("orders", ordersTable);
      const portfolioRows = importRows(payload, "portfolio");
      counts.portfolio = await insertImportedRows(tx, portfolioTable, portfolioRows);
      counts.portfolioMapUpdated = await mergeImportedPortfolioMapRows(tx, portfolioRows);
      await add("portfolioCollections", portfolioCollectionsTable);
      await add("portfolioProjectCollections", portfolioProjectCollectionsTable);
      await add("heroSlides", heroSlidesTable);
      await add("homeGalleryImages", homeGalleryImagesTable);
      await add("marketingPosts", marketingPostsTable);
      await add("redirects", redirectsTable);
      await add("socialSettings", socialSettingsTable);
      await add("sitePages", sitePagesTable);
      await add("sitePageProjects", sitePageProjectsTable);

      const systemSettings = importRows(payload, "systemSettings").filter((row) => {
        const key = typeof row.key === "string" ? row.key : "";
        return row.isSecret !== true && key.length > 0 && !/(api[_-]?key|secret|token|password|credential|private|auth)/i.test(key);
      });
      counts.systemSettings = await insertImportedRows(tx, systemSettingsTable, systemSettings);

      await add("chatConversations", chatConversationsTable);
      await add("chatMessages", chatMessagesTable);

      const reviewRequests = importRows(payload, "reviewRequests").map((row) => ({
        ...row,
        token: typeof row.token === "string" && row.token.length > 20 ? row.token : `imported-${randomUUID()}`,
      }));
      counts.reviewRequests = await insertImportedRows(tx, reviewRequestsTable, reviewRequests);
      await add("reviewSettings", reviewSettingsTable);
      await add("seoPages", seoPagesTable);
      await add("seoSettings", seoSettingsTable);
      await add("seoImageAlts", seoImageAltsTable);
      await add("seoAgentSettings", seoAgentSettingsTable);
      await add("seoRecommendations", seoRecommendationsTable);
      await add("seoChangeLog", seoChangeLogTable);
      await add("seoKeywordTargets", seoKeywordTargetsTable);
      await add("marketingContacts", marketingContactsTable);
      await add("marketingTemplates", marketingTemplatesTable);
      await add("marketingCampaigns", marketingCampaignsTable);
      await add("marketingCampaignRecipients", marketingCampaignRecipientsTable);
      await add("marketingLeadRadarQueue", marketingLeadRadarQueueTable);
      await add("marketingLeadRadarEvents", marketingLeadRadarEventsTable);
      await add("adminNotifications", adminNotificationsTable);
      await add("smsPreferences", smsPreferencesTable);
      await add("smsMessages", smsMessagesTable);
      await add("googleBusinessPosts", googleBusinessPostsTable);

      const callLeads = importRows(payload, "callLeads").map((row) => ({
        ...row,
        providerCallSid: typeof row.providerCallSid === "string" && row.providerCallSid.length > 10
          ? row.providerCallSid
          : `imported-${row.id ?? "call"}-${randomUUID()}`,
      }));
      counts.callLeads = await insertImportedRows(tx, callLeadsTable, callLeads);

      let administratorsPendingReset = 0;
      for (const row of importRows(payload, "adminUsers")) {
        const email = typeof row.email === "string" ? row.email.trim().toLowerCase() : "";
        const name = typeof row.name === "string" ? row.name.trim() : "";
        if (!email || !name) continue;
        const normalized = normalizeImportedRow(row);
        const [created] = await tx.insert(adminUsersTable).values({
          id: typeof row.id === "number" ? row.id : undefined,
          name,
          email,
          passwordHash: "!imported-password-reset-required",
          isActive: false,
          createdAt: normalized.createdAt as Date | undefined,
          updatedAt: normalized.updatedAt as Date | undefined,
        }).onConflictDoNothing().returning({ id: adminUsersTable.id });
        if (created) administratorsPendingReset += 1;
      }

      await synchronizeImportedSequences(tx);
      return { ...counts, administratorsPendingReset };
    });

    res.json({
      ok: true,
      imported,
      administratorsPendingReset: imported.administratorsPendingReset,
      note: "La importación es idempotente. Las cuentas administrativas nuevas quedan inactivas hasta restablecer su contraseña.",
      excluded: ["secret settings", "password hashes", "provider credentials", "sessions", "analytics"],
    });
  } catch (error) {
    req.log.error({ err: error }, "Admin data backup import failed");
    res.status(400).json({
      error: error instanceof Error ? error.message : "No se pudo importar el respaldo.",
    });
  }
});

export default router;