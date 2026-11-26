import Stripe from "stripe";
import { ReplitConnectors } from "@replit/connectors-sdk";

// Scripts use the same connector-authenticated transport, never copied API keys.
export async function getUncachableStripeClient(): Promise<Stripe> {
  const connectors = new ReplitConnectors();
  const proxyFetch: typeof fetch = async (input, init) => {
    const url = new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url);
    const headers = new Headers(init?.headers); headers.delete("authorization");
    return connectors.proxy("stripe",url.pathname+url.search,{method:init?.method,headers:Object.fromEntries(headers.entries()),body:init?.body});
  };
  return new Stripe("connector-managed-stripe",{httpClient:Stripe.createFetchHttpClient(proxyFetch)});
}
