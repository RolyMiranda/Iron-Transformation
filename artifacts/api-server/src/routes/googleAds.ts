import { randomBytes } from "node:crypto";
import { Router, type IRouter } from "express";
import { z } from "zod";
import { db, quotesTable } from "@workspace/db";
import { and, desc, gte, ilike, isNotNull, or } from "drizzle-orm";
import { adminAuth, fullAdminAuth } from "../middleware/adminAuth";
import { callCompletion } from "../lib/aiProvider";
import {
  completeGoogleAdsOAuth,
  createGoogleAdsAuthorizationUrl,
  disconnectGoogleAds,
  getCachedGoogleAdsLeadForms,
  getCampaignPerformance,
  getGoogleAdsCalls,
  getGoogleAdsLeadSyncMetadata,
  getGoogleAdsLeadStatuses,
  getGoogleAdsStatus,
  isGoogleAdsConfigured,
  listAccessibleGoogleAdsAccounts,
  mutateGoogleAds,
  saveGoogleAdsCredentials,
  saveGoogleAdsConversionSettings,
  saveGoogleAdsLeadStatus,
  saveGoogleAdsSettings,
} from "../lib/googleAds";

const router: IRouter = Router();
const OAUTH_STATE_COOKIE = "google_ads_oauth_state";
const OAUTH_STATE_MAX_AGE = 10 * 60 * 1000;
const googleAdsCredentialsSchema = z.object({
  clientId: z.string().trim().max(500).optional(),
  clientSecret: z.string().trim().max(500).optional(),
  developerToken: z.string().trim().max(500).optional(),
}).refine((value) => Boolean(value.clientId || value.clientSecret || value.developerToken), {
  message: "Escribe al menos una credencial antes de guardar.",
});
const googleAdsLeadStatusSchema = z.object({
  source: z.enum(["google_form", "website_quote"]),
  id: z.string().trim().min(1).max(500),
  status: z.enum(["new", "contacted", "quoted", "discarded"]),
});

function frontendRedirect(req: any, query: string): string {
  const base = process.env.GOOGLE_ADS_POST_AUTH_REDIRECT || "/admin/google-ads";
  return `${base}${query}`;
}

function auditFindings(campaigns: Awaited<ReturnType<typeof getCampaignPerformance>>) {
  const findings: Array<{
    id: string;
    severity: "high" | "medium" | "low";
    campaignId: string;
    campaignName: string;
    title: string;
    detail: string;
    recommendation: string;
  }> = [];

  for (const campaign of campaigns) {
    if (campaign.status !== "ENABLED") continue;
    if (campaign.impressions === 0) {
      findings.push({
        id: `${campaign.campaignId}-no-impressions`,
        severity: "high",
        campaignId: campaign.campaignId,
        campaignName: campaign.name,
        title: "Campaña activa sin impresiones",
        detail: "La campaña aparece habilitada, pero no tuvo impresiones en los últimos 30 días.",
        recommendation: "Revisar aprobación de anuncios, segmentación, pujas, presupuesto y volumen de búsqueda antes de aumentar inversión.",
      });
    } else if (campaign.clicks === 0) {
      findings.push({
        id: `${campaign.campaignId}-no-clicks`,
        severity: "medium",
        campaignId: campaign.campaignId,
        campaignName: campaign.name,
        title: "Impresiones sin clics",
        detail: "La campaña recibió impresiones pero ningún clic durante los últimos 30 días.",
        recommendation: "Revisar términos, anuncios, extensiones, intención y relevancia de la landing antes de cambiar presupuesto.",
      });
    }
    if (campaign.impressions >= 100 && campaign.ctr < 0.02) {
      findings.push({
        id: `${campaign.campaignId}-low-ctr`,
        severity: "medium",
        campaignId: campaign.campaignId,
        campaignName: campaign.name,
        title: "CTR bajo para el volumen observado",
        detail: `El CTR es ${(campaign.ctr * 100).toFixed(2)}% con ${campaign.impressions.toLocaleString()} impresiones.`,
        recommendation: "Probar variaciones de titulares y descripciones alineadas con la búsqueda, sin cambiar todo el grupo a la vez.",
      });
    }
    if (campaign.clicks >= 10 && campaign.conversions === 0) {
      findings.push({
        id: `${campaign.campaignId}-no-conversions`,
        severity: campaign.costMicros > 0 ? "high" : "medium",
        campaignId: campaign.campaignId,
        campaignName: campaign.name,
        title: "Clics sin conversiones registradas",
        detail: `La campaña tuvo ${campaign.clicks.toLocaleString()} clics y no registró conversiones.`,
        recommendation: "Verificar primero el tracking de llamadas y formularios, la página de destino y la calidad de las búsquedas antes de pausar.",
      });
    }
  }
  return findings;
}

function parseAiJson(text: string): { summary?: string; priorities?: Array<Record<string, unknown>> } | null {
  try {
    const cleaned = text.replace(/^```(?:json)?/i, "").replace(/```$/i, "").trim();
    return JSON.parse(cleaned);
  } catch {
    return null;
  }
}

async function getAiReview(campaigns: Awaited<ReturnType<typeof getCampaignPerformance>>, findings: ReturnType<typeof auditFindings>) {
  if (!campaigns.length) return null;
  try {
    const result = await callCompletion([
      {
        role: "system",
        content: [
          "You are a senior Google Ads performance strategist.",
          "Review the supplied campaign metrics and deterministic findings.",
          "Do not invent data, benchmarks, conversions, or account details.",
          "Return JSON only with this shape: {\"summary\":\"string\",\"priorities\":[{\"severity\":\"high|medium|low\",\"title\":\"string\",\"why\":\"string\",\"nextStep\":\"string\"}]}",
          "Recommendations must prioritize measurement quality, search intent, landing-page relevance, ad strength, budget allocation, and controlled testing.",
          "Never recommend automatic destructive changes. Phrase changes as an approval-required next step.",
        ].join(" "),
      },
      {
        role: "user",
        content: JSON.stringify({
          period: "LAST_30_DAYS",
          campaigns: campaigns.slice(0, 100),
          deterministicFindings: findings.slice(0, 100),
        }),
      },
    ], { max_tokens: 2400 });
    return parseAiJson(result) || { summary: result, priorities: [] };
  } catch (error) {
    return { summary: `La auditoría técnica terminó, pero la revisión IA no está disponible: ${error instanceof Error ? error.message : "error desconocido"}`, priorities: [] };
  }
}

router.get("/google-ads/status", fullAdminAuth, async (_req, res): Promise<void> => {
  res.json(await getGoogleAdsStatus());
});

router.get("/google-ads/oauth/start", fullAdminAuth, async (req, res): Promise<void> => {
  if (!await isGoogleAdsConfigured()) {
    res.redirect(frontendRedirect(req, "?error=missing_configuration"));
    return;
  }
  const state = randomBytes(32).toString("base64url");
  res.cookie(OAUTH_STATE_COOKIE, state, {
    signed: true,
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: OAUTH_STATE_MAX_AGE,
    path: "/",
  });
  res.redirect(await createGoogleAdsAuthorizationUrl(state));
});

router.get("/google-ads/oauth/callback", async (req, res): Promise<void> => {
  const expectedState = req.signedCookies?.[OAUTH_STATE_COOKIE];
  const returnedState = typeof req.query.state === "string" ? req.query.state : "";
  res.clearCookie(OAUTH_STATE_COOKIE, { path: "/" });
  if (!expectedState || !returnedState || expectedState !== returnedState) {
    res.redirect(frontendRedirect(req, "?error=oauth_state"));
    return;
  }
  if (typeof req.query.error === "string") {
    res.redirect(frontendRedirect(req, `?error=${encodeURIComponent(req.query.error)}`));
    return;
  }
  try {
    const code = typeof req.query.code === "string" ? req.query.code : "";
    if (!code) throw new Error("Google did not return an authorization code.");
    const result = await completeGoogleAdsOAuth(code);
    const email = result.email ? `&email=${encodeURIComponent(result.email)}` : "";
    res.redirect(frontendRedirect(req, `?connected=1${email}`));
  } catch (error) {
    res.redirect(frontendRedirect(req, `?error=${encodeURIComponent(error instanceof Error ? error.message : "oauth_failed")}`));
  }
});

router.post("/google-ads/disconnect", fullAdminAuth, async (_req, res): Promise<void> => {
  await disconnectGoogleAds();
  res.json({ ok: true });
});

router.get("/google-ads/accounts", fullAdminAuth, async (_req, res): Promise<void> => {
  try {
    res.json({ accounts: await listAccessibleGoogleAdsAccounts() });
  } catch (error) {
    res.status(502).json({ error: error instanceof Error ? error.message : "No se pudieron consultar las cuentas de Google Ads." });
  }
});

router.patch("/google-ads/settings", fullAdminAuth, async (req, res): Promise<void> => {
  await saveGoogleAdsSettings({
    customerId: typeof req.body?.customerId === "string" ? req.body.customerId : null,
    loginCustomerId: typeof req.body?.loginCustomerId === "string" ? req.body.loginCustomerId : null,
  });
  res.json(await getGoogleAdsStatus());
});

router.patch("/google-ads/conversion-settings", fullAdminAuth, async (req, res): Promise<void> => {
  await saveGoogleAdsConversionSettings({
    phoneConversionActionId: typeof req.body?.phoneConversionActionId === "string" ? req.body.phoneConversionActionId : null,
    offlineConversionActionId: typeof req.body?.offlineConversionActionId === "string" ? req.body.offlineConversionActionId : null,
  });
  res.json(await getGoogleAdsStatus());
});

router.patch("/google-ads/credentials", fullAdminAuth, async (req, res): Promise<void> => {
  const parsed = googleAdsCredentialsSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Escribe al menos una credencial antes de guardar." });
    return;
  }
  await saveGoogleAdsCredentials(parsed.data);
  res.json(await getGoogleAdsStatus());
});

router.get("/google-ads/test", fullAdminAuth, async (_req, res): Promise<void> => {
  try {
    const accounts = await listAccessibleGoogleAdsAccounts();
    res.json({ ok: true, accounts, message: `Google Ads respondió correctamente con ${accounts.length} cuenta(s) accesible(s).` });
  } catch (error) {
    res.status(502).json({ ok: false, error: error instanceof Error ? error.message : "La prueba de Google Ads falló." });
  }
});

router.post("/google-ads/audit", fullAdminAuth, async (req, res): Promise<void> => {
  const customerId = typeof req.body?.customerId === "string" ? req.body.customerId.replace(/\D/g, "") : "";
  if (!customerId) {
    res.status(400).json({ error: "Selecciona una cuenta de Google Ads antes de auditar." });
    return;
  }
  try {
    const campaigns = await getCampaignPerformance(customerId);
    const findings = auditFindings(campaigns);
    const ai = await getAiReview(campaigns, findings);
    res.json({
      ok: true,
      customerId,
      period: "LAST_30_DAYS",
      auditedAt: new Date().toISOString(),
      campaigns,
      findings,
      ai,
    });
  } catch (error) {
    res.status(502).json({ error: error instanceof Error ? error.message : "La auditoría de Google Ads falló." });
  }
});

router.get("/google-ads/calls", fullAdminAuth, async (req, res): Promise<void> => {
  const customerId = typeof req.query.customerId === "string" ? req.query.customerId.replace(/\D/g, "") : "";
  const startDate = typeof req.query.startDate === "string" ? req.query.startDate : undefined;
  const endDate = typeof req.query.endDate === "string" ? req.query.endDate : undefined;
  if (!customerId) {
    res.status(400).json({ error: "Selecciona una cuenta de Google Ads antes de consultar llamadas." });
    return;
  }
  try {
    res.json({
      customerId,
      startDate: startDate || null,
      endDate: endDate || null,
      calls: await getGoogleAdsCalls(customerId, { startDate, endDate }),
      recordingAvailableViaApi: false,
      fullCallerNumberAvailableViaApi: false,
    });
  } catch (error) {
    res.status(502).json({ error: error instanceof Error ? error.message : "Google Ads no pudo devolver las llamadas." });
  }
});

router.get("/google-ads/leads", adminAuth, async (req, res): Promise<void> => {
  const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
  const statusMap = await getGoogleAdsLeadStatuses();
  const websiteRows = await db.select({
    id: quotesTable.id,
    createdAt: quotesTable.createdAt,
    customerName: quotesTable.customerName,
    customerEmail: quotesTable.customerEmail,
    customerPhone: quotesTable.customerPhone,
    projectType: quotesTable.projectType,
    pageSource: quotesTable.pageSource,
    utmSource: quotesTable.utmSource,
    utmCampaign: quotesTable.utmCampaign,
  }).from(quotesTable)
    .where(and(
      gte(quotesTable.createdAt, thirtyDaysAgo),
      or(
        isNotNull(quotesTable.gclid),
        isNotNull(quotesTable.gbraid),
        isNotNull(quotesTable.wbraid),
        ilike(quotesTable.utmSource, "%google%"),
        ilike(quotesTable.pageSource, "%google-ads%"),
      ),
    ))
    .orderBy(desc(quotesTable.createdAt))
    .limit(500);
  const websiteLeads = websiteRows.map((lead) => ({
    ...lead,
    source: "website_quote" as const,
    status: statusMap[`website_quote:${lead.id}`] || "new",
  }));

  let nativeForms: Awaited<ReturnType<typeof getCachedGoogleAdsLeadForms>> = [];
  let nativeError: string | null = null;
  let nativeSyncedAt: string | null = null;
  try {
    const ads = await getGoogleAdsStatus();
    nativeForms = await getCachedGoogleAdsLeadForms();
    const sync = await getGoogleAdsLeadSyncMetadata();
    nativeSyncedAt = sync.lastSyncedAt;
    if (!ads.connected) nativeError = "Google Ads no está conectado.";
    else if (!ads.customerId) nativeError = "Selecciona una cuenta de Google Ads para consultar formularios nativos.";
    else nativeError = sync.error;
  } catch (error) {
    nativeError = error instanceof Error ? error.message : "No se pudieron consultar los formularios nativos.";
  }

  res.json({
    fetchedAt: new Date().toISOString(),
    nativeSyncedAt,
    nativeForms: nativeForms.map((lead) => ({
      ...lead,
      source: "google_form" as const,
      status: statusMap[`google_form:${lead.id}`] || "new",
    })),
    websiteQuotes: websiteLeads,
    nativeError,
  });
});

router.patch("/google-ads/leads/status", adminAuth, async (req, res): Promise<void> => {
  const parsed = googleAdsLeadStatusSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "El origen, identificador o estado del lead no es válido." });
    return;
  }
  try {
    await saveGoogleAdsLeadStatus(parsed.data.source, parsed.data.id, parsed.data.status);
    res.json({ ok: true, ...parsed.data });
  } catch (error) {
    req.log.error({ err: error }, "Could not update Google Ads lead status");
    res.status(500).json({ error: "No se pudo guardar el estado del lead." });
  }
});

router.post("/google-ads/mutate", fullAdminAuth, async (req, res): Promise<void> => {
  const customerId = typeof req.body?.customerId === "string" ? req.body.customerId.replace(/\D/g, "") : "";
  const action = req.body?.action;
  if (!customerId || !action || action.confirmed !== true) {
    res.status(400).json({ error: "Las acciones de Google Ads requieren cuenta y confirmación explícita." });
    return;
  }

  let operations: Array<Record<string, unknown>>;
  if (action.type === "pause_campaign" || action.type === "enable_campaign") {
    if (typeof action.resourceName !== "string" || !/^customers\/\d+\/campaigns\/\d+$/.test(action.resourceName)) {
      res.status(400).json({ error: "Recurso de campaña no válido." });
      return;
    }
    operations = [{
      update: {
        campaign: {
          resourceName: action.resourceName,
          status: action.type === "pause_campaign" ? "PAUSED" : "ENABLED",
        },
        updateMask: "status",
      },
    }];
  } else if (action.type === "set_campaign_budget") {
    const amountMicros = Number(action.amountMicros);
    if (typeof action.resourceName !== "string" || !/^customers\/\d+\/campaignBudgets\/\d+$/.test(action.resourceName) || !Number.isInteger(amountMicros) || amountMicros < 100_000 || amountMicros > 1_000_000_000_000) {
      res.status(400).json({ error: "Presupuesto o recurso no válido." });
      return;
    }
    operations = [{
      update: {
        campaignBudget: {
          resourceName: action.resourceName,
          amountMicros: String(amountMicros),
        },
        updateMask: "amount_micros",
      },
    }];
  } else {
    res.status(400).json({ error: "Tipo de acción no permitido." });
    return;
  }

  try {
    const result = await mutateGoogleAds(customerId, operations);
    res.json({ ok: true, result });
  } catch (error) {
    res.status(502).json({ error: error instanceof Error ? error.message : "Google Ads rechazó la modificación." });
  }
});

export default router;