import Stripe from "stripe";
import { StripeSync, runMigrations } from "stripe-replit-sync";

type StripeCredentials = {
  secretKey: string;
  publishableKey?: string;
  webhookSecret?: string;
};

async function getStripeCredentials(): Promise<StripeCredentials> {
  const hostname = process.env.REPLIT_CONNECTORS_HOSTNAME;
  const xReplitToken = process.env.REPL_IDENTITY
    ? `repl ${process.env.REPL_IDENTITY}`
    : process.env.WEB_REPL_RENEWAL
      ? `depl ${process.env.WEB_REPL_RENEWAL}`
      : null;

  if (hostname && xReplitToken) {
    const response = await fetch(
      `https://${hostname}/api/v2/connection?include_secrets=true&connector_names=stripe&refresh_policy=none`,
      {
        headers: { Accept: "application/json", X_REPLIT_TOKEN: xReplitToken },
        signal: AbortSignal.timeout(10_000),
      },
    );
    if (!response.ok) {
      throw new Error(`Failed to fetch Stripe connection: ${response.status}`);
    }
    const data = await response.json() as { items?: Array<{ settings?: Record<string, string> }> };
    const settings = data.items?.[0]?.settings;
    const secretKey = settings?.secret_key ?? settings?.secret;
    const publishableKey = settings?.publishable_key ?? settings?.publishable;
    const webhookSecret = settings?.webhook_secret;
    if (secretKey) {
      return {
        secretKey,
        publishableKey,
        webhookSecret,
      };
    }
  }

  const secretKey = process.env.STRIPE_SECRET_KEY;
  if (!secretKey) {
    throw new Error("Stripe is not connected. Connect Stripe or configure STRIPE_SECRET_KEY.");
  }
  return {
    secretKey,
    publishableKey: process.env.STRIPE_PUBLISHABLE_KEY,
    webhookSecret: process.env.STRIPE_WEBHOOK_SECRET,
  };
}

export async function getStripeCredentialsForServer(): Promise<StripeCredentials> {
  return getStripeCredentials();
}

export async function getUncachableStripeClient(): Promise<Stripe> {
  const { secretKey } = await getStripeCredentials();
  return new Stripe(secretKey);
}

export async function getStripeSync(): Promise<StripeSync> {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) throw new Error("DATABASE_URL is required for Stripe sync");
  const { secretKey, webhookSecret } = await getStripeCredentials();
  return new StripeSync({
    poolConfig: { connectionString: databaseUrl },
    stripeSecretKey: secretKey,
    stripeWebhookSecret: webhookSecret ?? "",
  });
}

export async function initializeStripeSync(): Promise<void> {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) return;

  await runMigrations({ databaseUrl });
  const sync = await getStripeSync();
  const baseUrl =
    (process.env.REPLIT_DOMAINS ? `https://${process.env.REPLIT_DOMAINS.split(",")[0]}` : null) ||
    (process.env.REPLIT_DEV_DOMAIN ? `https://${process.env.REPLIT_DEV_DOMAIN}` : null) ||
    process.env.PUBLIC_SITE_URL ||
    null;

  if (baseUrl) {
    await sync.findOrCreateManagedWebhook(`${baseUrl.replace(/\/$/, "")}/api/stripe/webhook`);
  }
  await sync.syncBackfill({ object: "payment_intent" });
}