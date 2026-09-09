/**
 * Admin-only connection and service settings.
 * Phone and text communications are intentionally manual through Google Voice.
 */
import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, systemSettingsTable } from "@workspace/db";
import { adminAuth } from "../middleware/adminAuth";
import { invalidateSettingsCache } from "../lib/aiProvider";
import { getStripeCredentialsForServer } from "../lib/stripeClient";
import { getEmailConfig, getEmailConfigIssue } from "../lib/emailMarketing";
import { getTextBeeConfig, listTextBeeDevices } from "../lib/textbee";

const router: IRouter = Router();

const SETTING_DEFINITIONS = [
  ["ai_provider_active", "Active AI Provider", "ai", false],
  ["openai_api_key", "OpenAI API Key", "ai", true],
  ["openai_model", "OpenAI Model", "ai", false],
  ["anthropic_api_key", "Anthropic API Key", "ai", true],
  ["anthropic_model", "Anthropic Model", "ai", false],
  ["gemini_api_key", "Gemini API Key", "ai", true],
  ["gemini_model", "Gemini Model", "ai", false],
  ["groq_api_key", "Groq API Key", "ai", true],
  ["groq_model", "Groq Model", "ai", false],
  ["meta_app_id", "Meta App ID", "social", false],
  ["meta_app_secret", "Meta App Secret", "social", true],
  ["meta_page_access_token", "Meta Page Access Token", "social", true],
  ["meta_pixel_id", "Meta Pixel ID", "social", false],
  ["instagram_access_token", "Instagram Access Token", "social", true],
  ["instagram_business_id", "Instagram Business Account ID", "social", false],
  ["whatsapp_phone_number_id", "WhatsApp Phone Number ID", "social", false],
  ["whatsapp_access_token", "WhatsApp Access Token", "social", true],
  ["stripe_enabled", "Enable Stripe checkout", "payments", false],
  ["communications_provider", "Communications provider", "communications", false],
  ["textbee_enabled", "Enable TextBee messaging", "communications", false],
  ["textbee_api_key", "TextBee API key", "communications", true],
  ["textbee_device_id", "TextBee Android device ID", "communications", false],
  ["textbee_webhook_secret", "TextBee webhook signing secret", "communications", true],
  ["shipping_mode", "Shipping fulfillment mode", "shipping", false],
  ["shipping_provider", "Shipping provider", "shipping", false],
  ["shipping_api_key", "Shippo API Key", "shipping", true],
  ["shipping_origin_name", "Shipping origin name", "shipping", false],
  ["shipping_origin_address", "Shipping origin street", "shipping", false],
  ["shipping_origin_city", "Shipping origin city", "shipping", false],
  ["shipping_origin_state", "Shipping origin state", "shipping", false],
  ["shipping_origin_zip", "Shipping origin ZIP", "shipping", false],
  ["maps_enabled", "Enable completed-project map", "maps", false],
  ["maps_widget_enabled", "Show map widget on Home", "maps", false],
  ["email_provider", "Email provider", "email", false],
  ["email_resend_api_key", "Resend API key", "email", true],
  ["email_smtp_host", "SMTP host", "email", false],
  ["email_smtp_port", "SMTP port", "email", false],
  ["email_smtp_secure", "SMTP secure connection", "email", false],
  ["email_smtp_user", "SMTP username", "email", false],
  ["email_smtp_password", "SMTP password", "email", true],
  ["email_from_name", "Email sender name", "email", false],
  ["email_from_address", "Email sender address", "email", false],
  ["email_reply_to", "Email reply-to address", "email", false],
  ["email_domain", "Authenticated email domain", "email", false],
  ["email_business_address", "Business mailing address", "email", false],
  ["email_site_url", "Public site URL", "email", false],
  ["email_smtp_confirmed_at", "SMTP confirmed at", "email", false],
] as const;

function maskSecret(value: string | null | undefined) {
  if (!value) return null;
  return value.length <= 8 ? "••••••••" : `${value.slice(0, 4)}••••••••${value.slice(-4)}`;
}

router.get("/connections/settings", adminAuth, async (_req, res): Promise<void> => {
  const rows = await db.select().from(systemSettingsTable);
  const byKey = Object.fromEntries(rows.map((row) => [row.key, row]));
  res.json(SETTING_DEFINITIONS.map(([key, label, category, isSecret]) => {
    const row = byKey[key];
    return {
      key,
      label,
      category,
      isSecret,
      value: isSecret ? maskSecret(row?.value) : row?.value ?? null,
      isSet: Boolean(row?.value),
      updatedAt: row?.updatedAt ?? null,
    };
  }));
});

router.patch("/connections/settings", adminAuth, async (req, res): Promise<void> => {
  const body = req.body as Record<string, string | null | undefined>;
  const allowed = new Set(SETTING_DEFINITIONS.map(([key]) => key));
  const emailChanged = Object.keys(body).some((key) => [
    "email_provider", "email_from_name", "email_from_address", "email_domain",
    "email_reply_to", "email_business_address", "email_site_url",
  ].includes(key));
  if (emailChanged) {
    const current = await getEmailConfig();
    const requestedProvider = body.email_provider === "smtp" || body.email_provider === "resend"
      ? body.email_provider
      : current.provider;
    const issue = getEmailConfigIssue({
      ...current,
      provider: requestedProvider,
      fromName: body.email_from_name ?? current.fromName,
      fromAddress: body.email_from_address ?? current.fromAddress,
      domain: body.email_domain ?? current.domain,
    });
    if (issue) {
      res.status(400).json({ error: issue });
      return;
    }
  }
  const updates = Object.entries(body)
    .filter(([key, value]) => allowed.has(key as typeof SETTING_DEFINITIONS[number][0]) && value !== undefined)
    .map(([key, value]) => ({ key, value: value === "" ? null : value ?? null }));
  for (const update of updates) {
    const definition = SETTING_DEFINITIONS.find(([key]) => key === update.key);
    if (!definition) continue;
    const [existing] = await db.select().from(systemSettingsTable).where(eq(systemSettingsTable.key, update.key));
    if (existing) {
      await db.update(systemSettingsTable).set({ value: update.value }).where(eq(systemSettingsTable.key, update.key));
    } else {
      await db.insert(systemSettingsTable).values({
        key: update.key,
        value: update.value,
        label: definition[1],
        category: definition[2],
        isSecret: definition[3],
      });
    }
  }
  invalidateSettingsCache();
  res.json({ ok: true, updated: updates.map(({ key }) => key) });
});

router.post("/connections/stripe/test", adminAuth, async (_req, res): Promise<void> => {
  try {
    const credentials = await getStripeCredentialsForServer();
    if (!credentials.secretKey || !credentials.publishableKey) {
      res.status(400).json({ ok: false, error: "Stripe is connected but its payment keys are incomplete." });
      return;
    }
    const stripe = await import("../lib/stripeClient").then((module) => module.getUncachableStripeClient());
    const account = await stripe.accounts.retrieve(null);
    res.json({
      ok: true,
      configured: true,
      livemode: Boolean((account as unknown as { livemode?: boolean }).livemode),
      message: "Stripe is connected and ready for card payments.",
    });
  } catch {
    res.status(400).json({ ok: false, error: "Stripe could not be verified. Connect Stripe before activating checkout." });
  }
});

router.get("/connections/stripe/account", adminAuth, async (_req, res): Promise<void> => {
  try {
    const stripe = await import("../lib/stripeClient").then((module) => module.getUncachableStripeClient());
    const account = await stripe.accounts.retrieve(null) as unknown as StripeAccountSummary;
    res.json({
      ok: true,
      accountId: account.id,
      businessName: account.business_profile?.name ?? account.settings?.dashboard?.display_name ?? null,
      email: account.email ?? null,
      country: account.country ?? null,
      defaultCurrency: account.default_currency ?? null,
      livemode: Boolean(account.livemode),
      chargesEnabled: Boolean(account.charges_enabled),
      payoutsEnabled: Boolean(account.payouts_enabled),
      detailsSubmitted: Boolean(account.details_submitted),
      connectEnabled: false,
      dashboardUrl: "https://dashboard.stripe.com/settings/payouts",
      accountSettingsUrl: "https://dashboard.stripe.com/settings/user",
    });
  } catch {
    res.status(400).json({ ok: false, error: "Stripe could not be verified. Connect Stripe before viewing the account." });
  }
});

router.get("/connections/status", adminAuth, async (_req, res): Promise<void> => {
  const rows = await db.select().from(systemSettingsTable);
  const byKey = Object.fromEntries(rows.map((row) => [row.key, row.value]));
  let stripeConfigured = false;
  try {
    const credentials = await getStripeCredentialsForServer();
    stripeConfigured = Boolean(credentials.secretKey && credentials.publishableKey);
  } catch {
    stripeConfigured = false;
  }
  res.json({
    activeAiProvider: byKey.ai_provider_active ?? "groq",
    providers: {
      groq: { configured: Boolean(byKey.groq_api_key || process.env.GROQ_API_KEY) },
      openai: { configured: Boolean(byKey.openai_api_key || process.env.OPENAI_API_KEY) },
      anthropic: { configured: Boolean(byKey.anthropic_api_key || process.env.ANTHROPIC_API_KEY) },
      gemini: { configured: Boolean(byKey.gemini_api_key || process.env.GEMINI_API_KEY) },
    },
    social: {
      meta: { configured: Boolean(byKey.meta_app_id) },
      instagram: { configured: Boolean(byKey.instagram_access_token) },
      whatsapp: { configured: Boolean(byKey.whatsapp_access_token) },
    },
    stripe: { configured: stripeConfigured, enabled: byKey.stripe_enabled === "true" },
    communicationsProvider: "google_voice_manual",
    textbee: await (async () => {
      const config = await getTextBeeConfig();
      if (!config.apiKey) return { configured: false, enabled: false, deviceId: null, devices: [] };
      try {
        const result = await listTextBeeDevices();
        const payload = result as { data?: unknown };
        return { configured: true, enabled: config.enabled, deviceId: config.deviceId || null, devices: payload.data ?? result };
      } catch {
        return { configured: true, enabled: config.enabled, deviceId: config.deviceId || null, devices: [], error: "TextBee could not be reached." };
      }
    })(),
    googleVoice: {
      mode: "manual",
      messagesUrl: "https://voice.google.com/u/0/messages",
      callsUrl: "https://voice.google.com/u/0/calls",
    },
  });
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