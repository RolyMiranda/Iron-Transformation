import { useEffect, useState } from "react";
import { Link, useLocation } from "wouter";
import { useCart } from "@/context/CartContext";
import { Button } from "@/components/ui/button";
import { ArrowRight, ArrowLeft, Trash2, Plus, Minus, ShoppingCart, MapPin } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useSEO } from "@/hooks/useSEO";
import { getManagedImageAlts } from "@/lib/imageAlt";
import { trackEvent } from "@/lib/analytics";

export default function Cart() {
  useSEO({ title: "Shopping Cart", noindex: true });
  const { items, removeItem, updateQty, clearCart } = useCart();
  const [, setLocation] = useLocation();
  const { t } = useTranslation();
  const [managedImageAlts, setManagedImageAlts] = useState<Record<string, string>>({});
  const purchasableItems = items.filter((item) => !item.isUpcoming);
  const hasUpcomingItems = purchasableItems.length !== items.length;
  const visibleSubtotal = purchasableItems.reduce((sum, item) => sum + item.price * item.quantity, 0);

  const isPickupOnly = purchasableItems.length > 0 && purchasableItems.every((item) => item.pickupOnly === true);
  const tax = isPickupOnly ? 0 : visibleSubtotal * 0.07;
  const total = visibleSubtotal + tax;

  useEffect(() => {
    if (hasUpcomingItems) {
      items.filter((item) => item.isUpcoming).forEach((item) => removeItem(item.id));
    }
    const imageUrls = [...new Set(purchasableItems.map((item) => item.imageUrl).filter((url): url is string => Boolean(url)))];
    void getManagedImageAlts(imageUrls).then(setManagedImageAlts);
  }, [hasUpcomingItems, items, removeItem]);

  if (purchasableItems.length === 0) {
    return (
      <div className="min-h-screen bg-background pt-32 pb-20 flex items-center justify-center">
        <div className="text-center max-w-md px-6">
          <div className="w-24 h-24 bg-card border border-border flex items-center justify-center mx-auto mb-8">
            <ShoppingCart className="w-10 h-10 text-muted-foreground" />
          </div>
          <h1 className="text-4xl font-display font-bold uppercase tracking-tight mb-4">{t("cart.empty_title")}</h1>
          <p className="text-muted-foreground mb-10 text-lg">{t("cart.empty_sub")}</p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Link href="/catalog">
              <Button className="rounded-none h-12 px-8 bg-primary hover:bg-primary/90 text-primary-foreground uppercase tracking-widest text-xs font-bold">
                {t("cart.browse")} <ArrowRight className="w-4 h-4 ml-2" />
              </Button>
            </Link>
            <Link href="/quote">
              <Button variant="outline" className="rounded-none h-12 px-8 border-border uppercase tracking-widest text-xs font-bold">
                {t("cart.get_quote")}
              </Button>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background pt-32 pb-20">
      <div className="container mx-auto px-6 md:px-12">
        <div className="mb-12 flex items-center justify-between">
          <h1 className="text-5xl font-display font-bold uppercase tracking-tighter">{t("cart.title")}</h1>
          <button onClick={clearCart} className="text-xs text-muted-foreground hover:text-destructive uppercase tracking-widest font-bold transition-colors">
            {t("cart.clear")}
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-12">
          {/* Items */}
          <div className="lg:col-span-2 space-y-6">
            {purchasableItems.every((item) => item.pickupOnly === true) && (
              <div className="border border-primary/30 bg-primary/5 p-5 text-sm text-muted-foreground">
                <p className="text-xs uppercase tracking-widest font-bold text-primary mb-2">{t("cart.pickup_title")}</p>
                <p>{t("cart.pickup_description")}</p>
                <div className="mt-4 border-2 border-primary bg-primary/10 p-4 text-foreground">
                  <p className="text-[10px] uppercase tracking-[0.2em] font-bold text-primary inline-flex items-center gap-2">
                    <MapPin className="w-4 h-4" /> {t("cart.pickup_address_label")}
                  </p>
                  <p className="font-display text-lg font-bold uppercase tracking-wide mt-2">{t("cart.pickup_address")}</p>
                </div>
              </div>
            )}
            {purchasableItems.map(item => (
              <div key={item.id} className="flex gap-6 bg-card border border-border p-6">
                {item.imageUrl ? (
                  <div className="w-24 h-24 shrink-0 overflow-hidden bg-secondary border border-border">
                    <img src={item.imageUrl} alt={managedImageAlts[item.imageUrl] ?? `${item.name} product`} width={500} height={500} loading="lazy" decoding="async" className="w-full h-full object-cover" />
                  </div>
                ) : (
                  <div className="w-24 h-24 shrink-0 bg-secondary border border-border flex items-center justify-center text-muted-foreground text-xs uppercase tracking-widest">
                    {t("cart.no_image")}
                  </div>
                )}
                <div className="flex-1 min-w-0">
                  <div className="flex justify-between items-start gap-4 mb-2">
                    <div>
                      <div className="text-xs text-muted-foreground uppercase tracking-widest mb-1">{item.category}</div>
                      <h3 className="font-display font-bold text-lg uppercase tracking-tight leading-tight">{item.name}</h3>
                    </div>
                    <button onClick={() => removeItem(item.id)} className="text-muted-foreground hover:text-destructive transition-colors shrink-0">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="flex items-center justify-between mt-4">
                    <div className="flex items-center border border-border">
                      <button onClick={() => updateQty(item.id, item.quantity - 1)} className="w-10 h-10 flex items-center justify-center hover:bg-secondary transition-colors">
                        <Minus className="w-3 h-3" />
                      </button>
                      <span className="w-12 text-center font-bold text-sm">{item.quantity}</span>
                      <button onClick={() => updateQty(item.id, item.quantity + 1)} className="w-10 h-10 flex items-center justify-center hover:bg-secondary transition-colors">
                        <Plus className="w-3 h-3" />
                      </button>
                    </div>
                    <span className="font-bold text-lg">${(item.price * item.quantity).toLocaleString()}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Summary */}
          <div className="lg:col-span-1">
            <div className="bg-card border border-border p-8 sticky top-32">
              <h2 className="text-xl font-display font-bold uppercase tracking-wide mb-8">{t("cart.order_summary")}</h2>
              <div className="space-y-4 mb-8">
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground uppercase tracking-widest">{t("cart.subtotal")}</span>
                   <span className="font-bold">${visibleSubtotal.toLocaleString()}</span>
                </div>
                {!isPickupOnly && (
                  <>
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground uppercase tracking-widest">{t("cart.tax")}</span>
                      <span className="font-bold">${tax.toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground uppercase tracking-widest">{t("cart.shipping")}</span>
                      <span className="text-muted-foreground text-xs">{t("cart.quoted_sep")}</span>
                    </div>
                  </>
                )}
                <div className="border-t border-border pt-4 flex justify-between">
                  <span className="font-bold uppercase tracking-widest">{t("cart.total_due")}</span>
                  <span className="font-bold text-xl text-primary">${total.toFixed(2)}</span>
                </div>
              </div>
               <Button disabled={hasUpcomingItems} onClick={() => { if (hasUpcomingItems) return; trackEvent("checkout_started", { item_count: purchasableItems.reduce((count, item) => count + item.quantity, 0), placement: "cart_summary" }); setLocation("/checkout"); }} className="w-full h-14 rounded-none bg-primary hover:bg-primary/90 text-primary-foreground uppercase tracking-widest text-sm font-bold">
                {t("cart.checkout")} <ArrowRight className="w-4 h-4 ml-2" />
              </Button>
              <Link href="/shop" className="block mt-4 text-center text-sm text-muted-foreground hover:text-primary transition-colors uppercase tracking-widest">
                <ArrowLeft className="w-3 h-3 inline mr-1" /> {t("cart.continue")}
              </Link>
              <div className="mt-8 pt-6 border-t border-border space-y-3 text-xs text-muted-foreground">
                <p className="flex items-start gap-2"><span className="text-primary font-bold shrink-0">✓</span>{t("cart.store_security_1")}</p>
                <p className="flex items-start gap-2"><span className="text-primary font-bold shrink-0">✓</span>{t("cart.store_security_2")}</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
