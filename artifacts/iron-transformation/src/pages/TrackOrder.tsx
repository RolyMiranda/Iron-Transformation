import { FormEvent, useState } from "react";
import { Link } from "wouter";
import { ExternalLink, PackageCheck, Search, Truck } from "lucide-react";
import { useTrackOrder } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useSEO } from "@/hooks/useSEO";
import PickupTicket from "@/components/PickupTicket";
import { useTranslation } from "react-i18next";

function formatDate(value: string | null | undefined, language: string) {
  if (!value) return null;
  return new Intl.DateTimeFormat(language.startsWith("es") ? "es-US" : "en-US", { month: "short", day: "numeric", year: "numeric" }).format(new Date(value));
}

function getQueryParam(name: string): string {
  try {
    return new URLSearchParams(window.location.search).get(name) ?? "";
  } catch {
    return "";
  }
}

// Read and immediately clear the sessionStorage prefill written by the checkout confirmation.
// Using sessionStorage means the email never appears in the URL (browser history, logs, referrers).
function consumeSessionPrefill(): { orderId: string; email: string } | null {
  try {
    const raw = sessionStorage.getItem("iron-track-prefill");
    if (!raw) return null;
    sessionStorage.removeItem("iron-track-prefill");
    const parsed = JSON.parse(raw) as unknown;
    if (parsed && typeof parsed === "object" && "orderId" in parsed && "email" in parsed) {
      return { orderId: String((parsed as { orderId: unknown }).orderId), email: String((parsed as { email: unknown }).email) };
    }
    return null;
  } catch {
    return null;
  }
}

// Keep the full stable order number so new orders such as ORD-2026-A1B2C3D4 work.
function normalizeOrderId(value: string): string {
  return value.trim().toUpperCase();
}

export default function TrackOrder() {
  const { t, i18n } = useTranslation();
  useSEO({
    title: t("trackOrder.title"),
    description: t("trackOrder.description"),
    noindex: true,
  });

  // Read and clear the sessionStorage prefill written by checkout confirmation — once, inside
  // the component's lazy initializer so it runs at mount time (not at module-load time).
  // Email is never placed in the URL; it only travels via sessionStorage so it stays out of
  // browser history, access logs, and referrer headers.
  const [prefill] = useState(consumeSessionPrefill);
  const [orderId, setOrderId] = useState(
    () => prefill?.orderId ?? normalizeOrderId(getQueryParam("orderId")),
  );
  const [email, setEmail] = useState(() => prefill?.email ?? "");
  const [submitted, setSubmitted] = useState(
    () => Boolean(prefill?.orderId && prefill?.email),
  );
  const query = useTrackOrder(
    { orderId, email: email.trim() },
    {
      query: {
        queryKey: ["/api/orders/track", orderId, email.trim()],
        enabled: submitted && !!orderId.trim() && !!email.trim(),
        retry: false,
      },
    },
  );

  const submit = (event: FormEvent) => {
    event.preventDefault();
    setSubmitted(true);
  };

  const errorStatus = (query.error as { status?: number } | undefined)?.status;

  return (
    <div className="min-h-screen bg-background pt-32 pb-20">
      <div className="container mx-auto px-6 md:px-12 max-w-5xl">
        <div className="max-w-2xl mb-12">
          <p className="text-primary text-xs uppercase tracking-[0.25em] font-bold mb-4">{t("trackOrder.eyebrow")}</p>
          <h1 className="text-5xl md:text-7xl font-display font-bold uppercase tracking-tighter leading-none mb-5">{t("trackOrder.title")}</h1>
          <p className="text-muted-foreground text-lg leading-relaxed">
             {t("trackOrder.description")}
          </p>
        </div>

        <form onSubmit={submit} className="bg-card border border-border p-6 md:p-8 grid md:grid-cols-[1fr_1fr_auto] gap-4 items-end">
          <label className="space-y-2">
             <span className="block text-xs uppercase tracking-widest font-bold text-muted-foreground">{t("trackOrder.orderNumber")}</span>
            <Input
              required
              value={orderId}
              onChange={(event) => { setOrderId(normalizeOrderId(event.target.value)); setSubmitted(false); }}
               placeholder={t("trackOrder.orderPlaceholder")}
              className="rounded-none border-border h-12"
            />
          </label>
          <label className="space-y-2">
             <span className="block text-xs uppercase tracking-widest font-bold text-muted-foreground">{t("trackOrder.checkoutEmail")}</span>
             <Input required type="email" value={email} onChange={(event) => { setEmail(event.target.value); setSubmitted(false); }} placeholder="you@example.com" aria-label={t("trackOrder.checkoutEmail")} className="rounded-none border-border h-12" />
          </label>
          <Button type="submit" className="rounded-none h-12 px-6 uppercase tracking-widest text-xs font-bold">
             <Search className="w-4 h-4 mr-2" /> {t("trackOrder.track")}
          </Button>
        </form>

        {submitted && query.isLoading && (
          <div className="mt-8 border border-border bg-card p-8 text-muted-foreground">{t("trackOrder.loading")}</div>
        )}

        {submitted && query.isError && (
          <div className="mt-8 border border-destructive/40 bg-destructive/10 p-8">
            <h2 className="font-display font-bold uppercase tracking-tight text-xl mb-2">
              {errorStatus === 404 ? t("trackOrder.notFound") : t("trackOrder.lookupError")}
            </h2>
            <p className="text-sm text-muted-foreground">
              {t("trackOrder.errorHelp")}
            </p>
          </div>
        )}

        {query.data && (
          <div className="mt-8 space-y-6">
            <div className="bg-card border border-border p-6 md:p-8">
              <div className="flex flex-col sm:flex-row justify-between gap-5 mb-8">
                <div>
                  <p className="text-xs uppercase tracking-widest text-muted-foreground mb-2">{t("trackOrder.order")}</p>
                   <h2 className="text-3xl font-display font-bold">{query.data.orderNumber ?? `ORD-${String(query.data.id).padStart(4, "0")}`}</h2>
                  <p className="text-sm text-muted-foreground mt-2">{t("trackOrder.placed")} {formatDate(query.data.createdAt, i18n.language)}</p>
                </div>
                <div className="inline-flex self-start items-center gap-2 border border-primary/40 bg-primary/10 text-primary px-4 py-2 text-xs uppercase tracking-widest font-bold">
                   <PackageCheck className="w-4 h-4" /> {query.data.fulfillmentMethod === "pickup" ? t("product.promo_pickup_label") : t(`trackOrder.statuses.${query.data.shippingStatus}`, { defaultValue: query.data.shippingStatus })}
                </div>
              </div>

              {query.data.fulfillmentMethod === "pickup" ? (
                <p className="text-sm text-muted-foreground border border-primary/30 bg-primary/5 p-4">
                   {t("trackOrder.pickupNote")}
                </p>
              ) : (
                <div className="grid sm:grid-cols-3 gap-4">
                  {[
                     [t("trackOrder.carrier"), query.data.shippingCarrier || t("trackOrder.notAssigned")],
                     [t("trackOrder.trackingNumber"), query.data.shippingTrackingNumber || t("trackOrder.notAssigned")],
                     [t("trackOrder.shipped"), formatDate(query.data.shippedAt, i18n.language) || t("trackOrder.notShipped")],
                  ].map(([label, value]) => (
                    <div key={label} className="border border-border p-4">
                      <p className="text-[10px] uppercase tracking-widest text-muted-foreground mb-2">{label}</p>
                      <p className="font-bold break-words">{value}</p>
                    </div>
                  ))}
                </div>
              )}

              {query.data.shippingTrackingUrl && (
                <a href={query.data.shippingTrackingUrl} target="_blank" rel="noopener noreferrer" className="mt-6 inline-flex items-center gap-2 text-primary hover:underline text-xs uppercase tracking-widest font-bold">
                   <Truck className="w-4 h-4" /> {t("trackOrder.openTracking")} <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
            </div>

            {query.data.fulfillmentMethod === "pickup" && (
              <PickupTicket
                orderNumber={query.data.orderNumber ?? `ORD-${String(query.data.id).padStart(4, "0")}`}
                customerName={query.data.customerName}
                customerEmail={query.data.customerEmail}
                items={(query.data.items ?? []).map((item) => ({
                   name: String(item.name ?? t("trackOrder.shopItem")),
                  category: typeof item.category === "string" ? item.category : null,
                  quantity: Number(item.quantity ?? 1),
                  unitPrice: typeof item.unitPrice === "number" ? item.unitPrice : null,
                }))}
                total={query.data.total}
                createdAt={query.data.createdAt}
                paymentStatus={query.data.paymentStatus}
              />
            )}

            <div className="bg-card border border-border p-6">
               <h3 className="font-display font-bold uppercase tracking-tight text-xl mb-4">{t("trackOrder.items")}</h3>
              <div className="divide-y divide-border">
                {query.data.items?.map((item, index) => (
                  <div key={`${String(item.name)}-${index}`} className="py-3 flex justify-between gap-4 text-sm">
                     <span>{String(item.name ?? t("trackOrder.shopItem"))}</span>
                     <span className="text-muted-foreground">{t("trackOrder.quantity")} {String(item.quantity ?? 1)}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        <div className="mt-10 text-center">
           <Link href="/shop" className="text-primary hover:underline text-xs uppercase tracking-widest font-bold">{t("trackOrder.continueShopping")}</Link>
        </div>
      </div>
    </div>
  );
}