import { useState, useEffect, useCallback } from "react";
import { Link, useLocation } from "wouter";
import { useCart } from "@/context/CartContext";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { ArrowLeft, Check, Loader2, CreditCard, ShieldCheck, Lock, MapPin } from "lucide-react";
import { loadStripe, type Stripe as StripeType } from "@stripe/stripe-js";
import {
  Elements,
  CardElement,
  useStripe,
  useElements,
} from "@stripe/react-stripe-js";
import { useSEO } from "@/hooks/useSEO";
import { useTranslation } from "react-i18next";
import { trackEvent } from "@/lib/analytics";
import PickupTicket, { type PickupTicketItem } from "@/components/PickupTicket";

async function readApiResponse(response: Response): Promise<Record<string, unknown>> {
  const raw = await response.text();
  if (!raw.trim()) return {};
  try {
    const parsed: unknown = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed as Record<string, unknown> : {};
  } catch {
    return {};
  }
}

// ─── Inner payment form (must live inside <Elements>) ──────────────────────
interface PaymentFormProps {
  onSuccess: (paymentIntentId: string) => void;
  total: number;
  clientSecret: string;
}

type ShippingRate = {
  id: string;
  provider: string;
  carrier: string;
  service: string;
  amount: number;
  currency: string;
  estimatedDays: number | null;
};

const STATE_CODES: Record<string, string> = {
  alabama: "AL", alaska: "AK", arizona: "AZ", arkansas: "AR", california: "CA",
  colorado: "CO", connecticut: "CT", delaware: "DE", florida: "FL", georgia: "GA",
  hawaii: "HI", idaho: "ID", illinois: "IL", indiana: "IN", iowa: "IA",
  kansas: "KS", kentucky: "KY", louisiana: "LA", maine: "ME", maryland: "MD",
  massachusetts: "MA", michigan: "MI", minnesota: "MN", mississippi: "MS",
  missouri: "MO", montana: "MT", nebraska: "NE", nevada: "NV", "new hampshire": "NH",
  "new jersey": "NJ", "new mexico": "NM", "new york": "NY", "north carolina": "NC",
  "north dakota": "ND", ohio: "OH", oklahoma: "OK", oregon: "OR", pennsylvania: "PA",
  "rhode island": "RI", "south carolina": "SC", "south dakota": "SD", tennessee: "TN",
  texas: "TX", utah: "UT", vermont: "VT", virginia: "VA", washington: "WA",
  "west virginia": "WV", wisconsin: "WI", wyoming: "WY",
};

function normalizeState(value: string): string {
  const normalized = value.trim().toLowerCase();
  return normalized.length === 2
    ? normalized.toUpperCase()
    : STATE_CODES[normalized] ?? value.trim().toUpperCase();
}

function PickupDate({ value }: { value: string }) {
  const { i18n } = useTranslation();
  return new Intl.DateTimeFormat(i18n.language.startsWith("es") ? "es-US" : "en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(new Date(value));
}

function StripePaymentForm({ onSuccess, total, clientSecret }: PaymentFormProps) {
  const stripe = useStripe();
  const elements = useElements();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { t } = useTranslation();

  const handlePay = async () => {
    if (!stripe || !elements) return;
    setLoading(true);
    setError(null);

    const card = elements.getElement(CardElement);
    if (!card) {
      setError(t("checkout.err_payment"));
      setLoading(false);
      return;
    }

    const { error: confirmError, paymentIntent } = await stripe.confirmCardPayment(clientSecret, {
      payment_method: {
        card,
      },
    });

    if (confirmError) {
      setError(confirmError.message ?? t("checkout.err_payment"));
      setLoading(false);
    } else if (paymentIntent?.status === "succeeded") {
      onSuccess(paymentIntent.id);
    } else {
      setError(t("checkout.err_unexpected"));
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="p-6 border border-border bg-background rounded-none">
        <CardElement
          options={{
            hidePostalCode: false,
            style: {
              base: {
                color: "#ffffff",
                fontFamily: "Inter, sans-serif",
                fontSize: "16px",
                "::placeholder": { color: "#8b8b8b" },
              },
              invalid: { color: "#ef4444" },
            },
          }}
        />
      </div>

      {error && (
        <div className="p-4 border border-destructive/50 bg-destructive/10 text-destructive text-sm">{error}</div>
      )}

      <Button onClick={handlePay} disabled={loading || !stripe || !elements}
        className="w-full h-14 rounded-none bg-primary hover:bg-primary/90 text-primary-foreground uppercase tracking-widest text-sm font-bold">
        {loading ? (
          <Loader2 className="w-5 h-5 animate-spin" />
        ) : (
          <span className="flex items-center gap-2">
            <Lock className="w-4 h-4" /> {t("checkout.pay_secure", { amount: total.toFixed(2) })}
          </span>
        )}
      </Button>

      <div className="flex items-center justify-center gap-4 text-xs text-muted-foreground">
        <ShieldCheck className="w-4 h-4 text-primary" />
        <span>{t("checkout.ssl")}</span>
      </div>
    </div>
  );
}

// ─── Main Checkout component ───────────────────────────────────────────────
type Step = "info" | "payment" | "confirm";

export default function Checkout() {
  useSEO({ title: "Checkout", noindex: true });
  const { t } = useTranslation();

  const { items, removeItem, clearCart } = useCart();
  const purchasableItems = items.filter((item) => !item.isUpcoming);
  const hasUpcomingItems = purchasableItems.length !== items.length;
  const [, setLocation] = useLocation();
  const [step, setStep] = useState<Step>("info");
  const [stripePromise, setStripePromise] = useState<Promise<StripeType | null> | null>(null);
  const [clientSecret, setClientSecret] = useState<string | null>(null);
  const [orderId, setOrderId] = useState<number | null>(null);
  const [orderNumber, setOrderNumber] = useState<string | null>(null);
  const [pickupReadyAt, setPickupReadyAt] = useState<string | null>(null);
  const [pickupExpiresAt, setPickupExpiresAt] = useState<string | null>(null);
  const [apiError, setApiError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [stripeConfigured, setStripeConfigured] = useState<boolean | null>(null);
  const [serverTotal, setServerTotal] = useState<number | null>(null);
  const [shippingRates, setShippingRates] = useState<ShippingRate[]>([]);
  const [selectedShippingRate, setSelectedShippingRate] = useState<ShippingRate | null>(null);
  const [shippingMessage, setShippingMessage] = useState<string | null>(null);
  const [shippingLoading, setShippingLoading] = useState(false);
  const [checkoutReference] = useState(() => crypto.randomUUID());
  const isPickupOnly = purchasableItems.length > 0 && purchasableItems.every((item) => item.pickupOnly === true);
  const [shopEnabled, setShopEnabled] = useState<boolean | null>(null);
  const [pickupReservation, setPickupReservation] = useState(false);
  const [pickupTicketItems, setPickupTicketItems] = useState<PickupTicketItem[]>([]);
  const [pickupTicketDate, setPickupTicketDate] = useState<string | null>(null);

  const [info, setInfo] = useState({
    firstName: "", lastName: "", email: "", phone: "",
    address: "", city: "", state: "FL", zip: "", notes: "",
  });

  const subtotal = purchasableItems.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const tax = isPickupOnly ? 0 : subtotal * 0.07;
  const total = subtotal + tax;
  const displayTotal = serverTotal ?? total + (selectedShippingRate?.amount ?? 0);

  const updateInfo = (k: string, v: string) => setInfo((p) => ({ ...p, [k]: v }));

  useEffect(() => {
    if (hasUpcomingItems) {
      items.filter((item) => item.isUpcoming).forEach((item) => {
        removeItem(item.id);
      });
    }
  }, [hasUpcomingItems, items, removeItem]);

  useEffect(() => {
    fetch("/api/payments/config")
      .then((r) => readApiResponse(r))
      .then((data) => {
        const publishableKey = typeof data.publishableKey === "string" ? data.publishableKey : "";
        if (publishableKey) {
          setStripePromise(loadStripe(publishableKey));
          setStripeConfigured(true);
        } else {
          setStripeConfigured(false);
        }
        setShopEnabled(data.shopEnabled === true);
      })
      .catch(() => {
        setStripeConfigured(false);
        setShopEnabled(false);
      });
  }, []);

  const handleContinueToPayment = useCallback(async () => {
    setLoading(true);
    setApiError(null);
    if (hasUpcomingItems) {
      setApiError(t("checkout.coming_soon_blocked"));
      setLoading(false);
      return;
    }
    if (isPickupOnly ? shopEnabled !== true : stripeConfigured !== true) {
      setApiError(isPickupOnly ? "La tienda no está disponible en este momento." : t("checkout.stripe_unavailable_message"));
      setLoading(false);
      return;
    }

    setShippingLoading(true);
    const address = {
      name: `${info.firstName} ${info.lastName}`.trim(),
      street1: info.address,
      city: info.city,
      state: normalizeState(info.state),
      zip: info.zip,
      country: "US",
    };
    const lines = purchasableItems.map((item) => ({ productId: item.productId, quantity: item.quantity }));
    const body = {
      customerName: `${info.firstName} ${info.lastName}`.trim(),
      customerEmail: info.email,
      customerPhone: info.phone,
      address: info.address,
      city: info.city,
       state: normalizeState(info.state),
      zip: info.zip,
      notes: info.notes || undefined,
      checkoutReference,
      items: lines,
      shippingRateId: selectedShippingRate?.id ?? null,
    };

    try {
      if (!isPickupOnly && !selectedShippingRate && shippingRates.length === 0) {
        const ratesResponse = await fetch("/api/shipping/rates", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ address, lines }),
        });
        const ratesData = await readApiResponse(ratesResponse);
        if (ratesResponse.ok && Array.isArray(ratesData.rates) && ratesData.rates.length > 0) {
          setShippingRates(ratesData.rates as ShippingRate[]);
          setShippingMessage(typeof ratesData.message === "string" ? ratesData.message : null);
          return;
        }
        if (typeof ratesData.message === "string") setShippingMessage(ratesData.message);
      }
      const res = await fetch("/api/payments/create-intent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await readApiResponse(res);
      if (!res.ok) {
        throw new Error(
          data.error === "PICKUP_EXPIRED"
            ? t("checkout.pickup_expired")
            : typeof data.error === "string"
            ? data.error
            : t("checkout.payment_unavailable"),
        );
      }

      if (typeof data.orderId !== "number" || typeof data.orderNumber !== "string") {
        throw new Error(t("checkout.payment_unavailable"));
      }
      setOrderId(data.orderId);
      setOrderNumber(data.orderNumber);
      setServerTotal(typeof data.total === "number" ? data.total : null);
      setPickupReadyAt(typeof data.pickupReadyAt === "string" ? data.pickupReadyAt : null);
      setPickupExpiresAt(typeof data.pickupExpiresAt === "string" ? data.pickupExpiresAt : null);
      if (isPickupOnly && data.requiresPayment === false) {
        setPickupTicketItems(purchasableItems.map((item) => ({
          name: item.name,
          category: item.category,
          quantity: item.quantity,
          unitPrice: item.price,
        })));
        setPickupTicketDate(typeof data.createdAt === "string" ? data.createdAt : new Date().toISOString());
        setPickupReservation(true);
        trackEvent("checkout_completed", {
          item_count: purchasableItems.reduce((count, item) => count + item.quantity, 0),
          order_value: typeof data.total === "number" ? data.total : total,
        });
        clearCart();
        setStep("confirm");
        return;
      }
      if (typeof data.clientSecret !== "string") {
        throw new Error(t("checkout.payment_unavailable"));
      }
      setClientSecret(data.clientSecret);
      trackEvent("checkout_payment_started", {
        item_count: purchasableItems.reduce((count, item) => count + item.quantity, 0),
        order_value: typeof data.total === "number" ? data.total : total,
      });
      setStep("payment");
    } catch (err: unknown) {
      setApiError(err instanceof Error ? err.message : t("checkout.payment_unavailable"));
    } finally {
      setShippingLoading(false);
      setLoading(false);
    }
  }, [checkoutReference, hasUpcomingItems, info, isPickupOnly, purchasableItems, selectedShippingRate, shippingRates.length, shopEnabled, stripeConfigured, t, clearCart, total]);

  const handlePaymentSuccess = useCallback(
    async (paymentIntentId: string) => {
      if (orderId) {
        const response = await fetch(`/api/payments/confirm/${orderId}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ paymentIntentId }),
        });
        const data = await readApiResponse(response);
        if (!response.ok) {
          setApiError(typeof data.error === "string" ? data.error : t("checkout.err_unexpected"));
          return;
        }
      }
      trackEvent("checkout_completed", {
        item_count: purchasableItems.reduce((count, item) => count + item.quantity, 0),
        order_value: serverTotal ?? total,
      });
      clearCart();
      setStep("confirm");
    },
    [orderId, clearCart, purchasableItems, serverTotal, total, t]
  );

  // Redirect if cart empty
  if (purchasableItems.length === 0 && step !== "confirm") {
    return (
      <div className="min-h-screen bg-background pt-32 pb-20 flex items-center justify-center">
        <div className="text-center px-6">
          <h1 className="text-4xl font-display font-bold uppercase mb-4">{t("cart.empty_title")}</h1>
          <Link href="/catalog">
            <Button className="rounded-none h-12 px-8 bg-primary hover:bg-primary/90 text-primary-foreground uppercase tracking-widest text-xs font-bold mt-6">
              {t("cart.browse")}
            </Button>
          </Link>
        </div>
      </div>
    );
  }

  // Confirmation screen
  if (step === "confirm") {
    const formattedOrderId = orderNumber ?? (orderId ? `ORD-${String(orderId).padStart(4, "0")}` : "—");
    // Store prefill data in sessionStorage so TrackOrder can auto-submit without exposing email in URL
    if (formattedOrderId !== "—" && info.email) {
      try {
        sessionStorage.setItem("iron-track-prefill", JSON.stringify({ orderId: formattedOrderId, email: info.email }));
      } catch { /* sessionStorage unavailable — manual entry works */ }
    }
    const trackUrl = "/track-order";
    return (
      <div className="min-h-screen bg-background pt-32 pb-20 flex items-center justify-center">
        <div className="text-center max-w-lg px-6">
          <div className="w-24 h-24 bg-primary/20 border border-primary/30 flex items-center justify-center mx-auto mb-8">
            <Check className="w-12 h-12 text-primary" />
          </div>
          <h1 className="text-5xl font-display font-bold uppercase tracking-tight mb-4">
            {t("checkout.confirmed_title", { name: info.firstName || t("common.loading") })}
          </h1>
          <div className="bg-card border border-border p-6 text-left mb-10 space-y-3 text-sm">
            <div className="flex justify-between">
              <span className="text-muted-foreground uppercase tracking-widest">{t("checkout.confirmed_order")}</span>
              <span className="font-bold text-primary font-mono">{formattedOrderId}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground uppercase tracking-widest">{t("checkout.confirmed_total")}</span>
              <span className="font-bold">${displayTotal.toFixed(2)}</span>
            </div>
            {pickupReservation && (
              <div className="border-t border-border pt-3 text-sm text-primary font-bold">
                {t("checkout.pickup_payment_pending")}
              </div>
            )}
            {pickupReservation && pickupReadyAt && pickupExpiresAt && (
              <div className="border-t border-border pt-3 space-y-2 text-sm">
                <div className="flex justify-between gap-4">
                  <span className="text-muted-foreground uppercase tracking-widest">{t("checkout.confirmed_pickup_ready")}</span>
                  <span className="font-bold text-right"><PickupDate value={pickupReadyAt} /></span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="text-muted-foreground uppercase tracking-widest">{t("checkout.confirmed_pickup_expires")}</span>
                  <span className="font-bold text-right"><PickupDate value={pickupExpiresAt} /></span>
                </div>
              </div>
            )}
            <div className="flex justify-between">
              <span className="text-muted-foreground uppercase tracking-widest">{t("checkout.confirmed_email")}</span>
              <span className="font-bold truncate ml-4">{info.email}</span>
            </div>
          </div>
            {pickupReservation && (
              <div className="mb-10">
                <PickupTicket
                  orderNumber={formattedOrderId}
                  customerName={`${info.firstName} ${info.lastName}`.trim()}
                  customerEmail={info.email}
                  items={pickupTicketItems}
                  total={displayTotal}
                  createdAt={pickupTicketDate}
                   pickupReadyAt={pickupReadyAt}
                   pickupExpiresAt={pickupExpiresAt}
                  paymentStatus="pay_at_pickup"
                />
              </div>
            )}
          <p className="text-sm text-muted-foreground mb-8">{t(pickupReservation ? "checkout.confirmed_next_pickup" : "checkout.confirmed_next")}</p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Link href={trackUrl}>
              <Button className="rounded-none h-12 px-8 bg-primary hover:bg-primary/90 text-primary-foreground uppercase tracking-widest text-xs font-bold">
                {t("checkout.confirmed_track")}
              </Button>
            </Link>
            <Link href="/">
              <Button variant="outline" className="rounded-none h-12 px-8 border-border uppercase tracking-widest text-xs font-bold">
                {t("checkout.confirmed_home")}
              </Button>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background pt-32 pb-20">
      <div className="container mx-auto px-6 md:px-12 max-w-6xl">
        <Link href="/cart"
          className="inline-flex items-center gap-2 text-muted-foreground hover:text-primary text-sm uppercase tracking-widest font-bold mb-10 transition-colors">
          <ArrowLeft className="w-4 h-4" /> {t("checkout.back_cart")}
        </Link>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-12">
          {/* Forms */}
          <div className="lg:col-span-2 space-y-8">
            {/* Step tabs */}
            <div className="flex border-b border-border">
              {(isPickupOnly ? (["info"] as const) : (["info", "payment"] as const)).map((s, i) => (
                <button key={s}
                  onClick={() => s === "info" && step === "payment" && setStep("info")}
                  className={`flex-1 py-4 text-xs uppercase tracking-widest font-bold border-b-2 transition-colors ${
                    step === s ? "border-primary text-primary" : "border-transparent text-muted-foreground"
                  } ${s === "info" && step === "payment" ? "cursor-pointer" : "cursor-default"}`}>
                  {i + 1}. {s === "info" ? t("checkout.step_info") : t("checkout.step_payment")}
                </button>
              ))}
            </div>

            {/* Step 1: Info */}
            {step === "info" && (
              <div className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {[
                    { k: "firstName", labelKey: "checkout.first_name", type: "text" },
                    { k: "lastName", labelKey: "checkout.last_name", type: "text" },
                    { k: "email", labelKey: "checkout.email", type: "email" },
                    { k: "phone", labelKey: "checkout.phone", type: "tel" },
                  ].map(({ k, labelKey, type }) => (
                    <div key={k} className="space-y-2">
                      <label className="text-xs uppercase tracking-widest font-bold text-muted-foreground">{t(labelKey)}</label>
                      <Input required type={type} value={(info as any)[k]} onChange={(e) => updateInfo(k, e.target.value)}
                        className="h-14 bg-background border-border rounded-none focus-visible:ring-primary text-base" />
                    </div>
                  ))}
                </div>

                {isPickupOnly ? (
                  <div className="border border-primary/30 bg-primary/5 p-5 text-sm text-muted-foreground">
                    <p className="text-xs uppercase tracking-widest font-bold text-primary mb-2">{t("checkout.pickup_title")}</p>
                    <p>{t("checkout.pickup_description")}</p>
                    <div className="mt-4 border-2 border-primary bg-primary/10 p-4 text-foreground">
                      <p className="text-[10px] uppercase tracking-[0.2em] font-bold text-primary inline-flex items-center gap-2">
                        <MapPin className="w-4 h-4" /> {t("checkout.pickup_address_label")}
                      </p>
                      <p className="font-display text-lg font-bold uppercase tracking-wide mt-2">{t("checkout.pickup_address")}</p>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <label className="text-xs uppercase tracking-widest font-bold text-muted-foreground">{t("checkout.address")}</label>
                    <Input required value={info.address} onChange={(e) => updateInfo("address", e.target.value)}
                      className="h-14 bg-background border-border rounded-none focus-visible:ring-primary text-base"
                      placeholder={t("checkout.street")} />
                  </div>
                )}

                {!isPickupOnly && <div className="grid grid-cols-3 gap-4">
                  {[
                    { k: "city", labelKey: "checkout.city", placeholder: "Tampa" },
                    { k: "state", labelKey: "checkout.state", placeholder: "FL" },
                    { k: "zip", labelKey: "checkout.zip", placeholder: "33601" },
                  ].map(({ k, labelKey, placeholder }) => (
                    <div key={k} className="space-y-2">
                      <label className="text-xs uppercase tracking-widest font-bold text-muted-foreground">{t(labelKey)}</label>
                      <Input value={(info as any)[k]} onChange={(e) => updateInfo(k, e.target.value)} placeholder={placeholder}
                        className="h-14 bg-background border-border rounded-none focus-visible:ring-primary text-base" />
                    </div>
                  ))}
                </div>}

                <div className="space-y-2">
                  <label className="text-xs uppercase tracking-widest font-bold text-muted-foreground">{t("checkout.notes")}</label>
                  <textarea value={info.notes} onChange={(e) => updateInfo("notes", e.target.value)} rows={3}
                    className="w-full bg-background border border-border rounded-none px-4 py-3 text-base focus:ring-primary focus:outline-none focus:ring-1 focus:border-primary resize-none text-foreground" />
                </div>

                {apiError && (
                  <div className="p-4 border border-destructive/50 bg-destructive/10 text-destructive text-sm">{apiError}</div>
                )}

                {shippingRates.length > 0 && (
                  <div className="border border-primary/30 bg-primary/5 p-5 space-y-3">
                    <div className="flex items-center justify-between">
                      <p className="text-xs uppercase tracking-widest font-bold text-primary">Shipping options</p>
                      <span className="text-xs text-muted-foreground">Rates calculated for this address</span>
                    </div>
                    {shippingRates.map((rate) => (
                      <label key={rate.id} className={`flex items-center justify-between gap-4 border p-4 cursor-pointer ${selectedShippingRate?.id === rate.id ? "border-primary bg-primary/10" : "border-border"}`}>
                        <span className="flex items-center gap-3">
                          <input type="radio" name="shipping-rate" checked={selectedShippingRate?.id === rate.id} onChange={() => setSelectedShippingRate(rate)} />
                          <span>
                            <span className="block font-bold text-sm">{rate.carrier} · {rate.service}</span>
                            {rate.estimatedDays ? <span className="block text-xs text-muted-foreground">{rate.estimatedDays} business days</span> : null}
                          </span>
                        </span>
                        <span className="font-bold text-primary">${rate.amount.toFixed(2)}</span>
                      </label>
                    ))}
                  </div>
                )}
                {shippingMessage && <p className="text-xs text-muted-foreground border border-border p-3">{shippingMessage}</p>}

                <Button onClick={handleContinueToPayment}
                  disabled={hasUpcomingItems || loading || (isPickupOnly ? shopEnabled !== true : stripeConfigured !== true) || !info.firstName || !info.lastName || !info.email || !info.phone || (!isPickupOnly && !info.address)}
                  className="w-full h-14 rounded-none bg-primary hover:bg-primary/90 text-primary-foreground uppercase tracking-widest text-sm font-bold">
                  {loading ? (
                    <Loader2 className="w-5 h-5 animate-spin" />
                  ) : (
                    <span className="flex items-center gap-2">
                      <CreditCard className="w-4 h-4" /> {isPickupOnly ? t("checkout.pickup_request") : t("checkout.continue_payment")}
                    </span>
                  )}
                </Button>
              </div>
            )}

            {/* Step 2: Payment */}
            {step === "payment" && (
              <div className="space-y-6">
                {stripeConfigured === false ? (
                  <div className="p-6 border border-border bg-card text-muted-foreground text-sm space-y-2">
                    <p className="font-bold uppercase tracking-widest text-xs text-foreground">{t("checkout.stripe_unavailable_title")}</p>
                    <p>{t("checkout.stripe_unavailable_message")}</p>
                  </div>
                ) : stripeConfigured === null || !stripePromise || !clientSecret ? (
                  <div className="flex items-center justify-center py-12">
                    <Loader2 className="w-8 h-8 animate-spin text-primary" />
                  </div>
                ) : (
                  <Elements
                    stripe={stripePromise}
                    options={{
                      appearance: {
                        theme: "night",
                        variables: {
                          colorPrimary: "#f97316",
                          colorBackground: "#0a0a0a",
                          colorText: "#ffffff",
                          colorDanger: "#ef4444",
                          fontFamily: "Inter, sans-serif",
                          borderRadius: "0px",
                          spacingUnit: "4px",
                        },
                      },
                    }}
                  >
                    <StripePaymentForm
                      onSuccess={handlePaymentSuccess}
                      total={total}
                      clientSecret={clientSecret}
                    />
                  </Elements>
                )}
              </div>
            )}
          </div>

          {/* Order Summary */}
          <div className="lg:col-span-1">
            <div className="bg-card border border-border p-6 sticky top-32">
              <h2 className="text-sm font-bold uppercase tracking-widest mb-6">{t("cart.order_summary")}</h2>
              <div className="space-y-4 mb-6">
                {purchasableItems.map((item) => (
                  <div key={item.id} className="flex justify-between items-start text-sm">
                    <div className="min-w-0 mr-4">
                      <div className="font-bold truncate">{item.name}</div>
                      <div className="text-xs text-muted-foreground">
                        Qty: {item.quantity}
                      </div>
                    </div>
                    <span className="shrink-0 font-bold">${(item.price * item.quantity).toLocaleString()}</span>
                  </div>
                ))}
              </div>
              <div className="border-t border-border pt-4 space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground uppercase tracking-widest">{t("cart.subtotal")}</span>
                  <span className="font-bold">${subtotal.toLocaleString()}</span>
                </div>
                {!isPickupOnly && (
                  <div className="flex justify-between">
                    <span className="text-muted-foreground uppercase tracking-widest">{t("cart.tax")}</span>
                    <span className="font-bold">${tax.toFixed(2)}</span>
                  </div>
                )}
                <div className="flex justify-between border-t border-border pt-2 mt-2">
                  <span className="font-bold uppercase tracking-widest">{t("cart.total_due")}</span>
                  <span className="font-bold text-primary text-lg">${total.toFixed(2)}</span>
                </div>
              </div>
              <div className="mt-6 pt-5 border-t border-border space-y-2 text-xs text-muted-foreground">
                <p className="flex items-start gap-2">
                  <span className="text-primary font-bold shrink-0">✓</span>
                  {t("cart.store_security_1")}
                </p>
                <p className="flex items-start gap-2">
                  <span className="text-primary font-bold shrink-0">✓</span>
                  {t("cart.store_security_2")}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
