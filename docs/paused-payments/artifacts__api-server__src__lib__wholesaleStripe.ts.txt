import Stripe from "stripe";
import { ReplitConnectors } from "@replit/connectors-sdk";
import { StripeSync, runMigrations } from "stripe-replit-sync";
import { logger } from "./logger";

// The current connector supplies authenticated HTTP, not exportable API keys.
// Every request is authenticated by the SDK, so rotated credentials are never cached.
const connectors = new ReplitConnectors();
export const wholesaleStripePaused=process.env.WHOLESALE_STRIPE_ENABLED!=="true";
export const stripePauseMessage="Stripe está pausado por decisión del dueño hasta completar los datos de la LLC. Puedes preparar el catálogo sin pagos.";
export async function getUncachableStripeClient(): Promise<Stripe> {
  if(wholesaleStripePaused)throw new Error(stripePauseMessage);
  const proxyFetch: typeof fetch = async (input, init) => {
    const url = new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url);
    const headers = new Headers(init?.headers);
    headers.delete("authorization");
    return connectors.proxy("stripe", url.pathname + url.search, {
      method: init?.method,
      headers: Object.fromEntries(headers.entries()),
      body: init?.body,
    });
  };
  // Non-secret identity required by stripe-node; never used as an API credential.
  return new Stripe("connector-managed-stripe", {
    httpClient: Stripe.createFetchHttpClient(proxyFetch),
    maxNetworkRetries: 2,
  });
}

let sync: StripeSync | undefined;
export let wholesaleStripeReady = false;
export let wholesaleStripeAccountId: string | null = null;
export let wholesaleStripeError: string | null = wholesaleStripePaused?null:"Stripe no inicializado";
export async function getStripeSync(): Promise<StripeSync> {
  if (!sync) throw new Error("Stripe sync is not initialized");
  return sync;
}

export async function initWholesaleStripe(): Promise<void> {
  if(wholesaleStripePaused){logger.info("Stripe intentionally paused; catalog preparation remains available");return;}
  try {
    const stripe = await getUncachableStripeClient();
    const balance = await stripe.balance.retrieve();
    if (balance.livemode) throw new Error("Esta fase admite exclusivamente Stripe en modo de prueba.");
    const account = await stripe.accounts.retrieve();
    wholesaleStripeAccountId = account.id;
    await runMigrations({ databaseUrl: process.env.DATABASE_URL! });
    sync = new StripeSync({
      poolConfig: { connectionString: process.env.DATABASE_URL, max: 2 },
      stripeSecretKey: `connector-managed-${account.id}`,
      stripeAccountId: account.id,
      logger,
    });
    // StripeSync's public SDK client uses the same authenticated connector transport.
    sync.stripe = stripe as unknown as StripeSync["stripe"];
    const domain = process.env.REPLIT_DOMAINS?.split(",")[0] || process.env.REPLIT_DEV_DOMAIN;
    if (!domain) throw new Error("No hay dominio configurado para recibir los eventos de Stripe.");
    await sync.findOrCreateManagedWebhook(`https://${domain}/api/stripe/webhook`);
    await sync.syncBackfill({ object: "all" });
    wholesaleStripeReady = true;
    wholesaleStripeError = null;
    logger.info("Wholesale Stripe test-mode synchronization ready");
  } catch (error) {
    wholesaleStripeReady = false;
    wholesaleStripeError = "No se pudo verificar Stripe de prueba; las compras están bloqueadas.";
    logger.warn({ err: error }, "Wholesale Stripe unavailable; legacy commerce is unchanged");
  }
}

export class WebhookHandlers {
  static async processWebhook(payload: Buffer, signature: string): Promise<void> {
    if (!Buffer.isBuffer(payload)) throw new Error("Stripe webhook requires raw Buffer");
    await (await getStripeSync()).processWebhook(payload, signature);
  }
}
