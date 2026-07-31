import { Link, useLocation } from "wouter";
import { useCart } from "@/context/CartContext";
import { Button } from "@/components/ui/button";
import { ArrowRight, ArrowLeft, Trash2, Plus, Minus, ShoppingCart } from "lucide-react";

export default function Cart() {
  const { items, removeItem, updateQty, subtotal, clearCart } = useCart();
  const [, setLocation] = useLocation();

  const tax = subtotal * 0.07; // FL sales tax ~7%
  const total = subtotal + tax;

  if (items.length === 0) {
    return (
      <div className="min-h-screen bg-background pt-32 pb-20 flex items-center justify-center">
        <div className="text-center max-w-md px-6">
          <div className="w-24 h-24 bg-card border border-border flex items-center justify-center mx-auto mb-8">
            <ShoppingCart className="w-10 h-10 text-muted-foreground" />
          </div>
          <h1 className="text-4xl font-display font-bold uppercase tracking-tight mb-4">Your Cart is Empty</h1>
          <p className="text-muted-foreground mb-10 text-lg">
            Browse our catalog or start a custom project quote.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Link href="/catalog">
              <Button className="rounded-none h-12 px-8 bg-primary hover:bg-primary/90 text-primary-foreground uppercase tracking-widest text-xs font-bold">
                Browse Catalog <ArrowRight className="w-4 h-4 ml-2" />
              </Button>
            </Link>
            <Link href="/quote">
              <Button variant="outline" className="rounded-none h-12 px-8 border-border uppercase tracking-widest text-xs font-bold">
                Get a Quote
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
          <h1 className="text-5xl font-display font-bold uppercase tracking-tighter">Your Cart</h1>
          <button
            onClick={clearCart}
            className="text-xs text-muted-foreground hover:text-destructive uppercase tracking-widest font-bold transition-colors"
          >
            Clear Cart
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-12">
          {/* Items */}
          <div className="lg:col-span-2 space-y-6">
            {items.map(item => (
              <div key={item.id} className="flex gap-6 bg-card border border-border p-6">
                {item.imageUrl ? (
                  <div className="w-24 h-24 shrink-0 overflow-hidden bg-secondary border border-border">
                    <img src={item.imageUrl} alt={item.name} className="w-full h-full object-cover" />
                  </div>
                ) : (
                  <div className="w-24 h-24 shrink-0 bg-secondary border border-border flex items-center justify-center text-muted-foreground text-xs uppercase tracking-widest">
                    No Image
                  </div>
                )}

                <div className="flex-1 min-w-0">
                  <div className="flex justify-between items-start gap-4 mb-2">
                    <div>
                      <div className="text-xs text-muted-foreground uppercase tracking-widest mb-1">{item.category}</div>
                      <h3 className="font-display font-bold text-lg uppercase tracking-tight leading-tight">{item.name}</h3>
                      {item.isDeposit && (
                        <span className="inline-block text-[10px] uppercase tracking-widest border border-primary/40 text-primary px-2 py-0.5 mt-1">
                          {item.depositPercent ?? 25}% Deposit
                        </span>
                      )}
                    </div>
                    <button
                      onClick={() => removeItem(item.id)}
                      className="text-muted-foreground hover:text-destructive transition-colors shrink-0"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="flex items-center justify-between mt-4">
                    {!item.isDeposit ? (
                      <div className="flex items-center border border-border">
                        <button
                          onClick={() => updateQty(item.id, item.quantity - 1)}
                          className="w-10 h-10 flex items-center justify-center hover:bg-secondary transition-colors"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <span className="w-12 text-center font-bold text-sm">{item.quantity}</span>
                        <button
                          onClick={() => updateQty(item.id, item.quantity + 1)}
                          className="w-10 h-10 flex items-center justify-center hover:bg-secondary transition-colors"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>
                    ) : (
                      <span className="text-sm text-muted-foreground">Custom Project</span>
                    )}
                    <span className="font-bold text-lg">${(item.price * item.quantity).toLocaleString()}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Summary */}
          <div className="lg:col-span-1">
            <div className="bg-card border border-border p-8 sticky top-32">
              <h2 className="text-xl font-display font-bold uppercase tracking-wide mb-8">Order Summary</h2>

              <div className="space-y-4 mb-8">
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground uppercase tracking-widest">Subtotal</span>
                  <span className="font-bold">${subtotal.toLocaleString()}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground uppercase tracking-widest">Tax (7% FL)</span>
                  <span className="font-bold">${tax.toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground uppercase tracking-widest">Shipping/Installation</span>
                  <span className="text-muted-foreground text-xs">Quoted separately</span>
                </div>
                <div className="border-t border-border pt-4 flex justify-between">
                  <span className="font-bold uppercase tracking-widest">Total Due Now</span>
                  <span className="font-bold text-xl text-primary">${total.toFixed(2)}</span>
                </div>
              </div>

              <Button
                onClick={() => setLocation("/checkout")}
                className="w-full h-14 rounded-none bg-primary hover:bg-primary/90 text-primary-foreground uppercase tracking-widest text-sm font-bold"
              >
                Proceed to Checkout <ArrowRight className="w-4 h-4 ml-2" />
              </Button>

              <Link href="/catalog" className="block mt-4 text-center text-sm text-muted-foreground hover:text-primary transition-colors uppercase tracking-widest">
                <ArrowLeft className="w-3 h-3 inline mr-1" /> Continue Shopping
              </Link>

              <div className="mt-8 pt-6 border-t border-border space-y-3 text-xs text-muted-foreground">
                <p className="flex items-start gap-2">
                  <span className="text-primary font-bold shrink-0">✓</span>
                  Custom deposits reserve your design slot and schedule the site measurement visit.
                </p>
                <p className="flex items-start gap-2">
                  <span className="text-primary font-bold shrink-0">✓</span>
                  Remaining balance is collected upon project completion and installation.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
