/**
 * Admin-only connection and service settings.
 * Phone and text communications are intentionally manual through Google Voice.
 */
import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, systemSettingsTable } from "@workspace/db";
import { fullAdminAuth } from "../middleware/adminAuth";
import { invalidateSettingsCache } from "../lib/aiProvider";
import { getEmailConfig, getEmailConfigIssue } from "../lib/emailMarketing";
import { getLauraVoiceRuntimeConfig } from "../lib/lauraVoice";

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
  ["communications_provider", "Communications provider", "communications", false],
  ["communications_api_enabled", "Enable communications API", "communications", false],
  ["voice_assistant_enabled", "Enable Laura voice assistant", "voice", false],
  ["voice_inbound_enabled", "Enable inbound voice calls", "voice", false],
  ["voice_outbound_enabled", "Enable consented outbound calls", "voice", false],
  ["voice_transcription_storage_confirmed", "Confirm transcript-only storage configured in Vapi", "voice", false],
  ["voice_customer_sms_enabled", "Enable customer SMS from Laura", "voice", false],
  ["voice_transfer_number", "Laura human transfer number", "voice", false],
  ["voice_vapi_assistant_id", "Vapi assistant ID", "voice", false],
  ["voice_vapi_phone_number_id", "Vapi phone number ID", "voice", false],
  ["voice_vapi_outbound_phone_number_id", "Vapi outbound phone number ID", "voice", false],
  ["shipping_mode", "Shipping fulfillment mode", "shipping", false],
  ["shipping_provider", "Shipping provider", "shipping", false],
  ["shipping_api_key", "Shippo API Key", "shipping", true],
  ["shipping_origin_name", "Shipping origin name", "shipping", false],
  ["shipping_origin_address", "Shipping origin street", "shipping", false],
  ["shipping_origin_city", "Shipping origin city", "shipping", false],
  ["shipping_origin_state", "Shipping origin state", "shipping", false],
  ["shipping_origin_zip", "Shipping origin ZIP", "shipping", false],
  ["quote_local_zip_codes", "Quote local ZIP codes", "quotes", false],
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
  ["email_test_accepted_at", "Email provider test accepted at", "email", false],
  ["email_smtp_confirmed_at", "Legacy email test status", "email", false],
] as const;

function maskSecret(value: string | null | undefined) {
  if (!value) return null;
  return value.length <= 8 ? "••••••••" : `${value.slice(0, 4)}••••••••${value.slice(-4)}`;
}

router.get("/connections/settings", fullAdminAuth, async (_req, res): Promise<void> => {
  const rows = await db.select().from(systemSettingsTable);
  const byKey = Object.fromEntries(rows.map((row) => [row.key, row]));
  res.json(SETTING_DEFINITIONS.map(([key, label, category, isSecret]) => {
    const row = byKey[key];
    const envValue = key === "voice_vapi_assistant_id"
      ? process.env.VAPI_ASSISTANT_ID
      : key === "voice_vapi_phone_number_id"
        ? process.env.VAPI_PHONE_NUMBER_ID
        : null;
    return {
      key,
      label,
      category,
      isSecret,
      value: isSecret ? maskSecret(row?.value) : row?.value ?? envValue ?? null,
      isSet: Boolean(row?.value ?? envValue),
      updatedAt: row?.updatedAt ?? null,
    };
  }));
});

router.patch("/connections/settings", fullAdminAuth, async (req, res): Promise<void> => {
  const body = req.body as Record<string, string | null | undefined>;
  const allowed = new Set(SETTING_DEFINITIONS.map(([key]) => key));
  const voiceKeys = new Set([
    "voice_assistant_enabled",
    "voice_inbound_enabled",
    "voice_outbound_enabled",
    "voice_transcription_storage_confirmed",
    "voice_vapi_assistant_id",
    "voice_vapi_phone_number_id",
    "voice_vapi_outbound_phone_number_id",
    "voice_transfer_number",
  ]);
  if (Object.keys(body).some((key) => voiceKeys.has(key))) {
    for (const key of [
      "voice_assistant_enabled",
      "voice_inbound_enabled",
      "voice_outbound_enabled",
      "voice_transcription_storage_confirmed",
    ]) {
      if (body[key] !== undefined && body[key] !== null && body[key] !== "" && body[key] !== "true" && body[key] !== "false") {
        res.status(400).json({ error: `${key} must be true or false.` });
        return;
      }
    }
    const rows = await db.select().from(systemSettingsTable);
    const effective = Object.fromEntries(rows.map((row) => [row.key, row.value])) as Record<string, string | null>;
    for (const key of voiceKeys) {
      if (body[key] !== undefined) effective[key] = body[key] || null;
    }
    const assistantEnabled = effective.voice_assistant_enabled === "true";
    const inboundEnabled = effective.voice_inbound_enabled === "true";
    const outboundEnabled = effective.voice_outbound_enabled === "true";
    if ((inboundEnabled || outboundEnabled) && !assistantEnabled) {
      res.status(400).json({ error: "Activa primero el asistente telefónico." });
      return;
    }
    if (assistantEnabled) {
      if (
        !process.env.VAPI_WEBHOOK_SECRET ||
        !(effective.voice_vapi_assistant_id || process.env.VAPI_ASSISTANT_ID) ||
        !(effective.voice_vapi_phone_number_id || effective.voice_vapi_outbound_phone_number_id || process.env.VAPI_PHONE_NUMBER_ID)
      ) {
        res.status(400).json({ error: "Configura el secreto del webhook, el Assistant ID y el Phone Number ID antes de activar Laura." });
        return;
      }
      if (effective.voice_transcription_storage_confirmed !== "true") {
        res.status(400).json({ error: "Desactiva el audio, los registros y la captura SIP; deja activada la transcripción de texto en Vapi y confirma esa configuración antes de activar llamadas." });
        return;
      }
    }
    if (outboundEnabled && !process.env.VAPI_PRIVATE_KEY) {
      res.status(400).json({ error: "Guarda VAPI_PRIVATE_KEY en Secrets antes de activar llamadas salientes." });
      return;
    }
  }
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

router.get("/connections/vapi-phone-number", fullAdminAuth, async (req, res): Promise<void> => {
  const config = await getLauraVoiceRuntimeConfig();
  if (!config.apiKey || !config.outboundPhoneNumberId) {
    res.status(409).json({ error: "Configura la clave privada de Vapi y el Phone Number ID saliente." });
    return;
  }

  let response: Response;
  try {
    response = await fetch(`https://api.vapi.ai/phone-number/${encodeURIComponent(config.outboundPhoneNumberId)}`, {
      headers: {
        Authorization: `Bearer ${config.apiKey}`,
        Accept: "application/json",
      },
      signal: AbortSignal.timeout(10_000),
    });
  } catch (error) {
    req.log.warn({ err: error }, "Vapi phone number lookup failed");
    res.status(502).json({ error: "No fue posible consultar el número asignado en Vapi." });
    return;
  }

  if (!response.ok) {
    req.log.warn({ statusCode: response.status }, "Vapi phone number lookup was rejected");
    res.status(response.status === 404 ? 404 : 502).json({
      error: response.status === 404
        ? "Vapi no encontró el Phone Number ID configurado."
        : "Vapi rechazó la consulta del número telefónico.",
    });
    return;
  }

  const payload: unknown = await response.json().catch(() => null);
  const phone = typeof payload === "object" && payload !== null && !Array.isArray(payload)
    ? payload as Record<string, unknown>
    : {};
  if (typeof phone.number !== "string" || !phone.number.trim()) {
    req.log.warn("Vapi phone number lookup returned no number");
    res.status(502).json({ error: "Vapi no devolvió un número telefónico para ese ID." });
    return;
  }

  res.json({
    number: phone.number.trim(),
    provider: typeof phone.provider === "string" ? phone.provider : "unknown",
    status: typeof phone.status === "string" ? phone.status : null,
  });
});

router.post("/connections/vapi-phone-number/use-twilio", fullAdminAuth, async (req, res): Promise<void> => {
  const config = await getLauraVoiceRuntimeConfig();
  const requestedNumber = typeof req.body?.phoneNumber === "string" ? req.body.phoneNumber.trim() : "";
  const digits = requestedNumber.replace(/\D/g, "");
  const targetNumber = digits.length === 10 ? `1${digits}` : digits.length === 11 && digits.startsWith("1") ? digits : "";
  if (!targetNumber) {
    res.status(400).json({ error: "Escribe un teléfono de EE. UU. válido de 10 dígitos." });
    return;
  }
  if (!config.apiKey) {
    res.status(409).json({ error: "Configura la clave privada de Vapi." });
    return;
  }

  let response: Response;
  try {
    response = await fetch("https://api.vapi.ai/phone-number?limit=100", {
      headers: {
        Authorization: `Bearer ${config.apiKey}`,
        Accept: "application/json",
      },
      signal: AbortSignal.timeout(10_000),
    });
  } catch (error) {
    req.log.warn({ err: error }, "Vapi phone number list request failed");
    res.status(502).json({ error: "No fue posible consultar los números registrados en Vapi." });
    return;
  }

  if (!response.ok) {
    req.log.warn({ statusCode: response.status }, "Vapi phone number list request was rejected");
    res.status(502).json({ error: "Vapi rechazó la consulta de números telefónicos." });
    return;
  }

  const payload: unknown = await response.json().catch(() => null);
  const numbers = Array.isArray(payload) ? payload.filter(
    (value): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value),
  ) : [];
  const matches = numbers.filter((item) =>
    item.provider === "twilio" &&
    typeof item.number === "string" &&
    (item.number.replace(/\D/g, "").length === 10
      ? `1${item.number.replace(/\D/g, "")}`
      : item.number.replace(/\D/g, "")) === targetNumber,
  );
  if (matches.length !== 1) {
    req.log.warn({ matchCount: matches.length }, "Configured Twilio sender did not match one Vapi Twilio number");
    res.status(409).json({
      error: matches.length
        ? "Vapi tiene más de un registro para ese número; no se cambió la línea."
        : "Ese número no aparece como línea Twilio registrada en Vapi. No se cambió la línea.",
    });
    return;
  }

  const selected = matches[0]!;
  if (typeof selected.id !== "string" || !selected.id || (selected.status && selected.status !== "active")) {
    res.status(409).json({ error: "El número coincidente de Twilio en Vapi no está activo; no se cambió la línea." });
    return;
  }

  const settingKey = "voice_vapi_outbound_phone_number_id";
  const [existing] = await db.select().from(systemSettingsTable).where(eq(systemSettingsTable.key, settingKey));
  if (existing) {
    await db.update(systemSettingsTable).set({ value: selected.id }).where(eq(systemSettingsTable.key, settingKey));
  } else {
    await db.insert(systemSettingsTable).values({
      key: settingKey,
      value: selected.id,
      label: "Vapi outbound phone number ID",
      category: "voice",
      isSecret: false,
    });
  }

  res.json({
    number: typeof selected.number === "string" ? selected.number : null,
    provider: "twilio",
    status: typeof selected.status === "string" ? selected.status : null,
  });
});

router.get("/connections/status", fullAdminAuth, async (_req, res): Promise<void> => {
  const rows = await db.select().from(systemSettingsTable);
  const byKey = Object.fromEntries(rows.map((row) => [row.key, row.value]));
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
    communicationsProvider: "google_voice_manual",
    communicationsApiEnabled: false,
    futureCommunicationsProvider: byKey.communications_provider ?? null,
    voiceAssistant: {
      enabled: byKey.voice_assistant_enabled === "true",
      inboundEnabled: byKey.voice_inbound_enabled === "true",
      outboundEnabled: byKey.voice_outbound_enabled === "true",
        transcriptStorageConfirmed: byKey.voice_transcription_storage_confirmed === "true",
      customerSmsEnabled: byKey.voice_customer_sms_enabled === "true",
        vapiApiKeyConfigured: Boolean(process.env.VAPI_PRIVATE_KEY),
        webhookSecretConfigured: Boolean(process.env.VAPI_WEBHOOK_SECRET),
        assistantConfigured: Boolean(byKey.voice_vapi_assistant_id || process.env.VAPI_ASSISTANT_ID),
        phoneNumberConfigured: Boolean(byKey.voice_vapi_phone_number_id || process.env.VAPI_PHONE_NUMBER_ID),
        outboundPhoneNumberConfigured: Boolean(
          byKey.voice_vapi_outbound_phone_number_id ||
          byKey.voice_vapi_phone_number_id ||
          process.env.VAPI_PHONE_NUMBER_ID,
        ),
        transferNumberConfigured: Boolean(byKey.voice_transfer_number),
    },
    googleVoice: {
      mode: "manual",
      messagesUrl: "https://voice.google.com/u/0/messages",
      callsUrl: "https://voice.google.com/u/0/calls",
    },
  });
});

export default router;