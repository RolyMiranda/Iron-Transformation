import { useState, useEffect, useCallback } from "react";
import { Link, useLocation } from "wouter";
import { useCart } from "@/context/CartContext";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { ArrowLeft, Check, Loader2, CreditCard, ShieldCheck, Lock } from "lucide-react";
import { loadStripe, type Stripe as StripeType } from "@stripe/stripe-js";
import {
  Elements,
  PaymentElement,
  useStripe,
  useElements,
} from "@stripe/react-stripe-js";
import { useSEO } from "@/hooks/useSEO";
import { useTranslation } from "react-i18next";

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
}

function StripePaymentForm({ onSuccess, total }: PaymentFormProps) {
  const stripe = useStripe();
  const elements = useElements();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { t } = useTranslation();

  const handlePay = async () => {
    if (!stripe || !elements) return;
    setLoading(true);
    setError(null);

    const { error: confirmError, paymentIntent } = await stripe.confirmPayment({
      elements,
      redirect: "if_required",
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
        <PaymentElement options={{ layout: "tabs", wallets: { applePay: "auto", googlePay: "auto" } }} />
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

  const { items, subtotal, clearCart } = useCart();
  const [, setLocation] = useLocation();
  const [step, setStep] = useState<Step>("info");
  const [stripePromise, setStripePromise] = useState<Promise<StripeType | null> | null>(null);
  const [clientSecret, setClientSecret] = useState<string | null>(null);
  const [orderId, setOrderId] = useState<number | null>(null);
  const [apiError, setApiError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [stripeConfigured, setStripeConfigured] = useState<boolean | null>(null);

  const [info, setInfo] = useState({
    firstName: "", lastName: "", email: "", phone: "",
    address: "", city: "", state: "FL", zip: "", notes: "",
  });

  const tax = subtotal * 0.07;
  const total = subtotal + tax;

  const updateInfo = (k: string, v: string) => setInfo((p) => ({ ...p, [k]: v }));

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
      })
      .catch(() => setStripeConfigured(false));
  }, []);

  const handleContinueToPayment = useCallback(async () => {
    setLoading(true);
    setApiError(null);

    const body = {
      customerName: `${info.firstName} ${info.lastName}`.trim(),
      customerEmail: info.email,
      customerPhone: info.phone,
      address: info.address,
      city: info.city,
      state: info.state,
      zip: info.zip,
      notes: info.notes || undefined,
      items: items.map((item) => ({
        productId: item.productId,
        name: item.name,
        category: item.category,
        price: item.price,
        quantity: item.quantity,
        isDeposit: item.isDeposit,
        depositPercent: item.depositPercent,
      })),
    };

    try {
      const res = await fetch("/api/payments/create-intent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await readApiResponse(res);
      if (!res.ok) {
        throw new Error(
          typeof data.error === "string"
            ? data.error
            : t("checkout.payment_unavailable"),
        );
      }

      if (typeof data.clientSecret !== "string" || typeof data.orderId !== "number") {
        throw new Error(t("checkout.payment_unavailable"));
      }
      setClientSecret(data.clientSecret);
      setOrderId(data.orderId);
      setStep("payment");
    } catch (err: unknown) {
      setApiError(err instanceof Error ? err.message : t("checkout.payment_unavailable"));
    } finally {
      setLoading(false);
    }
  }, [info, items]);

  const handlePaymentSuccess = useCallback(
    async (paymentIntentId: string) => {
      if (orderId) {
        await fetch(`/api/payments/confirm/${orderId}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ paymentIntentId }),
        }).catch(() => {});
      }
      clearCart();
      setStep("confirm");
    },
    [orderId, clearCart]
  );

  // Redirect if cart empty
  if (items.length === 0 && step !== "confirm") {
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
              <span className="text-muted-foreground uppercase tracking-widest">{t("checkout.confirmed_order", { id: orderId ?? "—" })}</span>
              <span className="font-bold text-primary">{orderId ?? "—"}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground uppercase tracking-widest">{t("checkout.confirmed_total")}</span>
              <span className="font-bold">${total.toFixed(2)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground uppercase tracking-widest">{t("checkout.confirmed_email")}</span>
              <span className="font-bold truncate ml-4">{info.email}</span>
            </div>
          </div>
          <p className="text-sm text-muted-foreground mb-8">{t("checkout.confirmed_next")}</p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Link href="/portfolio">
              <Button className="rounded-none h-12 px-8 bg-primary hover:bg-primary/90 text-primary-foreground uppercase tracking-widest text-xs font-bold">
                {t("quote.btn_view_work")}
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
              {(["info", "payment"] as const).map((s, i) => (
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

                <div className="space-y-2">
                  <label className="text-xs uppercase tracking-widest font-bold text-muted-foreground">{t("checkout.address")}</label>
                  <Input required value={info.address} onChange={(e) => updateInfo("address", e.target.value)}
                    className="h-14 bg-background border-border rounded-none focus-visible:ring-primary text-base"
                    placeholder={t("checkout.street")} />
                </div>

                <div className="grid grid-cols-3 gap-4">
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
                </div>

                <div className="space-y-2">
                  <label className="text-xs uppercase tracking-widest font-bold text-muted-foreground">{t("checkout.notes")}</label>
                  <textarea value={info.notes} onChange={(e) => updateInfo("notes", e.target.value)} rows={3}
                    className="w-full bg-background border border-border rounded-none px-4 py-3 text-base focus:ring-primary focus:outline-none focus:ring-1 focus:border-primary resize-none text-foreground" />
                </div>

                {apiError && (
                  <div className="p-4 border border-destructive/50 bg-destructive/10 text-destructive text-sm">{apiError}</div>
                )}

                <Button onClick={handleContinueToPayment}
                  disabled={loading || !info.firstName || !info.lastName || !info.email || !info.phone || !info.address}
                  className="w-full h-14 rounded-none bg-primary hover:bg-primary/90 text-primary-foreground uppercase tracking-widest text-sm font-bold">
                  {loading ? (
                    <Loader2 className="w-5 h-5 animate-spin" />
                  ) : (
                    <span className="flex items-center gap-2">
                      <CreditCard className="w-4 h-4" /> {t("checkout.continue_payment")}
                    </span>
                  )}
                </Button>
              </div>
            )}

            {/* Step 2: Payment */}
            {step === "payment" && (
              <div className="space-y-6">
                {stripeConfigured === false ? (
                  <div className="p-6 border border-yellow-500/30 bg-yellow-500/10 text-yellow-200 text-sm space-y-2">
                    <p className="font-bold uppercase tracking-widest text-xs">{t("checkout.stripe_not_config")}</p>
                    <p>
                      {t("checkout.stripe_add_keys")}<br />
                      • <code className="text-yellow-300">STRIPE_SECRET_KEY</code> — starts with <code>sk_</code><br />
                      • <code className="text-yellow-300">STRIPE_PUBLISHABLE_KEY</code> — starts with <code>pk_</code>
                    </p>
                    <p>{t("checkout.stripe_get_keys")} <a href="https://dashboard.stripe.com/apikeys" className="text-primary underline" target="_blank" rel="noopener noreferrer">dashboard.stripe.com/apikeys</a></p>
                  </div>
                ) : stripeConfigured === null || !stripePromise || !clientSecret ? (
                  <div className="flex items-center justify-center py-12">
                    <Loader2 className="w-8 h-8 animate-spin text-primary" />
                  </div>
                ) : (
                  <Elements stripe={stripePromise} options={{
                    clientSecret,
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
                      rules: {
                        ".Input": { border: "1px solid #2a2a2a", backgroundColor: "#111111" },
                        ".Input:focus": { border: "1px solid #f97316", boxShadow: "none" },
                        ".Tab": { border: "1px solid #2a2a2a", backgroundColor: "#111111" },
                        ".Tab--selected": { border: "1px solid #f97316" },
                      },
                    },
                  }}>
                    <StripePaymentForm onSuccess={handlePaymentSuccess} total={total} />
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
                {items.map((item) => (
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
                <div className="flex justify-between">
                  <span className="text-muted-foreground uppercase tracking-widest">{t("cart.tax")}</span>
                  <span className="font-bold">${tax.toFixed(2)}</span>
                </div>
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
