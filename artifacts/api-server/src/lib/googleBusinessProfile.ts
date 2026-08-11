import { OAuth2Client } from "google-auth-library";
import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import { eq } from "drizzle-orm";
import {
  db,
  googleBusinessProfilePostsTable,
  portfolioTable,
  systemSettingsTable,
  type PortfolioProject,
} from "@workspace/db";

const GOOGLE_SCOPE = "https://www.googleapis.com/auth/business.manage";
const OAUTH_STATE_COOKIE = "google_business_profile_oauth_state";
const REFRESH_TOKEN_KEY = "google_business_profile_refresh_token";
const ACCOUNT_NAME_KEY = "google_business_profile_account_name";
const LOCATION_NAME_KEY = "google_business_profile_location_name";
const AUTO_PUBLISH_KEY = "google_business_profile_auto_publish";
const ENCRYPTED_VALUE_PREFIX = "v1";

type GoogleAccount = {
  name?: string;
  accountName?: string;
  type?: string;
};

type GoogleLocation = {
  name?: string;
  title?: string;
  storefrontAddress?: { addressLines?: string[]; locality?: string; administrativeArea?: string };
  serviceArea?: unknown;
};

function getSettingValue(key: string) {
  return db.select({ value: systemSettingsTable.value })
    .from(systemSettingsTable)
    .where(eq(systemSettingsTable.key, key))
    .limit(1)
    .then(([row]) => row?.value ?? null);
}

function encryptionKey() {
  const secret = process.env.SESSION_SECRET;
  if (!secret) throw new Error("SESSION_SECRET must be configured before storing Google Business Profile credentials.");
  return createHash("sha256").update(secret).digest();
}

function encryptSecret(value: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", encryptionKey(), iv);
  const ciphertext = Buffer.concat([cipher.update(value, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${ENCRYPTED_VALUE_PREFIX}:${iv.toString("base64url")}:${tag.toString("base64url")}:${ciphertext.toString("base64url")}`;
}

function decryptSecret(value: string) {
  if (!value.startsWith(`${ENCRYPTED_VALUE_PREFIX}:`)) {
    // Compatibility for a token saved by an earlier build. It is re-encrypted
    // the next time OAuth is completed; no new plaintext values are written.
    return value;
  }
  const [, ivPart, tagPart, ciphertextPart] = value.split(":");
  if (!ivPart || !tagPart || !ciphertextPart) throw new Error("Stored Google Business Profile credential is invalid.");
  const decipher = createDecipheriv("aes-256-gcm", encryptionKey(), Buffer.from(ivPart, "base64url"));
  decipher.setAuthTag(Buffer.from(tagPart, "base64url"));
  return Buffer.concat([
    decipher.update(Buffer.from(ciphertextPart, "base64url")),
    decipher.final(),
  ]).toString("utf8");
}

async function getSecretSettingValue(key: string) {
  const value = await getSettingValue(key);
  return value ? decryptSecret(value) : null;
}

async function saveSetting(key: string, value: string | null, label: string, isSecret: boolean) {
  await db.insert(systemSettingsTable).values({
    key,
    value,
    label,
    category: "google_business_profile",
    isSecret,
  }).onConflictDoUpdate({
    target: systemSettingsTable.key,
    set: { value, updatedAt: new Date() },
  });
}

export function getGoogleBusinessProfileConfig() {
  const clientId = process.env.GOOGLE_BUSINESS_PROFILE_CLIENT_ID ?? process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_BUSINESS_PROFILE_CLIENT_SECRET ?? process.env.GOOGLE_CLIENT_SECRET;
  return {
    clientId,
    clientSecret,
    configured: Boolean(clientId && clientSecret),
  };
}

export function getGoogleBusinessProfileRedirectUri(req: { protocol: string; get(name: string): string | undefined }) {
  return process.env.GOOGLE_BUSINESS_PROFILE_REDIRECT_URI
    ?? `${req.protocol}://${req.get("host")}/api/google-business-profile/oauth/callback`;
}

export function getGoogleBusinessProfileOAuthClient(redirectUri: string) {
  const config = getGoogleBusinessProfileConfig();
  if (!config.configured) {
    throw new Error("Google Business Profile OAuth is not configured.");
  }
  return new OAuth2Client(config.clientId, config.clientSecret, redirectUri);
}

export function getGoogleBusinessProfileScope() {
  return GOOGLE_SCOPE;
}

export function getGoogleBusinessProfileStateCookieName() {
  return OAUTH_STATE_COOKIE;
}

export async function getGoogleBusinessProfileStatus() {
  const [refreshToken, accountName, locationName, autoPublish] = await Promise.all([
    getSettingValue(REFRESH_TOKEN_KEY),
    getSettingValue(ACCOUNT_NAME_KEY),
    getSettingValue(LOCATION_NAME_KEY),
    getSettingValue(AUTO_PUBLISH_KEY),
  ]);
  const config = getGoogleBusinessProfileConfig();
  return {
    configured: config.configured,
    connected: Boolean(refreshToken),
    selected: Boolean(accountName && locationName),
    accountName,
    locationName,
    autoPublish: autoPublish === "true",
    message: !config.configured
      ? "Añade las credenciales OAuth de Google en Secrets antes de conectar la ficha."
      : !refreshToken
        ? "Autoriza la cuenta de Google que administra la ficha verificada de Iron Transformation."
        : !accountName || !locationName
          ? "Google está autorizado. Selecciona la ficha de Iron Transformation para continuar."
          : autoPublish === "true"
            ? "Los montajes marcados como terminados se publicarán como actualizaciones en la ficha seleccionada."
            : "La ficha está conectada. La publicación automática está apagada.",
  };
}

export async function storeGoogleBusinessProfileTokens(refreshToken: string, accessToken?: string, expiryDate?: number) {
  await saveSetting(REFRESH_TOKEN_KEY, encryptSecret(refreshToken), "Google Business Profile refresh token", true);
}

export async function getGoogleBusinessProfileAccessToken() {
  const refreshToken = await getSecretSettingValue(REFRESH_TOKEN_KEY);
  if (!refreshToken) throw new Error("Google Business Profile is not connected.");
  const config = getGoogleBusinessProfileConfig();
  if (!config.configured) throw new Error("Google Business Profile OAuth is not configured.");
  const client = new OAuth2Client(config.clientId, config.clientSecret);
  client.setCredentials({ refresh_token: refreshToken });
  const { token } = await client.getAccessToken();
  if (!token) throw new Error("Google Business Profile access token could not be refreshed.");
  return token;
}

async function googleJson<T>(url: string, init?: RequestInit): Promise<T> {
  const token = await getGoogleBusinessProfileAccessToken();
  const response = await fetch(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
  });
  const body: unknown = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message = typeof body === "object" && body !== null && "error" in body &&
      typeof body.error === "object" && body.error !== null && "message" in body.error &&
      typeof body.error.message === "string"
      ? body.error.message
      : `Google Business Profile returned ${response.status}.`;
    throw new Error(message);
  }
  return body as T;
}

export async function listGoogleBusinessProfileLocations() {
  const accountsResponse = await googleJson<{ accounts?: GoogleAccount[] }>(
    "https://mybusinessaccountmanagement.googleapis.com/v1/accounts",
  );
  const accounts = accountsResponse.accounts ?? [];
  const locations: Array<{ accountName: string; locationName: string; title: string; address: string }> = [];
  for (const account of accounts) {
    if (!account.name) continue;
    const response = await googleJson<{ locations?: GoogleLocation[] }>(
      `https://mybusinessbusinessinformation.googleapis.com/v1/${account.name}/locations?readMask=name,title,storefrontAddress,serviceArea`,
    );
    for (const location of response.locations ?? []) {
      if (!location.name) continue;
      const address = [
        ...(location.storefrontAddress?.addressLines ?? []),
        location.storefrontAddress?.locality,
        location.storefrontAddress?.administrativeArea,
      ].filter(Boolean).join(", ");
      locations.push({
        accountName: account.name,
        locationName: location.name,
        title: location.title ?? location.name,
        address,
      });
    }
  }
  return locations;
}

function projectPostText(project: PortfolioProject) {
  const service = project.type || "custom ironwork";
  const city = project.city || "Florida";
  const description = project.mapDescription || project.description || `A completed ${service.toLowerCase()} installation by Iron Transformation.`;
  return `${project.mapTitle || project.title} — ${service} in ${city}. ${description}`.slice(0, 1500);
}

function projectPublicUrl(project: PortfolioProject) {
  const base = (process.env.PUBLIC_SITE_URL || process.env.SITE_URL || "https://iron-transformation.replit.app").replace(/\/$/, "");
  const slug = project.slug || `${project.id}`;
  return `${base}/portfolio/${slug}`;
}

export async function publishPortfolioProjectToGoogle(project: PortfolioProject) {
  const [accountName, locationName] = await Promise.all([
    getSettingValue(ACCOUNT_NAME_KEY),
    getSettingValue(LOCATION_NAME_KEY),
  ]);
  if (!accountName || !locationName) throw new Error("Select the verified Iron Transformation Google Business Profile first.");

  const [existing] = await db.select().from(googleBusinessProfilePostsTable)
    .where(eq(googleBusinessProfilePostsTable.portfolioProjectId, project.id))
    .limit(1);
  if (existing?.status === "published") return existing;

  const mediaUrl = project.mapImageUrl || project.afterImages?.find(Boolean);
  const payload: Record<string, unknown> = {
    languageCode: "en-US",
    summary: projectPostText(project),
    topicType: "STANDARD",
    callToAction: {
      actionType: "LEARN_MORE",
      url: projectPublicUrl(project),
    },
  };
  if (mediaUrl && /^https?:\/\//i.test(mediaUrl)) {
    payload.media = [{ mediaFormat: "PHOTO", sourceUrl: mediaUrl }];
  }

  try {
    const result = await googleJson<{ name?: string }>(
      `https://mybusiness.googleapis.com/v4/${locationName}/localPosts`,
      { method: "POST", body: JSON.stringify(payload) },
    );
    const values = {
      portfolioProjectId: project.id,
      googlePostName: result.name ?? null,
      status: "published",
      errorMessage: null,
      publishedAt: new Date(),
      updatedAt: new Date(),
    };
    const [saved] = existing
      ? await db.update(googleBusinessProfilePostsTable).set(values).where(eq(googleBusinessProfilePostsTable.id, existing.id)).returning()
      : await db.insert(googleBusinessProfilePostsTable).values(values).returning();
    return saved;
  } catch (error) {
    const message = error instanceof Error ? error.message : "Google Business Profile publication failed.";
    const values = {
      portfolioProjectId: project.id,
      status: "failed",
      errorMessage: message.slice(0, 1000),
      updatedAt: new Date(),
    };
    if (existing) {
      const [saved] = await db.update(googleBusinessProfilePostsTable).set(values).where(eq(googleBusinessProfilePostsTable.id, existing.id)).returning();
      throw Object.assign(new Error(message), { publication: saved });
    }
    const [saved] = await db.insert(googleBusinessProfilePostsTable).values(values).returning();
    throw Object.assign(new Error(message), { publication: saved });
  }
}

export async function shouldAutoPublishGoogleBusinessProfile() {
  return (await getSettingValue(AUTO_PUBLISH_KEY)) === "true";
}

export async function saveGoogleBusinessProfileSelection(accountName: string, locationName: string, autoPublish: boolean) {
  await Promise.all([
    saveSetting(ACCOUNT_NAME_KEY, accountName, "Google Business Profile account", false),
    saveSetting(LOCATION_NAME_KEY, locationName, "Google Business Profile location", false),
    saveSetting(AUTO_PUBLISH_KEY, autoPublish ? "true" : "false", "Auto-publish completed projects to Google Business Profile", false),
  ]);
}

export async function getGoogleBusinessProfilePublication(projectId: number) {
  const [publication] = await db.select().from(googleBusinessProfilePostsTable)
    .where(eq(googleBusinessProfilePostsTable.portfolioProjectId, projectId))
    .limit(1);
  return publication ?? null;
}