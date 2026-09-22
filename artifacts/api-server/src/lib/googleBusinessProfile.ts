import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import { and, desc, eq } from "drizzle-orm";
import {
  db,
  googleBusinessPostsTable,
  googleBusinessReviewsTable,
  portfolioTable,
  systemSettingsTable,
  type PortfolioProject,
} from "@workspace/db";
import { publicProjectSlug } from "./seoSlug";

const GOOGLE_SCOPE = "https://www.googleapis.com/auth/business.manage";
const GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token";
const GOOGLE_USERINFO_URL = "https://openidconnect.googleapis.com/v1/userinfo";
const ACCOUNT_API_ROOT = "https://mybusinessaccountmanagement.googleapis.com/v1";
const LOCATION_API_ROOT = "https://mybusinessbusinessinformation.googleapis.com/v1";
const POSTS_API_ROOT = "https://mybusiness.googleapis.com/v4";

const SETTING_KEYS = {
  clientId: "google_business_profile_client_id",
  clientSecret: "google_business_profile_client_secret",
  refreshToken: "google_business_profile_refresh_token",
  email: "google_business_profile_email",
  accountName: "google_business_profile_account_name",
  locationName: "google_business_profile_location_name",
  connectedAt: "google_business_profile_connected_at",
  enabled: "google_business_profile_enabled",
} as const;

export type GoogleBusinessProfileConfig = {
  clientId: string | null;
  clientSecret: string | null;
  redirectUri: string;
};

export type GoogleBusinessAccount = {
  name: string;
  accountName: string | null;
  type: string | null;
  role: string | null;
};

export type GoogleBusinessLocation = {
  name: string;
  title: string;
  storeCode: string | null;
  websiteUri: string | null;
};

export type GoogleBusinessReview = {
  id: number;
  remoteName: string;
  locationName: string;
  reviewerName: string | null;
  reviewerProfilePhotoUrl: string | null;
  starRating: number;
  comment: string | null;
  reviewCreatedAt: Date | null;
  reviewUpdatedAt: Date | null;
  moderationStatus: string;
  approvedAt: Date | null;
  syncedAt: Date;
};

function getSetting(key: string): Promise<string | null> {
  return db
    .select({ value: systemSettingsTable.value })
    .from(systemSettingsTable)
    .where(eq(systemSettingsTable.key, key))
    .then(([row]) => row?.value ?? null);
}

async function setSetting(key: string, value: string | null, label: string, isSecret = false): Promise<void> {
  const [existing] = await db
    .select({ id: systemSettingsTable.id })
    .from(systemSettingsTable)
    .where(eq(systemSettingsTable.key, key));

  if (existing) {
    await db.update(systemSettingsTable)
      .set({ value, label, isSecret })
      .where(eq(systemSettingsTable.id, existing.id));
    return;
  }

  await db.insert(systemSettingsTable).values({
    key,
    value,
    label,
    category: "google_business_profile",
    isSecret,
  });
}

function encryptionKey(): Buffer {
  const secret = process.env.SESSION_SECRET;
  if (!secret) throw new Error("SESSION_SECRET is required to protect the Google Business Profile refresh token.");
  return createHash("sha256").update(`iron-transformation/google-business-profile/${secret}`).digest();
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
  if (!ivText || !tagText || !encryptedText) throw new Error("Stored Google Business Profile token is invalid.");
  const decipher = createDecipheriv("aes-256-gcm", encryptionKey(), Buffer.from(ivText, "base64url"));
  decipher.setAuthTag(Buffer.from(tagText, "base64url"));
  return Buffer.concat([
    decipher.update(Buffer.from(encryptedText, "base64url")),
    decipher.final(),
  ]).toString("utf8");
}

function normalizeOrigin(value: string): string {
  const trimmed = value.trim().replace(/\/+$/, "");
  return /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
}

function defaultPublicOrigin(): string {
  if (process.env.PUBLIC_SITE_URL?.trim()) {
    return normalizeOrigin(process.env.PUBLIC_SITE_URL);
  }
  if (process.env.NODE_ENV !== "production" && process.env.REPLIT_DEV_DOMAIN?.trim()) {
    return normalizeOrigin(process.env.REPLIT_DEV_DOMAIN);
  }
  const firstReplitDomain = process.env.REPLIT_DOMAINS?.split(",").map((value) => value.trim()).find(Boolean);
  return firstReplitDomain
    ? normalizeOrigin(firstReplitDomain)
    : "https://irontransformation.com";
}

export async function getGoogleBusinessProfileConfig(): Promise<GoogleBusinessProfileConfig> {
  const defaultRedirect = `${defaultPublicOrigin()}/api/google-business-profile/oauth/callback`;
  const [storedClientId, storedClientSecret] = await Promise.all([
    getSetting(SETTING_KEYS.clientId),
    getSetting(SETTING_KEYS.clientSecret),
  ]);
  return {
    clientId: storedClientId ? decryptSecret(storedClientId) : (process.env.GOOGLE_BUSINESS_PROFILE_CLIENT_ID || null),
    clientSecret: storedClientSecret ? decryptSecret(storedClientSecret) : (process.env.GOOGLE_BUSINESS_PROFILE_CLIENT_SECRET || null),
    redirectUri: process.env.GOOGLE_BUSINESS_PROFILE_REDIRECT_URI || defaultRedirect,
  };
}

export async function isGoogleBusinessProfileConfigured(): Promise<boolean> {
  const config = await getGoogleBusinessProfileConfig();
  return Boolean(config.clientId && config.clientSecret);
}

export async function createGoogleBusinessProfileAuthorizationUrl(state: string): Promise<string> {
  const config = await getGoogleBusinessProfileConfig();
  if (!config.clientId) throw new Error("Google Business Profile OAuth client ID is not configured.");
  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.searchParams.set("client_id", config.clientId);
  url.searchParams.set("redirect_uri", config.redirectUri);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", `openid email profile ${GOOGLE_SCOPE}`);
  url.searchParams.set("access_type", "offline");
  url.searchParams.set("prompt", "consent");
  url.searchParams.set("include_granted_scopes", "true");
  url.searchParams.set("state", state);
  return url.toString();
}

async function parseGoogleResponse(response: Response): Promise<Record<string, unknown>> {
  const body = await response.json().catch(() => ({})) as Record<string, unknown>;
  if (!response.ok) {
    const error = body.error as Record<string, unknown> | string | undefined;
    const message = typeof error === "object" && error
      ? error.message || error.status
      : body.error_description || error;
    const normalizedMessage = String(message || `Google Business Profile returned ${response.status}.`);
    if (/insufficient authentication scopes|insufficient.*scope/i.test(normalizedMessage)) {
      throw new Error("El token de Google no tiene el permiso business.manage. Reautoriza Google Business Profile desde Configuración de APIs.");
    }
    throw new Error(normalizedMessage);
  }
  return body;
}

async function exchangeAuthorizationCode(code: string): Promise<{ accessToken: string; refreshToken: string }> {
  const config = await getGoogleBusinessProfileConfig();
  if (!config.clientId || !config.clientSecret) {
    throw new Error("Google Business Profile OAuth credentials are not configured.");
  }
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
  const body = await parseGoogleResponse(response);
  if (!body.access_token || !body.refresh_token) {
    throw new Error("Google did not return a refresh token. Reconnect with offline access enabled.");
  }
  const grantedScopes = typeof body.scope === "string" ? body.scope.split(/\s+/).filter(Boolean) : [];
  if (grantedScopes.length > 0 && !grantedScopes.includes(GOOGLE_SCOPE)) {
    throw new Error("Google no concedió el permiso business.manage. Reautoriza el acceso y acepta ese permiso para consultar tus fichas.");
  }
  return { accessToken: String(body.access_token), refreshToken: String(body.refresh_token) };
}

async function refreshAccessToken(): Promise<string> {
  const config = await getGoogleBusinessProfileConfig();
  const encryptedRefreshToken = await getSetting(SETTING_KEYS.refreshToken);
  if (!config.clientId || !config.clientSecret || !encryptedRefreshToken) {
    throw new Error("Google Business Profile is not connected.");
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
  const body = await parseGoogleResponse(response);
  if (!body.access_token) throw new Error("Google did not return an access token.");
  return String(body.access_token);
}

export async function completeGoogleBusinessProfileOAuth(code: string): Promise<{ email: string | null }> {
  const { accessToken, refreshToken } = await exchangeAuthorizationCode(code);
  const userInfoResponse = await fetch(GOOGLE_USERINFO_URL, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  const userInfo = userInfoResponse.ok ? await userInfoResponse.json() as { email?: string } : {};
  await setSetting(SETTING_KEYS.refreshToken, encryptSecret(refreshToken), "Google Business Profile refresh token", true);
  await setSetting(SETTING_KEYS.email, userInfo.email ? String(userInfo.email) : null, "Google Business Profile Google account email");
  await setSetting(SETTING_KEYS.connectedAt, new Date().toISOString(), "Google Business Profile connected at");
  return { email: userInfo.email ? String(userInfo.email) : null };
}

export async function disconnectGoogleBusinessProfile(): Promise<void> {
  await Promise.all([
    setSetting(SETTING_KEYS.refreshToken, null, "Google Business Profile refresh token", true),
    setSetting(SETTING_KEYS.email, null, "Google Business Profile Google account email"),
    setSetting(SETTING_KEYS.accountName, null, "Google Business Profile account name"),
    setSetting(SETTING_KEYS.locationName, null, "Google Business Profile location name"),
    setSetting(SETTING_KEYS.connectedAt, null, "Google Business Profile connected at"),
    setSetting(SETTING_KEYS.enabled, "false", "Enable Google Business Profile auto-publishing"),
  ]);
}

export async function getGoogleBusinessProfileStatus() {
  const [email, accountName, locationName, connectedAt, refreshToken, enabled] = await Promise.all([
    getSetting(SETTING_KEYS.email),
    getSetting(SETTING_KEYS.accountName),
    getSetting(SETTING_KEYS.locationName),
    getSetting(SETTING_KEYS.connectedAt),
    getSetting(SETTING_KEYS.refreshToken),
    getSetting(SETTING_KEYS.enabled),
  ]);
  const config = await getGoogleBusinessProfileConfig();
  return {
    configured: await isGoogleBusinessProfileConfigured(),
    connected: Boolean(refreshToken),
    email,
    accountName,
    locationName,
    connectedAt,
    autoPublish: enabled === "true",
    redirectUri: config.redirectUri,
    missingConfiguration: [
      !config.clientId ? "GOOGLE_BUSINESS_PROFILE_CLIENT_ID" : null,
      !config.clientSecret ? "GOOGLE_BUSINESS_PROFILE_CLIENT_SECRET" : null,
    ].filter((value): value is string => Boolean(value)),
  };
}

export async function saveGoogleBusinessProfileCredentials(input: {
  clientId?: string | null;
  clientSecret?: string | null;
}) {
  const credentials = [
    { key: SETTING_KEYS.clientId, value: input.clientId, label: "Google Business Profile OAuth client ID" },
    { key: SETTING_KEYS.clientSecret, value: input.clientSecret, label: "Google Business Profile OAuth client secret" },
  ];
  for (const credential of credentials) {
    const value = credential.value?.trim();
    if (!value) continue;
    await setSetting(credential.key, encryptSecret(value), credential.label, true);
  }
}

export async function saveGoogleBusinessProfileSettings(input: {
  accountName?: string | null;
  locationName?: string | null;
  autoPublish?: boolean;
}) {
  if (input.accountName !== undefined) {
    await setSetting(SETTING_KEYS.accountName, input.accountName?.trim() || null, "Google Business Profile account name");
  }
  if (input.locationName !== undefined) {
    await setSetting(SETTING_KEYS.locationName, input.locationName?.trim() || null, "Google Business Profile location name");
  }
  if (input.autoPublish !== undefined) {
    const status = await getGoogleBusinessProfileStatus();
    if (input.autoPublish && (!status.connected || !input.accountName?.trim() && !status.accountName || !input.locationName?.trim() && !status.locationName)) {
      throw new Error("Conecta Google y selecciona una cuenta y ubicación antes de activar la publicación automática.");
    }
    await setSetting(SETTING_KEYS.enabled, input.autoPublish ? "true" : "false", "Enable Google Business Profile auto-publishing");
  }
  return getGoogleBusinessProfileStatus();
}

async function googleRequest(url: string, init?: RequestInit): Promise<Record<string, unknown>> {
  const accessToken = await refreshAccessToken();
  const response = await fetch(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
      ...(init?.headers || {}),
    },
  });
  return parseGoogleResponse(response);
}

export async function listGoogleBusinessAccounts(): Promise<GoogleBusinessAccount[]> {
  const body = await googleRequest(`${ACCOUNT_API_ROOT}/accounts`);
  const accounts = Array.isArray(body.accounts) ? body.accounts : [];
  return accounts.map((account) => {
    const row = account as Record<string, unknown>;
    return {
      name: String(row.name || ""),
      accountName: row.accountName ? String(row.accountName) : null,
      type: row.type ? String(row.type) : null,
      role: row.role ? String(row.role) : null,
    };
  }).filter((account) => account.name);
}

export async function listGoogleBusinessLocations(accountName: string): Promise<GoogleBusinessLocation[]> {
  if (!/^accounts\/[^/]+$/.test(accountName)) throw new Error("Google Business Profile account is not valid.");
  const url = new URL(`${LOCATION_API_ROOT}/${accountName}/locations`);
  url.searchParams.set("readMask", "name,title,storeCode,websiteUri");
  const body = await googleRequest(url.toString());
  const locations = Array.isArray(body.locations) ? body.locations : [];
  return locations.map((location) => {
    const row = location as Record<string, unknown>;
    return {
      name: String(row.name || ""),
      title: String(row.title || "Untitled location"),
      storeCode: row.storeCode ? String(row.storeCode) : null,
      websiteUri: row.websiteUri ? String(row.websiteUri) : null,
    };
  }).filter((location) => location.name);
}

function parseGoogleDate(value: unknown): Date | null {
  if (typeof value !== "string" || !value.trim()) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function googleStarRating(value: unknown): number {
  if (typeof value === "number" && Number.isInteger(value)) return Math.min(Math.max(value, 1), 5);
  const match = String(value || "").match(/(ONE|TWO|THREE|FOUR|FIVE)/i);
  return match ? ({ one: 1, two: 2, three: 3, four: 4, five: 5 }[match[1].toLowerCase()] ?? 5) : 5;
}

export async function syncGoogleBusinessProfileReviews(): Promise<{ fetched: number; created: number; updated: number }> {
  const [accountName, locationName] = await Promise.all([
    getSetting(SETTING_KEYS.accountName),
    getSetting(SETTING_KEYS.locationName),
  ]);
  if (!accountName || !locationName) {
    throw new Error("Selecciona una cuenta y una ubicación de Google Business Profile antes de sincronizar reseñas.");
  }
  const locationResourceName = locationName.startsWith("accounts/")
    ? locationName
    : `${accountName}/${locationName}`;
  const url = new URL(`${POSTS_API_ROOT}/${locationResourceName}/reviews`);
  url.searchParams.set("pageSize", "50");
  url.searchParams.set("orderBy", "updateTime desc");
  const body = await googleRequest(url.toString());
  const reviews = Array.isArray(body.reviews) ? body.reviews : [];
  let created = 0;
  let updated = 0;

  for (const value of reviews) {
    const row = value as Record<string, unknown>;
    const remoteName = typeof row.name === "string" ? row.name : "";
    if (!remoteName) continue;
    const reviewer = row.reviewer && typeof row.reviewer === "object"
      ? row.reviewer as Record<string, unknown>
      : {};
    const reviewValues = {
      remoteName,
      locationName: locationResourceName,
      reviewerName: typeof reviewer.displayName === "string" ? reviewer.displayName : null,
      reviewerProfilePhotoUrl: typeof reviewer.profilePhotoUrl === "string" ? reviewer.profilePhotoUrl : null,
      starRating: googleStarRating(row.starRating),
      comment: typeof row.comment === "string" ? row.comment.trim() || null : null,
      reviewCreatedAt: parseGoogleDate(row.createTime),
      reviewUpdatedAt: parseGoogleDate(row.updateTime),
      syncedAt: new Date(),
    };
    const [existing] = await db
      .select({ id: googleBusinessReviewsTable.id })
      .from(googleBusinessReviewsTable)
      .where(eq(googleBusinessReviewsTable.remoteName, remoteName))
      .limit(1);
    if (existing) {
      await db.update(googleBusinessReviewsTable).set(reviewValues).where(eq(googleBusinessReviewsTable.id, existing.id));
      updated += 1;
    } else {
      await db.insert(googleBusinessReviewsTable).values(reviewValues);
      created += 1;
    }
  }
  return { fetched: reviews.length, created, updated };
}

export async function listGoogleBusinessReviews(moderationStatus?: string): Promise<GoogleBusinessReview[]> {
  const rows = await db
    .select()
    .from(googleBusinessReviewsTable)
    .orderBy(desc(googleBusinessReviewsTable.reviewUpdatedAt), desc(googleBusinessReviewsTable.createdAt));
  return (moderationStatus ? rows.filter((row) => row.moderationStatus === moderationStatus) : rows) as GoogleBusinessReview[];
}

export async function moderateGoogleBusinessReview(id: number, moderationStatus: "pending" | "approved" | "hidden") {
  const [review] = await db.update(googleBusinessReviewsTable)
    .set({
      moderationStatus,
      approvedAt: moderationStatus === "approved" ? new Date() : null,
    })
    .where(eq(googleBusinessReviewsTable.id, id))
    .returning();
  return review ?? null;
}

function publicSiteUrl(): string {
  return (process.env.PUBLIC_SITE_URL || "https://irontransformation.com").replace(/\/+$/, "");
}

function publicImageUrl(value: string | null): string | null {
  if (!value?.trim()) return null;
  if (/^https?:\/\//i.test(value)) return value.trim();
  return `${publicSiteUrl()}${value.startsWith("/") ? value : `/${value}`}`;
}

function buildPost(project: PortfolioProject) {
  const title = (project.mapTitle || project.title).trim();
  const description = (project.mapDescription || project.description || "").trim();
  const summary = [title, description].filter(Boolean).join("\n\n").slice(0, 1500);
  const body: Record<string, unknown> = {
    languageCode: "en-US",
    topicType: "STANDARD",
    summary: summary || "A completed custom ironwork project by Iron Transformation.",
    callToAction: {
      actionType: "LEARN_MORE",
      url: `${publicSiteUrl()}/portfolio/${publicProjectSlug(project)}`,
    },
  };
  const imageUrl = publicImageUrl(project.mapImageUrl || project.galleryImages[0] || null);
  if (imageUrl) body.media = [{ mediaFormat: "PHOTO", sourceUrl: imageUrl }];
  return body;
}

export async function publishPortfolioProjectToGoogleBusinessProfile(project: PortfolioProject, options: { force?: boolean } = {}): Promise<boolean> {
  if (!project.mapPublished || project.installationStatus !== "completed") return false;
  const [enabled, accountName, locationName] = await Promise.all([
    getSetting(SETTING_KEYS.enabled),
    getSetting(SETTING_KEYS.accountName),
    getSetting(SETTING_KEYS.locationName),
  ]);
  if ((!options.force && enabled !== "true") || !accountName || !locationName) return false;
  const locationResourceName = locationName.startsWith("accounts/")
    ? locationName
    : `${accountName}/${locationName}`;

  const [existing] = await db.select()
    .from(googleBusinessPostsTable)
    .where(and(
      eq(googleBusinessPostsTable.projectId, project.id),
      eq(googleBusinessPostsTable.locationName, locationResourceName),
    ));
  if (existing?.status === "published" && existing.remotePostName) return true;

  const [post] = existing
    ? await db.update(googleBusinessPostsTable)
      .set({ status: "pending", error: null, attemptedAt: new Date(), updatedAt: new Date() })
      .where(eq(googleBusinessPostsTable.id, existing.id))
      .returning()
    : await db.insert(googleBusinessPostsTable)
      .values({ projectId: project.id, locationName: locationResourceName, status: "pending", attemptedAt: new Date() })
      .returning();

  try {
    const body = await googleRequest(`${POSTS_API_ROOT}/${locationResourceName}/localPosts`, {
      method: "POST",
      body: JSON.stringify(buildPost(project)),
    });
    await db.update(googleBusinessPostsTable)
      .set({
        status: "published",
        remotePostName: typeof body.name === "string" ? body.name : null,
        error: null,
        publishedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(googleBusinessPostsTable.id, post.id));
    return true;
  } catch (error) {
    await db.update(googleBusinessPostsTable)
      .set({
        status: "failed",
        error: error instanceof Error ? error.message.slice(0, 1000) : "Google rejected the post.",
        updatedAt: new Date(),
      })
      .where(eq(googleBusinessPostsTable.id, post.id));
    throw error;
  }
}

export async function listGoogleBusinessPosts(limit = 50) {
  const rows = await db.select({
    id: googleBusinessPostsTable.id,
    projectId: googleBusinessPostsTable.projectId,
    locationName: googleBusinessPostsTable.locationName,
    remotePostName: googleBusinessPostsTable.remotePostName,
    status: googleBusinessPostsTable.status,
    error: googleBusinessPostsTable.error,
    attemptedAt: googleBusinessPostsTable.attemptedAt,
    publishedAt: googleBusinessPostsTable.publishedAt,
    projectTitle: portfolioTable.title,
  })
    .from(googleBusinessPostsTable)
    .leftJoin(portfolioTable, eq(portfolioTable.id, googleBusinessPostsTable.projectId))
    .orderBy(desc(googleBusinessPostsTable.updatedAt))
    .limit(Math.min(Math.max(limit, 1), 100));
  return rows;
}

export async function syncPendingGoogleBusinessPosts(): Promise<{ attempted: number; published: number; failed: number }> {
  const pending = await db.select({ projectId: googleBusinessPostsTable.projectId })
    .from(googleBusinessPostsTable)
    .where(eq(googleBusinessPostsTable.status, "pending"));
  let published = 0;
  let failed = 0;
  for (const row of pending) {
    const [project] = await db.select().from(portfolioTable).where(eq(portfolioTable.id, row.projectId));
    if (!project) continue;
    try {
      if (await publishPortfolioProjectToGoogleBusinessProfile(project, { force: true })) published += 1;
    } catch {
      failed += 1;
    }
  }
  return { attempted: pending.length, published, failed };
}

export async function syncPublishedMapProjects(): Promise<{ attempted: number; published: number; failed: number }> {
  const projects = await db.select()
    .from(portfolioTable)
    .where(and(
      eq(portfolioTable.mapPublished, true),
      eq(portfolioTable.installationStatus, "completed"),
    ));
  let published = 0;
  let failed = 0;
  for (const project of projects) {
    try {
      if (await publishPortfolioProjectToGoogleBusinessProfile(project)) published += 1;
    } catch {
      failed += 1;
    }
  }
  return { attempted: projects.length, published, failed };
}