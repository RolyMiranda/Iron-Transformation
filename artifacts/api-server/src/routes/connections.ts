/**
 * Admin-only: manage system connections (AI providers, social media APIs, etc.)
 * Keys stored in system_settings table. Secrets are masked on GET.
 */
import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, systemSettingsTable } from "@workspace/db";
import { adminAuth } from "../middleware/adminAuth";
import { invalidateSettingsCache } from "../lib/aiProvider";
import { getStripeCredentialsForServer } from "../lib/stripeClient";
import { getCommunicationsProvider, getTwilioStatus, sendSms } from "../lib/twilioSms";
import { getEmailConfig, getEmailConfigIssue } from "../lib/emailMarketing";

const router: IRouter = Router();

// ── Default setting definitions (used to seed the response shape) ─────────────
const SETTING_DEFINITIONS: Array<{
  key: string;
  label: string;
  category: string;
  isSecret: boolean;
}> = [
  // AI Providers
  { key: "ai_provider_active", label: "Active AI Provider", category: "ai", isSecret: false },
  { key: "openai_api_key",     label: "OpenAI API Key",     category: "ai", isSecret: true },
  { key: "openai_model",       label: "OpenAI Model",       category: "ai", isSecret: false },
  { key: "anthropic_api_key",  label: "Anthropic API Key",  category: "ai", isSecret: true },
  { key: "anthropic_model",    label: "Anthropic Model",    category: "ai", isSecret: false },
  { key: "gemini_api_key",     label: "Gemini API Key",     category: "ai", isSecret: true },
  { key: "gemini_model",       label: "Gemini Model",       category: "ai", isSecret: false },
  { key: "groq_api_key",       label: "Groq API Key",       category: "ai", isSecret: true },
  { key: "groq_model",         label: "Groq Model",         category: "ai", isSecret: false },
  // Social / Meta
  { key: "meta_app_id",              label: "Meta App ID",               category: "social", isSecret: false },
  { key: "meta_app_secret",          label: "Meta App Secret",           category: "social", isSecret: true },
  { key: "meta_page_access_token",   label: "Meta Page Access Token",    category: "social", isSecret: true },
  { key: "meta_pixel_id",            label: "Meta Pixel ID",             category: "social", isSecret: false },
  { key: "instagram_access_token",   label: "Instagram Access Token",    category: "social", isSecret: true },
  { key: "instagram_business_id",    label: "Instagram Business Account ID", category: "social", isSecret: false },
  { key: "whatsapp_phone_number_id", label: "WhatsApp Phone Number ID",  category: "social", isSecret: false },
  { key: "whatsapp_access_token",    label: "WhatsApp Access Token",     category: "social", isSecret: true },
  { key: "stripe_enabled",           label: "Enable Stripe checkout",    category: "payments", isSecret: false },
  // Communications are manual through Google Voice unless Twilio is explicitly selected.
  { key: "communications_provider",   label: "Communications provider",   category: "communications", isSecret: false },
  // Twilio SMS and notification automation
  { key: "twilio_enabled",            label: "Enable Twilio SMS",           category: "twilio", isSecret: false },
  { key: "twilio_direct_api",         label: "Use Twilio direct API",      category: "twilio", isSecret: false },
  { key: "twilio_account_sid",        label: "Twilio Account SID",         category: "twilio", isSecret: true },
  { key: "twilio_api_key_sid",        label: "Twilio API Key SID",         category: "twilio", isSecret: true },
  { key: "twilio_api_key_secret",     label: "Twilio API Key Secret",      category: "twilio", isSecret: true },
  { key: "twilio_auth_token",         label: "Twilio Auth Token",           category: "twilio", isSecret: true },
  { key: "twilio_from_number",       label: "Twilio From Number",          category: "twilio", isSecret: false },
  { key: "twilio_messaging_service_sid", label: "Twilio Messaging Service SID", category: "twilio", isSecret: false },
  { key: "twilio_notification_phone", label: "Admin notification phone",   category: "twilio", isSecret: false },
  { key: "sms_quiet_hours_enabled",  label: "Enable SMS quiet hours",      category: "twilio", isSecret: false },
  { key: "sms_quiet_hours_start",   label: "SMS quiet hours start",       category: "twilio", isSecret: false },
  { key: "sms_quiet_hours_end",     label: "SMS quiet hours end",         category: "twilio", isSecret: false },
  { key: "sms_max_per_phone_per_day", label: "SMS daily limit per phone", category: "twilio", isSecret: false },
  { key: "sms_max_attempts",        label: "SMS maximum attempts",        category: "twilio", isSecret: false },
  { key: "twilio_confirmed_at",      label: "Twilio confirmed at",         category: "twilio", isSecret: false },
  // Voice call attribution and conversion tracking
  { key: "call_tracking_enabled",             label: "Enable voice call tracking",       category: "call_tracking", isSecret: false },
  { key: "call_tracking_site_number",         label: "Website tracking number",          category: "call_tracking", isSecret: false },
  { key: "call_tracking_google_ads_number",   label: "Google Ads tracking number",       category: "call_tracking", isSecret: false },
  { key: "call_tracking_forward_to",          label: "Forward calls to",                 category: "call_tracking", isSecret: false },
  { key: "call_tracking_qualification_seconds", label: "Qualified call minimum seconds", category: "call_tracking", isSecret: false },
  { key: "call_tracking_record_calls",        label: "Record voice calls",               category: "call_tracking", isSecret: false },
  { key: "google_ads_phone_conversion_action_id", label: "Google Ads phone conversion action ID", category: "google_ads", isSecret: false },
  { key: "google_ads_offline_conversion_action_id", label: "Google Ads offline conversion action ID", category: "google_ads", isSecret: false },
  // Shipping
  { key: "shipping_mode",            label: "Shipping fulfillment mode", category: "shipping", isSecret: false },
  { key: "shipping_provider",        label: "Shipping provider",         category: "shipping", isSecret: false },
  { key: "shipping_api_key",         label: "Shippo API Key",            category: "shipping", isSecret: true },
  { key: "shipping_origin_name",     label: "Shipping origin name",      category: "shipping", isSecret: false },
  { key: "shipping_origin_address",  label: "Shipping origin street",    category: "shipping", isSecret: false },
  { key: "shipping_origin_city",     label: "Shipping origin city",      category: "shipping", isSecret: false },
  { key: "shipping_origin_state",    label: "Shipping origin state",     category: "shipping", isSecret: false },
  { key: "shipping_origin_zip",      label: "Shipping origin ZIP",       category: "shipping", isSecret: false },
  // Completed installation map
  { key: "maps_enabled",             label: "Enable completed-project map", category: "maps", isSecret: false },
  { key: "maps_widget_enabled",      label: "Show map widget on Home",      category: "maps", isSecret: false },
  // Email marketing / SMTP
  { key: "email_provider",           label: "Email provider",            category: "email", isSecret: false },
  { key: "email_resend_api_key",     label: "Resend API key",              category: "email", isSecret: true },
  { key: "email_smtp_host",          label: "SMTP host",                  category: "email", isSecret: false },
  { key: "email_smtp_port",          label: "SMTP port",                  category: "email", isSecret: false },
  { key: "email_smtp_secure",        label: "SMTP secure connection",     category: "email", isSecret: false },
  { key: "email_smtp_user",          label: "SMTP username",              category: "email", isSecret: false },
  { key: "email_smtp_password",      label: "SMTP password",              category: "email", isSecret: true },
  { key: "email_from_name",          label: "Email sender name",           category: "email", isSecret: false },
  { key: "email_from_address",       label: "Email sender address",        category: "email", isSecret: false },
  { key: "email_reply_to",           label: "Email reply-to address",      category: "email", isSecret: false },
  { key: "email_domain",             label: "Authenticated email domain", category: "email", isSecret: false },
  { key: "email_business_address",   label: "Business mailing address",    category: "email", isSecret: false },
  { key: "email_site_url",            label: "Public site URL",             category: "email", isSecret: false },
  { key: "email_smtp_confirmed_at",  label: "SMTP confirmed at",           category: "email", isSecret: false },
];

function maskSecret(value: string | null | undefined): string | null {
  if (!value) return null;
  if (value.length <= 8) return "••••••••";
  return value.slice(0, 4) + "••••••••" + value.slice(-4);
}

// ── GET /connections/settings ─────────────────────────────────────────────────
// Returns all settings. Secrets have their values masked.
router.get("/connections/settings", adminAuth, async (_req, res): Promise<void> => {
  const rows = await db.select().from(systemSettingsTable);
  const byKey = Object.fromEntries(rows.map((r) => [r.key, r]));

  const result = SETTING_DEFINITIONS.map((def) => {
    const row = byKey[def.key];
    return {
      key: def.key,
      label: def.label,
      category: def.category,
      isSecret: def.isSecret,
      value: def.isSecret ? maskSecret(row?.value) : (row?.value ?? null),
      isSet: !!(row?.value),
      updatedAt: row?.updatedAt ?? null,
    };
  });

  res.json(result);
});

// ── PATCH /connections/settings ───────────────────────────────────────────────
// Bulk upsert. Body: { [key]: value }
// Empty-string values are treated as "clear this setting".
// Values that are null / undefined are skipped (no change).
router.patch("/connections/settings", adminAuth, async (req, res): Promise<void> => {
  const body = req.body as Record<string, string | null>;
  const allowed = new Set(SETTING_DEFINITIONS.map((d) => d.key));

  const emailSettingsChanged = Object.keys(body).some((key) => [
    "email_provider", "email_from_name", "email_from_address", "email_domain",
    "email_reply_to", "email_business_address", "email_site_url",
  ].includes(key));
  if (emailSettingsChanged) {
    const current = await getEmailConfig();
    const requestedProvider = body.email_provider === "smtp" ? "smtp" : body.email_provider === "resend" ? "resend" : current.provider;
    const requestedConfig = {
      ...current,
      provider: requestedProvider,
      fromName: body.email_from_name ?? current.fromName,
      fromAddress: body.email_from_address ?? current.fromAddress,
      domain: body.email_domain ?? current.domain,
    };
    const emailIssue = getEmailConfigIssue(requestedConfig);
    if (emailIssue) {
      res.status(400).json({ error: emailIssue });
      return;
    }
  }

  if (body.twilio_enabled === "true") {
    const twilio = await getTwilioStatus();
    if (!twilio.configured || !twilio.confirmed) {
      res.status(400).json({ error: "Save Twilio configuration and complete a successful SMS test before enabling SMS." });
      return;
    }
  }

  const updates: Array<{ key: string; value: string | null }> = [];
  for (const [key, value] of Object.entries(body)) {
    if (!allowed.has(key)) continue;
    if (value === undefined) continue;
    if (key === "stripe_enabled" && value === "true") {
      try {
        const credentials = await getStripeCredentialsForServer();
        if (!credentials.secretKey || !credentials.publishableKey) {
          res.status(400).json({ error: "Stripe is connected but its payment keys are incomplete." });
          return;
        }
        const stripe = await import("../lib/stripeClient").then((module) => module.getUncachableStripeClient());
        await stripe.accounts.retrieve(null);
      } catch {
        res.status(400).json({ error: "Stripe could not be verified. Connect Stripe before activating checkout." });
        return;
      }
    }
    updates.push({ key, value: value === "" ? null : value });
  }

  for (const { key, value } of updates) {
    const def = SETTING_DEFINITIONS.find((d) => d.key === key)!;
    const [existing] = await db
      .select()
      .from(systemSettingsTable)
      .where(eq(systemSettingsTable.key, key));

    if (existing) {
      await db
        .update(systemSettingsTable)
        .set({ value })
        .where(eq(systemSettingsTable.key, key));
    } else {
      await db.insert(systemSettingsTable).values({
        key,
        value,
        label: def.label,
        category: def.category,
        isSecret: def.isSecret,
      });
    }
  }

  if (updates.some(({ key }) => [
    "twilio_direct_api", "twilio_account_sid", "twilio_api_key_sid",
    "twilio_api_key_secret", "twilio_auth_token", "twilio_from_number",
    "twilio_messaging_service_sid",
  ].includes(key))) {
    const [confirmed] = await db.select().from(systemSettingsTable).where(eq(systemSettingsTable.key, "twilio_confirmed_at"));
    if (confirmed) {
      await db.update(systemSettingsTable).set({ value: null }).where(eq(systemSettingsTable.key, "twilio_confirmed_at"));
    }
  }

  if (updates.some(({ key }) => [
    "email_provider", "email_smtp_host", "email_smtp_port", "email_smtp_secure",
    "email_resend_api_key",
    "email_smtp_user", "email_smtp_password", "email_from_name", "email_from_address",
    "email_reply_to", "email_domain", "email_business_address", "email_site_url",
  ].includes(key))) {
    const [confirmed] = await db.select().from(systemSettingsTable)
      .where(eq(systemSettingsTable.key, "email_smtp_confirmed_at"));
    if (confirmed) {
      await db.update(systemSettingsTable).set({ value: null })
        .where(eq(systemSettingsTable.key, "email_smtp_confirmed_at"));
    }
  }

  // Invalidate the in-memory cache so the AI provider picks up new keys immediately
  invalidateSettingsCache();

  res.json({ ok: true, updated: updates.map((u) => u.key) });
});

// ── POST /connections/stripe/test ─────────────────────────────────────────────
// Verifies the installed Stripe connection without exposing credentials.
router.post("/connections/stripe/test", adminAuth, async (_req, res): Promise<void> => {
  try {
    const credentials = await getStripeCredentialsForServer();
    if (!credentials.secretKey || !credentials.publishableKey) {
      res.status(400).json({ ok: false, error: "Stripe is connected but its payment keys are incomplete." });
      return;
    }
    const stripe = await import("../lib/stripeClient").then((module) => module.getUncachableStripeClient());
    const account = await stripe.accounts.retrieve(null);
    const livemode = Boolean((account as unknown as { livemode?: boolean }).livemode);
    res.json({
      ok: true,
      configured: true,
      livemode,
      message: livemode
        ? "Stripe is connected in live mode and ready for real transactions."
        : "Stripe is connected in test mode. Test transactions are enabled.",
    });
  } catch {
    res.status(400).json({ ok: false, error: "Stripe could not be verified. Connect Stripe before activating checkout." });
  }
});

// ── GET /connections/stripe/account ──────────────────────────────────────────
// Returns safe account-level details so the admin can identify the receiving
// Stripe account without exposing credentials or payment data.
router.get("/connections/stripe/account", adminAuth, async (_req, res): Promise<void> => {
  try {
    const stripe = await import("../lib/stripeClient").then((module) => module.getUncachableStripeClient());
    const account = await stripe.accounts.retrieve(null);
    const accountData = account as StripeAccountSummary;
    res.json({
      ok: true,
      accountId: accountData.id,
      businessName: accountData.business_profile?.name ?? accountData.settings?.dashboard?.display_name ?? null,
      email: accountData.email ?? null,
      country: accountData.country ?? null,
      defaultCurrency: accountData.default_currency ?? null,
      livemode: Boolean(accountData.livemode),
      chargesEnabled: Boolean(accountData.charges_enabled),
      payoutsEnabled: Boolean(accountData.payouts_enabled),
      detailsSubmitted: Boolean(accountData.details_submitted),
      connectEnabled: false,
      dashboardUrl: "https://dashboard.stripe.com/settings/payouts",
      accountSettingsUrl: "https://dashboard.stripe.com/settings/user",
    });
  } catch {
    res.status(400).json({ ok: false, error: "Stripe could not be verified. Connect Stripe before viewing the account." });
  }
});

// ── GET /connections/status ───────────────────────────────────────────────────
// Quick overview: which providers are configured?
router.get("/connections/status", adminAuth, async (_req, res): Promise<void> => {
  const rows = await db.select().from(systemSettingsTable);
  const byKey = Object.fromEntries(rows.map((r) => [r.key, r.value]));
  let stripeConfigured = false;
  try {
    const credentials = await getStripeCredentialsForServer();
    stripeConfigured = Boolean(credentials.secretKey && credentials.publishableKey);
  } catch {
    stripeConfigured = false;
  }
  const twilio = await getTwilioStatus();
  const communicationsProvider = await getCommunicationsProvider();

  res.json({
    activeAiProvider: byKey["ai_provider_active"] ?? "groq",
    providers: {
      groq:      { configured: !!(byKey["groq_api_key"]      || process.env.GROQ_API_KEY) },
      openai:    { configured: !!(byKey["openai_api_key"]    || process.env.OPENAI_API_KEY) },
      anthropic: { configured: !!(byKey["anthropic_api_key"] || process.env.ANTHROPIC_API_KEY) },
      gemini:    { configured: !!(byKey["gemini_api_key"]    || process.env.GEMINI_API_KEY) },
    },
    social: {
      meta:      { configured: !!(byKey["meta_app_id"]) },
      instagram: { configured: !!(byKey["instagram_access_token"]) },
      whatsapp:  { configured: !!(byKey["whatsapp_access_token"]) },
    },
    stripe: {
      configured: stripeConfigured,
      enabled: byKey["stripe_enabled"] === "true",
    },
    communicationsProvider,
    googleVoice: {
      mode: "manual",
      messagesUrl: "https://voice.google.com/u/0/messages",
      callsUrl: "https://voice.google.com/u/0/calls",
    },
    twilio,
  });
});

router.post("/connections/twilio/test", adminAuth, async (req, res): Promise<void> => {
  const to = typeof req.body?.to === "string" ? req.body.to.trim() : "";
  if (!to) {
    res.status(400).json({ ok: false, error: "Enter a test phone number first." });
    return;
  }
  const status = await getTwilioStatus();
  if (!status.configured) {
    res.status(400).json({ ok: false, error: "Twilio is not configured. Add credentials and a sender first.", status });
    return;
  }
  const result = await sendSms(to, "Iron Transformation Twilio test. No review request was created.", {
    category: "admin",
    bypassEnabled: true,
    bypassConsent: true,
    bypassQuietHours: true,
  });
  if (!result.ok) {
    res.status(502).json({ ok: false, error: result.error, status });
    return;
  }
  const confirmedAt = new Date().toISOString();
  await db.insert(systemSettingsTable).values({
    key: "twilio_confirmed_at",
    value: confirmedAt,
    label: "Twilio confirmed at",
    category: "twilio",
    isSecret: false,
  }).onConflictDoUpdate({ target: systemSettingsTable.key, set: { value: confirmedAt } });
  res.json({ ok: true, status: { ...status, confirmed: true }, messageSid: result.messageSid });
});

export default router;

type StripeAccountSummary = {
  id: string;
  email?: string | null;
  country?: string | null;
  default_currency?: string | null;
  livemode?: boolean;
  charges_enabled?: boolean;
  payouts_enabled?: boolean;
  details_submitted?: boolean;
  business_profile?: { name?: string | null };
  settings?: { dashboard?: { display_name?: string | null } };
};
