import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import { db, googleAdsNativeLeadsTable, systemSettingsTable } from "@workspace/db";
import { desc, eq, gte, lt } from "drizzle-orm";
import { logger } from "./logger";

export const GOOGLE_ADS_API_VERSION = process.env.GOOGLE_ADS_API_VERSION || "v22";
const GOOGLE_ADS_SCOPE = "https://www.googleapis.com/auth/adwords";
const GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token";
const GOOGLE_USERINFO_URL = "https://openidconnect.googleapis.com/v1/userinfo";
const GOOGLE_ADS_API_ROOT = `https://googleads.googleapis.com/${GOOGLE_ADS_API_VERSION}`;

const SETTING_KEYS = {
  clientId: "google_ads_client_id",
  clientSecret: "google_ads_client_secret",
  developerToken: "google_ads_developer_token",
  refreshToken: "google_ads_refresh_token",
  email: "google_ads_email",
  customerId: "google_ads_customer_id",
  loginCustomerId: "google_ads_login_customer_id",
  phoneConversionActionId: "google_ads_phone_conversion_action_id",
  offlineConversionActionId: "google_ads_offline_conversion_action_id",
  connectedAt: "google_ads_connected_at",
  leadStatuses: "google_ads_lead_statuses",
  leadLastSync: "google_ads_leads_last_sync",
  leadSyncError: "google_ads_leads_sync_error",
} as const;

export type GoogleAdsConfig = {
  clientId: string | null;
  clientSecret: string | null;
  developerToken: string | null;
  redirectUri: string;
};

export type GoogleAdsAccount = {
  customerId: string;
  resourceName: string;
  descriptiveName: string;
  currencyCode: string | null;
  timeZone: string | null;
  manager: boolean;
};

export type GoogleAdsCampaign = {
  campaignId: string;
  resourceName: string;
  name: string;
  status: string;
  channelType: string;
  channelSubType: string | null;
  budgetResourceName: string | null;
  budgetMicros: number | null;
  impressions: number;
  clicks: number;
  ctr: number;
  averageCpcMicros: number | null;
  costMicros: number;
  conversions: number;
  costPerConversionMicros: number | null;
  searchImpressionShare: number | null;
};

export type GoogleAdsCall = {
  resourceName: string;
  date: string | null;
  startAt: string | null;
  endAt: string | null;
  durationSeconds: number;
  status: string;
  type: string;
  trackingDisplayLocation: string;
  callerCountryCode: string | null;
  callerAreaCode: string | null;
  campaignId: string | null;
  campaignName: string | null;
  adGroupId: string | null;
  adGroupName: string | null;
  adId: string | null;
  adName: string | null;
  conversions: number;
  allConversions: number;
};

function settingKey(key: string) {
  return db.select({ value: systemSettingsTable.value })
    .from(systemSettingsTable)
    .where(eq(systemSettingsTable.key, key));
}

async function getSetting(key: string): Promise<string | null> {
  const [row] = await settingKey(key);
  return row?.value ?? null;
}

async function setSetting(key: string, value: string | null, label: string, isSecret = false): Promise<void> {
  const [existing] = await db.select({ id: systemSettingsTable.id })
    .from(systemSettingsTable)
    .where(eq(systemSettingsTable.key, key));

  if (existing) {
    await db.update(systemSettingsTable)
      .set({ value, label, isSecret })
      .where(eq(systemSettingsTable.id, existing.id));
  } else {
    await db.insert(systemSettingsTable).values({
      key,
      value,
      label,
      category: "google_ads",
      isSecret,
    });
  }
}

function encryptionKey(): Buffer {
  const secret = process.env.SESSION_SECRET;
  if (!secret) throw new Error("SESSION_SECRET is required to protect the Google Ads refresh token.");
  return createHash("sha256").update(`iron-transformation/google-ads/${secret}`).digest();
}

function encryptSecret(value: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", encryptionKey(), iv);
  const encrypted = Buffer.concat([cipher.update(value, "utf8"), cipher.final()]);
  return `v1:${iv.toString("base64url")}:${cipher.getAuthTag().toString("base64url")}:${encrypted.toString("base64url")}`;
}

function decryptSecret(value: string): string {
  if (!value.startsWith("v1:")) return value;
  const [, ivText, tagText, encryptedText] = value.split(":");
  if (!ivText || !tagText || !encryptedText) throw new Error("Stored Google Ads token is invalid.");
  const decipher = createDecipheriv("aes-256-gcm", encryptionKey(), Buffer.from(ivText, "base64url"));
  decipher.setAuthTag(Buffer.from(tagText, "base64url"));
  return Buffer.concat([
    decipher.update(Buffer.from(encryptedText, "base64url")),
    decipher.final(),
  ]).toString("utf8");
}

export async function getGoogleAdsConfig(): Promise<GoogleAdsConfig> {
  const defaultRedirect = `${(process.env.PUBLIC_SITE_URL || "https://irontransformation.com").replace(/\/+$/, "")}/api/google-ads/oauth/callback`;
  const [storedClientId, storedClientSecret, storedDeveloperToken] = await Promise.all([
    getSetting(SETTING_KEYS.clientId),
    getSetting(SETTING_KEYS.clientSecret),
    getSetting(SETTING_KEYS.developerToken),
  ]);
  return {
    clientId: storedClientId ? decryptSecret(storedClientId) : (process.env.GOOGLE_ADS_CLIENT_ID || null),
    clientSecret: storedClientSecret ? decryptSecret(storedClientSecret) : (process.env.GOOGLE_ADS_CLIENT_SECRET || null),
    developerToken: storedDeveloperToken ? decryptSecret(storedDeveloperToken) : (process.env.GOOGLE_ADS_DEVELOPER_TOKEN || null),
    redirectUri: process.env.GOOGLE_ADS_REDIRECT_URI || defaultRedirect,
  };
}

export async function isGoogleAdsConfigured(): Promise<boolean> {
  const config = await getGoogleAdsConfig();
  return Boolean(config.clientId && config.clientSecret && config.developerToken);
}

export async function createGoogleAdsAuthorizationUrl(state: string): Promise<string> {
  const config = await getGoogleAdsConfig();
  if (!config.clientId) throw new Error("Google Ads OAuth client ID is not configured.");
  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.searchParams.set("client_id", config.clientId);
  url.searchParams.set("redirect_uri", config.redirectUri);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", `openid email profile ${GOOGLE_ADS_SCOPE}`);
  url.searchParams.set("access_type", "offline");
  url.searchParams.set("prompt", "consent");
  url.searchParams.set("login_hint", "rolymiranda3@gmail.com");
  url.searchParams.set("state", state);
  return url.toString();
}

async function parseResponse(response: Response): Promise<Record<string, any>> {
  const body = await response.json().catch(() => ({})) as Record<string, any>;
  if (!response.ok) {
    const message = body?.error?.message || body?.error_description || body?.error || `Google Ads returned ${response.status}.`;
    throw new Error(String(message));
  }
  return body as Record<string, any>;
}

async function exchangeAuthorizationCode(code: string): Promise<{ accessToken: string; refreshToken: string }> {
  const config = await getGoogleAdsConfig();
  if (!config.clientId || !config.clientSecret) throw new Error("Google Ads OAuth credentials are not configured.");
  const response = await fetch(GOOGLE_TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: config.clientId,
      client_secret: config.clientSecret,
      redirect_uri: config.redirectUri,
      grant_type: "authorization_code",
    }),
  });
  const body = await parseResponse(response);
  if (!body.access_token || !body.refresh_token) {
    throw new Error("Google did not return a refresh token. Reconnect with offline access enabled.");
  }
  return { accessToken: String(body.access_token), refreshToken: String(body.refresh_token) };
}

async function refreshAccessToken(): Promise<string> {
  const config = await getGoogleAdsConfig();
  const encryptedRefreshToken = await getSetting(SETTING_KEYS.refreshToken);
  if (!config.clientId || !config.clientSecret || !encryptedRefreshToken) {
    throw new Error("Google Ads is not connected.");
  }
  const response = await fetch(GOOGLE_TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: config.clientId,
      client_secret: config.clientSecret,
      refresh_token: decryptSecret(encryptedRefreshToken),
      grant_type: "refresh_token",
    }),
  });
  const body = await parseResponse(response);
  if (!body.access_token) throw new Error("Google did not return an access token.");
  return String(body.access_token);
}

export async function completeGoogleAdsOAuth(code: string): Promise<{ email: string | null }> {
  const { accessToken, refreshToken } = await exchangeAuthorizationCode(code);
  const userInfoResponse = await fetch(GOOGLE_USERINFO_URL, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  const userInfo = userInfoResponse.ok ? await userInfoResponse.json() as { email?: string } : {};
  await setSetting(SETTING_KEYS.refreshToken, encryptSecret(refreshToken), "Google Ads refresh token", true);
  await setSetting(SETTING_KEYS.email, userInfo.email ? String(userInfo.email) : null, "Google Ads Google account email");
  await setSetting(SETTING_KEYS.connectedAt, new Date().toISOString(), "Google Ads connected at");
  return { email: userInfo.email ? String(userInfo.email) : null };
}

export async function disconnectGoogleAds(): Promise<void> {
  await Promise.all([
    setSetting(SETTING_KEYS.refreshToken, null, "Google Ads refresh token", true),
    setSetting(SETTING_KEYS.email, null, "Google Ads Google account email"),
    setSetting(SETTING_KEYS.customerId, null, "Google Ads selected customer ID"),
    setSetting(SETTING_KEYS.loginCustomerId, null, "Google Ads login customer ID"),
    setSetting(SETTING_KEYS.connectedAt, null, "Google Ads connected at"),
  ]);
}

export async function getGoogleAdsStatus() {
  const [email, customerId, loginCustomerId, connectedAt, refreshToken, phoneConversionActionId, offlineConversionActionId] = await Promise.all([
    getSetting(SETTING_KEYS.email),
    getSetting(SETTING_KEYS.customerId),
    getSetting(SETTING_KEYS.loginCustomerId),
    getSetting(SETTING_KEYS.connectedAt),
    getSetting(SETTING_KEYS.refreshToken),
    getSetting(SETTING_KEYS.phoneConversionActionId),
    getSetting(SETTING_KEYS.offlineConversionActionId),
  ]);
  const config = await getGoogleAdsConfig();
  return {
    configured: await isGoogleAdsConfigured(),
    connected: Boolean(refreshToken),
    email,
    customerId,
    loginCustomerId,
    connectedAt,
    apiVersion: GOOGLE_ADS_API_VERSION,
    redirectUri: config.redirectUri,
    missingConfiguration: [
      !config.clientId ? "GOOGLE_ADS_CLIENT_ID" : null,
      !config.clientSecret ? "GOOGLE_ADS_CLIENT_SECRET" : null,
      !config.developerToken ? "GOOGLE_ADS_DEVELOPER_TOKEN" : null,
    ].filter(Boolean),
    phoneConversionActionId,
    offlineConversionActionId,
  };
}

export async function saveGoogleAdsSettings(input: { customerId?: string | null; loginCustomerId?: string | null }) {
  const normalize = (value?: string | null) => {
    const trimmed = value?.replace(/\D/g, "") || "";
    return trimmed || null;
  };
  await setSetting(SETTING_KEYS.customerId, normalize(input.customerId), "Google Ads selected customer ID");
  await setSetting(SETTING_KEYS.loginCustomerId, normalize(input.loginCustomerId), "Google Ads login customer ID");
}

export async function saveGoogleAdsConversionSettings(input: {
  phoneConversionActionId?: string | null;
  offlineConversionActionId?: string | null;
}) {
  await setSetting(
    SETTING_KEYS.phoneConversionActionId,
    input.phoneConversionActionId?.trim() || null,
    "Google Ads phone conversion action ID",
  );
  await setSetting(
    SETTING_KEYS.offlineConversionActionId,
    input.offlineConversionActionId?.trim() || null,
    "Google Ads offline conversion action ID",
  );
}

export async function saveGoogleAdsCredentials(input: {
  clientId?: string | null;
  clientSecret?: string | null;
  developerToken?: string | null;
}) {
  const credentials = [
    { key: SETTING_KEYS.clientId, value: input.clientId, label: "Google Ads OAuth client ID" },
    { key: SETTING_KEYS.clientSecret, value: input.clientSecret, label: "Google Ads OAuth client secret" },
    { key: SETTING_KEYS.developerToken, value: input.developerToken, label: "Google Ads developer token" },
  ];

  for (const credential of credentials) {
    const value = credential.value?.trim();
    if (!value) continue;
    await setSetting(credential.key, encryptSecret(value), credential.label, true);
  }
}

async function googleAdsRequest(path: string, body?: unknown, loginCustomerId?: string | null): Promise<any> {
  const config = await getGoogleAdsConfig();
  if (!config.developerToken) throw new Error("GOOGLE_ADS_DEVELOPER_TOKEN is not configured.");
  const accessToken = await refreshAccessToken();
  const headers: Record<string, string> = {
    Authorization: `Bearer ${accessToken}`,
    "developer-token": config.developerToken,
    "Content-Type": "application/json",
  };
  if (loginCustomerId) headers["login-customer-id"] = loginCustomerId.replace(/\D/g, "");
  const response = await fetch(`${GOOGLE_ADS_API_ROOT}${path}`, {
    method: body === undefined ? "GET" : "POST",
    headers,
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  return parseResponse(response);
}

async function searchStream(customerId: string, query: string, loginCustomerId?: string | null): Promise<any[]> {
  const result = await googleAdsRequest(
    `/customers/${customerId.replace(/\D/g, "")}/googleAds:searchStream`,
    { query },
    loginCustomerId,
  );
  if (!Array.isArray(result)) return [];
  return result.flatMap((chunk) => Array.isArray(chunk?.results) ? chunk.results : []);
}

export async function listAccessibleGoogleAdsAccounts(): Promise<GoogleAdsAccount[]> {
  const loginCustomerId = await getSetting(SETTING_KEYS.loginCustomerId);
  const result = await googleAdsRequest("/customers:listAccessibleCustomers", undefined, loginCustomerId);
  const resourceNames: string[] = Array.isArray(result?.resourceNames) ? result.resourceNames : [];
  const accounts: GoogleAdsAccount[] = [];

  for (const resourceName of resourceNames.slice(0, 50)) {
    const customerId = resourceName.split("/").pop();
    if (!customerId) continue;
    try {
      const rows = await searchStream(customerId, `
        SELECT
          customer.id,
          customer.descriptive_name,
          customer.currency_code,
          customer.time_zone,
          customer.manager
        FROM customer
        LIMIT 1
      `, loginCustomerId);
      const customer = rows[0]?.customer;
      accounts.push({
        customerId,
        resourceName,
        descriptiveName: customer?.descriptiveName || `Customer ${customerId}`,
        currencyCode: customer?.currencyCode || null,
        timeZone: customer?.timeZone || null,
        manager: Boolean(customer?.manager),
      });
    } catch {
      accounts.push({
        customerId,
        resourceName,
        descriptiveName: `Customer ${customerId}`,
        currencyCode: null,
        timeZone: null,
        manager: false,
      });
    }
  }
  return accounts;
}

function numberValue(value: unknown): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

export async function getCampaignPerformance(customerId: string): Promise<GoogleAdsCampaign[]> {
  const loginCustomerId = await getSetting(SETTING_KEYS.loginCustomerId);
  const rows = await searchStream(customerId, `
    SELECT
      campaign.id,
      campaign.resource_name,
      campaign.name,
      campaign.status,
      campaign.advertising_channel_type,
      campaign.advertising_channel_sub_type,
      campaign.campaign_budget,
      campaign_budget.amount_micros,
      metrics.impressions,
      metrics.clicks,
      metrics.ctr,
      metrics.average_cpc,
      metrics.cost_micros,
      metrics.conversions,
      metrics.cost_per_conversion,
      metrics.search_impression_share
    FROM campaign
    WHERE segments.date DURING LAST_30_DAYS
      AND campaign.status != 'REMOVED'
    ORDER BY metrics.cost_micros DESC
    LIMIT 200
  `, loginCustomerId);

  return rows.map((row) => {
    const campaign = row.campaign || {};
    const metrics = row.metrics || {};
    const budget = row.campaignBudget || {};
    return {
      campaignId: String(campaign.id || ""),
      resourceName: String(campaign.resourceName || ""),
      name: String(campaign.name || "Unnamed campaign"),
      status: String(campaign.status || "UNKNOWN"),
      channelType: String(campaign.advertisingChannelType || "UNKNOWN"),
      channelSubType: campaign.advertisingChannelSubType ? String(campaign.advertisingChannelSubType) : null,
      budgetResourceName: campaign.campaignBudget ? String(campaign.campaignBudget) : null,
      budgetMicros: budget.amountMicros == null ? null : numberValue(budget.amountMicros),
      impressions: numberValue(metrics.impressions),
      clicks: numberValue(metrics.clicks),
      ctr: numberValue(metrics.ctr),
      averageCpcMicros: metrics.averageCpc == null ? null : numberValue(metrics.averageCpc),
      costMicros: numberValue(metrics.costMicros),
      conversions: numberValue(metrics.conversions),
      costPerConversionMicros: metrics.costPerConversion == null ? null : numberValue(metrics.costPerConversion),
      searchImpressionShare: metrics.searchImpressionShare == null ? null : numberValue(metrics.searchImpressionShare),
    };
  });
}

function validAdsDate(value: string | undefined, fallback: string): string {
  return value && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : fallback;
}

function isoDateDaysAgo(days: number): string {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() - days);
  return date.toISOString().slice(0, 10);
}

export async function getGoogleAdsCalls(
  customerId: string,
  range: { startDate?: string; endDate?: string } = {},
): Promise<GoogleAdsCall[]> {
  const startDate = validAdsDate(range.startDate, isoDateDaysAgo(30));
  const endDate = validAdsDate(range.endDate, new Date().toISOString().slice(0, 10));
  if (startDate > endDate) throw new Error("El rango de fechas de llamadas no es válido.");

  const loginCustomerId = await getSetting(SETTING_KEYS.loginCustomerId);
  const rows = await searchStream(customerId, `
    SELECT
      call_view.resource_name,
      call_view.call_duration_seconds,
      call_view.call_status,
      call_view.call_tracking_display_location,
      call_view.caller_area_code,
      call_view.caller_country_code,
      call_view.end_call_date_time,
      call_view.start_call_date_time,
      call_view.type,
      campaign.id,
      campaign.name,
      ad_group.id,
      ad_group.name,
      ad_group_ad.ad.id,
      ad_group_ad.ad.name,
      segments.date,
      metrics.conversions,
      metrics.all_conversions
    FROM call_view
    WHERE segments.date BETWEEN '${startDate}' AND '${endDate}'
    ORDER BY call_view.start_call_date_time DESC
    LIMIT 500
  `, loginCustomerId);

  return rows.map((row) => {
    const call = row.callView || {};
    const campaign = row.campaign || {};
    const adGroup = row.adGroup || {};
    const ad = row.adGroupAd?.ad || {};
    const metrics = row.metrics || {};
    return {
      resourceName: String(call.resourceName || ""),
      date: row.segments?.date ? String(row.segments.date) : null,
      startAt: call.startCallDateTime ? String(call.startCallDateTime) : null,
      endAt: call.endCallDateTime ? String(call.endCallDateTime) : null,
      durationSeconds: numberValue(call.callDurationSeconds),
      status: String(call.callStatus || "UNKNOWN"),
      type: String(call.type || "UNKNOWN"),
      trackingDisplayLocation: String(call.callTrackingDisplayLocation || "UNKNOWN"),
      callerCountryCode: call.callerCountryCode ? String(call.callerCountryCode) : null,
      callerAreaCode: call.callerAreaCode ? String(call.callerAreaCode) : null,
      campaignId: campaign.id ? String(campaign.id) : null,
      campaignName: campaign.name ? String(campaign.name) : null,
      adGroupId: adGroup.id ? String(adGroup.id) : null,
      adGroupName: adGroup.name ? String(adGroup.name) : null,
      adId: ad.id ? String(ad.id) : null,
      adName: ad.name ? String(ad.name) : null,
      conversions: numberValue(metrics.conversions),
      allConversions: numberValue(metrics.allConversions),
    };
  }).filter((call) => call.resourceName);
}

export type GoogleAdsLeadFormSubmission = {
  id: string;
  resourceName: string;
  submittedAt: string | null;
  campaignId: string | null;
  campaignName: string | null;
  campaignStatus: string | null;
  name: string | null;
  email: string | null;
  phone: string | null;
};

export async function getGoogleAdsLeadFormSubmissions(customerId: string): Promise<GoogleAdsLeadFormSubmission[]> {
  const loginCustomerId = await getSetting(SETTING_KEYS.loginCustomerId);
  const startDate = isoDateDaysAgo(30);
  const rows = await searchStream(customerId, `
    SELECT
      lead_form_submission_data.id,
      lead_form_submission_data.resource_name,
      lead_form_submission_data.submission_date_time,
      lead_form_submission_data.lead_form_submission_fields,
      campaign.id,
      campaign.name,
      campaign.status
    FROM lead_form_submission_data
    WHERE lead_form_submission_data.submission_date_time >= '${startDate} 00:00:00'
    ORDER BY lead_form_submission_data.submission_date_time DESC
    LIMIT 500
  `, loginCustomerId);

  return rows.map((row) => {
    const submission = row.leadFormSubmissionData || {};
    const fields = Array.isArray(submission.leadFormSubmissionFields) ? submission.leadFormSubmissionFields : [];
    const fieldValue = (types: string[]) => {
      const value = fields.find((field: any) => types.includes(String(field.fieldType || "").toUpperCase()))?.fieldValue;
      return value ? String(value).slice(0, 500) : null;
    };
    const fullName = fieldValue(["FULL_NAME"]) ||
      [fieldValue(["FIRST_NAME"]), fieldValue(["LAST_NAME"])].filter(Boolean).join(" ") ||
      null;
    return {
      id: String(submission.id || submission.resourceName || ""),
      resourceName: String(submission.resourceName || ""),
      submittedAt: submission.submissionDateTime ? String(submission.submissionDateTime) : null,
      campaignId: row.campaign?.id ? String(row.campaign.id) : null,
      campaignName: row.campaign?.name ? String(row.campaign.name) : null,
      campaignStatus: row.campaign?.status ? String(row.campaign.status) : null,
      name: fullName,
      email: fieldValue(["EMAIL"]),
      phone: fieldValue(["PHONE_NUMBER"]),
    };
  }).filter((submission) => submission.id);
}

export async function getCachedGoogleAdsLeadForms(): Promise<GoogleAdsLeadFormSubmission[]> {
  const rows = await db.select().from(googleAdsNativeLeadsTable)
    .where(gte(googleAdsNativeLeadsTable.submittedAt, new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)))
    .orderBy(desc(googleAdsNativeLeadsTable.submittedAt))
    .limit(500);
  return rows.map((row) => {
    const contact = JSON.parse(decryptSecret(row.contactDataEncrypted)) as {
      name: string | null;
      email: string | null;
      phone: string | null;
    };
    return {
      id: row.id,
      resourceName: row.resourceName,
      submittedAt: row.submittedAt.toISOString(),
      campaignId: row.campaignId,
      campaignName: row.campaignName,
      campaignStatus: row.campaignStatus,
      ...contact,
    };
  });
}

export async function getGoogleAdsLeadSyncMetadata(): Promise<{ lastSyncedAt: string | null; error: string | null }> {
  const [lastSyncedAt, error] = await Promise.all([
    getSetting(SETTING_KEYS.leadLastSync),
    getSetting(SETTING_KEYS.leadSyncError),
  ]);
  return { lastSyncedAt, error };
}

export async function synchronizeGoogleAdsLeadForms(): Promise<number | null> {
  const ads = await getGoogleAdsStatus();
  if (!ads.connected || !ads.customerId) return null;

  const submissions = await getGoogleAdsLeadFormSubmissions(ads.customerId);
  const syncedAt = new Date();
  for (const lead of submissions) {
    if (!lead.resourceName || !lead.submittedAt) continue;
    const parsedDate = new Date(lead.submittedAt.replace(" ", "T"));
    if (Number.isNaN(parsedDate.getTime())) continue;
    const contactDataEncrypted = encryptSecret(JSON.stringify({
      name: lead.name,
      email: lead.email,
      phone: lead.phone,
    }));
    await db.insert(googleAdsNativeLeadsTable).values({
      id: lead.id,
      resourceName: lead.resourceName,
      submittedAt: parsedDate,
      campaignId: lead.campaignId,
      campaignName: lead.campaignName,
      campaignStatus: lead.campaignStatus,
      contactDataEncrypted,
      lastSyncedAt: syncedAt,
    }).onConflictDoUpdate({
      target: googleAdsNativeLeadsTable.id,
      set: {
        resourceName: lead.resourceName,
        submittedAt: parsedDate,
        campaignId: lead.campaignId,
        campaignName: lead.campaignName,
        campaignStatus: lead.campaignStatus,
        contactDataEncrypted,
        lastSyncedAt: syncedAt,
      },
    });
  }

  const retentionLimit = new Date(syncedAt.getTime() - 30 * 24 * 60 * 60 * 1000);
  await db.delete(googleAdsNativeLeadsTable)
    .where(lt(googleAdsNativeLeadsTable.submittedAt, retentionLimit));
  await setSetting(SETTING_KEYS.leadLastSync, syncedAt.toISOString(), "Google Ads leads last sync");
  await setSetting(SETTING_KEYS.leadSyncError, null, "Google Ads leads sync error");
  return submissions.length;
}

let googleAdsLeadPollerStarted = false;
let googleAdsLeadSyncInProgress = false;
export function startGoogleAdsLeadSyncPoller(): void {
  if (googleAdsLeadPollerStarted) return;
  googleAdsLeadPollerStarted = true;

  const syncIfDue = async () => {
    if (googleAdsLeadSyncInProgress) return;
    googleAdsLeadSyncInProgress = true;
    try {
      const lastSync = await getSetting(SETTING_KEYS.leadLastSync);
      const lastSyncTime = lastSync ? new Date(lastSync).getTime() : 0;
      if (Number.isFinite(lastSyncTime) && Date.now() - lastSyncTime < 24 * 60 * 60 * 1000) return;
      const syncedCount = await synchronizeGoogleAdsLeadForms();
      if (syncedCount !== null) logger.info({ count: syncedCount }, "Google Ads lead forms synchronized");
    } catch (error) {
      const message = error instanceof Error ? error.message.slice(0, 500) : "Google Ads lead sync failed";
      await setSetting(SETTING_KEYS.leadSyncError, message, "Google Ads leads sync error").catch(() => undefined);
      logger.error({ err: error }, "Google Ads lead synchronization failed");
    } finally {
      googleAdsLeadSyncInProgress = false;
    }
  };

  void syncIfDue();
  const timer = setInterval(() => void syncIfDue(), 60 * 60 * 1000);
  timer.unref();
  logger.info({ intervalMs: 60 * 60 * 1000 }, "Google Ads lead synchronization poller started");
}

export type GoogleAdsLeadStatus = "new" | "contacted" | "quoted" | "discarded";

export async function getGoogleAdsLeadStatuses(): Promise<Record<string, GoogleAdsLeadStatus>> {
  const raw = await getSetting(SETTING_KEYS.leadStatuses);
  if (!raw) return {};
  try {
    const value = JSON.parse(raw);
    if (!value || typeof value !== "object" || Array.isArray(value)) return {};
    return Object.fromEntries(
      Object.entries(value).filter(([, status]) =>
        ["new", "contacted", "quoted", "discarded"].includes(String(status)),
      ),
    ) as Record<string, GoogleAdsLeadStatus>;
  } catch {
    return {};
  }
}

export async function saveGoogleAdsLeadStatus(source: "google_form" | "website_quote", id: string, status: GoogleAdsLeadStatus): Promise<void> {
  const statuses = await getGoogleAdsLeadStatuses();
  statuses[`${source}:${id}`] = status;
  const entries = Object.entries(statuses).slice(-2000);
  await setSetting(SETTING_KEYS.leadStatuses, JSON.stringify(Object.fromEntries(entries)), "Google Ads lead statuses");
}

export async function mutateGoogleAds(customerId: string, operations: Array<Record<string, unknown>>) {
  const loginCustomerId = await getSetting(SETTING_KEYS.loginCustomerId);
  return googleAdsRequest(`/customers/${customerId.replace(/\D/g, "")}:mutate`, { operations }, loginCustomerId);
}