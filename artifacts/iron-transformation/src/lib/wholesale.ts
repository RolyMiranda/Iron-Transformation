import type { WholesaleCartItem, WholesaleVariant } from "@workspace/api-client-react";

const CART_KEY = "iron-wholesale-cart-v1";

export type WholesaleLanguage = "en" | "es";

export function formatCents(cents: number, language: WholesaleLanguage = "en"): string {
  return new Intl.NumberFormat(language === "es" ? "es-US" : "en-US", { style: "currency", currency: "USD" }).format(cents / 100);
}

export function formatDate(value: string | null | undefined, language: WholesaleLanguage = "en"): string {
  if (!value) return "";
  const date = /^\d{4}-\d{2}-\d{2}$/.test(value) ? new Date(`${value}T12:00:00`) : new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString(language === "es" ? "es-US" : "en-US", { weekday: "short", year: "numeric", month: "short", day: "numeric" });
}

export function formatDateTime(value: string, language: WholesaleLanguage = "en"): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString(language === "es" ? "es-US" : "en-US", { dateStyle: "medium", timeStyle: "short" });
}

/** Cart contains only variant ids, pack sizes, and quantities. Never buyer data. */
export function readCart(): WholesaleCartItem[] {
  try {
    const raw = window.localStorage.getItem(CART_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item): item is WholesaleCartItem =>
        !!item && typeof item === "object"
        && typeof (item as WholesaleCartItem).variantId === "string"
        && Number.isInteger((item as WholesaleCartItem).packUnits)
        && Number.isInteger((item as WholesaleCartItem).quantity))
      .map((item) => ({ variantId: item.variantId, packUnits: item.packUnits, quantity: item.quantity }))
      .slice(0, 50);
  } catch {
    return [];
  }
}

export function writeCart(items: WholesaleCartItem[]): void {
  try {
    const safe = items.map(({ variantId, packUnits, quantity }) => ({ variantId, packUnits, quantity }));
    if (safe.length) window.localStorage.setItem(CART_KEY, JSON.stringify(safe));
    else window.localStorage.removeItem(CART_KEY);
  } catch {
    // Storage is optional.
  }
}

/** Distinct pack sizes offered for a variant, standalone unit first. */
export function packOptions(variant: WholesaleVariant): number[] {
  return Array.from(new Set(variant.prices.map((price) => price.packUnits))).sort((a, b) => a - b);
}

/** Lowest-threshold price for a pack size (the list price shown before an estimate). */
export function basePrice(variant: WholesaleVariant, packUnits: number) {
  return variant.prices
    .filter((price) => price.packUnits === packUnits)
    .sort((a, b) => a.minimumUnits - b.minimumUnits)[0];
}

/** Volume tiers apply only to standalone units of the same variant. */
export function unitTiers(variant: WholesaleVariant) {
  return variant.prices.filter((price) => price.packUnits === 1).sort((a, b) => a.minimumUnits - b.minimumUnits);
}

type ApiLikeError = { status: number; data: unknown };

function isApiError(error: unknown): error is ApiLikeError {
  return !!error && typeof error === "object" && typeof (error as ApiLikeError).status === "number" && "data" in error;
}

export function errorStatus(error: unknown): number | null {
  return isApiError(error) ? error.status : null;
}

export function errorMessage(error: unknown, fallback: string): string {
  if (isApiError(error)) {
    const data = error.data as { error?: unknown; message?: unknown } | null;
    if (data && typeof data.error === "string") return data.error;
    if (data && typeof data.message === "string") return data.message;
  }
  if (error instanceof Error && error.message) return error.message;
  return fallback;
}

export const WHOLESALE_STATUSES = ["pending", "queued", "manufacturing", "ready", "collected", "refund_pending", "refunded", "cancelled"] as const;

const STATUS_LABELS: Record<string, { en: string; es: string }> = {
  pending: { en: "Payment pending", es: "Pago pendiente" },
  queued: { en: "Paid, in queue", es: "Pagado, en cola" },
  manufacturing: { en: "In fabrication", es: "En fabricación" },
  ready: { en: "Ready for pickup", es: "Listo para recoger" },
  collected: { en: "Collected", es: "Recogido" },
  refund_pending: { en: "Refund pending", es: "Reembolso pendiente" },
  refunded: { en: "Refunded", es: "Reembolsado" },
  cancelled: { en: "Cancelled", es: "Cancelado" },
};

export function statusLabel(status: string, language: WholesaleLanguage): string {
  return STATUS_LABELS[status]?.[language] ?? status;
}

export function statusVariant(status: string): "default" | "secondary" | "destructive" | "outline" {
  if (status === "ready") return "default";
  if (status === "cancelled" || status === "refund_pending" || status === "refunded") return "destructive";
  if (status === "collected") return "outline";
  return "secondary";
}

/** Per-cart checkout attempt kept in sessionStorage. Never contains buyer data. */
export type CheckoutAttempt = { cartKey: string; reference: string; url?: string; token?: string; orderNumber?: string };
const ATTEMPT_KEY = "iron-wholesale-checkout-v1";

function randomReference(): string {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`;
}

export function isStripeCheckoutUrl(value: unknown): value is string {
  if (typeof value !== "string") return false;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && url.hostname === "checkout.stripe.com" && !url.username && !url.password;
  } catch {
    return false;
  }
}

function readAttempt(): CheckoutAttempt | null {
  try {
    const parsed = JSON.parse(window.sessionStorage.getItem(ATTEMPT_KEY) ?? "null") as CheckoutAttempt | null;
    if (!parsed || typeof parsed.cartKey !== "string" || typeof parsed.reference !== "string") return null;
    return {
      cartKey: parsed.cartKey,
      reference: parsed.reference,
      url: isStripeCheckoutUrl(parsed.url) ? parsed.url : undefined,
      token: typeof parsed.token === "string" && /^[\w-]{8,200}$/.test(parsed.token) ? parsed.token : undefined,
      orderNumber: typeof parsed.orderNumber === "string" ? parsed.orderNumber.slice(0, 60) : undefined,
    };
  } catch {
    return null;
  }
}

export function saveAttempt(attempt: CheckoutAttempt): void {
  try {
    const { cartKey, reference, url, token, orderNumber } = attempt;
    window.sessionStorage.setItem(ATTEMPT_KEY, JSON.stringify({ cartKey, reference, url, token, orderNumber }));
  } catch {
    // Storage is optional.
  }
}

/** Returns the attempt for this cart, creating (and persisting) a fresh reference when the cart differs. */
export function attemptForCart(cartKey: string): CheckoutAttempt {
  const existing = readAttempt();
  if (existing && existing.cartKey === cartKey) return existing;
  const fresh = { cartKey, reference: randomReference() };
  saveAttempt(fresh);
  return fresh;
}

export function rotateAttempt(cartKey: string): CheckoutAttempt {
  const fresh = { cartKey, reference: randomReference() };
  saveAttempt(fresh);
  return fresh;
}
