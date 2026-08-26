import { and, count, desc, eq, gte, inArray } from "drizzle-orm";
import {
  db,
  marketingAutomationRunsTable,
  marketingCampaignRecipientsTable,
  marketingCampaignsTable,
  marketingContactsTable,
  marketingTemplatesTable,
  systemSettingsTable,
} from "@workspace/db";
import { logger } from "./logger";
import { sendMarketingCampaign } from "./marketingCampaignSender";
import {
  calculateNextMarketingAutomationRun,
  selectAutomationContacts,
} from "./marketingAutomationRules";

export { calculateNextMarketingAutomationRun, selectAutomationContacts } from "./marketingAutomationRules";

const AUTOMATION_PREFIX = "email_marketing_automation_";
const DEFAULT_FREQUENCY = "daily" as const;
const DEFAULT_TIMEZONE = "America/New_York";
const DEFAULT_HOUR = 9;
const DEFAULT_MINUTE = 0;
const DEFAULT_BATCH_SIZE = 10;
const DEFAULT_MIN_GAP_DAYS = 2;
const POLL_INTERVAL_MS = 5 * 60 * 1000;
const STALE_RUN_MS = 30 * 60 * 1000;
let automationInFlight = false;

export type MarketingAutomationFrequency = "daily" | "every_2_days";

export type MarketingAutomationConfig = {
  enabled: boolean;
  frequency: MarketingAutomationFrequency;
  hour: number;
  minute: number;
  timezone: string;
  templateId: number | null;
  batchSize: number;
  minGapDays: number;
  nextRunAt: Date | null;
  lastRunAt: Date | null;
};

const settingDefinitions = [
  ["enabled", "Enable automatic email campaigns", "false"],
  ["frequency", "Automatic email campaign frequency", DEFAULT_FREQUENCY],
  ["hour", "Automatic email campaign hour", String(DEFAULT_HOUR)],
  ["minute", "Automatic email campaign minute", String(DEFAULT_MINUTE)],
  ["timezone", "Automatic email campaign timezone", DEFAULT_TIMEZONE],
  ["template_id", "Automatic email campaign template", ""],
  ["batch_size", "Automatic email campaign batch size", String(DEFAULT_BATCH_SIZE)],
  ["min_gap_days", "Automatic email campaign minimum contact gap", String(DEFAULT_MIN_GAP_DAYS)],
  ["next_run_at", "Next automatic email campaign run", ""],
  ["last_run_at", "Last automatic email campaign run", ""],
] as const;

function settingKey(suffix: string) {
  return `${AUTOMATION_PREFIX}${suffix}`;
}

async function readSettings() {
  const rows = await db
    .select({ key: systemSettingsTable.key, value: systemSettingsTable.value })
    .from(systemSettingsTable)
    .where(inArray(systemSettingsTable.key, settingDefinitions.map(([suffix]) => settingKey(suffix))));
  return new Map(rows.map((row) => [row.key, row.value ?? ""]));
}

async function upsertSetting(suffix: string, value: string) {
  const definition = settingDefinitions.find(([key]) => key === suffix);
  if (!definition) throw new Error(`Unknown marketing automation setting: ${suffix}`);
  await db.insert(systemSettingsTable).values({
    key: settingKey(suffix),
    value,
    label: definition[1],
    category: "email",
    isSecret: false,
  }).onConflictDoUpdate({
    target: systemSettingsTable.key,
    set: { value, updatedAt: new Date() },
  });
}

function parseDate(value: string | undefined) {
  if (!value) return null;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function parseInteger(value: string | undefined, fallback: number, min: number, max: number) {
  const parsed = Number(value);
  if (!Number.isInteger(parsed)) return fallback;
  return Math.min(max, Math.max(min, parsed));
}

export async function getMarketingAutomationConfig(): Promise<MarketingAutomationConfig> {
  const values = await readSettings();
  const frequency = values.get(settingKey("frequency")) === "every_2_days"
    ? "every_2_days"
    : DEFAULT_FREQUENCY;
  const timezone = values.get(settingKey("timezone")) || DEFAULT_TIMEZONE;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: timezone }).format();
  } catch {
    return getMarketingAutomationConfigWithTimezone(values, DEFAULT_TIMEZONE, frequency);
  }
  return getMarketingAutomationConfigWithTimezone(values, timezone, frequency);
}

function getMarketingAutomationConfigWithTimezone(
  values: Map<string, string>,
  timezone: string,
  frequency: MarketingAutomationFrequency,
): MarketingAutomationConfig {
  return {
    enabled: values.get(settingKey("enabled")) === "true",
    frequency,
    hour: parseInteger(values.get(settingKey("hour")), DEFAULT_HOUR, 0, 23),
    minute: parseInteger(values.get(settingKey("minute")), DEFAULT_MINUTE, 0, 59),
    timezone,
    templateId: values.get(settingKey("template_id")) ? Number(values.get(settingKey("template_id"))) || null : null,
    batchSize: Math.min(DEFAULT_BATCH_SIZE, parseInteger(values.get(settingKey("batch_size")), DEFAULT_BATCH_SIZE, 1, DEFAULT_BATCH_SIZE)),
    minGapDays: parseInteger(values.get(settingKey("min_gap_days")), DEFAULT_MIN_GAP_DAYS, 0, 30),
    nextRunAt: parseDate(values.get(settingKey("next_run_at"))),
    lastRunAt: parseDate(values.get(settingKey("last_run_at"))),
  };
}

function calculateNextRunAfterScheduled(scheduledFor: Date, config: MarketingAutomationConfig) {
  const next = calculateNextMarketingAutomationRun(scheduledFor, config);
  return next;
}

export async function saveMarketingAutomationConfig(input: {
  enabled: boolean;
  frequency: MarketingAutomationFrequency;
  hour: number;
  minute: number;
  timezone: string;
  templateId: number | null;
}) {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: input.timezone }).format();
  } catch {
    throw new Error("Selecciona una zona horaria válida.");
  }
  if (input.enabled) {
    if (!input.templateId) throw new Error("Selecciona una plantilla antes de activar el automatismo.");
    const [template] = await db.select({ id: marketingTemplatesTable.id })
      .from(marketingTemplatesTable)
      .where(eq(marketingTemplatesTable.id, input.templateId));
    if (!template) throw new Error("La plantilla seleccionada no existe.");
  }

  const current = await getMarketingAutomationConfig();
  const nextRunAt = input.enabled
    ? calculateNextMarketingAutomationRun(new Date(), input)
    : null;
  await Promise.all([
    upsertSetting("enabled", String(input.enabled)),
    upsertSetting("frequency", input.frequency),
    upsertSetting("hour", String(input.hour)),
    upsertSetting("minute", String(input.minute)),
    upsertSetting("timezone", input.timezone),
    upsertSetting("template_id", input.templateId ? String(input.templateId) : ""),
    upsertSetting("batch_size", String(DEFAULT_BATCH_SIZE)),
    upsertSetting("min_gap_days", String(current.minGapDays || DEFAULT_MIN_GAP_DAYS)),
    upsertSetting("next_run_at", nextRunAt?.toISOString() ?? ""),
  ]);
  return getMarketingAutomationConfig();
}

async function getEligibleContacts(config: MarketingAutomationConfig) {
  const contacts = await db.select().from(marketingContactsTable).where(and(
    eq(marketingContactsTable.isActive, true),
    eq(marketingContactsTable.consentStatus, "subscribed"),
  ));
  if (!contacts.length) return [];

  const cutoff = new Date(Date.now() - config.minGapDays * 24 * 60 * 60 * 1000);
  const recent = await db.select({ contactId: marketingCampaignRecipientsTable.contactId })
    .from(marketingCampaignRecipientsTable)
    .innerJoin(marketingCampaignsTable, eq(marketingCampaignRecipientsTable.campaignId, marketingCampaignsTable.id))
    .where(and(
      eq(marketingCampaignsTable.audience, "automated"),
      eq(marketingCampaignRecipientsTable.status, "sent"),
      gte(marketingCampaignRecipientsTable.sentAt, cutoff),
    ));
  return selectAutomationContacts(contacts, new Set(recent.map((row) => row.contactId)), config.batchSize);
}

async function updateRun(runId: number, values: {
  status: string;
  campaignId?: number | null;
  selectedContactIds?: number[];
  selectedCount?: number;
  sentCount?: number;
  failedCount?: number;
  error?: string | null;
}) {
  await db.update(marketingAutomationRunsTable).set({
    ...values,
    completedAt: values.status === "running" ? undefined : new Date(),
  }).where(eq(marketingAutomationRunsTable.id, runId));
}

async function advanceSchedule(config: MarketingAutomationConfig, scheduledFor: Date) {
  const nextRunAt = calculateNextRunAfterScheduled(scheduledFor, config);
  await Promise.all([
    upsertSetting("last_run_at", new Date().toISOString()),
    upsertSetting("next_run_at", nextRunAt.toISOString()),
  ]);
}

async function processClaimedRun(run: typeof marketingAutomationRunsTable.$inferSelect, config: MarketingAutomationConfig) {
  const [template] = config.templateId
    ? await db.select().from(marketingTemplatesTable).where(eq(marketingTemplatesTable.id, config.templateId))
    : [];
  if (!template) {
    await updateRun(run.id, { status: "skipped", error: "No hay una plantilla válida configurada." });
    await advanceSchedule(config, run.scheduledFor);
    return;
  }

  const contacts = await getEligibleContacts(config);
  const selectedContactIds = contacts.map((contact) => contact.id);
  if (!contacts.length) {
    await updateRun(run.id, { status: "skipped", selectedContactIds: [], error: "No hay contactos activos con consentimiento suscrito." });
    await advanceSchedule(config, run.scheduledFor);
    return;
  }

  const [campaign] = await db.insert(marketingCampaignsTable).values({
    name: `Automática · ${run.scheduledFor.toISOString().slice(0, 10)}`,
    subject: template.subject,
    htmlBody: template.htmlBody,
    textBody: template.textBody,
    status: "scheduled",
    audience: "automated",
    scheduledAt: run.scheduledFor,
    totalRecipients: contacts.length,
  }).returning();
  await db.insert(marketingCampaignRecipientsTable).values(
    selectedContactIds.map((contactId) => ({ campaignId: campaign.id, contactId, status: "queued" })),
  );
  await db.update(marketingAutomationRunsTable).set({
    campaignId: campaign.id,
    selectedContactIds,
    selectedCount: selectedContactIds.length,
  }).where(eq(marketingAutomationRunsTable.id, run.id));
  await advanceSchedule(config, run.scheduledFor);

  try {
    const result = await sendMarketingCampaign(campaign.id);
    await updateRun(run.id, {
      status: result.failed ? "completed" : "completed",
      campaignId: campaign.id,
      selectedContactIds,
      selectedCount: selectedContactIds.length,
      sentCount: result.sent,
      failedCount: result.failed,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Automatic campaign failed.";
    await updateRun(run.id, {
      status: "failed",
      campaignId: campaign.id,
      selectedContactIds,
      selectedCount: selectedContactIds.length,
      error: message,
    });
    logger.error({ err: error, campaignId: campaign.id }, "Automatic marketing campaign failed");
  }
}

async function recoverStaleRuns(now: Date) {
  const staleBefore = new Date(now.getTime() - STALE_RUN_MS);
  const staleRuns = await db.select().from(marketingAutomationRunsTable)
    .where(and(
      eq(marketingAutomationRunsTable.status, "running"),
      gte(marketingAutomationRunsTable.startedAt, new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000)),
    ))
    .limit(10);
  for (const run of staleRuns.filter((candidate) => candidate.startedAt < staleBefore && candidate.campaignId)) {
    try {
      const result = await sendMarketingCampaign(run.campaignId!);
      await updateRun(run.id, {
        status: "completed",
        sentCount: result.sent,
        failedCount: result.failed,
      });
    } catch (error) {
      await updateRun(run.id, {
        status: "failed",
        error: error instanceof Error ? error.message : "Automatic campaign recovery failed.",
      });
    }
  }
}

export async function processMarketingAutomation(now = new Date()) {
  if (automationInFlight) return null;
  automationInFlight = true;
  try {
    const config = await getMarketingAutomationConfig();
    await recoverStaleRuns(now);
    if (!config.enabled || !config.nextRunAt || config.nextRunAt > now) return null;

    const scheduledFor = config.nextRunAt;
    const [run] = await db.insert(marketingAutomationRunsTable).values({
      runKey: scheduledFor.toISOString(),
      scheduledFor,
      status: "running",
    }).onConflictDoNothing({ target: marketingAutomationRunsTable.runKey }).returning();
    if (!run) return null;

    await processClaimedRun(run, config);
    return run.id;
  } finally {
    automationInFlight = false;
  }
}

export async function getMarketingAutomationOverview() {
  const config = await getMarketingAutomationConfig();
  const [eligible] = await db.select({ count: count() })
    .from(marketingContactsTable)
    .where(and(
      eq(marketingContactsTable.isActive, true),
      eq(marketingContactsTable.consentStatus, "subscribed"),
    ))
    .limit(1);
  const runs = await db.select({
    id: marketingAutomationRunsTable.id,
    runKey: marketingAutomationRunsTable.runKey,
    status: marketingAutomationRunsTable.status,
    campaignId: marketingAutomationRunsTable.campaignId,
    scheduledFor: marketingAutomationRunsTable.scheduledFor,
    startedAt: marketingAutomationRunsTable.startedAt,
    completedAt: marketingAutomationRunsTable.completedAt,
    selectedCount: marketingAutomationRunsTable.selectedCount,
    sentCount: marketingAutomationRunsTable.sentCount,
    failedCount: marketingAutomationRunsTable.failedCount,
    error: marketingAutomationRunsTable.error,
    selectedContactIds: marketingAutomationRunsTable.selectedContactIds,
    campaignName: marketingCampaignsTable.name,
  }).from(marketingAutomationRunsTable)
    .leftJoin(marketingCampaignsTable, eq(marketingAutomationRunsTable.campaignId, marketingCampaignsTable.id))
    .orderBy(desc(marketingAutomationRunsTable.startedAt))
    .limit(20);
  const contactIds = [...new Set(runs.flatMap((run) => Array.isArray(run.selectedContactIds)
    ? run.selectedContactIds.filter((id): id is number => typeof id === "number")
    : []))];
  const recipientContacts = contactIds.length
    ? await db.select({
      id: marketingContactsTable.id,
      email: marketingContactsTable.email,
      name: marketingContactsTable.name,
      company: marketingContactsTable.company,
    }).from(marketingContactsTable).where(inArray(marketingContactsTable.id, contactIds))
    : [];
  const recipientById = new Map(recipientContacts.map((contact) => [contact.id, contact]));
  return {
    config: {
      ...config,
      nextRunAt: config.nextRunAt?.toISOString() ?? null,
      lastRunAt: config.lastRunAt?.toISOString() ?? null,
    },
    eligibleCount: eligible?.count ?? 0,
    runs: runs.map((run) => ({
      ...run,
      scheduledFor: run.scheduledFor.toISOString(),
      startedAt: run.startedAt.toISOString(),
      completedAt: run.completedAt?.toISOString() ?? null,
      selectedContacts: (Array.isArray(run.selectedContactIds) ? run.selectedContactIds : [])
        .filter((id): id is number => typeof id === "number")
        .map((id) => recipientById.get(id))
        .filter(Boolean)
        .map((contact) => ({
          name: contact!.name,
          company: contact!.company,
          email: contact!.email,
        })),
    })),
  };
}

export function startMarketingAutomationPoller() {
  const run = () => processMarketingAutomation().catch((error) => {
    logger.error({ err: error }, "Marketing automation poller failed");
  });
  void run();
  setInterval(run, POLL_INTERVAL_MS);
}