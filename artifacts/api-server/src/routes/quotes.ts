import { Router, type IRouter, type Request, type Response } from "express";
import { usableQuoteDraftContactSql } from "../lib/quoteDraftContact";
import { quoteAttachmentPaths } from "../lib/quoteAttachmentPaths";
import { hasUsableQuoteDraftContact } from "../lib/quoteContact";
import { Readable } from "node:stream";
import { and, asc, desc, eq, gte, inArray, isNotNull, lt, lte, sql, type SQL } from "drizzle-orm";
import { z } from "zod";
import {
  db,
  chatConversationsTable,
  chatMessagesTable,
  customersTable,
  ordersTable,
  quotesTable,
  quoteDraftsTable,
  quoteFollowUpUpdatesTable,
  quoteWorkflowsTable,
  quoteWorkflowHistoryTable,
  quoteAppointmentsTable,
  lauraVoiceCallsTable,
  reviewSettingsTable,
  gateCatalogTable,
} from "@workspace/db";
import {
  ListQuotesQueryParams,
  GetQuoteReportQueryParams,
  GetQuoteReportResponse,
  CreateQuoteBody,
  UpdateQuoteParams,
  UpdateQuoteBody,
  DeleteQuoteParams,
  UpdateAdminQuoteColorPaletteBody,
} from "@workspace/api-zod";
import { adminAuth, getAdminSession } from "../middleware/adminAuth";
import {
  sendQuoteAppointmentConfirmationEmail,
  sendQuoteConfirmationEmail,
  sendQuoteNotificationEmail,
  sendQuoteReviewEmail,
} from "../lib/emailMarketing";
import { notifyAdmin } from "../lib/adminNotifications";
import rateLimit from "express-rate-limit";
import { createOrderNumber } from "../lib/orderNumber";
import { classifyQuoteSubmission } from "../lib/quoteSubmissionFilter";
import {
  getMissingQuoteLocationFields,
  getQuoteContactChannel,
  isValidQuoteContactEmail,
  isValidQuoteContactSelection,
  isValidQuotePhone,
  normalizeQuoteEmail,
  type QuoteLocationField,
} from "../lib/quoteContact";
import { auditActor, syncProjectDossierFromQuote } from "../lib/projectDossiers";
import { callCompletion } from "../lib/aiProvider";
import { sendLeadAlertSms } from "../lib/smsAlerts";
import { getQuoteColorPalette, saveQuoteColorPalette } from "../lib/quoteColorPalette";
import { ObjectNotFoundError, ObjectStorageService } from "../lib/objectStorage";
import { isLocalStorage, serveLocalObject } from "../lib/localStorage";
import {
  QUOTE_UPLOAD_TYPES,
  inspectStoredObject,
  normalizeStoredObjectPath,
  extensionForMime,
  safeObjectDisposition,
  validateStoredUpload,
} from "../lib/uploadValidation";
import { evaluateQuoteServiceArea } from "../lib/quoteServiceArea";
import { reverseLookupAddress, searchAddressSuggestions } from "../lib/addressLookup";
import {
  getGoogleCalendarBusyIntervals,
  overlapsGoogleCalendarBusyTime,
  syncBookedAppointmentToGoogleCalendar,
} from "../lib/googleCalendar";
import {
  createBookingToken,
  createBookingTokenHash,
  findAvailableAppointmentSlot,
  getAppointmentDateBounds,
  getQuoteAppointmentConfig,
  queueQuoteAppointment,
  type AppointmentConfig,
} from "../lib/quoteAppointments";

const router: IRouter = Router();
const quoteAttachmentStorage = new ObjectStorageService();
const QUOTE_ATTACHMENT_MAX_BYTES = 20 * 1024 * 1024;

async function validateQuoteAttachmentPaths(
  paths: string[],
  req: Request,
  res: Response,
): Promise<string[] | null> {
  if (paths.length > 6) {
    res.status(400).json({ error: "Attach no more than six images or PDFs." });
    return null;
  }
  const normalized: string[] = [];
  for (const value of paths) {
    const objectPath = normalizeStoredObjectPath(value);
    if (!objectPath) {
      res.status(400).json({ error: "A quote attachment path is invalid." });
      return null;
    }
    try {
      const inspection = await inspectStoredObject(objectPath, quoteAttachmentStorage);
      if (!validateStoredUpload(inspection, {
        allowedTypes: QUOTE_UPLOAD_TYPES,
        maxBytes: QUOTE_ATTACHMENT_MAX_BYTES,
      })) {
        res.status(400).json({ error: "Quote attachments must be valid images or PDFs up to 20 MB." });
        return null;
      }
    } catch (error) {
      if (error instanceof ObjectNotFoundError) {
        res.status(400).json({ error: "A quote attachment could not be found." });
        return null;
      }
      req.log.error({ err: error }, "Failed to inspect quote attachment");
      res.status(503).json({ error: "Quote attachments could not be verified right now." });
      return null;
    }
    normalized.push(objectPath);
  }
  return normalized;
}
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
const publicQuoteDraftLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  limit: 120,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many draft updates. Please try again shortly." },
});
const publicRecommendationLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  limit: 60,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many recommendation requests. Please try again shortly." },
});
const publicAddressLookupLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  limit: 120,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many address lookup requests. Please try again shortly." },
});

type BackupRecord = Record<string, unknown>;
class AppointmentSlotUnavailableError extends Error {}

const backupPayloadSchema = z.object({
  quotes: z.array(z.record(z.string(), z.unknown())).default([]),
  orders: z.array(z.record(z.string(), z.unknown())).default([]),
  chatConversations: z.array(z.record(z.string(), z.unknown())).default([]),
  chatMessages: z.array(z.record(z.string(), z.unknown())).default([]),
  quoteFollowUpUpdates: z.array(z.record(z.string(), z.unknown())).default([]),
  quoteWorkflows: z.array(z.record(z.string(), z.unknown())).default([]),
  quoteWorkflowHistory: z.array(z.record(z.string(), z.unknown())).default([]),
}).passthrough();

const quoteFollowUpStatuses = [
  "needs_review",
  "contacted",
  "visit_scheduled",
  "visited",
  "awaiting_final_price",
  "price_sent",
  "awaiting_customer",
  "follow_up",
  "closed",
] as const;
const quoteFollowUpStatusSet = new Set<string>(quoteFollowUpStatuses);

function normalizedFollowUpStatus(value: string, legacyStatus: string): typeof quoteFollowUpStatuses[number] {
  if (quoteFollowUpStatusSet.has(value)) return value as typeof quoteFollowUpStatuses[number];
  if (legacyStatus === "accepted" || legacyStatus === "rejected") return "closed";
  if (legacyStatus === "reviewed") return "follow_up";
  return "needs_review";
}

const followUpUpdateBodySchema = z.object({
  followUpStatus: z.enum(quoteFollowUpStatuses),
  visitAt: z.string().datetime().nullable().optional(),
  note: z.string().trim().max(2000).optional(),
});

function dateKeyInTimeZone(value: Date, timezone: string): string {
  let selectedTimeZone = timezone;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: selectedTimeZone }).format(value);
  } catch {
    selectedTimeZone = "America/New_York";
  }
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", {
      timeZone: selectedTimeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).formatToParts(value).map(({ type, value: part }) => [type, part]),
  );
  return `${parts.year}-${parts.month}-${parts.day}`;
}

function backupString(record: BackupRecord, key: string, fallback = ""): string {
  const value = record[key];
  return typeof value === "string" ? value : fallback;
}

function backupNullableString(record: BackupRecord, key: string): string | null {
  const value = record[key];
  return typeof value === "string" && value.length > 0 ? value : null;
}

function backupNumber(record: BackupRecord, key: string): number | null {
  const value = record[key];
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() !== "" && Number.isFinite(Number(value))) return Number(value);
  return null;
}

function backupInteger(record: BackupRecord, key: string): number | null {
  const value = backupNumber(record, key);
  return value !== null && Number.isInteger(value) ? value : null;
}

function backupBoolean(record: BackupRecord, key: string, fallback = false): boolean {
  return typeof record[key] === "boolean" ? record[key] as boolean : fallback;
}

function backupDate(record: BackupRecord, key: string, fallback: Date | null = null): Date | null {
  const value = record[key];
  if (value === null || value === undefined || value === "") return fallback;
  const date = new Date(String(value));
  if (Number.isNaN(date.getTime())) throw new Error(`Invalid backup date: ${key}`);
  return date;
}

function backupId(record: BackupRecord, key: string): number {
  const value = backupInteger(record, key);
  if (value === null || value <= 0) throw new Error(`Missing backup id: ${key}`);
  return value;
}

function backupJsonArray(record: BackupRecord, key: string): string[] {
  return Array.isArray(record[key]) ? record[key].filter((value): value is string => typeof value === "string") : [];
}

function backupItems(record: BackupRecord): Array<{ productId?: number; name: string; quantity: number; unitPrice: number }> {
  if (!Array.isArray(record.items)) return [];
  return record.items.flatMap((item) => {
    if (!item || typeof item !== "object") return [];
    const value = item as BackupRecord;
    const name = backupString(value, "name");
    if (!name) return [];
    return [{
      productId: backupInteger(value, "productId") ?? undefined,
      name,
      quantity: backupNumber(value, "quantity") ?? 1,
      unitPrice: backupNumber(value, "unitPrice") ?? 0,
    }];
  });
}

// Price estimation logic
function estimateQuote(data: { projectType: string; material?: string | null; width?: number; height?: number; sections?: number }) {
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

const quoteContactBody = CreateQuoteBody.superRefine((data, context) => {
  if (data.customerName.trim().length < 2) {
    context.addIssue({ code: z.ZodIssueCode.too_small, minimum: 2, type: "string", inclusive: true, path: ["customerName"], message: "Name is required." });
  }
  const contactChannel = getQuoteContactChannel(data);
  if (!isValidQuoteContactSelection(data)) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      path: [contactChannel === "email" ? "customerEmail" : "customerPhone"],
      message: contactChannel === "email"
        ? "A valid email address is required when email contact is selected."
        : "A valid phone number is required when phone contact is selected.",
    });
  }
  if (data.projectType.trim().length < 2) {
    context.addIssue({ code: z.ZodIssueCode.too_small, minimum: 2, type: "string", inclusive: true, path: ["projectType"], message: "Project type is required." });
  }

  if (Boolean(data.appointmentDate) !== Boolean(data.appointmentStartTime)) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["appointmentDate"],
      message: "Choose both a visit date and time, or leave both empty.",
    });
  }
  if (data.appointmentPreference === "book" && !data.appointmentDate) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ["appointmentDate"], message: "Choose a visit date and time to book a visit." });
  }
  if (data.appointmentPreference && data.appointmentPreference !== "book" && data.appointmentDate) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ["appointmentDate"], message: "A visit time cannot be included with this appointment preference." });
  }

  const missingLocationFields = getMissingQuoteLocationFields(
    data,
    data.pageSource === "home-studio" || data.pageSource === "quote-quick" || data.pageSource === "virtual-showroom",
  );
  const locationErrorMessages = {
    city: "City is required.",
  } satisfies Record<QuoteLocationField, string>;
  for (const field of missingLocationFields) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      path: [field],
      message: locationErrorMessages[field],
    });
  }
  if ((data.pageSource === "quote-quick" || data.pageSource === "virtual-showroom") && !/^\d{5}(?:-\d{4})?$/.test(data.zipCode?.trim() ?? "")) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ["zipCode"], message: "A valid ZIP code is required for a quick quote." });
  }
  if (data.fulfillmentOption !== undefined && !["installation", "fabrication_delivery", "fabrication_pickup"].includes(data.fulfillmentOption)) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ["fulfillmentOption"], message: "Choose installation, fabrication and delivery, or fabrication and workshop pickup." });
  }
  if (contactChannel !== "email" && !isValidQuoteContactEmail(data.customerEmail, false)) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["customerEmail"],
      message: "Enter a valid email address or leave it blank.",
    });
  }
});

const recommendationBody = z.object({
  projectId: z.enum(["gate", "rail", "door", "fence", "balcony", "ornament"]),
  contextId: z.enum(["home", "builder", "commercial"]),
  material: z.string().trim().max(120).optional(),
  finish: z.string().trim().max(120).optional(),
});

const recommendationOptions = [
  {
    id: "Modern Minimalist",
    names: { en: "Quiet geometry", es: "Geometría serena" },
    descriptors: { en: "Modern Minimalist", es: "Minimalismo moderno" },
    fit: ["door", "rail", "fence", "balcony"],
  },
  {
    id: "Mediterranean",
    names: { en: "Forged movement", es: "Movimiento forjado" },
    descriptors: { en: "Mediterranean", es: "Mediterráneo" },
    fit: ["gate", "fence", "balcony", "ornament"],
  },
  {
    id: "Industrial",
    names: { en: "Tactile structure", es: "Estructura táctil" },
    descriptors: { en: "Industrial", es: "Industrial" },
    fit: ["rail", "door", "fence", "balcony"],
  },
] as const;

type RecommendationOption = (typeof recommendationOptions)[number];

function deterministicRecommendations(projectId: string): RecommendationOption[] {
  const matches = recommendationOptions.filter((option) => option.fit.includes(projectId as never));
  const rest = recommendationOptions.filter((option) => !matches.includes(option));
  return [...matches, ...rest].slice(0, 2);
}

function parseRecommendationIds(text: string): string[] {
  try {
    const normalized = text.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "").trim();
    const parsed: unknown = JSON.parse(normalized);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((value): value is string => typeof value === "string");
  } catch {
    return [];
  }
}

function recommendationReason(
  option: RecommendationOption,
  projectId: string,
  language: "en" | "es",
): string {
  const reasons = {
    en: {
      "Modern Minimalist": projectId === "door" ? "Keeps the entry calm and architectural." : "Keeps the lines clean and easy to live with.",
      Mediterranean: "Brings a softer forged movement to the property.",
      Industrial: "Makes the structure and hand-finished texture part of the design.",
    },
    es: {
      "Modern Minimalist": projectId === "door" ? "Mantiene la entrada serena y arquitectónica." : "Mantiene líneas limpias y fáciles de vivir.",
      Mediterranean: "Aporta un movimiento forjado más cálido a la propiedad.",
      Industrial: "Hace de la estructura y la textura manual parte del diseño.",
    },
  } as const;
  return reasons[language][option.id];
}

// ── Public: recommend catalogued design directions ───────────────────────────
router.post("/quotes/recommendations", publicRecommendationLimiter, async (req, res): Promise<void> => {
  const parsed = recommendationBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid recommendation request." });
    return;
  }

  const language = req.headers["accept-language"]?.toLowerCase().startsWith("es") ? "es" : "en";
  if (parsed.data.projectId === "gate") {
    const gates = await db
      .select({
        id: gateCatalogTable.id,
        code: gateCatalogTable.code,
        name: gateCatalogTable.name,
        nameEn: gateCatalogTable.nameEn,
        nameEs: gateCatalogTable.nameEs,
        material: gateCatalogTable.material,
        imageUrl: gateCatalogTable.imageUrl,
        descriptionEn: gateCatalogTable.descriptionEn,
        descriptionEs: gateCatalogTable.descriptionEs,
      })
      .from(gateCatalogTable)
      .where(eq(gateCatalogTable.isActive, true))
      .orderBy(desc(gateCatalogTable.isFeatured), asc(gateCatalogTable.sortOrder), asc(gateCatalogTable.id))
      .limit(3);

    res.json({
      recommendations: [],
      gateModels: gates.map((gate) => ({
        ...gate,
        name: language === "es"
          ? (gate.nameEs || gate.name)
          : (gate.nameEn || gate.name),
        description: language === "es"
          ? (gate.descriptionEs || gate.descriptionEn)
          : (gate.descriptionEn || gate.descriptionEs),
      })),
      source: "catalog",
    });
    return;
  }

  const fallback = deterministicRecommendations(parsed.data.projectId);
  let orderedIds: string[] = fallback.map((option) => option.id);
  let source: "catalog" | "ai" = "catalog";

  try {
    const response = await callCompletion(
      [
        {
          role: "system",
          content: [
            "You recommend design directions for a custom ironwork quote.",
            "Only choose IDs from the supplied list. Do not invent products, materials, prices, or styles.",
            "Return only a JSON array with exactly two IDs, in order of fit.",
          ].join(" "),
        },
        {
          role: "user",
          content: JSON.stringify({
            project: parsed.data.projectId,
            context: parsed.data.contextId,
            material: parsed.data.material ?? null,
            finish: parsed.data.finish ?? null,
            availableDirections: recommendationOptions.map(({ id, descriptors }) => ({ id, descriptor: descriptors[language] })),
          }),
        },
      ],
      { max_tokens: 120 },
    );
    const allowedIds = new Set(recommendationOptions.map((option) => option.id));
    const aiIds = [...new Set(parseRecommendationIds(response).filter((id) => allowedIds.has(id as never)))];
    if (aiIds.length >= 2) {
      orderedIds = aiIds.slice(0, 2);
      source = "ai";
    }
  } catch {
    // Recommendations are an enhancement. The catalog-backed order is always safe.
  }

  const recommendations = orderedIds
    .map((id) => recommendationOptions.find((option) => option.id === id))
    .filter((option): option is RecommendationOption => Boolean(option))
    .map((option) => ({
      id: option.id,
      name: option.names[language],
      descriptor: option.descriptors[language],
      reason: recommendationReason(option, parsed.data.projectId, language),
    }));
  res.json({ recommendations, source });
});

// ── Public: customer submits a quote ──────────────────────────────────────

router.get("/quotes/service-area", publicQuoteLimiter, async (req, res): Promise<void> => {
  const zipCode = typeof req.query.zipCode === "string" ? req.query.zipCode.trim() : "";
  const fulfillmentOption = req.query.fulfillmentOption === "fabrication_delivery"
    ? "fabrication_delivery"
    : req.query.fulfillmentOption === "fabrication_pickup"
      ? "fabrication_pickup"
      : "installation";
  if (!/^\d{5}(?:-\d{4})?$/.test(zipCode)) {
    res.status(400).json({ error: "A valid ZIP code is required." });
    return;
  }
  const result = await evaluateQuoteServiceArea(zipCode, { fulfillmentOption });
  res.json(result);
});

router.get("/quotes/address-search", publicAddressLookupLimiter, async (req, res): Promise<void> => {
  const query = typeof req.query.q === "string" ? req.query.q.trim() : "";
  if (query.length < 4 || query.length > 120) {
    res.status(400).json({ error: "A street address search must be between 4 and 120 characters." });
    return;
  }
  try {
    const suggestions = await searchAddressSuggestions(query);
    res.json({ suggestions });
  } catch (error) {
    req.log.warn({ err: error }, "Address search failed");
    res.status(502).json({ error: "Address search is temporarily unavailable." });
  }
});

router.get("/quotes/address-reverse", publicAddressLookupLimiter, async (req, res): Promise<void> => {
  const latitude = Number(req.query.lat);
  const longitude = Number(req.query.lon);
  if (!Number.isFinite(latitude) || latitude < -90 || latitude > 90 || !Number.isFinite(longitude) || longitude < -180 || longitude > 180) {
    res.status(400).json({ error: "Valid latitude and longitude are required." });
    return;
  }
  try {
    const suggestion = await reverseLookupAddress(latitude, longitude);
    if (!suggestion) {
      res.status(404).json({ error: "No address was found for this location." });
      return;
    }
    res.json({ suggestion });
  } catch (error) {
    req.log.warn({ err: error }, "Reverse address lookup failed");
    res.status(502).json({ error: "Location lookup is temporarily unavailable." });
  }
});

router.get("/quotes/color-palette", async (req, res): Promise<void> => {
  try {
    res.json({ colors: await getQuoteColorPalette() });
  } catch (error) {
    req.log.error({ err: error }, "Could not load quote color palette");
    res.status(500).json({ error: "Quote finish colors are temporarily unavailable." });
  }
});

router.get("/admin/quotes/color-palette", adminAuth, async (req, res): Promise<void> => {
  try {
    res.json({ colors: await getQuoteColorPalette(true) });
  } catch (error) {
    req.log.error({ err: error }, "Could not load admin quote color palette");
    res.status(500).json({ error: "Quote finish colors could not be loaded." });
  }
});

router.put("/admin/quotes/color-palette", adminAuth, async (req, res): Promise<void> => {
  const parsed = UpdateAdminQuoteColorPaletteBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  try {
    const colors = await saveQuoteColorPalette(parsed.data.colors);
    res.json({ colors });
  } catch (error) {
    req.log.warn({ err: error }, "Could not save admin quote color palette");
    res.status(400).json({ error: error instanceof Error ? error.message : "Invalid quote color palette." });
  }
});

const quoteDraftBodySchema = z.object({
  flowId: z.string().uuid(),
  projectId: z.enum(["gate", "rail", "door", "fence", "balcony", "ornament"]),
  contextId: z.enum(["home", "builder", "commercial"]),
  step: z.number().int().min(1).max(3),
  formData: z.record(z.string(), z.union([z.string().max(6000), z.boolean()]))
    .refine((value) => Object.keys(value).length <= 40),
  uploadedPhotos: z.array(z.object({
    name: z.string().trim().max(200),
    url: z.string().trim().max(2000),
  })).max(10).default([]),
});

function draftText(
  formData: Record<string, string | boolean>,
  ...keys: string[]
): string | null {
  for (const key of keys) {
    const value = formData[key];
    if (typeof value === "string" && value.trim()) return value.trim();
  }
  return null;
}

function isRealCalendarDate(value: string): boolean {
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

router.post("/quotes/drafts", publicQuoteDraftLimiter, async (req, res): Promise<void> => {
  const parsed = quoteDraftBodySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid quote draft." });
    return;
  }
  const [draft] = await db.insert(quoteDraftsTable).values({
    ...parsed.data,
    updatedAt: new Date(),
  }).onConflictDoUpdate({
    target: quoteDraftsTable.flowId,
    set: {
      projectId: parsed.data.projectId,
      contextId: parsed.data.contextId,
      step: parsed.data.step,
      formData: parsed.data.formData,
      uploadedPhotos: parsed.data.uploadedPhotos,
      updatedAt: new Date(),
    },
  }).returning({ id: quoteDraftsTable.id });
  res.json({ saved: Boolean(draft) });
});

router.delete("/quotes/drafts/:flowId", publicQuoteLimiter, async (req, res): Promise<void> => {
  const flowId = z.string().uuid().safeParse(req.params.flowId);
  if (!flowId.success) {
    res.status(400).json({ error: "Invalid quote draft." });
    return;
  }
  await db.delete(quoteDraftsTable).where(eq(quoteDraftsTable.flowId, flowId.data));
  res.status(204).end();
});

router.get("/quotes/drafts", adminAuth, async (_req, res): Promise<void> => {
  const cutoff = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
  const drafts = await db.select().from(quoteDraftsTable)
    .where(and(gte(quoteDraftsTable.updatedAt, cutoff), usableQuoteDraftContactSql()))
    .orderBy(desc(quoteDraftsTable.updatedAt))
    .limit(100);
  res.json({ drafts });
});

router.post("/quotes", publicQuoteLimiter, async (req, res): Promise<void> => {
  const parsed = quoteContactBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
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
  const input = parsed.data;
  const verifiedAttachmentPaths = await validateQuoteAttachmentPaths(
    input.imageUrls ?? [],
    req,
    res,
  );
  if (!verifiedAttachmentPaths) return;
  const submittedZip = input.zipCode?.trim() ?? "";
  if (submittedZip && !/^\d{5}(?:-\d{4})?$/.test(submittedZip)) {
    res.status(400).json({ error: "Enter a valid five-digit ZIP code.", code: "INVALID_ZIP" });
    return;
  }
  const finishColorId = input.finishColorId?.trim();
  if (input.finishColorId !== undefined && !finishColorId) {
    res.status(400).json({ error: "Choose a valid finish color." });
    return;
  }
  let selectedFinishColor: Awaited<ReturnType<typeof getQuoteColorPalette>>[number] | null = null;
  if (finishColorId) {
    const availableColors = await getQuoteColorPalette();
    selectedFinishColor = availableColors.find((color) => color.id === finishColorId) ?? null;
    if (!selectedFinishColor) {
      res.status(400).json({ error: "That finish color is no longer available. Choose another color." });
      return;
    }
  }
  const customerEmail = normalizeQuoteEmail(input.customerEmail);
  const contactPreference = input.contactPreference?.trim().toLowerCase() || (customerEmail ? "email" : "phone");
  const { finishColorId: _finishColorId, ...quoteInput } = input;
  const attributionHeader = (key: string) => {
    const value = req.get(`x-${key}`);
    return value?.trim().slice(0, 500) || null;
  };
  const quoteData = {
    ...quoteInput,
    customerName: input.customerName.trim(),
    customerEmail,
    customerPhone: input.customerPhone?.trim() || null,
    siteAddress: input.siteAddress?.trim() || null,
    city: typeof input.city === "string" && input.city.trim() ? input.city.trim() : null,
    siteState: input.siteState?.trim() || null,
    zipCode: input.zipCode?.trim() || null,
    projectType: input.projectType.trim(),
    customerType: input.customerType ?? null,
    style: input.style?.trim() || null,
    material: input.material?.trim() || null,
    finish: input.finish?.trim() || (selectedFinishColor?.nameEn ?? null),
    finishColorHex: selectedFinishColor?.hex ?? null,
    gateCatalogCode: input.gateCatalogCode?.trim() || null,
    gateCatalogName: input.gateCatalogName?.trim() || null,
    fenceCatalogCode: input.fenceCatalogCode?.trim() || null,
    fenceCatalogName: input.fenceCatalogName?.trim() || null,
    stairRailingCatalogCode: input.stairRailingCatalogCode?.trim() || null,
    stairRailingCatalogName: input.stairRailingCatalogName?.trim() || null,
    notes: input.notes?.trim() || null,
    contactPreference,
    automatedVoiceCallConsent: false,
    automatedVoiceCallConsentAt: null,
    transactionalSmsConsent: false,
    transactionalSmsConsentAt: null,
    fulfillmentOption: input.fulfillmentOption ?? null,
    pageSource: input.pageSource?.trim() || null,
    utmSource: attributionHeader("utm-source"),
    utmMedium: attributionHeader("utm-medium"),
    utmCampaign: attributionHeader("utm-campaign"),
    utmTerm: attributionHeader("utm-term"),
    utmContent: attributionHeader("utm-content"),
    gclid: attributionHeader("gclid"),
    gbraid: attributionHeader("gbraid"),
    wbraid: attributionHeader("wbraid"),
    imageUrls: verifiedAttachmentPaths,
  };
  const appointmentDate = input.appointmentDate || null;
  const appointmentStartTime = input.appointmentStartTime || null;
  let appointmentConfig: AppointmentConfig | null = null;
  let appointmentBounds: ReturnType<typeof getAppointmentDateBounds> = null;
  if (appointmentDate && appointmentStartTime) {
    appointmentConfig = await getQuoteAppointmentConfig();
    if (!appointmentConfig.enabled) {
      res.status(409).json({ error: "Online visit scheduling is temporarily unavailable. Choose to coordinate a time with our team." });
      return;
    }
    appointmentBounds = getAppointmentDateBounds(appointmentDate, appointmentConfig.timezone);
    if (!appointmentBounds) {
      res.status(400).json({ error: "Choose a valid visit date and time." });
      return;
    }
  }
  let appointmentCalendarBusy: Array<{ start: Date; end: Date }> = [];
  if (appointmentDate && appointmentBounds && appointmentConfig?.googleCalendarSyncEnabled) {
    try {
      appointmentCalendarBusy = await getGoogleCalendarBusyIntervals(
        appointmentConfig.googleCalendarId,
        appointmentBounds.start,
        appointmentBounds.end,
      );
    } catch (error) {
      req.log.error({ err: error }, "Could not verify Google Calendar availability for quote");
      res.status(502).json({ error: "We couldn't confirm that visit time is free. Choose another time or contact us." });
      return;
    }
  }
  const serviceArea = quoteData.fulfillmentOption && quoteData.zipCode && /^\d{5}(?:-\d{4})?$/.test(quoteData.zipCode)
    ? await evaluateQuoteServiceArea(quoteData.zipCode, { fulfillmentOption: quoteData.fulfillmentOption })
    : null;
  const {
    captchaToken: _captchaToken,
    captchaAnswer: _captchaAnswer,
    appointmentDate: _appointmentDate,
    appointmentStartTime: _appointmentStartTime,
    appointmentPreference: _appointmentPreference,
    ...quoteValues
  } = quoteData;
  const { estimatedMin, estimatedMax } = estimateQuote(quoteValues);
  let created: {
    quote: typeof quotesTable.$inferSelect;
    appointment: typeof quoteAppointmentsTable.$inferSelect | null;
  };
  try {
    created = await db.transaction(async (tx) => {
    const [quote] = await tx
      .insert(quotesTable)
      .values({
        ...quoteValues,
        salesEmailStatus: "pending",
        salesEmailAttempts: 0,
        serviceZone: serviceArea?.serviceZone ?? null,
        travelMiles: serviceArea?.travelMiles ?? null,
        travelMinutes: serviceArea?.travelMinutes ?? null,
        plannedVisits: serviceArea?.plannedVisits ?? null,
        travelCharge: serviceArea?.travelCharge ?? null,
        estimatedMin,
        estimatedMax,
      })
      .returning();
    let appointment: typeof quoteAppointmentsTable.$inferSelect | null = null;
    if (appointmentDate && appointmentStartTime && appointmentConfig && appointmentBounds) {
      await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext(${appointmentDate}))`);
      const booked = await tx.select().from(quoteAppointmentsTable).where(and(
        eq(quoteAppointmentsTable.status, "booked"),
        gte(quoteAppointmentsTable.appointmentStart, appointmentBounds.start),
        lt(quoteAppointmentsTable.appointmentStart, appointmentBounds.end),
      ));
      const slot = findAvailableAppointmentSlot(appointmentDate, appointmentStartTime, booked, appointmentConfig);
      if (!slot) throw new AppointmentSlotUnavailableError("That visit time was just taken. Choose another available time.");
      if (overlapsGoogleCalendarBusyTime(
        new Date(slot.start),
        new Date(slot.end),
        appointmentCalendarBusy,
      )) {
        throw new AppointmentSlotUnavailableError("That visit time overlaps an event on the business calendar. Choose another time.");
      }
      const bookedAt = new Date();
      const token = createBookingToken(quote.id);
      const [savedAppointment] = await tx.insert(quoteAppointmentsTable).values({
        quoteId: quote.id,
        bookingTokenHash: createBookingTokenHash(token),
        inviteScheduledAt: bookedAt,
        timezone: appointmentConfig.timezone,
        durationMinutes: appointmentConfig.durationMinutes,
        calendarId: "internal",
        status: "booked",
        appointmentStart: new Date(slot.start),
        appointmentEnd: new Date(slot.end),
        bookedAt,
      }).returning();
      appointment = savedAppointment ?? null;
    }
    return { quote, appointment };
    });
  } catch (error) {
    if (error instanceof AppointmentSlotUnavailableError) {
      res.status(409).json({ error: error.message });
      return;
    }
    throw error;
  }
  const { quote, appointment } = created;
  const [customerByEmail] = customerEmail
    ? await db.select().from(customersTable).where(eq(customersTable.email, customerEmail)).limit(1)
    : [];
  let existingCustomer = customerByEmail;
  if (!existingCustomer && quoteData.customerPhone) {
    const phoneDigits = quoteData.customerPhone.replace(/\D/g, "");
    const [customerByPhone] = await db
      .select()
      .from(customersTable)
      .where(sql`regexp_replace(COALESCE(${customersTable.phone}, ''), '[^0-9]', '', 'g') = ${phoneDigits}`)
      .orderBy(desc(customersTable.updatedAt))
      .limit(1);
    existingCustomer = customerByPhone;
  }
  if (existingCustomer) {
    await db
      .update(customersTable)
      .set({
        name: quoteData.customerName,
        email: customerEmail ?? existingCustomer.email,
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
    href: `/admin/quotes?quoteId=${quote.id}`,
    entityType: "quote",
    entityId: quote.id,
    metadata: { customerEmail: quote.customerEmail, projectType: quote.projectType },
    dedupeKey: `quote:${quote.id}:created`,
  });
  if (quote.customerPhone) {
    void sendLeadAlertSms({
      name: quote.customerName,
      phone: quote.customerPhone,
      projectType: quote.projectType,
      city: quote.city,
      source: "quote form",
    }).catch((error) => {
      req.log.error({ err: error, quoteId: quote.id }, "Lead SMS alert failed");
    });
  }

  if (appointment && appointmentConfig) {
    await syncBookedAppointmentToGoogleCalendar(appointment, quote, appointmentConfig);
  }

  let emailNotification: { sent: boolean; messageId?: string } = { sent: false };
  try {
    await db.update(quotesTable)
      .set({
        salesEmailStatus: "sending",
        salesEmailAttempts: sql`${quotesTable.salesEmailAttempts} + 1`,
        salesEmailError: null,
        updatedAt: new Date(),
      })
      .where(eq(quotesTable.id, quote.id));
    const result = await sendQuoteNotificationEmail({
      ...quote,
      quoteId: quote.id,
      createdAt: quote.createdAt,
      idempotencyKey: `quote:${quote.id}:sales-notification`,
    });
    emailNotification = { sent: true, messageId: result.messageId };
    await db.update(quotesTable).set({
      salesEmailStatus: "accepted",
      salesEmailAcceptedAt: new Date(),
      salesEmailMessageId: result.messageId,
      salesEmailError: null,
      updatedAt: new Date(),
    }).where(eq(quotesTable.id, quote.id));
    await notifyAdmin({
      type: "email_sent",
      title: "Aviso de cotización aceptado",
      body: `El proveedor aceptó el aviso de la cotización #${quote.id}; la entrega se confirmará por separado.`,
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
    const errorMessage = error instanceof Error ? error.message : "El proveedor no aceptó el correo.";
    await db.update(quotesTable).set({
      salesEmailStatus: "failed",
      salesEmailError: errorMessage.slice(0, 1000),
      updatedAt: new Date(),
    }).where(eq(quotesTable.id, quote.id)).catch((trackingError) => {
      req.log.error({ err: trackingError, quoteId: quote.id }, "Could not save quote email failure status");
    });
    req.log.error({ err: error, quoteId: quote.id }, "Quote notification email failed");
  }

  let customerEmailNotification: { sent: boolean; messageId?: string } = { sent: false };
  let appointmentBookingToken: string | null = null;
  if (!appointment && input.fulfillmentOption !== "fabrication_pickup") {
    try {
      const bookingConfig = appointmentConfig ?? await getQuoteAppointmentConfig();
      if (bookingConfig.enabled) {
        const token = createBookingToken(quote.id);
        await db.insert(quoteAppointmentsTable).values({
          quoteId: quote.id,
          bookingTokenHash: createBookingTokenHash(token),
          inviteScheduledAt: new Date(),
          timezone: bookingConfig.timezone,
          durationMinutes: bookingConfig.durationMinutes,
          calendarId: "internal",
          status: "skipped",
          failureReason: "Self-service scheduling link shown after quote submission.",
        }).onConflictDoNothing({ target: quoteAppointmentsTable.quoteId });
        appointmentBookingToken = token;
      }
    } catch (error) {
      req.log.error({ err: error, quoteId: quote.id }, "Quote booking link could not be prepared");
    }
  }
  if (quote.customerEmail) {
    try {
      const result = await sendQuoteConfirmationEmail({
        ...quote,
        quoteId: quote.id,
        customerEmail: quote.customerEmail,
        appointmentFollowUp: input.appointmentPreference === "book" || input.appointmentPreference === "coordinate",
        createdAt: quote.createdAt,
        idempotencyKey: `quote:${quote.id}:customer-confirmation`,
      });
      customerEmailNotification = { sent: true, messageId: result.messageId };
    } catch (error) {
      req.log.error({ err: error, quoteId: quote.id }, "Customer quote confirmation email failed");
    }
  }
  if (appointment?.appointmentStart && quote.customerEmail) {
    try {
      await sendQuoteAppointmentConfirmationEmail({
        customerName: quote.customerName,
        customerEmail: quote.customerEmail,
        projectType: quote.projectType,
        finish: quote.finish,
        finishColorHex: quote.finishColorHex,
        start: appointment.appointmentStart,
        end: appointment.appointmentEnd ?? new Date(appointment.appointmentStart.getTime() + appointment.durationMinutes * 60_000),
        timezone: appointment.timezone,
        phoneConfirmationRequired: true,
        idempotencyKey: `quote:${quote.id}:appointment-confirmation:${appointment.id}`,
      });
    } catch (error) {
      req.log.error({ err: error, quoteId: quote.id }, "Quote appointment confirmation email failed");
    }
  }

  res.status(201).json({
    ...quote,
    orderId: null,
    orderNumber: null,
    createdAt: quote.createdAt.toISOString(),
    emailNotification,
    customerEmailNotification,
    appointmentBookingToken,
  });
});

// ── Admin: list and manage quotes ─────────────────────────────────────────

router.get("/quotes/report", adminAuth, async (req, res): Promise<void> => {
  const query = GetQuoteReportQueryParams.safeParse(req.query);
  if (!query.success || !isRealCalendarDate(query.data.from) || !isRealCalendarDate(query.data.to) || query.data.from > query.data.to) {
    res.status(400).json({ error: "El rango de fechas no es válido." });
    return;
  }

  const startBounds = getAppointmentDateBounds(query.data.from, "America/New_York");
  const endBounds = getAppointmentDateBounds(query.data.to, "America/New_York");
  if (!startBounds || !endBounds) {
    res.status(400).json({ error: "El rango de fechas no es válido." });
    return;
  }
  const start = startBounds.start;
  const endExclusive = endBounds.end;
  const inactiveCutoff = new Date(Date.now() - 30 * 60 * 1000);

  const [submittedQuotes, drafts] = await Promise.all([
    db.select({
      id: quotesTable.id,
      customerName: quotesTable.customerName,
      customerEmail: quotesTable.customerEmail,
      customerPhone: quotesTable.customerPhone,
      contactPreference: quotesTable.contactPreference,
      projectType: quotesTable.projectType,
      gateCatalogName: quotesTable.gateCatalogName,
      fenceCatalogName: quotesTable.fenceCatalogName,
      stairRailingCatalogName: quotesTable.stairRailingCatalogName,
      style: quotesTable.style,
      city: quotesTable.city,
      status: quotesTable.status,
      estimatedMin: quotesTable.estimatedMin,
      estimatedMax: quotesTable.estimatedMax,
      createdAt: quotesTable.createdAt,
    }).from(quotesTable)
      .where(and(gte(quotesTable.createdAt, start), lt(quotesTable.createdAt, endExclusive)))
      .orderBy(desc(quotesTable.createdAt)),
    db.select({
      id: quoteDraftsTable.id,
      projectId: quoteDraftsTable.projectId,
      step: quoteDraftsTable.step,
      formData: quoteDraftsTable.formData,
      updatedAt: quoteDraftsTable.updatedAt,
    }).from(quoteDraftsTable)
      .where(and(
        gte(quoteDraftsTable.updatedAt, start),
        lt(quoteDraftsTable.updatedAt, endExclusive),
        lte(quoteDraftsTable.updatedAt, inactiveCutoff),
      ))
      .orderBy(desc(quoteDraftsTable.updatedAt)),
  ]);

  const projectLabels: Record<string, string> = {
    gate: "Portones",
    rail: "Barandales",
    door: "Puertas",
    fence: "Cercas",
    balcony: "Balcones",
    ornament: "Ornamentos",
  };

  const reportSubmittedQuotes = submittedQuotes
    .filter((quote) => Boolean(quote.customerPhone?.trim() || quote.customerEmail?.trim()))
    .map((quote) => ({
      id: quote.id,
      customerName: quote.customerName,
      customerEmail: quote.customerEmail,
      customerPhone: quote.customerPhone,
      contactPreference: quote.contactPreference,
      projectType: quote.projectType,
      model: quote.gateCatalogName || quote.fenceCatalogName || quote.stairRailingCatalogName || quote.style || null,
      city: quote.city,
      status: quote.status,
      estimatedMin: quote.estimatedMin,
      estimatedMax: quote.estimatedMax,
      createdAt: quote.createdAt.toISOString(),
    }));
  const reportAbandonedDrafts = drafts
    .filter((draft) => hasUsableQuoteDraftContact(draft.formData))
    .map((draft) => ({
      id: draft.id,
      project: draftText(draft.formData, "quickProjectType", "projectType") || projectLabels[draft.projectId] || "Cotización",
      model: draftText(draft.formData, "gateCatalogName", "fenceCatalogName", "stairRailingCatalogName", "style"),
      customerName: draftText(draft.formData, "customerName"),
      customerEmail: draftText(draft.formData, "customerEmail"),
      customerPhone: draftText(draft.formData, "customerPhone"),
      contactPreference: draftText(draft.formData, "contactPreference"),
      city: draftText(draft.formData, "city"),
      step: draft.step,
      updatedAt: draft.updatedAt.toISOString(),
    }))
    .filter((draft) => Boolean(draft.customerPhone?.trim() || draft.customerEmail?.trim()));

  const report = GetQuoteReportResponse.parse({
    from: query.data.from,
    to: query.data.to,
    generatedAt: new Date().toISOString(),
    submittedQuotes: reportSubmittedQuotes,
    abandonedDrafts: reportAbandonedDrafts,
  });

  res.json(report);
});

router.get("/quotes/:id/attachments/:index", adminAuth, async (req, res): Promise<void> => {
  const quoteId = Number(req.params.id);
  const index = Number(req.params.index);
  if (!Number.isInteger(quoteId) || quoteId <= 0 || !Number.isInteger(index) || index < 0) {
    res.status(400).json({ error: "Invalid attachment reference" });
    return;
  }
  const [quote] = await db.select({
    imageUrls: quotesTable.imageUrls,
    notes: quotesTable.notes,
  }).from(quotesTable).where(eq(quotesTable.id, quoteId)).limit(1);
  const storedValue = quote ? quoteAttachmentPaths(quote)[index] : undefined;
  const objectPath = typeof storedValue === "string" ? normalizeStoredObjectPath(storedValue) : null;
  if (!objectPath) {
    res.status(404).json({ error: "Quote attachment not found" });
    return;
  }

  try {
    const inspection = await inspectStoredObject(objectPath, quoteAttachmentStorage);
    if (!validateStoredUpload(inspection, {
      allowedTypes: QUOTE_UPLOAD_TYPES,
      maxBytes: QUOTE_ATTACHMENT_MAX_BYTES,
    }) || !inspection.detectedMimeType) {
      res.status(404).json({ error: "Quote attachment not found" });
      return;
    }
    const mimeType = inspection.detectedMimeType;
    const filename = `quote-${quoteId}-attachment-${index + 1}${extensionForMime(mimeType)}`;
    res.setHeader("Cache-Control", "private, no-store");
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader(
      "Content-Security-Policy",
      "default-src 'none'; sandbox; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
    );
    res.setHeader("Content-Disposition", safeObjectDisposition(mimeType, filename, true));

    if (isLocalStorage()) {
      req.params.path = objectPath.replace(/^\/objects\//, "");
      res.setHeader("Content-Type", mimeType);
      await serveLocalObject(req, res);
      return;
    }
    const response = await quoteAttachmentStorage.downloadObject(
      await quoteAttachmentStorage.getObjectEntityFile(objectPath),
    );
    res.status(response.status);
    response.headers.forEach((value, key) => {
      if (!["content-type", "content-disposition", "cache-control", "content-security-policy"].includes(key.toLowerCase())) {
        res.setHeader(key, value);
      }
    });
    res.setHeader("Content-Type", mimeType);
    if (response.body) {
      Readable.fromWeb(response.body as ReadableStream<Uint8Array>).pipe(res);
    } else {
      res.end();
    }
  } catch (error) {
    if (error instanceof ObjectNotFoundError) {
      res.status(404).json({ error: "Quote attachment not found" });
      return;
    }
    req.log.error({ err: error, quoteId, index }, "Failed to serve quote attachment");
    res.status(500).json({ error: "Failed to serve quote attachment" });
  }
});

router.get("/quotes/drafts", adminAuth, async (_req, res): Promise<void> => {
  const cutoff = new Date(Date.now() - 60 * 24 * 60 * 60 * 1000);
  const drafts = await db.select().from(quoteDraftsTable)
    .where(and(gte(quoteDraftsTable.updatedAt, cutoff), usableQuoteDraftContactSql()))
    .orderBy(desc(quoteDraftsTable.updatedAt))
    .limit(100);
  res.json({ drafts });
});

router.get("/quotes", adminAuth, async (req, res): Promise<void> => {
  const query = ListQuotesQueryParams.safeParse(req.query);
  if (!query.success) {
    res.status(400).json({ error: query.error.message });
    return;
  }
  const conditions: SQL[] = [];
  if (query.data.status) conditions.push(eq(quotesTable.status, query.data.status));
  const quotes = await db
    .select({
      quote: quotesTable,
      orderId: ordersTable.id,
      orderNumber: ordersTable.orderNumber,
      workflowStage: quoteWorkflowsTable.stage,
      workflowAutoReviewedAt: quoteWorkflowsTable.autoReviewedAt,
    })
    .from(quotesTable)
    .leftJoin(ordersTable, eq(ordersTable.quoteId, quotesTable.id))
    .leftJoin(quoteWorkflowsTable, eq(quoteWorkflowsTable.quoteId, quotesTable.id))
    .where(conditions.length ? conditions[0] : undefined)
    .orderBy(quotesTable.createdAt);
  res.json(quotes.map(({ quote, orderId, orderNumber, workflowStage, workflowAutoReviewedAt }) => ({
    ...quote,
    imageUrls: quoteAttachmentPaths(quote),
    orderId: orderId ?? quote.orderId ?? null,
    orderNumber: orderNumber ?? null,
    workflowStage: workflowStage ?? null,
    workflowAutoReviewedAt: workflowAutoReviewedAt?.toISOString() ?? null,
    createdAt: quote.createdAt.toISOString(),
  })));
});

router.post("/quotes/:id/resend-notification", adminAuth, async (req, res): Promise<void> => {
  const params = UpdateQuoteParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const [quoteRow] = await db
    .select({ quote: quotesTable, orderNumber: ordersTable.orderNumber })
    .from(quotesTable)
    .leftJoin(ordersTable, eq(ordersTable.quoteId, quotesTable.id))
    .where(eq(quotesTable.id, params.data.id))
    .limit(1);
  if (!quoteRow) {
    res.status(404).json({ error: "No se encontró la cotización." });
    return;
  }
  const { quote, orderNumber } = quoteRow;
  if (!quote.customerEmail?.trim() && !quote.customerPhone?.trim()) {
    res.status(409).json({ error: "Solo se puede notificar una cotización que tenga correo o teléfono de contacto." });
    return;
  }
  const sendingIsStale = quote.salesEmailStatus === "sending"
    && Date.now() - quote.updatedAt.getTime() > 10 * 60 * 1000;
  if (quote.salesEmailStatus === "sending" && !sendingIsStale) {
    res.status(409).json({ error: "El aviso de esta cotización ya se está enviando." });
    return;
  }

  const nextAttempt = quote.salesEmailAttempts + 1;
  const [claimedQuote] = await db.update(quotesTable).set({
    salesEmailStatus: "sending",
    salesEmailAttempts: nextAttempt,
    salesEmailError: null,
    updatedAt: new Date(),
  }).where(and(
    eq(quotesTable.id, quote.id),
    sql`${quotesTable.salesEmailStatus} <> 'sending' OR ${quotesTable.updatedAt} < ${new Date(Date.now() - 10 * 60 * 1000)}`,
  )).returning({ id: quotesTable.id });
  if (!claimedQuote) {
    res.status(409).json({ error: "El aviso de esta cotización ya se está enviando." });
    return;
  }

  try {
    const result = await sendQuoteNotificationEmail({
      ...quote,
      quoteId: quote.id,
      orderNumber,
      idempotencyKey: `quote:${quote.id}:sales-notification:attempt:${nextAttempt}`,
    });
    const acceptedAt = new Date();
    await db.update(quotesTable).set({
      salesEmailStatus: "accepted",
      salesEmailAcceptedAt: acceptedAt,
      salesEmailMessageId: result.messageId,
      salesEmailError: null,
      updatedAt: acceptedAt,
    }).where(eq(quotesTable.id, quote.id));
    res.json({
      ok: true,
      status: "accepted",
      attempts: nextAttempt,
      acceptedAt: acceptedAt.toISOString(),
      messageId: result.messageId,
      message: "El proveedor aceptó el reenvío. La entrega se actualizará cuando llegue su confirmación.",
    });
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : "El proveedor no aceptó el correo.";
    await db.update(quotesTable).set({
      salesEmailStatus: "failed",
      salesEmailError: errorMessage.slice(0, 1000),
      updatedAt: new Date(),
    }).where(eq(quotesTable.id, quote.id));
    req.log.error({ err: error, quoteId: quote.id }, "Manual quote notification retry failed");
    res.status(502).json({ error: errorMessage });
  }
});

router.get("/quotes/follow-up-alerts", adminAuth, async (_req, res): Promise<void> => {
  const [awaitingPriceQuotes, manualVisits, calendarVisits, appointmentConfig] = await Promise.all([
    db
      .select({ id: quotesTable.id })
      .from(quotesTable)
      .where(eq(quotesTable.followUpStatus, "awaiting_final_price")),
    db
      .select({ quoteId: quotesTable.id, visitAt: quotesTable.followUpVisitAt })
      .from(quotesTable)
      .where(and(
        eq(quotesTable.followUpStatus, "visit_scheduled"),
        isNotNull(quotesTable.followUpVisitAt),
      )),
    db
      .select({
        quoteId: quoteAppointmentsTable.quoteId,
        appointmentStart: quoteAppointmentsTable.appointmentStart,
      })
      .from(quoteAppointmentsTable)
      .where(and(
        eq(quoteAppointmentsTable.status, "booked"),
        isNotNull(quoteAppointmentsTable.appointmentStart),
      )),
    getQuoteAppointmentConfig(),
  ]);

  let timezone = appointmentConfig.timezone || "America/New_York";
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: timezone }).format(new Date());
  } catch {
    timezone = "America/New_York";
  }
  const todayKey = dateKeyInTimeZone(new Date(), timezone);
  const bookedQuoteIds = new Set(calendarVisits.map((visit) => visit.quoteId));
  const calendarDateKeys = calendarVisits.flatMap((visit) =>
    visit.appointmentStart ? [dateKeyInTimeZone(visit.appointmentStart, timezone)] : [],
  );
  const manualDateKeys = manualVisits.flatMap((visit) =>
    visit.visitAt && !bookedQuoteIds.has(visit.quoteId)
      ? [dateKeyInTimeZone(visit.visitAt, timezone)]
      : [],
  );

  res.json({
    timezone,
    awaitingFinalPrice: awaitingPriceQuotes.length,
    calendarVisitsToday: calendarDateKeys.filter((dateKey) => dateKey === todayKey).length,
    manualVisitsToday: manualDateKeys.filter((dateKey) => dateKey === todayKey).length,
    calendarOverdueVisits: calendarDateKeys.filter((dateKey) => dateKey < todayKey).length,
    manualOverdueVisits: manualDateKeys.filter((dateKey) => dateKey < todayKey).length,
  });
});

router.get("/quotes/:id/follow-up-updates", adminAuth, async (req, res): Promise<void> => {
  const params = UpdateQuoteParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const [quote] = await db
    .select({ id: quotesTable.id })
    .from(quotesTable)
    .where(eq(quotesTable.id, params.data.id))
    .limit(1);
  if (!quote) {
    res.status(404).json({ error: "Quote not found" });
    return;
  }

  const updates = await db
    .select()
    .from(quoteFollowUpUpdatesTable)
    .where(eq(quoteFollowUpUpdatesTable.quoteId, params.data.id))
    .orderBy(desc(quoteFollowUpUpdatesTable.createdAt), desc(quoteFollowUpUpdatesTable.id));
  res.json(updates.map((update) => ({
    ...update,
    visitAt: update.visitAt?.toISOString() ?? null,
    createdAt: update.createdAt.toISOString(),
  })));
});

router.post("/quotes/:id/follow-up-updates", adminAuth, async (req, res): Promise<void> => {
  const params = UpdateQuoteParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const parsed = followUpUpdateBodySchema.safeParse(req.body);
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
  const [workflow] = await db.select({ id: quoteWorkflowsTable.id })
    .from(quoteWorkflowsTable)
    .where(eq(quoteWorkflowsTable.quoteId, quote.id))
    .limit(1);

  const followUpStatus = parsed.data.followUpStatus;
  const note = parsed.data.note?.trim() || null;
  const requestedVisitAt = typeof parsed.data.visitAt === "string" ? new Date(parsed.data.visitAt) : null;
  const previousFollowUpStatus = normalizedFollowUpStatus(quote.followUpStatus ?? "", quote.status);
  const statusChanged = followUpStatus !== previousFollowUpStatus;
  const dateChanged = requestedVisitAt !== null
    && requestedVisitAt.getTime() !== quote.followUpVisitAt?.getTime();
  if (workflow && (statusChanged || dateChanged)) {
    res.status(409).json({ error: "El avance de esta cotización se registra en el flujo de diez pasos." });
    return;
  }
  if (!statusChanged && !note && !dateChanged) {
    res.status(400).json({ error: "Add a note, change the follow-up status, or set a visit date." });
    return;
  }

  let visitAt: Date | null = null;
  if (followUpStatus === "visit_scheduled") {
    visitAt = requestedVisitAt ?? quote.followUpVisitAt;
    if (!visitAt) {
      res.status(400).json({ error: "A date and time are required for a scheduled visit." });
      return;
    }
  } else if (followUpStatus === "visited") {
    visitAt = requestedVisitAt ?? quote.followUpVisitAt ?? (statusChanged ? new Date() : null);
  }

  const adminSession = await getAdminSession(req);
  const recordedBy = adminSession?.kind === "admin"
    ? adminSession.account.name
    : adminSession?.kind === "master"
      ? "Master admin"
      : null;
  const [update] = await db.transaction(async (tx) => {
    await tx
      .update(quotesTable)
      .set({
        followUpStatus,
        followUpVisitAt: followUpStatus === "visit_scheduled" ? visitAt : null,
        updatedAt: new Date(),
      })
      .where(eq(quotesTable.id, quote.id));
    return tx
      .insert(quoteFollowUpUpdatesTable)
      .values({
        quoteId: quote.id,
        previousFollowUpStatus,
        followUpStatus,
        visitAt,
        note,
        recordedBy,
      })
      .returning();
  });

  res.status(201).json({
    ...update,
    visitAt: update.visitAt?.toISOString() ?? null,
    createdAt: update.createdAt.toISOString(),
  });
});

router.get("/quotes/backup", adminAuth, async (_req, res): Promise<void> => {
  const [quotes, orders, chatConversations, chatMessages, quoteFollowUpUpdates, quoteWorkflows, quoteWorkflowHistory] = await Promise.all([
    db.select().from(quotesTable).orderBy(quotesTable.createdAt),
    db.select().from(ordersTable).orderBy(ordersTable.createdAt),
    db.select().from(chatConversationsTable).orderBy(chatConversationsTable.createdAt),
    db.select().from(chatMessagesTable).orderBy(chatMessagesTable.createdAt),
    db.select().from(quoteFollowUpUpdatesTable).orderBy(quoteFollowUpUpdatesTable.createdAt),
    db.select().from(quoteWorkflowsTable).orderBy(quoteWorkflowsTable.quoteId),
    db.select().from(quoteWorkflowHistoryTable).orderBy(quoteWorkflowHistoryTable.createdAt),
  ]);

  const generatedAt = new Date().toISOString();
  const fileDate = generatedAt.slice(0, 19).replace(/[T:]/g, "-");
  res.setHeader("Content-Disposition", `attachment; filename="iron-transformation-quotes-backup-${fileDate}.json"`);
  res.json({
    backupVersion: 3,
    generatedAt,
    quotes,
    orders,
    chatConversations,
    chatMessages,
    quoteFollowUpUpdates,
    quoteWorkflows,
    quoteWorkflowHistory,
  });
});

router.post("/quotes/backup/import", adminAuth, async (req, res): Promise<void> => {
  const parsed = backupPayloadSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid quote backup format.", details: parsed.error.issues.slice(0, 5) });
    return;
  }

  try {
    const result = await db.transaction(async (tx) => {
      const quoteIds = new Set<number>();
      const quoteDates = new Map<number, Date>();
      for (const record of parsed.data.quotes) {
        const id = backupId(record, "id");
        const createdAt = backupDate(record, "createdAt", new Date()) ?? new Date();
        const updatedAt = backupDate(record, "updatedAt", createdAt) ?? createdAt;
        const legacyStatus = backupString(record, "status", "pending");
        const values = {
          orderId: null,
          customerName: backupString(record, "customerName", "Imported customer"),
          customerEmail: backupNullableString(record, "customerEmail"),
          customerPhone: backupNullableString(record, "customerPhone"),
          city: backupNullableString(record, "city"),
          siteAddress: backupNullableString(record, "siteAddress"),
          siteState: backupNullableString(record, "siteState"),
          zipCode: backupNullableString(record, "zipCode"),
          projectType: backupString(record, "projectType", "Custom project"),
          gateCatalogCode: backupNullableString(record, "gateCatalogCode"),
          gateCatalogName: backupNullableString(record, "gateCatalogName"),
          fenceCatalogCode: backupNullableString(record, "fenceCatalogCode"),
          fenceCatalogName: backupNullableString(record, "fenceCatalogName"),
          stairRailingCatalogCode: backupNullableString(record, "stairRailingCatalogCode"),
          stairRailingCatalogName: backupNullableString(record, "stairRailingCatalogName"),
          style: backupNullableString(record, "style"),
          material: backupNullableString(record, "material"),
          finish: backupNullableString(record, "finish"),
          finishColorHex: backupNullableString(record, "finishColorHex"),
          width: backupNumber(record, "width"),
          height: backupNumber(record, "height"),
          sections: backupInteger(record, "sections"),
          fulfillmentOption: backupNullableString(record, "fulfillmentOption"),
          serviceZone: backupNullableString(record, "serviceZone"),
          travelMiles: backupNumber(record, "travelMiles"),
          travelMinutes: backupInteger(record, "travelMinutes"),
          plannedVisits: backupInteger(record, "plannedVisits"),
          travelCharge: backupNumber(record, "travelCharge"),
          estimatedMin: backupNumber(record, "estimatedMin"),
          estimatedMax: backupNumber(record, "estimatedMax"),
          status: legacyStatus,
          followUpStatus: normalizedFollowUpStatus(backupString(record, "followUpStatus"), legacyStatus),
          followUpVisitAt: backupDate(record, "followUpVisitAt"),
          notes: backupNullableString(record, "notes"),
          adminNotes: backupNullableString(record, "adminNotes"),
          reviewedAt: backupDate(record, "reviewedAt"),
          reviewedBy: backupNullableString(record, "reviewedBy"),
          contactPreference: backupString(record, "contactPreference", "email"),
          pageSource: backupNullableString(record, "pageSource"),
          imageUrls: backupJsonArray(record, "imageUrls"),
          chatHistory: Array.isArray(record.chatHistory) ? record.chatHistory : null,
          createdAt,
          updatedAt,
        };
        await tx.insert(quotesTable).values({ id, ...values }).onConflictDoUpdate({
          target: quotesTable.id,
          set: values,
        });
        quoteIds.add(id);
        quoteDates.set(id, createdAt);
      }

      const followUpUpdateIds = new Set<number>();
      for (const record of parsed.data.quoteFollowUpUpdates) {
        const id = backupInteger(record, "id");
        const quoteId = backupInteger(record, "quoteId");
        if (id === null || quoteId === null || !quoteIds.has(quoteId)) continue;
        const previousStatus = backupNullableString(record, "previousFollowUpStatus");
        const status = normalizedFollowUpStatus(
          backupString(record, "followUpStatus"),
          backupString(record, "status", "pending"),
        );
        const values = {
          quoteId,
          previousFollowUpStatus: previousStatus && quoteFollowUpStatusSet.has(previousStatus) ? previousStatus : null,
          followUpStatus: status,
          visitAt: backupDate(record, "visitAt"),
          note: backupNullableString(record, "note"),
          recordedBy: backupNullableString(record, "recordedBy"),
          createdAt: backupDate(record, "createdAt", new Date()) ?? new Date(),
        };
        await tx.insert(quoteFollowUpUpdatesTable).values({ id, ...values }).onConflictDoUpdate({
          target: quoteFollowUpUpdatesTable.id,
          set: values,
        });
        followUpUpdateIds.add(id);
      }

      const orderIds = new Map<number, number>();
      const orderNumbers = new Map<string, number>();
      for (const record of parsed.data.orders) {
        const backupOrderId = backupInteger(record, "id");
        const orderNumber = backupString(record, "orderNumber", backupOrderId ? `IMPORTED-${backupOrderId}` : "");
        if (!orderNumber) continue;
        const quoteFromOrder = parsed.data.quotes.find((quote) => backupInteger(quote, "orderId") === backupOrderId);
        const backupQuoteId = backupInteger(record, "quoteId")
          ?? (quoteFromOrder ? backupInteger(quoteFromOrder, "id") : null);
        const quoteId = backupQuoteId !== null && quoteIds.has(backupQuoteId) ? backupQuoteId : null;
        const createdAt = backupDate(record, "createdAt", new Date()) ?? new Date();
        const updatedAt = backupDate(record, "updatedAt", createdAt) ?? createdAt;
        const values = {
          quoteId,
          customerName: backupString(record, "customerName", "Imported customer"),
          customerEmail: backupNullableString(record, "customerEmail"),
          customerPhone: backupNullableString(record, "customerPhone"),
          address: backupNullableString(record, "address"),
          city: backupNullableString(record, "city"),
          state: backupNullableString(record, "state"),
          zip: backupNullableString(record, "zip"),
          orderNotes: backupNullableString(record, "orderNotes"),
          checkoutReference: backupNullableString(record, "checkoutReference"),
          total: backupNumber(record, "total") ?? 0,
          subtotal: backupNumber(record, "subtotal") ?? 0,
          tax: backupNumber(record, "tax") ?? 0,
          balanceDue: backupNumber(record, "balanceDue") ?? 0,
          status: backupString(record, "status", "quoted"),
          paymentStatus: backupString(record, "paymentStatus", "not_applicable"),
          stripePaymentIntentId: backupNullableString(record, "stripePaymentIntentId"),
          orderType: backupString(record, "orderType", "project"),
          fulfillmentMethod: backupString(record, "fulfillmentMethod", "shipping"),
          items: backupItems(record),
          shippingStatus: backupString(record, "shippingStatus", "not_applicable"),
          shippingRateId: backupNullableString(record, "shippingRateId"),
          shippingService: backupNullableString(record, "shippingService"),
          shippingLabelUrl: backupNullableString(record, "shippingLabelUrl"),
          shippingCarrier: backupNullableString(record, "shippingCarrier"),
          shippingTrackingNumber: backupNullableString(record, "shippingTrackingNumber"),
          shippingTrackingUrl: backupNullableString(record, "shippingTrackingUrl"),
          shippingPackageType: backupNullableString(record, "shippingPackageType"),
          shippingWeightOz: backupNumber(record, "shippingWeightOz"),
          shippingLengthIn: backupNumber(record, "shippingLengthIn"),
          shippingWidthIn: backupNumber(record, "shippingWidthIn"),
          shippingHeightIn: backupNumber(record, "shippingHeightIn"),
          shippingNotes: backupNullableString(record, "shippingNotes"),
          shippedAt: backupDate(record, "shippedAt"),
          deliveredAt: backupDate(record, "deliveredAt"),
          createdAt,
          updatedAt,
        };
        const [order] = await tx.insert(ordersTable).values({ orderNumber, ...values }).onConflictDoUpdate({
          target: ordersTable.orderNumber,
          set: values,
        }).returning({ id: ordersTable.id, orderNumber: ordersTable.orderNumber });
        if (backupOrderId) orderIds.set(backupOrderId, order.id);
        orderNumbers.set(orderNumber, order.id);
        if (quoteId !== null) {
          await tx.update(quotesTable).set({ orderId: order.id, updatedAt: new Date() }).where(eq(quotesTable.id, quoteId));
        }
      }

      const workflowQuoteIds = new Set<number>();
      for (const record of parsed.data.quoteWorkflows) {
        const quoteId = backupInteger(record, "quoteId");
        if (quoteId === null || !quoteIds.has(quoteId)) continue;
        const stage = backupInteger(record, "stage");
        if (stage === null || stage < 0 || stage > 10) continue;
        const createdAt = backupDate(record, "createdAt", new Date()) ?? new Date();
        const values = {
          stage,
          stageEnteredAt: backupDate(record, "stageEnteredAt", createdAt) ?? createdAt,
          data: record.data && typeof record.data === "object" && !Array.isArray(record.data)
            ? record.data as Record<string, unknown>
            : {},
          quoteNumber: backupNullableString(record, "quoteNumber"),
          invoiceNumber: backupNullableString(record, "invoiceNumber"),
          autoReviewedAt: backupDate(record, "autoReviewedAt"),
          lostReason: backupNullableString(record, "lostReason"),
          lostNote: backupNullableString(record, "lostNote"),
          lostAt: backupDate(record, "lostAt"),
          stageBeforeLoss: backupInteger(record, "stageBeforeLoss"),
          mappedFromLegacy: backupBoolean(record, "mappedFromLegacy"),
          updatedAt: backupDate(record, "updatedAt", createdAt) ?? createdAt,
        };
        const id = backupInteger(record, "id");
        await tx.insert(quoteWorkflowsTable).values({
          ...(id ? { id } : {}),
          quoteId,
          ...values,
          createdAt,
        }).onConflictDoUpdate({
          target: quoteWorkflowsTable.quoteId,
          set: values,
        });
        workflowQuoteIds.add(quoteId);
      }

      const workflowHistoryIds = new Set<number>();
      for (const record of parsed.data.quoteWorkflowHistory) {
        const id = backupInteger(record, "id");
        const quoteId = backupInteger(record, "quoteId");
        const toStage = backupInteger(record, "toStage");
        if (id === null || quoteId === null || !quoteIds.has(quoteId) || toStage === null || toStage < 0 || toStage > 10) continue;
        const createdAt = backupDate(record, "createdAt", new Date()) ?? new Date();
        const values = {
          quoteId,
          fromStage: backupInteger(record, "fromStage"),
          toStage,
          action: backupString(record, "action", "advance"),
          actor: backupNullableString(record, "actor"),
          detail: backupNullableString(record, "detail"),
          createdAt,
        };
        await tx.insert(quoteWorkflowHistoryTable).values({ id, ...values }).onConflictDoUpdate({
          target: quoteWorkflowHistoryTable.id,
          set: values,
        });
        workflowHistoryIds.add(id);
      }

      const conversationIds = new Map<number, number>();
      for (const record of parsed.data.chatConversations) {
        const publicId = backupString(record, "publicId");
        if (!publicId) continue;
        const values = {
          publicId,
          status: backupString(record, "status", "open"),
          language: backupString(record, "language", "en"),
          adminUnread: backupBoolean(record, "adminUnread", true),
          quoteId: (() => {
            const quoteId = backupInteger(record, "quoteId");
            return quoteId !== null && quoteIds.has(quoteId) ? quoteId : null;
          })(),
          customerName: backupNullableString(record, "customerName"),
          customerEmail: backupNullableString(record, "customerEmail"),
          customerPhone: backupNullableString(record, "customerPhone"),
          city: backupNullableString(record, "city"),
          lastMessagePreview: backupNullableString(record, "lastMessagePreview"),
          lastMessageAt: backupDate(record, "lastMessageAt"),
          createdAt: backupDate(record, "createdAt", new Date()) ?? new Date(),
          updatedAt: backupDate(record, "updatedAt", new Date()) ?? new Date(),
        };
        const [conversation] = await tx.insert(chatConversationsTable).values(values).onConflictDoUpdate({
          target: chatConversationsTable.publicId,
          set: values,
        }).returning({ id: chatConversationsTable.id, publicId: chatConversationsTable.publicId });
        const backupConversationId = backupInteger(record, "id");
        if (backupConversationId) conversationIds.set(backupConversationId, conversation.id);
      }

      const conversationDatabaseIds = [...conversationIds.values()];
      const existingMessages = conversationDatabaseIds.length
        ? await tx.select().from(chatMessagesTable).where(inArray(chatMessagesTable.conversationId, conversationDatabaseIds))
        : [];
      const existingMessageKeys = new Set(existingMessages.map((message) => `${message.conversationId}|${message.role}|${message.source}|${message.content}|${message.createdAt.toISOString()}`));
      let importedMessages = 0;
      for (const record of parsed.data.chatMessages) {
        const backupConversationId = backupInteger(record, "conversationId");
        const conversationId = backupConversationId ? conversationIds.get(backupConversationId) : undefined;
        const content = backupString(record, "content");
        if (!conversationId || !content) continue;
        const createdAt = backupDate(record, "createdAt", new Date()) ?? new Date();
        const key = `${conversationId}|${backupString(record, "role", "user")}|${backupString(record, "source", "visitor")}|${content}|${createdAt.toISOString()}`;
        if (existingMessageKeys.has(key)) continue;
        await tx.insert(chatMessagesTable).values({
          conversationId,
          role: backupString(record, "role", "user"),
          source: backupString(record, "source", "visitor"),
          content,
          createdAt,
        });
        existingMessageKeys.add(key);
        importedMessages += 1;
      }

      await tx.execute(sql`SELECT setval(pg_get_serial_sequence('quotes', 'id'), GREATEST(COALESCE((SELECT MAX(id) FROM quotes), 1), 1), true)`);
      await tx.execute(sql`SELECT setval(pg_get_serial_sequence('quote_follow_up_updates', 'id'), GREATEST(COALESCE((SELECT MAX(id) FROM quote_follow_up_updates), 1), 1), true)`);
      await tx.execute(sql`SELECT setval(pg_get_serial_sequence('quote_workflows', 'id'), GREATEST(COALESCE((SELECT MAX(id) FROM quote_workflows), 1), 1), true)`);
      await tx.execute(sql`SELECT setval(pg_get_serial_sequence('quote_workflow_history', 'id'), GREATEST(COALESCE((SELECT MAX(id) FROM quote_workflow_history), 1), 1), true)`);
      return {
        quotes: quoteIds.size,
        followUpUpdates: followUpUpdateIds.size,
        orders: orderIds.size || orderNumbers.size,
        conversations: conversationIds.size,
        messages: importedMessages,
        quoteDates: quoteDates.size,
        quoteWorkflows: workflowQuoteIds.size,
        quoteWorkflowHistory: workflowHistoryIds.size,
      };
    });

    res.json({ ok: true, imported: result });
  } catch (error) {
    res.status(400).json({ error: error instanceof Error ? error.message : "Quote backup import failed." });
  }
});

router.delete("/quotes/:id", adminAuth, async (req, res): Promise<void> => {
  const params = DeleteQuoteParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [workflow] = await db.select({ id: quoteWorkflowsTable.id })
    .from(quoteWorkflowsTable)
    .where(eq(quoteWorkflowsTable.quoteId, params.data.id))
    .limit(1);
  if (workflow) {
    res.status(409).json({ error: "Las cotizaciones con historial no se eliminan. Márcala como perdida para conservar el registro." });
    return;
  }

  const [deletedQuote] = await db
    .delete(quotesTable)
    .where(eq(quotesTable.id, params.data.id))
    .returning({ id: quotesTable.id });
  if (!deletedQuote) {
    res.status(404).json({ error: "Quote not found" });
    return;
  }

  req.log.info({ quoteId: deletedQuote.id }, "Quote permanently deleted by admin");
  res.sendStatus(204);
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
  // Keep edits functional without allowing a valid lead to lose its contact.
  const [currentQuote] = await db.select().from(quotesTable).where(eq(quotesTable.id, params.data.id)).limit(1);
  if (!currentQuote) { res.status(404).json({ error: "Quote not found" }); return; }
  const edits = parsed.data;
  const [workflow] = await db.select({ stage: quoteWorkflowsTable.stage })
    .from(quoteWorkflowsTable)
    .where(eq(quoteWorkflowsTable.quoteId, currentQuote.id))
    .limit(1);
  if (workflow && edits.status !== undefined && edits.status !== currentQuote.status) {
    res.status(409).json({ error: "El avance de esta cotización se registra en el flujo de diez pasos." });
    return;
  }
  if (edits.customerName !== undefined && !edits.customerName.trim()
    || edits.projectType !== undefined && !edits.projectType.trim()) {
    res.status(400).json({ error: "El nombre y tipo de proyecto no pueden estar vacíos." }); return;
  }
  if (edits.customerPhone !== undefined || edits.customerEmail !== undefined) {
    const phone = edits.customerPhone === undefined ? currentQuote.customerPhone : edits.customerPhone;
    const email = edits.customerEmail === undefined ? currentQuote.customerEmail : edits.customerEmail;
    if (!isValidQuotePhone(phone ?? "") && !isValidQuoteContactEmail(email, true)) {
      res.status(400).json({ error: "Conserva al menos un teléfono o correo válido." }); return;
    }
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
  const updateValues = {
    ...parsed.data,
    ...(shouldMarkReviewed ? { reviewedAt: new Date(), reviewedBy } : {}),
    updatedAt: new Date(),
  };
  let quote: typeof quotesTable.$inferSelect | undefined;
  if (existingStatus === "accepted" && currentQuote.status !== "accepted") {
    const outcome = await db.transaction(async (tx) => {
      const [lockedQuote] = await tx.select().from(quotesTable)
        .where(eq(quotesTable.id, params.data.id)).for("update");
      if (!lockedQuote) return { kind: "not_found" as const };
      const [workflow] = await tx.select({ quoteId: quoteWorkflowsTable.quoteId })
        .from(quoteWorkflowsTable)
        .where(eq(quoteWorkflowsTable.quoteId, lockedQuote.id))
        .limit(1);
      if (workflow) return { kind: "workflow" as const };

      const [existingOrder] = await tx.select({ id: ordersTable.id })
        .from(ordersTable).where(eq(ordersTable.quoteId, lockedQuote.id)).limit(1);
      if (!existingOrder && lockedQuote.orderId) return { kind: "order_conflict" as const };
      let orderId = existingOrder?.id;
      if (!orderId) {
        const [createdOrder] = await tx.insert(ordersTable).values({
          orderNumber: createOrderNumber(),
          quoteId: lockedQuote.id,
          customerName: lockedQuote.customerName,
          customerEmail: lockedQuote.customerEmail,
          customerPhone: lockedQuote.customerPhone,
          address: lockedQuote.siteAddress,
          city: lockedQuote.city,
          state: lockedQuote.siteState,
          zip: lockedQuote.zipCode,
          orderNotes: lockedQuote.notes,
          total: 0,
          subtotal: 0,
          tax: 0,
          balanceDue: 0,
          status: "quoted",
          paymentStatus: "not_applicable",
          orderType: "project",
          items: [{ name: lockedQuote.projectType, quantity: 1, unitPrice: 0 }],
          shippingStatus: "not_applicable",
        }).returning({ id: ordersTable.id });
        orderId = createdOrder.id;
      }
      const [linkedQuote] = await tx.update(quotesTable)
        .set({ ...updateValues, orderId, updatedAt: new Date() })
        .where(eq(quotesTable.id, lockedQuote.id))
        .returning();
      return { kind: "updated" as const, quote: linkedQuote };
    });
    if (outcome.kind === "not_found") { res.status(404).json({ error: "Quote not found" }); return; }
    if (outcome.kind === "workflow") {
      res.status(409).json({ error: "El avance de esta cotización se registra en el flujo de diez pasos." });
      return;
    }
    if (outcome.kind === "order_conflict") {
      res.status(409).json({ error: "La cotización tiene un vínculo de orden antiguo que requiere revisión antes de aceptarla." });
      return;
    }
    quote = outcome.quote;
  } else {
    const [updatedQuote] = await db
      .update(quotesTable)
      .set(updateValues)
      .where(eq(quotesTable.id, params.data.id))
      .returning();
    quote = updatedQuote;
  }
  if (!quote) {
    res.status(404).json({ error: "Quote not found" });
    return;
  }
  try {
    await syncProjectDossierFromQuote(
      quote.id,
      quote.status,
      quote.orderId,
      auditActor(await getAdminSession(req)),
    );
  } catch (error) {
    // The quote status is already persisted. A dossier synchronization issue
    // must not turn a successful status change into a misleading 500 response.
    req.log.error({ err: error, quoteId: quote.id, status: quote.status }, "Quote status saved but dossier sync failed");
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
  if (!quote.customerEmail) {
    res.status(400).json({ error: "This quote does not include a customer email address." });
    return;
  }

  try {
    const result = await sendQuoteReviewEmail({
      customerName: quote.customerName,
      customerEmail: quote.customerEmail,
      projectType: quote.projectType,
      finish: quote.finish,
      finishColorHex: quote.finishColorHex,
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
