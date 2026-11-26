import type Stripe from "stripe";

// Disconnected, not merely hidden by a UI toggle. The former provider adapter is
// archived under docs/paused-payments and is excluded from publishing.
// Stripe is a compile-time type dependency only; there is no SDK/client at runtime.
export const wholesaleStripePaused = true;
export const wholesaleStripeReady: boolean = false;
export const wholesaleStripeAccountId: string | null = null;
export const wholesaleStripeError: string | null = null;
export const stripePauseMessage="Stripe está pausado por decisión del dueño hasta completar los datos de la LLC. Puedes preparar el catálogo sin pagos.";
export async function getUncachableStripeClient(): Promise<Stripe> {
  throw new Error(stripePauseMessage);
}

export async function getStripeSync(): Promise<{ syncSingleEntity(id: string): Promise<void> }> {
  throw new Error(stripePauseMessage);
}
