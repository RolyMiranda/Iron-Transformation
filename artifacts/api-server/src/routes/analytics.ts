import { Router, type IRouter } from "express";
import { and, desc, eq, gte, inArray, lt, sql } from "drizzle-orm";
import { db, analyticsEventsTable, visitorPresenceTable } from "@workspace/db";
import { adminAuth } from "../middleware/adminAuth";
import { z } from "zod";
import { GetCatalogDownloadStatsResponse } from "@workspace/api-zod";
import { aggregateQuoteFunnel, type QuoteFunnelEventName } from "../lib/analyticsFunnel";
import rateLimit from "express-rate-limit";
import {
  PRESENCE_TTL_MS,
  VisitorPresenceBody,
  normalizeLocationArea,
  presenceExpiry,
  summarizePresence,
} from "../lib/visitorPresence";
import { sanitizeQuoteMetadata, sanitizeQuotePagePath } from "../lib/analyticsEventSanitizer";
import { hasAcceptedAnalyticsConsent } from "../lib/analyticsConsent";

const router: IRouter = Router();
const CATALOG_DOWNLOAD_IDS = ["product-catalog", "design-gallery"] as const;
type CatalogDownloadId = typeof CATALOG_DOWNLOAD_IDS[number];
const catalogDownloadIdSet = new Set<string>(CATALOG_DOWNLOAD_IDS);
const catalogIdExpression = sql<string>`${analyticsEventsTable.metadata}->>'catalog_id'`;

const presenceLimiter = rateLimit({
  windowMs: 60_000,
  limit: 12,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many presence updates. Please try again shortly." },
});

const QUOTE_FUNNEL_EVENT_NAMES = new Set<QuoteFunnelEventName>([
  "quote_cta_clicked",
  "quote_form_loaded",
  "quote_first_response",
  "quote_started",
  "quote_step_completed",
  "quote_submitted",
  "quote_step_viewed",
  "quote_activity",
  "quote_validation_failed",
  "quote_submit_attempted",
  "quote_submit_failed",
  "quote_submission_filtered",
]);

async function removeExpiredPresence(now = Date.now()): Promise<void> {
  await db.delete(visitorPresenceTable).where(lt(visitorPresenceTable.lastSeenAt, presenceExpiry(now)));
}

const AnalyticsEventBody = z.object({
  eventName: z.enum([
    "page_view",
    "quote_cta_clicked",
    "quote_form_loaded",
    "quote_first_response",
    "quote_started",
    "quote_submitted",
    "quote_step_completed",
    "quote_step_viewed",
    "quote_activity",
    "quote_validation_failed",
    "quote_submit_attempted",
    "quote_submit_failed",
    "quote_submission_filtered",
    "phone_click",
    "whatsapp_click",
    "portfolio_view",
    "product_view",
    "product_added_to_cart",
    "checkout_started",
    "checkout_payment_started",
    "checkout_completed",
    "catalog_filter_used",
    "catalog_download",
    "portfolio_filter_used",
  ]),
  pagePath: z.string().max(300).optional(),
  source: z.string().max(100).optional(),
  metadata: z.record(z.union([z.string(), z.number(), z.boolean(), z.null()])).optional(),
});

router.post("/analytics/events", async (req, res): Promise<void> => {
  if (!hasAcceptedAnalyticsConsent(req.headers.cookie)) {
    res.sendStatus(204);
    return;
  }

  const parsed = AnalyticsEventBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  if (
    parsed.data.eventName === "catalog_download" &&
    (typeof parsed.data.metadata?.catalog_id !== "string" ||
      !catalogDownloadIdSet.has(parsed.data.metadata.catalog_id))
  ) {
    res.status(400).json({ error: "A valid catalog ID is required for download events." });
    return;
  }
  const isQuoteFunnelEvent = QUOTE_FUNNEL_EVENT_NAMES.has(parsed.data.eventName as QuoteFunnelEventName);
  const metadata = isQuoteFunnelEvent
    ? { ...sanitizeQuoteMetadata(parsed.data.metadata), consentVerified: true }
    : parsed.data.metadata ?? {};
  await db.insert(analyticsEventsTable).values({
    ...parsed.data,
    pagePath: isQuoteFunnelEvent ? sanitizeQuotePagePath(parsed.data.pagePath) : parsed.data.pagePath,
    source: isQuoteFunnelEvent
      ? null
      : parsed.data.source ?? (typeof parsed.data.metadata?.page_source === "string" ? parsed.data.metadata.page_source : null),
    metadata,
  });
  res.sendStatus(204);
});

router.post("/analytics/presence", presenceLimiter, async (req, res): Promise<void> => {
  const parsed = VisitorPresenceBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "A valid anonymous session, page path, and location are required." });
    return;
  }

  const now = new Date();
  await removeExpiredPresence(now.getTime());
  await db.insert(visitorPresenceTable).values({
    sessionId: parsed.data.sessionId,
    currentPath: parsed.data.pagePath,
    locationArea: normalizeLocationArea(parsed.data.location),
    lastSeenAt: now,
    createdAt: now,
  }).onConflictDoUpdate({
    target: visitorPresenceTable.sessionId,
    set: {
      currentPath: parsed.data.pagePath,
      locationArea: normalizeLocationArea(parsed.data.location),
      lastSeenAt: now,
    },
  });

  res.sendStatus(204);
});

router.get("/analytics/summary", adminAuth, async (_req, res): Promise<void> => {
  const since = new Date();
  since.setDate(since.getDate() - 30);
  const rows = await db
    .select({ eventName: analyticsEventsTable.eventName, count: sql<number>`count(*)` })
    .from(analyticsEventsTable)
    .where(gte(analyticsEventsTable.createdAt, since))
    .groupBy(analyticsEventsTable.eventName);
  const summary = Object.fromEntries(rows.map((row) => [row.eventName, Number(row.count)]));
  res.json({ since: since.toISOString(), ...summary });
});

router.get("/analytics/catalog-downloads", adminAuth, async (_req, res): Promise<void> => {
  const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
  const countRows = await db
    .select({
      catalogId: catalogIdExpression,
      downloadsAllTime: sql<number>`count(*)::int`,
      downloadsLast30Days: sql<number>`count(*) filter (where ${analyticsEventsTable.createdAt} >= ${since})::int`,
      lastDownloadedAt: sql<Date | null>`max(${analyticsEventsTable.createdAt})`,
    })
    .from(analyticsEventsTable)
    .where(and(
      eq(analyticsEventsTable.eventName, "catalog_download"),
      inArray(catalogIdExpression, [...CATALOG_DOWNLOAD_IDS]),
    ))
    .groupBy(catalogIdExpression);

  const recentRows = await db
    .select({
      catalogId: catalogIdExpression,
      createdAt: analyticsEventsTable.createdAt,
      pagePath: analyticsEventsTable.pagePath,
    })
    .from(analyticsEventsTable)
    .where(and(
      eq(analyticsEventsTable.eventName, "catalog_download"),
      inArray(catalogIdExpression, [...CATALOG_DOWNLOAD_IDS]),
    ))
    .orderBy(desc(analyticsEventsTable.createdAt))
    .limit(50);

  const countsById = new Map(countRows.map((row) => [row.catalogId, row]));
  const catalogs = CATALOG_DOWNLOAD_IDS.map((catalogId) => {
    const row = countsById.get(catalogId);
    return {
      catalogId,
      downloadsAllTime: Number(row?.downloadsAllTime ?? 0),
      downloadsLast30Days: Number(row?.downloadsLast30Days ?? 0),
      lastDownloadedAt: row?.lastDownloadedAt?.toISOString() ?? null,
    };
  });

  res.json(GetCatalogDownloadStatsResponse.parse({
    since: since.toISOString(),
    windowDays: 30,
    totalDownloads: catalogs.reduce((total, catalog) => total + catalog.downloadsAllTime, 0),
    catalogs,
    recent: recentRows.map((row) => ({
      catalogId: row.catalogId as CatalogDownloadId,
      createdAt: row.createdAt.toISOString(),
      pagePath: row.pagePath,
    })),
    consentedOnly: true,
  }));
});

router.get("/analytics/quote-funnel", adminAuth, async (_req, res): Promise<void> => {
  const since = new Date();
  since.setDate(since.getDate() - 30);
  const funnelEventNames: QuoteFunnelEventName[] = [
    "quote_cta_clicked",
    "quote_form_loaded",
    "quote_first_response",
    "quote_started",
    "quote_step_completed",
    "quote_submitted",
    "quote_step_viewed",
    "quote_activity",
    "quote_validation_failed",
    "quote_submit_attempted",
    "quote_submit_failed",
    "quote_submission_filtered",
  ];
  const rows = await db
    .select({
      eventName: analyticsEventsTable.eventName,
      metadata: analyticsEventsTable.metadata,
      createdAt: analyticsEventsTable.createdAt,
      pagePath: analyticsEventsTable.pagePath,
    })
    .from(analyticsEventsTable)
    .where(and(
      gte(analyticsEventsTable.createdAt, since),
      inArray(analyticsEventsTable.eventName, funnelEventNames),
    ));

  const metrics = aggregateQuoteFunnel(rows.map((row) => ({
    eventName: row.eventName as QuoteFunnelEventName,
    metadata: row.metadata,
    createdAt: row.createdAt,
    pagePath: row.pagePath,
  })));
  res.json({
    since: since.toISOString(),
    windowDays: 30,
    ...metrics,
  });
});

router.get("/analytics/live", adminAuth, async (_req, res): Promise<void> => {
  const now = Date.now();
  await removeExpiredPresence(now);
  const rows = await db
    .select({
      currentPath: visitorPresenceTable.currentPath,
      locationArea: visitorPresenceTable.locationArea,
    })
    .from(visitorPresenceTable)
    .where(gte(visitorPresenceTable.lastSeenAt, presenceExpiry(now)));

  const summary = summarizePresence(rows);
  res.json({
    activeVisitors: summary.activeVisitors,
    updatedAt: new Date(now).toISOString(),
    ttlSeconds: PRESENCE_TTL_MS / 1000,
    pages: summary.pages,
    locations: summary.locations,
  });
});

export default router;